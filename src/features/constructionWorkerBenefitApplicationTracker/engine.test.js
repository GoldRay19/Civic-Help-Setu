import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  assessSourceFreshness,
  buildPrivacySafeSummaryText,
  buildSourceCorrectionDraft,
  computeApplicationSummary,
  evaluateEligibilityAndContribution,
  exportApplicationsAsCsv,
  exportApplicationsAsJson,
  getDocumentChecklistForWorkflow,
  resolveEscalationPath,
} from './engine.js';

describe('assessSourceFreshness', () => {
  it('flags verified fresh official sources cleanly', () => {
    const act = OFFICIAL_SOURCES.find((s) => s.id === 'src-bocw-act-1996');
    const res = assessSourceFreshness(act, '2026-12-30');
    expect(res.status).toBe('verified');
    expect(res.needsReview).toBe(false);
    expect(res.safeUrl).toBe('https://www.indiacode.nic.in/');
  });

  it('flags UPBOCW as stale (>180 days) relative to 2026-12-30', () => {
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-upbocw');
    const res = assessSourceFreshness(up, '2026-12-30');
    expect(res.status).toBe('stale');
    expect(res.needsReview).toBe(true);
    expect(res.daysSinceVerified).toBeGreaterThan(180);
  });

  it('handles conflicting, expired, unavailable, missing, and future dates transparently', () => {
    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-conflicting');
    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-expired');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-unavailable');

    expect(assessSourceFreshness(conflicting, '2026-12-30').status).toBe('conflicting');
    expect(assessSourceFreshness(expired, '2026-12-30').status).toBe('expired');
    expect(assessSourceFreshness(unavailable, '2026-12-30').status).toBe('unavailable');
    expect(assessSourceFreshness(null, '2026-12-30').status).toBe('unavailable');

    const future = {
      id: 'tmp',
      url: 'https://labour.gov.in/',
      dataStatus: 'verified',
      lastVerifiedDate: '2027-01-15',
    };
    const futureRes = assessSourceFreshness(future, '2026-12-30');
    expect(futureRes.status).toBe('unverified');
    expect(futureRes.needsReview).toBe(true);
  });
});

describe('evaluateEligibilityAndContribution', () => {
  it('marks baseline-aligned registration clearly without guaranteeing approval', () => {
    const res = evaluateEligibilityAndContribution(
      {
        boardId: 'maharashtra',
        benefitType: 'registration',
        registrationStatus: 'unregistered',
        age: '32',
        workDaysLast12Months: '120',
        unpaidContributionMonths: '0',
      },
      '2026-12-30'
    );
    expect(res.outcome).toBe('likely_baseline_met');
    expect(res.board.shortName).toBe('MBOCWWB');
    expect(res.caveats.join(' ')).toContain('does not guarantee');
  });

  it('blocks baseline registration when age is outside 18-59 or work days < 90', () => {
    const res = evaluateEligibilityAndContribution(
      {
        boardId: 'delhi',
        benefitType: 'registration',
        registrationStatus: 'unregistered',
        age: '62',
        workDaysLast12Months: '45',
      },
      '2026-12-30'
    );
    expect(res.outcome).toBe('action_needed_gap');
    expect(res.findings.some((f) => f.code === 'age_outside_baseline')).toBe(true);
    expect(res.findings.some((f) => f.code === 'workdays_short')).toBe(true);
  });

  it('flags missing optional inputs transparently instead of inventing defaults', () => {
    const res = evaluateEligibilityAndContribution(
      {
        boardId: 'karnataka',
        benefitType: 'registration',
        registrationStatus: 'unknown',
        age: '',
        workDaysLast12Months: '',
      },
      '2026-12-30'
    );
    expect(res.outcome).toBe('missing_info');
    expect(res.findings.some((f) => f.code === 'age_unknown')).toBe(true);
    expect(res.findings.some((f) => f.code === 'workdays_unknown')).toBe(true);
  });

  it('triggers Section 16 cessation warning when unpaid contribution >= 12 months', () => {
    const res = evaluateEligibilityAndContribution(
      {
        boardId: 'tamil_nadu',
        benefitType: 'renewal',
        registrationStatus: 'ceased_over_1yr',
        unpaidContributionMonths: '14',
        workDaysLast12Months: '100',
      },
      '2026-12-30'
    );
    expect(res.outcome).toBe('action_needed_gap');
    expect(res.findings.some((f) => f.code === 'sec16_cessation')).toBe(true);
  });

  it('prioritises emergency care for accident claims', () => {
    const res = evaluateEligibilityAndContribution(
      {
        boardId: 'kerala',
        benefitType: 'accident',
        registrationStatus: 'active',
        hasMedicalOrIncidentRecord: false,
      },
      '2026-12-30'
    );
    expect(res.outcome).toBe('urgent_action');
    expect(res.findings[0].code).toBe('emergency_first');
    expect(res.findings[0].detail).toContain('112');
    expect(res.findings.some((f) => f.code === 'missing_incident_record')).toBe(true);
  });

  it('differentiates jurisdiction notes and surfaces stale warning for UPBOCW and unverified for other_state', () => {
    const up = evaluateEligibilityAndContribution(
      { boardId: 'uttar_pradesh', benefitType: 'education', registrationStatus: 'active', isStudentDependentEnrolled: true },
      '2026-12-30'
    );
    const other = evaluateEligibilityAndContribution(
      { boardId: 'other_state', benefitType: 'maternity', registrationStatus: 'active', isMaternityClaimWithinLimit: false },
      '2026-12-30'
    );
    expect(up.freshness.status).toBe('stale');
    expect(up.caveats.some((c) => c.includes('Last reviewed'))).toBe(true);
    expect(other.lastVerifiedDate).toBe('Not verified');
    expect(other.findings.some((f) => f.code === 'maternity_limit_warning')).toBe(true);
  });

  it('handles pension age milestone and below-60 warning', () => {
    const under60 = evaluateEligibilityAndContribution(
      { boardId: 'gujarat', benefitType: 'pension', registrationStatus: 'active', age: '55' },
      '2026-12-30'
    );
    const at60 = evaluateEligibilityAndContribution(
      { boardId: 'west_bengal', benefitType: 'pension', registrationStatus: 'active', age: '60' },
      '2026-12-30'
    );
    expect(under60.findings.some((f) => f.code === 'pension_age_not_reached')).toBe(true);
    expect(at60.findings.some((f) => f.code === 'pension_age_reached')).toBe(true);
  });
});

describe('documents, escalation, summary, and exports', () => {
  it('filters document matrices accurately per benefit type', () => {
    const regDocs = getDocumentChecklistForWorkflow({ boardId: 'maharashtra', benefitType: 'registration' });
    const eduDocs = getDocumentChecklistForWorkflow({ boardId: 'maharashtra', benefitType: 'education' });
    const matDocs = getDocumentChecklistForWorkflow({ boardId: 'maharashtra', benefitType: 'maternity' });
    const penDocs = getDocumentChecklistForWorkflow({ boardId: 'maharashtra', benefitType: 'pension' });
    const accDocs = getDocumentChecklistForWorkflow({ boardId: 'maharashtra', benefitType: 'accident' });

    expect(regDocs.some((d) => d.id === 'doc-90day-work')).toBe(true);
    expect(eduDocs.some((d) => d.id === 'doc-school-bonafide')).toBe(true);
    expect(matDocs.some((d) => d.id === 'doc-maternity-medical')).toBe(true);
    expect(penDocs.some((d) => d.id === 'doc-life-cert')).toBe(true);
    expect(accDocs.some((d) => d.id === 'doc-accident-records')).toBe(true);
  });

  it('highlights District Office without rejection order and Appellate Authority with rejection order', () => {
    const noOrder = resolveEscalationPath({ boardId: 'delhi', hasRejectionOrder: false });
    const withOrder = resolveEscalationPath({ boardId: 'delhi', hasRejectionOrder: true });

    expect(noOrder.find((s) => s.id === 'board_office').highlighted).toBe(true);
    expect(withOrder.find((s) => s.id === 'appellate_authority').highlighted).toBe(true);
    expect(withOrder.find((s) => s.id === 'cpgrams').distinction).toContain('cannot overturn');
  });

  it('computes application summary counters including stale follow-ups (>30 days)', () => {
    const summary = computeApplicationSummary(
      [
        { id: '1', stage: 'query_raised', lastCheckedDate: '2026-10-01' },
        { id: '2', stage: 'rejected_or_stalled', lastCheckedDate: '2026-12-25' },
        { id: '3', stage: 'approved_disbursal', lastCheckedDate: '2026-09-01' },
      ],
      '2026-12-30'
    );
    expect(summary.total).toBe(3);
    expect(summary.queriesRaised).toBe(1);
    expect(summary.rejectedOrStalled).toBe(1);
    expect(summary.staleChecks).toBe(1);
  });

  it('redacts sensitive values and neutralizes CSV formula injection in exports', () => {
    const apps = [
      {
        id: 'x1',
        label: '=SUM(A1:A2) Renewal',
        boardId: 'maharashtra',
        benefitType: 'renewal',
        stage: 'submitted',
        submittedDate: '2026-12-01',
        lastCheckedDate: '2026-12-10',
        notes: 'Call 9876543210 or Aadhaar 1234 5678 9012 or MBOCW-99887766',
      },
    ];
    const csv = exportApplicationsAsCsv(apps);
    const json = exportApplicationsAsJson(apps);

    expect(csv).toContain("\"'=SUM(A1:A2) Renewal\"");
    expect(csv).not.toContain('9876543210');
    expect(csv).not.toContain('1234 5678 9012');
    expect(json).not.toContain('MBOCW-99887766');
  });

  it('builds privacy-safe summary text and sanitized gap report draft', () => {
    const evaluation = evaluateEligibilityAndContribution(
      { boardId: 'maharashtra', benefitType: 'registration', registrationStatus: 'unregistered', age: '28', workDaysLast12Months: '110' },
      '2026-12-30'
    );
    const text = buildPrivacySafeSummaryText(evaluation, []);
    expect(text).toContain('Informational Only');
    expect(text).toContain('MBOCWWB');

    const draft = buildSourceCorrectionDraft({
      boardId: 'up',
      issueType: 'outdated_link',
      summary: 'Old circular changed; test@example.com 9876543210',
      officialUrl: 'https://upbocw.in/?tracking=123',
    });
    expect(draft).not.toContain('test@example.com');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('tracking=123');
    expect(draft).toContain('https://upbocw.in/');
  });
});

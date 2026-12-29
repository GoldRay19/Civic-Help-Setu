import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  applyAdminOverrides,
  buildAuditCsv,
  buildAuditSummary,
  buildJsonExport,
  buildNavigationPlan,
  buildRedactedDraft,
  createQueuedGapReport,
  createValidatedOverride,
  evaluateSourceFreshness,
  filterSources,
} from './engine.js';

const BASE_FORM = {
  track: 'revaluation',
  jurisdiction: 'DU',
  programLevel: 'undergraduate',
  paperType: 'theory',
  studentMode: 'regular_affiliated',
  scriptPrerequisiteStatus: 'not_checked',
  windowStatus: 'open_verified',
  disputeType: 'none',
  resultDeclaredDate: '',
};

describe('universityExamRevaluationGrievanceWorkflow engine', () => {
  it('flags stale (>180d), expired, missing, conflicting, and unavailable sources transparently', () => {
    const stale = evaluateSourceFreshness(
      {
        id: 's1',
        url: 'https://www.ignou.ac.in/',
        dataStatus: 'verified',
        lastVerifiedDate: '2026-03-10',
        expiresOn: '',
      },
      '2026-12-29',
    );
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.isStale).toBe(true);
    expect(stale.ageDays).toBeGreaterThan(180);

    const expired = evaluateSourceFreshness(
      {
        id: 's2',
        url: 'https://exam.du.ac.in/',
        dataStatus: 'verified',
        lastVerifiedDate: '2026-06-01',
        expiresOn: '2026-06-30',
      },
      '2026-12-29',
    );
    expect(expired.effectiveStatus).toBe('expired');
    expect(expired.isExpired).toBe(true);

    const insecure = evaluateSourceFreshness(
      {
        id: 's3',
        url: 'http://insecure.example.edu/',
        dataStatus: 'verified',
        lastVerifiedDate: '2026-12-29',
      },
      '2026-12-29',
    );
    expect(insecure.effectiveStatus).toBe('missing');
    expect(insecure.safeUrl).toBe('');

    const conflicting = evaluateSourceFreshness(
      { id: 's4', url: '', dataStatus: 'conflicting', disclosure: 'Conflicting memos.' },
      '2026-12-29',
    );
    expect(conflicting.effectiveStatus).toBe('conflicting');

    const unavailable = evaluateSourceFreshness(
      { id: 's5', url: '', dataStatus: 'unavailable', disclosure: 'No live API.' },
      '2026-12-29',
    );
    expect(unavailable.effectiveStatus).toBe('unavailable');
  });

  it('applies valid local admin overrides and computes audit summary counts', () => {
    const res = createValidatedOverride({
      sourceId: 'src-edge-stale-odl',
      dataStatus: 'verified',
      url: 'https://www.ignou.ac.in/',
      cycleLabel: 'December 2026 TEE',
      feePolicyNote: 'Confirm TEE fee on official IGNOU notice.',
      deadlineNote: 'Window verified for active cycle.',
      lastVerifiedDate: '2026-12-28',
      expiresOn: '2027-01-31',
      changeNote: 'Re-verified directly on official IGNOU portal.',
    });
    expect(res.ok).toBe(true);

    const merged = applyAdminOverrides(
      OFFICIAL_SOURCES,
      { [res.override.sourceId]: res.override },
      '2026-12-29',
    );
    const updated = merged.find((s) => s.id === 'src-edge-stale-odl');
    expect(updated.effectiveStatus).toBe('verified');
    expect(updated.overriddenLocally).toBe(true);
    expect(updated.cycleLabel).toBe('December 2026 TEE');

    const summary = buildAuditSummary(merged);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.overriddenLocally).toBe(1);
    expect(summary.missing).toBeGreaterThanOrEqual(2);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.expired).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
  });

  it('branches correctly for paper exclusions, prerequisites, expired window, dispute types, and local variations', () => {
    const res = buildNavigationPlan({
      ...BASE_FORM,
      jurisdiction: 'AUTONOMOUS',
      paperType: 'practical_viva',
      scriptPrerequisiteStatus: 'required_pending',
      windowStatus: 'missed_expired',
      disputeType: 'absent_despite_present',
      resultDeclaredDate: '2026-10-01',
    });
    expect(res.valid).toBe(true);
    const codes = res.plan.warnings.map((w) => w.code);
    expect(codes).toContain('component_exclusion');
    expect(codes).toContain('prerequisite_pending');
    expect(codes).toContain('window_missed');
    expect(codes).toContain('absent_use_correction');
    expect(codes).toContain('aged_result_cycle');
    expect(codes).toContain('autonomous_rule');

    const checklistIds = res.plan.checklist.map((c) => c.id);
    expect(checklistIds).toContain('branch-internal-memo');
    expect(checklistIds).toContain('branch-attendance-proof');
  });

  it('surfaces OTHER unlisted fallback and totalling mismatch guidance', () => {
    const res = buildNavigationPlan({
      ...BASE_FORM,
      jurisdiction: 'OTHER',
      studentMode: 'private_external',
      disputeType: 'totalling_mismatch',
    });
    expect(res.valid).toBe(true);
    const codes = res.plan.warnings.map((w) => w.code);
    expect(codes).toContain('unlisted_university');
    expect(codes).toContain('consider_scrutiny');
    expect(res.plan.orderedSteps.some((s) => /private\/external/i.test(s))).toBe(true);
  });

  it('rejects invalid routing inputs and impossible calendar dates', () => {
    const res = buildNavigationPlan({
      ...BASE_FORM,
      track: 'invalid_track',
      resultDeclaredDate: '2026-02-30',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.track).toBeTruthy();
    expect(res.errors.resultDeclaredDate).toBeTruthy();
  });

  it('builds redacted drafts, formula-safe audit CSV, JSON export, and filters sources', () => {
    const planRes = buildNavigationPlan(BASE_FORM);
    const draft = buildRedactedDraft(
      planRes.plan,
      'My roll no 2026ABC1234 and otp: 998877 and email student@example.com',
      [
        {
          date: '2026-12-20',
          channel: 'COE Portal',
          outcome: 'submitted',
          summary: 'Submitted with challan: CH99887766',
        },
      ],
    );
    expect(draft).not.toContain('2026ABC1234');
    expect(draft).not.toContain('998877');
    expect(draft).not.toContain('student@example.com');
    expect(draft).not.toContain('CH99887766');
    expect(draft).toContain('NOT an official application');

    const csv = buildAuditCsv(
      [
        {
          id: '=cmd|calc',
          title: '+Dangerous title',
          jurisdiction: 'DU',
          authority: 'Exam Branch',
          category: 'calendar',
          effectiveStatus: 'verified',
          safeUrl: 'https://exam.du.ac.in/',
          cycleLabel: 'Cycle',
          lastVerifiedDate: '2026-12-29',
          expiresOn: '',
          ageDays: 0,
          overriddenLocally: false,
          transparencyNote: '@SUM(A1:A2)',
        },
      ],
      [{ id: 'a1', at: '2026-12-29T00:00:00Z', action: 'override_saved', targetId: 's1', detail: '-formula' }],
    );
    expect(csv).toContain(`"'=cmd|calc"`);
    expect(csv).toContain(`"'+Dangerous title"`);
    expect(csv).toContain(`"'@SUM(A1:A2)"`);
    expect(csv).toContain(`"'-formula"`);

    const filtered = filterSources(applyAdminOverrides(), {
      jurisdiction: 'DU',
      status: 'verified',
      query: 'revaluation',
    });
    expect(filtered.length).toBeGreaterThanOrEqual(1);
    expect(filtered[0].jurisdiction).toBe('DU');

    const json = JSON.parse(buildJsonExport(planRes.plan, { followUpLog: [], adminOverrides: {}, gapReports: [] }));
    expect(json.selectedJurisdiction).toBe('DU');
    expect(json.selectedTrack).toBe('revaluation');
  });

  it('validates citizen gap reports and rejects non-HTTPS URLs or short notes', () => {
    const bad = createQueuedGapReport({
      jurisdiction: 'DU',
      category: 'broken_link',
      note: 'short',
      suggestedUrl: 'javascript:alert(1)',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.note).toBeTruthy();
    expect(bad.errors.suggestedUrl).toBeTruthy();

    const good = createQueuedGapReport({
      jurisdiction: 'SPPU',
      category: 'calendar_update',
      note: 'Updated exam notification is posted on SPPU portal with roll no: 1234567.',
      suggestedUrl: 'https://www.unipune.ac.in/university_files/examination.htm',
    });
    expect(good.ok).toBe(true);
    expect(good.report.note).not.toContain('1234567');
  });
});

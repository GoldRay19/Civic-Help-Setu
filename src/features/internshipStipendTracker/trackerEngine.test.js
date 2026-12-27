import { describe, expect, it } from 'vitest';
import { DEFAULT_REFERENCE_DATE, INITIAL_SOURCE_RECORDS } from './catalog';
import {
  applySourceReviewChange,
  buildEvidenceChronology,
  buildEvidenceCsv,
  buildRedactedTextSummary,
  calculateWorkflowProgress,
  canPerformReviewAction,
  checkCrossJurisdictionMix,
  createInitialTrackerState,
  evaluateSourceFreshness,
  findDuplicateEvidence,
  findDuplicateMilestone,
  findDuplicateSource,
  getJurisdictionScopedSources,
  OFFICIAL_RECORD_ORIGIN,
  summarizeMilestones,
  USER_ENTRY_ORIGIN,
  validateEvidenceEntry,
  validateMilestone,
  validateSourceRecord,
  validateTerms,
} from './trackerEngine';

describe('trackerEngine (#6095)', () => {
  it('validates internship terms and blocks invalid dates, negative amounts, and PII', () => {
    const missing = validateTerms({ organisationLabel: '' });
    expect(missing.valid).toBe(false);
    expect(missing.errors.organisationLabel).toBeTruthy();

    const badDates = validateTerms({
      organisationLabel: 'Sample Lab',
      startDate: '2026-10-15',
      endDate: '2026-09-01',
      agreedAmountPerPeriod: -500,
    });
    expect(badDates.valid).toBe(false);
    expect(badDates.errors.endDate).toBeTruthy();
    expect(badDates.errors.agreedAmountPerPeriod).toBeTruthy();

    const withSecret = validateTerms({
      organisationLabel: 'Sample Lab',
      attendanceConditions: 'Share password: demo-value',
    });
    expect(withSecret.valid).toBe(false);
    expect(withSecret.errors.attendanceConditions).toMatch(/sensitive data/i);

    const valid = validateTerms({
      organisationLabel: 'Sample Research Institute',
      startDate: '2026-08-01',
      endDate: '2026-11-30',
      agreedAmountPerPeriod: 5000,
      attendanceConditions: 'Monthly timesheet approved by mentor',
    });
    expect(valid.valid).toBe(true);
  });

  it('validates milestones, rejects invalid/incomplete entries, and detects duplicates', () => {
    const invalid = validateMilestone({
      periodLabel: '',
      dueDate: '2026-02-30',
      expectedAmount: -10,
      receivedAmount: 'abc',
      status: 'unknown',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.periodLabel).toBeTruthy();
    expect(invalid.errors.dueDate).toBeTruthy();
    expect(invalid.errors.expectedAmount).toBeTruthy();
    expect(invalid.errors.receivedAmount).toBeTruthy();
    expect(invalid.errors.status).toBeTruthy();

    const ok = validateMilestone({
      periodLabel: 'Month 1 — Sep 2026',
      dueDate: '2026-10-05',
      expectedAmount: 5000,
      receivedAmount: 2000,
      status: 'partial',
      note: 'Partial credit recorded in private ledger.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.normalized.origin).toBe(USER_ENTRY_ORIGIN);

    const dup = findDuplicateMilestone([ok.normalized], {
      periodLabel: 'month 1 sep 2026',
      dueDate: '2026-10-05',
      expectedAmount: 5000,
    });
    expect(dup).not.toBeNull();
  });

  it('validates evidence entries and detects duplicates', () => {
    const bad = validateEvidenceEntry({
      date: 'not-a-date',
      channel: 'Unknown',
      summary: 'hi',
    });
    expect(bad.valid).toBe(false);

    const ok = validateEvidenceEntry({
      date: '2026-10-10',
      channel: 'Email / written message',
      referenceHint: 'Follow-up #1',
      summary: 'Asked HR for written confirmation of stipend release schedule.',
      hasAcknowledgement: true,
    });
    expect(ok.valid).toBe(true);
    expect(ok.normalized.origin).toBe(USER_ENTRY_ORIGIN);

    expect(
      findDuplicateEvidence([ok.normalized], {
        date: '2026-10-10',
        channel: 'email / written message',
        summary: 'Asked HR for written confirmation of stipend release schedule.',
      }),
    ).not.toBeNull();
  });

  it('flags stale, conflicting, incomplete, unavailable, unverified, and superseded sources', () => {
    const nats = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-in-nats');
    const natsFreshness = evaluateSourceFreshness(nats, DEFAULT_REFERENCE_DATE);
    expect(natsFreshness.effectiveStatus).toBe('stale');
    expect(natsFreshness.isExpired).toBe(true);
    expect(natsFreshness.needsReview).toBe(true);

    const naps = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-in-naps');
    expect(evaluateSourceFreshness(naps, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('conflicting');
    expect(naps.amendmentHistory.length).toBeGreaterThan(0);

    const tn = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-tn-portal');
    expect(evaluateSourceFreshness(tn, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('incomplete');

    const upRdsde = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-up-rdsde');
    expect(evaluateSourceFreshness(upRdsde, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('unavailable');

    const dlHigherEd = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-dl-higher-ed');
    expect(evaluateSourceFreshness(dlHigherEd, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('unverified');

    const superseded = evaluateSourceFreshness(
      {
        ...INITIAL_SOURCE_RECORDS[0],
        verificationStatus: 'superseded',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(superseded.effectiveStatus).toBe('superseded');
    expect(superseded.needsReview).toBe(true);
  });

  it('keeps jurisdictions and engagement tracks strictly separated', () => {
    const mhAcademic = getJurisdictionScopedSources(
      INITIAL_SOURCE_RECORDS,
      'MH',
      'academic_internship',
      DEFAULT_REFERENCE_DATE,
    );
    expect(mhAcademic.stateRecords.every((r) => r.jurisdiction === 'MH')).toBe(true);
    expect(mhAcademic.stateRecords.some((r) => r.jurisdiction === 'KA')).toBe(false);
    expect(mhAcademic.nationalBaseline.every((r) => r.jurisdiction === 'IN')).toBe(true);
    expect(mhAcademic.stateRecords.every((r) => r.origin === OFFICIAL_RECORD_ORIGIN)).toBe(true);

    // Ensure NAPS/NATS (registered_apprenticeship) do not leak into direct private track
    const privateIn = getJurisdictionScopedSources(
      INITIAL_SOURCE_RECORDS,
      'IN',
      'direct_private_internship',
      DEFAULT_REFERENCE_DATE,
    );
    expect(privateIn.nationalBaseline.some((r) => r.id === 'src-in-naps')).toBe(false);
    expect(privateIn.nationalBaseline.some((r) => r.id === 'src-in-labour-ministry')).toBe(true);

    // Unspecified jurisdiction shows no state-specific records and emits warning
    const unspecified = getJurisdictionScopedSources(
      INITIAL_SOURCE_RECORDS,
      'UNSPECIFIED',
      'academic_internship',
      DEFAULT_REFERENCE_DATE,
    );
    expect(unspecified.stateRecords).toHaveLength(0);
    expect(unspecified.mixedBoundaryWarning).toMatch(/unconfirmed/i);

    expect(
      checkCrossJurisdictionMix([
        { jurisdiction: 'MH' },
        { jurisdiction: 'KA' },
        { jurisdiction: 'IN' },
      ]),
    ).toEqual({ hasMixedStates: true, stateCodes: ['MH', 'KA'] });
  });

  it('enforces reviewer permission checks, duplicate source detection, and amendment history', () => {
    expect(canPerformReviewAction('citizen', 'verify_source')).toBe(false);
    expect(canPerformReviewAction('citizen', 'edit_verified_source')).toBe(false);
    expect(canPerformReviewAction('citizen', 'propose_source')).toBe(true);
    expect(canPerformReviewAction('citizen', 'flag_issue')).toBe(true);
    expect(canPerformReviewAction('reviewer', 'edit_verified_source')).toBe(true);

    const state = createInitialTrackerState();

    // Citizen cannot overwrite verified source
    const denied = applySourceReviewChange({
      sources: state.sources,
      auditHistory: state.auditHistory,
      role: 'citizen',
      action: 'revise_source',
      targetId: 'src-in-ugc-samadhaan',
      candidate: {
        ...state.sources[0],
        officialSummary: 'Attempted unauthorized edit',
      },
      timestamp: DEFAULT_REFERENCE_DATE,
    });
    expect(denied.ok).toBe(false);
    expect(denied.error).toMatch(/Permission denied/i);

    // Duplicate URL in same jurisdiction rejected
    const dupSource = findDuplicateSource(state.sources, {
      jurisdiction: 'IN',
      title: 'UGC Portal Copy',
      sourceUrl: 'https://samadhaan.ugc.ac.in',
    });
    expect(dupSource).not.toBeNull();

    // Citizen proposal is forced to unverified and logged in audit history
    const proposed = applySourceReviewChange({
      sources: state.sources,
      auditHistory: state.auditHistory,
      role: 'citizen',
      action: 'propose_source',
      candidate: {
        title: 'Example State Higher Ed Circular',
        issuingAuthority: 'Department of Higher Education (Example)',
        jurisdiction: 'KA',
        engagementTracks: ['academic_internship'],
        sourceUrl: 'https://example.karnataka.gov.in/circular',
        lastVerifiedAt: DEFAULT_REFERENCE_DATE,
        verificationStatus: 'verified', // must be downgraded for citizen
        officialSummary: 'Synthetic proposal record for unit test.',
      },
      reviewerNote: 'Added for review.',
      timestamp: DEFAULT_REFERENCE_DATE,
    });
    expect(proposed.ok).toBe(true);
    const added = proposed.sources.find((r) => r.id === proposed.recordId);
    expect(added.verificationStatus).toBe('unverified');
    expect(proposed.auditHistory).toHaveLength(1);

    // Reviewer edit preserves previous version in amendmentHistory
    const target = state.sources.find((r) => r.id === 'src-in-ugc-samadhaan');
    const revised = applySourceReviewChange({
      sources: proposed.sources,
      auditHistory: proposed.auditHistory,
      role: 'reviewer',
      action: 'revise_source',
      targetId: target.id,
      candidate: {
        ...target,
        officialSummary: 'Updated summary after routine source verification.',
        lastVerifiedAt: DEFAULT_REFERENCE_DATE,
        verificationStatus: 'verified',
      },
      reviewerNote: 'Confirmed scope wording.',
      timestamp: DEFAULT_REFERENCE_DATE,
    });
    expect(revised.ok).toBe(true);
    const updatedTarget = revised.sources.find((r) => r.id === target.id);
    expect(updatedTarget.version).toBe('1.2');
    expect(updatedTarget.amendmentHistory.length).toBe(target.amendmentHistory.length + 1);
    expect(revised.auditHistory).toHaveLength(2);
  });

  it('rejects non-authoritative URLs in validateSourceRecord', () => {
    const check = validateSourceRecord({
      title: 'Third-party Blog',
      issuingAuthority: 'Unofficial Blog',
      jurisdiction: 'IN',
      engagementTracks: ['direct_private_internship'],
      sourceUrl: 'https://unofficial-blog.example.com/stipend',
      officialSummary: 'Not an official authority source.',
    });
    expect(check.valid).toBe(false);
    expect(check.errors.sourceUrl).toBeTruthy();
  });

  it('computes ledger, chronology, progress, and redacted exports preserving user-entry origin', () => {
    const state = createInitialTrackerState();
    state.terms.organisationLabel = 'Civic Demo Lab';
    state.milestones = [
      {
        id: 'm1',
        periodLabel: 'Month 1',
        dueDate: '2026-10-05',
        expectedAmount: 6000,
        receivedAmount: 2000,
        status: 'partial',
        note: 'Partial payment noted',
        origin: USER_ENTRY_ORIGIN,
      },
      {
        id: 'm2',
        periodLabel: 'Month 2',
        dueDate: '2026-11-05',
        expectedAmount: 6000,
        receivedAmount: 0,
        status: 'delayed',
        note: 'Not received',
        origin: USER_ENTRY_ORIGIN,
      },
    ];
    state.evidence = [
      {
        id: 'e1',
        date: '2026-10-12',
        channel: 'Email / written message',
        referenceHint: 'Email #1',
        summary: 'Sent neutral follow-up request.',
        hasAcknowledgement: false,
        origin: USER_ENTRY_ORIGIN,
      },
    ];
    state.checklist = {
      offer_terms: true,
      attendance_log: true,
      written_followup: true,
    };

    const ledger = summarizeMilestones(state.milestones);
    expect(ledger.expectedTotal).toBe(12000);
    expect(ledger.receivedTotal).toBe(2000);
    expect(ledger.variance).toBe(10000);
    expect(ledger.origin).toBe(USER_ENTRY_ORIGIN);

    const chronology = buildEvidenceChronology(state.milestones, state.evidence);
    expect(chronology.map((c) => c.date)).toEqual(['2026-10-05', '2026-10-12', '2026-11-05']);
    expect(chronology.every((c) => c.originLabel.includes('not official status'))).toBe(true);

    const progress = calculateWorkflowProgress(state);
    expect(progress.percent).toBe(100);

    const txt = buildRedactedTextSummary(state, DEFAULT_REFERENCE_DATE);
    expect(txt).toContain('NOT official case status');
    expect(txt).toContain('SEPARATED BY JURISDICTION BOUNDARY');

    const csv = buildEvidenceCsv(state.milestones, state.evidence);
    expect(csv).toContain('User-entered — not official status');
  });
});

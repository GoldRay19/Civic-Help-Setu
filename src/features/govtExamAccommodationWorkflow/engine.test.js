import { describe, it, expect } from 'vitest';
import { ILLUSTRATIVE_SAMPLE_CASES, OFFICIAL_SOURCE_MAP } from './catalog.js';
import {
  applyStageTransition,
  buildSafeCsvExport,
  buildSafeExportPayload,
  buildVersionDiff,
  checkRolePermission,
  createAccommodationCase,
  createRollbackDraft,
  deriveCaseUncertainty,
  evaluateSourceFreshness,
  evaluateTransitionReadiness,
  flagAmbiguity,
  resolveAmbiguity,
  resolveJurisdictionConfig,
} from './engine.js';

const REF_DATE = '2026-12-29';

function cloneSample(index = 0) {
  const src = ILLUSTRATIVE_SAMPLE_CASES[index];
  return {
    ...src,
    accommodationCategoryIds: [...src.accommodationCategoryIds],
    sourceIds: [...src.sourceIds],
    ambiguities: src.ambiguities.map((a) => ({ ...a })),
    history: src.history.map((h) => ({ ...h, snapshot: { ...h.snapshot } })),
  };
}

describe('govtExamAccommodationWorkflow engine', () => {
  it('evaluates current, aging, stale, conflicting, superseded, and unverified sources', () => {
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.rpwd_act_2016, REF_DATE).freshness).toBe('current');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.dopt_reservation_instructions, REF_DATE).freshness).toBe('stale');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.ssc_exam_portal, REF_DATE).freshness).toBe('conflicting');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.legacy_2013_circular, REF_DATE).freshness).toBe('superseded');
    expect(
      evaluateSourceFreshness(
        { id: 'bad', title: 'Bad', url: 'https://evil.example/doc', checkedDate: '2026-12-01' },
        REF_DATE,
      ).freshness,
    ).toBe('unverified');
    expect(evaluateSourceFreshness(null, REF_DATE).freshness).toBe('unverified');
  });

  it('flags aging sources approaching review threshold and rejects future check dates', () => {
    const aging = evaluateSourceFreshness(
      {
        id: 'aging_src',
        title: 'Aging Source',
        url: 'https://upsc.gov.in/',
        checkedDate: '2026-11-10',
        freshnessWindowDays: 60,
      },
      REF_DATE,
    );
    expect(aging.freshness).toBe('aging');

    const future = evaluateSourceFreshness(
      {
        id: 'future_src',
        title: 'Future Source',
        url: 'https://upsc.gov.in/',
        checkedDate: '2027-01-15',
        freshnessWindowDays: 60,
      },
      REF_DATE,
    );
    expect(future.freshness).toBe('unverified');
  });

  it('merges valid local jurisdiction overrides without mutating defaults', () => {
    const resolved = resolveJurisdictionConfig(
      'state_tn_tnpsc',
      {
        state_tn_tnpsc: {
          jurisdictionId: 'state_tn_tnpsc',
          freshnessWindowDays: 120,
          advanceNoticeDays: 20,
          customVerifiedDate: '2026-12-20',
          localNote: 'Checked latest addendum on portal.',
        },
      },
      REF_DATE,
    );
    expect(resolved.hasOverride).toBe(true);
    expect(resolved.freshnessWindowDays).toBe(120);
    expect(resolved.advanceNoticeDays).toBe(20);
    expect(resolved.localNote).toBe('Checked latest addendum on portal.');

    const fallback = resolveJurisdictionConfig(
      'state_tn_tnpsc',
      { state_tn_tnpsc: { jurisdictionId: 'state_tn_tnpsc', freshnessWindowDays: 5 } },
      REF_DATE,
    );
    expect(fallback.hasOverride).toBe(false);
    expect(fallback.freshnessWindowDays).toBe(60);
  });

  it('derives accurate uncertainty states across sample cases', () => {
    expect(deriveCaseUncertainty(cloneSample(0), REF_DATE).state).toBe('manual_verification_required');
    expect(deriveCaseUncertainty(cloneSample(1), REF_DATE).state).toBe('conflicting_circulars');
    expect(deriveCaseUncertainty(cloneSample(2), REF_DATE).state).toBe('verified_aligned');
    expect(deriveCaseUncertainty(cloneSample(3), REF_DATE).state).toBe('needs_source_recheck');
    expect(deriveCaseUncertainty(null, REF_DATE).state).toBe('manual_verification_required');
  });

  it('never permits any role to issue official decisions inside the tool', () => {
    for (const role of [
      'candidate_preparer',
      'support_coordinator',
      'policy_source_verifier',
      'accessibility_reviewer',
      'authority_observer',
      'grievance_reviewer',
    ]) {
      const check = checkRolePermission(role, 'canIssueOfficialDecision');
      expect(check.allowed).toBe(false);
    }
  });

  it('blocks illegal stage transitions and unresolved ambiguity progression', () => {
    const upsc = cloneSample(0); // accessibility_review with 1 open ambiguity
    const invalidJump = evaluateTransitionReadiness(
      upsc,
      'awaiting_official_portal',
      'accessibility_reviewer',
      REF_DATE,
    );
    expect(invalidJump.allowed).toBe(false);

    const blockedReadiness = evaluateTransitionReadiness(
      upsc,
      'readiness_compiled',
      'accessibility_reviewer',
      REF_DATE,
    );
    expect(blockedReadiness.allowed).toBe(false);
    expect(blockedReadiness.blockers[0]).toContain('open ambiguity');

    const ssc = cloneSample(1); // conflicting/superseded sources
    expect(deriveCaseUncertainty(ssc, REF_DATE).supersededSourcesCount).toBe(1);
  });

  it('enforces separation of duties on ambiguity resolution and allows independent reviewer', () => {
    const upsc = cloneSample(0); // amb-upsc-1 raisedByRole: policy_source_verifier
    const sameRole = resolveAmbiguity(
      upsc,
      'amb-upsc-1',
      { resolutionStatus: 'resolved', resolutionNote: 'Verified from updated notice.' },
      'policy_source_verifier',
      REF_DATE,
    );
    expect(sameRole.ok).toBe(false);
    expect(sameRole.error).toContain('Separation of duties');

    const independent = resolveAmbiguity(
      upsc,
      'amb-upsc-1',
      { resolutionStatus: 'resolved', resolutionNote: 'Confirmed qualification clause from official UPSC annexure.' },
      'accessibility_reviewer',
      REF_DATE,
    );
    expect(independent.ok).toBe(true);
    expect(independent.record.ambiguities[0].status).toBe('resolved');
    expect(independent.record.officiallyConfirmed).toBe(false);

    const transition = applyStageTransition(
      independent.record,
      'readiness_compiled',
      'accessibility_reviewer',
      'Compiled checklist after resolving open ambiguity.',
      REF_DATE,
    );
    expect(transition.ok).toBe(true);
    expect(transition.record.stageId).toBe('readiness_compiled');
  });

  it('flags ambiguity, places case on hold, diffs snapshots, and creates non-destructive rollback draft', () => {
    const mpsc = cloneSample(2);
    const flagged = flagAmbiguity(
      mpsc,
      {
        type: 'centre_feasibility_unknown',
        summary: 'Lift backup availability at centre is unconfirmed by district desk.',
        holdCase: true,
      },
      'support_coordinator',
      REF_DATE,
    );
    expect(flagged.ok).toBe(true);
    expect(flagged.record.stageId).toBe('ambiguity_hold');

    const diff = buildVersionDiff(flagged.record, 1, flagged.record.history.length);
    expect(diff.ok).toBe(true);
    expect(diff.changes.some((c) => c.field === 'stageId')).toBe(true);

    const rollback = createRollbackDraft(
      flagged.record,
      1,
      'accessibility_reviewer',
      REF_DATE,
    );
    expect(rollback.ok).toBe(true);
    expect(rollback.record.stageId).toBe('intake_draft');
    expect(rollback.record.history.length).toBe(flagged.record.history.length + 1);
  });

  it('enforces privacy on intake creation and neutralizes CSV exports', () => {
    const blocked = createAccommodationCase(
      {
        maskedCaseRef: 'EXA-TEST-01',
        examTitle: 'Sample Exam',
        jurisdictionId: 'central_upsc_ssc',
        accommodationCategoryIds: ['scribe_or_reader'],
        functionalSummary: 'Please share your portal password and medical certificate.',
      },
      'candidate_preparer',
      REF_DATE,
    );
    expect(blocked.ok).toBe(false);

    const created = createAccommodationCase(
      {
        maskedCaseRef: 'EXA-TEST-02',
        examTitle: '=CMD|calc! State Exam',
        jurisdictionId: 'central_upsc_ssc',
        accommodationCategoryIds: ['compensatory_time'],
        functionalSummary: 'Candidate: Priya Nair has asthma and phone 9876543210.',
        centreAccessibilityNote: 'Ground floor requested.',
      },
      'candidate_preparer',
      REF_DATE,
    );
    expect(created.ok).toBe(true);
    expect(created.redactedCount).toBeGreaterThanOrEqual(2);
    expect(created.record.functionalSummary).not.toContain('9876543210');
    expect(created.record.functionalSummary).not.toContain('asthma');
    expect(created.record.officiallyConfirmed).toBe(false);

    const jsonExport = buildSafeExportPayload([created.record], {}, REF_DATE);
    expect(jsonExport.officiallyConfirmed).toBe(false);
    expect(jsonExport.cases[0].officiallyConfirmed).toBe(false);

    const csv = buildSafeCsvExport([created.record], REF_DATE, {});
    expect(csv).toContain('"\'=CMD|calc! State Exam"');
    expect(csv).toContain('FALSE (Informational Only)');
  });

  it('rejects invalid dates and missing functional categories on intake', () => {
    const badDate = createAccommodationCase(
      {
        maskedCaseRef: 'EXA-BAD-01',
        examTitle: 'Valid Exam Title',
        jurisdictionId: 'central_upsc_ssc',
        accommodationCategoryIds: ['scribe_or_reader'],
        examDate: '2026-02-30',
      },
      'candidate_preparer',
      REF_DATE,
    );
    expect(badDate.ok).toBe(false);

    const noCat = createAccommodationCase(
      {
        maskedCaseRef: 'EXA-BAD-02',
        examTitle: 'Valid Exam Title',
        jurisdictionId: 'central_upsc_ssc',
        accommodationCategoryIds: [],
      },
      'candidate_preparer',
      REF_DATE,
    );
    expect(noCat.ok).toBe(false);
  });
});

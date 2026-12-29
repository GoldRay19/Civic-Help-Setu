import { describe, it, expect } from 'vitest';
import {
  DEMO_CASES,
  JURISDICTION_CONFIGS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  applyJurisdictionConfigOverride,
  applyStageTransition,
  buildSanitizedExportSummary,
  canTransitionStage,
  diffDaysUtc,
  evaluatePortabilityCompatibility,
  evaluatePortabilityRenewalCase,
  evaluateRenewalEligibility,
  evaluateSourceFreshness,
  resolveAmbiguity,
  resolveEffectiveJurisdictionConfig,
} from './engine.js';
import {
  AMBIGUITY_STATUSES,
  PORTABILITY_STATUSES,
  RENEWAL_STATUSES,
  UNCERTAINTY_LEVELS,
  USER_ROLES,
  createDefaultCaseInput,
} from './schema.js';

describe('engine.js (#7501)', () => {
  const asOf = '2026-12-29';

  it('computes exact UTC day differences and handles invalid dates safely', () => {
    expect(diffDaysUtc('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffDaysUtc('2026-12-29', '2026-12-29')).toBe(0);
    expect(diffDaysUtc('2026-02-30', '2026-12-29')).toBeNull();
    expect(diffDaysUtc('bad-date', '2026-12-29')).toBeNull();
  });

  it('evaluates source freshness across fresh, stale, conflicting, and unverified states', () => {
    const mh = OFFICIAL_SOURCES.find((s) => s.id === 'src-mh-mbocwwb');
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-bocw');
    const dl = OFFICIAL_SOURCES.find((s) => s.id === 'src-dl-dbocwwb');

    expect(evaluateSourceFreshness(mh, asOf).freshnessStatus).toBe('fresh');
    expect(evaluateSourceFreshness(up, asOf).freshnessStatus).toBe('stale');
    expect(evaluateSourceFreshness(up, asOf).uncertainty).toBe(UNCERTAINTY_LEVELS.STALE_REFERENCE);
    expect(evaluateSourceFreshness(dl, asOf).freshnessStatus).toBe('conflicting');
    expect(evaluateSourceFreshness(null, asOf).freshnessStatus).toBe('unverified');
    expect(
      evaluateSourceFreshness({ ...mh, lastVerifiedDate: '2027-05-01' }, asOf).freshnessStatus,
    ).toBe('unverified');
  });

  it('handles renewal status boundary conditions accurately', () => {
    const mhConfig = JURISDICTION_CONFIGS.maharashtra;
    const base = { ...createDefaultCaseInput(), originJurisdictionId: 'maharashtra', workerAge: 35, workedDaysLast12Months: 90 };

    // Active well before 60-day advance window
    expect(evaluateRenewalEligibility({ ...base, expiryDate: '2027-06-01' }, mhConfig, asOf).status).toBe(
      RENEWAL_STATUSES.ACTIVE_VALID,
    );

    // Exact advance renewal window boundary (60 days left)
    expect(evaluateRenewalEligibility({ ...base, expiryDate: '2027-02-27' }, mhConfig, asOf).status).toBe(
      RENEWAL_STATUSES.RENEWAL_DUE_SOON,
    );

    // Exact expiry day (0 days left)
    expect(evaluateRenewalEligibility({ ...base, expiryDate: '2026-12-29' }, mhConfig, asOf).status).toBe(
      RENEWAL_STATUSES.RENEWAL_DUE_SOON,
    );

    // Expired inside 90-day grace window
    const grace = evaluateRenewalEligibility({ ...base, expiryDate: '2026-11-29' }, mhConfig, asOf);
    expect(grace.status).toBe(RENEWAL_STATUSES.GRACE_PERIOD_ACTIVE);
    expect(grace.daysPastExpiry).toBe(30);
    expect(grace.graceDaysRemaining).toBe(60);

    // Past 90-day grace window with condonation enabled
    const lapsed = evaluateRenewalEligibility({ ...base, expiryDate: '2026-06-01' }, mhConfig, asOf);
    expect(lapsed.status).toBe(RENEWAL_STATUSES.LAPSED_CONDONATION_CHECK);

    // Past grace window with condonation disabled
    const noCondonation = evaluateRenewalEligibility(
      { ...base, expiryDate: '2026-06-01' },
      { ...mhConfig, condonationPossibleAfterGrace: false },
      asOf,
    );
    expect(noCondonation.status).toBe(RENEWAL_STATUSES.RE_REGISTRATION_LIKELY);

    // Out-of-range age
    expect(evaluateRenewalEligibility({ ...base, workerAge: 16 }, mhConfig, asOf).status).toBe(
      RENEWAL_STATUSES.INELIGIBLE_AGE_WINDOW,
    );
    expect(evaluateRenewalEligibility({ ...base, workerAge: 62 }, mhConfig, asOf).status).toBe(
      RENEWAL_STATUSES.INELIGIBLE_AGE_WINDOW,
    );

    // Missing expiry date
    expect(evaluateRenewalEligibility({ ...base, expiryDate: '' }, mhConfig, asOf).status).toBe(
      RENEWAL_STATUSES.INSUFFICIENT_DATA,
    );

    // Unregistered worker
    expect(
      evaluateRenewalEligibility({ ...base, registrationStatus: 'unregistered' }, mhConfig, asOf).status,
    ).toBe(RENEWAL_STATUSES.RE_REGISTRATION_LIKELY);
  });

  it('detects dual-registration conflict, cycle mismatch, and NOC portability rules', () => {
    const dualCase = DEMO_CASES.find((d) => d.id === 'demo-dual-reg-delhi').input;
    const evaluation = evaluatePortabilityRenewalCase(dualCase, { asOfDate: asOf });

    expect(evaluation.portability.status).toBe(PORTABILITY_STATUSES.DUAL_REGISTRATION_RISK);
    expect(evaluation.portability.nocRequired).toBe(true);
    expect(evaluation.blockingAmbiguityCount).toBeGreaterThan(0);
    expect(evaluation.ambiguities.some((a) => a.code === 'AMB_DUAL_REGISTRATION')).toBe(true);
    expect(evaluation.ambiguities.some((a) => a.code === 'AMB_PENDING_CLAIM')).toBe(true);
    expect(evaluation.ambiguities.some((a) => a.code === 'AMB_NOC_REQUIRED')).toBe(true);

    const pensionCase = DEMO_CASES.find((d) => d.id === 'demo-pension-lapse').input;
    const pensionEval = evaluatePortabilityRenewalCase(pensionCase, { asOfDate: asOf });
    expect(pensionEval.portability.cycleMismatch).toBe(true);
    expect(pensionEval.ambiguities.some((a) => a.code === 'AMB_PENSION_CONTINUITY')).toBe(true);
    expect(pensionEval.ambiguities.some((a) => a.code === 'AMB_LOW_WORK_DAYS')).toBe(true);
    expect(pensionEval.ambiguities.some((a) => a.code === 'AMB_CYCLE_MISMATCH')).toBe(true);

    // Single-state case avoids cross-state checks
    const intra = evaluatePortabilityCompatibility(
      { ...createDefaultCaseInput(), isInterStateMove: false, requestedBenefitIds: ['education'] },
      JURISDICTION_CONFIGS.maharashtra,
      JURISDICTION_CONFIGS.maharashtra,
      { uncertainty: UNCERTAINTY_LEVELS.CONFIRMED_RULE },
    );
    expect(intra.isCrossState).toBe(false);
    expect(intra.cycleMismatch).toBe(false);
  });

  it('enforces role-based workflow transitions and blocks official handoff with blocking ambiguities', () => {
    // Disallowed jump
    expect(
      canTransitionStage({
        currentStage: 'intake_orientation',
        targetStage: 'official_handoff',
        actorRole: USER_ROLES.WORKER_APPLICANT,
        openBlockingAmbiguities: 0,
      }).allowed,
    ).toBe(false);

    // Disallowed role for ambiguity_review exit
    expect(
      canTransitionStage({
        currentStage: 'ambiguity_review',
        targetStage: 'evidence_readiness',
        actorRole: USER_ROLES.WORKER_APPLICANT,
        openBlockingAmbiguities: 0,
      }).allowed,
    ).toBe(false);

    // Blocking ambiguity prevents advancing to official_handoff even for reviewer
    expect(
      canTransitionStage({
        currentStage: 'ambiguity_review',
        targetStage: 'official_handoff',
        actorRole: USER_ROLES.CASE_REVIEWER,
        openBlockingAmbiguities: 1,
      }).allowed,
    ).toBe(false);

    // Valid transition records a version history entry
    const start = { ...createDefaultCaseInput(), currentStage: 'intake_orientation' };
    const result = applyStageTransition({
      caseInput: start,
      targetStage: 'renewal_check',
      actorRole: USER_ROLES.WORKER_APPLICANT,
      rationale: 'Completed initial orientation facts',
      ambiguities: [],
      asOfDate: asOf,
    });
    expect(result.ok).toBe(true);
    expect(result.nextCaseInput.currentStage).toBe('renewal_check');
    expect(result.versionEntry.action).toBe('stage_transition');
  });

  it('gates ambiguity resolution by role and rationale length and logs history', () => {
    const dualCase = DEMO_CASES.find((d) => d.id === 'demo-dual-reg-delhi').input;
    const evaluation = evaluatePortabilityRenewalCase(dualCase, { asOfDate: asOf });

    // Worker cannot resolve
    const denied = resolveAmbiguity({
      ambiguities: evaluation.ambiguities,
      ambiguityId: 'amb-dual-registration',
      actorRole: USER_ROLES.WORKER_APPLICANT,
      nextStatus: AMBIGUITY_STATUSES.RESOLVED_GUIDANCE,
      resolutionRationale: 'Checked with office and clarified guidance.',
      asOfDate: asOf,
    });
    expect(denied.ok).toBe(false);

    // Short rationale rejected
    const tooShort = resolveAmbiguity({
      ambiguities: evaluation.ambiguities,
      ambiguityId: 'amb-dual-registration',
      actorRole: USER_ROLES.CASE_REVIEWER,
      nextStatus: AMBIGUITY_STATUSES.RESOLVED_GUIDANCE,
      resolutionRationale: 'ok',
      asOfDate: asOf,
    });
    expect(tooShort.ok).toBe(false);

    // Authorized reviewer succeeds and clears blocking status
    const okRes = resolveAmbiguity({
      ambiguities: evaluation.ambiguities,
      ambiguityId: 'amb-dual-registration',
      actorRole: USER_ROLES.CASE_REVIEWER,
      nextStatus: AMBIGUITY_STATUSES.ESCALATED_OFFICIAL,
      resolutionRationale: 'Escalated to district office for official board reconciliation.',
      uncertaintyOverride: UNCERTAINTY_LEVELS.PENDING_VERIFICATION,
      asOfDate: asOf,
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.versionEntry.entityType).toBe('ambiguity_item');
    const updated = okRes.ambiguities.find((a) => a.id === 'amb-dual-registration');
    expect(updated.status).toBe(AMBIGUITY_STATUSES.ESCALATED_OFFICIAL);
    expect(updated.uncertaintyOverride).toBe(UNCERTAINTY_LEVELS.PENDING_VERIFICATION);
  });

  it('validates and authorizes jurisdiction config overrides and handles unknown jurisdiction fallback', () => {
    const fallback = resolveEffectiveJurisdictionConfig('nonexistent_state');
    expect(fallback.fallbackUsed).toBe(true);
    expect(fallback.config.id).toBe('central');

    const baseConfig = JURISDICTION_CONFIGS.maharashtra;
    const denied = applyJurisdictionConfigOverride({
      baseConfig,
      overridePatch: { gracePeriodDays: 120 },
      actorRole: USER_ROLES.WORKER_APPLICANT,
      rationale: 'Updated per circular dated 2026-12-01',
      asOfDate: asOf,
    });
    expect(denied.ok).toBe(false);

    const invalidPatch = applyJurisdictionConfigOverride({
      baseConfig,
      overridePatch: { gracePeriodDays: 9999 },
      actorRole: USER_ROLES.SOURCE_STEWARD,
      rationale: 'Testing invalid grace period bounds',
      asOfDate: asOf,
    });
    expect(invalidPatch.ok).toBe(false);

    const validOverride = applyJurisdictionConfigOverride({
      baseConfig,
      overridePatch: { gracePeriodDays: 120 },
      actorRole: USER_ROLES.SOURCE_STEWARD,
      rationale: 'Verified updated state circular dated 2026-12-01 on official portal.',
      asOfDate: asOf,
    });
    expect(validOverride.ok).toBe(true);
    expect(validOverride.config.gracePeriodDays).toBe(120);
    expect(validOverride.versionEntry.action).toBe('config_override_applied');

    // Invalid override stored externally is safely ignored by resolver
    const safeResolve = resolveEffectiveJurisdictionConfig('maharashtra', {
      maharashtra: { ageMin: 99, ageMax: 10 },
    });
    expect(safeResolve.hasOverride).toBe(false);
    expect(safeResolve.validationErrors.length).toBeGreaterThan(0);
  });

  it('flags money-demand integrity alerts and builds sanitized export summaries', () => {
    const evalRes = evaluatePortabilityRenewalCase(
      {
        ...createDefaultCaseInput(),
        moneyDemanded: true,
        notes: 'Caller asked phone 9876543210 and Aadhaar 2345 6789 0123 for renewal',
      },
      { asOfDate: asOf },
    );
    expect(evalRes.ambiguities.some((a) => a.code === 'AMB_INTEGRITY_FLAG')).toBe(true);
    expect(evalRes.redactedFields).toContain('notes');

    const summary = buildSanitizedExportSummary(evalRes, { versionHistory: [{}] });
    const text = JSON.stringify(summary);
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('2345 6789 0123');
    expect(summary.boundary).toBe('informational_guidance');
    expect(summary.versionHistoryCount).toBe(1);
  });
});

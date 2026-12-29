import { describe, expect, it } from 'vitest';
import {
  ELIGIBILITY_RULES,
  OFFICIAL_SOURCES,
  OPERATORS,
  SOURCE_INDEX,
} from './catalog.js';
import {
  buildCorrectionPlan,
  buildRenewalPlan,
  buildSafeChecklistSummary,
  compareRuleVersions,
  evaluateEligibility,
  evaluateSourceFreshness,
  exportSourcesCsv,
  filterOfficialSources,
  formatCorrectionDraft,
  formatGapReportDraft,
  getDocumentVariants,
  resolveEscalationLadder,
  VERDICT_CODES,
} from './engine.js';

const BASE_STUDENT = {
  operatorId: 'maharashtra_msrtc',
  passCategory: 'student',
  workflow: 'new_application',
  serviceClass: 'ordinary',
  cardStatus: 'not_applied',
  domicileStatus: 'state_resident',
  studentMode: 'regular_recognized',
  hasInstitutionAttestation: true,
  applicantAge: '',
  disabilityPercent: '',
  disabilityCertType: 'permanent_udid',
  needsEscort: false,
  expiryDate: '',
  referenceDate: '2026-12-29',
};

describe('catalog provenance and source integrity', () => {
  it('links every operator and active rule to an existing official source', () => {
    OPERATORS.forEach((op) => {
      expect(SOURCE_INDEX[op.sourceId], `operator ${op.id} source`).toBeDefined();
      expect(SOURCE_INDEX[op.grievanceSourceId], `operator ${op.id} grievance source`).toBeDefined();
    });
    ELIGIBILITY_RULES.forEach((rule) => {
      expect(SOURCE_INDEX[rule.sourceId], `rule ${rule.id} source`).toBeDefined();
      expect(rule.ruleVersion).toBeTruthy();
      expect(rule.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it('never uses non-HTTPS URLs on active official sources', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      if (src.dataStatus !== 'unavailable') {
        expect(src.url.startsWith('https://'), `${src.id} url`).toBe(true);
      } else {
        expect(src.url).toBe('');
      }
    });
  });
});

describe('evaluateSourceFreshness', () => {
  it('classifies verified, stale, conflicting, expired, missing, and unavailable records transparently', () => {
    expect(evaluateSourceFreshness(SOURCE_INDEX['src-morth-parivahan'], '2026-12-29').status).toBe(
      'verified',
    );
    expect(evaluateSourceFreshness(SOURCE_INDEX['src-up-upsrtc-stale'], '2026-12-29').status).toBe(
      'stale',
    );
    expect(
      evaluateSourceFreshness(SOURCE_INDEX['src-gujarat-gsrtc-renewal-portal'], '2026-12-29')
        .status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(SOURCE_INDEX['src-illustrative-expired-window'], '2026-12-29')
        .status,
    ).toBe('expired');
    expect(
      evaluateSourceFreshness(SOURCE_INDEX['src-telangana-tgsrtc-missing'], '2026-12-29').status,
    ).toBe('missing_fields');
    expect(
      evaluateSourceFreshness(SOURCE_INDEX['src-illustrative-unavailable-portal'], '2026-12-29')
        .status,
    ).toBe('unavailable');
    expect(evaluateSourceFreshness(null, '2026-12-29').status).toBe('unavailable');
  });

  it('detects staleness dynamically when reference date moves past 120 days', () => {
    const res = evaluateSourceFreshness(SOURCE_INDEX['src-delhi-dtc'], '2027-06-01');
    expect(res.isStale).toBe(true);
    expect(res.status).toBe('stale');
  });
});

describe('evaluateEligibility core branching and jurisdiction differences', () => {
  it('evaluates eligible regular student with attestation as potentially eligible (never guaranteed)', () => {
    const res = evaluateEligibility(BASE_STUDENT);
    expect(res.ok).toBe(true);
    expect(res.verdict).toBe(VERDICT_CODES.POTENTIALLY_ELIGIBLE);
    expect(res.verdictLabel.toLowerCase()).toContain('verify');
    expect(res.feeInfo.status).toBe('not_verified');
  });

  it('flags missing attestation and AC/Volvo service class as conditional exceptions', () => {
    const res = evaluateEligibility({
      ...BASE_STUDENT,
      operatorId: 'karnataka_bmtc',
      serviceClass: 'ac_volvo',
      hasInstitutionAttestation: false,
    });
    expect(res.verdict).toBe(VERDICT_CODES.CONDITIONAL_WITH_EXCEPTIONS);
    expect(res.operatorExceptions.some((item) => item.includes('Vajra'))).toBe(true);
  });

  it('blocks private coaching institutes and marks distance learning as cannot determine', () => {
    const coaching = evaluateEligibility({ ...BASE_STUDENT, studentMode: 'coaching_private' });
    expect(coaching.verdict).toBe(VERDICT_CODES.NOT_ELIGIBLE_UNDER_RULE);

    const distance = evaluateEligibility({ ...BASE_STUDENT, studentMode: 'distance_or_open' });
    expect(distance.verdict).toBe(VERDICT_CODES.CANNOT_DETERMINE);
  });

  it('applies verified MSRTC senior slabs (65+, 75+) while refusing to guess BEST/other state cutoffs', () => {
    const below = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'senior_citizen',
      applicantAge: '62',
    });
    expect(below.verdict).toBe(VERDICT_CODES.NOT_ELIGIBLE_UNDER_RULE);

    const mid = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'senior_citizen',
      applicantAge: '68',
    });
    expect(mid.verdict).toBe(VERDICT_CODES.POTENTIALLY_ELIGIBLE);

    const amrit = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'senior_citizen',
      applicantAge: '76',
    });
    expect(amrit.ruleTrace.some((t) => t.label.includes('Amrit Varishtha'))).toBe(true);

    const bestUnknown = evaluateEligibility({
      ...BASE_STUDENT,
      operatorId: 'maharashtra_best',
      passCategory: 'senior_citizen',
      applicantAge: '68',
    });
    expect(bestUnknown.verdict).toBe(VERDICT_CODES.CANNOT_DETERMINE);
    expect(bestUnknown.ruleTrace.some((t) => t.label.includes('NOT verified'))).toBe(true);
  });

  it('handles disability UDID expiry, <40% benchmark, and escort endorsement', () => {
    const expiredCert = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'disability',
      disabilityPercent: '50',
      disabilityCertType: 'temporary_udid_expired',
    });
    expect(expiredCert.verdict).toBe(VERDICT_CODES.NOT_ELIGIBLE_UNDER_RULE);

    const below40 = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'disability',
      disabilityPercent: '35',
      disabilityCertType: 'permanent_udid',
    });
    expect(below40.verdict).toBe(VERDICT_CODES.NOT_ELIGIBLE_UNDER_RULE);

    const withEscort = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'disability',
      disabilityPercent: '60',
      disabilityCertType: 'permanent_udid',
      needsEscort: true,
    });
    expect(withEscort.verdict).toBe(VERDICT_CODES.CONDITIONAL_WITH_EXCEPTIONS);
    expect(withEscort.ruleTrace.some((t) => t.step === 'escort_endorsement')).toBe(true);
  });

  it('prevents Railway/Metro conflation with state bus passes', () => {
    const res = evaluateEligibility({
      ...BASE_STUDENT,
      serviceClass: 'railway_or_metro',
    });
    expect(res.verdict).toBe(VERDICT_CODES.WRONG_MODE);
    expect(res.nonConflationNotice).toContain('Indian Railways');
  });

  it('flags UPSRTC stale source, GSRTC conflicting window, and TGSRTC missing tariff table', () => {
    const up = evaluateEligibility({ ...BASE_STUDENT, operatorId: 'uttar_pradesh_upsrtc' });
    expect(up.verdict).toBe(VERDICT_CODES.CHECK_STALE_OR_EXPIRED);

    const guj = evaluateEligibility({ ...BASE_STUDENT, operatorId: 'gujarat_gsrtc' });
    expect(guj.verdict).toBe(VERDICT_CODES.CANNOT_DETERMINE);
    expect(guj.deadlineInfo.status).toBe('conflicting');

    const tg = evaluateEligibility({ ...BASE_STUDENT, operatorId: 'telangana_tgsrtc' });
    expect(tg.dataQualityAlerts.some((a) => a.includes('TGSRTC missing tariff'))).toBe(true);
  });

  it('returns validation error on invalid operator, bad date, or out-of-range percentage', () => {
    const badOp = evaluateEligibility({ ...BASE_STUDENT, operatorId: 'fake_bus' });
    expect(badOp.ok).toBe(false);
    expect(badOp.verdict).toBe(VERDICT_CODES.VALIDATION_ERROR);

    const badPct = evaluateEligibility({
      ...BASE_STUDENT,
      passCategory: 'disability',
      disabilityPercent: '140',
    });
    expect(badPct.ok).toBe(false);
    expect(badPct.validationErrors.disabilityPercent).toBeTruthy();

    const badDate = evaluateEligibility({ ...BASE_STUDENT, expiryDate: '2026-02-29' });
    expect(badDate.ok).toBe(false);
    expect(badDate.validationErrors.expiryDate).toBeTruthy();
  });
});

describe('renewal planner, document variants, rule history, correction, and exports', () => {
  it('computes calendar countdown across expired, today, due soon, upcoming, and invalid dates', () => {
    expect(
      buildRenewalPlan({ operatorId: 'delhi_dtc', expiryDate: '2026-12-20' }, '2026-12-29').status,
    ).toBe('expired');
    expect(
      buildRenewalPlan({ operatorId: 'delhi_dtc', expiryDate: '2026-12-29' }, '2026-12-29').status,
    ).toBe('expires_today');
    expect(
      buildRenewalPlan({ operatorId: 'delhi_dtc', expiryDate: '2027-01-03' }, '2026-12-29').status,
    ).toBe('due_within_7_days');
    expect(
      buildRenewalPlan({ operatorId: 'delhi_dtc', expiryDate: '2027-01-20' }, '2026-12-29').status,
    ).toBe('upcoming_30_days');
    expect(
      buildRenewalPlan({ operatorId: 'delhi_dtc', expiryDate: '2026-02-30' }, '2026-12-29').status,
    ).toBe('invalid_date');
  });

  it('prioritizes workflow-specific document variants and operator notes', () => {
    const docs = getDocumentVariants('student', 'renewal', 'tamil_nadu_mtc');
    expect(docs[0].workflow).toBe('renewal');
    expect(docs[0].operatorSpecificNote).toContain('EMIS');
  });

  it('exposes superseded and current rule versions', () => {
    const history = compareRuleVersions('senior_citizen');
    expect(history.current.ruleVersion).toBe('2.0');
    expect(history.superseded.length).toBeGreaterThanOrEqual(1);
    expect(history.superseded[0].supersededBy).toBe('rule-senior-v2');
  });

  it('includes municipal escalation tier for BEST and excludes it for MSRTC', () => {
    const bestLadder = resolveEscalationLadder('maharashtra_best', 'smartcard_unreadable_or_lost');
    const msrtcLadder = resolveEscalationLadder('maharashtra_msrtc', 'conductor_refusal_or_overcharge');
    expect(bestLadder.some((t) => t.level === 'municipal')).toBe(true);
    expect(msrtcLadder.some((t) => t.level === 'municipal')).toBe(false);
    expect(buildCorrectionPlan({ operatorId: 'delhi_dtc', passCategory: 'disability', issueCode: 'udid_expired_or_escort_missing' }).correctiveSteps.length).toBeGreaterThan(0);
  });

  it('filters sources and generates safe, redacted summaries and formula-safe CSV', () => {
    const conflicts = filterOfficialSources({ status: 'conflicting' }, '2026-12-29');
    expect(conflicts.length).toBe(2);
    const noIllustrative = filterOfficialSources({ includeIllustrative: false }, '2026-12-29');
    expect(noIllustrative.every((s) => s.dataKind === 'official_reference')).toBe(true);

    const evaluation = evaluateEligibility(BASE_STUDENT);
    const summary = buildSafeChecklistSummary(evaluation, BASE_STUDENT);
    expect(summary).toContain('NOT affiliated with any government');

    const csv = exportSourcesCsv([
      {
        ...SOURCE_INDEX['src-morth-parivahan'],
        title: '=HYPERLINK("https://evil.test","click")',
        freshness: evaluateSourceFreshness(SOURCE_INDEX['src-morth-parivahan'], '2026-12-29'),
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);

    const draft = formatCorrectionDraft({
      operatorId: 'delhi_dtc',
      passCategory: 'student',
      issueCode: 'institution_attestation_missing',
      shortSummary: 'Call me at 9876543210 or email test@example.com, Aadhaar 1234 5678 9012',
    });
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('test@example.com');
    expect(draft).not.toContain('1234 5678 9012');

    const gap = formatGapReportDraft({
      operatorId: 'gujarat_gsrtc',
      gapType: 'conflicting_rule',
      officialReferenceUrl: 'https://pass.gsrtc.in/?token=secret',
      details: 'See OTP: 123456 on portal',
    });
    expect(gap).not.toContain('token=secret');
    expect(gap).not.toContain('123456');
  });
});

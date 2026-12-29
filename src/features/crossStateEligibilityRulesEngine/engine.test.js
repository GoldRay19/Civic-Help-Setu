import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from './catalog.js';
import {
  buildPlainTextSummary,
  createWorkspaceEngine,
  evaluateEligibilityRules,
  evaluateSourceFreshness,
  resolveJurisdictionPath,
  validateCatalog,
} from './engine.js';
import { isOfficialUrl } from './schema.js';

describe('DEFAULT_CATALOG integrity', () => {
  it('passes full schema validation with zero errors and only official HTTPS source URLs', () => {
    const validation = validateCatalog(DEFAULT_CATALOG);
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);
    DEFAULT_CATALOG.sources.forEach((src) => {
      expect(isOfficialUrl(src.url), `Expected official HTTPS URL for ${src.id}`).toBe(true);
    });
  });
});

describe('evaluateSourceFreshness boundary cases', () => {
  const baseSource = {
    id: 'src',
    url: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-07-01',
    effectiveFrom: '2026-06-01',
    effectiveTo: '2027-01-01',
    status: 'verified',
  };

  it('treats exactly 180 days as verified and 181 days as stale', () => {
    expect(evaluateSourceFreshness(baseSource, '2026-12-28', 180).effectiveStatus).toBe('verified');
    expect(evaluateSourceFreshness(baseSource, '2026-12-29', 180).effectiveStatus).toBe('stale');
  });

  it('applies half-open [effectiveFrom, effectiveTo) date boundaries', () => {
    const windowSource = { ...baseSource, lastVerifiedAt: '2026-12-01' };
    expect(evaluateSourceFreshness(windowSource, '2026-05-31').effectiveStatus).toBe('not_yet_effective');
    expect(evaluateSourceFreshness(windowSource, '2026-06-01').effectiveStatus).toBe('verified');
    expect(evaluateSourceFreshness(windowSource, '2026-12-31').effectiveStatus).toBe('verified');
    expect(evaluateSourceFreshness(windowSource, '2027-01-01').effectiveStatus).toBe('expired');
  });
});

describe('resolveJurisdictionPath', () => {
  it('resolves national, state, district, and municipality hierarchies cleanly', () => {
    expect(resolveJurisdictionPath({}).level).toBe('national');
    expect(resolveJurisdictionPath({ state: 'Maharashtra' }).level).toBe('state');
    expect(resolveJurisdictionPath({ state: 'Maharashtra', district: 'Pune' }).level).toBe('district');
    expect(
      resolveJurisdictionPath({
        state: 'Maharashtra',
        district: 'Pune',
        municipality: 'Pune Municipal Corporation (PMC)',
      }).level
    ).toBe('municipality');
  });

  it('refuses unrecognised states and municipality-without-district instead of guessing', () => {
    const unknown = resolveJurisdictionPath({ state: 'Atlantis' });
    expect(unknown.resolved).toBe(false);
    expect(unknown.level).toBe('unresolved');

    const missingDistrict = resolveJurisdictionPath({
      state: 'Maharashtra',
      municipality: 'Pune Municipal Corporation (PMC)',
    });
    expect(missingDistrict.resolved).toBe(false);
    expect(missingDistrict.error).toContain('District');
  });
});

describe('evaluateEligibilityRules branching, overrides, conflicts, and gaps', () => {
  it('evaluates PM Vishwakarma branching: meets_criteria, does_not_meet_criteria, and needs_information', () => {
    const fullEligible = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      jurisdiction: {
        state: 'Maharashtra',
        district: 'Pune',
        municipality: 'Pune Municipal Corporation (PMC)',
      },
      applicantCategory: 'pwd_applicant',
      asOfDate: '2026-12-28',
      applicantInput: {
        age: 32,
        listedTraditionalTrade: true,
        selfEmployedUnorganised: true,
        priorSimilarLoanStatus: 'none',
        anotherFamilyMemberRegistered: false,
        governmentServiceInFamily: false,
      },
    });

    expect(fullEligible.outcome).toBe('meets_criteria');
    expect(fullEligible.advisoryOnly).toBe(true);
    expect(fullEligible.requiresHumanDecision).toBe(true);
    expect(fullEligible.liveIntegration).toBe(false);
    // PMC overrides national portal & authority and records audit trail
    expect(fullEligible.details.portal.value).toBe('https://pmc.gov.in/');
    expect(fullEligible.overrides.length).toBeGreaterThan(0);
    // Inherited national enrolment-channel conflict is preserved even after municipal override
    expect(fullEligible.conflicts.some((c) => c.kind === 'inherited_source_conflict' && c.field === 'portal')).toBe(true);
    // Missing deadline stays null (no invented dates)
    expect(fullEligible.details.deadline.value).toBeNull();
    expect(fullEligible.details.deadline.status).toBe('missing');
    // Expired legacy Maharashtra layer excluded on 2026-12-28
    expect(fullEligible.layers.expired.some((l) => l.id === 'pmv_mh_expired_legacy')).toBe(true);
    // PwD applicant category overlay adds targeted checklist item
    expect(fullEligible.evidenceChecklist.some((item) => item.id === 'pmv_pwd_note')).toBe(true);

    const ineligible = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      asOfDate: '2026-12-28',
      applicantInput: {
        age: 17,
        listedTraditionalTrade: true,
        selfEmployedUnorganised: true,
        priorSimilarLoanStatus: 'mudra_svanidhi_repaid',
        anotherFamilyMemberRegistered: false,
        governmentServiceInFamily: false,
      },
    });
    expect(ineligible.outcome).toBe('does_not_meet_criteria');
    expect(ineligible.criterionTrace.find((c) => c.id === 'pmv_age_18').status).toBe('not_met');
    // National portal preserves the real official CSC vs self-registration conflict
    expect(ineligible.details.portal.status).toBe('conflicting');
    expect(ineligible.details.portal.competingClaims.length).toBe(2);

    const partial = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      asOfDate: '2026-12-28',
      applicantInput: { age: 25 },
    });
    expect(partial.outcome).toBe('needs_information');
    expect(partial.missingFields.length).toBeGreaterThan(0);
  });

  it('flags stale Karnataka Seva Sindhu verification and supports Free Legal Aid ANY branching', () => {
    const ka = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      jurisdiction: { state: 'Karnataka' },
      asOfDate: '2026-12-28',
      applicantInput: {},
    });
    expect(ka.details.authority.status).toBe('stale');

    const legalAid = evaluateEligibilityRules({
      serviceId: 'free-legal-aid-eligibility',
      jurisdiction: { state: 'Delhi' },
      applicantCategory: 'woman_applicant',
      asOfDate: '2026-12-28',
      applicantInput: {
        statutoryCategoryQualifies: true,
        // income intentionally omitted — ANY branch still satisfies screening
      },
    });
    expect(legalAid.outcome).toBe('meets_criteria');
    expect(legalAid.details.portal.value).toBe('https://delhi.nalsa.gov.in/directory/');
    expect(legalAid.evidenceChecklist.some((item) => item.id === 'la_woman_doc')).toBe(true);
    expect(legalAid.details.fee.value).toBeNull();
    expect(legalAid.details.deadline.status).toBe('unavailable');
  });

  it('handles effective-date boundaries for PM Vishwakarma rule activation and archived window', () => {
    const beforeStart = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      asOfDate: '2026-12-06',
      applicantInput: { age: 30 },
    });
    expect(beforeStart.outcome).toBe('not_in_effect');
    expect(beforeStart.layers.notYetEffective.some((l) => l.id === 'pmv_national_base')).toBe(true);

    const duringLegacy = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      jurisdiction: { state: 'Maharashtra' },
      asOfDate: '2025-12-30',
      applicantInput: {},
    });
    expect(duringLegacy.layers.active.some((l) => l.id === 'pmv_mh_expired_legacy')).toBe(true);

    const onLegacyEnd = evaluateEligibilityRules({
      serviceId: 'pm-vishwakarma-registration',
      jurisdiction: { state: 'Maharashtra' },
      asOfDate: '2025-12-31',
      applicantInput: {},
    });
    expect(onLegacyEnd.layers.expired.some((l) => l.id === 'pmv_mh_expired_legacy')).toBe(true);
  });

  it('detects both equal-precedence cross-layer conflicts and contradictory rule logic', () => {
    const customCatalog = {
      meta: { version: 'test-1', referenceDate: '2026-12-28', staleThresholdDays: 180 },
      applicantCategories: [{ id: 'general', label: 'General' }],
      jurisdictionDirectory: [],
      sources: [
        {
          id: 's1',
          title: 'Source A',
          authority: 'Dept A',
          url: 'https://services.india.gov.in/',
          lastVerifiedAt: '2026-12-20',
          status: 'verified',
        },
        {
          id: 's2',
          title: 'Source B',
          authority: 'Dept B',
          url: 'https://pgportal.gov.in/',
          lastVerifiedAt: '2026-12-20',
          status: 'verified',
        },
      ],
      services: [
        {
          id: 'conflict-svc',
          title: 'Conflict Test Service',
          summary: 'Test',
          fieldSpecs: [{ field: 'age', kind: 'number', min: 0, max: 120, label: 'Age' }],
        },
      ],
      layers: [
        {
          id: 'layer_a',
          serviceId: 'conflict-svc',
          scope: 'national',
          title: 'Layer A',
          jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          sourceId: 's1',
          fee: { value: 'Schedule A', status: 'verified', sourceId: 's1', note: 'Fee per Source A' },
          ruleSet: {
            id: 'rs-conflict',
            service: 'conflict-svc',
            version: 1,
            effectiveFrom: '2026-01-01',
            title: 'Contradictory age rule',
            rule: {
              all: [
                { id: 'min_age', field: 'age', op: 'gte', value: 60, text: 'At least 60' },
                { id: 'max_age', field: 'age', op: 'lte', value: 30, text: 'At most 30' },
              ],
            },
          },
          criterionSources: { min_age: 's1', max_age: 's2' },
        },
        {
          id: 'layer_b',
          serviceId: 'conflict-svc',
          scope: 'national',
          title: 'Layer B',
          jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          sourceId: 's2',
          fee: { value: 'Schedule B', status: 'verified', sourceId: 's2', note: 'Fee per Source B' },
        },
      ],
    };

    const customEngine = createWorkspaceEngine(customCatalog);
    const result = customEngine.evaluate({
      serviceId: 'conflict-svc',
      applicantInput: { age: 40 },
    });

    expect(result.outcome).toBe('conflicting_rules');
    expect(result.details.fee.status).toBe('conflicting');
    expect(result.details.fee.competingClaims.length).toBe(2);
    expect(result.conflicts.some((c) => c.kind === 'cross_layer_divergence')).toBe(true);
    expect(result.conflicts.some((c) => c.kind === 'rule_logic_conflict')).toBe(true);
  });

  it('handles malformed catalogs, missing services, invalid dates, and redacted summary export', () => {
    expect(evaluateEligibilityRules({ catalog: null, serviceId: 'x' }).outcome).toBe('unavailable');
    expect(evaluateEligibilityRules({ serviceId: 'does-not-exist' }).outcome).toBe('unavailable');

    const badDate = evaluateEligibilityRules({
      serviceId: 'municipal-service-charter-check',
      asOfDate: '2026-02-30',
      applicantInput: { withinMunicipalLimits: true },
    });
    expect(badDate.ok).toBe(false);
    expect(badDate.validationErrors.asOfDate).toBeDefined();

    const okResult = evaluateEligibilityRules({
      serviceId: 'municipal-service-charter-check',
      jurisdiction: {
        state: 'Tamil Nadu',
        district: 'Chennai',
        municipality: 'Greater Chennai Corporation (GCC)',
      },
      applicantCategory: 'senior_citizen',
      applicantInput: {
        withinMunicipalLimits: true,
        hasAcknowledgementSlip: true,
        serviceNotifiedUnderRts: 'yes',
      },
    });
    expect(okResult.outcome).toBe('meets_criteria');
    expect(okResult.details.portal.value).toBe('https://chennaicorporation.gov.in/gcc/citizen-services/');

    const summary = buildPlainTextSummary({
      ...okResult,
      followUpSteps: [{ text: 'Never paste 9876543210 or 1234 5678 9012 in summaries.' }],
    });
    expect(summary).toContain('independent informational platform');
    expect(summary).toContain('chennaicorporation.gov.in');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('1234 5678 9012');
    expect(summary).toContain('[REDACTED]');
  });
});

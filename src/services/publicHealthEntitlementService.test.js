import { describe, it, expect } from 'vitest';
import {
  GRIEVANCE_ROUTES,
  NON_AUTOMATIC_ELIGIBILITY_NOTICE,
  NON_GUARANTEE_DISCLAIMER,
  PUBLIC_HEALTH_SCHEMES,
  PUBLIC_HEALTH_SCHEME_RULES,
  STATE_IMPLEMENTATION_RECORDS,
} from '../data/publicHealthEntitlementData';
import {
  buildSafeAnalyticsEvent,
  buildSafeShareUrl,
  evaluatePublicHealthPathways,
  filterSchemeRules,
  filterStateImplementations,
  getEffectiveRuleState,
  getLocalizedEntry,
  getStateImplementationGuidance,
  hasSensitivePersonalData,
  isSourceStale,
  validateRuleProvenance,
} from './publicHealthEntitlementService';

describe('publicHealthEntitlementService', () => {
  it('validates provenance and jurisdiction metadata for every scheme, rule, state record, and grievance route', () => {
    for (const scheme of PUBLIC_HEALTH_SCHEMES) {
      const res = validateRuleProvenance(scheme);
      expect(res.valid, `${scheme.id}: ${res.errors.join('; ')}`).toBe(true);
    }
    for (const rule of PUBLIC_HEALTH_SCHEME_RULES) {
      const res = validateRuleProvenance(rule);
      expect(res.valid, `${rule.id}: ${res.errors.join('; ')}`).toBe(true);
    }
    for (const rec of STATE_IMPLEMENTATION_RECORDS) {
      const res = validateRuleProvenance(rec);
      expect(res.valid, `${rec.id}: ${res.errors.join('; ')}`).toBe(true);
    }
    for (const route of GRIEVANCE_ROUTES) {
      const res = validateRuleProvenance(route);
      expect(res.valid, `${route.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('distinguishes disability certification from health-insurance eligibility and never auto-qualifies', () => {
    const incomplete = evaluatePublicHealthPathways({});
    expect(incomplete.status).toBe('incomplete');
    expect(incomplete.validationError).toBeTruthy();
    expect(incomplete.autoQualifiedByDisability).toBe(false);

    const certOnly = evaluatePublicHealthPathways({
      certificationStatus: 'udid_40_plus',
      disabilityGroup: 'other_rpwd_21',
      householdContext: 'none_of_above',
      state: 'Tamil Nadu',
      referenceDate: '2026-12-19',
    });
    expect(certOnly.autoQualifiedByDisability).toBe(false);
    expect(certOnly.certificationNotice).toBe(NON_AUTOMATIC_ELIGIBILITY_NOTICE);
    expect(certOnly.disclaimer).toBe(NON_GUARANTEE_DISCLAIMER);
    expect(certOnly.excludedOrConditional.some((s) => s.schemeId === 'ab-pmjay')).toBe(true);
    expect(certOnly.excludedOrConditional.some((s) => s.schemeId === 'niramaya')).toBe(true);
    expect(certOnly.potentiallyApplicable.some((s) => s.schemeId === 'nhm-free-care')).toBe(true);
    expect(certOnly.stateGuidance.hasSpecificRecord).toBe(true);

    const ntNoCert = evaluatePublicHealthPathways({
      certificationStatus: 'no_certificate',
      disabilityGroup: 'national_trust_4',
      householdContext: 'secc_or_state_ration',
      state: 'Bihar',
      referenceDate: '2026-12-19',
    });
    const niramayaPath = ntNoCert.potentiallyApplicable.find((s) => s.schemeId === 'niramaya');
    expect(niramayaPath?.statusLabel).toContain('Prerequisite required');
    expect(ntNoCert.potentiallyApplicable.some((s) => s.schemeId === 'ab-pmjay')).toBe(true);
    expect(ntNoCert.stateGuidance.hasSpecificRecord).toBe(false);
    expect(ntNoCert.stateGuidance.status).toBe('awaiting_verification');
    expect(ntNoCert.stateGuidance.notice).toContain('Bihar');

    const rareEsic = evaluatePublicHealthPathways({
      certificationStatus: 'udid_40_plus',
      disabilityGroup: 'rare_or_blood_disorder',
      householdContext: 'esic_or_cghs',
      state: 'Kerala',
      referenceDate: '2026-12-19',
    });
    expect(rareEsic.potentiallyApplicable.some((s) => s.schemeId === 'esic-cghs')).toBe(true);
    expect(rareEsic.potentiallyApplicable.some((s) => s.schemeId === 'nprd-ran')).toBe(true);
  });

  it('detects stale sources and exposes active, expired, paused, unavailable, and unverified labels', () => {
    expect(isSourceStale('2026-12-19', '2026-12-19')).toBe(false);
    expect(isSourceStale('2025-01-01', '2026-12-19')).toBe(true);
    expect(isSourceStale(null, '2026-12-19')).toBe(true);

    const stale = getEffectiveRuleState(
      { status: 'active', lastVerifiedAt: '2025-01-01' },
      '2026-12-19'
    );
    expect(stale.isStale).toBe(true);
    expect(stale.effectiveLabel).toBe('awaiting_reverification');
    expect(stale.canShowVerifiedDetails).toBe(false);
    expect(stale.transparencyNotice).toContain('180 days');

    const expired = getEffectiveRuleState(
      { status: 'expired', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(expired.effectiveLabel).toBe('expired');
    expect(expired.canShowVerifiedDetails).toBe(false);
    expect(expired.transparencyNotice).toContain('Expired');

    const paused = getEffectiveRuleState(
      { status: 'paused', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(paused.effectiveLabel).toBe('paused');
    expect(paused.transparencyNotice).toContain('Paused');

    const unavailable = getEffectiveRuleState(
      { status: 'unavailable', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(unavailable.effectiveLabel).toBe('unavailable');
    expect(unavailable.transparencyNotice).toContain('Unavailable');

    const unverified = getEffectiveRuleState(
      { status: 'awaiting_verification', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(unverified.effectiveLabel).toBe('awaiting_verification');
    expect(unverified.transparencyNotice).toContain('Awaiting verification');
  });

  it('filters scheme rules and state implementations accurately by jurisdiction and status', () => {
    const expiredRules = filterSchemeRules({
      status: 'expired',
      referenceDate: '2026-12-19',
    });
    expect(expiredRules.some((r) => r.id === 'rule-legacy-rsby-schis-expired')).toBe(true);

    const keralaStates = filterStateImplementations({
      state: 'Kerala',
      referenceDate: '2026-12-19',
    });
    expect(keralaStates).toHaveLength(1);
    expect(keralaStates[0].stateName).toBe('Kerala');

    const unverifiedGuidance = getStateImplementationGuidance('Assam', STATE_IMPLEMENTATION_RECORDS, '2026-12-19');
    expect(unverifiedGuidance.hasSpecificRecord).toBe(false);
    expect(unverifiedGuidance.status).toBe('awaiting_verification');
    expect(unverifiedGuidance.officialFallbackUrl).toBe('https://pmjay.gov.in/state-health-agencies');
  });

  it('provides translated content with clean English fallback', () => {
    const rule = PUBLIC_HEALTH_SCHEME_RULES[0];
    const hi = getLocalizedEntry(rule, 'hi', ['title', 'plainLanguage']);
    expect(hi.isFallback).toBe(false);
    expect(hi.title).not.toBe(rule.title);

    const mr = getLocalizedEntry(rule, 'mr', ['title', 'plainLanguage']);
    expect(mr.isFallback).toBe(true);
    expect(mr.title).toBe(rule.title);
    expect(mr.fallbackNotice).toContain('English');
  });

  it('blocks personal identifiers from share URLs and analytics', () => {
    expect(hasSensitivePersonalData('9876543210')).toBe(true);
    expect(hasSensitivePersonalData('UDID: DL0123456789012345')).toBe(true);
    expect(hasSensitivePersonalData('PMJAY AB12345')).toBe(true);
    expect(hasSensitivePersonalData('12-3456-7890-1234')).toBe(true);
    expect(hasSensitivePersonalData('SBIN0001234')).toBe(true);
    expect(hasSensitivePersonalData('portability rules')).toBe(false);
    expect(hasSensitivePersonalData('Verified SECC list with Ayushman Mitra.')).toBe(false);
    expect(hasSensitivePersonalData('Check ration card list at bank branch.')).toBe(false);

    const share = buildSafeShareUrl('/public-health-insurance-guide', {
      scheme: 'ab-pmjay',
      state: 'Kerala',
      q: '9876543210',
      note: 'private family note',
      certificationStatus: 'udid_40_plus',
      householdContext: 'secc_or_state_ration',
    });
    expect(share.path).toBe('/public-health-insurance-guide?scheme=ab-pmjay&state=Kerala');
    expect(share.omitted).toEqual(
      expect.arrayContaining(['q', 'note', 'certificationStatus', 'householdContext'])
    );

    const analytics = buildSafeAnalyticsEvent('pathway_checked', {
      scheme: 'ab-pmjay',
      state: 'Kerala',
      note: 'private',
      certificationStatus: 'udid_40_plus',
      householdContext: 'bpl_low_income',
    });
    expect(analytics).toEqual({
      event: 'pathway_checked',
      scheme: 'ab-pmjay',
      state: 'Kerala',
    });
  });
});

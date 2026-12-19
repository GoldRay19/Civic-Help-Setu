import { describe, it, expect } from 'vitest';
import {
  DISABILITY_TAX_RULES,
  NON_FILING_DISCLAIMER,
  TAX_DEDUCTION_VS_CASH_BENEFIT,
  TAX_JURISDICTION_RECORDS,
  WORKED_TAX_EXAMPLES,
} from '../data/disabilityTaxDeductionData';
import {
  buildSafeTaxAnalyticsEvent,
  buildSafeTaxShareUrl,
  evaluateDisabilityTaxPreparedness,
  filterTaxRules,
  filterTaxSupportCenters,
  getEffectiveTaxRuleState,
  getLocalizedTaxContent,
  hasSensitivePersonalData,
  isSourceStale,
  validateTaxRuleProvenance,
} from './disabilityTaxDeductionService';

describe('disabilityTaxDeductionService (#3740)', () => {
  it('validates provenance for every tax rule and jurisdiction record', () => {
    for (const rule of DISABILITY_TAX_RULES) {
      const res = validateTaxRuleProvenance(rule);
      expect(res.valid, `${rule.id}: ${res.errors.join('; ')}`).toBe(true);
    }
    for (const rec of TAX_JURISDICTION_RECORDS) {
      const res = validateTaxRuleProvenance(rec);
      expect(res.valid, `${rec.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('includes deduction vs cash benefit distinction and worked examples with caveats', () => {
    expect(TAX_DEDUCTION_VS_CASH_BENEFIT.summary).toMatch(/NOT a cash grant/i);
    expect(TAX_DEDUCTION_VS_CASH_BENEFIT.comparisonRows.length).toBeGreaterThanOrEqual(4);
    expect(WORKED_TAX_EXAMPLES.length).toBeGreaterThanOrEqual(4);
    for (const ex of WORKED_TAX_EXAMPLES) {
      expect(ex.caveats.length).toBeGreaterThan(0);
    }
  });

  it('evaluates eligibility across tax years, regimes, residency, severity, and certificates', () => {
    const missingRole = evaluateDisabilityTaxPreparedness({});
    expect(missingRole.status).toBe('incomplete');
    expect(missingRole.validationError).toBeTruthy();

    const missingSeverity = evaluateDisabilityTaxPreparedness({ claimRole: 'self_80u' });
    expect(missingSeverity.status).toBe('incomplete');
    expect(missingSeverity.validationError).toMatch(/severity/i);

    const expiredYear = evaluateDisabilityTaxPreparedness({
      taxYearId: 'AY_2023_24',
      claimRole: 'self_80u',
      disabilitySeverity: 'benchmark_40_79',
    });
    expect(expiredYear.status).toBe('expired_tax_year');
    expect(expiredYear.eligibleForSectionDeduction).toBe(false);

    const nonResident = evaluateDisabilityTaxPreparedness({
      taxYearId: 'AY_2026_27',
      claimRole: 'self_80u',
      disabilitySeverity: 'severe_80_plus',
      residentialStatus: 'non_resident',
    });
    expect(nonResident.status).toBe('not_eligible_non_resident');
    expect(nonResident.eligibleForSectionDeduction).toBe(false);

    const belowBenchmark = evaluateDisabilityTaxPreparedness({
      taxYearId: 'AY_2026_27',
      claimRole: 'dependant_80dd',
      disabilitySeverity: 'below_40',
    });
    expect(belowBenchmark.status).toBe('not_eligible_below_benchmark');

    const newRegimeWithTransport = evaluateDisabilityTaxPreparedness({
      taxYearId: 'AY_2026_27',
      claimRole: 'self_80u',
      disabilitySeverity: 'severe_80_plus',
      taxRegime: 'new_regime',
      salariedCommuteAllowance: 'yes',
      incomeLiabilityBand: 'below_tax_threshold',
    });
    expect(newRegimeWithTransport.status).toBe('disallowed_in_new_regime');
    expect(newRegimeWithTransport.eligibleForSectionDeduction).toBe(false);
    expect(newRegimeWithTransport.transportAllowanceNote).toContain('₹3,200/month');
    expect(newRegimeWithTransport.cashBenefitReminder).toContain('₹0 cash refund');
    expect(newRegimeWithTransport.disclaimer).toBe(NON_FILING_DISCLAIMER);

    const taxYear2026Ready = evaluateDisabilityTaxPreparedness({
      taxYearId: 'TAX_YEAR_2026_27',
      claimRole: 'dependant_80dd',
      disabilitySeverity: 'severe_80_plus',
      certificateStatus: 'form_10ia_valid',
      residentialStatus: 'resident',
      taxRegime: 'old_regime',
    });
    expect(taxYear2026Ready.eligibleForSectionDeduction).toBe(true);
    expect(taxYear2026Ready.statutoryProvision).toContain('Section 127, Income-tax Act, 2025');
    expect(taxYear2026Ready.flatDeductionLimit).toContain('₹1,25,000');
    expect(taxYear2026Ready.caveats.some((c) => /Non-duplication/i.test(c))).toBe(true);
    expect(taxYear2026Ready.caveats.some((c) => /Subordinate 2026 Rule\/Form/i.test(c))).toBe(true);
  });

  it('detects stale sources and labels active, expired, paused, unavailable, and unverified statuses', () => {
    expect(isSourceStale('2026-12-19', '2026-12-19')).toBe(false);
    expect(isSourceStale('2025-01-01', '2026-12-19')).toBe(true);

    const stale = getEffectiveTaxRuleState(
      {
        status: 'active',
        lastVerifiedAt: '2025-01-01',
        officialSourceUrl: 'https://incometax.gov.in',
      },
      '2026-12-19'
    );
    expect(stale.isStale).toBe(true);
    expect(stale.effectiveLabel).toBe('awaiting_reverification');
    expect(stale.canShowVerifiedDetails).toBe(false);

    for (const status of ['expired', 'paused', 'unavailable', 'awaiting_verification']) {
      const state = getEffectiveTaxRuleState(
        {
          status,
          lastVerifiedAt: '2026-12-19',
          officialSourceUrl: 'https://incometax.gov.in',
        },
        '2026-12-19'
      );
      expect(state.canShowVerifiedDetails).toBe(false);
      expect(state.transparencyNotice.length).toBeGreaterThan(10);
    }

    const unsafeUrl = getEffectiveTaxRuleState(
      {
        status: 'active',
        lastVerifiedAt: '2026-12-19',
        officialSourceUrl: 'javascript:alert(1)',
      },
      '2026-12-19'
    );
    expect(unsafeUrl.hasSafeSource).toBe(false);
    expect(unsafeUrl.effectiveLabel).toBe('unavailable');
    expect(unsafeUrl.canShowVerifiedDetails).toBe(false);
  });

  it('filters rules and jurisdiction records accurately across states and tax years', () => {
    const ty2026Rules = filterTaxRules({
      taxYearId: 'TAX_YEAR_2026_27',
      referenceDate: '2026-12-19',
    });
    expect(ty2026Rules.some((r) => r.id === 'act-2025-sec-154-127-framework')).toBe(true);
    expect(ty2026Rules.some((r) => r.id === 'act-2025-new-forms-unverified')).toBe(true);
    expect(ty2026Rules.some((r) => r.id === 'ay-2023-24-expired-filing-window')).toBe(false);

    const keralaSupport = filterTaxSupportCenters({
      state: 'Kerala',
      referenceDate: '2026-12-19',
    });
    expect(keralaSupport.some((r) => r.id === 'central-incometax-efiling-portal')).toBe(true);
    expect(keralaSupport.some((r) => r.id === 'state-kerala-tax-facilitation')).toBe(true);
    expect(keralaSupport.some((r) => r.id === 'state-delhi-tax-facilitation')).toBe(false);

    const ladakhSupport = filterTaxSupportCenters({
      state: 'Ladakh',
      referenceDate: '2026-12-19',
    });
    expect(ladakhSupport.some((r) => r.status === 'unavailable')).toBe(true);

    const assamSupport = filterTaxSupportCenters({
      state: 'Assam',
      referenceDate: '2026-12-19',
    });
    expect(assamSupport.some((r) => r.status === 'awaiting_verification')).toBe(true);
  });

  it('provides localized content with explicit English fallback', () => {
    const rule = DISABILITY_TAX_RULES[0];
    const hi = getLocalizedTaxContent(rule, 'hi');
    expect(hi.isFallback).toBe(false);
    expect(hi.title).not.toBe(rule.title);

    const ta = getLocalizedTaxContent(rule, 'ta');
    expect(ta.isFallback).toBe(true);
    expect(ta.title).toBe(rule.title);
    expect(ta.fallbackNotice).toContain('English');
  });

  it('blocks PII in searches, share URLs, and analytics while permitting tax terms', () => {
    expect(hasSensitivePersonalData('Section 80U Form 10-IA')).toBe(false);
    expect(hasSensitivePersonalData('Rule 2BB AY 2026-27')).toBe(false);
    expect(hasSensitivePersonalData('ABCDE1234F')).toBe(true); // PAN
    expect(hasSensitivePersonalData('1234 5678 9012')).toBe(true); // Aadhaar
    expect(hasSensitivePersonalData('DL0123456789012345')).toBe(true); // UDID
    expect(hasSensitivePersonalData('SBIN0001234')).toBe(true); // IFSC
    expect(hasSensitivePersonalData('9876543210')).toBe(true); // phone

    const share = buildSafeTaxShareUrl('/disability-tax-deduction', {
      taxYear: 'AY_2026_27',
      state: 'Kerala',
      q: 'ABCDE1234F',
      note: 'My Form 10-IA reminder',
      incomeLiabilityBand: 'below_tax_threshold',
      claimRole: 'self_80u',
    });
    expect(share.path).toBe('/disability-tax-deduction?taxYear=AY_2026_27&state=Kerala');
    expect(share.omitted).toEqual(
      expect.arrayContaining(['q', 'note', 'incomeLiabilityBand', 'claimRole'])
    );

    const analytics = buildSafeTaxAnalyticsEvent('tax_filter', {
      taxYear: 'AY_2026_27',
      state: 'Kerala',
      note: 'private note',
      incomeLiabilityBand: 'taxable_slab',
    });
    expect(analytics).toEqual({
      event: 'tax_filter',
      taxYear: 'AY_2026_27',
      state: 'Kerala',
    });
  });
});

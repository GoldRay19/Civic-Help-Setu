import { describe, expect, it } from 'vitest';
import {
  buildIdentityWitnessChecklist,
  buildSourceCorrectionDraft,
  createPrepEntry,
  estimateStampDutyReference,
  evaluateSourceFreshness,
  exportPrepPackageAsCsv,
  exportPrepPackageAsJson,
  getEnrichedSources,
  resolveRegistrationJurisdiction,
  searchDocumentDefects,
  summarizeSourcesHealth,
} from './engine.js';

describe('evaluateSourceFreshness and source catalog health (#6454)', () => {
  it('detects verified, stale, unavailable, conflicting, expired, missing, and future-date sources', () => {
    expect(evaluateSourceFreshness(null).status).toBe('missing');

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://igrmaharashtra.gov.in/',
          lastVerifiedDate: '2026-12-01',
          dataStatus: 'verified',
        },
        '2026-12-29'
      ).status
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://wbregistration.gov.in/',
          lastVerifiedDate: '2026-04-15',
          dataStatus: 'verified',
        },
        '2026-12-29'
      ).status
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: '', lastVerifiedDate: '2026-12-29', dataStatus: 'verified' },
        '2026-12-29'
      ).status
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://doris.delhigovt.nic.in/',
          lastVerifiedDate: '2026-12-29',
          dataStatus: 'conflicting',
        },
        '2026-12-29'
      ).status
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://ngdrs.gov.in/',
          lastVerifiedDate: '2026-12-29',
          dataStatus: 'expired',
        },
        '2026-12-29'
      ).status
    ).toBe('expired');

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://ngdrs.gov.in/',
          lastVerifiedDate: '',
          dataStatus: 'verified',
        },
        '2026-12-29'
      ).status
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://ngdrs.gov.in/',
          lastVerifiedDate: '2027-05-01',
          dataStatus: 'verified',
        },
        '2026-12-29'
      ).status
    ).toBe('incomplete');
  });

  it('summarizes verified, stale, conflicting, and unavailable sources across the catalog', () => {
    const all = getEnrichedSources('2026-12-29');
    const summary = summarizeSourcesHealth(all);
    expect(summary.total).toBe(all.length);
    expect(summary.verified).toBeGreaterThanOrEqual(10);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
  });
});

describe('resolveRegistrationJurisdiction (#6454)', () => {
  it('resolves state, locality tier, and deed variations with portal URLs', () => {
    const mh = resolveRegistrationJurisdiction({
      stateId: 'maharashtra',
      localityTier: 'rural_panchayat',
      deedType: 'sale_deed',
      referenceDate: '2026-12-29',
    });
    expect(mh.state.code).toBe('MH');
    expect(mh.calculatorUrl).toBe('https://igrmaharashtra.gov.in/');
    expect(mh.jurisdictionWarnings.some((w) => w.includes('7-12'))).toBe(true);

    const dl = resolveRegistrationJurisdiction({
      stateId: 'delhi',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      referenceDate: '2026-12-29',
    });
    expect(dl.secondaryConflictSource?.id).toBe('src-doris-delhi-conflict');
    expect(dl.jurisdictionWarnings.some((w) => w.includes('DORIS'))).toBe(true);

    const fallback = resolveRegistrationJurisdiction({
      stateId: 'unknown_state',
      localityTier: 'cantonment_or_special_zone',
      deedType: 'sale_deed',
      referenceDate: '2026-12-29',
    });
    expect(fallback.state.id).toBe('other_state_ut');
    expect(fallback.calculatorUrl).toBe('https://ngdrs.gov.in/');
    expect(fallback.jurisdictionWarnings.length).toBeGreaterThanOrEqual(2);
  });
});

describe('estimateStampDutyReference (#6454)', () => {
  it('applies women sole-buyer concession and ₹30,000 reg fee cap in Maharashtra', () => {
    const est = estimateStampDutyReference({
      stateId: 'maharashtra',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      buyerProfile: 'woman_sole_buyer',
      declaredConsideration: 6500000,
      guidelineValue: 6200000,
      referenceDate: '2026-12-29',
    });
    expect(est.valid).toBe(true);
    expect(est.status).toBe('estimated');
    expect(est.isEstimate).toBe(true);
    expect(est.isOfficialAssessment).toBe(false);
    expect(est.effectiveRatePct).toBe(5);
    expect(est.estimatedStampDutyInr).toBe(325000);
    expect(est.estimatedRegFeeInr).toBe(30000);
    expect(est.regFeeCapped).toBe(true);
    expect(est.undervaluationRisk).toBe(false);
    expect(est.tds194IaAppliesNote).toContain('194-IA');
  });

  it('flags Section 47A undervaluation risk and uses higher benchmark value', () => {
    const est = estimateStampDutyReference({
      stateId: 'maharashtra',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      buyerProfile: 'standard_individual',
      declaredConsideration: 4000000,
      guidelineValue: 5000000,
    });
    expect(est.valid).toBe(true);
    expect(est.undervaluationRisk).toBe(true);
    expect(est.valuationBaseInr).toBe(5000000);
    expect(est.estimatedStampDutyInr).toBe(300000);
  });

  it('respects UP ₹1,00,000 women rebate cap and Gujarat sole-woman reg fee waiver', () => {
    const up = estimateStampDutyReference({
      stateId: 'uttar_pradesh',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      buyerProfile: 'woman_sole_buyer',
      declaredConsideration: 20000000,
      guidelineValue: '',
    });
    expect(up.rebateCapApplied).toBe(true);
    expect(up.rebateAmountInr).toBe(100000);

    const gj = estimateStampDutyReference({
      stateId: 'gujarat',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      buyerProfile: 'woman_sole_buyer',
      declaredConsideration: 4000000,
      guidelineValue: '',
    });
    expect(gj.estimatedRegFeeInr).toBe(0);
  });

  it('refuses to invent rates for unconfigured deeds or generic fallback states', () => {
    const generic = estimateStampDutyReference({
      stateId: 'other_state_ut',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      buyerProfile: 'standard_individual',
      declaredConsideration: 2500000,
    });
    expect(generic.valid).toBe(true);
    expect(generic.status).toBe('unavailable_rate');
    expect(generic.officialCalculatorUrl).toBe('https://ngdrs.gov.in/');

    const unconfiguredDeed = estimateStampDutyReference({
      stateId: 'maharashtra',
      localityTier: 'municipal_corporation',
      deedType: 'partition_release',
      buyerProfile: 'standard_individual',
      declaredConsideration: 2500000,
    });
    expect(unconfiguredDeed.valid).toBe(true);
    expect(unconfiguredDeed.status).toBe('unavailable_rate');
  });

  it('returns validation errors on invalid inputs', () => {
    const bad = estimateStampDutyReference({
      stateId: 'maharashtra',
      localityTier: 'municipal_corporation',
      deedType: 'sale_deed',
      buyerProfile: 'standard_individual',
      declaredConsideration: -500,
    });
    expect(bad.valid).toBe(false);
    expect(bad.status).toBe('validation_error');
  });
});

describe('identity, defect search, local prep, and exports (#6454)', () => {
  it('builds identity and witness checklists including conditional POA and 194-IA alerts', () => {
    const list = buildIdentityWitnessChecklist({
      stateId: 'karnataka',
      deedType: 'sale_deed',
      buyerProfile: 'standard_individual',
      usesPoa: true,
      declaredConsideration: 6000000,
    });
    expect(list.cards.some((c) => c.id === 'id-witnesses')).toBe(true);
    expect(list.cards.some((c) => c.id === 'id-poa-representative')).toBe(true);
    expect(list.complianceAlerts.some((a) => a.includes('4 months'))).toBe(true);
    expect(list.complianceAlerts.some((a) => a.includes('26QB'))).toBe(true);
  });

  it('filters document defects by category and query', () => {
    const sec47a = searchDocumentDefects({ category: 'valuation_and_stamp', query: '47A' });
    expect(sec47a).toHaveLength(1);
    expect(sec47a[0].id).toBe('def-undervaluation-47a');

    expect(searchDocumentDefects({ query: 'nonexistent-defect-xyz' })).toEqual([]);
  });

  it('creates redacted prep entries and exports safe CSV/JSON + correction drafts', () => {
    const res = createPrepEntry({
      shortLabel: '=SUM(1,2) Sale Prep 9876543210',
      sroJurisdictionHint: 'Haveli Sample SRO',
      stateId: 'maharashtra',
      deedType: 'sale_deed',
      stage: 'slot_ready_to_book',
      notes: 'e-Stamp IN-MH12345678901234U ready',
      noPersonalDataConfirmed: true,
    });
    expect(res.valid).toBe(true);
    expect(res.redactedFields).toContain('phone number');
    expect(res.redactedFields).toContain('estamp id');
    expect(res.entry.notes).not.toContain('IN-MH12345678901234U');

    const csv = exportPrepPackageAsCsv([res.entry]);
    expect(csv).toContain("'=SUM(1,2)");
    expect(csv).not.toContain('9876543210');

    const jur = resolveRegistrationJurisdiction({ stateId: 'maharashtra' });
    const json = JSON.parse(exportPrepPackageAsJson([res.entry], jur, '2026-12-29'));
    expect(json.disclaimer).toContain('NOT AN OFFICIAL REGISTRATION APPLICATION');
    expect(json.entries[0].dataKind).toBe('local_prep_draft_unverified');

    const corr = buildSourceCorrectionDraft({
      issueType: 'broken_official_link',
      sourceId: 'src-wbregistration-stale',
      officialUrl: 'https://wbregistration.gov.in/',
      note: 'Updated rebate circular published; contact 9876543210 not needed.',
    });
    expect(corr.valid).toBe(true);
    expect(corr.draftText).not.toContain('9876543210');
  });
});

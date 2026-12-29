import { describe, expect, it } from 'vitest';
import {
  GUIDE_META,
  ILLUSTRATIVE_SAMPLE_INPUT,
  MUNICIPALITY_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildObjectionDossierDraft,
  buildSourceCorrectionDraft,
  computeAssessmentEstimate,
  computeWorkflowProgress,
  discoverEligibleRebates,
  evaluateCategoryCorrection,
  evaluateSourceFreshness,
  exportDossierJson,
  exportPaymentsCsv,
  filterSourcesByStatus,
  reconcilePayments,
  resolveMunicipalityProfile,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('detects missing source, unavailable link, conflicting, expired, stale, future, and verified states', () => {
    expect(evaluateSourceFreshness(null).status).toBe('unavailable');
    expect(
      evaluateSourceFreshness({ id: 'x', url: '', dataStatus: 'unavailable' }).status,
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness({
        id: 'c',
        url: 'https://mohua.gov.in/',
        dataStatus: 'conflicting',
        lastVerifiedDate: '2026-11-01',
      }).status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(
        {
          id: 'e',
          url: 'https://www.indiacode.nic.in/',
          dataStatus: 'verified',
          lastVerifiedDate: '2026-01-01',
          expiresOn: '2026-03-31',
        },
        '2026-12-29',
      ).status,
    ).toBe('expired');
    expect(
      evaluateSourceFreshness(
        {
          id: 's',
          url: 'https://propertytax.punecorporation.org/',
          dataStatus: 'verified',
          lastVerifiedDate: '2026-03-15',
        },
        '2026-12-29',
      ).status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        {
          id: 'f',
          url: 'https://mcdonline.nic.in/',
          dataStatus: 'verified',
          lastVerifiedDate: '2027-02-01',
        },
        '2026-12-29',
      ).status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(
        {
          id: 'v',
          url: 'https://mcdonline.nic.in/',
          dataStatus: 'verified',
          lastVerifiedDate: '2026-12-29',
        },
        '2026-12-29',
      ).status,
    ).toBe('verified');
    expect(
      evaluateSourceFreshness({
        id: 'm',
        url: 'https://mcdonline.nic.in/',
        dataStatus: 'verified',
        lastVerifiedDate: null,
      }).status,
    ).toBe('unverified');
  });

  it('rejects non-HTTPS URLs as unavailable', () => {
    const res = evaluateSourceFreshness({
      id: 'http-only',
      url: 'http://mcdonline.nic.in/',
      dataStatus: 'verified',
      lastVerifiedDate: '2026-12-29',
    });
    expect(res.status).toBe('unavailable');
    expect(res.safeUrl).toBe('');
  });
});

describe('resolveMunicipalityProfile', () => {
  it('resolves known municipalities and falls back transparently for unknown IDs', () => {
    const mcd = resolveMunicipalityProfile('dl-mcd');
    expect(mcd.isFallback).toBe(false);
    expect(mcd.profile.assessmentSystem).toBe('uam');

    const bmc = resolveMunicipalityProfile('mh-bmc');
    expect(bmc.isFallback).toBe(false);
    expect(bmc.profile.assessmentSystem).toBe('cvs');

    const unknown = resolveMunicipalityProfile('xx-unknown-ulb');
    expect(unknown.isFallback).toBe(true);
    expect(unknown.profile.id).toBe('other-unverified');
    expect(unknown.profile.assessmentSystem).toBe('unverified');
  });
});

describe('computeAssessmentEstimate', () => {
  it('returns invalid_input for missing or negative area', () => {
    const { profile } = resolveMunicipalityProfile('dl-mcd');
    const bad = computeAssessmentEstimate({ areaSqFt: '-50' }, profile);
    expect(bad.status).toBe('invalid_input');
    expect(bad.errors.areaSqFt).toBeTruthy();
  });

  it('refuses to invent rates when baseRateOrValue or taxRatePercent is blank', () => {
    const { profile } = resolveMunicipalityProfile('ka-bbmp');
    const res = computeAssessmentEstimate({ areaSqFt: '1200' }, profile);
    expect(res.status).toBe('missing_rate_input');
    expect(res.breakdown).toBeNull();
    expect(res.missingOrUnverifiedFields.length).toBe(2);
  });

  it('calculates transparent breakdown and compares against billed tax', () => {
    const { profile } = resolveMunicipalityProfile('dl-mcd');
    const res = computeAssessmentEstimate(ILLUSTRATIVE_SAMPLE_INPUT, profile);
    expect(res.status).toBe('indicative_estimate');
    // 1200 * 10 * 1 * 0.9 * 1 = 10800 -> * 12% = 1296 -> -5% = 1231.2
    expect(res.breakdown.taxableBaseValue).toBe(10800);
    expect(res.breakdown.grossEstimatedTax).toBe(1296);
    expect(res.breakdown.estimatedRebateAmount).toBe(64.8);
    expect(res.breakdown.netEstimatedTax).toBe(1231.2);
    expect(res.breakdown.varianceFlag).toBe('bill_higher_than_estimate');
    expect(res.formulaTrace).toContain('1200 sq ft');
  });

  it('applies 12-month multiplier specifically for GHMC MRV jurisdiction difference', () => {
    const { profile: ghmc } = resolveMunicipalityProfile('tg-ghmc');
    const { profile: mcd } = resolveMunicipalityProfile('dl-mcd');
    const input = {
      areaSqFt: '1000',
      baseRateOrValue: '5',
      usageFactor: '1',
      ageFactor: '1',
      occupancyFactor: '1',
      taxRatePercent: '10',
    };
    const ghmcRes = computeAssessmentEstimate(input, ghmc);
    const mcdRes = computeAssessmentEstimate(input, mcd);
    expect(ghmcRes.breakdown.annualMultiplier).toBe(12);
    expect(ghmcRes.breakdown.taxableBaseValue).toBe(mcdRes.breakdown.taxableBaseValue * 12);
  });

  it('surfaces stale portal warning for PMC Pune (>180 days old)', () => {
    const { profile: pmc } = resolveMunicipalityProfile('mh-pmc');
    const res = computeAssessmentEstimate(ILLUSTRATIVE_SAMPLE_INPUT, pmc);
    expect(res.warnings.some((w) => w.toLowerCase().includes('stale'))).toBe(true);
  });
});

describe('evaluateCategoryCorrection', () => {
  it('flags no_mismatch_selected when categories match and no reasons picked', () => {
    const { profile } = resolveMunicipalityProfile('dl-mcd');
    const res = evaluateCategoryCorrection(
      { currentCategory: 'commercial', claimedCategory: 'commercial', reasonIds: [] },
      profile,
    );
    expect(res.status).toBe('no_mismatch_selected');
  });

  it('flags future notice dates and produces candidate when discrepancy exists', () => {
    const { profile } = resolveMunicipalityProfile('ka-bbmp');
    const future = evaluateCategoryCorrection(
      {
        currentCategory: 'commercial',
        claimedCategory: 'residential_self_occupied',
        noticeDate: '2027-01-15',
        reasonIds: ['residential_vs_commercial'],
      },
      profile,
      GUIDE_META.asOfDate,
    );
    expect(future.status).toBe('correction_candidate');
    expect(future.noticeWindow.status).toBe('invalid_date');
    expect(future.selectedReasons).toHaveLength(1);
  });
});

describe('discoverEligibleRebates', () => {
  it('handles potentially eligible, owner-only rep safeguard, conflicting, stale, expired, and unavailable rebates', () => {
    const { profile: mcd } = resolveMunicipalityProfile('dl-mcd');
    const mcdRes = discoverEligibleRebates(
      {
        applicantRole: 'authorised_representative',
        fullAnnualPayment: true,
        withinEarlyWindow: true,
        selfOccupied: true,
        residential: true,
        specialCategoryEligible: true,
        ecoCompliance: true,
      },
      mcd,
    );
    const seniorItem = mcdRes.items.find((i) => i.id === 'mcd-senior-women-pwd');
    const conflictItem = mcdRes.items.find((i) => i.id === 'mcd-e-filing-green');
    expect(seniorItem.eligibilityStatus).toBe('potentially_eligible');
    expect(seniorItem.roleNote).toContain('Owner-only');
    expect(conflictItem.eligibilityStatus).toBe('verify_locally');

    const { profile: ghmc } = resolveMunicipalityProfile('tg-ghmc');
    const ghmcRes = discoverEligibleRebates({ fullAnnualPayment: true }, ghmc);
    expect(ghmcRes.items.find((i) => i.id === 'ghmc-past-ots-example').eligibilityStatus).toBe('expired');

    const { profile: pmc } = resolveMunicipalityProfile('mh-pmc');
    const pmcRes = discoverEligibleRebates({ selfOccupied: true, residential: true }, pmc);
    expect(pmcRes.items.find((i) => i.id === 'pmc-self-occ-concession').eligibilityStatus).toBe('verify_locally');

    const { profile: other } = resolveMunicipalityProfile('other-unverified');
    const otherRes = discoverEligibleRebates({}, other);
    expect(otherRes.items[0].eligibilityStatus).toBe('unavailable');
  });
});

describe('reconcilePayments', () => {
  it('detects missing receipts, shortfall, reconciled, overpayment, duplicate, pending, FY mismatch, and invalid receipts', () => {
    expect(reconcilePayments({ demandAmount: '5000', payments: [] }).status).toBe('missing_receipt_data');

    expect(
      reconcilePayments({
        demandAmount: '5000',
        payments: [{ label: 'r1', amount: '5000', status: 'settled', financialYear: '2026-27' }],
        targetFinancialYear: '2026-27',
      }).status,
    ).toBe('reconciled');

    const shortfall = reconcilePayments({
      demandAmount: '5000',
      arrearsAmount: '1000',
      penaltyAmount: '500',
      payments: [{ label: 'r1', amount: '4000', status: 'settled', financialYear: '2026-27' }],
      targetFinancialYear: '2026-27',
    });
    expect(shortfall.status).toBe('shortfall');
    expect(shortfall.summary.balanceDue).toBe(2500);

    const overpaid = reconcilePayments({
      demandAmount: '5000',
      payments: [{ label: 'r1', amount: '6200', status: 'settled', financialYear: '2026-27' }],
      targetFinancialYear: '2026-27',
    });
    expect(overpaid.status).toBe('overpaid_refund_candidate');
    expect(overpaid.summary.balanceDue).toBe(-1200);

    const dup = reconcilePayments({
      demandAmount: '5000',
      payments: [
        { label: 'p1', amount: '2500', date: '2026-04-10', status: 'settled', financialYear: '2026-27' },
        { label: 'p2', amount: '2500', date: '2026-04-10', status: 'settled', financialYear: '2026-27' },
      ],
      targetFinancialYear: '2026-27',
    });
    expect(dup.status).toBe('duplicate_suspected');
    expect(dup.duplicateGroups).toHaveLength(1);

    const pending = reconcilePayments({
      demandAmount: '5000',
      payments: [{ label: 'p1', amount: '5000', date: '2026-04-11', status: 'pending', financialYear: '2026-27' }],
      targetFinancialYear: '2026-27',
    });
    expect(pending.status).toBe('pending_settlement');

    const fyMismatch = reconcilePayments({
      demandAmount: '5000',
      payments: [{ label: 'old', amount: '5000', status: 'settled', financialYear: '2025-26' }],
      targetFinancialYear: '2026-27',
    });
    expect(fyMismatch.summary.totalSettled).toBe(0);
    expect(fyMismatch.issues.some((i) => i.type === 'fy_mismatch')).toBe(true);

    const conflicting = reconcilePayments({
      demandAmount: '5000',
      payments: [{ label: 'bad', amount: '-50', status: 'settled' }],
    });
    expect(conflicting.status).toBe('missing_receipt_data');
    expect(conflicting.issues.some((i) => i.type === 'invalid_receipt')).toBe(true);

    const mixedInvalid = reconcilePayments({
      demandAmount: '5000',
      payments: [
        { label: 'good', amount: '2000', status: 'settled' },
        { label: 'bad', amount: '-50', status: 'settled' },
      ],
    });
    expect(mixedInvalid.status).toBe('conflicting_records');
  });
});

describe('owner vs authorised representative checklist & drafts', () => {
  it('diverges checklist items between owner and authorised representative', () => {
    const { profile } = resolveMunicipalityProfile('mh-bmc');
    const ownerList = buildEvidenceChecklist({ applicantRole: 'owner', workflow: 'formal_objection' }, profile);
    const repList = buildEvidenceChecklist(
      { applicantRole: 'authorised_representative', workflow: 'formal_objection' },
      profile,
    );
    expect(ownerList.items.some((i) => i.id === 'ev-owner-title')).toBe(true);
    expect(ownerList.items.some((i) => i.id === 'ev-rep-poa')).toBe(false);
    expect(repList.items.some((i) => i.id === 'ev-rep-poa')).toBe(true);
    expect(repList.items.some((i) => i.id === 'ev-rep-scope')).toBe(true);
    expect(repList.items.some((i) => i.id === 'ev-owner-title')).toBe(false);
  });

  it('redacts sensitive data in draft text, source correction drafts, CSV, and JSON exports', () => {
    const { profile } = resolveMunicipalityProfile('dl-mcd');
    const draft = buildObjectionDossierDraft(
      {
        applicantRole: 'authorised_representative',
        propertyNickname: 'Flat 402 UPIC1234567890',
        freeTextSummary: 'Owner Aadhaar 2345 6789 0123 PAN ABCDE1234F phone 9876543210 email test@example.com UTR9988776655',
      },
      profile,
    );
    expect(draft).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(draft).toContain('Representative Authorisation Safeguard');
    expect(draft).not.toContain('2345 6789 0123');
    expect(draft).not.toContain('ABCDE1234F');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('test@example.com');
    expect(draft).not.toContain('UPIC1234567890');
    expect(draft).not.toContain('UTR9988776655');

    const csv = exportPaymentsCsv([
      { label: '=SUM(A1:A2)', financialYear: '2026-27', date: '2026-04-01', amount: '5000', status: 'settled', note: 'test@example.com' },
    ]);
    expect(csv).toContain("\"'=SUM(A1:A2)\"");
    expect(csv).not.toContain('test@example.com');

    const json = exportDossierJson({
      municipalityId: 'dl-mcd',
      freeTextSummary: 'Call 9876543210 with OTP 123456',
    });
    expect(json).not.toContain('9876543210');
    expect(json).not.toContain('123456');

    const badGap = buildSourceCorrectionDraft({ jurisdiction: '', issueType: '', summary: 'short' });
    expect(badGap.valid).toBe(false);
    const goodGap = buildSourceCorrectionDraft({
      jurisdiction: 'Delhi MCD',
      issueType: 'stale_or_changed_rule',
      officialUrl: 'https://mcdonline.nic.in/',
      summary: 'Updated rebate circular published; contact 9876543210 should be redacted.',
    });
    expect(goodGap.valid).toBe(true);
    expect(goodGap.draft).not.toContain('9876543210');
  });

  it('filters sources and computes workflow progress', () => {
    expect(filterSourcesByStatus(OFFICIAL_SOURCES, 'stale').length).toBeGreaterThanOrEqual(1);
    expect(filterSourcesByStatus(OFFICIAL_SOURCES, 'expired').length).toBeGreaterThanOrEqual(1);
    expect(filterSourcesByStatus(OFFICIAL_SOURCES, 'conflicting').length).toBeGreaterThanOrEqual(1);
    expect(filterSourcesByStatus(OFFICIAL_SOURCES, 'unavailable').length).toBeGreaterThanOrEqual(1);
    expect(filterSourcesByStatus(OFFICIAL_SOURCES, 'all', 'nonexistent-xyz-token')).toHaveLength(0);

    const prog = computeWorkflowProgress({
      municipalitySelected: true,
      roleSelected: true,
      estimateDone: true,
      rebatesReviewed: false,
      reconciliationDone: false,
      checklistReadiness: 50,
    });
    expect(prog.completed).toBe(3);
    expect(prog.percent).toBe(50);
  });

  it('keeps every municipality profile bound to existing sources', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const p of MUNICIPALITY_PROFILES) {
      expect(ids.has(p.portalSourceId)).toBe(true);
      expect(ids.has(p.rulesSourceId)).toBe(true);
    }
  });
});

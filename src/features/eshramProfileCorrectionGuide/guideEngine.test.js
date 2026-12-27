import { describe, expect, it } from 'vitest';
import {
  MISMATCH_CATEGORIES,
  SUPPORT_AND_GRIEVANCE_RECORDS,
} from './catalog.js';
import {
  buildPreparationPlan,
  diagnoseMismatchAndRoute,
  diffDays,
  evaluateSourceFreshness,
  evaluateTrackerEntry,
  exportSupportCatalogToCsv,
  exportTrackerToCsv,
  filterSupportRecords,
  isValidIsoDate,
  resolveSelfCheckChecklist,
  resolveSupportRecord,
  validatePreparationPlan,
  validateTrackerEntry,
} from './guideEngine.js';

describe('guideEngine — mismatch triage, official channels & anti-duplication (AC 1, AC 3, AC 4)', () => {
  it('routes Aadhaar demographic mismatch to UIDAI first followed by e-Shram Update e-KYC with zero benefit guarantees', () => {
    const res = diagnoseMismatchAndRoute({
      mismatchId: 'aadhaar_demographic',
      workProfileId: 'unorganised_general',
      stateContextId: 'central_only',
      hasActiveAadhaarMobile: 'yes',
    });

    expect(res.primaryChannel.id).toBe('uidai_myaadhaar');
    expect(res.followUpChannel.id).toBe('eshram_self_portal');
    expect(res.selfServicePossible).toBe(false);
    expect(res.guaranteesSpecificBenefit).toBe(false);
    expect(res.submitsOfficialCorrection).toBe(false);
    expect(res.replacesStateWelfareBoard).toBe(false);
    expect(res.requiresFullIdOrOtp).toBe(false);
    expect(res.verifiedLinks.some((l) => l.url === 'https://gms.eshram.gov.in/')).toBe(true);
    expect(res.verifiedLinks.some((l) => l.url === 'https://eshram.gov.in/helpdesk')).toBe(true);
  });

  it('reroutes self-service mismatches to CSC biometric & UIDAI ASK when Aadhaar-linked mobile is inactive', () => {
    const res = diagnoseMismatchAndRoute({
      mismatchId: 'current_migrant_address',
      workProfileId: 'mixed_migrant_worker',
      stateContextId: 'karnataka',
      hasActiveAadhaarMobile: 'no',
    });

    expect(res.primaryChannel.id).toBe('csc_assisted');
    expect(res.selfServicePossible).toBe(false);
    expect(res.warnings.some((w) => w.includes('CSC'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('portable nationwide'))).toBe(true);
  });

  it('includes anti-duplication warnings for gig workers & non-substituting fallback for Other State / UT', () => {
    const gigRes = diagnoseMismatchAndRoute({
      mismatchId: 'already_registered_duplicate',
      workProfileId: 'platform_gig_worker',
      stateContextId: 'other_state_ut',
      hasActiveAadhaarMobile: 'yes',
    });

    expect(gigRes.primaryChannel.id).toBe('eshram_self_portal');
    expect(gigRes.stateContext.isFallback).toBe(true);
    expect(gigRes.warnings.some((w) => w.includes('Aggregator Module'))).toBe(true);
    expect(gigRes.warnings.some((w) => w.includes('never substitute'))).toBe(true);
    expect(
      gigRes.verifiedLinks.some((l) => l.url === 'https://clc.gov.in/state-labour-departments/'),
    ).toBe(true);
  });

  it('covers all 8 mismatch categories cleanly with valid HTTPS links', () => {
    expect(MISMATCH_CATEGORIES).toHaveLength(8);
    for (const item of MISMATCH_CATEGORIES) {
      const result = diagnoseMismatchAndRoute({ mismatchId: item.id });
      expect(result.mismatch.id).toBe(item.id);
      expect(result.verifiedLinks.length).toBeGreaterThanOrEqual(3);
      expect(result.guaranteesSpecificBenefit).toBe(false);
      expect(result.requiresFullIdOrOtp).toBe(false);
    }
  });
});

describe('guideEngine — safe self-check checklist, freshness & tracker validation (AC 2 & AC 4)', () => {
  it('computes stage-grouped checklist progress and never asks for OTP or full ID numbers', () => {
    const initial = resolveSelfCheckChecklist([]);
    expect(initial.totalCount).toBe(12);
    expect(initial.completedCount).toBe(0);
    expect(initial.asksForOtpOrFullIdentityNumber).toBe(false);

    const partial = resolveSelfCheckChecklist(['sc-no-otp-full-id', 'sc-single-uan-check']);
    expect(partial.completedCount).toBe(2);
    expect(partial.percent).toBe(17);
  });

  it('validates strict ISO dates and freshness buckets', () => {
    expect(isValidIsoDate('2026-12-27')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(diffDays('2026-12-10', '2026-12-27')).toBe(17);

    expect(evaluateSourceFreshness('2026-12-01', '2026-12-27').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-09-01', '2026-12-27').status).toBe('aging');
    expect(evaluateSourceFreshness('2026-01-01', '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness('invalid', '2026-12-27').status).toBe('unverified');
  });

  it('rejects tracker entries containing 12-digit Aadhaar/UANs, OTPs, or invalid dates', () => {
    const withAadhaar = validateTrackerEntry({
      maskedTag: '4321 8765 9999',
      submittedDate: '2026-12-20',
      notes: 'Checking update',
    });
    expect(withAadhaar.valid).toBe(false);

    const withOtp = validateTrackerEntry({
      maskedTag: 'GMS-2026-041',
      submittedDate: '2026-12-20',
      notes: 'OTP is 998877',
    });
    expect(withOtp.valid).toBe(false);

    const badDateOrder = validateTrackerEntry({
      maskedTag: 'GMS-2026-041',
      submittedDate: '2026-12-20',
      lastCheckedDate: '2026-12-15',
      notes: '',
    });
    expect(badDateOrder.valid).toBe(false);

    const validMasked = validateTrackerEntry({
      maskedTag: 'GMS-2026-041 (UAN-last4-DEMO)',
      submittedDate: '2026-12-05',
      lastCheckedDate: '2026-12-06',
      notes: 'Checked status on gms.eshram.gov.in',
    });
    expect(validMasked.valid).toBe(true);

    const evaluated = evaluateTrackerEntry(
      {
        maskedTag: 'GMS-2026-041',
        channelId: 'eshram_gms',
        mismatchId: 'bank_ifsc_npci_dbt',
        submittedDate: '2026-12-01',
        lastCheckedDate: '2026-12-02',
        status: 'grievance_open',
      },
      '2026-12-27',
    );
    expect(evaluated.elapsedDaysSinceCheck).toBe(25);
    expect(evaluated.followupHint).toContain('14434');
  });

  it('filters support records and exports CWE-1236-safe CSVs and PII-free preparation plans', () => {
    const resolved = SUPPORT_AND_GRIEVANCE_RECORDS.map((r) =>
      resolveSupportRecord(r, '2026-12-27'),
    );
    const officialOnly = filterSupportRecords(resolved, { provenanceType: 'official_portal' });
    expect(officialOnly.every((r) => !r.isIllustrativeDemo)).toBe(true);

    const csvCatalog = exportSupportCatalogToCsv(officialOnly);
    expect(csvCatalog).toContain('https://register.eshram.gov.in/');
    expect(csvCatalog).toContain('https://gms.eshram.gov.in/');

    const csvTracker = exportTrackerToCsv([
      {
        maskedTag: '=HYPERLINK("http://bad")',
        channelId: 'eshram_gms',
        mismatchId: 'bank_ifsc_npci_dbt',
        submittedDate: '2026-12-10',
        status: 'grievance_open',
        notes: 'UAN 432187659999',
      },
    ]);
    expect(csvTracker).toContain("'=HYPERLINK");
    expect(csvTracker).toContain('[REDACTED-12-DIGIT-ID]');

    const unsafePlan = validatePreparationPlan({
      workerContext: 'Rider in Delhi',
      mismatchSummary: 'e-Shram card alone guarantees monthly cash payouts',
    });
    expect(unsafePlan.valid).toBe(false);

    const validPlan = validatePreparationPlan({
      workerContext: 'Delivery partner in Karnataka',
      mismatchSummary: 'Update NCO code and verify NPCI bank seeding',
      welfareBoardNote: 'Keep Seva Sindhu separate',
    });
    expect(validPlan.valid).toBe(true);

    const diagnosis = diagnoseMismatchAndRoute({
      mismatchId: 'bank_ifsc_npci_dbt',
      workProfileId: 'platform_gig_worker',
      stateContextId: 'karnataka',
      hasActiveAadhaarMobile: 'yes',
    });
    const brief = buildPreparationPlan({
      workerContext: 'Delivery partner in Karnataka',
      mismatchSummary: 'Update NCO code and verify NPCI bank seeding',
      welfareBoardNote: 'Keep Seva Sindhu separate',
      diagnosis,
      checkedItemIds: ['sc-no-otp-full-id'],
    });
    expect(brief).toContain('Registration or profile correction alone does NOT guarantee');
    expect(brief).toContain('https://gms.eshram.gov.in/');
    expect(brief).toContain('14434 / 1800-889-6811');
  });
});

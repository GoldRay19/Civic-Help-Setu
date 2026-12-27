import { describe, expect, it } from 'vitest';
import {
  AUTHORITY_AND_LAW_RECORDS,
  CATALOG_REFERENCE_DATE,
  JURISDICTION_PROFILES,
} from './catalog.js';
import {
  buildComplaintBrief,
  evaluateClaimTimelines,
  evaluateGratuityEstimate,
  evaluateSourceFreshness,
  exportAuthorityCatalogToCsv,
  filterAuthorityRecords,
  filterEscalationContacts,
  resolveAuthorityRecord,
  resolveDeadlineChecklist,
  resolveJurisdictionProfile,
  resolveStatutoryForms,
  validateClaimDraft,
} from './plannerEngine.js';

describe('gratuityPlanner engine', () => {
  it('evaluates source freshness across fresh, aging, stale, and unverified dates', () => {
    expect(evaluateSourceFreshness('2026-12-01', CATALOG_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', CATALOG_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness('2025-01-01', CATALOG_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(null, CATALOG_REFERENCE_DATE).status).toBe('unverified');
  });

  it('computes indicative gratuity when supported, applies >6 months rounding and Sec. 2(88) 50% cap', () => {
    // 5 years 7 months -> 6 years; Basic+DA 30,000 + Excluded 50,000 = 80,000 -> 50% cap = 40,000 (+10,000 add-back)
    const result = evaluateGratuityEstimate({
      establishmentCoverage: 'covered_10_plus',
      employmentCategory: 'regular_employee',
      wageStructureType: 'monthly_rated_standard',
      separationReason: 'resignation',
      separationRegime: 'on_or_after_2025_11_21',
      completedYears: '5',
      extraMonths: '7',
      extraDays: '0',
      basicPlusDaInr: '30000',
      retainingAllowanceInr: '0',
      excludedAllowancesInr: '50000',
      wageDisputeStatus: 'clear_payslip',
    });

    expect(result.showIndicativeCalculation).toBe(true);
    expect(result.isEstimateOnly).toBe(true);
    expect(result.isBindingCalculation).toBe(false);
    expect(result.canAdjudicateClaim).toBe(false);
    expect(result.serviceBreakdown.countedYears).toBe(6);
    expect(result.wageBreakdown.addBackApplied).toBe(true);
    expect(result.wageBreakdown.excessAddedBackInr).toBe(10000);
    expect(result.wageBreakdown.effectiveMonthlyWagesInr).toBe(40000);
    // (40000 * 15 * 6) / 26 = 138461.538 -> 138462
    expect(result.indicativeGratuityInr).toBe(138462);

    // 6 months 1 day rounds up; 6 months 0 days does not
    const sixMoOneDay = evaluateGratuityEstimate({
      completedYears: '5',
      extraMonths: '6',
      extraDays: '1',
      basicPlusDaInr: '26000',
      excludedAllowancesInr: '0',
    });
    expect(sixMoOneDay.serviceBreakdown.countedYears).toBe(6);
    expect(sixMoOneDay.indicativeGratuityInr).toBe(90000);

    const sixMoZeroDays = evaluateGratuityEstimate({
      completedYears: '5',
      extraMonths: '6',
      extraDays: '0',
      basicPlusDaInr: '26000',
      excludedAllowancesInr: '0',
    });
    expect(sixMoZeroDays.serviceBreakdown.countedYears).toBe(5);
    expect(sixMoZeroDays.indicativeGratuityInr).toBe(75000);
  });

  it('does not apply 50% allowance add-back to pre-21 Nov 2025 separations and caps at ₹20,00,000', () => {
    const legacyResult = evaluateGratuityEstimate({
      separationRegime: 'before_2025_11_21',
      completedYears: '5',
      extraMonths: '0',
      basicPlusDaInr: '30000',
      excludedAllowancesInr: '50000',
    });
    expect(legacyResult.showIndicativeCalculation).toBe(true);
    expect(legacyResult.wageBreakdown.addBackApplied).toBe(false);
    expect(legacyResult.wageBreakdown.effectiveMonthlyWagesInr).toBe(30000);

    const cappedResult = evaluateGratuityEstimate({
      completedYears: '25',
      extraMonths: '0',
      basicPlusDaInr: '200000',
      excludedAllowancesInr: '0',
    });
    expect(cappedResult.cappedAtCeiling).toBe(true);
    expect(cappedResult.indicativeGratuityInr).toBe(2000000);
  });

  it('supports Section 54 240/190-day 5th-year continuous service, 1-year FTE, 3-year journalist, and death/disablement rules', () => {
    // 4 yrs + 240 days (6-day week) -> 5 yrs
    const deemed6Day = evaluateGratuityEstimate({
      completedYears: '4',
      extraMonths: '8',
      workweekPattern: 'six_day',
      finalYearDaysWorked: '240',
      basicPlusDaInr: '26000',
    });
    expect(deemed6Day.showIndicativeCalculation).toBe(true);
    expect(deemed6Day.serviceBreakdown.countedYears).toBe(5);
    expect(deemed6Day.indicativeGratuityInr).toBe(75000);

    // 4 yrs + 190 days (5-day week / underground mine) -> 5 yrs
    const deemed5Day = evaluateGratuityEstimate({
      completedYears: '4',
      extraMonths: '8',
      workweekPattern: 'five_day_or_mine',
      finalYearDaysWorked: '190',
      basicPlusDaInr: '26000',
    });
    expect(deemed5Day.showIndicativeCalculation).toBe(true);
    expect(deemed5Day.serviceBreakdown.countedYears).toBe(5);

    // 4 yrs 8 mos without finalYearDaysWorked -> asks for final year days instead of guessing
    const missingDays = evaluateGratuityEstimate({
      completedYears: '4',
      extraMonths: '8',
      finalYearDaysWorked: '',
      basicPlusDaInr: '26000',
    });
    expect(missingDays.showIndicativeCalculation).toBe(false);
    expect(missingDays.status).toBe('incomplete_or_invalid_inputs');

    // Direct FTE with 1 year 7 months after 21 Nov 2025 -> 2 counted years
    const fteEligible = evaluateGratuityEstimate({
      employmentCategory: 'fixed_term_employee',
      separationReason: 'fte_contract_expiry',
      separationRegime: 'on_or_after_2025_11_21',
      completedYears: '1',
      extraMonths: '7',
      basicPlusDaInr: '26000',
      excludedAllowancesInr: '0',
    });
    expect(fteEligible.showIndicativeCalculation).toBe(true);
    expect(fteEligible.serviceBreakdown.countedYears).toBe(2);
    expect(fteEligible.indicativeGratuityInr).toBe(30000);

    // Working journalist with 3 years
    const journalist = evaluateGratuityEstimate({
      employmentCategory: 'working_journalist',
      completedYears: '3',
      extraMonths: '0',
      basicPlusDaInr: '26000',
    });
    expect(journalist.showIndicativeCalculation).toBe(true);
    expect(journalist.serviceBreakdown.countedYears).toBe(3);

    // Death/disablement waives minimum tenure
    const deathCase = evaluateGratuityEstimate({
      separationReason: 'death_disablement',
      completedYears: '2',
      extraMonths: '0',
      basicPlusDaInr: '26000',
    });
    expect(deathCase.showIndicativeCalculation).toBe(true);
    expect(deathCase.serviceBreakdown.countedYears).toBe(2);
  });

  it('withholds indicative calculation when inputs/rules are unsupported or disputed and routes to Competent Authority & legal aid', () => {
    const missingWage = evaluateGratuityEstimate({ completedYears: '6', basicPlusDaInr: '' });
    expect(missingWage.showIndicativeCalculation).toBe(false);
    expect(missingWage.status).toBe('incomplete_or_invalid_inputs');

    const pieceRated = evaluateGratuityEstimate({
      completedYears: '6',
      basicPlusDaInr: '26000',
      wageStructureType: 'piece_rated',
    });
    expect(pieceRated.showIndicativeCalculation).toBe(false);
    expect(pieceRated.directToAuthorityAndLegalAid).toBe(true);

    const seasonal = evaluateGratuityEstimate({
      completedYears: '6',
      basicPlusDaInr: '26000',
      wageStructureType: 'seasonal_establishment',
    });
    expect(seasonal.showIndicativeCalculation).toBe(false);
    expect(seasonal.directToAuthorityAndLegalAid).toBe(true);

    const forfeiture = evaluateGratuityEstimate({
      completedYears: '8',
      basicPlusDaInr: '26000',
      separationReason: 'misconduct_forfeiture_alleged',
    });
    expect(forfeiture.showIndicativeCalculation).toBe(false);
    expect(forfeiture.directToAuthorityAndLegalAid).toBe(true);

    const outsourcedContractor = evaluateGratuityEstimate({
      completedYears: '2',
      basicPlusDaInr: '26000',
      employmentCategory: 'outsourced_contract_uncertain',
    });
    expect(outsourcedContractor.showIndicativeCalculation).toBe(false);
    expect(outsourcedContractor.directToAuthorityAndLegalAid).toBe(true);

    const disputedWages = evaluateGratuityEstimate({
      completedYears: '6',
      basicPlusDaInr: '26000',
      wageDisputeStatus: 'disputed_components',
    });
    expect(disputedWages.showIndicativeCalculation).toBe(false);
    expect(disputedWages.directToAuthorityAndLegalAid).toBe(true);

    const tooShortTenure = evaluateGratuityEstimate({
      completedYears: '3',
      extraMonths: '2',
      basicPlusDaInr: '26000',
    });
    expect(tooShortTenure.showIndicativeCalculation).toBe(false);
    expect(tooShortTenure.status).toBe('not_eligible_tenure');
  });

  it('evaluates claim timeline milestones, overdue simple interest, and condonation guidance', () => {
    const overdue = evaluateClaimTimelines({
      separationDate: '2026-04-01',
      applicationDate: '2026-04-10',
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(overdue.hasValidSeparationDate).toBe(true);
    expect(overdue.milestones.employerPayoutDeadline).toBe('2026-05-01');
    expect(overdue.milestones.employerNoticeDeadline).toBe('2026-04-25');
    expect(overdue.past30DayPayoutWindow).toBe(true);
    expect(overdue.past180DaysFromDay31).toBe(true);
    expect(overdue.guidanceNote).toContain('condonation of delay');

    const invalid = evaluateClaimTimelines({ separationDate: 'bad-date' });
    expect(invalid.hasValidSeparationDate).toBe(false);
  });

  it('resolves verified official forms, checklist, authority records, jurisdiction fallback, brief builder, and safe CSV export', () => {
    const forms = resolveStatutoryForms();
    expect(forms.some((f) => f.currentForm.includes('Form IV'))).toBe(true);
    expect(forms.some((f) => f.currentForm.includes('Form VI'))).toBe(true);
    expect(forms.some((f) => f.legacyForm.includes('Form N'))).toBe(true);
    expect(forms.every((f) => f.safeAuthorityUrl && f.safeAuthorityUrl.startsWith('https://'))).toBe(
      true,
    );

    const checklist = resolveDeadlineChecklist();
    expect(checklist).toHaveLength(14);
    expect(
      checklist.every((item) => item.safeSourceUrl && item.safeSourceUrl.startsWith('https://')),
    ).toBe(true);

    const resolvedRecords = AUTHORITY_AND_LAW_RECORDS.map((r) => resolveAuthorityRecord(r));
    expect(filterAuthorityRecords(resolvedRecords, { provenanceType: 'official_portal' }).every((r) => !r.isIllustrativeDemo)).toBe(true);
    expect(filterAuthorityRecords(resolvedRecords, { provenanceType: 'illustrative_demo' }).every((r) => r.title.startsWith('[Illustrative Demo]'))).toBe(true);

    const fallbackJurisdiction = resolveJurisdictionProfile('other_state_ut');
    expect(fallbackJurisdiction.isFallbackUnavailable).toBe(true);
    expect(fallbackJurisdiction.safePrimaryPortalUrl).toBeNull();

    const contacts = filterEscalationContacts({ jurisdictionId: 'maharashtra' });
    expect(contacts.some((c) => c.id === 'esc-state-maharashtra')).toBe(true);
    expect(contacts.some((c) => c.id === 'esc-nalsa')).toBe(true);

    const badDraft = validateClaimDraft({
      establishmentContext: 'Manufacturing Unit Pune',
      factualSummary: 'Call me at 9876543210 regarding my gratuity claim.',
    });
    expect(badDraft.valid).toBe(false);

    const goodDraft = {
      establishmentContext: 'Senior Technician, Manufacturing Unit, Pune',
      separationPeriod: 'Relieved 31 Oct 2026',
      selectedGrounds: ['delayed_past_30_days'],
      factualSummary:
        'Completed 6 years continuous service; submitted Form IV on 04 Nov 2026; no Form V notice or payout after 30 days.',
      requestedRelief: 'Direct payment with statutory simple interest.',
      checkedItemIds: ['chk-submit-form-iv', 'chk-file-form-vi'],
    };
    expect(validateClaimDraft(goodDraft).valid).toBe(true);

    const brief = buildComplaintBrief(
      goodDraft,
      evaluateGratuityEstimate({
        completedYears: '6',
        extraMonths: '0',
        basicPlusDaInr: '30000',
        excludedAllowancesInr: '0',
      }),
      resolveJurisdictionProfile('central_sphere'),
    );
    expect(brief).toContain('INDICATIVE ESTIMATE ONLY');
    expect(brief).toContain('Form VI');
    expect(brief).toContain('https://samadhan.labour.gov.in/');
    expect(brief).toContain('15100');

    const csv = exportAuthorityCatalogToCsv([
      { ...AUTHORITY_AND_LAW_RECORDS[0], title: '=HYPERLINK("http://evil")' },
    ]);
    expect(csv).toContain('"\'=HYPERLINK(""http://evil"")"');
    expect(JURISDICTION_PROFILES.some((j) => j.id === 'other_state_ut')).toBe(true);
  });
});

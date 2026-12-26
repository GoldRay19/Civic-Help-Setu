import { describe, expect, it } from 'vitest';
import { LOCAL_AUTHORITIES, SAMPLE_SCENARIOS } from './catalog.js';
import {
  buildRedactedExports,
  compareOfficialSchedules,
  evaluateTraderAssessment,
  inspectScheduleAnomalies,
} from './workspaceEngine.js';

function getScenario(id) {
  return structuredClone(SAMPLE_SCENARIOS.find((s) => s.id === id).caseRecord);
}

describe('Public Market Trader Licence Fee Revision & Objection Engine (#5509)', () => {
  it('never treats an estimated comparison as an official assessment', () => {
    const comp = compareOfficialSchedules({
      authorityId: 'mcd_markets',
      categoryId: 'retail_covered_stall',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
    });

    expect(comp.isOfficialAssessment).toBe(false);
    expect(comp.assessmentAuthorityStatus).toBe('ESTIMATED_COMPARISON_NOT_OFFICIAL_ASSESSMENT');
    expect(comp.midYearSplitEstimate.isOfficialAssessment).toBe(false);

    const evaluation = evaluateTraderAssessment(getScenario('scenario_midyear_revision'));
    expect(evaluation.isOfficialAssessment).toBe(false);
    expect(evaluation.comparisonBasis).toBe('estimated_reference_only');
    expect(evaluation.officialAssessmentDisclaimer).toContain('NEVER an official municipal assessment');
  });

  it('keeps local authority rules strictly separate and versioned', () => {
    const versions = LOCAL_AUTHORITIES.map((a) => `${a.id}:${a.rulesetVersion}`);
    expect(new Set(versions).size).toBe(LOCAL_AUTHORITIES.length);

    const mcd = compareOfficialSchedules({ authorityId: 'mcd_markets' });
    const bmc = compareOfficialSchedules({ authorityId: 'bmc_markets' });
    const bbmp = compareOfficialSchedules({ authorityId: 'bbmp_markets' });
    const lmc = compareOfficialSchedules({ authorityId: 'lmc_markets' });

    expect(mcd.rulesetVersion).toBe('MCD-MKT-2025.2');
    expect(bmc.rulesetVersion).toBe('BMC-LIC-2025.1');
    expect(bbmp.rulesetVersion).toBe('BBMP-TRD-2025.3');
    expect(lmc.rulesetVersion).toBe('LMC-BZR-2025.1');

    expect(mcd.schedules.every((s) => s.authorityId === 'mcd_markets')).toBe(true);
    expect(bmc.schedules.every((s) => s.authorityId === 'bmc_markets')).toBe(true);
    expect(mcd.authority.gracePeriodDays).toBe(30);
    expect(bbmp.authority.gracePeriodDays).toBe(45);
    expect(lmc.authority.gracePeriodDays).toBe(15);
  });

  it('handles revised schedules and mid-year changes across effective periods', () => {
    const scenario = getScenario('scenario_midyear_revision');
    const evaluation = evaluateTraderAssessment(scenario);

    const split = evaluation.scheduleComparison.midYearSplitEstimate;
    expect(split.spansMidYearRevision).toBe(true);
    expect(split.segments).toHaveLength(2);
    expect(split.segments[0].scheduleId).toBe('mcd-2025-h1');
    expect(split.segments[0].publishedAnnualRateInr).toBe(2600);
    expect(split.segments[1].scheduleId).toBe('mcd-2025-h2-rev');
    expect(split.segments[1].publishedAnnualRateInr).toBe(3200);
    expect(split.estimatedSplitFeeInr).toBeGreaterThan(2600);
    expect(split.estimatedSplitFeeInr).toBeLessThan(3200);

    // Flags retroactive full-year revised demand and conflicting zone memo
    const flagIds = evaluation.discrepancyFlags.map((f) => f.id);
    expect(flagIds).toContain('mid_year_retroactive_demand');
    expect(flagIds).toContain('conflicting_circulars');
  });

  it('identifies category disputes and missing schedule pages without fabricating missing rates', () => {
    const scenario = getScenario('scenario_category_dispute');
    const evaluation = evaluateTraderAssessment(scenario);

    expect(evaluation.hasCategoryDispute).toBe(true);
    expect(evaluation.claimedCategory.id).toBe('perishable_produce_stall');
    expect(evaluation.assessmentCategory.id).toBe('refrigerated_food_meat_stall');

    // BMC 2025 schedule has missing Pages 4 and 7
    expect(evaluation.anomalies.hasMissingPages).toBe(true);
    expect(
      evaluation.anomalies.missingScheduleAlerts.some((a) =>
        a.missingPages.some((p) => p.includes('Page 4')),
      ),
    ).toBe(true);

    // Missing cold-chain row remains null rather than fabricated
    const coldRow = evaluation.scheduleComparison.categoryMatrix.find(
      (r) => r.categoryId === 'refrigerated_food_meat_stall',
    );
    expect(coldRow.currentAnnualFeeInr).toBeNull();
    expect(coldRow.missingPageRef).toContain('Page 4');

    const flagIds = evaluation.discrepancyFlags.map((f) => f.id);
    expect(flagIds).toContain('category_dispute');
    expect(flagIds).toContain('missing_schedule_pages');
  });

  it('evaluates late renewal grace periods, penalty ceilings, and conflicting penalty circulars', () => {
    const lateScenario = getScenario('scenario_late_renewal');
    const lateEval = evaluateTraderAssessment(lateScenario);

    expect(lateEval.lateRenewal.isLateAfterGrace).toBe(true);
    expect(lateEval.lateRenewal.gracePeriodDays).toBe(45);
    expect(lateEval.lateRenewal.graceExpiryDate).toBe('2025-06-14');
    expect(lateEval.lateRenewal.hasPenaltyCircularConflict).toBe(true);
    expect(lateEval.lateRenewal.penaltyExceedsEstimatedCeiling).toBe(true);

    const lateFlagIds = lateEval.discrepancyFlags.map((f) => f.id);
    expect(lateFlagIds).toContain('late_penalty_exceeds_ceiling');
    expect(lateFlagIds).toContain('conflicting_circulars');

    // Also verify filing WITHIN grace period flags improperly billed penalty
    const withinGraceCase = {
      ...lateScenario,
      renewalDueDate: '2025-04-30',
      renewalFilingDate: '2025-05-20',
      renewalNotice: {
        ...lateScenario.renewalNotice,
        demandedPenaltyInr: 300,
      },
    };
    const graceEval = evaluateTraderAssessment(withinGraceCase);
    expect(graceEval.lateRenewal.isLateAfterGrace).toBe(false);
    expect(graceEval.lateRenewal.penaltyImposedWithinGrace).toBe(true);
    expect(graceEval.discrepancyFlags.map((f) => f.id)).toContain('penalty_within_grace');
  });

  it('reconciles partial payments, uncredited challans, and separates renewal, category change, penalty, and arrears', () => {
    const partialScenario = getScenario('scenario_partial_payments');
    const evaluation = evaluateTraderAssessment(partialScenario);

    expect(evaluation.componentBreakdown.map((c) => c.componentId)).toEqual([
      'licence_renewal',
      'category_change',
      'penalty',
      'arrears',
    ]);
    expect(evaluation.totals.totalDemandedInr).toBe(2520);
    expect(evaluation.totals.totalReceiptsPaidInr).toBe(1600);
    expect(evaluation.totals.creditedReceiptsInr).toBe(900);
    expect(evaluation.totals.uncreditedReceiptsInr).toBe(700);
    expect(evaluation.totals.partialPaymentCount).toBe(2);
    expect(evaluation.totals.netClaimedAfterAllReceiptsInr).toBe(920);
    expect(evaluation.totals.netClaimedAfterCreditedOnlyInr).toBe(1620);

    expect(evaluation.discrepancyFlags.map((f) => f.id)).toContain('uncredited_partial_payment');
  });

  it('generates a document index, follow-up chronology, verified channels, and redacted exports', () => {
    const scenario = getScenario('scenario_midyear_revision');
    scenario.personalTaxNote =
      'PAN ABCDE1234F GSTIN 07ABCDE1234F1Z5 A/c 123456789012 IFSC SBIN0000300 Phone 9876543210';

    const evaluation = evaluateTraderAssessment(scenario);
    expect(evaluation.documentIndex.length).toBeGreaterThanOrEqual(4);
    expect(evaluation.chronology.events.length).toBeGreaterThanOrEqual(4);

    // Chronological ascending order check
    const dates = evaluation.chronology.events.map((e) => e.date);
    expect(dates).toEqual([...dates].sort((a, b) => a.localeCompare(b)));

    // Verified official grievance and appeal channels
    expect(evaluation.verifiedChannels.length).toBeGreaterThanOrEqual(2);
    expect(evaluation.verifiedChannels.every((c) => c.hasVerifiedOfficialLink)).toBe(true);

    // Redacted TXT / JSON / CSV exports
    const exportsBundle = buildRedactedExports(scenario);
    for (const output of [exportsBundle.textExport, exportsBundle.jsonExport, exportsBundle.csvExport]) {
      expect(output).not.toContain('Ramesh Verma');
      expect(output).not.toContain('ABCDE1234F');
      expect(output).not.toContain('07ABCDE1234F1Z5');
      expect(output).not.toContain('123456789012');
      expect(output).not.toContain('SBIN0000300');
      expect(output).not.toContain('9876543210');
    }
    expect(exportsBundle.jsonObject.isOfficialAssessment).toBe(false);
    expect(exportsBundle.textExport).toContain('VERIFIED OFFICIAL');
  });

  it('flags user-entered missing schedule pages and custom conflicting circulars', () => {
    const anomalies = inspectScheduleAnomalies({
      authorityId: 'lmc_markets',
      categoryId: 'retail_covered_stall',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      customMissingPagesNote: 'Page 3 slab annex missing from ward board printout',
      customConflictingCircularRef: 'LMC/WARD-4/2025/SUPP-12',
    });

    expect(anomalies.hasMissingPages).toBe(true);
    expect(anomalies.hasConflictingCirculars).toBe(true);
    expect(anomalies.conflictingCirculars[0].circularB.ref).toBe('LMC/WARD-4/2025/SUPP-12');
  });
});

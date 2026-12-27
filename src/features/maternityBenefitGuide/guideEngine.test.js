import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  OFFICIAL_SOURCES,
  PREPARATION_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  addDaysIso,
  assessPreparationPathway,
  buildEmployerRequestTemplate,
  diffDays,
  evaluateSourceFreshness,
  evaluateTimelineDates,
  exportChecklistAndRulesCsv,
  filterOfficialSources,
  isValidIsoDate,
  validateEmployerRequestDraft,
} from './guideEngine.js';

describe('maternityBenefitGuide guideEngine', () => {
  it('validates strict ISO dates and computes date differences safely', () => {
    expect(isValidIsoDate('2026-05-08')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('08-05-2026')).toBe(false);
    expect(addDaysIso('2026-05-08', 30)).toBe('2026-06-07');
    expect(addDaysIso('2026-05-08', -56)).toBe('2026-03-13');
    expect(diffDays('2026-05-08', '2026-06-07')).toBe(30);
  });

  it('evaluates source freshness and filters verified HTTPS official sources', () => {
    expect(evaluateSourceFreshness('2026-12-27', CATALOG_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', CATALOG_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness('2025-11-01', CATALOG_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness('2027-01-10', CATALOG_REFERENCE_DATE).status).toBe('unverified');

    const all = filterOfficialSources({});
    expect(all.length).toBe(OFFICIAL_SOURCES.length);
    expect(all.every((s) => Boolean(s.safeUrl) && s.isOfficial)).toBe(true);

    const esic = filterOfficialSources({ query: 'ESIC' });
    expect(esic.some((s) => s.id === 'src-esic-note')).toBe(true);
  });

  it('separates coverage under applicable laws and employer categories without making a final determination', () => {
    const privatePath = assessPreparationPathway({
      employerCategoryId: 'covered_private_non_esi',
      jurisdictionId: 'karnataka',
      scenarioKey: 'rule-first-two-children',
      esiDeductionStatus: 'no',
      headcountBand: '50_plus',
      daysWorkedBand: '80_plus',
    });

    expect(privatePath.makesFinalLegalDetermination).toBe(false);
    expect(privatePath.guaranteesEntitlementOrPayout).toBe(false);
    expect(privatePath.submitsOfficialClaim).toBe(false);
    expect(privatePath.isPoshSexualHarassmentForum).toBe(false);
    expect(privatePath.primaryLaw.id).toBe('coss_chapter_vi_mb_act');
    expect(privatePath.crecheObligationNote).toContain('50+');
    expect(privatePath.activeRuleChangeAlerts.some((a) => a.id === 'chg-coss-nov2025')).toBe(true);
    expect(privatePath.activeRuleChangeAlerts.some((a) => a.id === 'chg-central-rules-may2026')).toBe(
      true,
    );

    const esiPath = assessPreparationPathway({
      employerCategoryId: 'esi_covered_or_transition',
      jurisdictionId: 'maharashtra',
      esiDeductionStatus: 'yes',
      headcountBand: '50_plus',
      daysWorkedBand: '80_plus',
    });
    expect(esiPath.primaryLaw.id).toBe('esic_chapter_iv');
    expect(esiPath.secondaryLaws.some((l) => l.id === 'coss_chapter_vi_mb_act')).toBe(true);

    const ccsPath = assessPreparationPathway({
      employerCategoryId: 'central_government_civil',
      jurisdictionId: 'central_sphere',
      scenarioKey: 'rule-commissioning-surrogacy',
    });
    expect(ccsPath.primaryLaw.id).toBe('ccs_leave_rules');
    expect(ccsPath.activeRuleChangeAlerts.some((a) => a.id === 'chg-dopt-surrogacy-jun2024')).toBe(
      true,
    );

    const microWithPosh = assessPreparationPathway({
      employerCategoryId: 'micro_establishment',
      jurisdictionId: 'other_state_ut',
      headcountBand: 'under_10',
      daysWorkedBand: 'unsure',
      concurrentSexualHarassment: 'yes',
    });
    expect(microWithPosh.pathwayStatus).toBe('verification_required_before_relying');
    expect(microWithPosh.jurisdiction.isFallback).toBe(true);
    expect(microWithPosh.poshSeparationAction).toContain('TWO SEPARATE TRACKS');
    expect(microWithPosh.poshSeparationAction).toContain('https://shebox.wcd.gov.in/');
  });

  it('computes informational notice, 48-hour payout, and 30/60-day appeal milestones and rejects invalid dates', () => {
    const invalid = evaluateTimelineDates({ expectedDeliveryDate: '2026-02-31' });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors[0]).toContain('Expected Delivery Date');

    const ok = evaluateTimelineDates({
      expectedDeliveryDate: '2026-10-01',
      deliveryProofDate: '2026-10-02',
      orderOrNoticeDate: '2026-11-01',
    });
    expect(ok.valid).toBe(true);
    expect(ok.makesFinalLegalDetermination).toBe(false);
    expect(ok.guaranteesDeadline).toBe(false);
    expect(ok.milestones.earliestPreDeliveryEightWeeks).toBe('2026-08-06');
    expect(ok.milestones.postDeliveryFortyEightHourTarget).toBe('2026-10-04');
    expect(ok.milestones.inspectorOrderThirtyDayAppealEnd).toBe('2026-12-01');
    expect(ok.milestones.misconductDeprivationSixtyDayAppealEnd).toBe('2026-12-31');
  });

  it('blocks PII and unsafe legal claims in employer-request drafts and builds safe templates + CSV', () => {
    const piiBlocked = validateEmployerRequestDraft({
      workplaceOrDepartmentLabel: 'Unit B HR',
      requestModeId: 'initial_leave_and_bonus',
      customNotes: 'Reach me at 9876543210 or PAN ABCDE1234F',
    });
    expect(piiBlocked.valid).toBe(false);
    expect(piiBlocked.errors.join(' ')).toContain('Indian mobile number');

    const unsafeBlocked = validateEmployerRequestDraft({
      workplaceOrDepartmentLabel: 'Unit B HR',
      requestModeId: 'initial_leave_and_bonus',
      customNotes: 'Civic Help Setu approves my claim and guarantees maternity payout.',
    });
    expect(unsafeBlocked.valid).toBe(false);

    const poshBlocked = validateEmployerRequestDraft({
      workplaceOrDepartmentLabel: 'Unit B HR',
      requestModeId: 'delay_shortpay_compliance_query',
      customNotes: 'Please file this maternity benefit claim with the POSH Internal Committee.',
    });
    expect(poshBlocked.valid).toBe(false);

    const pathway = assessPreparationPathway({
      employerCategoryId: 'covered_private_non_esi',
      jurisdictionId: 'karnataka',
      headcountBand: '50_plus',
    });
    const validDraft = {
      workplaceOrDepartmentLabel: 'Acme Software Bengaluru',
      roleOrDepartment: 'Engineering Team',
      requestModeId: 'initial_leave_and_bonus',
      noticeDate: '2026-09-01',
      expectedAbsenceStartDate: '2026-09-15',
      expectedDeliveryOrEventDate: '2026-10-15',
      daysOrServiceSummary: 'Completed over 120 working days in preceding 12 months.',
      complianceItemsRequested: 'Form XI leave confirmation, medical bonus, and crèche details.',
      checkedItemIds: ['chk-law-sphere', 'chk-non-posh-separation'],
    };
    expect(validateEmployerRequestDraft(validDraft).valid).toBe(true);

    const template = buildEmployerRequestTemplate(validDraft, pathway);
    expect(template).toContain('NOT A FINAL LEGAL ELIGIBILITY DETERMINATION');
    expect(template).toContain('Form XI');
    expect(template).toContain('2/' + PREPARATION_CHECKLIST_ITEMS.length);
    expect(template).toContain('NOT a POSH Act workplace sexual-harassment complaint');

    const csv = exportChecklistAndRulesCsv({
      checkedItemIds: ['chk-law-sphere'],
      pathwayAssessment: pathway,
    });
    expect(csv).toContain('"Checked"');
    expect(csv).toContain('"Pending"');
    expect(csv).toContain('No Final Determination');
  });
});

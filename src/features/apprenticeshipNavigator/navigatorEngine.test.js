import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  DISCREPANCY_CHECKLIST,
  ESCALATION_CONTACTS,
  FRAMEWORK_RECORDS,
  JURISDICTION_PROFILES,
} from './catalog.js';
import {
  buildGrievanceBrief,
  evaluateContractAndStipend,
  evaluateSourceFreshness,
  evaluateTraineeStatus,
  exportFrameworkCatalogToCsv,
  filterEscalationContacts,
  filterFrameworkRecords,
  resolveDiscrepancyChecklist,
  resolveFrameworkRecord,
  resolveJurisdictionProfile,
  validateGrievanceDraft,
} from './navigatorEngine.js';

describe('apprenticeshipNavigator engine', () => {
  it('evaluates source freshness across fresh, aging, stale, and unverified dates', () => {
    expect(evaluateSourceFreshness('2026-12-01', CATALOG_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', CATALOG_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness('2025-01-01', CATALOG_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(null, CATALOG_REFERENCE_DATE).status).toBe('unverified');
  });

  it('distinguishes statutory apprentices from regular employees and unregistered trainees without implying all trainees are apprentices', () => {
    const unregisteredTrainee = evaluateTraineeStatus({
      portalRegistration: 'unregistered_written_offer',
      roleLabel: 'apprentice_designated_optional',
      trainingStructure: 'production_work_no_curriculum',
      deductionPattern: 'unpaid_or_ad_hoc',
    });
    expect(unregisteredTrainee.legallyStatutoryApprenticeLikely).toBe(false);
    expect(unregisteredTrainee.neverImpliesAllTraineesAreApprentices).toBe(true);
    expect(unregisteredTrainee.canAdjudicateLegalStatus).toBe(false);
    expect(unregisteredTrainee.primaryPortalUrl).toBe('https://samadhan.labour.gov.in/');
    expect(unregisteredTrainee.flags.some((f) => f.includes('Critical Mismatch'))).toBe(true);

    const regularWorker = evaluateTraineeStatus({
      portalRegistration: 'verbal_only',
      roleLabel: 'regular_worker',
      trainingStructure: 'production_work_no_curriculum',
      deductionPattern: 'epf_esi_salary_deductions',
    });
    expect(regularWorker.classificationId).toBe('regular_employee');
    expect(regularWorker.legallyStatutoryApprenticeLikely).toBe(false);

    const registeredNaps = evaluateTraineeStatus({
      portalRegistration: 'registered_naps',
      roleLabel: 'apprentice_designated_optional',
      trainingStructure: 'structured_curriculum_with_mentor',
      deductionPattern: 'stipend_only_no_epf_esi',
    });
    expect(registeredNaps.legallyStatutoryApprenticeLikely).toBe(true);
    expect(registeredNaps.primaryPortalUrl).toBe('https://www.apprenticeshipindia.gov.in/');
  });

  it('checks stipend floor against G.S.R. 610(E), payment timing, leave deductions, hours, and termination', () => {
    const compliant = evaluateContractAndStipend({
      tierId: 'iti_certificate',
      monthlyStipendInr: '9600',
      paidByDayOfNextMonth: 'on_or_before_10',
      leaveDeductionApplied: 'no',
      weeklyHours: '44',
      under18NightOrOutsideWindow: 'no',
      terminationWithoutAdviser: 'no',
    });
    expect(compliant.stipendStatus).toBe('meets_minimum_floor');
    expect(compliant.hasDiscrepancy).toBe(false);

    const discrepant = evaluateContractAndStipend({
      tierId: 'diploma_technician',
      monthlyStipendInr: '7500',
      paidByDayOfNextMonth: 'after_10',
      leaveDeductionApplied: 'yes',
      weeklyHours: '56',
      under18NightOrOutsideWindow: 'yes',
      terminationWithoutAdviser: 'yes',
    });
    expect(discrepant.stipendStatus).toBe('below_legacy_and_revised_floor');
    expect(discrepant.hasDiscrepancy).toBe(true);
    expect(discrepant.findings.length).toBe(6);
    expect(discrepant.canAdjudicatePayout).toBe(false);
  });

  it('filters framework records and escalation contacts safely with verified HTTPS URLs', () => {
    const resolved = FRAMEWORK_RECORDS.map((r) => resolveFrameworkRecord(r));
    expect(resolved.every((r) => r.safeOfficialUrl && r.safeOfficialUrl.startsWith('https://'))).toBe(
      true,
    );

    const officialOnly = filterFrameworkRecords(resolved, {
      provenanceType: 'official_portal',
    });
    expect(officialOnly.every((r) => r.isIllustrativeDemo === false)).toBe(true);

    const demoOnly = filterFrameworkRecords(resolved, {
      provenanceType: 'illustrative_demo',
    });
    expect(demoOnly.length).toBeGreaterThanOrEqual(2);
    expect(demoOnly.every((r) => r.title.startsWith('[Illustrative Demo]'))).toBe(true);

    const mhContacts = filterEscalationContacts({ jurisdictionId: 'maharashtra' });
    expect(mhContacts.some((c) => c.id === 'esc-rdsde-mh')).toBe(true);
    expect(mhContacts.some((c) => c.id === 'esc-samadhan-labour')).toBe(true);
    expect(ESCALATION_CONTACTS.every((c) => c.officialUrl.startsWith('https://'))).toBe(true);
  });

  it('validates grievance drafts, blocks PII/blanket trainee assertions, and exports CWE-1236-safe CSV', () => {
    const checklist = resolveDiscrepancyChecklist();
    expect(checklist.length).toBe(DISCREPANCY_CHECKLIST.length);
    expect(checklist.every((item) => item.safeSourceUrl?.startsWith('https://'))).toBe(true);

    const badPii = validateGrievanceDraft({
      registrationState: 'Registered NAPS Contract',
      establishmentContext: 'Unit A Pune',
      selectedGrounds: ['stipend_delayed_past_10th'],
      factualSummary: 'Stipend unpaid; call 9876543210 or email foo@example.com.',
    });
    expect(badPii.valid).toBe(false);

    const badBlanket = validateGrievanceDraft({
      registrationState: 'Unregistered Trainee',
      establishmentContext: 'Unit B Chennai',
      selectedGrounds: ['contract_unregistered_mislabel'],
      factualSummary: 'All workplace trainees are legally an apprentice automatically.',
    });
    expect(badBlanket.valid).toBe(false);

    const goodDraft = {
      registrationState: 'Registered NAPS Contract (Apprenticeship India)',
      establishmentContext: 'Electrician Trade Apprentice — Industrial Unit, Pune',
      affectedPeriod: 'October 2026',
      selectedGrounds: ['stipend_below_minimum_floor', 'stipend_delayed_past_10th'],
      factualSummary:
        'Contract is approved on NAPS, attendance approved, but ₹7,000 paid on 18 Nov instead of revised ₹9,600 tier.',
      writtenQuestions: 'Please provide month-wise Rule 11 reconciliation.',
      checkedItemIds: ['chk-contract-portal-reg', 'chk-stipend-floor'],
    };
    expect(validateGrievanceDraft(goodDraft).valid).toBe(true);

    const brief = buildGrievanceBrief(goodDraft, resolveJurisdictionProfile('maharashtra'));
    expect(brief).toContain('APPRENTICESHIP CONTRACT, STIPEND & TRAINING GRIEVANCE PREPARATION BRIEF');
    expect(brief).toContain('Not every workplace trainee');
    expect(brief).toContain('https://rdsdemaharashtra.dgt.gov.in/');

    const csv = exportFrameworkCatalogToCsv([
      {
        ...FRAMEWORK_RECORDS[0],
        title: '=MALICIOUS_FORMULA()',
      },
    ]);
    expect(csv).toContain('"\'=MALICIOUS_FORMULA()"');
    expect(JURISDICTION_PROFILES.some((j) => j.id === 'other_state_ut')).toBe(true);
  });
});

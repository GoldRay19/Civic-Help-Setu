import { describe, expect, it } from 'vitest';
import {
  CATALOG_DATA_DISCLOSURE,
  CHARGE_CATEGORIES,
  FEE_SCHEDULES,
  FACILITY_CLASSES,
  GRIEVANCE_CHANNELS,
} from './catalog.js';
import {
  auditReceiptLineItems,
  buildExportSummary,
  createAuditCase,
  findApplicableSchedule,
  getChannelsForAuthority,
  getSchedulesForFacility,
  recordComplaintResponse,
} from './auditEngine.js';
import { inspectPrivacyRisks, redactCaseForExport, redactTextForExport } from './privacy.js';
import { clearSavedAuditCases, loadSavedAuditCases, saveAuditCases } from './storage.js';

describe('cremationBurialFeeAudit engine (#5494)', () => {
  it('marks fee schedules as synthetic and leaves unsupported grievance channels unverified', () => {
    expect(CATALOG_DATA_DISCLOSURE).toContain('not verified current authority records');
    expect(FEE_SCHEDULES.length).toBeGreaterThan(0);
    expect(FEE_SCHEDULES.every((schedule) => schedule.dataProvenance === 'synthetic_fixture')).toBe(true);
    expect(GRIEVANCE_CHANNELS.every((channel) => channel.verified === false)).toBe(true);
    expect(GRIEVANCE_CHANNELS.every((channel) => channel.verifiedDate === null)).toBe(true);
  });

  it('resolves revised schedules accurately by service date across effective periods', () => {
    const prior = findApplicableSchedule({
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_nigambodh_cng',
      serviceDate: '2024-11-10',
    });
    expect(prior.status).toBe('superseded_period_match');
    expect(prior.schedule.id).toBe('mcd-cng-2024-v1');
    expect(prior.schedule.items[0].approvedAmountInr).toBe(500);
    expect(prior.revisionNote).toContain('superseded by 2025-R2 (Revised)');

    const revised = findApplicableSchedule({
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_nigambodh_cng',
      serviceDate: '2026-06-15',
    });
    expect(revised.status).toBe('matched');
    expect(revised.schedule.id).toBe('mcd-cng-2025-v2');
    expect(revised.schedule.items[0].approvedAmountInr).toBe(600);
    expect(revised.revisionNote).toContain('Revised schedule');

    const bmcPrior = findApplicableSchedule({
      authorityId: 'bmc_mumbai',
      facilityId: 'bmc_shivaji_park_electric',
      serviceDate: '2025-08-01',
    });
    expect(bmcPrior.schedule.id).toBe('bmc-electric-2024-v1');

    const bmcRevised = findApplicableSchedule({
      authorityId: 'bmc_mumbai',
      facilityId: 'bmc_shivaji_park_electric',
      serviceDate: '2026-08-01',
    });
    expect(bmcRevised.schedule.id).toBe('bmc-electric-2026-v2');
  });

  it('includes source-reference fixture fields and validity windows for all five facility classes', () => {
    const classes = Object.values(FACILITY_CLASSES);
    for (const facilityClass of classes) {
      const schedules = getSchedulesForFacility({ facilityClass });
      expect(schedules.length).toBeGreaterThan(0);
      for (const sch of schedules) {
        expect(sch.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(sch.effectiveTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(sch.provenance.sourceTitle).toBeTruthy();
        expect(sch.provenance.sourceRef).toBeTruthy();
        expect(sch.provenance.verifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(sch.dataProvenance).toBe('synthetic_fixture');
      }
    }
  });

  it('never labels a charge illegal solely because it is absent from an incomplete schedule', () => {
    const partialRes = findApplicableSchedule({
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_punjabi_bagh_wood',
      serviceDate: '2026-05-12',
    });
    expect(partialRes.schedule.scheduleCompleteness).toBe('partial');

    const audit = auditReceiptLineItems({
      schedule: partialRes.schedule,
      receiptPresent: true,
      lineItems: [
        {
          id: 'l1',
          label: 'Cremation platform & municipal registration fee',
          billedAmount: 300,
          chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
          scheduleItemCode: 'STAT_WOOD_PLATFORM',
        },
        {
          id: 'l2',
          label: 'Porter and samagri arrangement fee',
          billedAmount: 650,
          chargeCategory: CHARGE_CATEGORIES.UNVERIFIED_CHARGE,
        },
      ],
    });

    const unmatched = audit.items[1];
    expect(unmatched.effectiveCategory).toBe(CHARGE_CATEGORIES.UNVERIFIED_CHARGE);
    expect(unmatched.auditStatus).toBe('absent_from_incomplete_schedule');
    expect(unmatched.legalDetermination).toBe('not_a_legal_finding');
    expect(unmatched.explanation.toLowerCase()).toContain('incomplete schedule');
    expect(unmatched.explanation.toLowerCase()).not.toContain('is illegal');
  });

  it('distinguishes statutory fees, optional services, donations, and unverified charges', () => {
    const res = findApplicableSchedule({
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_nigambodh_cng',
      serviceDate: '2026-06-01',
    });

    const audit = auditReceiptLineItems({
      schedule: res.schedule,
      lineItems: [
        {
          id: 's1',
          label: 'CNG furnace cremation',
          billedAmount: 900,
          chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
          scheduleItemCode: 'STAT_CNG_CHAMBER',
        },
        {
          id: 'o1',
          label: 'Standard earthen ash container',
          billedAmount: 200,
          chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
          scheduleItemCode: 'OPT_URN_KIT',
          consentGiven: true,
        },
        {
          id: 'd1',
          label: 'Maintenance trust donation',
          billedAmount: 251,
          chargeCategory: CHARGE_CATEGORIES.DONATION,
          scheduleItemCode: 'DON_TRUST',
          consentGiven: true,
        },
        {
          id: 'u1',
          label: 'Miscellaneous counter slip fee',
          billedAmount: 150,
          chargeCategory: CHARGE_CATEGORIES.UNVERIFIED_CHARGE,
        },
      ],
    });

    expect(audit.summary.statutoryBilledInr).toBe(900);
    expect(audit.summary.optionalBilledInr).toBe(200);
    expect(audit.summary.donationBilledInr).toBe(251);
    expect(audit.summary.unverifiedBilledInr).toBe(150);
    expect(audit.summary.verifiableOverchargeInr).toBe(300);
    expect(audit.items[0].auditStatus).toBe('exceeds_example_schedule');
    expect(audit.items[1].auditStatus).toBe('optional_service_listed_in_example');
    expect(audit.items[2].auditStatus).toBe('voluntary_donation_recorded');
    expect(audit.items[3].auditStatus).toBe('unverified_needs_clarification');
  });

  it('handles missing receipts, bundled charges, and disputed optional services', () => {
    const res = findApplicableSchedule({
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_nigambodh_cng',
      serviceDate: '2026-07-20',
    });

    const audit = auditReceiptLineItems({
      schedule: res.schedule,
      receiptPresent: false,
      lineItems: [
        {
          id: 'b1',
          label: 'Combined cremation & ritual package',
          billedAmount: 1800,
          isBundled: true,
          bundleComponents: ['STAT_CNG_CHAMBER', 'OPT_URN_KIT'],
        },
        {
          id: 'o2',
          label: 'Facility-empanelled ritual priest assistance',
          billedAmount: 600,
          chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
          scheduleItemCode: 'OPT_PRIEST_ASSIST',
          consentGiven: false,
          billedAsMandatory: true,
        },
      ],
    });

    expect(audit.summary.missingReceiptFlag).toBe(true);
    expect(audit.receiptGuidance).toContain('No printed receipt was issued');
    expect(audit.items[0].auditStatus).toBe('bundled_charge_unitemized');
    expect(audit.items[0].approvedAmountInr).toBe(800);
    expect(audit.summary.bundledUnitemizedInr).toBe(1000);
    expect(audit.items[1].auditStatus).toBe('disputed_optional_service');
    expect(audit.summary.disputedOptionalInr).toBe(600);

    const created = createAuditCase({
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_nigambodh_cng',
      serviceDate: '2026-07-20',
      receiptPresent: false,
      disputedChargeCategory: 'missing_receipt_or_unprinted',
      lineItems: [
        {
          label: 'Combined cremation & ritual package',
          billedAmount: 1800,
          isBundled: true,
        },
      ],
    });
    expect(created.ok).toBe(true);
    expect(created.auditCase.receiptReference).toBe('Missing / No receipt issued');
  });

  it('redacts names and family details by default in exported summaries and logs responses', () => {
    const res = findApplicableSchedule({
      authorityId: 'bmc_mumbai',
      facilityId: 'bmc_shivaji_park_electric',
      serviceDate: '2026-08-10',
    });

    const created = createAuditCase({
      authorityId: 'bmc_mumbai',
      facilityId: 'bmc_shivaji_park_electric',
      serviceDate: '2026-08-10',
      receiptPresent: true,
      receiptReference: 'BMC/SP/2026/992',
      disputedChargeCategory: 'disputed_optional_service',
      applicantName: 'Rohan Kulkarni',
      deceasedName: 'Suresh Kulkarni',
      familyDetailSummary: 'Son of Suresh Kulkarni, phone 9876543210',
      notes:
        'Applicant: Rohan Kulkarni (S/o Suresh Kulkarni) was billed without consent. Contact rohan@example.com or 9876543210.',
      lineItems: [
        {
          label: 'Mortuary / waiting cooling room',
          billedAmount: 700,
          chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
          scheduleItemCode: 'OPT_COOLING_ROOM',
          consentGiven: false,
          billedAsMandatory: true,
        },
      ],
    });
    expect(created.ok).toBe(true);

    const withResponse = recordComplaintResponse(created.auditCase, {
      responseDate: '2026-08-14',
      channel: 'BMC 1916 Grievance Cell',
      referenceId: 'GRV-2026-4412',
      status: 'acknowledged',
      officerOrDesk: 'Shri A. Deshmukh',
      summaryNote: 'Spoke with Rohan Kulkarni; escalated to cemetery supervisor.',
    });
    expect(withResponse.ok).toBe(true);

    const audit = auditReceiptLineItems({
      schedule: res.schedule,
      lineItems: withResponse.auditCase.lineItems,
    });

    const exported = buildExportSummary(withResponse.auditCase, res, audit);
    expect(exported.redactedCase.redactionApplied).toBe(true);
    expect(exported.text).not.toContain('Rohan Kulkarni');
    expect(exported.text).not.toContain('Suresh Kulkarni');
    expect(exported.text).not.toContain('9876543210');
    expect(exported.text).not.toContain('rohan@example.com');
    expect(exported.text).toContain('[REDACTED-NAME]');
    expect(exported.text).toContain('BMC/PH/CEM/2026/014');
    expect(exported.text).toContain('2026-01-01 to 2027-12-31');
    expect(exported.text).toContain('DATA LIMITATION: Demonstration catalog only');
    expect(exported.text).toContain('Example source fields (unverified)');
    expect(exported.text).toContain('not a schedule citation');
    expect(exported.text).toContain('GRV-2026-4412');

    const privacyScan = inspectPrivacyRisks(
      'Deceased Name: Mahesh Verma, Aadhaar 1234 5678 9012, Phone 9811122233',
    );
    expect(privacyScan.hasNamesOrFamilyDetails).toBe(true);
    expect(privacyScan.hasSensitiveIdentifiers).toBe(true);

    const directRedact = redactTextForExport('Mrs. Sunita Rao, W/o Late Ramesh Rao');
    expect(directRedact).not.toContain('Sunita Rao');
    expect(directRedact).not.toContain('Ramesh Rao');

    const caseRedact = redactCaseForExport(withResponse.auditCase);
    expect(caseRedact.applicantName).toBe('[REDACTED-NAME]');
    expect(caseRedact.deceasedName).toBe('[REDACTED-NAME]');
    expect(caseRedact.familyDetailSummary).toBe('[REDACTED-FAMILY-DETAIL]');
  });

  it('keeps unsupported municipal grievance and audit channels unverified and unlinked', () => {
    const lmcChannels = getChannelsForAuthority('lmc_lucknow');
    expect(lmcChannels.length).toBeGreaterThan(0);
    expect(lmcChannels.every((channel) => !channel.verified)).toBe(true);
    expect(lmcChannels.every((channel) => !channel.hasSafeLink)).toBe(true);
  });

  it('safely handles offline storage helpers when window is unavailable', () => {
    expect(loadSavedAuditCases()).toEqual([]);
    expect(saveAuditCases([])).toBe(false);
    expect(clearSavedAuditCases()).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  FACILITY_FEATURE_CATALOG,
  FEATURE_STATUS,
  OBLIGATION_TIERS,
} from './catalog.js';
import {
  CORRECTION_STATUS,
  buildNeutralAdvanceRequestMessage,
  buildRedactedVisitPack,
  evaluateFeatureRecord,
  evaluateSourceFreshness,
  filterOfficeRecords,
  generateVisitChecklist,
  getCatalogOffices,
  submitFacilityCorrection,
  transitionCorrectionWorkflow,
} from './coordinatorEngine.js';

const REF_DATE = '2026-12-26';

describe('officeAccessibilityVisitCoordinator engine (#5507)', () => {
  it('covers partially accessible buildings and labels unknown features clearly', () => {
    const offices = getCatalogOffices(REF_DATE);
    const saket = offices.find((o) => o.id === 'delhi-saket-sdm-partial');
    expect(saket).toBeDefined();
    expect(saket.featuresByKey.ramps.status).toBe(FEATURE_STATUS.VERIFIED_AVAILABLE);
    expect(saket.featuresByKey.lifts.status).toBe(FEATURE_STATUS.VERIFIED_UNAVAILABLE);
    expect(saket.featuresByKey.accessibleToilets.status).toBe(FEATURE_STATUS.VERIFIED_AVAILABLE);
    expect(saket.featuresByKey.interpreters.status).toBe(FEATURE_STATUS.UNKNOWN);

    const checklist = generateVisitChecklist({
      office: saket,
      selectedNeedIds: ['working_lift_or_ground_desk', 'sign_language_interpreter'],
      visitDate: '2026-12-30',
    });

    const liftItem = checklist.items.find((i) => i.id === 'need-working_lift_or_ground_desk');
    expect(liftItem.priority).toBe('urgent');
    expect(liftItem.detail).toContain('Verified unavailable');

    const islItem = checklist.items.find((i) => i.id === 'need-sign_language_interpreter');
    expect(islItem.priority).toBe('high');
    expect(islItem.detail).toContain('unverified');
  });

  it('handles temporary lift outages with fallback warnings and excludes them from verified-lift filtering', () => {
    const offices = getCatalogOffices(REF_DATE);
    const pune = offices.find((o) => o.id === 'pune-rto-lift-outage');
    expect(pune).toBeDefined();
    expect(pune.hasTemporaryLiftOutage).toBe(true);
    expect(pune.featuresByKey.lifts.status).toBe(FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE);
    expect(pune.featuresByKey.lifts.outageNoticeDate).toBe('2026-12-18');

    const officesWithWorkingLift = filterOfficeRecords(offices, {
      requiredFeatureKey: 'lifts',
    });
    expect(officesWithWorkingLift.some((o) => o.id === 'pune-rto-lift-outage')).toBe(false);

    const checklist = generateVisitChecklist({
      office: pune,
      selectedNeedIds: ['working_lift_or_ground_desk', 'accessible_toilet_access'],
      visitDate: '2026-12-28',
    });
    expect(checklist.readinessAlerts.some((a) => a.id === 'alert-lift-outage')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'check-lift-outage-fallback')).toBe(true);

    const request = buildNeutralAdvanceRequestMessage({
      office: pune,
      selectedNeedIds: ['working_lift_or_ground_desk'],
      visitDate: '2026-12-28',
    });
    expect(request.message).toContain('temporary lift outage');
    expect(request.message).toContain('ground-floor counter');
  });

  it('handles appointment-only counters and companion entry rules', () => {
    const offices = getCatalogOffices(REF_DATE);
    const psk = offices.find((o) => o.id === 'bengaluru-psk-appointment-only');
    expect(psk).toBeDefined();
    expect(psk.isAppointmentOnly).toBe(true);

    const checklist = generateVisitChecklist({
      office: psk,
      selectedNeedIds: ['appointment_companion_flexibility', 'priority_low_counter'],
      visitDate: '2026-12-29',
    });
    expect(checklist.readinessAlerts.some((a) => a.id === 'alert-appointment-only')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'check-appointment-slot')).toBe(true);

    const request = buildNeutralAdvanceRequestMessage({
      office: psk,
      selectedNeedIds: ['appointment_companion_flexibility'],
      visitDate: '2026-12-29',
      appointmentWindow: '11:00 AM slot',
    });
    expect(request.message).toContain('Appointment / Slot Window: 11:00 AM slot');
    expect(request.message).toContain('accompanying helper');
  });

  it('handles spoken language and sign-language assistance checks accurately', () => {
    const offices = getCatalogOffices(REF_DATE);
    const chennai = offices.find((o) => o.id === 'chennai-rippon-language-assistance');
    expect(chennai).toBeDefined();
    expect(chennai.featuresByKey.interpreters.spokenLanguages).toEqual([
      'Tamil',
      'English',
      'Telugu',
    ]);

    const matchedChecklist = generateVisitChecklist({
      office: chennai,
      selectedNeedIds: ['spoken_language_assistance', 'sign_language_interpreter'],
      preferredLanguage: 'Tamil',
    });
    const spokenMatch = matchedChecklist.items.find((i) => i.id === 'need-spoken_language_assistance');
    expect(spokenMatch.priority).toBe('normal');
    expect(spokenMatch.detail).toContain('Tamil');

    const unmatchedChecklist = generateVisitChecklist({
      office: chennai,
      selectedNeedIds: ['spoken_language_assistance'],
      preferredLanguage: 'Bengali',
    });
    const spokenMismatch = unmatchedChecklist.items.find(
      (i) => i.id === 'need-spoken_language_assistance',
    );
    expect(spokenMismatch.priority).toBe('high');
    expect(spokenMismatch.detail).toContain('Request Bengali assistance in advance');
  });

  it('never infers accessibility from photographs or missing evidence in unverified reports', () => {
    const offices = getCatalogOffices(REF_DATE);
    const jaipur = offices.find((o) => o.id === 'jaipur-tehsil-unverified-photo');
    expect(jaipur).toBeDefined();
    expect(jaipur.hasPhotoOnlyFeature).toBe(true);
    expect(jaipur.featuresByKey.ramps.status).toBe(FEATURE_STATUS.UNKNOWN);
    expect(jaipur.featuresByKey.ramps.photoInferenceBlocked).toBe(true);

    // Even if someone feeds status=verified_available with photograph_only, engine forces UNKNOWN
    const rampDef = FACILITY_FEATURE_CATALOG.find((f) => f.key === 'ramps');
    const photoClaim = evaluateFeatureRecord(
      rampDef,
      {
        status: FEATURE_STATUS.VERIFIED_AVAILABLE,
        evidenceType: 'photograph_only',
        inferredFromPhoto: true,
        sourceUrl: 'https://rajasthan.gov.in/',
        verificationDate: '2026-12-20',
      },
      REF_DATE,
    );
    expect(photoClaim.status).toBe(FEATURE_STATUS.UNKNOWN);
    expect(photoClaim.photoInferenceBlocked).toBe(true);

    // Missing source URL or missing date also cannot resolve to verified_available
    const unsourcedClaim = evaluateFeatureRecord(
      rampDef,
      {
        status: FEATURE_STATUS.VERIFIED_AVAILABLE,
        evidenceType: 'official_audit',
        sourceUrl: '',
        verificationDate: null,
      },
      REF_DATE,
    );
    expect(unsourcedClaim.status).toBe(FEATURE_STATUS.UNKNOWN);
    expect(unsourcedClaim.missingEvidence).toBe(true);
  });

  it('distinguishes legally required accommodations from voluntarily reported amenities', () => {
    const offices = getCatalogOffices(REF_DATE);
    const psk = offices.find((o) => o.id === 'bengaluru-psk-appointment-only');
    expect(psk.featuresByKey.ramps.obligationTier).toBe(OBLIGATION_TIERS.LEGALLY_REQUIRED);
    expect(psk.featuresByKey.seating.obligationTier).toBe(OBLIGATION_TIERS.VOLUNTARILY_REPORTED);

    const request = buildNeutralAdvanceRequestMessage({
      office: psk,
      selectedNeedIds: ['step_free_ramp', 'priority_seating_amenity'],
      visitDate: '2026-12-30',
      plainLanguage: false,
    });
    expect(request.includedLegallyRequiredCount).toBe(1);
    expect(request.includedVoluntaryCount).toBe(1);
    expect(request.message).toContain('1. Requested Reasonable Accommodations & Mandatory Access Checks:');
    expect(request.message).toContain('2. Voluntary Visitor Amenity Checks');
    expect(request.diagnosisRequired).toBe(false);
  });

  it('generates plain-language advance requests without diagnosis or staff/visitor names', () => {
    const offices = getCatalogOffices(REF_DATE);
    const saket = offices[0];
    const request = buildNeutralAdvanceRequestMessage({
      office: saket,
      selectedNeedIds: ['step_free_ramp'],
      practicalNote:
        'Officer Ramesh Kumar told Visitor Name: Meena that diagnosis: cerebral palsy needs papers.',
      plainLanguage: true,
      visitDate: '2026-12-31',
    });

    expect(request.message).toContain('I do not need to share a medical diagnosis');
    expect(request.message).not.toContain('Ramesh Kumar');
    expect(request.message).not.toContain('Meena');
    expect(request.message).not.toContain('cerebral palsy');
    expect(request.privacyAudit.hasDiagnosisOrMedicalDetail).toBe(true);
    expect(request.privacyAudit.hasIndividualPersonDetail).toBe(true);
  });

  it('detects stale (>180 days) and malformed calendar verification dates', () => {
    expect(evaluateSourceFreshness('2025-04-10', REF_DATE).state).toBe('stale');
    expect(evaluateSourceFreshness('2026-02-31', REF_DATE).state).toBe('unverified');
    expect(evaluateSourceFreshness('2027-01-15', REF_DATE).state).toBe('unverified');
    expect(evaluateSourceFreshness('2026-12-05', REF_DATE).state).toBe('current');
  });

  it('enforces privacy, photo non-inference, and valid source checks in the correction workflow', () => {
    const offices = getCatalogOffices(REF_DATE);
    const jaipur = offices.find((o) => o.id === 'jaipur-tehsil-unverified-photo');

    const rejectedStaff = submitFacilityCorrection({
      office: jaipur,
      featureKey: 'ramps',
      reasonId: 'feature_blocked_or_unavailable',
      evidenceBasis: 'direct_visit_observation',
      observationNote: 'Officer Sunil Verma locked the ramp gate at noon.',
      submittedDate: REF_DATE,
    });
    expect(rejectedStaff.ok).toBe(false);
    expect(rejectedStaff.error).toContain('staff names');

    const photoFeedback = submitFacilityCorrection({
      office: jaipur,
      featureKey: 'ramps',
      reasonId: 'photo_submission_needs_inspection',
      evidenceBasis: 'photograph_only',
      observationNote: 'Exterior photo shows wide entrance steps with side path.',
      submittedDate: REF_DATE,
    });
    expect(photoFeedback.ok).toBe(true);
    expect(photoFeedback.correction.photoInferenceBlocked).toBe(true);
    expect(photoFeedback.correction.appliedFeatureStatus).toBe(FEATURE_STATUS.UNKNOWN);
    expect(photoFeedback.correction.workflowStatus).toBe(
      CORRECTION_STATUS.PENDING_OFFICIAL_VERIFICATION,
    );

    const badTransition = transitionCorrectionWorkflow(photoFeedback.correction, {
      nextStatus: CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED,
      verifiedSourceUrl: '',
      updatedDate: REF_DATE,
    });
    expect(badTransition.ok).toBe(false);

    const triaged = transitionCorrectionWorkflow(photoFeedback.correction, {
      nextStatus: CORRECTION_STATUS.TRIAGED_PENDING_VERIFICATION,
      reviewerNote: 'Assigned to district inspection queue.',
      updatedDate: REF_DATE,
    });
    expect(triaged.ok).toBe(true);

    const pack = buildRedactedVisitPack({
      office: jaipur,
      checklist: generateVisitChecklist({ office: jaipur, selectedNeedIds: ['step_free_ramp'] }),
      requestDraft: buildNeutralAdvanceRequestMessage({ office: jaipur, selectedNeedIds: ['step_free_ramp'] }),
      corrections: [triaged.correction],
    });
    expect(pack).toContain('Medical diagnosis stored or required: No');
    expect(pack).toContain('triaged_pending_verification');
  });

  it('filters offices by query, scenario, and verified status without treating unverified records as verified', () => {
    const offices = getCatalogOffices(REF_DATE);
    expect(filterOfficeRecords(offices, { hideUnverified: true }).some((o) => o.id === 'jaipur-tehsil-unverified-photo')).toBe(false);
    expect(filterOfficeRecords(offices, { scenarioFilter: 'appointment_only_counters' })).toHaveLength(1);
    expect(filterOfficeRecords(offices, { query: 'chennai' })[0].id).toBe('chennai-rippon-language-assistance');
  });
});

import { describe, expect, it } from 'vitest';
import {
  EMERGENCY_CARE_DISCLAIMER,
  PUBLIC_FACILITIES,
  RECORD_CATEGORIES,
  REQUESTER_SCENARIOS,
} from './catalog.js';
import {
  buildDefaultChecklist,
  buildExportSummary,
  buildPlainLanguageRequestOutline,
  computeDelayAndEscalationStatus,
  createRecordRequestCase,
  evaluateAuthorizationScenario,
  evaluateChecklistCompleteness,
  getPolicyDistinction,
  getVerifiedProceduresForFacility,
  recordFollowUpEvent,
} from './guideEngine.js';
import {
  detectProhibitedUploadOrCredentials,
  inspectPrivacyRisks,
  isVerifiedProcedureUrl,
  redactCaseForExport,
  redactTextForExport,
} from './privacy.js';
import { loadSavedRequestCases, saveRequestCases } from './storage.js';

describe('Public Hospital Medical Record Copy Request & Delay Escalation Guide (#5473)', () => {
  it('distinguishes general guidance, facility-specific policy, and applicable legal rights', () => {
    for (const facility of PUBLIC_FACILITIES) {
      for (const scenario of REQUESTER_SCENARIOS) {
        const distinction = getPolicyDistinction(facility.id, scenario.id);
        expect(distinction.generalGuidance.categoryLabel).toContain('General Guidance');
        expect(distinction.generalGuidance.items.length).toBeGreaterThan(0);

        expect(distinction.facilitySpecificPolicy.categoryLabel).toContain('Facility-Specific Policy');
        expect(distinction.facilitySpecificPolicy.mrdDeskWindow).toBeTruthy();
        expect(distinction.facilitySpecificPolicy.copyFeeRule).toBeTruthy();
        expect(distinction.facilitySpecificPolicy.authorizationNote).toBeTruthy();

        expect(distinction.applicableLegalRights.categoryLabel).toContain('Applicable Legal Rights');
        expect(distinction.applicableLegalRights.rights.length).toBeGreaterThan(0);
      }
    }
    expect(EMERGENCY_CARE_DISCLAIMER.toLowerCase()).toContain('not for urgent clinical decisions');
  });

  it('covers all four core request checklist categories: discharge summaries, investigation reports, prescriptions, and billing records', () => {
    const coreIds = RECORD_CATEGORIES.filter((c) => c.coreChecklist).map((c) => c.id);
    expect(coreIds).toEqual([
      'discharge_summaries',
      'investigation_reports',
      'prescriptions',
      'billing_records',
    ]);

    const checklist = buildDefaultChecklist(false);
    const evalResult = evaluateChecklistCompleteness(checklist);
    expect(evalResult.hasAllFourCoreCategories).toBe(true);
    expect(evalResult.selectedCoreCount).toBe(4);
  });

  it('evaluates minors scenario without assuming accompanying adult authority', () => {
    const incomplete = evaluateAuthorizationScenario('minor_parent_guardian', {
      hasGuardianId: true,
      hasParentageOrGuardianshipProof: false,
      hasRecordReference: true,
      isAccompanyingNonGuardian: true,
    });
    expect(incomplete.assumesAuthority).toBe(false);
    expect(incomplete.ready).toBe(false);
    expect(incomplete.missingEvidence.some((m) => m.includes('not automatically authorized'))).toBe(true);
    expect(incomplete.missingEvidence.some((m) => m.includes('Birth record or court guardianship'))).toBe(true);

    const complete = evaluateAuthorizationScenario('minor_parent_guardian', {
      hasGuardianId: true,
      hasParentageOrGuardianshipProof: true,
      hasRecordReference: true,
      isAccompanyingNonGuardian: false,
    });
    expect(complete.ready).toBe(true);

    const outline = buildPlainLanguageRequestOutline({
      facilityId: 'municipal_general_hospital',
      scenarioId: 'minor_parent_guardian',
      requestDate: '2026-08-01',
      checklistItems: buildDefaultChecklist(false),
    });
    expect(outline.outlineText).toContain('minor patient (<18)');
    expect(outline.outlineText).toContain('authority not assumed without linkage');
  });

  it('evaluates deceased patients record requests with death proof, legal-heir proof, and MLC caution', () => {
    const missing = evaluateAuthorizationScenario('deceased_legal_heir', {
      hasDeathCertificate: true,
      hasApplicantId: true,
      hasLegalHeirOrRelationProof: false,
      isMedicoLegalCase: true,
    });
    expect(missing.assumesAuthority).toBe(false);
    expect(missing.ready).toBe(false);
    expect(missing.missingEvidence.some((m) => m.includes('legal-heir'))).toBe(true);
    expect(missing.cautions.some((c) => c.includes('Medico-legal (MLC)'))).toBe(true);

    const ready = evaluateAuthorizationScenario('deceased_legal_heir', {
      hasDeathCertificate: true,
      hasApplicantId: true,
      hasLegalHeirOrRelationProof: true,
    });
    expect(ready.ready).toBe(true);

    const outline = buildPlainLanguageRequestOutline({
      facilityId: 'state_district_medical_college',
      scenarioId: 'deceased_legal_heir',
      requestDate: '2026-08-02',
      checklistItems: buildDefaultChecklist(false),
    });
    expect(outline.outlineText).toContain('deceased patient');
    expect(outline.outlineText).toContain('death certificate copy');
  });

  it('evaluates representative authorization without assuming authority, including incapacitated patient check', () => {
    const unverifiedRep = evaluateAuthorizationScenario('authorized_representative', {
      hasSignedAuthorization: false,
      hasPatientIdCopy: true,
      hasRepresentativeId: true,
      patientIncapacitated: true,
      hasIncapacityAttestation: false,
    });
    expect(unverifiedRep.assumesAuthority).toBe(false);
    expect(unverifiedRep.ready).toBe(false);
    expect(unverifiedRep.missingEvidence.some((m) => m.includes('signed by adult patient'))).toBe(true);
    expect(unverifiedRep.missingEvidence.some((m) => m.includes('incapacity'))).toBe(true);

    const verifiedRep = evaluateAuthorizationScenario('authorized_representative', {
      hasSignedAuthorization: true,
      hasPatientIdCopy: true,
      hasRepresentativeId: true,
      patientIncapacitated: true,
      hasIncapacityAttestation: true,
    });
    expect(verifiedRep.ready).toBe(true);
  });

  it('tracks partial copies, missing pages, and follow-up history accurately', () => {
    const checklist = buildDefaultChecklist(false).map((item) => {
      if (item.categoryId === 'discharge_summaries') {
        return {
          ...item,
          status: 'partial_copy_issued',
          expectedPages: 4,
          receivedPages: 2,
          missingPageDetails: 'Pages 3-4 continuation advice missing',
        };
      }
      if (item.categoryId === 'investigation_reports') {
        return {
          ...item,
          status: 'partial_copy_issued',
          expectedPages: 6,
          receivedPages: 5,
          missingPageDetails: 'Radiology CT report sheet missing',
        };
      }
      return item;
    });

    const created = createRecordRequestCase({
      caseId: 'MRG-PARTIAL-01',
      facilityId: 'central_tertiary_aiims',
      scenarioId: 'patient_self',
      requestDate: '2026-08-01',
      acknowledgementNumber: 'AIIMS/MRD/441',
      facilityResponse: 'partial_copy_issued',
      checklistItems: checklist,
      missingPagesSummary: 'Missing discharge continuation pages 3-4 and CT report',
    });

    expect(created.ok).toBe(true);
    expect(created.requestCase.missingPages).toBe(3);

    const followUp = recordFollowUpEvent(created.requestCase, {
      date: '2026-08-09',
      channel: 'Medical Superintendent Grievance Desk',
      referenceId: 'MS-2026-88',
      responseStatus: 'partial_copy_issued',
      missingPagesReported: 3,
      missingPagesNote: 'MRD requested 48h to locate CT sheet and ward continuation page',
      responseSummary: 'Submitted missing-page addendum with original diary receipt.',
    });

    expect(followUp.ok).toBe(true);
    expect(followUp.requestCase.followUpHistory).toHaveLength(1);

    const delay = computeDelayAndEscalationStatus(followUp.requestCase, '2026-08-10');
    expect(delay.hasPartialCopies).toBe(true);
    expect(delay.aggregateMissingPages).toBe(3);
    expect(delay.delayTier).toBe('partial_copy_escalation_due');

    const outline = buildPlainLanguageRequestOutline(followUp.requestCase, {
      redactSensitive: true,
      referenceDate: '2026-08-10',
    });
    expect(outline.outlineText).toContain('Follow-up Request for Missing Pages');
    expect(outline.outlineText).toContain('3 page(s) or report sheet(s) appear missing');
    expect(outline.outlineText).not.toContain('AIIMS/MRD/441');
  });

  it('tracks facility transfers with sending/receiving hospitals and transfer notes category', () => {
    const auth = evaluateAuthorizationScenario('facility_transfer', {
      hasTransferSlip: true,
      hasAuthorizationOrSelfProof: true,
    });
    expect(auth.ready).toBe(true);
    expect(auth.assumesAuthority).toBe(false);

    const created = createRecordRequestCase({
      caseId: 'MRG-TRANSFER-01',
      facilityId: 'state_district_medical_college',
      scenarioId: 'facility_transfer',
      requestDate: '2026-08-01',
      facilityResponse: 'facility_transfer_pending',
      transferDetails: {
        fromFacility: 'District Hospital Ward B',
        toFacility: 'State Medical College Trauma Centre',
        transferDate: '2026-07-30',
        transferSummaryReceived: true,
      },
    });

    expect(created.ok).toBe(true);
    expect(
      created.requestCase.checklistItems.find((i) => i.categoryId === 'transfer_referral_notes')?.selected,
    ).toBe(true);

    const outline = buildPlainLanguageRequestOutline(created.requestCase, {
      redactSensitive: false,
      referenceDate: '2026-08-20',
    });
    expect(outline.outlineText).toContain('Facility transfer continuity');
    expect(outline.outlineText).toContain('District Hospital Ward B');
    expect(outline.outlineText).toContain('State Medical College Trauma Centre');
    expect(outline.delayStatus.delayTier).toBe('health_dept_escalation_ready');
  });

  it('links only to verified facility or health-department procedures and rejects unsafe URLs', () => {
    for (const facility of PUBLIC_FACILITIES) {
      const verified = getVerifiedProceduresForFacility(facility.id);
      expect(verified.channels.length).toBeGreaterThan(0);
      expect(verified.escalationSteps.length).toBeGreaterThan(0);
      verified.channels.forEach((ch) => expect(isVerifiedProcedureUrl(ch.url)).toBe(true));
      verified.escalationSteps.forEach((st) => expect(isVerifiedProcedureUrl(st.verifiedUrl)).toBe(true));
    }

    expect(isVerifiedProcedureUrl('https://mohfw.gov.in/')).toBe(true);
    expect(isVerifiedProcedureUrl('https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/')).toBe(true);
    expect(isVerifiedProcedureUrl('http://mohfw.gov.in/')).toBe(false);
    expect(isVerifiedProcedureUrl('https://random-medical-blog.example.com/guide')).toBe(false);
    expect(isVerifiedProcedureUrl('javascript:alert(1)')).toBe(false);
    expect(isVerifiedProcedureUrl('https://user:pass@mohfw.gov.in/')).toBe(false);
  });

  it('never accepts file uploads or credentials and redacts sensitive identifiers on export', () => {
    const blockedUpload = createRecordRequestCase({
      facilityId: 'central_tertiary_aiims',
      scenarioId: 'patient_self',
      requestDate: '2026-08-01',
      medicalFile: 'data:application/pdf;base64,JVBERi0xLjQ=',
    });
    expect(blockedUpload.ok).toBe(false);
    expect(blockedUpload.errors.some((e) => e.includes('Prohibited field'))).toBe(true);

    const blockedCreds = detectProhibitedUploadOrCredentials({
      notes: 'otp=448192 abha_password=secret',
    });
    expect(blockedCreds.allowed).toBe(false);

    const risk = inspectPrivacyRisks(
      'Patient: Aarav Kulkarni, phone 9876543210, Aadhaar 1234 5678 9012, UHID: AIIMS-99210',
    );
    expect(risk.hasSensitiveIdentifiers).toBe(true);
    expect(risk.hasNamesOrFamilyDetails).toBe(true);

    const redacted = redactTextForExport(
      'Patient: Aarav Kulkarni s/o Rajesh Kulkarni, phone 9876543210, email aarav@example.com, UHID: AIIMS-99210',
      { redactNamesAndIdentifiers: true, knownNames: ['Aarav Kulkarni'] },
    );
    expect(redacted).not.toContain('Aarav Kulkarni');
    expect(redacted).not.toContain('Rajesh Kulkarni');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('aarav@example.com');
    expect(redacted).not.toContain('AIIMS-99210');

    const safeExportCase = redactCaseForExport({
      caseId: 'MRG-10',
      patientLabel: 'Aarav Kulkarni',
      requesterLabel: 'Meera Kulkarni',
      hospitalRecordRef: 'UHID-551122',
      acknowledgementNumber: 'MRD/2026/99',
      notes: 'Phone 9876543210',
    });
    expect(safeExportCase.patientLabel).toBe('[REDACTED-PATIENT]');
    expect(safeExportCase.requesterLabel).toBe('[REDACTED-REQUESTER]');
    expect(safeExportCase.hospitalRecordRef).toBe('[REDACTED-UHID-OR-IPD]');
    expect(safeExportCase.acknowledgementNumber).toBe('[REDACTED-ACK-REF]');

    const exportBundle = buildExportSummary(
      {
        caseId: 'MRG-10',
        facilityId: 'central_tertiary_aiims',
        scenarioId: 'patient_self',
        requestDate: '2026-08-01',
        patientLabel: 'Aarav Kulkarni',
        requesterLabel: 'Meera Kulkarni',
        checklistItems: buildDefaultChecklist(false),
      },
      { redactNamesAndIdentifiers: true, referenceDate: '2026-08-10' },
    );
    expect(exportBundle.textSummary).not.toContain('Aarav Kulkarni');
    expect(exportBundle.textSummary).not.toContain('Meera Kulkarni');
    expect(exportBundle.textSummary).toContain('NOT FOR URGENT CLINICAL DECISIONS');
  });

  it('degrades storage calls safely when window/localStorage is unavailable', () => {
    expect(loadSavedRequestCases()).toEqual([]);
    expect(saveRequestCases([{ caseId: 'MRG-1' }])).toBe(false);
  });
});

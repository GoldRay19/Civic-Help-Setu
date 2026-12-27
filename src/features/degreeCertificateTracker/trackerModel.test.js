import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_DISTINCTIONS,
  NATIONAL_ESCALATION_LINKS,
  UNIVERSITY_POLICIES,
  evaluatePolicyFreshness,
  getUniversityPolicyById,
} from './universityPolicies.js';
import {
  buildEvidenceIndex,
  buildFollowUpLetterOutline,
  checkUnofficialPaymentInstruction,
  createCommunicationEntry,
  createInitialCaseRecord,
  evaluateApplicationRecord,
  getApplicableProofDefinitions,
  parseImportedDraft,
  redactSensitiveOutput,
  scanSensitiveCredentials,
  serializeDraft,
} from './trackerModel.js';

describe('universityPolicies (#5483 / #5503)', () => {
  it('keeps each university policy separate, versioned, and dated with valid official HTTPS links and link scopes', () => {
    const ids = new Set(UNIVERSITY_POLICIES.map((p) => p.id));
    expect(ids.size).toBe(UNIVERSITY_POLICIES.length);
    expect(UNIVERSITY_POLICIES.length).toBeGreaterThanOrEqual(5);

    for (const policy of UNIVERSITY_POLICIES) {
      expect(policy.policyVersion).toMatch(/^\d{4}\.\d+$/);
      expect(policy.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(policy.lastReviewedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Array.isArray(policy.policyHistory)).toBe(true);
      expect(policy.policyHistory.length).toBeGreaterThanOrEqual(2);
      expect(policy.unofficialPaymentWarnings.length).toBeGreaterThanOrEqual(1);
      expect(policy.officialLinkDetails).toBeTruthy();
      for (const url of Object.values(policy.officialLinks)) {
        expect(url.startsWith('https://')).toBe(true);
      }
      // Every named university has distinct path rules customized beyond defaults
      expect(policy.pathRules.name_correction).toBeTruthy();
      expect(policy.pathRules.returned_mail).toBeTruthy();
      // Must never promise guaranteed timelines
      expect(policy.convocationPolicy.toLowerCase()).not.toMatch(/guaranteed within \d+/);
    }

    for (const national of NATIONAL_ESCALATION_LINKS) {
      expect(national.url.startsWith('https://')).toBe(true);
    }
  });

  it('evaluates policy review freshness without claiming live portal checks', () => {
    const sppu = getUniversityPolicyById('sppu');
    expect(evaluatePolicyFreshness(sppu, '2026-12-26').status).toBe('current');

    const stalePolicy = { ...sppu, lastReviewedDate: '2025-01-01' };
    const staleEval = evaluatePolicyFreshness(stalePolicy, '2026-12-26');
    expect(staleEval.status).toBe('review_recommended');
    expect(staleEval.ageDays).toBeGreaterThan(180);

    expect(evaluatePolicyFreshness({ ...sppu, lastReviewedDate: '' }, '2026-12-26').status).toBe(
      'unknown'
    );
  });

  it('distinguishes provisional, degree certificate, transcript, and duplicate issuance', () => {
    const docIds = DOCUMENT_DISTINCTIONS.map((d) => d.id);
    expect(docIds).toEqual([
      'provisional_certificate',
      'degree_certificate',
      'transcript',
      'duplicate_issuance',
    ]);
    const original = DOCUMENT_DISTINCTIONS.find((d) => d.id === 'degree_certificate');
    const provisional = DOCUMENT_DISTINCTIONS.find((d) => d.id === 'provisional_certificate');
    const transcript = DOCUMENT_DISTINCTIONS.find((d) => d.id === 'transcript');
    const duplicate = DOCUMENT_DISTINCTIONS.find((d) => d.id === 'duplicate_issuance');
    expect(original.replacesOriginalDegree).toBe(true);
    expect(provisional.replacesOriginalDegree).toBe(false);
    expect(transcript.replacesOriginalDegree).toBe(false);
    expect(duplicate.replacesOriginalDegree).toBe(false);
  });
});

describe('trackerModel (#5483 / #5503)', () => {
  it('routes affiliated colleges with forwarding endorsement requirements and proof checks', () => {
    const record = createInitialCaseRecord('sppu');
    record.isAffiliatedCollege = true;
    record.affiliatedCollegeName = 'Government College of Engineering, Pune';
    record.collegeEndorsementRef = 'GCE/EXAM/2026/19';
    record.examYear = '2025';
    record.programme = 'B.Tech Civil Engineering';
    record.resultPublicationDate = '2025-07-01';
    record.applicationRef = 'SPPU-2026-4412';
    record.feeReceiptRef = 'RCP-8812';

    const evaluation = evaluateApplicationRecord(record);
    expect(evaluation.affiliatedCollegeRouting.active).toBe(true);
    expect(evaluation.affiliatedCollegeRouting.endorsementPresent).toBe(false);
    expect(evaluation.missingProofs.some((p) => p.id === 'college_forwarding_letter')).toBe(true);

    const letter = buildFollowUpLetterOutline(record, evaluation.policy, evaluation);
    expect(letter).toContain('Through / Copy to: Principal, Government College of Engineering, Pune');
    expect(letter).toContain('College Forwarding Ref: GCE/EXAM/2026/19');

    record.proofsAvailable.college_forwarding_letter = true;
    const updatedEval = evaluateApplicationRecord(record);
    expect(updatedEval.affiliatedCollegeRouting.endorsementPresent).toBe(true);
    expect(updatedEval.missingProofs.some((p) => p.id === 'college_forwarding_letter')).toBe(false);
  });

  it('handles convocation delays without guaranteeing timelines and highlights provisional option', () => {
    const record = createInitialCaseRecord('university_of_mumbai');
    record.scenarioPath = 'convocation_delay';
    record.dispatchStatus = 'awaiting_convocation';
    record.convocationCycle = 'Annual Convocation Notice dated 2026-03-10';
    record.examYear = '2025';
    record.programme = 'M.Sc. Physics';
    record.resultPublicationDate = '2025-06-20';
    record.applicationRef = 'MU-CONV-2026-07';

    const evaluation = evaluateApplicationRecord(record);
    expect(evaluation.isConvocationDelay).toBe(true);
    expect(evaluation.guaranteedTimelineClaimed).toBe(false);
    expect(evaluation.missingProofs.some((p) => p.id === 'convocation_notice_copy')).toBe(true);
    expect(
      evaluation.recommendedNextActions.some((s) => s.toLowerCase().includes('provisional'))
    ).toBe(true);

    const letter = buildFollowUpLetterOutline(record, evaluation.policy, evaluation);
    expect(letter).toContain('Pending convocation / provisional option');
    expect(letter).toContain('Annual Convocation Notice dated 2026-03-10');
    expect(letter).toContain('does not guarantee');
  });

  it('handles returned mail both on dedicated path and when dispatchStatus is returned_to_sender', () => {
    const record = createInitialCaseRecord('anna_university');
    record.scenarioPath = 'returned_mail';
    record.dispatchStatus = 'returned_to_sender';
    record.dispatchMode = 'speed_post';
    record.examYear = '2024';
    record.programme = 'B.E. ECE';
    record.resultPublicationDate = '2024-06-15';
    record.applicationRef = 'AU-2026-501';
    record.feeReceiptRef = 'AU-CH-221';
    record.returnedReason = 'Door locked / unclaimed';

    const missingTrackingEval = evaluateApplicationRecord(record);
    expect(missingTrackingEval.isReturnedMail).toBe(true);
    expect(missingTrackingEval.missingMetadata).toContain('Postal tracking reference');
    expect(
      missingTrackingEval.missingProofs.some((p) => p.id === 'postal_tracking_return_proof')
    ).toBe(true);
    expect(
      missingTrackingEval.missingProofs.some((p) => p.id === 'address_verification_proof')
    ).toBe(true);

    record.trackingRef = 'ET445566778IN';
    const readyLetter = buildFollowUpLetterOutline(record);
    expect(readyLetter).toContain('ET445566778IN');
    expect(readyLetter).toContain('Door locked / unclaimed');
    expect(readyLetter).toContain('re-dispatch');

    // Even on standard_issuance, returned_to_sender surfaces postal tracking proofs
    const standardButReturned = createInitialCaseRecord('sppu');
    standardButReturned.dispatchStatus = 'returned_to_sender';
    const proofIds = getApplicableProofDefinitions(standardButReturned).map((d) => d.id);
    expect(proofIds).toContain('postal_tracking_return_proof');
    expect(proofIds).toContain('address_verification_proof');
  });

  it('handles duplicate degree requests with prior issuance and official fee proofs', () => {
    const record = createInitialCaseRecord('delhi_university');
    record.scenarioPath = 'duplicate_issuance';
    record.examYear = '2022';
    record.programme = 'B.A. Economics (Hons)';
    record.resultPublicationDate = '2022-07-05';
    record.applicationRef = 'DU-DUP-2026-102';
    record.feeReceiptRef = 'DU-FEE-771';

    const evaluation = evaluateApplicationRecord(record);
    expect(evaluation.isDuplicateRequest).toBe(true);
    expect(evaluation.isNameCorrectionPath).toBe(false);
    expect(evaluation.missingProofs.some((p) => p.id === 'prior_degree_copy_or_record')).toBe(true);
    expect(evaluation.escalationChannels.some((c) => c.url.includes('pgportal.gov.in'))).toBe(true);

    // State public universities should not automatically add central-only CPGRAMS
    const stateRecord = createInitialCaseRecord('sppu');
    const stateEval = evaluateApplicationRecord(stateRecord);
    expect(stateEval.escalationChannels.some((c) => c.url.includes('pgportal.gov.in'))).toBe(false);
    expect(stateEval.escalationChannels.some((c) => c.url.includes('samadhaan.ugc.ac.in'))).toBe(
      true
    );

    const letter = buildFollowUpLetterOutline(record, evaluation.policy, evaluation);
    expect(letter).toContain('Duplicate Degree Certificate');
  });

  it('keeps name mismatch/correction and lost document as completely separate paths', () => {
    const nameRecord = createInitialCaseRecord('sppu');
    nameRecord.scenarioPath = 'name_correction';
    nameRecord.examYear = '2024';
    nameRecord.programme = 'B.Com';
    nameRecord.resultPublicationDate = '2024-06-01';
    nameRecord.applicationRef = 'SPPU-CORR-11';
    nameRecord.feeReceiptRef = 'RCP-11';

    const nameEvalMissing = evaluateApplicationRecord(nameRecord);
    expect(nameEvalMissing.isNameCorrectionPath).toBe(true);
    expect(nameEvalMissing.isLostDocumentPath).toBe(false);
    expect(nameEvalMissing.missingMetadata).toContain(
      'Name mismatch summary (printed vs expected spelling)'
    );
    expect(
      nameEvalMissing.missingProofs.some((p) => p.id === 'loss_report_or_affidavit_if_required')
    ).toBe(false);
    expect(nameEvalMissing.missingProofs.some((p) => p.id === 'name_supporting_record')).toBe(true);
    expect(nameEvalMissing.missingProofs.some((p) => p.id === 'mismatch_comparison_note')).toBe(
      true
    );

    nameRecord.printedNameNote = 'R. K. Sharma';
    nameRecord.expectedNameNote = 'Rohan Kumar Sharma';
    const nameLetter = buildFollowUpLetterOutline(nameRecord);
    expect(nameLetter).toContain('separate from lost-document/duplicate filing');
    expect(nameLetter).toContain('R. K. Sharma');
    expect(nameLetter).toContain('Rohan Kumar Sharma');

    const lostRecord = createInitialCaseRecord('sppu');
    lostRecord.scenarioPath = 'lost_document';
    lostRecord.lossDate = '2026-02-14';
    const lostEval = evaluateApplicationRecord(lostRecord);
    expect(lostEval.isLostDocumentPath).toBe(true);
    expect(lostEval.isNameCorrectionPath).toBe(false);
    expect(lostEval.missingProofs.some((p) => p.id === 'name_supporting_record')).toBe(false);
    const lostEvidence = buildEvidenceIndex(lostRecord, lostEval);
    const conditionalItem = lostEvidence.find(
      (i) => i.id === 'loss_report_or_affidavit_if_required'
    );
    expect(conditionalItem.status).toBe('confirm_if_required_by_university');
    const lostLetter = buildFollowUpLetterOutline(lostRecord, lostEval.policy, lostEval);
    expect(lostLetter).toContain('separate from name correction');
    expect(lostLetter).toContain('2026-02-14');
  });

  it('flags unsupported dispatch mode across university policies and chronological anomalies', () => {
    const record = createInitialCaseRecord('university_of_mumbai');
    record.dispatchMode = 'digilocker_digital'; // Not listed for MU
    record.examYear = 'not-a-year';
    record.resultPublicationDate = '2026-05-10';
    record.applicationDate = '2026-04-01'; // Before result publication

    const evaluation = evaluateApplicationRecord(record);
    expect(evaluation.dispatchModeSupported).toBe(false);
    expect(evaluation.policyWarnings.some((w) => w.includes('not listed in the MU policy'))).toBe(
      true
    );
    expect(evaluation.timelineWarnings.some((w) => w.includes('Examination year'))).toBe(true);
    expect(
      evaluation.timelineWarnings.some((w) =>
        w.includes('Application date is earlier than the result publication date')
      )
    ).toBe(true);
  });

  it('detects sensitive credentials and unofficial payment instructions and blocks unsafe letter output', () => {
    expect(scanSensitiveCredentials('APP-2026-1042 B.Tech 2024 Speed Post EM123456789IN')).toEqual([]);
    expect(scanSensitiveCredentials('password: MySecretPassword1')).not.toHaveLength(0);
    expect(scanSensitiveCredentials('passcode=998811')).not.toHaveLength(0);
    expect(scanSensitiveCredentials('OTP 482910')).not.toHaveLength(0);
    expect(scanSensitiveCredentials('1234 5678 9012')).not.toHaveLength(0);
    expect(scanSensitiveCredentials('ABCDE1234F')).not.toHaveLength(0);

    expect(
      checkUnofficialPaymentInstruction('Paid on official university portal challan RCP-2026-441')
    ).toEqual([]);
    expect(checkUnofficialPaymentInstruction('Send fee to clerk99@ybl')).not.toHaveLength(0);
    expect(checkUnofficialPaymentInstruction('Pay via clerk@upi')).not.toHaveLength(0);
    expect(checkUnofficialPaymentInstruction('upi://pay?pa=agent@sbi')).not.toHaveLength(0);
    expect(
      checkUnofficialPaymentInstruction('Message on WhatsApp to pay urgent fee')
    ).not.toHaveLength(0);
    expect(
      checkUnofficialPaymentInstruction('Pay urgent fee via Telegram DM')
    ).not.toHaveLength(0);
    expect(
      checkUnofficialPaymentInstruction('Agent offered fast-track degree via cash to clerk')
    ).not.toHaveLength(0);

    const record = createInitialCaseRecord('bhu');
    record.notes = 'Send fee to agent123@okaxis and OTP 123456';
    const evaluation = evaluateApplicationRecord(record);
    expect(evaluation.readinessStatus).toBe('safety_blocked');
    expect(evaluation.safetyWarnings.length).toBe(2);

    const blockedLetter = buildFollowUpLetterOutline(record, evaluation.policy, evaluation);
    expect(blockedLetter).toContain('FOLLOW-UP OUTLINE BLOCKED FOR PRIVACY & PAYMENT SAFETY');
    expect(blockedLetter).not.toContain('agent123@okaxis');
    expect(blockedLetter).not.toContain('123456');

    expect(redactSensitiveOutput('Ref OK; OTP 123456 and pay@ybl')).not.toContain('123456');
    expect(redactSensitiveOutput('Ref OK; OTP 123456 and pay@ybl')).not.toContain('pay@ybl');
  });

  it('includes communication history in evidence index and follow-up letter, and guards JSON import', () => {
    const record = createInitialCaseRecord('sppu');
    record.examYear = '2025';
    record.programme = 'M.Com';
    record.resultPublicationDate = '2025-07-10';
    record.applicationRef = 'SPPU-2026-800';
    record.feeReceiptRef = 'FEE-800';
    record.proofsAvailable.application_acknowledgement = true;
    record.proofsAvailable.official_fee_receipt = true;
    record.proofsAvailable.result_publication_proof = true;
    record.communicationHistory = [
      createCommunicationEntry({
        date: '2026-03-01',
        channel: 'email',
        office: 'Convocation Section',
        reference: 'EML-44',
        outcome: 'acknowledged',
        summary: 'Asked for dispatch status confirmation.',
      }),
    ];

    const invalidDateComm = createCommunicationEntry({
      date: '2026-02-30',
      office: 'Registrar',
    });
    expect(invalidDateComm.dateInvalid).toBe(true);
    expect(invalidDateComm.date).toBe('');

    const evaluation = evaluateApplicationRecord(record);
    expect(evaluation.readinessStatus).toBe('ready_for_follow_up');
    expect(evaluation.completenessPercent).toBe(100);

    const evidence = buildEvidenceIndex(record, evaluation);
    expect(evidence.some((i) => i.category === 'Communication History')).toBe(true);
    const letter = buildFollowUpLetterOutline(record, evaluation.policy, evaluation);
    expect(letter).toContain('EML-44');
    expect(letter).toContain('Convocation Section');

    // Serialize & re-import same version keeps proof ticks
    const sameVersion = parseImportedDraft(serializeDraft(record));
    expect(sameVersion.ok).toBe(true);
    expect(sameVersion.policyVersionChanged).toBe(false);
    expect(sameVersion.record.proofsAvailable.official_fee_receipt).toBe(true);

    // Import with stale policy version clears proof ticks for re-verification
    const stalePayload = JSON.parse(serializeDraft(record));
    stalePayload.policyVersion = '2024.0';
    const staleImport = parseImportedDraft(JSON.stringify(stalePayload));
    expect(staleImport.ok).toBe(true);
    expect(staleImport.policyVersionChanged).toBe(true);
    expect(staleImport.record.proofsAvailable.official_fee_receipt).toBe(false);
    expect(staleImport.record.policyVersion).toBe(getUniversityPolicyById('sppu').policyVersion);

    // Reject unknown draft schema version
    const futureSchema = JSON.parse(serializeDraft(record));
    futureSchema.schemaVersion = 99;
    expect(parseImportedDraft(JSON.stringify(futureSchema)).ok).toBe(false);

    // Import containing unofficial payment is blocked
    const badPayload = JSON.parse(serializeDraft(record));
    badPayload.notes = 'Pay middleman at scammer@ybl';
    expect(parseImportedDraft(JSON.stringify(badPayload)).ok).toBe(false);
  });
});

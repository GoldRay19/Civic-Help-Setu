/**
 * @file guideEngine.js
 * @description Pure domain engine for the Public Hospital Medical Record Copy Request
 * and Delay Escalation Guide (#5493). Handles policy distinctions, authorization
 * verification without assuming authority, request checklist completeness, partial-copy
 * and missing-page tracking, follow-up history, delay escalation evaluation, plain-language
 * request outlines, and privacy-safe exports.
 */

import {
  POLICY_SOURCES,
  PUBLIC_FACILITIES,
  RECORD_CATEGORIES,
  REQUESTER_SCENARIOS,
  RESPONSE_STATUSES,
} from './catalog.js';
import {
  detectProhibitedUploadOrCredentials,
  isVerifiedProcedureUrl,
  redactCaseForExport,
  redactTextForExport,
} from './privacy.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const trimmed = value.trim();
  const parsed = Date.parse(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === trimmed;
}

export function daysBetweenIso(startIso, endIso) {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso)) return null;
  const startMs = Date.parse(`${startIso.trim()}T00:00:00Z`);
  const endMs = Date.parse(`${endIso.trim()}T00:00:00Z`);
  return Math.floor((endMs - startMs) / DAY_MS);
}

export function getSourceFreshness(source, asOfDate = todayIsoDate(), staleAfterDays = 365) {
  if (!source || !isValidIsoDate(source.lastVerifiedDate) || !isValidIsoDate(asOfDate)) {
    return { state: 'unknown', ageDays: null, label: 'Verification date unavailable' };
  }
  const ageDays = daysBetweenIso(source.lastVerifiedDate, asOfDate);
  if (ageDays < 0) return { state: 'unknown', ageDays, label: 'Verification date is in the future' };
  if (ageDays > staleAfterDays) {
    return { state: 'stale', ageDays, label: 'Source review is overdue' };
  }
  return { state: 'current', ageDays, label: 'Within review interval' };
}

export function getFacilityById(facilityId) {
  return PUBLIC_FACILITIES.find((f) => f.id === facilityId) || PUBLIC_FACILITIES[0];
}

export function getScenarioById(scenarioId) {
  return REQUESTER_SCENARIOS.find((s) => s.id === scenarioId) || REQUESTER_SCENARIOS[0];
}

export function getResponseStatusLabel(statusId) {
  return RESPONSE_STATUSES.find((s) => s.id === statusId)?.label || 'Draft (not yet submitted)';
}

/**
 * Returns only verified official channels and escalation procedures for a facility.
 * Any unverified or unsafe URL is excluded from clickable verified procedure links.
 */
export function getVerifiedProceduresForFacility(facilityId) {
  const facility = getFacilityById(facilityId);
  const channels = (facility.requestChannels || []).filter(
    (ch) => ch.verified === true && isVerifiedProcedureUrl(ch.url),
  );
  const escalationSteps = (facility.escalationLadder || []).filter(
    (step) => isVerifiedProcedureUrl(step.verifiedUrl),
  );
  return {
    facilityId: facility.id,
    facilityName: facility.name,
    channels,
    escalationSteps,
  };
}

/**
 * Distinguishes general guidance from facility-specific policy and applicable legal rights
 * so users never conflate non-binding tips, local counter procedures, and statutory rights.
 */
export function getPolicyDistinction(facilityId, scenarioId) {
  const facility = getFacilityById(facilityId);
  const scenario = getScenarioById(scenarioId);

  return {
    facilityId: facility.id,
    facilityName: facility.name,
    scenarioId: scenario.id,
    scenarioLabel: scenario.label,
    generalGuidance: {
      categoryLabel: 'General Guidance (Practical Non-Binding Steps)',
      items: [
        ...facility.generalGuidance,
        ...(scenario.cautions || []),
      ],
    },
    facilitySpecificPolicy: {
      categoryLabel: 'Facility-Specific Policy (Local MRD & Verification Rules)',
      ...facility.facilitySpecificPolicy,
      authorizationNote: scenario.authorityRule,
    },
    applicableLegalRights: {
      categoryLabel: 'Applicable Legal Rights & Regulatory Norms',
      rights: facility.applicableLegalRights,
    },
    sources: POLICY_SOURCES.filter((source) =>
      facility.applicableLegalRights.some((right) => right.sourceId === source.id)
      || source.id === 'nmc-2023-abeyance-notice',
    ),
  };
}

/**
 * Evaluates authorization evidence for a requester scenario without assuming authority.
 * Covers self, minors, authorized representatives, deceased patients' records, and transfers.
 */
export function evaluateAuthorizationScenario(scenarioId, evidenceState = {}) {
  const scenario = getScenarioById(scenarioId);
  const checks = [];
  const missingEvidence = [];
  const cautions = [...(scenario.cautions || [])];

  if (scenario.id === 'patient_self') {
    checks.push(
      { key: 'hasPatientId', label: 'Asked the facility what identity check it accepts', met: Boolean(evidenceState.hasPatientId) },
      { key: 'hasRecordReference', label: 'Asked which facility reference to use on its official form', met: Boolean(evidenceState.hasRecordReference) },
    );
  } else if (scenario.id === 'minor_parent_guardian') {
    checks.push(
      { key: 'hasGuardianId', label: 'Asked the facility what parent or guardian authority it recognizes', met: Boolean(evidenceState.hasGuardianId) },
      {
        key: 'hasParentageOrGuardianshipProof',
        label: 'Asked what relationship or guardianship documentation it accepts',
        met: Boolean(evidenceState.hasParentageOrGuardianshipProof),
      },
      { key: 'hasRecordReference', label: 'Asked which local reference to use on its official form', met: Boolean(evidenceState.hasRecordReference) },
    );
    if (evidenceState.isAccompanyingNonGuardian) {
      missingEvidence.push(
        'An accompanying adult’s authority is not established by this checklist. Ask the facility what process applies.',
      );
    }
  } else if (scenario.id === 'authorized_representative') {
    checks.push(
      {
        key: 'hasSignedAuthorization',
        label: 'Asked whether patient consent or a representative authority document is needed',
        met: Boolean(evidenceState.hasSignedAuthorization),
      },
      { key: 'hasPatientIdCopy', label: 'Asked what process applies if the patient cannot provide consent', met: Boolean(evidenceState.hasPatientIdCopy) },
      { key: 'hasRepresentativeId', label: 'Asked what identity verification is used', met: Boolean(evidenceState.hasRepresentativeId) },
    );
    if (evidenceState.patientIncapacitated && !evidenceState.hasIncapacityAttestation) {
      missingEvidence.push(
        'Authority where the patient cannot provide consent is not determined here. Ask the facility what process applies.',
      );
    }
  } else if (scenario.id === 'deceased_legal_heir') {
    checks.push(
      { key: 'hasDeathCertificate', label: 'Asked whether the facility needs proof of death and what it accepts', met: Boolean(evidenceState.hasDeathCertificate) },
      { key: 'hasApplicantId', label: 'Asked how the facility verifies requester authority', met: Boolean(evidenceState.hasApplicantId) },
      {
        key: 'hasLegalHeirOrRelationProof',
        label: 'Asked whether a separate medico-legal or post-mortem process applies',
        met: Boolean(evidenceState.hasLegalHeirOrRelationProof),
      },
    );
    if (evidenceState.isMedicoLegalCase) {
      cautions.push(
        'Medico-legal or post-mortem records may follow a different process; confirm it with the facility.',
      );
    }
  } else if (scenario.id === 'facility_transfer') {
    checks.push(
      { key: 'hasTransferSlip', label: 'Asked the sending facility which records were transferred', met: Boolean(evidenceState.hasTransferSlip) },
      {
        key: 'hasAuthorizationOrSelfProof',
        label: 'Asked the receiving facility how to request any missing copy',
        met: Boolean(evidenceState.hasAuthorizationOrSelfProof),
      },
    );
  }

  for (const item of checks) {
    if (!item.met) {
      missingEvidence.push(`Preparation prompt not checked: ${item.label}`);
    }
  }

  const questionsRecorded = missingEvidence.length === 0;

  return {
    scenarioId: scenario.id,
    scenarioLabel: scenario.label,
    assumesAuthority: false,
    authorityRule: scenario.authorityRule,
    questionsRecorded,
    status: questionsRecorded ? 'preparation_questions_recorded' : 'preparation_questions_incomplete',
    checks,
    missingEvidence,
    cautions,
  };
}

/**
 * Normalizes the record request checklist across discharge summaries, investigation reports,
 * prescriptions, billing records, and optional facility transfer notes.
 */
export function buildDefaultChecklist(includeTransferNotes = false) {
  return RECORD_CATEGORIES.map((cat) => ({
    categoryId: cat.id,
    label: cat.label,
    coreChecklist: cat.coreChecklist,
    selected: cat.coreChecklist || (includeTransferNotes && cat.id === 'transfer_referral_notes'),
    status: 'requested',
    expectedPages: 0,
    receivedPages: 0,
    missingPageDetails: '',
  }));
}

export function normalizeChecklistItems(items, includeTransferNotes = false) {
  const byId = new Map();
  if (Array.isArray(items)) {
    for (const item of items) {
      if (item && item.categoryId) byId.set(item.categoryId, item);
    }
  }

  return RECORD_CATEGORIES.map((cat) => {
    const raw = byId.get(cat.id) || {};
    const selected =
      typeof raw.selected === 'boolean'
        ? raw.selected
        : cat.coreChecklist || (includeTransferNotes && cat.id === 'transfer_referral_notes');
    const expectedPages = Math.max(0, Number(raw.expectedPages) || 0);
    const receivedPages = Math.max(0, Number(raw.receivedPages) || 0);
    const explicitMissing = Math.max(0, Number(raw.missingPages) || 0);
    const computedMissing =
      expectedPages > receivedPages ? expectedPages - receivedPages : explicitMissing;

    return {
      categoryId: cat.id,
      label: cat.label,
      coreChecklist: cat.coreChecklist,
      selected,
      status: raw.status || 'requested',
      expectedPages,
      receivedPages,
      missingPages: computedMissing,
      missingPageDetails: String(raw.missingPageDetails || '').trim(),
    };
  });
}

/**
 * Summarizes checklist completeness, partial copies, and missing pages across categories.
 */
export function evaluateChecklistCompleteness(checklistItems = []) {
  const normalized = normalizeChecklistItems(checklistItems);
  const selectedItems = normalized.filter((item) => item.selected);
  const coreCoverageIds = ['discharge_summaries', 'investigation_reports', 'prescriptions', 'billing_records'];
  const selectedCoreCount = normalized.filter(
    (item) => coreCoverageIds.includes(item.categoryId) && item.selected,
  ).length;

  const partialItems = selectedItems.filter(
    (item) => item.status === 'partial_copy_issued' || item.missingPages > 0 || Boolean(item.missingPageDetails),
  );
  const totalExpectedPages = selectedItems.reduce((sum, item) => sum + item.expectedPages, 0);
  const totalReceivedPages = selectedItems.reduce((sum, item) => sum + item.receivedPages, 0);
  const totalMissingPages = selectedItems.reduce((sum, item) => sum + item.missingPages, 0);

  return {
    selectedCount: selectedItems.length,
    selectedCoreCount,
    hasAllFourCoreCategories: selectedCoreCount === 4,
    partialItems,
    hasPartialCopies: partialItems.length > 0,
    totalExpectedPages,
    totalReceivedPages,
    totalMissingPages,
    items: normalized,
  };
}

/**
 * Tracks user-entered dates and partial-copy status without inventing a response deadline.
 */
export function computeDelayAndEscalationStatus(requestCase = {}, referenceDate = todayIsoDate()) {
  const checklistEval = evaluateChecklistCompleteness(requestCase.checklistItems);
  const aggregateMissing = Math.max(
    Number(requestCase.missingPages) || 0,
    checklistEval.totalMissingPages,
  );
  const status = requestCase.facilityResponse || 'draft';

  const elapsedDays = isValidIsoDate(requestCase.requestDate) && isValidIsoDate(referenceDate)
    ? daysBetweenIso(requestCase.requestDate, referenceDate)
    : null;

  let delayTier = 'not_submitted';
  let headline = 'Request is still a draft. Use the facility’s current official request channel if you choose to submit it.';

  if (status === 'resolved_complete' && aggregateMissing === 0) {
    delayTier = 'resolved';
    headline = 'Complete requested records received and verified.';
  } else if (status === 'closed_with_written_reason') {
    delayTier = 'closed_reviewed';
    headline = 'A written facility response is recorded. The guide does not assess whether it satisfies an applicable rule.';
  } else if (status !== 'draft') {
    if (status === 'partial_copy_issued' || aggregateMissing > 0) {
      delayTier = 'partial_copy_follow_up';
      headline = `Partial copy recorded (${aggregateMissing || 'unspecified'} missing page(s)). Ask the facility how to record the missing items and any response; no generic follow-up deadline is applied.`;
    } else if (elapsedDays === null || elapsedDays < 0) {
      delayTier = 'invalid_or_future_date';
      headline = 'Check the dates entered. The request date must not be after the tracker’s reference date.';
    } else {
      delayTier = 'tracking_only';
      headline = `${elapsedDays} calendar day(s) are recorded since the date entered. This date-only tracker does not establish an official deadline or violation; check current sources and the facility’s local procedure.`;
    }
  }

  return {
    elapsedDays,
    delayTier,
    headline,
    aggregateMissingPages: aggregateMissing,
    hasPartialCopies: status === 'partial_copy_issued' || checklistEval.hasPartialCopies || aggregateMissing > 0,
  };
}

/**
 * Validates and creates a normalized request tracking case.
 * Blocks prohibited file-upload payloads or credential fields.
 */
export function createRecordRequestCase(input = {}) {
  const safety = detectProhibitedUploadOrCredentials(input);
  if (!safety.allowed) {
    return { ok: false, errors: safety.violations, requestCase: null };
  }

  const errors = [];
  const scenario = getScenarioById(input.scenarioId);
  const facility = getFacilityById(input.facilityId);
  const requestDate = String(input.requestDate || todayIsoDate()).trim();
  if (!isValidIsoDate(requestDate)) {
    errors.push('Request date must be a valid YYYY-MM-DD date.');
  }

  const ackDate = String(input.acknowledgementDate || '').trim();
  if (ackDate && !isValidIsoDate(ackDate)) {
    errors.push('Acknowledgement date must be a valid YYYY-MM-DD date.');
  }

  const missingPages = Math.max(0, Number(input.missingPages) || 0);
  const checklistItems = normalizeChecklistItems(
    input.checklistItems,
    scenario.id === 'facility_transfer',
  );
  if (checklistItems.every((item) => !item.selected)) {
    errors.push('Select at least one record category in the request checklist.');
  }

  if (scenario.id === 'facility_transfer' && input.transferDetails) {
    const tDate = String(input.transferDetails.transferDate || '').trim();
    if (tDate && !isValidIsoDate(tDate)) {
      errors.push('Transfer date must be a valid YYYY-MM-DD date.');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, requestCase: null };
  }

  const checklistSummary = evaluateChecklistCompleteness(checklistItems);
  const effectiveMissing = Math.max(missingPages, checklistSummary.totalMissingPages);

  const requestCase = {
    caseId: String(input.caseId || `MRG-${Date.now().toString(36).toUpperCase()}`).trim(),
    facilityId: facility.id,
    facilityNameNote: String(input.facilityNameNote || '').trim(),
    scenarioId: scenario.id,
    requestDate,
    acknowledgementDate: ackDate,
    acknowledgementNumber: String(input.acknowledgementNumber || '').trim(),
    submissionChannel: String(input.submissionChannel || facility.requestChannels[0]?.name || 'Not specified by user').trim(),
    facilityResponse: String(input.facilityResponse || 'draft').trim(),
    missingPages: effectiveMissing,
    missingPagesSummary: String(input.missingPagesSummary || '').trim(),
    patientLabel: String(input.patientLabel || '').trim(),
    requesterLabel: String(input.requesterLabel || '').trim(),
    guardianOrHeirLabel: String(input.guardianOrHeirLabel || '').trim(),
    hospitalRecordRef: String(input.hospitalRecordRef || '').trim(),
    notes: String(input.notes || '').trim(),
    evidenceState: { ...(input.evidenceState || {}) },
    transferDetails:
      scenario.id === 'facility_transfer'
        ? {
            fromFacility: String(input.transferDetails?.fromFacility || '').trim(),
            toFacility: String(input.transferDetails?.toFacility || '').trim(),
            transferDate: String(input.transferDetails?.transferDate || '').trim(),
            transferSummaryReceived: Boolean(input.transferDetails?.transferSummaryReceived),
          }
        : null,
    checklistItems,
    followUpHistory: Array.isArray(input.followUpHistory) ? [...input.followUpHistory] : [],
  };

  return { ok: true, errors: [], requestCase };
}

/**
 * Appends a follow-up event to an existing request case and updates facilityResponse,
 * missingPages, and acknowledgementNumber cleanly.
 */
export function recordFollowUpEvent(existingCase, eventInput = {}) {
  const safety = detectProhibitedUploadOrCredentials(eventInput);
  if (!safety.allowed) {
    return { ok: false, errors: safety.violations, requestCase: existingCase };
  }

  const errors = [];
  const followUpDate = String(eventInput.date || todayIsoDate()).trim();
  if (!isValidIsoDate(followUpDate)) {
    errors.push('Follow-up date must be a valid YYYY-MM-DD date.');
  }
  const responseSummary = String(eventInput.responseSummary || '').trim();
  if (!responseSummary) {
    errors.push('Enter a short summary of the facility response or follow-up action.');
  }
  if (existingCase?.requestDate && isValidIsoDate(existingCase.requestDate) && isValidIsoDate(followUpDate)) {
    const diff = daysBetweenIso(existingCase.requestDate, followUpDate);
    if (diff !== null && diff < 0) {
      errors.push('Follow-up date cannot be earlier than the original request date.');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, requestCase: existingCase };
  }

  const missingPagesReported = Math.max(0, Number(eventInput.missingPagesReported) || 0);
  const nextStatus = String(eventInput.responseStatus || existingCase.facilityResponse || 'acknowledged').trim();
  const nextAck = String(eventInput.acknowledgementNumber || existingCase.acknowledgementNumber || '').trim();

  const entry = {
    id: `fu-${Date.now().toString(36)}-${(existingCase.followUpHistory?.length || 0) + 1}`,
    date: followUpDate,
    channel: String(eventInput.channel || 'Not specified by user').trim(),
    referenceId: String(eventInput.referenceId || nextAck || 'Unnumbered').trim(),
    officialOrDesk: String(eventInput.officialOrDesk || 'Not specified by user').trim(),
    responseStatus: nextStatus,
    responseSummary,
    missingPagesReported,
    missingPagesNote: String(eventInput.missingPagesNote || '').trim(),
  };

  const updatedMissing =
    nextStatus === 'resolved_complete'
      ? 0
      : missingPagesReported > 0
        ? missingPagesReported
        : Number(existingCase.missingPages) || 0;

  return {
    ok: true,
    errors: [],
    requestCase: {
      ...existingCase,
      facilityResponse: nextStatus,
      acknowledgementNumber: nextAck,
      missingPages: updatedMissing,
      missingPagesSummary: entry.missingPagesNote || existingCase.missingPagesSummary || '',
      followUpHistory: [...(existingCase.followUpHistory || []), entry],
    },
  };
}

/**
 * Generates a plain-language request / follow-up outline tailored to scenario,
 * checked record categories, partial copies, and facility transfer details,
 * with built-in redaction guidance.
 */
export function buildPlainLanguageRequestOutline(
  requestCase = {},
  { redactSensitive = true, referenceDate = todayIsoDate() } = {},
) {
  const facility = getFacilityById(requestCase.facilityId);
  const scenario = getScenarioById(requestCase.scenarioId);
  const checklistEval = evaluateChecklistCompleteness(requestCase.checklistItems);
  const delayInfo = computeDelayAndEscalationStatus(requestCase, referenceDate);

  const selectedLabels = checklistEval.items
    .filter((item) => item.selected)
    .map((item) => `- ${item.label}${item.missingPages > 0 ? ` (${item.missingPages} missing page(s) noted)` : ''}`);

  const safeFacilityNote = requestCase.facilityNameNote
    ? redactTextForExport(requestCase.facilityNameNote, { redactNamesAndIdentifiers: redactSensitive })
    : facility.name;

  const subjectLine = delayInfo.hasPartialCopies
    ? `Follow-up Request for Missing Pages / Incomplete Medical Record Copies (Ref: ${redactSensitive ? '[REDACTED-ACK-REF]' : requestCase.acknowledgementNumber || 'Original Request'})`
    : `Request for Copies of Public Hospital Medical Records (${scenario.label})`;

  const authorizationLines = [];
  if (scenario.id === 'patient_self') {
    authorizationLines.push('Requester context: Patient is preparing a request for their own records. Confirm the facility’s identity check and official form requirements.');
  } else if (scenario.id === 'minor_parent_guardian') {
    authorizationLines.push('Requester context: Request concerns a minor. The facility must confirm who may request these records and what documentation it accepts; no authority is asserted here.');
  } else if (scenario.id === 'authorized_representative') {
    authorizationLines.push('Requester context: A representative may be involved. Confirm whether the facility accepts this person’s authority and which consent or verification process applies.');
  } else if (scenario.id === 'deceased_legal_heir') {
    authorizationLines.push('Requester context: Request concerns a deceased patient. Confirm who may request the records, what documentation is accepted, and whether a separate review applies.');
  } else if (scenario.id === 'facility_transfer') {
    const fromFac = requestCase.transferDetails?.fromFacility
      ? redactTextForExport(requestCase.transferDetails.fromFacility, { redactNamesAndIdentifiers: redactSensitive })
      : '[Sending Public Hospital Name]';
    const toFac = requestCase.transferDetails?.toFacility
      ? redactTextForExport(requestCase.transferDetails.toFacility, { redactNamesAndIdentifiers: redactSensitive })
      : '[Receiving Public Hospital Name]';
    authorizationLines.push(`Requester context: Facility transfer record check (from ${fromFac} to ${toFac}${requestCase.transferDetails?.transferDate ? ` on ${requestCase.transferDetails.transferDate}` : ''}). Confirm which facility holds the requested copy and what authority check applies.`);
  }

  const lines = [
    'To,',
    'The official responsible for records / facility administration (confirm locally),',
    safeFacilityNote,
    '',
    `Subject: ${subjectLine}`,
    `Original Request Date: ${requestCase.requestDate || '[YYYY-MM-DD]'}`,
    '',
    'Respected Sir / Madam,',
    'I am requesting the record categories listed below. Please advise which current facility procedure, authorization check, fees (if any), and response timeframe apply to this request. The source references shown in the guide are for context and do not determine their application to this case.',
    '',
    ...selectedLabels,
    '',
    ...authorizationLines,
  ];

  if (delayInfo.hasPartialCopies) {
    lines.push(
      '',
      `Missing Pages / Partial Copy Note: ${delayInfo.aggregateMissingPages} page(s) or report sheet(s) appear missing from the issued set.${requestCase.missingPagesSummary ? ` Details: ${redactTextForExport(requestCase.missingPagesSummary, { redactNamesAndIdentifiers: redactSensitive })}` : ''} Kindly issue the missing pages or provide a written explanation of non-availability.`,
    );
  }

  if (delayInfo.elapsedDays !== null && delayInfo.elapsedDays > 0 && requestCase.facilityResponse !== 'resolved_complete') {
    lines.push(
      '',
      `Tracking note: ${delayInfo.elapsedDays} calendar day(s) are recorded since the date entered (${requestCase.requestDate}). This is not a determination that a deadline has passed. Kindly provide a dated status update or written reason, if appropriate.`,
    );
  }

  lines.push(
    '',
    'Redaction & Privacy Reminder:',
    '- Enter full patient name, UHID/IPD number, and contact phone ONLY on the hospital’s official counter form or verified portal.',
    '- Do not attach passwords, OTPs, ABHA PINs, or unrelated complete clinical history files.',
    '',
    'Yours sincerely,',
    redactSensitive ? '[REDACTED-REQUESTER-NAME & SIGNATURE AT COUNTER]' : (requestCase.requesterLabel || '[Requester Name]'),
  );

  return {
    subject: subjectLine,
    outlineText: lines.join('\n'),
    redacted: redactSensitive,
    delayStatus: delayInfo,
  };
}

/**
 * Produces a privacy-safe export summary (text + structured JSON) for offline printing.
 */
export function buildExportSummary(
  requestCase = {},
  { redactNamesAndIdentifiers = true, referenceDate = todayIsoDate() } = {},
) {
  const safeCase = redactCaseForExport(requestCase, { redactNamesAndIdentifiers });
  const facility = getFacilityById(requestCase.facilityId);
  const scenario = getScenarioById(requestCase.scenarioId);
  const checklistEval = evaluateChecklistCompleteness(requestCase.checklistItems);
  const delayInfo = computeDelayAndEscalationStatus(requestCase, referenceDate);
  const outline = buildPlainLanguageRequestOutline(requestCase, {
    redactSensitive: redactNamesAndIdentifiers,
    referenceDate,
  });

  const textLines = [
    'PUBLIC HOSPITAL MEDICAL RECORD COPY REQUEST & DELAY TRACKER SUMMARY',
    'NOT FOR URGENT CLINICAL DECISIONS — ADMINISTRATIVE TRACKER ONLY',
    '====================================================================',
    `Case ID: ${safeCase.caseId}`,
    `Facility Pattern: ${facility.name}`,
    `Requester Scenario: ${scenario.label} (Authority never assumed)`,
    `Request Date: ${safeCase.requestDate || 'N/A'}`,
    `Acknowledgement Ref: ${safeCase.acknowledgementNumber || 'Not issued yet'}`,
    `Facility Response Status: ${getResponseStatusLabel(safeCase.facilityResponse)}`,
    `Missing Pages Tracked: ${delayInfo.aggregateMissingPages}`,
    `Delay Assessment: ${delayInfo.headline}`,
    `Redaction Applied: ${safeCase.redactionApplied ? 'YES (names & identifiers masked)' : 'NO (user opted out)'}`,
    '',
    'REQUEST CHECKLIST:',
    ...checklistEval.items
      .filter((i) => i.selected)
      .map(
        (i) =>
          `- ${i.label}: status=${i.status}, expected=${i.expectedPages}, received=${i.receivedPages}, missing=${i.missingPages}${i.missingPageDetails ? ` (${redactTextForExport(i.missingPageDetails, { redactNamesAndIdentifiers })})` : ''}`,
      ),
    '',
    `FOLLOW-UP HISTORY (${safeCase.followUpHistory.length} entry/entries):`,
    ...(safeCase.followUpHistory.length > 0
      ? safeCase.followUpHistory.map(
          (f) =>
            `- ${f.date} | ${f.channel} | Ref: ${f.referenceId} | ${getResponseStatusLabel(f.responseStatus)} | ${f.responseSummary}`,
        )
      : ['- None logged yet.']),
    '',
    'OFFICIAL SOURCE REFERENCES (not facility-specific procedures):',
    ...POLICY_SOURCES.map((source) =>
      `- ${source.title} | Issuer: ${source.issuingAuthority} | Jurisdiction: ${source.jurisdiction} | Publication: ${source.publicationDate || 'not stated'} | Effective: ${source.effectiveDate || 'not stated'} | Last verified: ${source.lastVerifiedDate} | ${source.canonicalUrl}`,
    ),
    '',
    'PLAIN-LANGUAGE REQUEST OUTLINE:',
    outline.outlineText,
  ];

  return {
    safeCase,
    delayInfo,
    checklistEval,
    outline,
    textSummary: textLines.join('\n'),
  };
}

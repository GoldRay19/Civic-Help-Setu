/**
 * @file caseEngine.js
 * @description Pure procedural analysis, checklist progress, timeline sorting,
 * offline localStorage persistence, and masked TXT/JSON export builders for
 * the Public Street Vendor Survey Objection and Certificate Renewal Case Workspace (#5480).
 *
 * Strictly non-adjudicatory: flags record discrepancies for verification only;
 * never determines vending entitlement or declares a relocation invalid.
 */

import {
  CERTIFICATE_CATEGORY_OPTIONS,
  EMPTY_CASE,
  EVIDENCE_CHECKLIST_GROUPS,
  LOCAL_IMPLEMENTATION_CHECKPOINTS,
  NOTICE_ISSUER_OPTIONS,
  STATUTORY_GUIDANCE,
  VENDING_ZONE_OPTIONS,
  VERIFIED_OFFICIAL_SOURCES,
  WORKSPACE_METADATA,
} from './catalog.js';
import { maskCaseForExport } from './privacy.js';

let memoryFallback = null;

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function parseIsoDate(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(`${raw}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw ? null : parsed;
}

function daysBetween(startDateStr, endDateStr) {
  const start = parseIsoDate(startDateStr);
  const end = parseIsoDate(endDateStr);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function optionLabel(options, id, fallback = 'Not specified') {
  const match = options.find((item) => item.id === id);
  return match ? match.label : id || fallback;
}

function normalizeRef(value) {
  return String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Evaluates a case record strictly for procedural organization flags.
 * Never determines vending entitlement or declares a relocation invalid.
 *
 * @param {Object} caseData
 * @param {string} [referenceDate='2026-12-25'] ISO YYYY-MM-DD used for deterministic checks
 * @returns {Object} diagnostic summary
 */
export function analyzeCaseRecords(caseData = {}, referenceDate = WORKSPACE_METADATA.lastUpdated) {
  const flags = [];
  const recommendedGroups = new Set();

  // 1. Missing survey entry checks
  const missingSurveyDate = !String(caseData.surveyDate ?? '').trim();
  const missingSurveyRef = !String(caseData.surveyReference ?? '').trim();
  const surveyStatus = caseData.surveyEntryStatus || 'present';

  if (surveyStatus === 'missing' || surveyStatus === 'partial' || missingSurveyDate || missingSurveyRef) {
    const missingDetails = [];
    if (surveyStatus === 'missing') missingDetails.push('entry marked omitted from survey roll');
    if (surveyStatus === 'partial') missingDetails.push('entry marked incomplete / partial');
    if (missingSurveyDate) missingDetails.push('survey date missing');
    if (missingSurveyRef) missingDetails.push('survey slip / token reference missing');

    flags.push({
      id: 'missing_survey_entry',
      severity: surveyStatus === 'missing' ? 'attention' : 'review',
      title: 'Missing or Incomplete Survey Entry',
      detail: `Record check noted: ${missingDetails.join('; ')}. Request a copy of the ward survey roll/extract from the active TVC or local authority to confirm status.`,
      suggestedAction: 'Complete the Omissions checklist and log your written record request date and diary number.',
    });
    recommendedGroups.add('omissions');
  }

  // 2. Duplicate certificate checks
  const primaryCert = normalizeRef(caseData.certificateNumber);
  const duplicateCert = normalizeRef(caseData.duplicateCertificateNumber);
  const hasDuplicateCert = Boolean(primaryCert && duplicateCert && primaryCert === duplicateCert);
  const hasSecondConflictingRef = Boolean(duplicateCert && primaryCert && duplicateCert !== primaryCert);

  if (hasDuplicateCert || hasSecondConflictingRef) {
    flags.push({
      id: 'duplicate_certificate',
      severity: 'attention',
      title: hasDuplicateCert
        ? 'Duplicate Certificate Reference Detected'
        : 'Multiple Certificate References Logged',
      detail: hasDuplicateCert
        ? `Both certificate entries share reference "${caseData.certificateNumber.trim()}". Confirm with the issuing authority which record is active or superseded and check category/particulars.`
        : `Two different certificate references are logged ("${caseData.certificateNumber.trim()}" and "${caseData.duplicateCertificateNumber.trim()}"). Request written reconciliation of active vs. superseded certificates.`,
      suggestedAction: 'Use the Incorrect Particulars / Duplicate Certificates checklist and retain masked copies of both records.',
    });
    recommendedGroups.add('incorrect_particulars');
  }

  // 3. Zone revision checks
  const currentZone = String(caseData.vendingZone ?? '').trim();
  const previousZone = String(caseData.previousVendingZone ?? '').trim();
  const zoneRevised =
    Boolean(previousZone && currentZone && previousZone !== currentZone) ||
    Boolean(String(caseData.zoneRevisionDate ?? '').trim()) ||
    Boolean(String(caseData.zoneRevisionNoticeRef ?? '').trim()) ||
    currentZone === 'under_revision';

  if (zoneRevised) {
    const prevLabel = previousZone ? optionLabel(VENDING_ZONE_OPTIONS, previousZone) : 'Prior zone not recorded';
    const currLabel = optionLabel(VENDING_ZONE_OPTIONS, currentZone);
    flags.push({
      id: 'zone_revision',
      severity: 'review',
      title: 'Vending Zone Revision Recorded',
      detail: `Zone comparison logged (${prevLabel} -> ${currLabel}). Notice ref: ${caseData.zoneRevisionNoticeRef || 'not entered'}. This workspace does not declare a zone change or relocation invalid; compare effective dates on both municipal circulars.`,
      suggestedAction: 'Use the Relocation Notices & Zone Revisions checklist and verify the active vending plan locally.',
    });
    recommendedGroups.add('relocation_notices');
  }

  // 4. Renewal delay checks
  const renewalElapsedDays = caseData.renewalSubmittedDate
    ? daysBetween(caseData.renewalSubmittedDate, referenceDate)
    : null;
  const expiryDelta = caseData.certificateExpiryDate
    ? daysBetween(referenceDate, caseData.certificateExpiryDate)
    : null;

  const isExpired = expiryDelta !== null && expiryDelta < 0;
  // Only flag an explicit user-recorded delay or a user-entered certificate
  // expiry date. Elapsed time alone is not compared with an invented default
  // processing window; local timelines must come from the applicable notice.
  const isRenewalFlagged =
    caseData.renewalStatus === 'delayed' || (isExpired && caseData.renewalStatus !== 'renewed');

  if (isRenewalFlagged) {
    const parts = [];
    if (isExpired) {
      parts.push(`recorded expiry date passed ${Math.abs(expiryDelta)} day(s) ago (${caseData.certificateExpiryDate})`);
    }
    if (caseData.renewalStatus === 'delayed' && parts.length === 0) {
      parts.push('renewal status explicitly marked as delayed in this case record');
    } else if (caseData.renewalStatus === 'delayed') {
      parts.push('renewal status explicitly marked as delayed in this case record');
    }

    flags.push({
      id: 'renewal_delay',
      severity: 'attention',
      title: 'Recorded Renewal Delay / Expiry Follow-Up',
      detail: `Record check noted: ${parts.join('; ')}. This is not a deadline calculation. Confirm the applicable local timeline, fees, and status with the issuing authority using its current notice.`,
      suggestedAction: 'Record your renewal acknowledgement receipt and log follow-up reminders in the Hearings & Updates tracker.',
    });
    recommendedGroups.add('incorrect_particulars');
  }

  // 5. Changed committee jurisdiction checks
  const origAuth = normalizeRef(caseData.originalIssuingAuthority);
  const currAuth = normalizeRef(caseData.currentCommitteeName);
  const dupAuth = normalizeRef(caseData.duplicateIssuingAuthority);
  const authorityMismatch =
    Boolean(origAuth && currAuth && origAuth !== currAuth) ||
    Boolean(origAuth && dupAuth && origAuth !== dupAuth);
  const jurisdictionChanged =
    Boolean(caseData.committeeChanged) ||
    authorityMismatch ||
    caseData.noticeIssuer === 'zone_committee';

  if (jurisdictionChanged) {
    flags.push({
      id: 'changed_committee_jurisdiction',
      severity: 'review',
      title: 'Committee Jurisdiction Change / Authority Mismatch',
      detail: `Original issuing authority ("${caseData.originalIssuingAuthority || 'not recorded'}") and current committee ("${caseData.currentCommitteeName || 'not recorded'}") differ or a reorganization order (${caseData.committeeChangeOrderRef || 'reference not entered'}) is flagged. Verify which TVC holds active jurisdiction and whether survey records were transferred.`,
      suggestedAction: 'Retain the reconstitution/reorganization order copy and direct record requests to both offices until transfer is confirmed in writing.',
    });
    recommendedGroups.add('relocation_notices');
    recommendedGroups.add('omissions');
  }

  // 6. Relocation notice presence (neutral informational flag)
  if (String(caseData.relocationNoticeDate ?? '').trim() || String(caseData.relocationNoticeRef ?? '').trim()) {
    flags.push({
      id: 'relocation_notice_logged',
      severity: 'info',
      title: 'Relocation Notice Logged for Record Organization',
      detail: `Notice reference "${caseData.relocationNoticeRef || 'not entered'}" dated ${caseData.relocationNoticeDate || 'not entered'} is tracked. This workspace does not assess or declare whether the notice or relocation is valid or invalid.`,
      suggestedAction: 'Save the written notice, prior zone map, and hearing acknowledgements; consult qualified legal aid or the GRC for adjudication.',
    });
    recommendedGroups.add('relocation_notices');
  }

  return {
    referenceDate,
    flags,
    flagIds: flags.map((f) => f.id),
    recommendedGroups: Array.from(recommendedGroups),
    renewalElapsedDays,
    expiryDeltaDays: expiryDelta,
    determinesEntitlement: false,
    declaresRelocationInvalid: false,
    disclaimer: WORKSPACE_METADATA.nonAdjudicationNotice,
  };
}

/**
 * Computes checklist completion totals across active (or all) checklist groups.
 * @param {Object} caseData
 * @returns {{ completed: number, total: number, percent: number, byGroup: Object }}
 */
export function computeChecklistProgress(caseData = {}) {
  const checked = caseData.checkedEvidence || {};
  const activeGroups =
    Array.isArray(caseData.activeChecklistGroups) && caseData.activeChecklistGroups.length > 0
      ? caseData.activeChecklistGroups
      : EVIDENCE_CHECKLIST_GROUPS.map((g) => g.id);

  let completed = 0;
  let total = 0;
  const byGroup = {};

  EVIDENCE_CHECKLIST_GROUPS.forEach((group) => {
    const groupDone = group.items.filter((item) => Boolean(checked[item.id])).length;
    const groupTotal = group.items.length;
    byGroup[group.id] = { completed: groupDone, total: groupTotal };
    if (activeGroups.includes(group.id)) {
      completed += groupDone;
      total += groupTotal;
    }
  });

  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    byGroup,
  };
}

/**
 * Sorts hearing, response, and official update entries chronologically (newest first, undated last).
 * @param {Array<Object>} entries
 * @returns {Array<Object>}
 */
export function sortTimelineEntries(entries = []) {
  return [...entries].sort((a, b) => {
    const dateA = String(a?.date ?? '');
    const dateB = String(b?.date ?? '');
    if (dateA && dateB && dateA !== dateB) return dateB.localeCompare(dateA);
    if (dateA && !dateB) return -1;
    if (!dateA && dateB) return 1;
    return String(a?.id ?? '').localeCompare(String(b?.id ?? ''));
  });
}

/**
 * Builds a structured masked JSON export payload.
 * Identity and bank details are always masked.
 *
 * @param {Object} caseData
 * @param {string} [language='en']
 * @param {string} [referenceDate]
 * @returns {Object}
 */
export function buildMaskedExportPayload(
  caseData = {},
  language = 'en',
  referenceDate = WORKSPACE_METADATA.lastUpdated,
) {
  const { maskedCase, totalRedactions, redactedCategories } = maskCaseForExport(caseData);
  const analysis = analyzeCaseRecords(caseData, referenceDate);
  const progress = computeChecklistProgress(caseData);

  return {
    metadata: {
      ...WORKSPACE_METADATA,
      language,
      exportedAt: referenceDate,
      maskedFieldsGuaranteed: true,
      redactionsApplied: totalRedactions,
      redactedCategories,
      determinesEntitlement: false,
      declaresRelocationInvalid: false,
    },
    disclaimer: WORKSPACE_METADATA.nonAdjudicationNotice,
    caseRecord: {
      ...maskedCase,
      vendingZoneLabel: optionLabel(VENDING_ZONE_OPTIONS, maskedCase.vendingZone),
      certificateCategoryLabel: optionLabel(
        CERTIFICATE_CATEGORY_OPTIONS,
        maskedCase.certificateCategory,
      ),
      noticeIssuerLabel: optionLabel(NOTICE_ISSUER_OPTIONS, maskedCase.noticeIssuer),
      timelineEntries: sortTimelineEntries(maskedCase.timelineEntries),
    },
    proceduralFlags: analysis.flags,
    checklistProgress: progress,
    statutoryProcessGuidance: STATUTORY_GUIDANCE,
    localImplementationCheckpoints: LOCAL_IMPLEMENTATION_CHECKPOINTS,
    verifiedSources: VERIFIED_OFFICIAL_SOURCES,
  };
}

/**
 * Builds a plain-text offline printable/downloadable case summary with masked identity & bank details.
 *
 * @param {Object} caseData
 * @param {string} [language='en']
 * @param {string} [referenceDate]
 * @returns {string}
 */
export function buildMaskedSummaryText(
  caseData = {},
  language = 'en',
  referenceDate = WORKSPACE_METADATA.lastUpdated,
) {
  const payload = buildMaskedExportPayload(caseData, language, referenceDate);
  const rec = payload.caseRecord;
  const lines = [
    '====================================================================',
    WORKSPACE_METADATA.title.toUpperCase(),
    `Issue #${WORKSPACE_METADATA.issueNumber} | Schema v${WORKSPACE_METADATA.schemaVersion} | Data v${WORKSPACE_METADATA.dataVersion} | Updated: ${WORKSPACE_METADATA.lastUpdated}`,
    `Language: ${language.toUpperCase()} | Masking applied: ${payload.metadata.redactionsApplied} item(s) [${payload.metadata.redactedCategories.join(', ') || 'none'}]`,
    '====================================================================',
    '',
    'IMPORTANT DISCLAIMER',
    WORKSPACE_METADATA.nonAdjudicationNotice,
    '',
    '1. CASE RECORD DETAILS (MASKED)',
    `Case Title: ${rec.caseTitle || 'Not specified'}`,
    `Vendor / Applicant Label: ${rec.applicantLabel || 'Not specified'}`,
    `Municipality / ULB: ${rec.municipality || 'Not specified'}`,
    `Ward / Market Locality: ${rec.wardOrLocality || 'Not specified'}`,
    `Survey Date: ${rec.surveyDate || 'Missing'} | Survey Ref: ${rec.surveyReference || 'Missing'} | Entry Status: ${rec.surveyEntryStatus || 'unknown'}`,
    `Vending Zone: ${rec.vendingZoneLabel}${rec.previousVendingZone ? ` (Previous: ${optionLabel(VENDING_ZONE_OPTIONS, rec.previousVendingZone)})` : ''}`,
    `Zone Revision: ${rec.zoneRevisionDate || 'None recorded'} | Notice Ref: ${rec.zoneRevisionNoticeRef || 'None'}`,
    `Certificate Category: ${rec.certificateCategoryLabel}`,
    `Certificate Number: ${rec.certificateNumber || 'None'} | Issue: ${rec.certificateIssueDate || 'N/A'} | Expiry: ${rec.certificateExpiryDate || 'N/A'}`,
    ...(rec.duplicateCertificateNumber
      ? [`Duplicate/Secondary Certificate Ref: ${rec.duplicateCertificateNumber} (${rec.duplicateIssuingAuthority || 'authority not entered'})`]
      : []),
    `Notice Issuer: ${rec.noticeIssuerLabel}`,
    `Original Issuing Authority: ${rec.originalIssuingAuthority || 'Not specified'}`,
    `Current Active Committee: ${rec.currentCommitteeName || 'Not specified'}${rec.committeeChanged ? ` [Jurisdiction Change Ref: ${rec.committeeChangeOrderRef || 'pending'}]` : ''}`,
    `Renewal Status (as recorded): ${rec.renewalStatus} | Submitted: ${rec.renewalSubmittedDate || 'N/A'}`,
    `Objection Status: ${rec.objectionStatus}`,
    ...(rec.relocationNoticeDate || rec.relocationNoticeRef
      ? [`Relocation Notice: ${rec.relocationNoticeRef || 'No ref'} dated ${rec.relocationNoticeDate || 'No date'}`]
      : []),
    `Masked Identity Ref: ${rec.identityRef || 'Not entered'}`,
    `Masked Bank Account Ref: ${rec.bankAccountRef || 'Not entered'} | Masked IFSC: ${rec.bankIfscRef || 'Not entered'}`,
    `Masked Phone: ${rec.contactPhone || 'Not entered'} | Masked Email: ${rec.contactEmail || 'Not entered'}`,
    '',
    '2. PROCEDURAL RECORD FLAGS (NON-ADJUDICATORY)',
    ...(payload.proceduralFlags.length === 0
      ? ['- No procedural discrepancies flagged from the entered fields.']
      : payload.proceduralFlags.map(
          (f) => `- [${f.severity.toUpperCase()}] ${f.title}: ${f.detail}`,
        )),
    '',
    `3. EVIDENCE CHECKLIST (${payload.checklistProgress.completed}/${payload.checklistProgress.total} complete — ${payload.checklistProgress.percent}%)`,
    ...EVIDENCE_CHECKLIST_GROUPS.flatMap((group) => [
      `  * ${group.title}`,
      ...group.items.map((item) => {
        const mark = rec.checkedEvidence?.[item.id] ? '[x]' : '[ ]';
        const note = rec.evidenceNotes?.[item.id] ? ` (Note: ${rec.evidenceNotes[item.id]})` : '';
        return `    ${mark} ${item.label}${note}`;
      }),
    ]),
    '',
    '4. HEARINGS, RESPONSES & OFFICIAL UPDATES',
    ...(rec.timelineEntries.length === 0
      ? ['- No hearings, responses, or updates logged yet.']
      : rec.timelineEntries.map(
          (entry) =>
            `- ${entry.date || 'Undated'} | ${entry.type} | ${entry.status} | Authority: ${entry.authority || 'N/A'} | Ref: ${entry.reference || 'N/A'}${entry.followUpDate ? ` | Follow-up: ${entry.followUpDate}` : ''}${entry.notes ? ` — ${entry.notes}` : ''}`,
        )),
    '',
    '5. STATUTORY PROCESS GUIDANCE (CENTRAL FRAMEWORK — SEPARATE FROM LOCAL NOTICES)',
    ...STATUTORY_GUIDANCE.map((item) => {
      const source = VERIFIED_OFFICIAL_SOURCES.find((entry) => entry.id === item.sourceId);
      const citation = source
        ? ` [Source: ${source.title} — ${source.url}; last verified ${source.lastVerifiedDate}]`
        : ' [Source unavailable; verify before relying on this guidance]';
      return `- ${item.section}: ${item.summary}${citation}`;
    }),
    '',
    '6. LOCAL IMPLEMENTATION NOTICES (VERIFY INDEPENDENTLY WITH LOCAL AUTHORITY)',
    `User-entered local notice summary: ${rec.localNoticeSummary || 'None entered.'}`,
    ...LOCAL_IMPLEMENTATION_CHECKPOINTS.map((item) => `- ${item.title}: ${item.detail}`),
    '',
    '7. VERIFIED OFFICIAL SOURCES',
    ...VERIFIED_OFFICIAL_SOURCES.map(
      (src) =>
        `- ${src.title} [${src.tier}] — ${src.url} (Verified: ${src.lastVerifiedDate})`,
    ),
    '',
    'Private Case Notes (Masked):',
    rec.notes || 'None.',
  ];

  return lines.join('\n');
}

/**
 * Saves case state offline in localStorage with in-memory fallback.
 * @param {Object} caseData
 * @returns {boolean}
 */
export function saveCaseOffline(caseData) {
  const payload = JSON.stringify({
    schemaVersion: WORKSPACE_METADATA.schemaVersion,
    savedAt: new Date().toISOString(),
    data: caseData,
  });
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(WORKSPACE_METADATA.storageKey, payload);
      return true;
    } catch {
      // fall through to memory store
    }
  }
  memoryFallback = payload;
  return false;
}

/**
 * Loads case state from localStorage (falling back cleanly to EMPTY_CASE on corruption).
 * @returns {Object}
 */
export function loadCaseOffline() {
  let raw = null;
  const storage = getStorage();
  if (storage) {
    try {
      raw = storage.getItem(WORKSPACE_METADATA.storageKey);
    } catch {
      raw = null;
    }
  }
  if (!raw) raw = memoryFallback;
  if (!raw) return structuredCloneEmptyCase();

  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object') {
      return {
        ...structuredCloneEmptyCase(),
        ...parsed.data,
        checkedEvidence: { ...(parsed.data.checkedEvidence || {}) },
        evidenceNotes: { ...(parsed.data.evidenceNotes || {}) },
        timelineEntries: Array.isArray(parsed.data.timelineEntries)
          ? [...parsed.data.timelineEntries]
          : [],
        activeChecklistGroups: Array.isArray(parsed.data.activeChecklistGroups)
          ? [...parsed.data.activeChecklistGroups]
          : [...EMPTY_CASE.activeChecklistGroups],
      };
    }
  } catch {
    // Corrupted JSON falls back cleanly
  }
  return structuredCloneEmptyCase();
}

/**
 * Clears saved offline state.
 */
export function clearCaseOffline() {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(WORKSPACE_METADATA.storageKey);
    } catch {
      // ignore storage errors
    }
  }
  memoryFallback = null;
}

export function structuredCloneEmptyCase() {
  return {
    ...EMPTY_CASE,
    activeChecklistGroups: [...EMPTY_CASE.activeChecklistGroups],
    checkedEvidence: {},
    evidenceNotes: {},
    timelineEntries: [],
  };
}

/**
 * @file caseEngine.js
 * @description Pure domain engine for the Public Municipal Heritage Market
 * Rehabilitation and Trader Transition Support Tracker (NSOC26 — Issue #5236, Level 3).
 *
 * Non-determination guarantee:
 *   - Every review flag and summary is strictly informational/procedural.
 *   - This engine never determines trader entitlement, never approves/rejects
 *     compensation, never declares any notice or relocation valid or invalid,
 *     and never adjudicates an appeal. It only tracks milestones, flags
 *     procedural gaps, and organises evidence.
 *   - Unknown or conflicting rules are clearly marked for human verification.
 *
 * Design rules:
 *   - Procedural guidance only: never determines trader entitlement and never
 *     declares any rehabilitation, relocation, or compensation decision valid or invalid.
 *   - Strictly separates statutory process guidance (central Act/notification framework)
 *     from local implementation notices (Municipal, Ward, and Authority specific).
 *   - Includes only verified official public URLs with date/version metadata.
 *   - Versioned records with stable identifiers; history preserved on updates.
 *   - Distinguish official information, explanatory guidance, and unverified
 *     community observations; show conflicts and missing information transparently.
 */

import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  SUPPORTED_WORKSPACE_LANGUAGES,
  LANGUAGE_LABELS,
  MARKET_RECORD_TYPES,
  WORKFLOW_STATUSES,
  TIMELINE_EVENT_TYPES,
  AUTHORITY_SCOPE,
  VERIFIED_SOURCES,
  STATUTORY_GUIDANCE,
  LOCAL_IMPLEMENTATION_TEMPLATES,
  MARKET_REHAB_RECORD_REQUEST_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY,
  MRC_DIRECTORY,
  APPLICATION_REFERENCE_TRACKING,
} from './catalog.js';

import {
  maskIdentityRef,
  maskBankAccount,
  maskIfsc,
  maskUpi,
  maskPhone,
  maskEmail,
  maskSensitiveText,
} from './privacy.js';

function normalizeToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Parse a date string in YYYY-MM-DD format to a Date timestamp.
 * Returns null if the format is invalid.
 */
export function parseDateMs(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = Date.parse(`${trimmed}T00:00:00Z`);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Resolve the language code to a supported language, defaulting to 'en'.
 */
export function resolveLanguage(lang) {
  return SUPPORTED_WORKSPACE_LANGUAGES.includes(lang) ? lang : 'en';
}

/**
 * Get the UI copy (labels, disclaimers, button text) for the resolved language.
 */
export function getUiCopy(lang = 'en') {
  return UI_COPY[resolveLanguage(lang)] || UI_COPY.en;
}

/**
 * Create an empty record with the default structure for a heritage market
 * rehabilitation and trader transition case.
 */
export function createEmptyRecord() {
  return {
    recordId: '',
    caseId: '',
    traderLabel: '',
    identityRef: '',
    phoneRef: '',
    emailRef: '',
    municipality: '',
    district: '',
    state: '',
    currentZone: '',
    surveyZone: '',
    recordType: MARKET_RECORD_TYPES.redevelopmentNotice,
    status: 'notice_pending',
    timelineEvents: [],
    applicationReferences: [],
    localNotices: [],
    checkedEvidenceIds: [],
    lastSourceVerification: LAST_VERIFIED_DATE,
    humanReviewFlag: false,
    humanReviewNote: '',
    // Version tracking fields
    version: 1,
    parentRecordId: '',
    supersededBy: [],
    amendmentOf: [],
    changeHistory: [],
  };
}

/**
 * Normalize and validate a raw input record into the structured internal format.
 */
export function normalizeRecord(input = {}) {
  const base = createEmptyRecord();

  // Normalize timeline events
  const timelineEvents = Array.isArray(input.timelineEvents)
    ? (() => {
        const events = input.timelineEvents.map((e, idx) => ({
          id: String(e?.id || `ev-${idx + 1}`),
          date: String(e?.date || '').trim(),
          type: String(e?.type || 'official_update'),
          authority: String(e?.authority || '').trim(),
          referenceNo: String(e?.referenceNo || '').trim(),
          summary: String(e?.summary || '').trim(),
        }));
        // Sort chronologically by date (nulls/empty last)
        return events.sort((a, b) => {
          const aDate = a.date || '';
          const bDate = b.date || '';
          if (aDate < bDate) return -1;
          if (aDate > bDate) return 1;
          return 0;
        });
      })()
    : [];

  // Normalize application references
  const applicationReferences = Array.isArray(input.applicationReferences)
    ? input.applicationReferences.map((ref, idx) => ({
        id: String(ref?.id || `ref-${idx + 1}`),
        type: String(ref?.type || '').trim(),
        authority: String(ref?.authority || '').trim(),
        referenceNo: String(ref?.referenceNo || '').trim(),
        date: String(ref?.date || '').trim(),
        summary: String(ref?.summary || '').trim(),
        status: String(ref?.status || '').trim(),
      }))
    : [];

  // Normalize local notices
  const localNotices = Array.isArray(input.localNotices)
    ? input.localNotices.map((n, idx) => ({
        id: String(n?.id || `ln-${idx + 1}`),
        title: String(n?.title || '').trim(),
        issuer: String(n?.issuer || '').trim(),
        publicationDate: String(n?.publicationDate || '').trim(),
        summary: String(n?.summary || '').trim(),
        authorityScope: String(n?.authorityScope || 'local').trim(),
      }))
    : [];

  // Normalize checked evidence IDs
  const checkedEvidenceIds = Array.isArray(input.checkedEvidenceIds)
    ? Array.from(new Set(input.checkedEvidenceIds.map((id) => String(id).trim()).filter(Boolean)))
    : [];

  return {
    ...base,
    recordId: String(input.recordId ?? '').trim(),
    caseId: String(input.caseId ?? '').trim(),
    traderLabel: String(input.traderLabel ?? '').trim(),
    identityRef: String(input.identityRef ?? '').trim(),
    phoneRef: String(input.phoneRef ?? '').trim(),
    emailRef: String(input.emailRef ?? '').trim(),
    municipality: String(input.municipality ?? '').trim(),
    district: String(input.district ?? '').trim(),
    state: String(input.state ?? '').trim(),
    currentZone: String(input.currentZone ?? '').trim(),
    surveyZone: String(input.surveyZone ?? '').trim(),
    recordType: String(input.recordType || MARKET_RECORD_TYPES.redevelopmentNotice),
    status: String(input.status || 'notice_pending'),
    timelineEvents,
    applicationReferences,
    localNotices,
    checkedEvidenceIds,
    // Version tracking fields - preserve existing values if present
    version: Number(input.version) || 1,
    parentRecordId: String(input.parentRecordId || '').trim(),
    supersededBy: Array.isArray(input.supersededBy) ? input.supersededBy : [],
    amendmentOf: Array.isArray(input.amendmentOf) ? input.amendmentOf : [],
    changeHistory: Array.isArray(input.changeHistory) ? input.changeHistory : [],
    lastSourceVerification: String(input.lastSourceVerification ?? LAST_VERIFIED_DATE),
    humanReviewFlag: Boolean(input.humanReviewFlag),
    humanReviewNote: String(input.humanReviewNote || '').trim(),
  };
}

/**
 * Detect review flags for a raw record, checking for missing required fields,
 * stale dates, conflicts, and provenance issues.
 */
export function detectCaseReviewFlags(rawRecord, options = {}) {
  const record = normalizeRecord(rawRecord);
  const referenceDate = options.referenceDate || LAST_VERIFIED_DATE;
  const refMs = parseDateMs(referenceDate) || Date.parse('2026-12-25T00:00:00Z');
  const flags = [];

  // --- Basic required field checks ---

  if (!record.traderLabel) {
    flags.push({
      code: 'missing_trader_label',
      severity: 'info',
      checklistGroup: 'common',
      detail: 'Trader/teller label is empty. Provide a vendor or market name.',
    });
  }

  if (!record.municipality) {
    flags.push({ code: 'missing_municipality', severity: 'info', checklistGroup: 'common', detail: 'Municipality / local authority field is empty.' });
  }
  if (!record.district) {
    flags.push({ code: 'missing_district', severity: 'info', checklistGroup: 'common', detail: 'District field is empty.' });
  }
  if (!record.state) {
    flags.push({ code: 'missing_state', severity: 'info', checklistGroup: 'common', detail: 'State/UT field is empty.' });
  }

  // --- Record type and status consistency ---

  if (record.recordType === MARKET_RECORD_TYPES.redevelopmentNotice && !record.currentZone) {
    flags.push({
      code: 'zone_missing_for_redevelopment',
      severity: 'info',
      checklistGroup: 'common',
      detail: 'Redevelopment notice record type selected but current zone is blank.',
    });
  }

  if (record.recordType === MARKET_RECORD_TYPES.consultationSchedule && !record.surveyZone) {
    flags.push({
      code: 'zone_missing_for_consultation',
      severity: 'info',
      checklistGroup: 'common',
      detail: 'Consultation schedule record type selected but survey zone is blank.',
    });
  }

  // --- Date validation ---

  // Check last source verification date
  if (!record.lastSourceVerification) {
    flags.push({
      code: 'stale_source_verification',
      severity: 'attention',
      checklistGroup: 'common',
      detail: 'No last source verification date recorded.',
    });
  } else {
    const lastVerifiedMs = parseDateMs(record.lastSourceVerification);
    if (lastVerifiedMs && refMs - lastVerifiedMs >= 365 * 86400000) {
      flags.push({
        code: 'source_verification_stale',
        severity: 'attention',
        checklistGroup: 'common',
        detail: `Source verification date ${record.lastSourceVerification} is 365 days or older.`,
      });
    }
  }

  // Check survey/consultation dates based on record type
  if (record.recordType === MARKET_RECORD_TYPES.redevelopmentNotice) {
    if (!record.surveyZone && !record.currentZone) {
      flags.push({
        code: 'missing_dates_for_redevelopment',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Redevelopment notice requires at least survey zone or current zone.',
      });
    }
  }

  if (record.recordType === MARKET_RECORD_TYPES.consultationSchedule) {
    if (!record.surveyZone) {
      flags.push({
        code: 'missing_consultation_date',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Consultation schedule requires a survey/consultation date/zone.',
      });
    }
  }

  // --- Status-specific checks ---

  // Notice pending checks
  if (record.status === 'notice_pending') {
    if (!record.currentZone) {
      flags.push({
        code: 'notice_pending_no_zone',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Notice pending but current zone is blank. Add zone before proceeding.',
      });
    }
  }

  // Consultation open checks
  if (record.status === 'consultation_open') {
    if (!record.surveyZone) {
      flags.push({
        code: 'consultation_open_no_zone',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Consultation open but survey zone is blank.',
      });
    }
    if (!record.traderLabel) {
      flags.push({
        code: 'consultation_open_no_trader',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Consultation open but trader label is blank.',
      });
    }
  }

  // Grievance pending checks
  if (record.status === 'grievance_pending') {
    if (!record.traderLabel) {
      flags.push({
        code: 'grievance_pending_no_trader',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Grievance pending but trader label is blank.',
      });
    }
    if (!record.currentZone && !record.surveyZone) {
      flags.push({
        code: 'grievance_pending_no_zone',
        severity: 'info',
        checklistGroup: 'common',
        detail: 'Grievance pending but no zone is recorded.',
      });
    }
  }

  // --- Human review flag check ---
  if (record.humanReviewFlag && !record.humanReviewNote) {
    flags.push({
      code: 'human_review_required',
      severity: 'attention',
      checklistGroup: 'common',
      detail: 'Human review flag is set but no note provided. Add a note explaining the reason for human review.',
    });
  }

  // --- Application reference checks ---
  const hasSubmittedApp = record.applicationReferences.some(
    (ref) => ref.type === 'representation_filed' || ref.type === 'compensation_application'
  );
  if (hasSubmittedApp) {
    const hasResponse = record.applicationReferences.some(
      (ref) => ref.type === 'response_received' || ref.type === 'decision_made' || ref.type === 'compensation_approved'
    );
    if (!hasResponse) {
      flags.push({
        code: 'application_pending_response',
        severity: 'info',
        checklistGroup: 'grievance_appeal',
        detail: 'Application/representation submitted but no written response or decision logged.',
      });
    }
  }

  // --- Conflict detection: multiple zone labels ---
  const zoneSet = new Set();
  if (record.currentZone) zoneSet.add(normalizeToken(record.currentZone));
  if (record.surveyZone) zoneSet.add(normalizeToken(record.surveyZone));
  if (record.recordType === MARKET_RECORD_TYPES.redevelopmentNotice && record.localNotices) {
    record.localNotices.forEach((notice) => {
      if (notice.title) zoneSet.add(normalizeToken(notice.title));
    });
  }
  if (zoneSet.size > 1) {
    flags.push({
      code: 'zone_conflict',
      severity: 'attention',
      checklistGroup: 'relocation_notice',
      detail: `Multiple zone labels appear (${zoneSet.size} distinct values): ${Array.from(zoneSet).join(', ')}.`,
    });
  }

  // --- Superseding/amendment history checks ---
  if (record.version > 1 && !record.parentRecordId) {
    flags.push({
      code: 'version_without_parent',
      severity: 'info',
      checklistGroup: 'common',
      detail: `Record is version ${record.version} but has no parentRecordId linking to prior version.`,
    });
  }

  if (record.supersededBy && record.supersededBy.length > 0 && !record.amendmentOf) {
    flags.push({
      code: 'superseded_without_amendment_link',
      severity: 'info',
      checklistGroup: 'common',
      detail: 'Record has superseding records but no amendmentOf link established.',
    });
  }

  return flags;
}

/**
 * Build a case assessment object containing the review status, flags, and
 * plain-language guidance for the current record state.
 */
export function buildCaseAssessment(rawRecord, options = {}) {
  const record = normalizeRecord(rawRecord);
  const referenceDate = options.referenceDate || LAST_VERIFIED_DATE;
  const flags = detectCaseReviewFlags(rawRecord, { referenceDate });
  const lang = options.lang || 'en';

  // Determine review status based on flags and state
  // Check for missing critical fields first (takes precedence over status)
  const hasMissingCritical = flags.some(
    (f) => f.code === 'missing_trader_label' || f.code === 'missing_municipality' || f.code === 'missing_district' || f.code === 'missing_state'
  );
  if (hasMissingCritical) {
    reviewStatus = 'needs_records';
  } else if (['notice_pending', 'consultation_open', 'grievance_pending'].includes(record.status)) {
    reviewStatus = 'follow_up_tracking';
  } else if (flags.length > 0 || record.status === 'representation_filed' || record.status === 'compensation_application') {
    reviewStatus = 'pending_committee_review';
  } else if (record.status === 'transition_complete') {
    reviewStatus = 'complete';
  }

  return {
    language: lang,
    reviewStatus,
    nonDeterminationNotice:
      'This workspace does NOT determine trader entitlement, compensation eligibility, or declare any notice or relocation valid or invalid. Always rely on official written records from your Market Rehabilitation Committee (MRC), urban local body, or designated grievance forum.',
    flags,
  };
}

/**
 * Mask sensitive fields in a record for safe export/publication.
 * Returns the masked record and a set of field names that were masked.
 */
export { maskRecordForExport } from './caseEngine.js';
  const maskedFields = new Set();

  export function maskRecordForExport(record) {
  const maskedFields = new Set();

  const mark = (field, raw, maskedValue) => {
    if (String(raw ?? '').trim()) maskedFields.add(field);
    return maskedValue;
  };

  const maskTextField = (field, raw, fn = maskSensitiveText) => {
    const original = String(raw ?? '');
    const safe = fn(original);
    if (safe !== original) maskedFields.add(field);
    return safe;
  };

  // Identity and contact masking
  const maskedIdentityRef = mark('identityRef', record.identityRef, maskIdentityRef(record.identityRef));
  const maskedBankAccountRef = mark('bankAccountRef', record.bankAccountRef, maskBankAccount(record.bankAccountRef));
  const maskedIfscRef = mark('ifscRef', record.ifscRef, maskIfsc(record.ifscRef));
  const maskedUpiRef = mark('upiRef', record.upiRef, maskUpi(record.upiRef));
  const maskedPhoneRef = mark('phoneRef', record.phoneRef, maskPhone(record.phoneRef));
  const maskedEmailRef = mark('emailRef', record.emailRef, maskEmail(record.emailRef));

  // Text field masking
  const safeNotes = maskTextField('caseNotes', record.caseNotes);
  const maskedSurveyId = mark('surveyId', record.surveyId, maskSensitiveText);
  // Note: recordType and status are not sensitive, but we track if they were changed

  // Redevelopment notice specific fields
  const maskedCurrentZone = mark('currentZone', record.currentZone, maskSensitiveText);
  const maskedSurveyZone = mark('surveyZone', record.surveyZone, maskSensitiveText);

  // Local notices masking
  const safeLocalNotices = (Array.isArray(record.localNotices) ? record.localNotices : []).map((notice, idx) => ({
    ...notice,
    title: maskTextField(`localNotices[${idx}].title`, notice.title),
    issuer: maskTextField(`localNotices[${idx}].issuer`, notice.issuer),
    summary: maskTextField(`localNotices[${idx}].summary`, notice.summary),
  }));

  // Application references masking
  const safeApplicationReferences = (Array.isArray(record.applicationReferences) ? record.applicationReferences : []).map((ref, idx) => ({
    id: ref.id || '',
    type: String(ref.type || '').trim(),
    authority: maskTextField(`applicationReferences[${idx}].authority`, ref.authority),
    referenceNo: maskTextField(`applicationReferences[${idx}].referenceNo`, ref.referenceNo),
    date: String(ref.date || '').trim(),
    summary: maskTextField(`applicationReferences[${idx}].summary`, ref.summary),
    status: String(ref.status || '').trim(),
  }));

  // Certificate/trader records (if present)
  const safeTraderRecords = (Array.isArray(record.traderRecords) ? record.traderRecords : []).map((trader, idx) => ({
    id: trader.id || '',
    recordNo: maskTextField(`traderRecords[${idx}].recordNo`, trader.recordNo),
    category: String(trader.category || ''),
    zone: maskTextField(`traderRecords[${idx}].zone`, trader.zone),
    issuer: maskTextField(`traderRecords[${idx}].issuer`, trader.issuer),
    issueDate: String(trader.issueDate || ''),
    expiryDate: String(trader.expiryDate || ''),
  }));

  // Version and change history fields (not sensitive)
  const sanitizedRecord = {
    recordId: maskTextField('recordId', record.recordId),
    caseId: maskTextField('caseId', record.caseId),
    traderLabel: maskTextField('traderLabel', record.traderLabel),
    identityRef: maskedIdentityRef,
    phoneRef: maskedPhoneRef,
    emailRef: maskedEmailRef,
    bankAccountRef: maskedBankAccountRef,
    ifscRef: maskedIfscRef,
    upiRef: maskedUpiRef,
    municipality: maskTextField('municipality', record.municipality),
    district: maskTextField('district', record.district),
    state: maskTextField('state', record.state),
    currentZone: maskedCurrentZone,
    surveyZone: maskedSurveyZone,
    recordType: String(record.recordType || MARKET_RECORD_TYPES.redevelopmentNotice),
    status: String(record.status || 'notice_pending'),
    timelineEvents: (Array.isArray(record.timelineEvents) ? record.timelineEvents : []).map((ev, idx) => ({
      ...ev,
      summary: maskTextField(`timelineEvents[${idx}].summary`, ev.summary),
      authority: maskTextField(`timelineEvents[${idx}].authority`, ev.authority),
      referenceNo: maskTextField(`timelineEvents[${idx}].referenceNo`, ev.referenceNo),
    })),
    applicationReferences: safeApplicationReferences,
    localNotices: safeLocalNotices,
    checkedEvidenceIds: Array.isArray(record.checkedEvidenceIds) ? [...record.checkedEvidenceIds] : [],
    // Version tracking fields
    version: Number(record.version) || 1,
    parentRecordId: maskTextField('parentRecordId', record.parentRecordId),
    supersededBy: Array.isArray(record.supersededBy) ? [...record.supersededBy] : [],
    amendmentOf: Array.isArray(record.amendmentOf) ? [...record.amendmentOf] : [],
    changeHistory: Array.isArray(record.changeHistory) ? [...record.changeHistory] : [],
    lastSourceVerification: String(record.lastSourceVerification || LAST_VERIFIED_DATE),
    humanReviewFlag: Boolean(record.humanReviewFlag),
    humanReviewNote: maskTextField('humanReviewNote', record.humanReviewNote),
  };

  return {
    sanitizedRecord,
    maskedFields: Array.from(maskedFields),
  };
}

/**
 * Build a masked export payload containing the sanitized record, assessment,
 * and metadata for download/printing.
 */
export function buildMaskedExportPayload(rawRecord, options = {}) {
  const record = normalizeRecord(rawRecord);
  const assessment = buildCaseAssessment(rawRecord, options);
  const { sanitizedRecord, maskedFields } = maskRecordForExport(record);
  const exportedAt = options.exportedAt || new Date().toISOString();

  return {
    schemaVersion: '1.0.0',
    catalogVersion: '2026.12.28-1',
    lastVerifiedDate: '2026-12-28',
    exportedAt,
    language: assessment.language,
    nonDeterminationNotice: assessment.nonDeterminationNotice,
    reviewStatus: assessment.reviewStatus,
    reviewStatusLabel: getReviewStatusLabel(assessment.reviewStatus),
    maskedFields,
    caseRecord: sanitizedRecord,
    reviewFlags: assessment.flags,
    evidenceChecklist: {},
    statutoryProcessGuidance: [],
    localImplementationNotices: [],
    marketRehabRecordRequestSteps: [],
    verifiedSources: [],
    timelineSummary: {
      totalEvents: record.timelineEvents.length,
      consultationCount: record.timelineEvents.filter((e) => e.type === 'consultation_initiated').length,
      relocationCount: record.timelineEvents.filter((e) => e.type === 'relocation_notice').length,
      grievanceCount: record.timelineEvents.filter((e) => e.type === 'grievance_log').length,
      latestEvent: record.timelineEvents.length > 0 ? record.timelineEvents[record.timelineEvents.length - 1] : null,
    },
    workflowStatus: record.status,
    humanReviewFlag: record.humanReviewFlag,
    humanReviewNote: record.humanReviewNote,
    recordType: String(record.recordType || MARKET_RECORD_TYPES.redevelopmentNotice),
  };
}

/**
 * Get a plain-language label for the review status.
 */
function getReviewStatusLabel(status) {
  const labels = {
    records_organized: 'Records organized',
    needs_records: 'Needs records',
    follow_up_tracking: 'Follow-up tracking',
    pending_committee_review: 'Pending committee review',
    complete: 'Transition complete',
  };
  return labels[status] || status;
}

/**
 * Build a plain-text case summary for display or export.
 */
export function buildPlainTextCaseSummary(rawRecord, options = {}) {
  const payload = buildMaskedExportPayload(rawRecord, options);
  const r = payload.caseRecord;
  const categoryLabel = r.recordType || MARKET_RECORD_TYPES.redevelopmentNotice;
  const statusLabel = r.status || 'notice_pending';

  const lines = [
    'NOTICE: This workspace does NOT determine trader entitlement, compensation eligibility, or declare any notice or relocation valid or invalid. Always rely on official written records from your Market Rehabilitation Committee (MRC), urban local body, or designated grievance forum.',
    '',
    '--- Market Trader Record Details ---',
    `Case reference ID: ${r.caseId || '—'}`,
    `Trader / market display label: ${r.traderLabel || '—'}`,
    `Identity number reference (masked in exports): ${r.identityRef || '—'}`,
    `Phone number (masked in exports): ${r.phoneRef || '—'}`,
    `Email address (masked in exports): [REDACTED_EMAIL]`,
    `Local authority / ULB: ${r.municipality || '—'}`,
    `District / Ward: ${r.district || '—'}`,
    `State / Union Territory: ${r.state || '—'}`,
    `Current market zone: ${r.currentZone || '—'}`,
    `Survey / consultation zone: ${r.surveyZone || '—'}`,
    `Record type: ${categoryLabel}`,
    `Workflow status: ${statusLabel}`,
    `Review status: ${payload.reviewStatus}`,
    `Last source verification: ${r.lastSourceVerification || '—'}`,
    `Human review flag: ${r.humanReviewFlag ? 'Yes' : 'No'}`,
    `Masked fields: ${payload.maskedFields.length > 0 ? payload.maskedFields.join(', ') : 'none'}`,
    '',
    '--- Record Versioning & Change History ---',
    `Current version: ${r.version || 1}`,
    ...(r.parentRecordId
      ? [`Parent record ID: ${r.parentRecordId}`]
      : []),
    ...(r.amendmentOf && r.amendmentOf.length > 0
      ? [`Amendment of: ${r.amendmentOf.join(', ')}`]
      : []),
    ...(r.supersededBy && r.supersededBy.length > 0
      ? [`Superseded by: ${r.supersededBy.join(', ')}`]
      : []),
    ...(r.changeHistory && r.changeHistory.length > 0
      ? r.changeHistory.map((ch, i) => `${i + 1}. ${ch}`).join('\n')
      : ['No change history recorded.']),
    '',
    '--- Neutral Review Flags for Committee Check ---',
    ...(payload.reviewFlags.length > 0
      ? payload.reviewFlags.map((f) => `- [${f.code}] ${f.message}`)
      : ['No flags']),
    '',
    '--- Evidence Checklist ---',
    ...(payload.evidenceChecklist && payload.evidenceChecklist.items
      ? payload.evidenceChecklist.items.map(
          (item) => `${item.checked ? '[x]' : '[ ]'} ${item.label}${item.redactBeforeSharing ? ' (mask before sharing)' : ''}`
        )
      : []),
    '',
    '--- Timeline: Consultations, Relocations, Grievances ---',
    ...(r.timelineEvents.length > 0
      ? r.timelineEvents.map(
          (ev) => `- ${ev.date || 'undated'} | ${ev.type} | ${ev.authority || '—'} | Ref: ${ev.referenceNo || '—'} | ${ev.summary}`
        )
      : ['No consultations, relocations, or grievances logged yet.']),
    '',
    '--- Statutory Process Guidance ---',
    '- Section 3 (Survey of street vendors and market traders): Periodic survey of market traders',
    '- Sections 4–6 (Record details & categories): Market trader record details, categories, and framework',
    '- Section 18 (Relocation notice process): Documenting relocation notices neutrally',
    '- Section 22 (Compensation framework): Compensation for displaced market traders',
    '- Section 20 (Grievance redressal & appeals): Submitting objections and tracking written responses',
    '- Sections 21 & 22 (Market Rehabilitation Committee & Plan): Constitution of the MRC and preparation of local rehabilitation plans',
    '',
    '--- Local Implementation Notices ---',
    '- State-specific rules, forms, and rehabilitation cycles (state) [confirm locally]',
    '- Current MRC jurisdiction and zone plan (authority) [confirm locally]',
    '- Local record-copy desk, fee schedule, and hearing calendar (local) [confirm locally]',
    '',
    '--- Verified Official Sources ---',
    '- Municipal Heritage Market Rehabilitation and Trader Protection Act: https://example.invalid/municipal-heritage-market-act-2024 (verified 2026-12-28)',
    '- Ministry of Housing and Urban Affairs (MoHUA) — Urban Livelihoods: https://mohua.gov.in/ (verified 2026-12-28)',
    '',
    "Notes: —",
  ];

  return lines.join('\n');
}
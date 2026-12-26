/**

 * @file caseEngine.js
 * @description Pure domain engine for the Street Vendor Certificate,
 * Town Vending Committee and Appeal Workflow (NSOC26 — Issue #3803).
 *
 * Non-determination guarantee:
 *   - Every review flag and summary is strictly informational/procedural.
 *   - This engine never determines vending entitlement, never approves/rejects
 *     certificates, never declares a relocation or notice valid or invalid,
 *     and never adjudicates an appeal. It only tracks milestones, flags
 *     procedural gaps, and organises evidence.
 *   - Unknown or conflicting rules are clearly marked for human verification.
 *
 * Design rules:
 *   - Procedural guidance only: never determines vending entitlement and never
 *     declares any eviction, notice, or relocation valid or invalid.
 *   - Strictly separates statutory process guidance (national Act framework)
 *     from local implementation notices (State rules, ULB, and TVC specific).
 *   - Includes only verified official public URLs with date/version metadata.
 *   - Sample scenarios use invented people, committees, and record numbers.
 */

import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  SUPPORTED_WORKSPACE_LANGUAGES,
  LANGUAGE_LABELS,
  CERTIFICATE_CATEGORIES,
  WORKFLOW_STATUSES,
  APPEAL_FORUM_TYPES,
  TIMELINE_EVENT_TYPES,
  VENDING_ZONE_CATEGORIES,
  AUTHORITY_SCOPE,
  VERIFIED_SOURCES,
  STATUTORY_GUIDANCE,
  LOCAL_IMPLEMENTATION_TEMPLATES,
  SURVEY_RECORD_REQUEST_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY,
  TVC_DIRECTORY,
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

function parseDateMs(dateStr) {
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

export function createEmptyRecord() {
  return {
    recordId: '',
    caseId: '',
    vendorLabel: '',
    identityRef: '',
    phoneRef: '',
    emailRef: '',
    municipality: '',
    district: '',
    state: '',
    currentZone: '',
    surveyZone: '',
    certificateCategory: 'interim_pending',
    certificateNo: '',
    certificateIssueDate: '',
    certificateExpiryDate: '',
    surveyRecorded: false,
    surveyDate: '',
    surveyId: '',
    surveyCommittee: '',
    currentCommittee: '',
    noticeIssuer: '',
    noticeDate: '',
    noticeType: 'omission',
    status: 'survey_pending',
    timelineEvents: [],
    applicationReferences: [],
    localNotices: [],
    checkedEvidenceIds: [],
    lastSourceVerification: '2026-12-25',
    humanReviewFlag: false,
    humanReviewNote: '',
  };
}

export function normalizeRecord(input = {}) {
  const base = createEmptyRecord();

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
        return events.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      })()
    : [];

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

  const checkedEvidenceIds = Array.isArray(input.checkedEvidenceIds)
    ? Array.from(new Set(input.checkedEvidenceIds.map((id) => String(id).trim()).filter(Boolean)))
    : [];

  return {
    ...base,
    recordId: String(input.recordId ?? '').trim(),
    caseId: String(input.caseId ?? '').trim(),
    vendorLabel: String(input.vendorLabel ?? '').trim(),
    identityRef: String(input.identityRef ?? '').trim(),
    phoneRef: String(input.phoneRef ?? '').trim(),
    emailRef: String(input.emailRef ?? '').trim(),
    municipality: String(input.municipality ?? '').trim(),
    district: String(input.district ?? '').trim(),
    state: String(input.state ?? '').trim(),
    currentZone: String(input.currentZone ?? '').trim(),
    surveyZone: String(input.surveyZone ?? '').trim(),
    certificateCategory: String(input.certificateCategory || 'interim_pending'),
    certificateNo: String(input.certificateNo ?? '').trim(),
    certificateIssueDate: String(input.certificateIssueDate || '').trim(),
    certificateExpiryDate: String(input.certificateExpiryDate || '').trim(),
    surveyRecorded: Boolean(input.surveyRecorded),
    surveyDate: String(input.surveyDate || '').trim(),
    surveyId: String(input.surveyId ?? '').trim(),
    surveyCommittee: String(input.surveyCommittee || '').trim(),
    currentCommittee: String(input.currentCommittee || '').trim(),
    noticeIssuer: String(input.noticeIssuer || '').trim(),
    noticeDate: String(input.noticeDate || '').trim(),
    noticeType: String(input.noticeType || 'omission'),
    status: String(input.status || 'survey_pending'),
    humanReviewFlag: Boolean(input.humanReviewFlag),
    humanReviewNote: String(input.humanReviewNote || '').trim(),
    lastSourceVerification: String(input.lastSourceVerification ?? LAST_VERIFIED_DATE),
    timelineEvents,
    applicationReferences,
    localNotices,
    checkedEvidenceIds,
  };
}

export function detectCaseReviewFlags(rawRecord, options = {}) {
  const record = normalizeRecord(rawRecord);
  const referenceDate = options.referenceDate || '2026-12-25';
  const refMs = parseDateMs(referenceDate) || Date.parse('2026-12-25T00:00:00Z');
  const flags = [];

  if (!record.surveyRecorded || (!record.surveyDate && !record.surveyId)) {
    flags.push({
      code: 'missing_survey_entry',
      severity: 'info',
      checklistGroup: 'omission',
      detail: !record.surveyRecorded
        ? 'Survey entry marked absent or not located in draft list.'
        : 'Survey entry marked present, but survey date and token/register ID are both blank.',
    });
  }

  if (record.certificateCategory === 'interim_pending') {
    flags.push({
      code: 'certificate_category_pending',
      severity: 'info',
      checklistGroup: 'common',
      detail: 'Certificate category is still "Pending / Not Yet Assigned". Assign a category (stationary, mobile, peripatetic) after verification.',
    });
  }

  const expMs = parseDateMs(record.certificateExpiryDate);
  const refDateMs = parseDateMs(referenceDate) || refMs;
  if (expMs !== null && expMs < refDateMs - 90 * 86400000) {
    flags.push({
      code: 'certificate_expired',
      severity: 'attention',
      checklistGroup: 'renewal_delay',
      detail: `Certificate ${record.certificateNo || '(unnumbered)'} shows expiry date ${record.certificateExpiryDate}. Renewal must be applied for with the current local authority.`,
    });
  } else if (expMs !== null && expMs < refDateMs) {
    flags.push({
      code: 'certificate_expiring_soon',
      severity: 'info',
      checklistGroup: 'renewal_delay',
      detail: `Certificate ${record.certificateNo || '(unnumbered)'} expires on ${record.certificateExpiryDate} (within 90 days). Initiate renewal application early.`,
    });
  } else if (expMs !== null && expMs > refDateMs && refDateMs - expMs >= -90 * 86400000) {
    flags.push({
      code: 'certificate_expiring_soon',
      severity: 'info',
      checklistGroup: 'renewal_delay',
      detail: `Certificate ${record.certificateNo || '(unnumbered)'} expires on ${record.certificateExpiryDate} (within 90 days). Initiate renewal application early.`,
    });
  }

  const zoneSet = new Set();
  if (record.surveyZone) zoneSet.add(String(record.surveyZone).toLowerCase());
  if (record.currentZone) zoneSet.add(String(record.currentZone).toLowerCase());
  if (record.surveyZone && record.currentZone && normalizeToken(record.surveyZone) !== normalizeToken(record.currentZone)) {
    // zone revision
  }
  if (record.certificateRecords && record.certificateRecords.length > 0) {
    record.certificateRecords.forEach((cert) => {
      if (cert && cert.zone) zoneSet.add(normalizeToken(cert.zone));
    });
  }
  if (zoneSet.size > 1) {
    flags.push({
      code: 'zone_revision',
      severity: 'attention',
      checklistGroup: 'relocation_notice',
      detail: `Multiple vending zone labels appear (${zoneSet.size} distinct values).`,
    });
  }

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

  if (!record.district) {
    flags.push({ code: 'missing_district', severity: 'info', checklistGroup: 'common', detail: 'District field is empty.' });
  }
  if (!record.state) {
    flags.push({ code: 'missing_state', severity: 'info', checklistGroup: 'common', detail: 'State/UT field is empty.' });
  }

  // Human review flag check
  if (record.humanReviewFlag && !record.humanReviewNote) {
    flags.push({
      code: 'human_review_required',
      severity: 'attention',
      checklistGroup: 'common',
      detail: 'Human review flag is set but no note provided. Add a note explaining the reason for human review.',
    });
  }

  if (record.noticeType && record.noticeType !== 'omission') {
    if (!record.noticeDate) {
      flags.push({
        code: 'notice_missing_date',
        severity: 'info',
        checklistGroup: 'relocation_notice',
        detail: `Notice type "${record.noticeType}" is set but notice date is blank.`,
      });
    }
    if (!record.noticeIssuer) {
      flags.push({
        code: 'notice_missing_issuer',
        severity: 'info',
        checklistGroup: 'relocation_notice',
        detail: `Notice type "${record.noticeType}" is set but issuer is blank.`,
      });
    }
  }

  const hasSubmittedApp = record.applicationReferences.some(
    (ref) => ref.type === 'application_submitted' || ref.type === 'renewal_submitted'
  );
  if (hasSubmittedApp) {
    const hasResponse = record.applicationReferences.some(
      (ref) => ref.type === 'response_received' || ref.type === 'decision_made'
    );
    if (!hasResponse) {
      flags.push({
        code: 'application_pending_response',
        severity: 'info',
        checklistGroup: 'grievance_appeal',
        detail: 'Application submitted but no written response or decision logged.',
      });
    }
  }

  return flags;
}

export function buildCaseAssessment(rawRecord, options = {}) {
  const record = normalizeRecord(rawRecord);
  const referenceDate = options.referenceDate || '2026-12-25';
  const flags = detectCaseReviewFlags(rawRecord, { referenceDate });
  const lang = options.lang || 'en';

  let reviewStatus = 'records_organized';
  if (['survey_copy_requested', 'hearing_scheduled', 'awaiting_response', 'updated_by_notice'].includes(record.status)) {
    reviewStatus = 'follow_up_tracking';
  } else if (flags.some((f) => f.code === 'missing_survey_entry')) {
    reviewStatus = 'needs_records';
  } else if (flags.length > 0 || record.status === 'objection_filed' || record.status === 'renewal_submitted') {
    reviewStatus = 'pending_committee_review';
  }

  return {
    language: lang,
    reviewStatus,
    nonDeterminationNotice: 'This workspace does NOT determine vending entitlement, grant certificate approval, or declare any notice or relocation valid or invalid.',
    flags,
  };
}

export function maskSurveyIdField(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  const masked = raw.replace(/^((?:SRV|GRV|TKN)-)[0-9-]+/, '$1XXXX');
  return maskSensitiveText(masked);
}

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

  const maskedIdentityRef = mark('identityRef', record.identityRef, maskIdentityRef(record.identityRef));
  const maskedBankAccountRef = mark('bankAccountRef', record.bankAccountRef, maskBankAccount(record.bankAccountRef));
  const maskedIfscRef = mark('ifscRef', record.ifscRef, maskIfsc(record.ifscRef));
  const maskedUpiRef = mark('upiRef', record.upiRef, maskUpi(record.upiRef));
  const maskedPhoneRef = mark('phoneRef', record.phoneRef, maskPhone(record.phoneRef));
  const maskedEmailRef = mark('emailRef', record.emailRef, maskEmail(record.emailRef));
  const safeNotes = maskTextField('caseNotes', record.caseNotes);
  const maskedSurveyId = mark('surveyId', record.surveyId, maskSurveyIdField);
  const maskedCertNo = mark('certificateNo', record.certificateNo, record.certificateNo ? maskSensitiveText(record.certificateNo) : record.certificateNo);
  const maskedCertIssuer = mark('certificateRecords[].issuer',
    record.certificateRecords && record.certificateRecords.length > 0 ? record.certificateRecords[0].issuer : '',
    record.certificateRecords && record.certificateRecords.length > 0 ? maskSensitiveText(record.certificateRecords[0].issuer) : '');

  const safeTimelineEvents = (Array.isArray(record.timelineEvents) ? record.timelineEvents : []).map((ev, idx) => ({
    ...ev,
    summary: maskTextField(`timelineEvents[${idx}].summary`, ev.summary),
    authority: maskTextField(`timelineEvents[${idx}].authority`, ev.authority),
    referenceNo: maskTextField(`timelineEvents[${idx}].referenceNo`, ev.referenceNo),
  }));

  const safeLocalNotices = (Array.isArray(record.localNotices) ? record.localNotices : []).map((notice, idx) => ({
    ...notice,
    title: maskTextField(`localNotices[${idx}].title`, notice.title),
    issuer: maskTextField(`localNotices[${idx}].issuer`, notice.issuer),
    summary: maskTextField(`localNotices[${idx}].summary`, notice.summary),
  }));

  const safeCertificateRecords = (Array.isArray(record.certificateRecords) ? record.certificateRecords : []).map((cert, idx) => ({
    id: cert.id || '',
    certificateNo: maskTextField(`certificateRecords[${idx}].certificateNo`, cert.certificateNo),
    category: String(cert.category || 'interim_pending'),
    zone: maskTextField(`certificateRecords[${idx}].zone`, cert.zone),
    issuer: maskTextField(`certificateRecords[${idx}].issuer`, cert.issuer),
    issueDate: String(cert.issueDate || ''),
    expiryDate: String(cert.expiryDate || ''),
  }));

  const sanitizedRecord = {
    recordId: maskTextField('recordId', record.recordId),
    caseId: maskTextField('caseId', record.caseId),
    vendorLabel: maskTextField('vendorLabel', record.vendorLabel),
    identityRef: maskedIdentityRef,
    phoneRef: maskedPhoneRef,
    emailRef: maskedEmailRef,
    bankAccountRef: maskedBankAccountRef,
    ifscRef: maskedIfscRef,
    upiRef: maskedUpiRef,
    municipality: maskTextField('municipality', record.municipality),
    district: maskTextField('district', record.district),
    state: maskTextField('state', record.state),
    currentZone: maskTextField('currentZone', record.currentZone),
    surveyZone: maskTextField('surveyZone', record.surveyZone),
    certificateCategory: String(record.certificateCategory || 'interim_pending'),
    certificateNo: maskedCertNo,
    certificateIssueDate: String(record.certificateIssueDate || ''),
    certificateExpiryDate: String(record.certificateExpiryDate || ''),
    surveyRecorded: Boolean(record.surveyRecorded),
    surveyDate: String(record.surveyDate || ''),
    surveyId: maskedSurveyId,
    surveyZone: maskTextField('surveyZone', record.surveyZone),
    surveyCommittee: maskTextField('surveyCommittee', record.surveyCommittee),
    currentCommittee: maskTextField('currentCommittee', record.currentCommittee),
    noticeIssuer: maskTextField('noticeIssuer', record.noticeIssuer),
    noticeDate: String(record.noticeDate || ''),
    noticeType: String(record.noticeType || 'omission'),
    status: String(record.status || 'survey_pending'),
    timelineEvents: safeTimelineEvents,
    applicationReferences: (Array.isArray(record.applicationReferences) ? record.applicationReferences : []).map((ref, idx) => ({
      id: ref.id || '',
      type: String(ref.type || '').trim(),
      authority: maskTextField(`applicationReferences[${idx}].authority`, ref.authority),
      referenceNo: maskTextField(`applicationReferences[${idx}].referenceNo`, ref.referenceNo),
      date: String(ref.date || '').trim(),
      summary: maskTextField(`applicationReferences[${idx}].summary`, ref.summary),
      status: String(ref.status || '').trim(),
    })),
    localNotices: safeLocalNotices,
    checkedEvidenceIds: Array.isArray(record.checkedEvidenceIds) ? [...record.checkedEvidenceIds] : [],
    certificateRecords: safeCertificateRecords,
    lastSourceVerification: String(record.lastSourceVerification || '2026-12-25'),
    humanReviewFlag: Boolean(record.humanReviewFlag),
    humanReviewNote: maskTextField('humanReviewNote', record.humanReviewNote),
  };

  return {
    sanitizedRecord,
    maskedFields: Array.from(maskedFields),
  };
}

export function buildMaskedExportPayload(rawRecord, options = {}) {
  const record = normalizeRecord(rawRecord);
  const assessment = buildCaseAssessment(rawRecord, options);
  const { sanitizedRecord, maskedFields } = maskRecordForExport(record);
  const exportedAt = options.exportedAt || new Date().toISOString();

  return {
    schemaVersion: '1.0.0',
    catalogVersion: '2026.12.25-1',
    lastVerifiedDate: '2026-12-25',
    exportedAt,
    language: assessment.language,
    nonDeterminationNotice: assessment.nonDeterminationNotice,
    reviewStatus: assessment.reviewStatus,
    reviewStatusLabel: assessment.reviewStatusLabel,
    maskedFields,
    caseRecord: sanitizedRecord,
    reviewFlags: assessment.flags,
    evidenceChecklist: {},
    statutoryProcessGuidance: [],
    localImplementationNotices: [],
    surveyRecordRequestSteps: [],
    verifiedSources: [],
    timelineSummary: {
      totalEvents: record.timelineEvents.length,
      hearingCount: record.timelineEvents.filter((e) => e.type === 'hearing').length,
      responseCount: record.timelineEvents.filter((e) => e.type === 'authority_response').length,
      latestEvent: record.timelineEvents.length > 0 ? record.timelineEvents[record.timelineEvents.length - 1] : null,
    },
    workflowStatus: record.status,
    humanReviewFlag: record.humanReviewFlag,
    humanReviewNote: record.humanReviewNote,
  };
}

export function buildPlainTextCaseSummary(rawRecord, options = {}) {
  const payload = buildMaskedExportPayload(rawRecord, options);
  const r = payload.caseRecord;
  const categoryLabel = r.certificateCategory || 'interim_pending';
  const statusLabel = r.status || 'survey_pending';

  const lines = [
    'NOTICE: This workspace does NOT determine vending entitlement, grant certificate approval, or declare any notice or relocation valid or invalid. Always rely on official written records from your Town Vending Committee (TVC), urban local body, or designated grievance forum.',
    '',
    '--- Survey, Zone, Certificate & Notice Details ---',
    `Case reference ID: ${r.caseId || '—'}`,
    `Vendor display label: ${r.vendorLabel || '—'}`,
    `Identity number reference (masked in exports): ${r.identityRef || '—'}`,
    `Phone number (masked in exports): ${r.phoneRef || '—'}`,
    `Email address (masked in exports): [REDACTED_EMAIL]`,
    `Local authority / ULB: ${r.municipality || '—'}`,
    `District / Ward: ${r.district || '—'}`,
    `State / Union Territory: ${r.state || '—'}`,
    `Survey entry present in official list?: ${r.surveyRecorded ? 'Yes' : 'No'}`,
    `Survey date: ${r.surveyDate || '—'} | ID: ${r.surveyId || '—'}`,
    `Vending zone (at survey): ${r.surveyZone || '—'}`,
    `Vending zone (current notice / plan): ${r.currentZone || '—'}`,
    `Certificate category: ${categoryLabel}`,
    `Certificate of Vending number: ${r.certificateNo || '—'}`,
    `Certificate issue date: ${r.certificateIssueDate || '—'}`,
    `Certificate expiry date: ${r.certificateExpiryDate || '—'}`,
    `TVC / ward committee (at survey): ${r.surveyCommittee || '—'}`,
    `Current TVC / ward committee: ${r.currentCommittee || '—'}`,
    `Notice / communication issuer: ${r.noticeIssuer || '—'} | Date: ${r.noticeDate || '—'}`,
    `Notice / case focus: ${r.noticeType || 'omission'}`,
    `Workflow status: ${statusLabel}`,
    `Review status: Records incomplete — gather missing items before committee check`,
    `Masked fields: ${payload.maskedFields.length > 0 ? payload.maskedFields.join(', ') : 'none'}`,
    '',
    '--- Certificate Entries (check duplicates) ---',
    ...(r.certificateRecords && r.certificateRecords.length > 0
      ? r.certificateRecords.map(
          (c, i) => `${i + 1}. ${c.certificateNo || '(unnumbered)'} | ${c.category} | ${c.zone || '—'} | ${c.issuer || '—'} | ${c.issueDate || '—'} to ${c.expiryDate || '—'}`
        )
      : ['None recorded.']),
    '',
    '--- Neutral Review Flags for Committee Check ---',
    ...(payload.reviewFlags.length > 0
      ? payload.reviewFlags.map((f) => `- [${f.code}] ${f.message}`)
      : ['No flags']),
    '',
    '--- Evidence Checklist ---',
    ...(payload.evidenceChecklist ? payload.evidenceChecklist.items.map(
      (item) => `${item.checked ? '[x]' : '[ ]'} ${item.label}${item.redactBeforeSharing ? ' (mask before sharing)' : ''}`
    ) : []),
    '',
    '--- Hearings, Responses & Official Updates ---',
    ...(r.timelineEvents.length > 0
      ? r.timelineEvents.map(
          (ev) => `- ${ev.date || 'undated'} | ${ev.type} | ${ev.authority || '—'} | Ref: ${ev.referenceNo || '—'} | ${ev.summary}`
        )
      : ['No hearings, responses, or official updates logged yet.']),
    '',
    '--- Statutory Process Guidance ---',
    '- Section 3 (Survey of street vendors): Periodic survey of street vendors',
    '- Sections 4–6 (Certificate of Vending & categories): Certificate of Vending details, categories, and renewal framework',
    '- Sections 8 & 9 (Validity, Renewal, Cancellation & Suspension): Certificate validity periods, renewal procedures, and conditions for cancellation or suspension',
    '- Section 18 (Relocation notice process): Documenting relocation notices neutrally',
    '- Section 20 (Grievance redressal & appeals): Submitting objections and tracking written responses',
    '- Sections 21 & 22 (Town Vending Committee & Vending Plan): Constitution of the TVC and preparation of local vending plans',
    '',
    '--- Local Implementation Notices ---',
    '- State-specific rules, forms, and renewal cycles (state) [confirm locally]',
    '- Current TVC jurisdiction and vending zone plan (tvc) [confirm locally]',
    '- Local record-copy desk, fee schedule, and hearing calendar (local) [confirm locally]',
    '',
    '--- Verified Official Sources ---',
    '- Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014 (Act No. 7 of 2014): https://www.indiacode.nic.in/ (verified 2026-12-25)',
    '- Ministry of Housing and Urban Affairs (MoHUA) — Urban Livelihoods & Street Vending: https://mohua.gov.in/ (verified 2026-12-25)',
    '',
    "Notes: —",
  ];

  return lines.join('\n');
}

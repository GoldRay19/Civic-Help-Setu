/**
 * Pure domain engine for the Public Street Vendor Survey Objection and
 * Certificate Renewal Case Workspace (#5480).
 *
 * Non-determination guarantee:
 *  - Every review flag and summary is strictly informational/procedural.
 *  - This engine never determines vending entitlement, never approves/rejects
 *    renewals, and never declares a relocation or notice valid or invalid.
 */

import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  CERTIFICATE_CATEGORIES,
  RENEWAL_OBJECTION_STATUSES,
  STATUTORY_GUIDANCE,
  LOCAL_IMPLEMENTATION_TEMPLATES,
  SURVEY_RECORD_COPY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  VERIFIED_SOURCES,
  UI_COPY,
  SUPPORTED_WORKSPACE_LANGUAGES,
} from './catalog.js';
import { maskCaseForExport } from './privacy.js';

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

export function resolveLanguage(lang) {
  return SUPPORTED_WORKSPACE_LANGUAGES.includes(lang) ? lang : 'en';
}

export function getUiCopy(lang = 'en') {
  return UI_COPY[resolveLanguage(lang)] || UI_COPY.en;
}

export function createEmptyCaseRecord() {
  return {
    caseId: '',
    vendorLabel: '',
    identityRef: '',
    bankAccountRef: '',
    ifscRef: '',
    upiRef: '',
    phoneRef: '',
    emailRef: '',
    surveyRecorded: false,
    surveyDate: '',
    surveyId: '',
    surveyZone: '',
    currentZone: '',
    certificateCategory: 'interim_pending',
    municipality: '',
    surveyCommittee: '',
    currentCommittee: '',
    noticeIssuer: '',
    noticeDate: '',
    noticeType: 'omission',
    status: 'not_started',
    renewalSubmittedDate: '',
    renewalTargetDays: 30,
    caseNotes: '',
    certificateRecords: [],
    localNotices: [],
    checkedEvidenceIds: [],
    timelineEvents: [],
  };
}

export function normalizeCaseRecord(input = {}) {
  const base = createEmptyCaseRecord();
  const targetDaysRaw = Number(input.renewalTargetDays);
  const renewalTargetDays =
    Number.isFinite(targetDaysRaw) && targetDaysRaw >= 1 && targetDaysRaw <= 365
      ? Math.round(targetDaysRaw)
      : base.renewalTargetDays;

  const certificateRecords = Array.isArray(input.certificateRecords)
    ? input.certificateRecords.map((c, idx) => ({
        id: String(c?.id || `cert-${idx + 1}`),
        certificateNo: String(c?.certificateNo ?? '').trim(),
        category: String(c?.category || 'interim_pending'),
        zone: String(c?.zone ?? '').trim(),
        issuer: String(c?.issuer ?? '').trim(),
        issueDate: String(c?.issueDate ?? '').trim(),
        expiryDate: String(c?.expiryDate ?? '').trim(),
      }))
    : [];

  const localNotices = Array.isArray(input.localNotices)
    ? input.localNotices.map((n, idx) => ({
        id: String(n?.id || `ln-${idx + 1}`),
        title: String(n?.title ?? '').trim(),
        issuer: String(n?.issuer ?? '').trim(),
        publicationDate: String(n?.publicationDate ?? '').trim(),
        summary: String(n?.summary ?? '').trim(),
      }))
    : [];

  const timelineEvents = Array.isArray(input.timelineEvents)
    ? input.timelineEvents
        .map((e, idx) => ({
          id: String(e?.id || `ev-${idx + 1}`),
          date: String(e?.date ?? '').trim(),
          type: String(e?.type || 'official_update'),
          authority: String(e?.authority ?? '').trim(),
          referenceNo: String(e?.referenceNo ?? '').trim(),
          summary: String(e?.summary ?? '').trim(),
        }))
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    : [];

  const checkedEvidenceIds = Array.isArray(input.checkedEvidenceIds)
    ? Array.from(new Set(input.checkedEvidenceIds.map((id) => String(id).trim()).filter(Boolean)))
    : [];

  return {
    ...base,
    caseId: String(input.caseId ?? '').trim(),
    vendorLabel: String(input.vendorLabel ?? '').trim(),
    identityRef: String(input.identityRef ?? '').trim(),
    bankAccountRef: String(input.bankAccountRef ?? '').trim(),
    ifscRef: String(input.ifscRef ?? '').trim(),
    upiRef: String(input.upiRef ?? '').trim(),
    phoneRef: String(input.phoneRef ?? '').trim(),
    emailRef: String(input.emailRef ?? '').trim(),
    surveyRecorded: Boolean(input.surveyRecorded),
    surveyDate: String(input.surveyDate ?? '').trim(),
    surveyId: String(input.surveyId ?? '').trim(),
    surveyZone: String(input.surveyZone ?? '').trim(),
    currentZone: String(input.currentZone ?? '').trim(),
    certificateCategory: String(input.certificateCategory || 'interim_pending'),
    municipality: String(input.municipality ?? '').trim(),
    surveyCommittee: String(input.surveyCommittee ?? '').trim(),
    currentCommittee: String(input.currentCommittee ?? '').trim(),
    noticeIssuer: String(input.noticeIssuer ?? '').trim(),
    noticeDate: String(input.noticeDate ?? '').trim(),
    noticeType: String(input.noticeType || 'omission'),
    status: String(input.status || 'not_started'),
    renewalSubmittedDate: String(input.renewalSubmittedDate ?? '').trim(),
    renewalTargetDays,
    caseNotes: String(input.caseNotes ?? '').trim(),
    certificateRecords,
    localNotices,
    checkedEvidenceIds,
    timelineEvents,
  };
}

/**
 * Detects neutral procedural flags for committee/TVC verification.
 * Never determines entitlement or declares notices/relocations invalid.
 */
export function detectCaseReviewFlags(rawRecord, options = {}) {
  const record = normalizeCaseRecord(rawRecord);
  const referenceDate = options.referenceDate || LAST_VERIFIED_DATE;
  const refMs = parseDateMs(referenceDate) ?? Date.parse(`${LAST_VERIFIED_DATE}T00:00:00Z`);
  const flags = [];

  // 1. Missing survey entry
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

  // 2. Duplicate or overlapping certificates
  const certNoCounts = new Map();
  record.certificateRecords.forEach((cert) => {
    const key = normalizeToken(cert.certificateNo);
    if (!key) return;
    certNoCounts.set(key, (certNoCounts.get(key) || 0) + 1);
  });
  const duplicateNumbers = Array.from(certNoCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([key]) => key);

  const distinctCategories = new Set(
    record.certificateRecords.map((c) => normalizeToken(c.category)).filter(Boolean)
  );
  const hasMultipleOverlappingCerts =
    record.certificateRecords.length > 1 && (duplicateNumbers.length > 0 || distinctCategories.size > 1);

  if (duplicateNumbers.length > 0 || hasMultipleOverlappingCerts) {
    flags.push({
      code: 'duplicate_certificate',
      severity: 'attention',
      checklistGroup: 'duplicate_certificate',
      detail:
        duplicateNumbers.length > 0
          ? `Repeated certificate number detected (${duplicateNumbers.join(', ')}). Submit all copies for master register reconciliation.`
          : `${record.certificateRecords.length} certificate entries recorded with differing categories; request register confirmation.`,
    });
  }

  // 3. Vending zone revisions across survey, notice, and certificates
  const zoneSet = new Set();
  if (normalizeToken(record.surveyZone)) zoneSet.add(normalizeToken(record.surveyZone));
  if (normalizeToken(record.currentZone)) zoneSet.add(normalizeToken(record.currentZone));
  record.certificateRecords.forEach((cert) => {
    if (normalizeToken(cert.zone)) zoneSet.add(normalizeToken(cert.zone));
  });
  if (zoneSet.size > 1) {
    flags.push({
      code: 'zone_revision',
      severity: 'attention',
      checklistGroup: 'relocation_notice',
      detail: `Multiple vending zone labels appear across survey, certificate, and current notice records (${zoneSet.size} distinct values).`,
    });
  }

  // 4. Renewal delay / pending past target response window or certificate expiry
  const submittedMs = parseDateMs(record.renewalSubmittedDate);
  const hasResponseAfterSubmission =
    submittedMs !== null &&
    record.timelineEvents.some((ev) => {
      const evMs = parseDateMs(ev.date);
      return (
        evMs !== null &&
        evMs >= submittedMs &&
        (ev.type === 'authority_response' || ev.type === 'official_update')
      );
    });

  let delayDetail = null;
  if (submittedMs !== null && !hasResponseAfterSubmission) {
    const elapsedDays = Math.floor((refMs - submittedMs) / 86400000);
    if (elapsedDays > record.renewalTargetDays) {
      delayDetail = `Renewal submitted ${elapsedDays} days ago, beyond the configured ${record.renewalTargetDays}-day local follow-up window without a logged written response.`;
    }
  }
  if (!delayDetail) {
    const expiredCert = record.certificateRecords.find((cert) => {
      const expMs = parseDateMs(cert.expiryDate);
      return expMs !== null && expMs < refMs;
    });
    if (expiredCert && record.status !== 'closed_for_record') {
      delayDetail = `Certificate ${expiredCert.certificateNo || '(unnumbered)'} shows expiry date ${expiredCert.expiryDate}. Verify renewal status with the current local authority.`;
    }
  }
  if (delayDetail) {
    flags.push({
      code: 'renewal_delay',
      severity: 'attention',
      checklistGroup: 'renewal_delay',
      detail: delayDetail,
    });
  }

  // 5. Changed committee / ward jurisdiction
  const surveyComm = normalizeToken(record.surveyCommittee);
  const currentComm = normalizeToken(record.currentCommittee);
  if (surveyComm && currentComm && surveyComm !== currentComm) {
    flags.push({
      code: 'changed_committee_jurisdiction',
      severity: 'attention',
      checklistGroup: 'jurisdiction_change',
      detail: `Committee changed from "${record.surveyCommittee}" to "${record.currentCommittee}". Verify file transfer and current submission desk.`,
    });
  } else if (
    record.noticeType === 'jurisdiction_change' &&
    !flags.some((f) => f.code === 'changed_committee_jurisdiction')
  ) {
    flags.push({
      code: 'changed_committee_jurisdiction',
      severity: 'info',
      checklistGroup: 'jurisdiction_change',
      detail: 'Jurisdiction change focus selected; record both prior and current TVC references.',
    });
  }

  // 6. Relocation notice logged (strictly neutral)
  if (record.noticeType === 'relocation_notice') {
    flags.push({
      code: 'relocation_notice_logged',
      severity: 'info',
      checklistGroup: 'relocation_notice',
      detail: 'Relocation notice is logged for record organization and committee representation.',
    });
  }

  // 7. Unverified local notice missing issuer or publication date
  const incompleteNotice = record.localNotices.find(
    (n) => (n.title || n.summary) && (!n.issuer || !n.publicationDate)
  );
  if (incompleteNotice) {
    flags.push({
      code: 'unverified_local_notice',
      severity: 'info',
      checklistGroup: 'common',
      detail: `Local notice "${incompleteNotice.title || 'Untitled'}" is missing issuer or publication date.`,
    });
  }

  return flags;
}

export function buildEvidenceChecklist(rawRecord, flags = []) {
  const record = normalizeCaseRecord(rawRecord);
  const checkedSet = new Set(record.checkedEvidenceIds);

  const activeGroups = new Set(['common', record.noticeType]);
  flags.forEach((flag) => {
    if (flag.checklistGroup) activeGroups.add(flag.checklistGroup);
  });

  const items = EVIDENCE_CHECKLIST_ITEMS.filter((item) => activeGroups.has(item.group)).map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));

  const completedCount = items.filter((item) => item.checked).length;
  return {
    items,
    totalCount: items.length,
    completedCount,
    activeGroups: Array.from(activeGroups),
  };
}

export function buildCaseAssessment(rawRecord, options = {}) {
  const record = normalizeCaseRecord(rawRecord);
  const lang = resolveLanguage(options.language);
  const copy = getUiCopy(lang);
  const flags = detectCaseReviewFlags(record, options);
  const checklist = buildEvidenceChecklist(record, flags);

  let reviewStatus = 'records_organized';
  if (
    ['survey_copy_requested', 'hearing_scheduled', 'awaiting_response', 'updated_by_notice'].includes(
      record.status
    )
  ) {
    reviewStatus = 'follow_up_tracking';
  } else if (flags.some((f) => f.code === 'missing_survey_entry' || f.code === 'unverified_local_notice')) {
    reviewStatus = 'needs_records';
  } else if (flags.length > 0 || record.status === 'objection_filed' || record.status === 'renewal_submitted') {
    reviewStatus = 'pending_committee_review';
  }

  return {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    catalogVersion: WORKSPACE_CATALOG_VERSION,
    lastVerifiedDate: LAST_VERIFIED_DATE,
    language: lang,
    reviewStatus,
    reviewStatusLabel: copy.statusSummaries[reviewStatus],
    nonDeterminationNotice: copy.disclaimerBody,
    flags: flags.map((flag) => ({
      ...flag,
      message: copy.flagMessages[flag.code] || flag.detail,
    })),
    checklist,
    statutoryGuidance: STATUTORY_GUIDANCE,
    localImplementationNotices: [
      ...LOCAL_IMPLEMENTATION_TEMPLATES,
      ...record.localNotices.map((n) => ({
        ...n,
        layer: 'local_implementation',
        authorityScope: n.issuer || 'Local notice (verify issuer)',
        lastVerifiedDate: n.publicationDate || null,
      })),
    ],
    surveyRecordCopySteps: SURVEY_RECORD_COPY_STEPS,
    verifiedSources: VERIFIED_SOURCES,
    timelineSummary: {
      totalEvents: record.timelineEvents.length,
      hearingCount: record.timelineEvents.filter((e) => e.type === 'hearing').length,
      responseCount: record.timelineEvents.filter((e) => e.type === 'authority_response').length,
      latestEvent:
        record.timelineEvents.length > 0
          ? record.timelineEvents[record.timelineEvents.length - 1]
          : null,
    },
  };
}

export function buildMaskedExportPayload(rawRecord, options = {}) {
  const assessment = buildCaseAssessment(rawRecord, options);
  const { sanitizedRecord, maskedFields } = maskCaseForExport(normalizeCaseRecord(rawRecord));
  const exportedAt = options.exportedAt || new Date().toISOString();

  return {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    catalogVersion: WORKSPACE_CATALOG_VERSION,
    lastVerifiedDate: LAST_VERIFIED_DATE,
    exportedAt,
    language: assessment.language,
    nonDeterminationNotice: assessment.nonDeterminationNotice,
    reviewStatus: assessment.reviewStatus,
    reviewStatusLabel: assessment.reviewStatusLabel,
    maskedFields,
    caseRecord: sanitizedRecord,
    reviewFlags: assessment.flags,
    evidenceChecklist: assessment.checklist,
    statutoryProcessGuidance: assessment.statutoryGuidance,
    localImplementationNotices: assessment.localImplementationNotices,
    surveyRecordCopySteps: assessment.surveyRecordCopySteps,
    verifiedSources: assessment.verifiedSources,
  };
}

export function buildPlainTextCaseSummary(rawRecord, options = {}) {
  const payload = buildMaskedExportPayload(rawRecord, options);
  const copy = getUiCopy(payload.language);
  const r = payload.caseRecord;

  const categoryLabel =
    CERTIFICATE_CATEGORIES.find((c) => c.id === r.certificateCategory)?.label || r.certificateCategory;
  const statusLabel =
    RENEWAL_OBJECTION_STATUSES.find((s) => s.id === r.status)?.label || r.status;

  const lines = [
    copy.printHeading,
    `Schema: ${payload.schemaVersion} | Catalog: ${payload.catalogVersion} | Verified: ${payload.lastVerifiedDate}`,
    `Exported: ${payload.exportedAt}`,
    '',
    `NOTICE: ${payload.nonDeterminationNotice}`,
    '',
    `--- ${copy.sections.surveyAndNotice} ---`,
    `${copy.labels.caseId}: ${r.caseId || '—'}`,
    `${copy.labels.vendorLabel}: ${r.vendorLabel || '—'}`,
    `${copy.labels.identityRef}: ${r.identityRef || '—'}`,
    `${copy.labels.bankAccountRef}: ${r.bankAccountRef || '—'}`,
    `${copy.labels.ifscRef}: ${r.ifscRef || '—'}`,
    `${copy.labels.upiRef}: ${r.upiRef || '—'}`,
    `${copy.labels.phoneRef}: ${r.phoneRef || '—'}`,
    `${copy.labels.emailRef}: ${r.emailRef || '—'}`,
    `${copy.labels.municipality}: ${r.municipality || '—'}`,
    `${copy.labels.surveyRecorded}: ${r.surveyRecorded ? 'Yes' : 'No'}`,
    `${copy.labels.surveyDate}: ${r.surveyDate || '—'} | ID: ${r.surveyId || '—'}`,
    `${copy.labels.surveyZone}: ${r.surveyZone || '—'}`,
    `${copy.labels.currentZone}: ${r.currentZone || '—'}`,
    `${copy.labels.certificateCategory}: ${categoryLabel}`,
    `${copy.labels.surveyCommittee}: ${r.surveyCommittee || '—'}`,
    `${copy.labels.currentCommittee}: ${r.currentCommittee || '—'}`,
    `${copy.labels.noticeIssuer}: ${r.noticeIssuer || '—'} | Date: ${r.noticeDate || '—'}`,
    `${copy.labels.status}: ${statusLabel}`,
    `${copy.badges.neutralStatus}: ${payload.reviewStatusLabel}`,
    `Masked fields: ${payload.maskedFields.length > 0 ? payload.maskedFields.join(', ') : 'none'}`,
    '',
    `--- ${copy.sections.certificates} (${r.certificateRecords.length}) ---`,
    ...(r.certificateRecords.length > 0
      ? r.certificateRecords.map(
          (c, i) =>
            `${i + 1}. ${c.certificateNo || '(unnumbered)'} | ${c.category} | ${c.zone || '—'} | ${c.issuer || '—'} | ${c.issueDate || '—'} to ${c.expiryDate || '—'}`
        )
      : ['None recorded.']),
    '',
    `--- ${copy.sections.flags} ---`,
    ...(payload.reviewFlags.length > 0
      ? payload.reviewFlags.map((f) => `- [${f.code}] ${f.message}`)
      : [copy.noFlags]),
    '',
    `--- ${copy.sections.checklist} (${payload.evidenceChecklist.completedCount}/${payload.evidenceChecklist.totalCount}) ---`,
    ...payload.evidenceChecklist.items.map(
      (item) => `${item.checked ? '[x]' : '[ ]'} ${item.label}${item.redactBeforeSharing ? ' (mask before sharing)' : ''}`
    ),
    '',
    `--- ${copy.sections.timeline} (${r.timelineEvents.length}) ---`,
    ...(r.timelineEvents.length > 0
      ? r.timelineEvents.map(
          (ev) => `- ${ev.date || 'undated'} | ${ev.type} | ${ev.authority || '—'} | Ref: ${ev.referenceNo || '—'} | ${ev.summary}`
        )
      : [copy.emptyTimeline]),
    '',
    `--- ${copy.sections.statutory} ---`,
    ...payload.statutoryProcessGuidance.map((s) => `- ${s.sectionRef}: ${s.title}`),
    '',
    `--- ${copy.sections.localNotices} ---`,
    ...payload.localImplementationNotices.map(
      (n) => `- ${n.title} (${n.authorityScope || 'local'}) [${n.publicationDate || 'verify date locally'}]`
    ),
    '',
    `--- ${copy.sections.sources} ---`,
    ...payload.verifiedSources.map((src) => `- ${src.title}: ${src.url} (verified ${src.lastVerifiedDate})`),
    '',
    `Notes: ${r.caseNotes || '—'}`,
  ];

  return lines.join('\n');
}

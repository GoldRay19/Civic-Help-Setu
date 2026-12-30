/**
 * @file engine.js
 * @description Pure domain logic for freshness evaluation, strict cascading
 * jurisdiction filtering, search/facet/sort/pagination, version comparison,
 * accessible visual summaries, multi-step workflow validation, auditable status
 * transitions, duplicate detection, and role-aware admin review (#5795).
 */

import { formatVerificationDate } from '../../services/sourceVerificationService.js';
import { roleOf } from '../../services/accessControl.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  WORKFLOW_STATUS_TRANSITIONS,
  buildJurisdictionKey,
  detectAuthorityMixing,
  parseStrictIsoDate,
  validatePublicSubmission,
} from './schema.js';
import {
  containsSensitiveData,
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  neutralizeCsvCell,
  redactHostelText,
  stripForbiddenKeys,
  validateMaskedReferenceCode,
} from './privacy.js';
import { HOSTEL_RECORDS, RESPONSIBLE_OFFICES, SOURCE_DOCUMENTS } from './catalog.js';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function formatDisplayDate(dateStr) {
  if (!dateStr) return 'Unavailable';
  return formatVerificationDate(dateStr) || 'Unavailable';
}

/**
 * Computes effective freshness status. Explicit flags (conflicting, incomplete,
 * unavailable, withdrawn, superseded) always take precedence over date age.
 */
export function evaluateFreshness(
  lastVerifiedDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  explicitStatus = '',
) {
  const overrideStatuses = new Set([
    'conflicting',
    'incomplete',
    'unavailable',
    'withdrawn',
    'superseded',
  ]);
  if (overrideStatuses.has(explicitStatus)) {
    return {
      status: explicitStatus,
      ageDays: computeAgeDays(lastVerifiedDate, referenceDate),
      isOverridden: true,
    };
  }

  const ageDays = computeAgeDays(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return { status: 'unavailable', ageDays: null, isOverridden: false };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.currentMaxDays) {
    return { status: 'verified_current', ageDays, isOverridden: false };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingMaxDays) {
    return { status: 'aging', ageDays, isOverridden: false };
  }
  return { status: 'stale', ageDays, isOverridden: false };
}

function computeAgeDays(dateStr, referenceDateStr) {
  const date = parseStrictIsoDate(dateStr);
  const ref = parseStrictIsoDate(referenceDateStr);
  if (!date || !ref) return null;
  const diff = Math.floor((ref.getTime() - date.getTime()) / MS_PER_DAY);
  return Math.max(0, diff);
}

/**
 * Hydrates catalog records with computed freshness, office info, and linked documents.
 */
export function buildEnrichedRecords({
  records = HOSTEL_RECORDS,
  offices = RESPONSIBLE_OFFICES,
  documents = SOURCE_DOCUMENTS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const officeMap = new Map(offices.map((o) => [o.officeId, o]));
  const docMap = new Map(documents.map((d) => [d.documentId, d]));

  return records.map((rec) => {
    const freshness = evaluateFreshness(rec.lastVerifiedDate, referenceDate, rec.explicitDataStatus);
    const linkedDocs = (rec.sourceDocumentIds || [])
      .map((id) => docMap.get(id))
      .filter(Boolean);
    const findingCategories = Array.from(
      new Set((rec.inspectionFindings || []).map((f) => f.category).filter(Boolean)),
    );
    const actionStages = Array.from(
      new Set((rec.inspectionFindings || []).map((f) => f.actionStage).filter(Boolean)),
    );
    return {
      ...rec,
      effectiveStatus: freshness.status,
      ageDays: freshness.ageDays,
      office: officeMap.get(rec.responsibleOfficeId) || null,
      linkedDocuments: linkedDocs,
      findingCategories,
      actionStages,
    };
  });
}

/**
 * Returns strict cascading dropdown options so State → District → Municipality → Authority
 * selections never mix unrelated jurisdictions.
 */
export function getCascadingFilterOptions(records = [], selection = {}) {
  const statesMap = new Map();
  for (const r of records) {
    if (!statesMap.has(r.stateCode)) {
      statesMap.set(r.stateCode, r.stateName);
    }
  }
  const states = Array.from(statesMap.entries())
    .map(([code, name]) => ({ value: code, label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const byState = selection.stateCode
    ? records.filter((r) => r.stateCode === selection.stateCode)
    : records;

  const districts = Array.from(new Set(byState.map((r) => r.district)))
    .sort((a, b) => a.localeCompare(b));

  const byDistrict = selection.district
    ? byState.filter((r) => r.district === selection.district)
    : byState;

  const municipalities = Array.from(new Set(byDistrict.map((r) => r.municipalityOrBlock)))
    .sort((a, b) => a.localeCompare(b));

  const byMuni = selection.municipalityOrBlock
    ? byDistrict.filter((r) => r.municipalityOrBlock === selection.municipalityOrBlock)
    : byDistrict;

  const authorityMap = new Map();
  for (const r of byMuni) {
    if (!authorityMap.has(r.authorityId)) {
      authorityMap.set(r.authorityId, r.authorityName);
    }
  }
  const authorities = Array.from(authorityMap.entries())
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return { states, districts, municipalities, authorities };
}

/**
 * Filters and sorts hostel safeguarding records, detecting any cross-authority mixing.
 */
export function filterAndSortRecords(records = [], filters = {}) {
  const query = sanitizePlainText(filters.query || '', { max: 120, multiline: false }).toLowerCase();
  const sortBy = filters.sortBy || 'freshness';

  const filtered = records.filter((rec) => {
    if (filters.stateCode && rec.stateCode !== filters.stateCode) return false;
    if (filters.district && rec.district !== filters.district) return false;
    if (filters.municipalityOrBlock && rec.municipalityOrBlock !== filters.municipalityOrBlock) return false;
    if (filters.authorityId && rec.authorityId !== filters.authorityId) return false;
    if (filters.hostelCategory && rec.hostelCategory !== filters.hostelCategory) return false;
    if (filters.dataStatus && rec.effectiveStatus !== filters.dataStatus) return false;
    if (filters.dataOrigin && rec.dataOrigin !== filters.dataOrigin) return false;
    if (filters.findingCategory && !(rec.findingCategories || []).includes(filters.findingCategory)) return false;
    if (filters.actionStage && !(rec.actionStages || []).includes(filters.actionStage)) return false;

    if (query) {
      const haystack = [
        rec.title,
        rec.maskedFacilityCode,
        rec.stateName,
        rec.district,
        rec.municipalityOrBlock,
        rec.authorityName,
        rec.office?.officeName || '',
        rec.escalationNote || '',
        ...(rec.inspectionFindings || []).map((f) => `${f.category} ${f.summary}`),
        ...(rec.linkedDocuments || []).map((d) => `${d.title} ${d.version}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const statusRank = {
    conflicting: 1,
    stale: 2,
    withdrawn: 3,
    incomplete: 4,
    unavailable: 5,
    aging: 6,
    superseded: 7,
    verified_current: 8,
  };

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'title_asc') return a.title.localeCompare(b.title);
    if (sortBy === 'verified_desc') {
      return String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
    }
    if (sortBy === 'verified_asc') {
      return String(a.lastVerifiedDate || '9999-12-31').localeCompare(String(b.lastVerifiedDate || '9999-12-31'));
    }
    if (sortBy === 'open_findings_desc') {
      const aVal = typeof a.openFindingsCount === 'number' ? a.openFindingsCount : -1;
      const bVal = typeof b.openFindingsCount === 'number' ? b.openFindingsCount : -1;
      return bVal - aVal;
    }
    if (sortBy === 'publication_desc') {
      return String(b.publicationDate || '').localeCompare(String(a.publicationDate || ''));
    }
    // Default: surface risk/quality warnings first so residents spot caveats immediately.
    const rankDiff = (statusRank[a.effectiveStatus] || 99) - (statusRank[b.effectiveStatus] || 99);
    if (rankDiff !== 0) return rankDiff;
    return a.title.localeCompare(b.title);
  });

  return {
    records: sorted,
    mixing: detectAuthorityMixing(sorted),
  };
}

/**
 * Deterministic pagination slice helper.
 */
export function paginateItems(items = [], page = 1, pageSize = 4) {
  const safePageSize = Math.max(1, Number(pageSize) || 4);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const start = (currentPage - 1) * safePageSize;
  return {
    items: items.slice(start, start + safePageSize),
    currentPage,
    totalPages,
    totalItems,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: Math.min(totalItems, start + safePageSize),
  };
}

/**
 * Compares two source document versions field-by-field for transparent provenance.
 */
export function compareDocumentVersions(docA, docB) {
  if (!docA || !docB) return [];
  const fields = [
    { key: 'title', label: 'Title' },
    { key: 'version', label: 'Version' },
    { key: 'lifecycleStatus', label: 'Lifecycle Status' },
    { key: 'publicationDate', label: 'Publication Date' },
    { key: 'effectiveDate', label: 'Effective Date' },
    { key: 'lastVerifiedDate', label: 'Last Verified Date' },
    { key: 'safeguardingScope', label: 'Safeguarding Scope' },
    { key: 'keyProvisions', label: 'Key Provisions' },
    { key: 'withdrawnReason', label: 'Withdrawal Reason' },
    { key: 'sourceUrl', label: 'Official Source URL' },
  ];

  return fields.map(({ key, label }) => {
    const valA = docA[key] === null || docA[key] === undefined || docA[key] === '' ? 'Unavailable' : String(docA[key]);
    const valB = docB[key] === null || docB[key] === undefined || docB[key] === '' ? 'Unavailable' : String(docB[key]);
    return {
      key,
      label,
      valueA: valA,
      valueB: valB,
      changed: valA !== valB,
    };
  });
}

/**
 * Aggregates accessible visual summary counts without ever converting null counts to 0.
 */
export function buildVisualSummary(records = []) {
  const byStatus = {};
  const byFindingCategory = {};
  const byActionStage = {};
  let publishedOpenFindingsTotal = 0;
  let publishedClosedActionsTotal = 0;
  let recordsWithUnavailableCounts = 0;

  for (const rec of records) {
    const status = rec.effectiveStatus || rec.explicitDataStatus || 'unavailable';
    byStatus[status] = (byStatus[status] || 0) + 1;

    if (typeof rec.openFindingsCount === 'number' && typeof rec.closedActionsCount === 'number') {
      publishedOpenFindingsTotal += rec.openFindingsCount;
      publishedClosedActionsTotal += rec.closedActionsCount;
    } else {
      recordsWithUnavailableCounts += 1;
    }

    for (const f of rec.inspectionFindings || []) {
      const cat = f.category || 'unavailable';
      byFindingCategory[cat] = (byFindingCategory[cat] || 0) + 1;
      const stage = f.actionStage || 'unavailable';
      byActionStage[stage] = (byActionStage[stage] || 0) + 1;
    }
  }

  return {
    totalRecords: records.length,
    publishedOpenFindingsTotal,
    publishedClosedActionsTotal,
    recordsWithUnavailableCounts,
    byStatus: Object.entries(byStatus)
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count),
    byFindingCategory: Object.entries(byFindingCategory)
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count),
    byActionStage: Object.entries(byActionStage)
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count),
  };
}

/**
 * Validates one step (or all steps) of the 5-step citizen preparation workflow.
 */
export function validateWorkflowStep(draft, step) {
  const errors = {};
  const d = draft || {};

  if (step === 1 || step === 'all') {
    if (!d.stateCode) errors.stateCode = 'Select a State or UT.';
    if (!d.district || !String(d.district).trim()) errors.district = 'Enter or select a district.';
    if (!d.authorityId) errors.authorityId = 'Select the responsible oversight authority.';
    const codeCheck = validateMaskedReferenceCode(d.maskedFacilityCode, { required: true });
    if (!codeCheck.valid) errors.maskedFacilityCode = codeCheck.error;
  }

  if (step === 2 || step === 'all') {
    if (!d.findingCategory) errors.findingCategory = 'Select a finding category.';
    if (!d.issueDate || !parseStrictIsoDate(d.issueDate)) {
      errors.issueDate = 'Enter a valid observation date (YYYY-MM-DD).';
    }
    const summaryText = sanitizePlainText(d.factualSummary || '', { max: 1500 });
    if (summaryText.length < 20) {
      errors.factualSummary = 'Describe the factual issue in at least 20 characters (no personal names or IDs).';
    }
    if (containsSensitiveData(d.factualSummary)) {
      errors.factualSummarySensitive = 'Sensitive details detected and will be redacted before saving locally.';
    }
  }

  if (step === 3 || step === 'all') {
    if (d.officialSourceNote && String(d.officialSourceNote).trim().startsWith('http')) {
      if (!isOfficialGovHttpsUrl(d.officialSourceNote)) {
        errors.officialSourceNote = 'If entering a URL, use HTTPS on an official government/statutory domain.';
      }
    }
  }

  if (step === 4 || step === 'all') {
    if (!d.privacyConfirmed) {
      errors.privacyConfirmed = 'Confirm that you excluded real resident names, minor identities, Aadhaar, PAN, phone, and room numbers.';
    }
  }

  const blockingErrors = Object.entries(errors).filter(([k]) => k !== 'factualSummarySensitive');
  return {
    valid: blockingErrors.length === 0,
    errors,
  };
}

/**
 * Creates a privacy-scrubbed local follow-up record from a completed draft.
 * Never submits anything to a server or claims official government status.
 */
export function createLocalFollowUpNote(draft, { existingNotes = [], documents = SOURCE_DOCUMENTS } = {}) {
  const validation = validateWorkflowStep(draft, 'all');
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const codeCheck = validateMaskedReferenceCode(draft.maskedFacilityCode, { required: true });
  const scrubbedSummary = redactHostelText(draft.factualSummary, { max: 1500, multiline: true });
  const scrubbedExpected = redactHostelText(draft.correctiveActionExpected, { max: 600, multiline: true });
  const now = new Date().toISOString();
  const id = `LOCAL-HS-${String(existingNotes.length + 1).padStart(3, '0')}`;
  const validDocIds = (draft.linkedDocumentIds || []).filter((docId) =>
    documents.some((doc) => doc.documentId === docId),
  );

  const note = {
    id,
    officiallyConfirmed: false,
    status: 'prepared_locally',
    stateCode: draft.stateCode,
    district: redactHostelText(draft.district, { max: 80, multiline: false }).text,
    municipalityOrBlock: redactHostelText(draft.municipalityOrBlock, { max: 80, multiline: false }).text,
    jurisdictionKey: buildJurisdictionKey(draft.stateCode, draft.district, draft.municipalityOrBlock),
    authorityId: draft.authorityId,
    hostelCategory: draft.hostelCategory,
    maskedFacilityCode: codeCheck.value,
    findingCategory: draft.findingCategory,
    severity: draft.severity,
    issueDate: draft.issueDate,
    factualSummary: scrubbedSummary.text,
    correctiveActionExpected: scrubbedExpected.text,
    linkedDocumentIds: validDocIds,
    redactionApplied: scrubbedSummary.redacted || scrubbedExpected.redacted,
    createdAt: now,
    updatedAt: now,
    auditHistory: [
      {
        eventId: `${id}-evt-1`,
        timestamp: now,
        status: 'prepared_locally',
        sourceAttribution: 'Citizen local device draft (not government-verified)',
        summary: 'Prepared locally with privacy-by-design redaction check.',
      },
    ],
  };

  return { ok: true, record: note };
}

/**
 * Transitions a local follow-up note with strict allowed transitions and appends
 * an auditable source-attributed event.
 */
export function transitionLocalNoteStatus(record, nextStatus, { note = '' } = {}) {
  if (!record || typeof record !== 'object') {
    return { ok: false, error: 'Record not found.' };
  }
  const allowed = WORKFLOW_STATUS_TRANSITIONS[record.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition from "${record.status}" to "${nextStatus}".`,
    };
  }
  const now = new Date().toISOString();
  const scrubbedNote = redactHostelText(note, { max: 300, multiline: false }).text;
  const event = {
    eventId: `${record.id}-evt-${(record.auditHistory || []).length + 1}`,
    timestamp: now,
    status: nextStatus,
    sourceAttribution: 'Citizen local update (not live government status)',
    summary: scrubbedNote || `Local note status updated to ${nextStatus}.`,
  };
  return {
    ok: true,
    record: {
      ...record,
      status: nextStatus,
      updatedAt: now,
      auditHistory: [...(record.auditHistory || []), event],
    },
  };
}

/**
 * Generates CSV with spreadsheet formula neutralization and zero forbidden PII columns.
 */
export function buildSafeCsvExport(records = []) {
  const headers = [
    'recordId',
    'maskedFacilityCode',
    'title',
    'jurisdictionKey',
    'authorityName',
    'hostelCategory',
    'dataOrigin',
    'effectiveStatus',
    'publicationDate',
    'lastVerifiedDate',
    'openFindingsCount',
    'closedActionsCount',
  ];
  const lines = [headers.join(',')];
  for (const raw of records) {
    const rec = stripForbiddenKeys(raw);
    const values = [
      rec.recordId,
      rec.maskedFacilityCode,
      rec.title,
      rec.jurisdictionKey,
      rec.authorityName,
      rec.hostelCategory,
      rec.dataOrigin,
      rec.effectiveStatus || rec.explicitDataStatus,
      rec.publicationDate ?? 'Unavailable',
      rec.lastVerifiedDate ?? 'Unavailable',
      rec.openFindingsCount === null ? 'Unavailable' : rec.openFindingsCount,
      rec.closedActionsCount === null ? 'Unavailable' : rec.closedActionsCount,
    ];
    lines.push(values.map(neutralizeCsvCell).join(','));
  }
  return lines.join('\n');
}

/**
 * Builds a safe JSON export after stripping and verifying zero forbidden keys.
 */
export function buildSafeJsonExport(payload) {
  const stripped = stripForbiddenKeys(payload);
  const forbidden = findForbiddenKeys(stripped);
  if (forbidden.length > 0) {
    return {
      ok: false,
      error: `Export blocked: disallowed keys present (${forbidden.join(', ')}).`,
    };
  }
  return {
    ok: true,
    json: JSON.stringify(stripped, null, 2),
  };
}

/**
 * Generates a plain-text printable summary for a saved local follow-up note.
 */
export function buildPrintableNoteSummary(record) {
  if (!record) return '';
  const lines = [
    'CIVIC HELP SETU — LOCAL SAFEGUARDING FOLLOW-UP SUMMARY (NON-OFFICIAL)',
    'Notice: Prepared strictly on your device. Not filed with any government portal.',
    '------------------------------------------------------------------------',
    `Local Note ID: ${record.id}`,
    `Masked Facility Code: ${record.maskedFacilityCode}`,
    `Jurisdiction: ${record.jurisdictionKey}`,
    `Authority ID: ${record.authorityId}`,
    `Finding Category: ${record.findingCategory}`,
    `Observation Date: ${record.issueDate}`,
    `Current Local Status: ${record.status}`,
    '',
    'Factual Summary (Redacted):',
    record.factualSummary,
    '',
    'Expected Corrective Action / Verification Asked:',
    record.correctiveActionExpected || 'Not specified',
    '',
    'Linked Official Documents:',
    (record.linkedDocumentIds || []).length > 0 ? record.linkedDocumentIds.join(', ') : 'None linked',
    '',
    'Local Audit History:',
    ...(record.auditHistory || []).map(
      (evt) => `- [${evt.timestamp}] ${evt.status} (${evt.sourceAttribution}): ${evt.summary}`,
    ),
  ];
  return lines.join('\n');
}

/**
 * Detects duplicate proposals against official source documents and queued submissions.
 */
export function detectDuplicateSubmission(
  input,
  existingDocs = SOURCE_DOCUMENTS,
  existingSubmissions = [],
) {
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normTitle = norm(input.title);
  const normUrl = norm(input.sourceUrl);
  const normAuth = norm(input.authorityId);
  const normVer = norm(input.version);

  const matches = [];
  for (const doc of existingDocs) {
    if (
      norm(doc.title) === normTitle ||
      (normUrl && norm(doc.sourceUrl) === normUrl && norm(doc.version) === normVer) ||
      (norm(doc.authorityId) === normAuth && norm(doc.version) === normVer)
    ) {
      matches.push({ sourceType: 'catalog_document', id: doc.documentId, title: doc.title });
    }
  }
  for (const sub of existingSubmissions) {
    if (
      norm(sub.title) === normTitle ||
      (normUrl && norm(sub.sourceUrl) === normUrl && norm(sub.version) === normVer)
    ) {
      matches.push({ sourceType: 'queued_submission', id: sub.submissionId, title: sub.title });
    }
  }
  return {
    isDuplicate: matches.length > 0,
    matches,
  };
}

/**
 * Validates and queues a public-information update proposal locally (never publishes).
 */
export function buildPublicInfoSubmission(
  input,
  existingDocs = SOURCE_DOCUMENTS,
  existingSubmissions = [],
) {
  const validation = validatePublicSubmission(input, { isOfficialUrl: isOfficialGovHttpsUrl });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  if (containsSensitiveData(input.title) || containsSensitiveData(input.summary)) {
    return {
      ok: false,
      errors: [
        'Remove personal names, phone numbers, Aadhaar, PAN, emails, or room/roll numbers before queuing a public record proposal.',
      ],
    };
  }
  const duplicate = detectDuplicateSubmission(input, existingDocs, existingSubmissions);
  const now = new Date().toISOString();
  const submissionId = `PROP-HS-${String(existingSubmissions.length + 1).padStart(3, '0')}`;
  const submission = {
    submissionId,
    title: sanitizePlainText(input.title, { max: 160, multiline: false }),
    stateCode: String(input.stateCode).trim().toUpperCase(),
    authorityId: sanitizePlainText(input.authorityId, { max: 80, multiline: false }),
    version: sanitizePlainText(input.version, { max: 60, multiline: false }),
    publicationDate: input.publicationDate || null,
    sourceUrl: String(input.sourceUrl).trim(),
    changeType: input.changeType || 'correction',
    summary: sanitizePlainText(input.summary, { max: 1000, multiline: true }),
    reviewStatus: duplicate.isDuplicate ? 'duplicate_flagged' : 'pending_admin_review',
    duplicateMatches: duplicate.matches,
    submittedAt: now,
    reviewedAt: null,
    reviewNote: '',
    reviewerLabel: '',
  };
  return { ok: true, submission, duplicate };
}

/**
 * Role-aware administrative review action. Only actors where roleOf(actor) === 'admin'
 * (via shared accessControl.js) may approve, reject, or request corrections.
 */
export function reviewPublicInfoSubmission(
  submission,
  decision,
  { actor = null, rationale = '' } = {},
) {
  if (roleOf(actor) !== 'admin') {
    return {
      ok: false,
      error: 'Admin role required. Citizens and guests have read-only access to the review queue.',
    };
  }
  const allowedDecisions = ['approved_for_pr', 'needs_correction', 'rejected'];
  if (!allowedDecisions.includes(decision)) {
    return { ok: false, error: 'Unsupported review decision.' };
  }
  const cleanRationale = redactHostelText(rationale, { max: 500, multiline: true }).text;
  if (cleanRationale.length < 10) {
    return { ok: false, error: 'Enter a review rationale (at least 10 characters).' };
  }
  const now = new Date().toISOString();
  const reviewerLabel = sanitizePlainText(
    actor?.username || actor?.fullName || 'Authorized Admin',
    { max: 80, multiline: false },
  );
  const updatedSubmission = {
    ...submission,
    reviewStatus: decision,
    reviewedAt: now,
    reviewNote: cleanRationale,
    reviewerLabel,
  };
  const auditEvent = {
    eventId: `rev-${submission.submissionId}-${Date.now()}`,
    timestamp: now,
    submissionId: submission.submissionId,
    decision,
    reviewerLabel,
    rationale: cleanRationale,
    note: 'Local review decision recorded. Update catalog.js via PR for shared publication.',
  };
  return { ok: true, updatedSubmission, auditEvent };
}

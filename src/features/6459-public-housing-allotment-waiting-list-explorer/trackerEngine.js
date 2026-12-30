/**
 * @file trackerEngine.js
 * @description Pure domain logic for source validation, stale-source detection,
 * multi-facet filtering, provenance separation, enquiry & correction drafting,
 * status history updates, and printable/exportable checklist generation (#6458).
 *
 * Covers deterministic source freshness checks, draw result tracking,
 * refund reconciliation guidance, and privacy-safe reference masking.
 */

import {
  AUTHORITATIVE_SOURCES,
  CORRECTION_ISSUE_TYPES,
  DEFAULT_CHECKLIST_ITEMS,
  NON_DETERMINATION_NOTICE_DRAW,
  NON_DETERMINATION_NOTICE_WAITING,
  PROCESS_STAGES,
  PUBLISHED_STATUS_OPTIONS,
  RECORD_CATEGORIES,
  RECORD_ORIGINS,
  SAMPLE_TRACKER_RECORDS,
  STALE_SOURCE_THRESHOLD_DAYS,
  TRACKER_REFERENCE_DATE,
} from './catalog.js';
import {
  maskReferenceId,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const NON_DETERMINATION_NOTICE =
  NON_DETERMINATION_NOTICE_WAITING ||
  NON_DETERMINATION_NOTICE_DRAW ||
  'Civic process transparency aid only. Confirm active rules, fees, deadlines, eligibility, and contacts directly on official portals.';

/**
 * Parses a YYYY-MM-DD date string strictly in UTC.
 * @param {string} value
 * @returns {Date|null}
 */
export function parseIsoDate(value) {
  const str = String(value ?? '').trim();
  if (!ISO_DATE_RE.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Whole-day difference between `referenceDate` and `earlierDate` (positive if reference is newer).
 * @param {string} earlierDate
 * @param {string} referenceDate
 * @returns {number|null}
 */
export function daysBetweenIsoDates(earlierDate, referenceDate = TRACKER_REFERENCE_DATE) {
  const a = parseIsoDate(earlierDate);
  const b = parseIsoDate(referenceDate);
  if (!a || !b) return null;
  return Math.floor((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Validates a source entry for required provenance metadata, HTTPS official domain,
 * date validity, availability, and stale-source warning threshold.
 * @param {object} source
 * @param {object} [options]
 * @param {string} [options.referenceDate]
 * @param {number} [options.staleThresholdDays]
 */
export function validateSourceMetadata(source, options = {}) {
  const referenceDate = options.referenceDate || TRACKER_REFERENCE_DATE;
  const staleThresholdDays = options.staleThresholdDays ?? STALE_SOURCE_THRESHOLD_DAYS;

  const missingFields = [];
  const warnings = [];
  const errors = [];

  if (!source || typeof source !== 'object') {
    return {
      isValid: false,
      isUnavailable: true,
      isStale: true,
      daysSinceVerified: null,
      urlCheck: validateOfficialUrl(''),
      missingFields: ['title', 'officialUrl', 'jurisdiction', 'publicationDate', 'lastVerifiedDate'],
      errors: ['Source record is missing or unreadable.'],
      warnings: ['Verify directly on the official state housing board portal.'],
      freshnessStatus: 'invalid',
    };
  }

  const title = String(source.title ?? '').trim();
  const jurisdiction = String(source.jurisdiction ?? '').trim();
  const publicationDate = String(source.publicationDate ?? '').trim();
  const effectiveDate = String(source.effectiveDate ?? publicationDate).trim();
  const lastVerifiedDate = String(source.lastVerifiedDate ?? '').trim();
  const officialUrl = String(source.officialUrl ?? '').trim();

  if (!title) missingFields.push('title');
  if (!officialUrl) missingFields.push('officialUrl');
  if (!jurisdiction) missingFields.push('jurisdiction');
  if (!publicationDate) missingFields.push('publicationDate');
  if (!lastVerifiedDate) missingFields.push('lastVerifiedDate');

  const urlCheck = validateOfficialUrl(officialUrl);
  if (!urlCheck.valid) {
    errors.push(urlCheck.reason);
  } else if (!urlCheck.isOfficialDomain) {
    warnings.push(urlCheck.reason);
  }

  if (publicationDate && !parseIsoDate(publicationDate)) {
    errors.push('Publication date must use valid YYYY-MM-DD format.');
  }
  if (effectiveDate && !parseIsoDate(effectiveDate)) {
    errors.push('Effective date must use valid YYYY-MM-DD format.');
  }

  const daysSinceVerified = lastVerifiedDate
    ? daysBetweenIsoDates(lastVerifiedDate, referenceDate)
    : null;

  let isStale = false;
  if (!lastVerifiedDate) {
    isStale = true;
    warnings.push('Missing last-verified date — treat source as unverified until checked.');
  } else if (daysSinceVerified === null) {
    isStale = true;
    errors.push('Last-verified date must use valid YYYY-MM-DD format.');
  } else if (daysSinceVerified < 0) {
    warnings.push('Last-verified date is in the future relative to the tracker reference date.');
  } else if (daysSinceVerified > staleThresholdDays) {
    isStale = true;
    warnings.push(
      `Stale source: last verified ${daysSinceVerified} days ago (threshold: ${staleThresholdDays} days). Re-verify on the official portal before relying on this record.`,
    );
  }

  const isUnavailable = source.availability === 'unavailable';
  if (isUnavailable) {
    warnings.push(
      source.availabilityReason ||
        'Source snapshot is currently unavailable. Check the live official portal directly.',
    );
  }

  if (missingFields.length > 0) {
    errors.push(`Missing required source metadata: ${missingFields.join(', ')}.`);
  }

  let freshnessStatus = 'fresh';
  if (errors.length > 0) {
    freshnessStatus = 'invalid';
  } else if (isUnavailable) {
    freshnessStatus = 'unavailable';
  } else if (isStale) {
    freshnessStatus = 'stale';
  }

  return {
    isValid: errors.length === 0,
    isUnavailable,
    isStale,
    daysSinceVerified,
    urlCheck,
    missingFields,
    errors,
    warnings,
    freshnessStatus,
  };
}

/**
 * Returns lookup options for filter dropdowns computed deterministically from records and sources.
 */
export function getFilterFacets(records = [], sources = AUTHORITATIVE_SOURCES) {
  const jurisdictions = new Set();
  const authorities = new Set();

  for (const src of sources) {
    if (src?.jurisdiction) jurisdictions.add(src.jurisdiction);
    if (src?.authority) authorities.add(src.authority);
  }
  for (const rec of records) {
    if (rec?.jurisdiction) jurisdictions.add(rec.jurisdiction);
    if (rec?.authority) authorities.add(rec.authority);
  }

  return {
    jurisdictions: [...jurisdictions].sort((a, b) => a.localeCompare(b)),
    authorities: [...authorities].sort((a, b) => a.localeCompare(b)),
    categories: RECORD_CATEGORIES,
    origins: RECORD_ORIGINS,
    statuses: PUBLISHED_STATUS_OPTIONS,
  };
}

/**
 * Joins a tracker record with its source provenance and freshness validation.
 */
export function enrichRecordWithSource(record, sources = AUTHORITATIVE_SOURCES, options = {}) {
  const sourceMap = new Map(sources.map((src) => [src.id, src]));
  const source = record?.sourceId ? sourceMap.get(record.sourceId) || null : null;
  const sourceValidation = validateSourceMetadata(source, options);

  return {
    ...record,
    source,
    sourceValidation,
  };
}

/**
 * Filters enriched tracker records across search query, jurisdiction, authority,
 * category, origin, published status, date range, and stale/unavailable flags.
 */
export function filterTrackerRecords(records = [], filters = {}) {
  const query = String(filters.query ?? '').trim().toLowerCase();
  const jurisdiction = String(filters.jurisdiction ?? 'all');
  const authority = String(filters.authority ?? 'all');
  const category = String(filters.category ?? 'all');
  const origin = String(filters.origin ?? 'all');
  const status = String(filters.status ?? 'all');
  const dateFrom = String(filters.dateFrom ?? '').trim();
  const dateTo = String(filters.dateTo ?? '').trim();
  const onlyAttention = Boolean(filters.onlyAttention);

  return records.filter((rec) => {
    if (jurisdiction !== 'all' && rec.jurisdiction !== jurisdiction) return false;
    if (authority !== 'all' && rec.authority !== authority) return false;
    if (category !== 'all' && rec.category !== category) return false;
    if (origin !== 'all' && rec.origin !== origin) return false;
    if (status !== 'all' && rec.currentStatus !== status) return false;

    const recordDate = rec.publishedDate || rec.effectiveDate || '';
    if (dateFrom && (!recordDate || recordDate < dateFrom)) return false;
    if (dateTo && (!recordDate || recordDate > dateTo)) return false;

    if (onlyAttention) {
      const sv = rec.sourceValidation;
      if (!sv || (!sv.isStale && !sv.isUnavailable && sv.isValid)) return false;
    }

    if (query) {
      const haystack = [
        rec.title,
        rec.summary,
        rec.jurisdiction,
        rec.authority,
        rec.category,
        rec.currentStatus,
        rec.source?.title,
        rec.source?.officialUrl,
        ...(rec.notices || []).map((n) => `${n.noticeRef} ${n.title}`),
        ...(rec.documentDependencies || []).map((d) => d.name),
        ...(rec.acknowledgementRefs || []).map((a) => `${a.maskedRef} ${a.channel}`),
        ...(rec.followUpActions || []).map((f) => f.action),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Computes dashboard summary counts strictly from current state.
 */
export function summarizeTrackerState(enrichedRecords = [], sources = [], checklist = [], options = {}) {
  const sourceChecks = sources.map((src) => validateSourceMetadata(src, options));
  const staleSourceCount = sourceChecks.filter((c) => c.isStale && !c.isUnavailable).length;
  const unavailableSourceCount = sourceChecks.filter((c) => c.isUnavailable || !c.isValid).length;

  const officialCount = enrichedRecords.filter((r) => r.origin === 'official').length;
  const communityCount = enrichedRecords.filter((r) => r.origin === 'community').length;
  const privateNoteCount = enrichedRecords.filter((r) => r.origin === 'private_note').length;

  const pendingDependencies = enrichedRecords.reduce(
    (sum, rec) =>
      sum + (rec.documentDependencies || []).filter((dep) => dep.status !== 'ready').length,
    0,
  );
  const openFollowUps = enrichedRecords.reduce(
    (sum, rec) =>
      sum + (rec.followUpActions || []).filter((action) => !action.completed).length,
    0,
  );
  const acknowledgementCount = enrichedRecords.reduce(
    (sum, rec) => sum + (rec.acknowledgementRefs || []).length,
    0,
  );

  const checklistTotal = checklist.length;
  const checklistDone = checklist.filter((item) => item.checked).length;

  return {
    totalRecords: enrichedRecords.length,
    officialCount,
    communityCount,
    privateNoteCount,
    totalSources: sources.length,
    staleSourceCount,
    unavailableSourceCount,
    pendingDependencies,
    openFollowUps,
    acknowledgementCount,
    checklistTotal,
    checklistDone,
  };
}

/**
 * Safely creates a new private user note or unverified community observation draft.
 * Forces explicit origin separation and redacts sensitive personal data before saving.
 */
export function createSafeEntryRecord(input = {}, options = {}) {
  const today = options.today || TRACKER_REFERENCE_DATE;
  const rawOrigin = input.origin === 'community' ? 'community' : 'private_note';
  const titleScan = scanSensitiveInput(input.title);
  const summaryScan = scanSensitiveInput(input.summary);
  const refScan = scanSensitiveInput(input.acknowledgementRef);
  const actionScan = scanSensitiveInput(input.followUpAction);

  const detectedCategories = [
    ...new Set([
      ...titleScan.categories,
      ...summaryScan.categories,
      ...refScan.categories,
      ...actionScan.categories,
    ]),
  ];

  const cleanTitle = redactSensitiveText(String(input.title ?? '').trim()).text;
  const cleanSummary = redactSensitiveText(String(input.summary ?? '').trim()).text;
  const cleanAction = redactSensitiveText(String(input.followUpAction ?? '').trim()).text;
  const rawRef = String(input.acknowledgementRef ?? '').trim();
  const maskedRef = rawRef ? maskReferenceId(rawRef) : '';

  if (!cleanTitle) {
    return {
      ok: false,
      error: 'Please enter a short factual title before saving.',
      detectedCategories,
    };
  }

  const originLabel =
    rawOrigin === 'community'
      ? 'Community observation (unverified)'
      : 'Private user note (local only)';

  const idSuffix = Math.random().toString(36).slice(2, 8);
  const record = {
    id: `user-${rawOrigin}-${today}-${idSuffix}`,
    origin: rawOrigin,
    isSynthetic: false,
    title: cleanTitle,
    jurisdiction: String(input.jurisdiction || 'Central / Pan-India'),
    authority: String(input.authority || 'Confirm on official portal'),
    category: String(input.category || 'grievance_process'),
    publishedDate: today,
    effectiveDate: today,
    currentStatus: rawOrigin === 'community' ? 'awaiting_update' : 'open_for_review',
    sourceId: input.sourceId || 'src-cpgrams',
    summary:
      cleanSummary ||
      (rawOrigin === 'community'
        ? 'Unverified resident observation logged locally. Verify directly on the official portal before relying on it.'
        : 'Private local reminder stored in your browser.'),
    notices: [],
    documentDependencies: [
      {
        id: `dep-${idSuffix}`,
        name: 'Verify latest notice/draw result details directly on the official portal',
        status: 'pending',
        sourceNote: 'No sensitive documents should be uploaded here.',
      },
    ],
    milestones: [
      {
        id: `ms-${idSuffix}`,
        label: rawOrigin === 'community' ? 'Unverified observation logged' : 'Private note created',
        date: today,
        state: 'completed',
      },
    ],
    acknowledgementRefs: maskedRef
      ? [
          {
            id: `ack-${idSuffix}`,
            maskedRef,
            channel: 'Resident-logged masked reference',
            loggedDate: today,
          },
        ]
      : [],
    followUpActions: cleanAction
      ? [
          {
            id: `fa-${idSuffix}`,
            action: cleanAction,
            owner: 'Self (local note)',
            dueLabel: 'Confirm official timeline on portal',
            completed: false,
          },
        ]
      : [],
    statusHistory: [
      {
        date: today,
        status: rawOrigin === 'community' ? 'awaiting_update' : 'open_for_review',
        note:
          detectedCategories.length > 0
            ? `${originLabel} created with automatic sensitive-data redaction (${detectedCategories.join(', ')}).`
            : `${originLabel} created locally.`,
        sourceLabel: originLabel,
      },
    ],
  };

  return {
    ok: true,
    record,
    wasRedacted: detectedCategories.length > 0,
    detectedCategories,
  };
}

/**
 * Adds a status history entry and updates currentStatus on a record without mutating input.
 */
export function appendStatusHistoryEntry(record, nextStatus, note, date = TRACKER_REFERENCE_DATE) {
  const cleanNote = redactSensitiveText(String(note ?? '').trim()).text;
  const originLabel =
    RECORD_ORIGINS.find((o) => o.id === record.origin)?.shortLabel || 'Record';
  return {
    ...record,
    currentStatus: nextStatus,
    statusHistory: [
      ...(record.statusHistory || []),
      {
        date,
        status: nextStatus,
        note: cleanNote || 'Status note updated locally.',
        sourceLabel: `${originLabel} update`,
      },
    ],
  };
}

/**
 * Builds a privacy-redacted, factual public-housing enquiry draft without inventing
 * deadlines, fees, contacts, eligibility criteria, or expected outcomes.
 * Supports waiting-list, draw result, and refund reconciliation domains.
 */
export function buildEnquiryDraft(input = {}) {
  const safeJurisdiction = redactSensitiveText(String(input.jurisdiction ?? 'Not specified')).text;
  const safeAuthority = redactSensitiveText(String(input.authority ?? 'Relevant Housing Authority')).text;
  const safeNoticeRef = redactSensitiveText(String(input.noticeRef ?? '')).text || 'Not specified';
  const rawAck = String(input.acknowledgementRef ?? '').trim();
  const maskedAck = rawAck ? maskReferenceId(rawAck) : 'Not yet issued / not provided';
  const safeSummary =
    redactSensitiveText(String(input.summary ?? '')).text ||
    '[State the factual waiting-list, draw result, or refund-reconciliation question citing only verified notice dates.]';
  const safePortalUrl = String(input.officialUrl ?? '').trim();
  const safeDate = String(input.date || TRACKER_REFERENCE_DATE);

  const combinedScan = scanSensitiveInput(
    [input.noticeRef, input.acknowledgementRef, input.summary].filter(Boolean).join(' '),
  );

  // Determine the non-determination notice based on category
  const category = input.category || 'grievance_process';
  const nonDeterminationNotice =
    category === 'draw_result'
      ? NON_DETERMINATION_NOTICE_DRAW
      : category === 'waiting_list'
      ? NON_DETERMINATION_NOTICE_WAITING
      : NON_DETERMINATION_NOTICE;

  const lines = [
    `Date prepared: ${safeDate}`,
    `To: Public Grievance / Allotment Helpdesk — ${safeAuthority}`,
    `Jurisdiction: ${safeJurisdiction}`,
    `Subject: Request for factual status clarification regarding public housing process`,
    '',
    `Official portal checked: ${safePortalUrl || 'Verify official authority URL before submission'}`,
    `Notice / circular reference: ${safeNoticeRef}`,
    `Masked acknowledgement reference: ${maskedAck}`,
    '',
    'Factual enquiry summary:',
    safeSummary,
    '',
    'Requested official clarification:',
    '1. Please confirm the current published stage and latest circular/corrigendum applicable to this reference.',
    '2. Please confirm which document verification steps (if any) remain pending according to the published scheme brochure.',
    '3. Please share the official written response channel and reference number for follow-up.',
    '',
    `Reliability note: ${nonDeterminationNotice} Do not attach passwords, OTPs, or unnecessary full identity numbers.`,
  ];

  return {
    text: lines.join('\n'),
    wasRedacted: combinedScan.blocked,
    detectedCategories: combinedScan.categories,
  };
}

/**
 * Builds a structured correction / source-issue report (redacted for safe sharing).
 */
export function buildCorrectionReport(input = {}) {
  const issueTypeMeta =
    CORRECTION_ISSUE_TYPES.find((t) => t.id === input.issueType) || CORRECTION_ISSUE_TYPES[0];
  const rawDetails = String(input.details ?? '').trim();
  const rawSuggestedUrl = String(input.suggestedUrl ?? '').trim();
  const scan = scanSensitiveInput(`${rawDetails} ${rawSuggestedUrl}`);
  const cleanDetails = redactSensitiveText(rawDetails).text;
  const urlCheck = rawSuggestedUrl ? validateOfficialUrl(rawSuggestedUrl) : null;

  if (!cleanDetails) {
    return {
      ok: false,
      error: 'Describe what needs correction (for example, stale date, changed URL, or wrong authority).',
      detectedCategories: scan.categories,
    };
  }

  const report = {
    reportId: `corr-${TRACKER_REFERENCE_DATE}-${Math.random().toString(36).slice(2, 7)}`,
    createdDate: TRACKER_REFERENCE_DATE,
    sourceId: String(input.sourceId || 'unspecified'),
    sourceTitle: String(input.sourceTitle || 'Unspecified source'),
    issueType: issueTypeMeta.id,
    issueLabel: issueTypeMeta.label,
    suggestedOfficialUrl: urlCheck?.isHttps ? rawSuggestedUrl : '',
    suggestedUrlCheck: urlCheck,
    details: cleanDetails,
    redactedSensitiveData: scan.blocked,
    detectedCategories: scan.categories,
    verificationStatus: 'unverified_submission_pending_review',
  };

  return {
    ok: true,
    report,
    markdown: [
      `## Source Correction Report (${report.reportId})`,
      `- **Created:** ${report.createdDate}`,
      `- **Issue Type:** ${report.issueLabel}`,
      `- **Source:** ${report.sourceTitle} (\`${report.sourceId}\`)`,
      report.suggestedOfficialUrl ? `- **Suggested Official URL:** ${report.suggestedOfficialUrl}` : null,
      `- **Status:** Pending maintainer verification (not yet an official record)`,
      '',
      '### Details',
      report.details,
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

/**
 * Generates a Markdown checklist + summary suitable for printing, saving, or sharing offline.
 */
export function exportChecklistMarkdown(checklist = [], enrichedRecords = [], sources = []) {
  const checked = checklist.filter((i) => i.checked).length;
  const lines = [
    '# Public Housing Allotment Waiting List, Draw Result & Refund Reconciliation Checklist',
    '',
    `- **Reference date:** ${TRACKER_REFERENCE_DATE}`,
    `- **Checklist progress:** ${checked}/${checklist.length} reviewed`,
    '- **Disclaimer:** Civic process transparency aid only. Confirm active rules, fees, deadlines, eligibility, and contacts directly on official housing board portals.',
    '- **Privacy note:** Do not store passwords, OTPs, full Aadhaar/PAN/voter numbers, or sensitive document copies.',
    '',
    '## Process Checklist',
    '',
  ];

  for (const stage of PROCESS_STAGES) {
    lines.push(`### ${stage.order}. ${stage.title}`);
    const items = checklist.filter((i) => i.stageId === stage.id);
    for (const item of items) {
      const box = item.checked ? 'x' : ' ';
      const req = item.required ? ' (Required)' : ' (Optional)';
      lines.push(`- [${box}] ${item.title}${req}`);
      if (item.note) lines.push(`  - _Note:_ ${item.note}`);
    }
    lines.push('');
  }

  lines.push('## Tracked Records Overview (Origin-Separated)');
  lines.push('');
  for (const rec of enrichedRecords) {
    const originLabel =
      RECORD_ORIGINS.find((o) => o.id === rec.origin)?.shortLabel || rec.origin;
    const staleTag = rec.sourceValidation?.isUnavailable
      ? ' [UNAVAILABLE SOURCE]'
      : rec.sourceValidation?.isStale
      ? ' [STALE SOURCE]'
      : '';
    lines.push(
      `- **[${originLabel}]${staleTag}** ${rec.title} — ${rec.jurisdiction} | ${rec.authority} | Status: ${rec.currentStatus} | Date: ${rec.publishedDate || 'Unspecified'}`,
    );
  }

  lines.push('');
  lines.push('## Official Source Registry');
  lines.push('');
  for (const src of sources) {
    const check = validateSourceMetadata(src);
    lines.push(
      `- **${src.title}** (${src.jurisdiction}) — ${src.officialUrl} | Published: ${src.publicationDate} | Last verified: ${src.lastVerifiedDate} | Freshness: ${check.freshnessStatus}`,
    );
  }

  return lines.join('\n');
}

/**
 * Generates a formula-safe CSV export of tracker records.
 */
export function exportRecordsCsv(enrichedRecords = []) {
  const headers = [
    'Record ID',
    'Origin',
    'Synthetic Example',
    'Title',
    'Jurisdiction',
    'Responsible Authority',
    'Category',
    'Published Date',
    'Effective Date',
    'Current Status',
    'Source Title',
    'Official URL',
    'Last Verified Date',
    'Source Freshness',
    'Pending Dependencies',
    'Open Follow-Ups',
  ];

  const rows = enrichedRecords.map((rec) => {
    const pendingDeps = (rec.documentDependencies || []).filter((d) => d.status !== 'ready').length;
    const openActions = (rec.followUpActions || []).filter((a) => !a.completed).length;
    return [
      rec.id,
      rec.origin,
      rec.isSynthetic ? 'yes' : 'no',
      rec.title,
      rec.jurisdiction,
      rec.authority,
      rec.category,
      rec.publishedDate || '',
      rec.effectiveDate || '',
      rec.currentStatus,
      rec.source?.title || '',
      rec.source?.officialUrl || '',
      rec.source?.lastVerifiedDate || '',
      rec.sourceValidation?.freshnessStatus || 'invalid',
      String(pendingDeps),
      String(openActions),
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Builds default initial workspace state safely (deep-cloned so mutations never leak).
 */
export function createInitialTrackerState() {
  return {
    records: structuredClone(SAMPLE_TRACKER_RECORDS),
    checklist: structuredClone(DEFAULT_CHECKLIST_ITEMS),
    correctionReports: [],
  };
}

/**
 * Safely normalizes persisted state loaded from localStorage.
 */
export function normalizePersistedState(raw) {
  const fallback = createInitialTrackerState();
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    records: Array.isArray(raw.records) ? raw.records : fallback.records,
    checklist: Array.isArray(raw.checklist) ? raw.checklist : fallback.checklist,
    correctionReports: Array.isArray(raw.correctionReports) ? raw.correctionReports : [],
  };
}
/**
 * @file navigatorEngine.js
 * @description Pure domain engine for Issue #8095: freshness evaluation, state/district/hazard
 * filtering without cross-state data leakage, strict layer isolation (official vs. broadcaster
 * vs. unverified public reports vs. private drafts), claim pathway helpers, redacted draft
 * builders, compact low-bandwidth offline packet export, and CWE-1236-safe official CSV export.
 */

import {
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  LAYER_MAP,
  NON_GUARANTEE_BANNER,
  PUBLIC_REPORT_CATEGORIES,
  SAFETY_NON_DIAGNOSIS_BANNER,
  STATE_OPTIONS,
  validateNavigatorInput,
} from './schema.js';
import {
  canExportAsPublicOfficialRecord,
  checkSafetyAndNonDiagnosis,
  cleanUrlForPacket,
  escapeCsvCell,
  maskReferenceTail,
  redactSensitiveText,
  validateOfficialUrl,
} from './privacy.js';
import {
  BROADCASTER_REPORTS,
  CLAIM_PATHWAYS,
  HAZARD_INSTRUCTIONS,
  OFFICIAL_CONTACTS,
  OFFICIAL_NOTICES,
} from './sources.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns today's UTC date formatted as YYYY-MM-DD.
 * @returns {string}
 */
export function getTodayIsoDate() {
  try {
    return new Date().toISOString().slice(0, 10);
  } catch {
    return DEFAULT_REFERENCE_DATE;
  }
}

function parseIsoUtcMs(isoDate) {
  if (typeof isoDate !== 'string' || !ISO_DATE_RE.test(isoDate)) return NaN;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates timestamp freshness and link/archive warnings honestly.
 * @param {object} record
 * @param {string} referenceDate
 * @returns {{ state: 'fresh' | 'aging' | 'outdated' | 'unavailable' | 'archived' | 'unknown', ageDays: number | null, isStale: boolean, isUnavailable: boolean, warnings: string[] }}
 */
export function evaluateFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const warnings = [];
  const thresholds =
    FRESHNESS_THRESHOLDS_DAYS[record?.freshnessType] || FRESHNESS_THRESHOLDS_DAYS.relief_authority;

  const isUnavailable = record?.verificationStatus === 'link_unavailable';
  const isArchived =
    record?.layer === 'archived_official' || record?.verificationStatus === 'outdated_archive';
  const isConflicting = record?.verificationStatus === 'conflicting';
  const urlCheck = record?.officialUrl ? validateOfficialUrl(record.officialUrl) : { valid: false };

  if (isUnavailable) {
    warnings.push('Official link was unavailable at last check — confirm directly before relying on it.');
  } else if (record?.officialUrl && !urlCheck.valid) {
    warnings.push(urlCheck.reason);
  }
  if (isArchived) {
    warnings.push('Historical / archived record — does NOT establish current availability, prices, or restrictions.');
  }
  if (isConflicting) {
    warnings.push('Contains a conflicting or transition note — verify current rule directly with the authority.');
  }
  if (record?.layer === 'broadcaster_report') {
    warnings.push('Public broadcaster report — NOT an official district administration order.');
  }

  const refMs = parseIsoUtcMs(referenceDate);
  const verMs = parseIsoUtcMs(record?.lastVerifiedDate);
  let ageDays = null;
  let state = 'unknown';

  if (Number.isFinite(refMs) && Number.isFinite(verMs)) {
    ageDays = Math.max(0, Math.floor((refMs - verMs) / 86400000));
    if (isUnavailable) {
      state = 'unavailable';
    } else if (isArchived) {
      state = 'archived';
    } else if (ageDays > thresholds.outdated) {
      state = 'outdated';
      warnings.push(`Verification overdue (${ageDays} days old; threshold ${thresholds.outdated} days).`);
    } else if (ageDays > thresholds.aging) {
      state = 'aging';
      warnings.push(`Verification aging (${ageDays} days since last check).`);
    } else {
      state = 'fresh';
    }
  } else if (isUnavailable) {
    state = 'unavailable';
  } else if (isArchived) {
    state = 'archived';
  } else {
    warnings.push('Last verified timestamp missing.');
  }

  const isStale =
    isArchived || isUnavailable || state === 'outdated' || state === 'aging' || state === 'unknown';

  return {
    state,
    ageDays,
    isStale,
    isUnavailable,
    warnings,
  };
}

/**
 * Strictly partitions records by layer so official records, broadcaster items,
 * unverified public report drafts, and private drafts never mix.
 * @param {Array<object>} records
 */
export function partitionByLayer(records = []) {
  const buckets = {
    officialContacts: [],
    officialNotices: [],
    archivedOfficial: [],
    broadcasterReports: [],
    publicReportDrafts: [],
    privateDrafts: [],
  };

  for (const record of Array.isArray(records) ? records : []) {
    if (!record || typeof record !== 'object') continue;
    if (record.layer === 'official_contact') buckets.officialContacts.push(record);
    else if (record.layer === 'official_notice') buckets.officialNotices.push(record);
    else if (record.layer === 'archived_official') buckets.archivedOfficial.push(record);
    else if (record.layer === 'broadcaster_report') buckets.broadcasterReports.push(record);
    else if (record.layer === 'community_report') buckets.publicReportDrafts.push(record);
    else if (record.layer === 'private_draft') buckets.privateDrafts.push(record);
  }

  return buckets;
}

function matchesStateFilter(record, stateCode) {
  if (stateCode === 'ALL') return true;
  if (stateCode === 'OTHER') return record.stateCode === 'ALL';
  return record.stateCode === 'ALL' || record.stateCode === stateCode;
}

function matchesQueryFilter(record, query) {
  if (!query) return true;
  const hay = [
    record.title,
    record.authority,
    record.publisher,
    record.district,
    record.stateCode,
    record.coverageNote,
    record.summary,
    record.noticeCode,
    record.reportCode,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(query.toLowerCase());
}

function matchesHazardFilter(record, hazard) {
  if (!hazard || hazard === 'all') return true;
  return Array.isArray(record.hazards) && record.hazards.includes(hazard);
}

function matchesCategoryFilter(record, category) {
  if (!category || category === 'all') return true;
  return record.category === category;
}

function attachFreshness(record, referenceDate) {
  return {
    ...record,
    layerMeta: LAYER_MAP[record.layer] || null,
    freshness: evaluateFreshness(record, referenceDate),
  };
}

/**
 * Resolves the complete navigator view for the selected state, district query, hazard,
 * and service category — guaranteeing no cross-state data borrowing and strict separation
 * between official notices and public/broadcaster reports.
 * @param {object} rawInput
 * @param {string} referenceDate
 * @param {{ publicReportDrafts?: Array<object>, contacts?: Array<object>, notices?: Array<object>, broadcasterReports?: Array<object> }} [options]
 */
export function resolveNavigatorView(
  rawInput = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
  {
    publicReportDrafts = [],
    contacts = OFFICIAL_CONTACTS,
    notices = OFFICIAL_NOTICES,
    broadcasterReports = BROADCASTER_REPORTS,
  } = {},
) {
  const input = validateNavigatorInput(rawInput);

  const filterList = (items, { applyCategory = false } = {}) =>
    items
      .map((item) => attachFreshness(item, referenceDate))
      .filter((item) => {
        if (!matchesStateFilter(item, input.stateCode)) return false;
        if (!matchesHazardFilter(item, input.hazard)) return false;
        if (applyCategory && !matchesCategoryFilter(item, input.category)) return false;
        if (!matchesQueryFilter(item, input.districtQuery)) return false;
        if (input.staleOnly && !item.freshness.isStale) return false;
        return true;
      });

  const allContactsFiltered = filterList(contacts, { applyCategory: true });
  const officialContacts = allContactsFiltered.filter((r) => r.layer === 'official_contact');
  const archivedContacts = allContactsFiltered.filter((r) => r.layer === 'archived_official');

  const allNoticesFiltered = filterList(notices);
  const officialNotices = allNoticesFiltered.filter((r) => r.layer === 'official_notice');
  const archivedNotices = allNoticesFiltered.filter((r) => r.layer === 'archived_official');

  const filteredBroadcasterReports = filterList(broadcasterReports).filter(
    (r) => r.layer === 'broadcaster_report',
  );

  const filteredPublicDrafts = (Array.isArray(publicReportDrafts) ? publicReportDrafts : []).filter(
    (draft) => {
      if (!draft || draft.layer !== 'community_report') return false;
      if (input.stateCode !== 'ALL' && draft.stateCode !== 'ALL' && draft.stateCode !== input.stateCode) {
        return false;
      }
      if (input.districtQuery && !matchesQueryFilter(draft, input.districtQuery)) return false;
      return true;
    },
  );

  const fodderContacts = OFFICIAL_CONTACTS.filter(
    (item) => item.category === 'fodder_support' && matchesStateFilter(item, input.stateCode),
  ).map((item) => attachFreshness(item, referenceDate));

  const stateSpecificCount =
    input.stateCode === 'ALL' || input.stateCode === 'OTHER'
      ? 0
      : [...officialContacts, ...officialNotices].filter((item) => item.stateCode === input.stateCode)
          .length;

  const stateLabel =
    STATE_OPTIONS.find((item) => item.code === input.stateCode)?.label || 'Selected jurisdiction';

  const hasLocalGap =
    input.stateCode === 'OTHER' || (input.stateCode !== 'ALL' && stateSpecificCount === 0);

  const activeInstructions =
    input.hazard === 'all'
      ? Object.entries(HAZARD_INSTRUCTIONS).map(([id, value]) => ({ id, ...value }))
      : HAZARD_INSTRUCTIONS[input.hazard]
        ? [{ id: input.hazard, ...HAZARD_INSTRUCTIONS[input.hazard] }]
        : [];

  const staleWarningCount = [...officialContacts, ...officialNotices, ...archivedContacts, ...archivedNotices].filter(
    (item) => item.freshness.isStale,
  ).length;

  const unavailableCount = [...officialContacts, ...officialNotices].filter(
    (item) => item.freshness.isUnavailable,
  ).length;

  const validatedPathways = CLAIM_PATHWAYS.map((pathway) => ({
    ...pathway,
    freshness: evaluateFreshness(
      {
        layer: 'official_contact',
        freshnessType: 'statutory_framework',
        verificationStatus: pathway.verificationStatus,
        lastVerifiedDate: pathway.lastVerifiedDate,
        officialUrl: pathway.sources[0]?.url || null,
      },
      referenceDate,
    ),
  }));

  return {
    input,
    stateLabel,
    referenceDate,
    hasLocalGap,
    stateSpecificCount,
    officialContacts,
    archivedContacts,
    officialNotices,
    archivedNotices,
    broadcasterReports: filteredBroadcasterReports,
    publicReportDrafts: filteredPublicDrafts,
    fodderContacts,
    activeInstructions,
    claimPathways: validatedPathways,
    stats: {
      officialContactCount: officialContacts.length,
      officialNoticeCount: officialNotices.length,
      archivedCount: archivedContacts.length + archivedNotices.length,
      publicReportCount: filteredBroadcasterReports.length + filteredPublicDrafts.length,
      staleWarningCount,
      unavailableCount,
    },
  };
}

/**
 * Creates a privacy-redacted, unverified public report draft (never marked official, never sent).
 * @param {object} params
 */
export function createPublicReportDraft({
  stateCode = 'ALL',
  district = '',
  category = 'fodder_shortage',
  dateObserved = DEFAULT_REFERENCE_DATE,
  summary = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeState = STATE_OPTIONS.some((s) => s.code === stateCode) ? stateCode : 'OTHER';
  const safeCategory = PUBLIC_REPORT_CATEGORIES.some((c) => c.id === category)
    ? category
    : PUBLIC_REPORT_CATEGORIES[0].id;
  const safeDate = ISO_DATE_RE.test(dateObserved) ? dateObserved : referenceDate;

  const districtClean = redactSensitiveText(district, { maxLength: 80 });
  const summaryClean = redactSensitiveText(summary, { maxLength: 500 });
  const safetyCheck = checkSafetyAndNonDiagnosis(`${districtClean.text} ${summaryClean.text}`);

  const redactionCategories = [
    ...new Set([...districtClean.detectedCategories, ...summaryClean.detectedCategories]),
  ];

  return {
    id: `pub-draft-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    layer: 'community_report',
    isOfficial: false,
    isPublicView: false,
    isUserSubmitted: true,
    verificationStatus: 'unverified_local_draft',
    stateCode: safeState,
    district: districtClean.text || 'District not specified',
    category: safeCategory,
    categoryLabel:
      PUBLIC_REPORT_CATEGORIES.find((c) => c.id === safeCategory)?.label || safeCategory,
    dateObserved: safeDate,
    summary: summaryClean.text,
    redactionCount: districtClean.redactionCount + summaryClean.redactionCount,
    redactionCategories,
    safetyCheck,
    createdAtDate: referenceDate,
  };
}

/**
 * Creates a memory-only farmer loss-reporting & claim preparation entry.
 * References are masked to at most the last 4 characters and PII is stripped.
 * @param {object} params
 */
export function createPrivateLossPrepDraft({
  stateCode = 'ALL',
  district = '',
  pathwayId = 'sdrf_ex_gratia',
  animalCategory = 'Large milch animal (e.g., cow / buffalo)',
  dateObserved = DEFAULT_REFERENCE_DATE,
  referenceCode = '',
  note = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeState = STATE_OPTIONS.some((s) => s.code === stateCode) ? stateCode : 'OTHER';
  const safeDate = ISO_DATE_RE.test(dateObserved) ? dateObserved : referenceDate;
  const validPathway = CLAIM_PATHWAYS.find((p) => p.id === pathwayId) || CLAIM_PATHWAYS[0];

  const districtClean = redactSensitiveText(district, { maxLength: 80 });
  const noteClean = redactSensitiveText(note, { maxLength: 500 });
  const animalClean = redactSensitiveText(animalCategory, { maxLength: 80 });
  const maskedReference = maskReferenceTail(referenceCode);
  const safetyCheck = checkSafetyAndNonDiagnosis(noteClean.text);

  return {
    id: `priv-prep-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    layer: 'private_draft',
    isOfficial: false,
    isPublicView: false,
    isUserSubmitted: true,
    stateCode: safeState,
    district: districtClean.text || 'District not specified',
    pathwayId: validPathway.id,
    pathwayTitle: validPathway.title,
    animalCategory: animalClean.text || 'Unspecified livestock',
    dateObserved: safeDate,
    maskedReference,
    note: noteClean.text,
    redactionCount:
      districtClean.redactionCount + noteClean.redactionCount + animalClean.redactionCount,
    redactionCategories: [
      ...new Set([
        ...districtClean.detectedCategories,
        ...noteClean.detectedCategories,
        ...animalClean.detectedCategories,
      ]),
    ],
    safetyCheck,
    createdAtDate: referenceDate,
  };
}

/**
 * Generates a redacted source-correction draft for maintainer review (`isPublicView: false`).
 * Unofficial or HTTP URLs are rejected rather than embedded.
 * @param {object} params
 */
export function createCorrectionDraft({
  recordId = '',
  recordTitle = '',
  issueType = 'outdated_timestamp',
  observedDate = '',
  officialUrl = '',
  details = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeIssue = CORRECTION_ISSUE_TYPES.some((item) => item.id === issueType)
    ? issueType
    : CORRECTION_ISSUE_TYPES[0].id;
  const detailsClean = redactSensitiveText(details, { maxLength: 500 });
  const titleClean = redactSensitiveText(recordTitle, { maxLength: 140 });
  const safeObservedDate = ISO_DATE_RE.test(observedDate) ? observedDate : '';

  let urlStatus = 'none';
  let acceptedOfficialUrl = '';
  let urlMessage = '';

  if (officialUrl && String(officialUrl).trim()) {
    const check = validateOfficialUrl(officialUrl);
    if (check.valid) {
      urlStatus = 'accepted';
      acceptedOfficialUrl = check.normalizedUrl;
      urlMessage = check.reason;
    } else {
      urlStatus = 'rejected';
      urlMessage = check.reason;
    }
  }

  return {
    id: `corr-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    layer: 'private_draft',
    isPublicView: false,
    isOfficial: false,
    recordId: redactSensitiveText(recordId, { maxLength: 80 }).text || 'unspecified',
    recordTitle: titleClean.text || 'Unspecified record',
    issueType: safeIssue,
    issueLabel: CORRECTION_ISSUE_TYPES.find((item) => item.id === safeIssue)?.label || safeIssue,
    observedDate: safeObservedDate || null,
    officialUrl: acceptedOfficialUrl || null,
    urlStatus,
    urlMessage,
    details: detailsClean.text,
    redactionCount: detailsClean.redactionCount + titleClean.redactionCount,
    redactionCategories: [
      ...new Set([...detailsClean.detectedCategories, ...titleClean.detectedCategories]),
    ],
    createdAtDate: referenceDate,
  };
}

/**
 * Computes checklist completion counts across all official claim pathways.
 * @param {Array<string>} checkedDocIds
 */
export function computeChecklistSummary(checkedDocIds = []) {
  const allDocs = CLAIM_PATHWAYS.flatMap((pathway) => pathway.documents);
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const completed = allDocs.filter((doc) => checkedSet.has(doc.id)).length;
  const total = allDocs.length;
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

/**
 * Builds a compact, SMS/offline-ready plain-text packet optimized for low bandwidth.
 * Strictly separates official contacts/notices from broadcaster/unverified reports,
 * strips URL query strings/fragments, and excludes unredacted personal identifiers.
 * @param {object} params
 */
export function buildLowBandwidthPacketText({
  view,
  checkedDocIds = [],
  privateDrafts = [],
} = {}) {
  const lines = [
    'CIVIC HELP SETU — EMERGENCY LIVESTOCK NAVIGATOR (OFFLINE TEXT PACKET)',
    `Jurisdiction: ${view.stateLabel}${view.input.districtQuery ? ` | Filter: ${view.input.districtQuery}` : ''}`,
    `Reference date: ${view.referenceDate}`,
    '',
    SAFETY_NON_DIAGNOSIS_BANNER,
    NON_GUARANTEE_BANNER,
    '',
    '== 1. VERIFIED OFFICIAL CONTACTS & COVERAGE ==',
  ];

  if (view.officialContacts.length === 0) {
    lines.push('No matching official contacts found for the current filters.');
  } else {
    for (const item of view.officialContacts) {
      lines.push(`- ${item.title} (${item.authority})`);
      lines.push(`  Coverage: ${item.stateCode} / ${item.district}`);
      if (item.publishedPhone) lines.push(`  Published helpline: ${item.publishedPhone}`);
      lines.push(`  Status: ${item.verificationStatus} | Last verified: ${item.lastVerifiedDate || 'unknown'}`);
      if (item.officialUrl) lines.push(`  URL: ${cleanUrlForPacket(item.officialUrl)}`);
    }
  }

  lines.push('', '== 2. OFFICIAL RELIEF NOTICES (SEPARATE FROM PUBLIC REPORTS) ==');
  if (view.officialNotices.length === 0) {
    lines.push('No matching active official notices in this snapshot.');
  } else {
    for (const notice of view.officialNotices) {
      lines.push(`- [${notice.noticeCode}] ${notice.title} (${notice.authority})`);
      lines.push(`  Published: ${notice.publicationDate || 'date not pinned'} | Verified: ${notice.lastVerifiedDate}`);
      if (notice.officialUrl) lines.push(`  URL: ${cleanUrlForPacket(notice.officialUrl)}`);
    }
  }

  lines.push('', '== 3. BROADCASTER & UNVERIFIED PUBLIC REPORTS (NOT OFFICIAL ORDERS) ==');
  if (view.broadcasterReports.length === 0 && view.publicReportDrafts.length === 0) {
    lines.push('None listed for current filters.');
  } else {
    for (const report of view.broadcasterReports) {
      lines.push(`- [BROADCASTER - NOT AN ORDER] ${report.title} (${report.publisher})`);
      lines.push(`  Published: ${report.publicationDate || 'unknown'} | Verified: ${report.lastVerifiedDate}`);
      if (report.officialUrl) lines.push(`  URL: ${cleanUrlForPacket(report.officialUrl)}`);
    }
    for (const draft of view.publicReportDrafts) {
      lines.push(`- [LOCAL UNVERIFIED DRAFT] ${draft.district} (${draft.dateObserved}): ${draft.summary}`);
    }
  }

  const checklist = computeChecklistSummary(checkedDocIds);
  lines.push('', `== 4. CLAIM DOCUMENT READINESS (${checklist.completed}/${checklist.total} CHECKED) ==`);
  for (const pathway of CLAIM_PATHWAYS) {
    lines.push(`* ${pathway.title}`);
    for (const doc of pathway.documents) {
      const mark = checkedDocIds.includes(doc.id) ? '[x]' : '[ ]';
      lines.push(`  ${mark} ${doc.label}`);
    }
  }

  if (privateDrafts.length > 0) {
    lines.push('', '== 5. PRIVATE MASKED LOSS-PREP REFERENCES (LOCAL ONLY) ==');
    for (const entry of privateDrafts) {
      lines.push(
        `- ${entry.dateObserved} | ${entry.district} | ${entry.pathwayId} | Ref: ${entry.maskedReference}`,
      );
    }
  }

  lines.push(
    '',
    'Never share OTPs, passwords, bank/UPI details, or personal IDs over unverified links or calls.',
  );

  return lines.join('\n');
}

/**
 * Exports ONLY validated public official contacts & notices as a formula-safe CSV (CWE-1236).
 * Broadcaster reports, user-submitted drafts, and private entries are structurally rejected.
 * @param {Array<object>} records
 * @returns {string}
 */
export function buildOfficialCatalogCsv(records = []) {
  const headers = [
    'id',
    'layer',
    'stateCode',
    'district',
    'title',
    'authority',
    'verificationStatus',
    'publicationDate',
    'lastVerifiedDate',
    'officialUrl',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const record of Array.isArray(records) ? records : []) {
    const check = canExportAsPublicOfficialRecord(record);
    if (!check.allowed) continue;
    rows.push(
      [
        record.id,
        record.layer,
        record.stateCode,
        record.district,
        record.title,
        record.authority,
        record.verificationStatus,
        record.publicationDate || 'unpinned',
        record.lastVerifiedDate || 'unknown',
        record.officialUrl ? cleanUrlForPacket(record.officialUrl) : '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

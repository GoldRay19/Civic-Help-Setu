/**
 * @file hubEngine.js
 * @description Deterministic filtering, source validation, stale-source detection, milestone
 * & document dependency resolution, enquiry/acknowledgement tracking, community observation
 * separation, correction draft generation, and printable/exportable checklist builders (#5457).
 */

import {
  CATEGORY_OPTIONS,
  DOCUMENT_DEPENDENCIES,
  HUB_REFERENCE_DATE,
  OFFICIAL_COVERAGE_RECORDS,
  PREPARATION_CHECKLIST_ITEMS,
  PROCESS_MILESTONES,
  PUBLISHED_STATUS_OPTIONS,
  SOURCE_LAYER_DEFINITIONS,
} from './catalog.js';
import { maskReferenceCode, sanitizeUserNote, validateOfficialSourceUrl } from './privacy.js';

const MS_PER_DAY = 86_400_000;

function parseIsoUtc(dateString) {
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) {
    return NaN;
  }
  const timestamp = Date.parse(`${dateString.trim()}T00:00:00Z`);
  return Number.isFinite(timestamp) ? timestamp : NaN;
}

/**
 * Evaluates freshness / staleness and availability of a coverage record's source.
 * @param {object} record
 * @param {string} referenceDate YYYY-MM-DD
 */
export function evaluateSourceFreshness(record, referenceDate = HUB_REFERENCE_DATE) {
  const refTs = parseIsoUtc(referenceDate);
  const verifiedTs = parseIsoUtc(record?.lastVerifiedDate);
  const pubTs = parseIsoUtc(record?.publicationDate);
  const cadence = Number.isFinite(Number(record?.reviewCadenceDays))
    ? Math.max(1, Number(record.reviewCadenceDays))
    : 90;

  const warnings = [];
  let ageDays = null;
  let isStale = false;
  let isUnavailable = record?.accessStatus === 'unavailable' || record?.publishedStatus === 'link_unavailable';
  let isArchived = record?.layer === 'archived_official' || record?.publishedStatus === 'archived';

  if (!Number.isFinite(verifiedTs)) {
    isStale = true;
    warnings.push('Last-verified date is missing or invalid.');
  } else if (Number.isFinite(refTs)) {
    ageDays = Math.floor((refTs - verifiedTs) / MS_PER_DAY);
    if (ageDays < 0) {
      isStale = true;
      warnings.push('Last-verified date is in the future relative to the reference date.');
    } else if (ageDays >= cadence) {
      isStale = true;
      warnings.push(`Verification overdue (${ageDays} days old; review cadence ${cadence} days).`);
    }
  }

  if (Number.isFinite(pubTs) && Number.isFinite(refTs)) {
    const pubAgeDays = Math.floor((refTs - pubTs) / MS_PER_DAY);
    if (pubAgeDays > 365 && !isArchived) {
      isStale = true;
      warnings.push(`Published over a year ago (${record.publicationDate}) — confirm whether a newer roster exists.`);
    }
  }

  if (isArchived) {
    isStale = true;
    warnings.push('Archived historical record — cannot establish current service or advisory status.');
  }

  if (isUnavailable) {
    warnings.push('Source link was unavailable at last direct check. Confirm directly with the responsible authority.');
  }

  if (record?.layer === 'broadcaster_report') {
    warnings.push('Public broadcaster report — an official signed district order has not been verified here.');
  }

  const level = isUnavailable
    ? 'unavailable'
    : isArchived
      ? 'archived'
      : isStale
        ? 'stale'
        : record?.layer === 'broadcaster_report'
          ? 'unverified_order'
          : 'fresh';

  return {
    level,
    ageDays,
    reviewCadenceDays: cadence,
    isStale,
    isUnavailable,
    isArchived,
    warnings,
  };
}

/**
 * Validates required source provenance metadata for a coverage record.
 * @param {object} record
 * @param {string} referenceDate YYYY-MM-DD
 */
export function validateSourceRecord(record, referenceDate = HUB_REFERENCE_DATE) {
  const issues = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, issues: ['Record must be an object.'], urlCheck: null, freshness: null };
  }

  const requiredStrings = [
    ['id', 'Missing record id.'],
    ['title', 'Missing record title.'],
    ['sourceTitle', 'Missing source title.'],
    ['jurisdiction', 'Missing jurisdiction.'],
    ['responsibleAuthority', 'Missing responsible authority.'],
    ['officialUrl', 'Missing official URL.'],
    ['publicationDate', 'Missing publication date.'],
    ['effectiveDate', 'Missing effective date.'],
    ['lastVerifiedDate', 'Missing last-verified date.'],
  ];

  for (const [field, message] of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      issues.push(message);
    }
  }

  const validCategory = CATEGORY_OPTIONS.some((item) => item.id === record.category);
  if (!validCategory) issues.push(`Invalid category: ${String(record.category)}`);

  const validStatus = PUBLISHED_STATUS_OPTIONS.some((item) => item.id === record.publishedStatus);
  if (!validStatus) issues.push(`Invalid publishedStatus: ${String(record.publishedStatus)}`);

  const validLayer = SOURCE_LAYER_DEFINITIONS.some((item) => item.id === record.layer);
  if (!validLayer) issues.push(`Invalid source layer: ${String(record.layer)}`);

  const pubTs = parseIsoUtc(record.publicationDate);
  const effTs = parseIsoUtc(record.effectiveDate);
  const verTs = parseIsoUtc(record.lastVerifiedDate);

  if (record.publicationDate && !Number.isFinite(pubTs)) {
    issues.push('publicationDate must use YYYY-MM-DD format.');
  }
  if (record.effectiveDate && !Number.isFinite(effTs)) {
    issues.push('effectiveDate must use YYYY-MM-DD format.');
  }
  if (record.lastVerifiedDate && !Number.isFinite(verTs)) {
    issues.push('lastVerifiedDate must use YYYY-MM-DD format.');
  }
  if (Number.isFinite(pubTs) && Number.isFinite(effTs) && effTs < pubTs) {
    issues.push('effectiveDate cannot precede publicationDate.');
  }

  const urlCheck = validateOfficialSourceUrl(record.officialUrl);
  if (!urlCheck.valid) {
    issues.push(urlCheck.reason);
  } else if (!urlCheck.isOfficialDomain) {
    issues.push('Source URL domain is outside .gov.in / .nic.in.');
  }

  const freshness = evaluateSourceFreshness(record, referenceDate);

  return {
    valid: issues.length === 0,
    issues,
    urlCheck,
    freshness,
  };
}

/**
 * Extracts unique sorted filter option lists from the records array.
 */
export function buildFilterFacets(records = OFFICIAL_COVERAGE_RECORDS) {
  const jurisdictions = [...new Set(records.map((r) => r.jurisdiction).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const authorities = [...new Set(records.map((r) => r.responsibleAuthority).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  return {
    jurisdictions,
    authorities,
    categories: CATEGORY_OPTIONS,
    statuses: PUBLISHED_STATUS_OPTIONS,
    layers: SOURCE_LAYER_DEFINITIONS.filter((layer) =>
      ['official_public', 'broadcaster_report', 'archived_official'].includes(layer.id),
    ),
  };
}

/**
 * Filters and sorts official/public records across jurisdiction, authority, category,
 * published status, source layer, freshness, and text query.
 */
export function filterCoverageRecords(records = OFFICIAL_COVERAGE_RECORDS, filters = {}, referenceDate = HUB_REFERENCE_DATE) {
  const query = String(filters.query ?? '').trim().toLowerCase();
  const jurisdiction = String(filters.jurisdiction ?? '').trim();
  const authority = String(filters.authority ?? '').trim();
  const category = String(filters.category ?? '').trim();
  const status = String(filters.status ?? '').trim();
  const layer = String(filters.layer ?? '').trim();
  const staleOnly = Boolean(filters.staleOnly);
  const sortBy = String(filters.sortBy ?? 'date_desc');

  const filtered = records.filter((record) => {
    if (jurisdiction && record.jurisdiction !== jurisdiction) return false;
    if (authority && record.responsibleAuthority !== authority) return false;
    if (category && record.category !== category) return false;
    if (status && record.publishedStatus !== status) return false;
    if (layer && record.layer !== layer) return false;

    const freshness = evaluateSourceFreshness(record, referenceDate);
    if (staleOnly && !freshness.isStale && !freshness.isUnavailable) return false;

    if (query) {
      const haystack = [
        record.title,
        record.noticeCode,
        record.jurisdiction,
        record.responsibleAuthority,
        record.sourceTitle,
        record.summary,
        record.serviceScope,
        record.publicationDate,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'date_asc') {
      return String(a.publicationDate).localeCompare(String(b.publicationDate));
    }
    if (sortBy === 'title_asc') {
      return String(a.title).localeCompare(String(b.title));
    }
    if (sortBy === 'verified_desc') {
      return String(b.lastVerifiedDate).localeCompare(String(a.lastVerifiedDate));
    }
    // default: newest publicationDate first, then title
    const cmp = String(b.publicationDate).localeCompare(String(a.publicationDate));
    return cmp !== 0 ? cmp : String(a.title).localeCompare(String(b.title));
  });

  return sorted;
}

/**
 * Returns document dependency entries linked to a specific record.
 */
export function resolveDocumentDependencies(record) {
  const ids = Array.isArray(record?.documentDependencies) ? record.documentDependencies : [];
  return DOCUMENT_DEPENDENCIES.filter((doc) => ids.includes(doc.id));
}

/**
 * Computes checklist completion summary overall and per process milestone.
 */
export function computeMilestoneProgress(completedIds = []) {
  const doneSet = new Set(Array.isArray(completedIds) ? completedIds : []);
  const total = PREPARATION_CHECKLIST_ITEMS.length;
  const completed = PREPARATION_CHECKLIST_ITEMS.filter((item) => doneSet.has(item.id)).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  const byMilestone = PROCESS_MILESTONES.map((milestone) => {
    const items = PREPARATION_CHECKLIST_ITEMS.filter((item) => item.stageId === milestone.id);
    const done = items.filter((item) => doneSet.has(item.id)).length;
    return {
      ...milestone,
      totalItems: items.length,
      completedItems: done,
      status: items.length > 0 && done === items.length ? 'completed' : done > 0 ? 'in_progress' : 'pending',
    };
  });

  return { total, completed, percent, byMilestone };
}

/**
 * Creates a sanitized, masked acknowledgement/enquiry record stored strictly in private notes.
 */
export function createAcknowledgementEntry(input = {}) {
  const officeClean = sanitizeUserNote(input.office ?? '', 120);
  const channelClean = sanitizeUserNote(input.channel ?? '', 80);
  const notesClean = sanitizeUserNote(input.summary ?? '', 300);
  const followUpClean = sanitizeUserNote(input.nextAction ?? '', 200);
  const refMasked = maskReferenceCode(input.referenceCode ?? '');
  const submittedDate =
    typeof input.submittedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.submittedDate)
      ? input.submittedDate
      : HUB_REFERENCE_DATE;
  const allowedStatuses = ['draft_prepared', 'submitted_awaiting_reply', 'response_received', 'follow_up_needed', 'closed'];
  const status = allowedStatuses.includes(input.status) ? input.status : 'draft_prepared';

  return {
    id: input.id || `ack-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    layer: 'private_note',
    linkedRecordId: String(input.linkedRecordId ?? ''),
    referenceMasked: refMasked,
    office: officeClean.text || 'Responsible office not specified',
    channel: channelClean.text || 'Official channel (verify locally)',
    submittedDate,
    status,
    summary: notesClean.text,
    nextAction: followUpClean.text,
    redactionCount:
      officeClean.redactionCount + channelClean.redactionCount + notesClean.redactionCount + followUpClean.redactionCount,
    history: [
      {
        date: submittedDate,
        status,
        note: 'Added to local private enquiry tracker (not submitted externally).',
      },
    ],
  };
}

/**
 * Creates an isolated, unverified community observation draft.
 */
export function createCommunityObservation(input = {}) {
  const areaClean = sanitizeUserNote(input.jurisdiction ?? '', 120);
  const summaryClean = sanitizeUserNote(input.summary ?? '', 400);
  const dateObserved =
    typeof input.dateObserved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.dateObserved)
      ? input.dateObserved
      : HUB_REFERENCE_DATE;

  return {
    id: input.id || `obs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    layer: 'community_observation',
    verified: false,
    category: String(input.category || 'access_gap'),
    jurisdiction: areaClean.text || 'Unspecified area',
    dateObserved,
    summary: summaryClean.text,
    redactionCount: areaClean.redactionCount + summaryClean.redactionCount,
    caution: summaryClean.caution,
    statusLabel: 'Unverified local draft — NOT an official finding or alert',
  };
}

/**
 * Creates a sanitized source-correction or stale-notice report draft.
 */
export function createCorrectionDraft(input = {}) {
  const detailClean = sanitizeUserNote(input.details ?? '', 400);
  const evidenceClean = sanitizeUserNote(input.officialReferenceNote ?? '', 200);
  return {
    id: input.id || `cor-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    recordId: String(input.recordId ?? ''),
    recordTitle: String(input.recordTitle ?? 'Unspecified record'),
    issueType: String(input.issueType || 'outdated_schedule'),
    details: detailClean.text,
    officialReferenceNote: evidenceClean.text,
    createdDate: HUB_REFERENCE_DATE,
    redactionCount: detailClean.redactionCount + evidenceClean.redactionCount,
    statusLabel: 'Draft only — submit through official authority or Civic Help Setu moderation route',
  };
}

/**
 * Builds a plain-text / Markdown export of the preparation checklist, selected record,
 * masked acknowledgement tracker, and follow-up items (keeping private notes separated).
 */
export function buildChecklistExportText({
  selectedRecord = null,
  completedChecklistIds = [],
  acknowledgements = [],
  privateNote = '',
  observations = [],
  corrections = [],
  referenceDate = HUB_REFERENCE_DATE,
} = {}) {
  const doneSet = new Set(completedChecklistIds);
  const noteClean = sanitizeUserNote(privateNote, 800);
  const lines = [
    '# District Public Veterinary Service Coverage & Mobile Camp Notice Hub — Preparation Checklist',
    `Exported locally on: ${referenceDate}`,
    '',
    '> DISCLAIMER: Preparation guide only. Does NOT diagnose animals, submit applications, confirm live schedules, or represent official decisions.',
    '> PRIVACY: Do NOT add passwords, OTPs, full ID numbers, or bank/UPI credentials.',
    '',
  ];

  if (selectedRecord) {
    const freshness = evaluateSourceFreshness(selectedRecord, referenceDate);
    lines.push('## Selected Official / Public Record');
    lines.push(`- Title: ${selectedRecord.title}`);
    lines.push(`- Layer: ${selectedRecord.layer}`);
    lines.push(`- Jurisdiction: ${selectedRecord.jurisdiction}`);
    lines.push(`- Responsible Authority: ${selectedRecord.responsibleAuthority}`);
    lines.push(`- Notice Code: ${selectedRecord.noticeCode}`);
    lines.push(`- Publication / Effective Date: ${selectedRecord.publicationDate} / ${selectedRecord.effectiveDate}`);
    lines.push(`- Last Verified Date: ${selectedRecord.lastVerifiedDate}`);
    lines.push(`- Official URL: ${selectedRecord.officialUrl}`);
    lines.push(`- Freshness Status: ${freshness.level}${freshness.warnings.length ? ` (${freshness.warnings.join(' ')})` : ''}`);
    lines.push('');
  }

  lines.push('## Preparation Checklist');
  for (const item of PREPARATION_CHECKLIST_ITEMS) {
    lines.push(`- [${doneSet.has(item.id) ? 'x' : ' '}] ${item.label}`);
  }
  lines.push('');

  lines.push('## Private User Notes & Acknowledgement Tracker (Local Only)');
  if (acknowledgements.length === 0) {
    lines.push('- No acknowledgement references logged locally.');
  } else {
    for (const ack of acknowledgements) {
      lines.push(
        `- ${ack.referenceMasked} | ${ack.submittedDate} | ${ack.office} | Status: ${ack.status}${ack.nextAction ? ` | Next: ${ack.nextAction}` : ''}`,
      );
    }
  }
  if (noteClean.text) {
    lines.push('');
    lines.push(`Private preparation note (redacted): ${noteClean.text}`);
  }
  lines.push('');

  lines.push('## Separate: Unverified Community Observation Drafts');
  if (observations.length === 0) {
    lines.push('- None drafted.');
  } else {
    for (const obs of observations) {
      lines.push(`- [UNVERIFIED] ${obs.dateObserved} | ${obs.jurisdiction} | ${obs.category}: ${obs.summary}`);
    }
  }
  lines.push('');

  lines.push('## Separate: Source Correction Report Drafts');
  if (corrections.length === 0) {
    lines.push('- None drafted.');
  } else {
    for (const cor of corrections) {
      lines.push(`- [${cor.issueType}] ${cor.recordTitle}: ${cor.details}`);
    }
  }

  return lines.join('\n');
}

export function buildWorkspaceJsonExport(state = {}) {
  const safePayload = {
    schemaVersion: '1.0.0',
    exportedAt: HUB_REFERENCE_DATE,
    disclaimer:
      'Local workspace export. Official public records, unverified community observations, and private user notes are segregated.',
    checklistCompletedIds: Array.isArray(state.completedChecklistIds) ? state.completedChecklistIds : [],
    privateNotes: {
      note: sanitizeUserNote(state.privateNote ?? '', 800).text,
      acknowledgements: Array.isArray(state.acknowledgements) ? state.acknowledgements : [],
    },
    communityObservationsUnverified: Array.isArray(state.observations) ? state.observations : [],
    sourceCorrectionDrafts: Array.isArray(state.corrections) ? state.corrections : [],
  };
  return JSON.stringify(safePayload, null, 2);
}

export function getStatusLabel(statusId) {
  return PUBLISHED_STATUS_OPTIONS.find((item) => item.id === statusId)?.label || statusId;
}

export function getCategoryLabel(categoryId) {
  return CATEGORY_OPTIONS.find((item) => item.id === categoryId)?.label || categoryId;
}

export function getLayerDefinition(layerId) {
  return (
    SOURCE_LAYER_DEFINITIONS.find((item) => item.id === layerId) || {
      id: layerId,
      label: layerId,
      shortLabel: layerId,
      description: '',
    }
  );
}

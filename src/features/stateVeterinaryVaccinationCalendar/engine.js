/**
 * @file engine.js
 * @description Pure filtering, freshness evaluation, report-draft creation, checklist progress,
 * and privacy-safe Markdown/JSON/CSV export builders for State Veterinary Hospital Service
 * Availability and Livestock Vaccination Calendar (#6450).
 */

import {
  ACCESSIBILITY_BARRIER_OPTIONS,
  DOCUMENT_GUIDE_ITEMS,
  DRIVE_STATUS_OPTIONS,
  GUIDANCE_BANNER,
  PREPARATION_CHECKLIST_ITEMS,
  REPORT_ISSUE_CATEGORIES,
  SEASON_OPTIONS,
  SERVICE_OPTIONS,
  SOURCE_LAYERS,
  SPECIES_OPTIONS,
} from './catalog.js';
import {
  maskReferenceCode,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  validateOfficialSourceUrl,
} from './privacy.js';
import { isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86_400_000;

const SPECIES_LABEL_MAP = Object.fromEntries(SPECIES_OPTIONS.map((i) => [i.id, i.label]));
const SERVICE_LABEL_MAP = Object.fromEntries(SERVICE_OPTIONS.map((i) => [i.id, i.label]));
const LAYER_LABEL_MAP = Object.fromEntries(SOURCE_LAYERS.map((i) => [i.id, i.label]));
const SEASON_LABEL_MAP = Object.fromEntries(SEASON_OPTIONS.map((i) => [i.id, i.label]));
const DRIVE_STATUS_LABEL_MAP = Object.fromEntries(DRIVE_STATUS_OPTIONS.map((i) => [i.id, i.label]));
const REPORT_ISSUE_LABEL_MAP = Object.fromEntries(
  REPORT_ISSUE_CATEGORIES.map((i) => [i.id, i.label]),
);
const BARRIER_LABEL_MAP = Object.fromEntries(
  ACCESSIBILITY_BARRIER_OPTIONS.map((i) => [i.id, i.label]),
);
const DOC_MAP = Object.fromEntries(DOCUMENT_GUIDE_ITEMS.map((i) => [i.id, i]));

export function getSpeciesLabel(id) {
  return SPECIES_LABEL_MAP[id] || id;
}

export function getServiceLabel(id) {
  return SERVICE_LABEL_MAP[id] || id;
}

export function getLayerLabel(id) {
  return LAYER_LABEL_MAP[id] || id;
}

export function getSeasonLabel(id) {
  return SEASON_LABEL_MAP[id] || id;
}

export function getDriveStatusLabel(id) {
  return DRIVE_STATUS_LABEL_MAP[id] || id;
}

export function getReportIssueLabel(id) {
  return REPORT_ISSUE_LABEL_MAP[id] || id;
}

export function getAccessibilityBarrierLabel(id) {
  return BARRIER_LABEL_MAP[id] || id;
}

export function resolveDocuments(docIds = []) {
  return docIds.map((id) => DOC_MAP[id]).filter(Boolean);
}

function parseUtcDayMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return NaN;
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Evaluates source freshness, link reachability, URL authenticity, and archival warnings.
 * @param {object} record
 * @param {string} referenceDate YYYY-MM-DD
 * @returns {{
 *   status: 'fresh'|'review_due_soon'|'stale'|'unavailable'|'archived'|'broadcaster'|'missing_provenance',
 *   label: string,
 *   ageDays: number|null,
 *   isStale: boolean,
 *   isUnavailable: boolean,
 *   needsAttention: boolean,
 *   warnings: string[]
 * }}
 */
export function evaluateRecordFreshness(record, referenceDate) {
  const warnings = [];
  const urlCheck = validateOfficialSourceUrl(record?.sourceUrl);
  const verifiedMs = parseUtcDayMs(record?.lastVerifiedDate);
  const refMs = parseUtcDayMs(referenceDate);
  const cadence =
    Number.isFinite(record?.reviewCadenceDays) && record.reviewCadenceDays > 0
      ? record.reviewCadenceDays
      : 90;

  if (!urlCheck.valid || !urlCheck.isOfficialDomain || !Number.isFinite(verifiedMs)) {
    warnings.push(
      'Missing valid official HTTPS .gov.in/.nic.in URL or last-verified date. Confirm directly with the department.',
    );
    return {
      status: 'missing_provenance',
      label: 'Missing provenance',
      ageDays: null,
      isStale: true,
      isUnavailable: record?.accessStatus === 'unavailable',
      needsAttention: true,
      warnings,
    };
  }

  const ageDays = Number.isFinite(refMs) ? Math.floor((refMs - verifiedMs) / MS_PER_DAY) : null;
  const isUnavailable = record?.accessStatus === 'unavailable';
  const isArchived = record?.layer === 'archived_official' || record?.driveStatus === 'archived';
  const isBroadcaster =
    record?.layer === 'broadcaster_report' || record?.driveStatus === 'broadcaster_report';

  if (isUnavailable) {
    warnings.push(
      'Source webpage was unavailable during the last direct check. Re-verify hours, species, or camp dates directly before travel.',
    );
  }
  if (isArchived) {
    warnings.push(
      'Archived historical record retained for context only — does NOT establish current availability or active advisories.',
    );
  }
  if (isBroadcaster) {
    warnings.push(
      'Public broadcaster report only — an official signed district order has not been verified here.',
    );
  }

  let isFuture = false;
  let isStaleByAge = false;
  let isDueSoon = false;
  if (ageDays !== null) {
    if (ageDays < 0) {
      isFuture = true;
      warnings.push(
        `Last-verified date (${record.lastVerifiedDate}) is ahead of reference date (${referenceDate}); check clock or publication metadata.`,
      );
    } else if (ageDays >= cadence) {
      isStaleByAge = true;
      warnings.push(
        `Last verified ${ageDays} days ago (exceeds ${cadence}-day review cadence). Confirm current details directly.`,
      );
    } else if (ageDays >= Math.floor(cadence * 0.7)) {
      isDueSoon = true;
      warnings.push(
        `Review due soon: verified ${ageDays} days ago (${cadence}-day review cadence).`,
      );
    }
  }

  if (record?.scheduleStatus === 'stale_roster') {
    warnings.push(
      'Derived from an older government roster PDF; current facility operation is unverified.',
    );
  }

  const isStale = isStaleByAge || isArchived || record?.scheduleStatus === 'stale_roster';

  if (isUnavailable) {
    return {
      status: 'unavailable',
      label: 'Source link unavailable',
      ageDays,
      isStale,
      isUnavailable: true,
      needsAttention: true,
      warnings,
    };
  }
  if (isArchived) {
    return {
      status: 'archived',
      label: 'Archived (historical)',
      ageDays,
      isStale: true,
      isUnavailable: false,
      needsAttention: true,
      warnings,
    };
  }
  if (isBroadcaster) {
    return {
      status: 'broadcaster',
      label: 'Broadcaster report',
      ageDays,
      isStale: isStaleByAge,
      isUnavailable: false,
      needsAttention: true,
      warnings,
    };
  }
  if (isStale) {
    return {
      status: 'stale',
      label: 'Stale / review overdue',
      ageDays,
      isStale: true,
      isUnavailable: false,
      needsAttention: true,
      warnings,
    };
  }
  if (isDueSoon || isFuture) {
    return {
      status: 'review_due_soon',
      label: isFuture ? 'Date skew — check source' : 'Review due soon',
      ageDays,
      isStale: false,
      isUnavailable: false,
      needsAttention: true,
      warnings,
    };
  }
  return {
    status: 'fresh',
    label: 'Recently verified',
    ageDays,
    isStale: false,
    isUnavailable: false,
    needsAttention: false,
    warnings,
  };
}

/**
 * Builds distinct sorted facet options across facilities or vaccination records.
 */
export function buildFacilityFacets(facilities = []) {
  const states = [...new Set(facilities.map((r) => r.state).filter(Boolean))].sort();
  const districts = [...new Set(facilities.map((r) => r.district).filter(Boolean))].sort();
  const departments = [...new Set(facilities.map((r) => r.department).filter(Boolean))].sort();
  return { states, districts, departments };
}

export function buildDistrictsForState(records = [], stateFilter = '') {
  const scoped = stateFilter ? records.filter((r) => r.state === stateFilter) : records;
  return [...new Set(scoped.map((r) => r.district).filter(Boolean))].sort();
}

/**
 * Filters and sorts government veterinary facilities.
 */
export function filterFacilities(facilities = [], filters = {}, referenceDate = '') {
  const query = String(filters.query ?? '').trim().toLowerCase();
  const state = filters.state || '';
  const district = filters.district || '';
  const department = filters.department || '';
  const species = filters.species || '';
  const service = filters.service || '';
  const attentionOnly = Boolean(filters.attentionOnly);
  const sortBy = filters.sortBy || 'verified_desc';

  const filtered = facilities.filter((record) => {
    if (state && record.state !== state) return false;
    if (district && record.district !== district) return false;
    if (department && record.department !== department) return false;
    if (species && !(record.speciesSupported || []).includes(species)) return false;
    if (service && !(record.services || []).includes(service)) return false;

    if (attentionOnly) {
      const freshness = evaluateRecordFreshness(record, referenceDate);
      if (!freshness.needsAttention) return false;
    }

    if (query) {
      const haystack = [
        record.name,
        record.facilityCode,
        record.facilityType,
        record.state,
        record.district,
        record.jurisdiction,
        record.department,
        record.publishedSchedule,
        record.sourceName,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
    if (sortBy === 'state_asc') {
      const stateCmp = a.state.localeCompare(b.state);
      return stateCmp !== 0 ? stateCmp : a.name.localeCompare(b.name);
    }
    if (sortBy === 'verified_asc') {
      return (a.lastVerifiedDate || '').localeCompare(b.lastVerifiedDate || '');
    }
    // default: verified_desc
    return (b.lastVerifiedDate || '').localeCompare(a.lastVerifiedDate || '');
  });
}

/**
 * Filters vaccination calendar drives and national schedules.
 */
export function filterVaccinationCalendar(records = [], filters = {}, referenceDate = '') {
  const query = String(filters.query ?? '').trim().toLowerCase();
  const species = filters.species || '';
  const state = filters.state || '';
  const seasonWindow = filters.seasonWindow || '';
  const driveStatus = filters.driveStatus || '';
  const attentionOnly = Boolean(filters.attentionOnly);

  return records.filter((record) => {
    if (species && !(record.speciesSupported || []).includes(species)) return false;
    if (state && record.state !== state && record.state !== 'National') return false;
    if (seasonWindow && record.seasonWindow !== seasonWindow) return false;
    if (driveStatus && record.driveStatus !== driveStatus) return false;

    if (attentionOnly) {
      const freshness = evaluateRecordFreshness(record, referenceDate);
      if (!freshness.needsAttention) return false;
    }

    if (query) {
      const haystack = [
        record.diseaseName,
        record.programme,
        record.programmeCode,
        record.state,
        record.district,
        record.jurisdiction,
        record.department,
        record.doseSchedule,
        record.targetAge,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Computes summary counts across facilities, vaccination entries, and emergency channels.
 */
export function computeDirectoryStats(
  facilities = [],
  drives = [],
  emergencyChannels = [],
  referenceDate = '',
) {
  const all = [...facilities, ...drives, ...emergencyChannels];
  let staleCount = 0;
  let unavailableCount = 0;
  for (const item of all) {
    const freshness = evaluateRecordFreshness(item, referenceDate);
    if (freshness.isUnavailable) unavailableCount += 1;
    if (freshness.isStale) staleCount += 1;
  }
  return {
    facilityCount: facilities.length,
    driveCount: drives.length,
    emergencyCount: emergencyChannels.length,
    staleCount,
    unavailableCount,
    statesCovered: new Set(facilities.map((f) => f.state).filter((s) => s && s !== 'National'))
      .size,
  };
}

/**
 * Computes preparation checklist completion stats.
 */
export function computeChecklistProgress(completedIds = [], items = PREPARATION_CHECKLIST_ITEMS) {
  const validIds = new Set(items.map((item) => item.id));
  const completed = new Set(completedIds.filter((id) => validIds.has(id))).size;
  const total = items.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, percent };
}

/**
 * Builds a privacy-redacted local report draft for inaccurate or inaccessible service information.
 * Never transmits anything externally.
 */
export function createIssueReportDraft({
  targetId,
  targetTitle,
  targetSourceUrl = '',
  issueCategory,
  accessibilityBarrier = 'none',
  observedDate,
  summary,
  referenceNote = '',
}) {
  const scan = scanSensitiveInput(`${summary} ${referenceNote}`);
  const summaryClean = redactSensitiveText(String(summary ?? '').trim());
  const refClean = String(referenceNote ?? '').trim()
    ? maskReferenceCode(referenceNote)
    : { masked: '', redactionCount: 0, categories: [] };

  const id = `rpt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const categories = [...new Set([...scan.categories, ...summaryClean.categories, ...refClean.categories])];

  return {
    id,
    createdAt: new Date().toISOString(),
    targetId: String(targetId ?? ''),
    targetTitle: String(targetTitle ?? 'Unspecified listing'),
    targetSourceUrl: String(targetSourceUrl ?? ''),
    issueCategory,
    issueCategoryLabel: getReportIssueLabel(issueCategory),
    accessibilityBarrier,
    accessibilityBarrierLabel: getAccessibilityBarrierLabel(accessibilityBarrier),
    observedDate,
    summary: summaryClean.text,
    referenceMasked: refClean.masked,
    redactedCount: summaryClean.redactionCount + refClean.redactionCount,
    redactedCategories: categories,
    submissionStatus: 'draft_local_only',
    submittedToGovernment: false,
  };
}

/**
 * Creates a masked local acknowledgement/reference tracker record.
 */
export function createReferenceEntry({
  linkedFacilityId = '',
  referenceCode,
  officeName,
  channel = '',
  recordedDate,
  note = '',
}) {
  const codeMasked = maskReferenceCode(referenceCode);
  const officeClean = redactSensitiveText(String(officeName ?? '').trim());
  const channelClean = redactSensitiveText(String(channel ?? '').trim());
  const noteClean = redactSensitiveText(String(note ?? '').trim());

  const redactionCount =
    codeMasked.redactionCount +
    officeClean.redactionCount +
    channelClean.redactionCount +
    noteClean.redactionCount;
  const categories = [
    ...new Set([
      ...codeMasked.categories,
      ...officeClean.categories,
      ...channelClean.categories,
      ...noteClean.categories,
    ]),
  ];

  return {
    id: `ref-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    linkedFacilityId,
    referenceMasked: codeMasked.masked,
    officeName: officeClean.text,
    channel: channelClean.text || 'Official channel (unspecified)',
    recordedDate,
    note: noteClean.text,
    redactionCount,
    redactedCategories: categories,
  };
}

/**
 * Builds a printable Markdown summary covering saved prep, reports, and masked references.
 */
export function buildMarkdownExport({
  selectedFacility = null,
  savedDriveIds = [],
  drives = [],
  completedChecklistIds = [],
  reports = [],
  references = [],
  referenceDate = '',
}) {
  const savedDrives = drives.filter((d) => savedDriveIds.includes(d.id));
  const completedSet = new Set(completedChecklistIds);
  const lines = [
    '# State Veterinary Service & Livestock Vaccination Checklist',
    '',
    `> ${GUIDANCE_BANNER}`,
    '',
    `- Reference date: ${referenceDate || 'unspecified'}`,
    '- Local export only: No government application or report was submitted.',
    '',
  ];

  if (selectedFacility) {
    lines.push('## Selected Facility');
    lines.push(`- Name: ${selectedFacility.name}`);
    lines.push(`- Jurisdiction: ${selectedFacility.jurisdiction}`);
    lines.push(`- Department: ${selectedFacility.department}`);
    lines.push(`- Last verified: ${selectedFacility.lastVerifiedDate}`);
    lines.push(`- Source URL: ${selectedFacility.sourceUrl}`);
    lines.push('');
  }

  lines.push('## Saved Vaccination Calendar Reminders (Confirm Local Dates)');
  if (savedDrives.length === 0) {
    lines.push('- None saved yet.');
  } else {
    for (const drive of savedDrives) {
      lines.push(
        `- ${drive.diseaseName} (${drive.programme}) — ${drive.seasonLabel} | Source: ${drive.sourceUrl} (verified ${drive.lastVerifiedDate})`,
      );
    }
  }
  lines.push('');

  lines.push('## Preparation Checklist');
  for (const item of PREPARATION_CHECKLIST_ITEMS) {
    const mark = completedSet.has(item.id) ? 'x' : ' ';
    lines.push(`- [${mark}] Step ${item.step}: ${item.label}`);
  }
  lines.push('');

  lines.push('## Masked Reference Notes (Local Only)');
  if (references.length === 0) {
    lines.push('- None recorded.');
  } else {
    for (const ref of references) {
      lines.push(`- ${ref.referenceMasked} | ${ref.officeName} | ${ref.recordedDate} | ${ref.channel}`);
    }
  }
  lines.push('');

  lines.push('## Inaccurate / Inaccessible Info Report Drafts (NOT Submitted)');
  if (reports.length === 0) {
    lines.push('- None drafted.');
  } else {
    for (const rpt of reports) {
      lines.push(
        `- [${rpt.observedDate}] ${rpt.targetTitle} — ${rpt.issueCategoryLabel} (Accessibility: ${rpt.accessibilityBarrierLabel}): ${rpt.summary}`,
      );
    }
  }

  return lines.join('\n');
}

/**
 * Builds a spreadsheet-safe CSV export of report drafts with formula injection neutralization.
 */
export function buildReportsCsvExport(reports = []) {
  const headers = [
    'DraftID',
    'ObservedDate',
    'TargetListing',
    'IssueCategory',
    'AccessibilityBarrier',
    'MaskedReference',
    'Summary',
    'SourceURL',
    'SubmissionStatus',
  ];
  const rows = [headers.map(sanitizeCsvCell).join(',')];
  for (const rpt of reports) {
    rows.push(
      [
        rpt.id,
        rpt.observedDate,
        rpt.targetTitle,
        rpt.issueCategoryLabel,
        rpt.accessibilityBarrierLabel,
        rpt.referenceMasked || '',
        rpt.summary,
        rpt.targetSourceUrl || '',
        'DRAFT_LOCAL_ONLY_NOT_SUBMITTED',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

/**
 * Builds a segregated JSON snapshot distinguishing local drafts from official records.
 */
export function buildWorkspaceJsonExport({
  savedDriveIds = [],
  completedChecklistIds = [],
  reports = [],
  references = [],
  referenceDate = '',
}) {
  return JSON.stringify(
    {
      disclaimer: GUIDANCE_BANNER,
      referenceDate,
      dataLayer: 'local_user_workspace_not_official',
      submittedToGovernment: false,
      savedVaccinationDriveIds: savedDriveIds,
      completedChecklistIds,
      maskedReferences: references,
      inaccurateInfoReportDrafts: reports,
    },
    null,
    2,
  );
}

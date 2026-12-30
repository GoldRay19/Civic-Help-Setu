/**
 * Pure domain logic for Emergency Sanitation & Safe Waste Collection Service
 * Directory (#8058).
 *
 * Includes:
 * - Freshness SLA & linked stale-source propagation
 * - Duplicate location normalization, clustering, and conflict warnings
 * - Changed service hours detection and diff formatting
 * - Routine civic complaint vs immediate public-health hazard separation
 * - Multi-facet filtering, sorting, and dataset audit metrics
 * - Review queue packet builder (checksummed, PII-redacted, local-only)
 * - Unsafe DIY handling instruction detector
 */

import {
  AUTHORITIES,
  DIRECTORY_META,
  FACILITY_TYPE_META,
  OFFICIAL_SOURCES,
  RECORD_STATUS_META,
  REVIEW_REASON_META,
  STATE_PROFILES,
  TRIAGE_META,
} from './catalog.js';
import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { ALLOWED_REVIEW_STATUSES, isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86400000;

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Deterministic non-cryptographic checksum (FNV-1a 32-bit hex) for local review items.
 */
export function fnv1aChecksum(text = '') {
  let hash = 0x811c9dc5;
  const str = String(text);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Evaluates freshness of an ISO date string relative to `referenceDate`.
 */
export function evaluateFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterDays = DIRECTORY_META.recordAgingAfterDays,
    staleAfterDays = DIRECTORY_META.recordStaleAfterDays,
  } = {},
) {
  const refMs = parseUtcDate(referenceDate);
  const dateMs = parseUtcDate(isoDate);

  if (refMs === null || dateMs === null) {
    return {
      state: 'unknown',
      ageDays: null,
      label: 'Last-confirmed date not published',
      lastVerifiedAt: '',
    };
  }

  const ageDays = Math.max(0, Math.round((refMs - dateMs) / MS_PER_DAY));
  if (ageDays > staleAfterDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d ago — older than ${staleAfterDays}d window)`,
      lastVerifiedAt: isoDate,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: 'aging',
      ageDays,
      label: `Aging (${ageDays}d ago — re-check before travelling)`,
      lastVerifiedAt: isoDate,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Confirmed today' : `Fresh (${ageDays}d ago)`,
    lastVerifiedAt: isoDate,
  };
}

/**
 * Computes combined freshness for a listing, including linked stale official sources.
 */
export function getRecordFreshness(
  record,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const recordFreshness = evaluateFreshness(record?.lastConfirmedAt, {
    referenceDate,
    agingAfterDays: DIRECTORY_META.recordAgingAfterDays,
    staleAfterDays: DIRECTORY_META.recordStaleAfterDays,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSourceTitles = [];

  for (const sid of record?.sourceIds || []) {
    const source = sourceMap.get(sid);
    if (!source) continue;
    const sla = source.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays;
    const sf = evaluateFreshness(source.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor(sla / 2),
      staleAfterDays: sla,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') {
      staleSourceTitles.push(source.title);
    }
  }

  const isStale =
    recordFreshness.state === 'stale' ||
    record?.status === 'stale' ||
    staleSourceTitles.length > 0;

  return {
    ...recordFreshness,
    staleSourceCount: staleSourceTitles.length,
    staleSourceTitles,
    isStale,
    needsAttention:
      isStale ||
      recordFreshness.state === 'unknown' ||
      ['conflicting', 'incomplete', 'unavailable', 'duplicate_flagged'].includes(
        record?.status,
      ),
  };
}

/**
 * Normalizes jurisdiction + ward + location text into a canonical key for
 * deterministic duplicate-location detection.
 */
export function normalizeLocationKey(record = {}) {
  const cleanPart = (val) =>
    String(val || '')
      .toLowerCase()
      .replace(/\b(?:near|opposite|opp|beside|behind|at|the|gate|road|rd|street|st)\b/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, '-');

  return [
    cleanPart(record.stateId),
    cleanPart(record.districtId),
    cleanPart(record.wardLabel),
    cleanPart(record.locationText),
  ]
    .filter(Boolean)
    .join('::');
}

/**
 * Detects duplicate physical locations across listings by:
 * 1. Canonicalized district + ward + location key match
 * 2. Explicit `duplicateOfId` linkage
 * Returns clusters and a map from recordId -> list of matching sibling IDs.
 */
export function detectDuplicateLocations(records = []) {
  const keyGroups = new Map();
  const byId = new Map(records.map((r) => [r.id, r]));

  for (const rec of records) {
    const key = normalizeLocationKey(rec);
    if (!key) continue;
    const list = keyGroups.get(key) || [];
    list.push(rec.id);
    keyGroups.set(key, list);
  }

  const parent = new Map(records.map((r) => [r.id, r.id]));
  const find = (x) => {
    let cur = x;
    while (parent.get(cur) !== cur) cur = parent.get(cur);
    return cur;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (const ids of keyGroups.values()) {
    if (ids.length > 1) {
      for (let i = 1; i < ids.length; i += 1) {
        union(ids[0], ids[i]);
      }
    }
  }

  for (const rec of records) {
    if (rec.duplicateOfId && byId.has(rec.duplicateOfId)) {
      union(rec.id, rec.duplicateOfId);
    }
  }

  const groupMap = new Map();
  for (const rec of records) {
    const root = find(rec.id);
    const list = groupMap.get(root) || [];
    list.push(rec);
    groupMap.set(root, list);
  }

  const clusters = [];
  const matchesById = {};

  for (const group of groupMap.values()) {
    if (group.length < 2) continue;
    const ids = group.map((g) => g.id);
    const locationSample = group[0].locationText;
    const wardLabel = group[0].wardLabel;
    const hoursSet = new Set(
      group.map((g) =>
        g.serviceWindow?.published ? g.serviceWindow.windowText : 'UNPUBLISHED',
      ),
    );
    const hasHoursMismatch = hoursSet.size > 1;
    clusters.push({
      clusterKey: `${group[0].districtId}:${wardLabel}:${ids[0]}`,
      wardLabel,
      districtId: group[0].districtId,
      locationText: locationSample,
      recordIds: ids,
      hasHoursMismatch,
      records: group,
    });
    for (const id of ids) {
      matchesById[id] = ids.filter((other) => other !== id);
    }
  }

  return { clusters, matchesById };
}

/**
 * Inspects a listing's service window for published changes compared with a
 * prior notice.
 */
export function evaluateServiceHourChange(record = {}) {
  const sw = record?.serviceWindow || {};
  const previous = sw.previousWindowText ? String(sw.previousWindowText).trim() : '';
  const current = sw.published && sw.windowText ? String(sw.windowText).trim() : '';
  const changed =
    Boolean(sw.changedFromPrevious) ||
    (Boolean(previous) && previous !== current);

  return {
    hasChanged: changed,
    published: Boolean(sw.published),
    previousWindow: previous || null,
    currentWindow: current || null,
    changedAt: sw.windowChangedAt || null,
    summary: !changed
      ? 'No published change from previous notice'
      : `Hours changed on ${sw.windowChangedAt || 'unknown date'}: "${previous || 'Previous not published'}" → "${current || 'Not published'}"`,
  };
}

/**
 * Lists all records with changed service hours in deterministic order.
 */
export function detectChangedServiceHours(records = []) {
  return records
    .map((record) => ({
      record,
      change: evaluateServiceHourChange(record),
    }))
    .filter((item) => item.change.hasChanged);
}

/**
 * Separates routine civic complaints from immediate public-health hazards.
 */
export function partitionByTriage(records = []) {
  const routine = [];
  const immediateHazards = [];
  for (const rec of records) {
    if (rec.triageClass === 'immediate_hazard') {
      immediateHazards.push(rec);
    } else {
      routine.push(rec);
    }
  }
  return { routine, immediateHazards };
}

/**
 * Classifies a plain-language user situation into routine vs immediate hazard
 * without diagnosing medical emergencies or offering DIY handling steps.
 */
export function classifyReportTriage(description = '') {
  const text = String(description || '').toLowerCase();
  const hazardTerms = [
    'chemical',
    'toxic',
    'acid',
    'fume',
    'spill',
    'drum',
    'needle',
    'syringe',
    'sharp',
    'biomedical',
    'medical waste',
    'blood',
    'sewage',
    'raw sewage',
    'contaminated water',
    'manhole',
    'septic',
    'dead animal',
    'carcass',
    'industrial sludge',
  ];

  const matched = hazardTerms.filter((term) => text.includes(term));
  if (matched.length > 0) {
    return {
      triageClass: 'immediate_hazard',
      matchedSignals: matched,
      meta: TRIAGE_META.immediate_hazard,
      recommendedAuthorityId: 'spcb-pcc',
    };
  }
  return {
    triageClass: 'routine_civic',
    matchedSignals: [],
    meta: TRIAGE_META.routine_civic,
    recommendedAuthorityId: 'ulb-sanitation',
  };
}

const UNSAFE_INSTRUCTION_RULES = [
  {
    id: 'handle_hazard',
    pattern: /\b(?:touch|pick\s+up|move|open|scoop|bag|collect)\s+(?:the\s+)?(?:chemical|toxic|hazardous|biomedical|medical|sharps?|needles?|syringes?|drums?)\b/i,
    label: 'Direct physical contact with hazardous or biomedical waste',
  },
  {
    id: 'bare_hands',
    pattern: /\b(?:handle|clean|remove|pick\s+up)\b[^.]{0,40}\bbare\s+hands?\b/i,
    label: 'Handling waste with bare hands',
  },
  {
    id: 'confined_space',
    pattern: /\b(?:enter|climb\s+into|go\s+into|descend\s+into)\s+(?:the\s+|a\s+)?(?:sewer|manhole|septic\s+tank|flooded\s+drain)\b/i,
    label: 'Entering a confined sewer, manhole, or septic tank',
  },
  {
    id: 'burn_or_mix',
    pattern: /\b(?:burn|ignite)\s+(?:hazardous|plastic|medical|mixed)\s+waste\b|\bmix\s+(?:bleach|chemicals?|unknown\s+liquids?)\b/i,
    label: 'Burning hazardous waste or mixing unknown chemicals',
  },
  {
    id: 'drain_dump',
    pattern: /\bpour\s+(?:chemicals?|waste|oil|sludge)\s+into\s+(?:the\s+)?drain\b/i,
    label: 'Pouring hazardous material into a drain',
  },
];

const NEGATION_PREFIX_RE = /\b(?:do\s+not|don't|never|avoid|must\s+not|should\s+not|no)\s+(?:\w+\s+){0,2}$/i;

/**
 * Flags unsafe DIY handling instructions while allowing explicit negated safety
 * warnings such as "Do not touch discarded sharps" or "Never enter sewers".
 */
export function checkForUnsafeHandlingInstructions(text = '') {
  const input = String(text || '');
  const violations = [];

  for (const rule of UNSAFE_INSTRUCTION_RULES) {
    const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`;
    const re = new RegExp(rule.pattern.source, flags);
    let match = re.exec(input);
    while (match !== null) {
      const before = input.slice(Math.max(0, match.index - 32), match.index);
      if (!NEGATION_PREFIX_RE.test(before)) {
        violations.push({
          ruleId: rule.id,
          label: rule.label,
          excerpt: match[0],
        });
      }
      match = re.exec(input);
    }
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

/**
 * Multi-facet filter for service records.
 */
export function filterServiceRecords(
  records = [],
  filters = {},
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const { matchesById } = detectDuplicateLocations(records);

  return records.filter((rec) => {
    if (filters.stateId && filters.stateId !== 'all' && rec.stateId !== filters.stateId) {
      return false;
    }
    if (
      filters.districtId &&
      filters.districtId !== 'all' &&
      rec.districtId !== filters.districtId
    ) {
      return false;
    }
    if (
      filters.facilityType &&
      filters.facilityType !== 'all' &&
      rec.facilityType !== filters.facilityType
    ) {
      return false;
    }
    if (
      filters.triageClass &&
      filters.triageClass !== 'all' &&
      rec.triageClass !== filters.triageClass
    ) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && rec.status !== filters.status) {
      return false;
    }
    if (filters.requireStepFree && rec.accessibility?.stepFreeAccess !== 'yes') {
      return false;
    }
    if (filters.requireAccessibleStall && rec.accessibility?.accessibleStall !== 'yes') {
      return false;
    }
    if (filters.requireHandwashing && rec.accessibility?.handwashingStation !== 'yes') {
      return false;
    }
    if (filters.requirePublishedHours && !rec.serviceWindow?.published) {
      return false;
    }
    if (filters.onlyChangedHours && !evaluateServiceHourChange(rec).hasChanged) {
      return false;
    }
    if (filters.onlyDuplicates) {
      const hasDup = Boolean(matchesById[rec.id]?.length) || rec.status === 'duplicate_flagged';
      if (!hasDup) return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const fr = getRecordFreshness(rec, { sources, referenceDate });
      if (filters.freshness === 'stale' && !fr.isStale) return false;
      if (filters.freshness === 'fresh' && fr.state !== 'fresh') return false;
      if (filters.freshness === 'unknown' && fr.state !== 'unknown') return false;
    }
    if (query) {
      const haystack = [
        rec.id,
        rec.name,
        rec.wardLabel,
        rec.locationText,
        rec.stateId,
        rec.districtId,
        FACILITY_TYPE_META[rec.facilityType]?.label || '',
        TRIAGE_META[rec.triageClass]?.label || '',
        rec.serviceWindow?.windowText || '',
        rec.uncertaintyNote || '',
        rec.reportingNote || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

const STATUS_PRIORITY = {
  conflicting: 1,
  unavailable: 2,
  duplicate_flagged: 3,
  stale: 4,
  incomplete: 5,
  verified: 6,
};

/**
 * Sorts filtered listings deterministically.
 */
export function sortServiceRecords(
  records = [],
  sortBy = 'hazard_first',
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const list = [...records];
  list.sort((a, b) => {
    if (sortBy === 'hazard_first') {
      const ha = a.triageClass === 'immediate_hazard' ? 0 : 1;
      const hb = b.triageClass === 'immediate_hazard' ? 0 : 1;
      if (ha !== hb) return ha - hb;
      const pa = STATUS_PRIORITY[a.status] ?? 99;
      const pb = STATUS_PRIORITY[b.status] ?? 99;
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'recently_confirmed') {
      const da = parseUtcDate(a.lastConfirmedAt) ?? -1;
      const db = parseUtcDate(b.lastConfirmedAt) ?? -1;
      if (da !== db) return db - da;
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'needs_attention') {
      const fa = getRecordFreshness(a, { sources, referenceDate }).needsAttention ? 0 : 1;
      const fb = getRecordFreshness(b, { sources, referenceDate }).needsAttention ? 0 : 1;
      if (fa !== fb) return fa - fb;
      return (STATUS_PRIORITY[a.status] ?? 99) - (STATUS_PRIORITY[b.status] ?? 99);
    }
    return a.name.localeCompare(b.name);
  });
  return list;
}

/**
 * Builds high-level counts and data-health summary for dashboard cards & tests.
 */
export function buildDatasetAudit(
  records = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
) {
  const dupInfo = detectDuplicateLocations(records);
  const changedHours = detectChangedServiceHours(records);
  const { routine, immediateHazards } = partitionByTriage(records);

  let verifiedCount = 0;
  let staleRecordCount = 0;
  let unavailableCount = 0;
  let conflictingCount = 0;
  let incompleteCount = 0;
  let unpublishedHoursCount = 0;

  for (const rec of records) {
    const fr = getRecordFreshness(rec, { sources, referenceDate });
    if (rec.status === 'verified' && !fr.isStale) verifiedCount += 1;
    if (fr.isStale) staleRecordCount += 1;
    if (rec.status === 'unavailable') unavailableCount += 1;
    if (rec.status === 'conflicting') conflictingCount += 1;
    if (rec.status === 'incomplete') incompleteCount += 1;
    if (!rec.serviceWindow?.published) unpublishedHoursCount += 1;
  }

  let staleSourcesCount = 0;
  for (const src of sources) {
    const sla = src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays;
    const sf = evaluateFreshness(src.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor(sla / 2),
      staleAfterDays: sla,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') staleSourcesCount += 1;
  }

  return {
    totalRecords: records.length,
    routineCount: routine.length,
    immediateHazardCount: immediateHazards.length,
    verifiedCount,
    staleRecordCount,
    unavailableCount,
    conflictingCount,
    incompleteCount,
    unpublishedHoursCount,
    duplicateClusterCount: dupInfo.clusters.length,
    changedHoursCount: changedHours.length,
    staleSourcesCount,
  };
}

/**
 * Resolves responsible authority and official portal references for a state/authority choice.
 */
export function resolveAuthorityInfo(
  stateId = 'odisha',
  authorityId = 'ulb-sanitation',
  sources = OFFICIAL_SOURCES,
) {
  const state = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[0];
  const authority = AUTHORITIES.find((a) => a.id === authorityId) || AUTHORITIES[0];
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const portalIds = Array.from(
    new Set([...(authority.officialPortalIds || []), ...(state.stateSourceIds || [])]),
  );
  const portals = portalIds.map((id) => sourceMap.get(id)).filter(Boolean);
  return { state, authority, portals };
}

/**
 * Creates a privacy-redacted, checksum-tagged local review-queue entry.
 */
export function buildReviewQueueEntry(input = {}, records = []) {
  const target = records.find((r) => r.id === input.recordId);
  const cleanSummary = redactUserText(input.summary || '', { max: 1200, multiline: true });
  const cleanProposedWindow = redactUserText(input.proposedWindow || '', {
    max: 160,
    multiline: false,
  });
  const cleanRole = redactUserText(input.reporterRole || '', { max: 60, multiline: false });
  const referenceIdMasked = maskReferenceId(input.referenceId || '');
  const evidenceUrl = safeOfficialUrl(input.evidenceUrl || '');
  const flaggedAt = isValidIsoDate(input.flaggedAt)
    ? input.flaggedAt
    : DIRECTORY_META.referenceDate;
  const observedDate = isValidIsoDate(input.observedDate) ? input.observedDate : '';

  const previousWindow = target?.serviceWindow?.published
    ? target.serviceWindow.windowText
    : '';

  const payloadForHash = JSON.stringify({
    recordId: input.recordId || '',
    reason: input.reason || '',
    previousWindow,
    proposedWindow: cleanProposedWindow,
    summary: cleanSummary,
    duplicateTargetId: input.duplicateTargetId || '',
    observedDate,
  });

  const checksum = fnv1aChecksum(payloadForHash);

  const safeId = (val) => String(val || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);

  return {
    id: `rev-local-${checksum}`,
    recordId: safeId(input.recordId),
    reason: redactUserText(input.reason || '', { max: 60, multiline: false }),
    status: 'pending_review',
    reporterRole: cleanRole,
    flaggedAt,
    observedDate,
    duplicateTargetId: safeId(input.duplicateTargetId),
    previousWindow,
    proposedWindow: cleanProposedWindow,
    summary: cleanSummary,
    evidenceUrl,
    referenceIdMasked,
    checksum,
    dataKind: 'illustrative_demo',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

/**
 * Transitions a review-queue item status safely.
 */
export function transitionReviewQueueStatus(queue = [], itemId, nextStatus) {
  if (!ALLOWED_REVIEW_STATUSES.includes(nextStatus)) {
    return queue;
  }
  return queue.map((item) =>
    item.id === itemId ? { ...item, status: nextStatus } : item,
  );
}

/**
 * Builds a low-bandwidth plain-text brief suitable for copying or printing.
 */
export function buildPrintableRecordBrief(
  record,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
) {
  if (!record) return '';
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const freshness = getRecordFreshness(record, { sources, referenceDate });
  const hourChange = evaluateServiceHourChange(record);
  const typeLabel = FACILITY_TYPE_META[record.facilityType]?.label || record.facilityType;
  const triageLabel = TRIAGE_META[record.triageClass]?.label || record.triageClass;
  const statusLabel = RECORD_STATUS_META[record.status]?.label || record.status;

  const lines = [
    `${record.name} [${record.id}]`,
    `Type: ${typeLabel} | Triage: ${triageLabel} | Status: ${statusLabel}`,
    `Location: ${record.wardLabel}, ${record.locationText} (${record.districtId}, ${record.stateId})`,
    `Data provenance: Illustrative sample record (not live status)`,
    `Service window: ${
      record.serviceWindow?.published
        ? record.serviceWindow.windowText
        : 'Not published by responsible authority'
    }`,
  ];

  if (hourChange.hasChanged) {
    lines.push(`Hours change notice: ${hourChange.summary}`);
  }
  lines.push(
    `Last confirmed: ${
      record.lastConfirmedAt
        ? `${record.lastConfirmedAt} (${freshness.label})`
        : 'Not published'
    }`,
  );
  if (freshness.staleSourceTitles.length > 0) {
    lines.push(`Stale linked sources: ${freshness.staleSourceTitles.join('; ')}`);
  }
  lines.push(`Uncertainty: ${record.uncertaintyNote || 'Verify locally with the responsible authority.'}`);
  lines.push('Official sources:');
  for (const sid of record.sourceIds || []) {
    const src = sourceMap.get(sid);
    if (!src) continue;
    lines.push(`- ${src.title} (${src.jurisdiction}, verified ${src.lastVerifiedAt}): ${safeOfficialUrl(src.url)}`);
  }
  return lines.join('\n');
}

/**
 * Formats review reason label safely.
 */
export function getReviewReasonLabel(reason) {
  return REVIEW_REASON_META[reason]?.label || reason;
}

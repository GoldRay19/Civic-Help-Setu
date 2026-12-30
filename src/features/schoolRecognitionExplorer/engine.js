/**
 * @file engine.js
 * @description Pure query, searchable timeline, version comparison, evidence
 * bundle export (JSON + formula-safe CSV), KPI summary, and human editorial
 * review workflow engine for Issue #5620.
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_STATES,
  DATA_STATE_LABELS,
  DOCUMENT_TYPE_LABELS,
  EDITORIAL_STATES,
  EDITORIAL_TRANSITIONS,
  MANDATORY_SCOPE_DISCLAIMER,
  RECOGNITION_STATUS_LABELS,
  SOURCE_LAYERS,
  compareVersions,
  computeDeterministicDigest,
  detectCrossAuthorityMix,
  jurisdictionMatches,
  parseUtcMs,
  periodsOverlap,
} from './schemas.js';
import {
  canPerformEditorialReview,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizeExportObject,
} from './privacy.js';
import { evaluateRecordFreshness } from './ingestion.js';

/**
 * Builds lookup maps for jurisdictions, authorities, and facilities.
 */
export function buildLookupMaps({ jurisdictions = [], authorities = [], facilities = [] }) {
  return {
    jurisdictionMap: new Map(jurisdictions.map((j) => [j.id, j])),
    authorityMap: new Map(authorities.map((a) => [a.id, a])),
    facilityMap: new Map(facilities.map((f) => [f.id, f])),
  };
}

/**
 * Computes cascading dropdown options strictly constrained by parent selections.
 */
export function getJurisdictionFilterOptions(jurisdictions = [], authorities = [], filters = {}) {
  const nonUnion = jurisdictions.filter((j) => j.level !== 'union');
  const states = Array.from(new Set(nonUnion.map((j) => j.stateName).filter(Boolean))).sort();

  const districts = Array.from(
    new Set(
      nonUnion
        .filter((j) => (!filters.stateName || j.stateName === filters.stateName) && j.districtName)
        .map((j) => j.districtName),
    ),
  ).sort();

  const blocks = Array.from(
    new Set(
      nonUnion
        .filter(
          (j) =>
            (!filters.stateName || j.stateName === filters.stateName) &&
            (!filters.districtName || j.districtName === filters.districtName) &&
            j.blockOrZoneName,
        )
        .map((j) => j.blockOrZoneName),
    ),
  ).sort();

  const jurisdictionMap = new Map(jurisdictions.map((j) => [j.id, j]));
  const authorityOptions = authorities.filter((auth) => {
    if (!filters.stateName) return true;
    const node = jurisdictionMap.get(auth.jurisdictionId);
    if (!node) return false;
    if (node.level === 'union') return true;
    if (node.stateName !== filters.stateName) return false;
    if (filters.districtName && node.districtName && node.districtName !== filters.districtName) {
      return false;
    }
    if (filters.blockOrZoneName && node.blockOrZoneName && node.blockOrZoneName !== filters.blockOrZoneName) {
      return false;
    }
    return true;
  });

  return { states, districts, blocks, authorities: authorityOptions };
}

/**
 * Enriches documents with computed freshness state and linked entity names.
 */
export function enrichDocuments(documents = [], maps, referenceDate = CATALOG_REFERENCE_DATE) {
  return documents.map((doc) => {
    const freshness = evaluateRecordFreshness(doc, {
      referenceDate,
      existingDocuments: documents,
    });
    const effectiveState =
      doc.explicitState && doc.explicitState !== DATA_STATES.VERIFIED_CURRENT
        ? doc.explicitState
        : freshness.state;

    return {
      ...doc,
      computedState: effectiveState,
      freshnessReasons: freshness.reasons,
      reviewAgeDays: freshness.ageDays,
      facility: maps.facilityMap.get(doc.facilityId) || null,
      authority: maps.authorityMap.get(doc.authorityId) || null,
      jurisdiction: maps.jurisdictionMap.get(doc.jurisdictionId) || null,
    };
  });
}

/**
 * Searches and filters authority-published records strictly within jurisdiction rules.
 */
export function queryOfficialRecords({
  documents = [],
  jurisdictions = [],
  authorities = [],
  facilities = [],
  filters = {},
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const maps = buildLookupMaps({ jurisdictions, authorities, facilities });
  const enriched = enrichDocuments(documents, maps, referenceDate);
  const query = String(filters.search || '').trim().toLowerCase();

  const filtered = enriched.filter((doc) => {
    if (!jurisdictionMatches(doc, filters, maps.jurisdictionMap)) return false;
    if (filters.facilityId && doc.facilityId !== filters.facilityId) return false;
    if (filters.documentType && doc.documentType !== filters.documentType) return false;
    if (filters.statusCode && doc.statusCode !== filters.statusCode) return false;
    if (filters.dataState && doc.computedState !== filters.dataState) return false;
    if (filters.recordScope === 'current' && !doc.isCurrent) return false;
    if (filters.recordScope === 'historical' && doc.isCurrent) return false;
    if (query) {
      const haystack = [
        doc.title,
        doc.orderNumber,
        doc.summary,
        doc.version,
        doc.facility?.maskedCode,
        doc.facility?.displayName,
        doc.authority?.shortName,
        doc.authority?.name,
        doc.jurisdiction?.name,
        ...(doc.rulesReferenced || []),
        ...(Array.isArray(doc.conditions) ? doc.conditions : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  // Sort newest effective/published date first, then higher version first.
  filtered.sort((a, b) => {
    const aMs = parseUtcMs(a.effectiveFrom || a.publishedAt || a.retrievedAt);
    const bMs = parseUtcMs(b.effectiveFrom || b.publishedAt || b.retrievedAt);
    const safeA = Number.isNaN(aMs) ? 0 : aMs;
    const safeB = Number.isNaN(bMs) ? 0 : bMs;
    if (safeB !== safeA) return safeB - safeA;
    return compareVersions(b.version, a.version);
  });

  return {
    records: filtered,
    crossAuthority: detectCrossAuthorityMix(filtered),
    maps,
  };
}

/**
 * Builds a searchable chronological timeline of official records ONLY.
 * User observations are returned separately in `userObservations` so they never
 * mix into authority-published status history.
 */
export function buildTimelineView({
  documents = [],
  userObservations = [],
  jurisdictions = [],
  authorities = [],
  facilities = [],
  filters = {},
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const result = queryOfficialRecords({
    documents,
    jurisdictions,
    authorities,
    facilities,
    filters,
    referenceDate,
  });

  const officialTimeline = result.records.map((doc) => ({
    id: doc.id,
    date: doc.effectiveFrom || doc.publishedAt || doc.retrievedAt || null,
    sortMs: parseUtcMs(doc.effectiveFrom || doc.publishedAt || doc.retrievedAt) || 0,
    sourceLayer: SOURCE_LAYERS.AUTHORITY_OFFICIAL,
    isCurrent: doc.isCurrent,
    documentType: doc.documentType,
    documentTypeLabel: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
    statusCode: doc.statusCode,
    statusLabel: RECOGNITION_STATUS_LABELS[doc.statusCode] || doc.statusCode,
    dataState: doc.computedState,
    dataStateLabel: DATA_STATE_LABELS[doc.computedState] || doc.computedState,
    version: doc.version,
    orderNumber: doc.orderNumber || null,
    title: doc.title,
    facilityCode: doc.facility?.maskedCode || doc.facilityId,
    authorityName: doc.authority?.shortName || doc.authorityId,
    jurisdictionName: doc.jurisdiction?.name || doc.jurisdictionId,
    sourceUrl: doc.sourceUrl || '',
    reviewedAt: doc.reviewedAt || null,
    retrievedAt: doc.retrievedAt || null,
    effectiveFrom: doc.effectiveFrom || null,
    effectiveTo: doc.effectiveTo || null,
    withdrawnReason: doc.withdrawnReason || null,
    record: doc,
  }));

  const separateObservations = userObservations
    .filter((obs) => {
      if (!jurisdictionMatches(obs, filters, result.maps.jurisdictionMap)) return false;
      if (filters.facilityId && obs.facilityId !== filters.facilityId) return false;
      const query = String(filters.search || '').trim().toLowerCase();
      if (query) {
        return `${obs.summary} ${obs.observationType}`.toLowerCase().includes(query);
      }
      return true;
    })
    .map((obs) => ({
      ...obs,
      sourceLayer: SOURCE_LAYERS.USER_OBSERVATION,
      verifiedByAuthority: false,
      facilityCode: result.maps.facilityMap.get(obs.facilityId)?.maskedCode || obs.facilityId,
    }))
    .sort((a, b) => (parseUtcMs(b.submittedAt) || 0) - (parseUtcMs(a.submittedAt) || 0));

  return {
    officialTimeline,
    separateObservations,
    crossAuthority: result.crossAuthority,
  };
}

function normalizeArrayForDiff(arr) {
  if (arr === null || arr === undefined) return 'Unavailable';
  if (!Array.isArray(arr)) return String(arr);
  if (arr.length === 0) return 'None listed';
  return arr.join(' | ');
}

function formatDiffValue(value) {
  if (value === null || value === undefined || value === '') return 'Unavailable';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return normalizeArrayForDiff(value);
  return String(value);
}

/**
 * Compares two document versions field by field, reporting added/removed renewal
 * conditions, scope changes, effective period overlap, and conflict status.
 */
export function compareDocumentVersions(docA, docB) {
  if (!docA || !docB) {
    return { valid: false, error: 'Select two documents to compare.' };
  }

  const fields = [
    { key: 'version', label: 'Document Version', a: docA.version, b: docB.version },
    { key: 'orderNumber', label: 'Order Number', a: docA.orderNumber, b: docB.orderNumber },
    { key: 'statusCode', label: 'Recognition Status', a: RECOGNITION_STATUS_LABELS[docA.statusCode] || docA.statusCode, b: RECOGNITION_STATUS_LABELS[docB.statusCode] || docB.statusCode },
    { key: 'explicitState', label: 'Data / Freshness State', a: DATA_STATE_LABELS[docA.computedState || docA.explicitState] || docA.explicitState, b: DATA_STATE_LABELS[docB.computedState || docB.explicitState] || docB.explicitState },
    { key: 'authorityId', label: 'Issuing Authority', a: docA.authority?.shortName || docA.authorityId, b: docB.authority?.shortName || docB.authorityId },
    { key: 'effectiveFrom', label: 'Effective From', a: docA.effectiveFrom, b: docB.effectiveFrom },
    { key: 'effectiveTo', label: 'Effective To', a: docA.effectiveTo, b: docB.effectiveTo },
    { key: 'programmeScope', label: 'Programme / Class Scope', a: docA.programmeScope, b: docB.programmeScope },
    { key: 'rulesReferenced', label: 'Rules Referenced', a: docA.rulesReferenced, b: docB.rulesReferenced },
    { key: 'conditions', label: 'Renewal Conditions', a: docA.conditions, b: docB.conditions },
    { key: 'inspectionDate', label: 'Inspection Date', a: docA.inspectionSummary?.inspectionDate ?? null, b: docB.inspectionSummary?.inspectionDate ?? null },
    { key: 'openActionItemsCount', label: 'Open Action Items', a: docA.inspectionSummary?.openActionItemsCount ?? null, b: docB.inspectionSummary?.openActionItemsCount ?? null },
    { key: 'buildingCertificateStatus', label: 'Building / Safety Certificate', a: docA.inspectionSummary?.buildingCertificateStatus ?? null, b: docB.inspectionSummary?.buildingCertificateStatus ?? null },
    { key: 'retrievedAt', label: 'Retrieved Timestamp', a: docA.retrievedAt, b: docB.retrievedAt },
    { key: 'reviewedAt', label: 'Last Review Date', a: docA.reviewedAt, b: docB.reviewedAt },
    { key: 'sourceUrl', label: 'Official Source URL', a: docA.sourceUrl || null, b: docB.sourceUrl || null },
    { key: 'contentHash', label: 'Content Fingerprint', a: docA.contentHash, b: docB.contentHash },
  ];

  const rows = fields.map((field) => {
    const valA = formatDiffValue(field.a);
    const valB = formatDiffValue(field.b);
    return {
      key: field.key,
      label: field.label,
      valueA: valA,
      valueB: valB,
      changed: valA !== valB,
    };
  });

  const condA = new Set(Array.isArray(docA.conditions) ? docA.conditions : []);
  const condB = new Set(Array.isArray(docB.conditions) ? docB.conditions : []);
  const addedConditions = [...condB].filter((item) => !condA.has(item));
  const removedConditions = [...condA].filter((item) => !condB.has(item));

  const overlapping = periodsOverlap(docA, docB);
  const sameAuthority = docA.authorityId === docB.authorityId;
  const sameFacility = docA.facilityId === docB.facilityId;
  const statusDisagreement = docA.statusCode !== docB.statusCode;

  return {
    valid: true,
    docAId: docA.id,
    docBId: docB.id,
    sameFacility,
    sameAuthority,
    crossAuthorityWarning: !sameAuthority,
    versionOrder: compareVersions(docA.version, docB.version),
    periodsOverlap: overlapping,
    hasStatusConflict: sameFacility && overlapping && statusDisagreement && docA.isCurrent && docB.isCurrent,
    changedFieldCount: rows.filter((r) => r.changed).length,
    rows,
    addedConditions,
    removedConditions,
  };
}

/**
 * Computes transparent summary counts. Never coerces unavailable/null records into 0 counts.
 */
export function computeExplorerSummary(records = [], editorialQueue = []) {
  const countsByState = {};
  for (const state of Object.values(DATA_STATES)) {
    countsByState[state] = 0;
  }
  let currentCount = 0;
  let historicalCount = 0;
  let openActionItemsKnownTotal = 0;
  let openActionItemsKnownRecords = 0;
  let openActionItemsUnavailableCount = 0;

  for (const rec of records) {
    const st = rec.computedState || rec.explicitState || DATA_STATES.INCOMPLETE;
    countsByState[st] = (countsByState[st] || 0) + 1;
    if (rec.isCurrent) currentCount += 1;
    else historicalCount += 1;

    const count = rec.inspectionSummary?.openActionItemsCount;
    if (typeof count === 'number' && Number.isFinite(count)) {
      openActionItemsKnownTotal += count;
      openActionItemsKnownRecords += 1;
    } else {
      openActionItemsUnavailableCount += 1;
    }
  }

  const pendingEditorialCount = editorialQueue.filter(
    (item) =>
      item.status === EDITORIAL_STATES.PENDING_REVIEW ||
      item.status === EDITORIAL_STATES.ESCALATED ||
      item.status === EDITORIAL_STATES.NEEDS_CLARIFICATION,
  ).length;

  return {
    totalRecords: records.length,
    currentCount,
    historicalCount,
    countsByState,
    conflictCount: countsByState[DATA_STATES.CONFLICTING] || 0,
    staleCount: countsByState[DATA_STATES.STALE] || 0,
    missingUpdateCount: countsByState[DATA_STATES.MISSING_UPDATE] || 0,
    unavailableCount: countsByState[DATA_STATES.UNAVAILABLE] || 0,
    withdrawnCount: countsByState[DATA_STATES.WITHDRAWN] || 0,
    openActionItemsKnownTotal,
    openActionItemsKnownRecords,
    openActionItemsUnavailableCount,
    pendingEditorialCount,
  };
}

/**
 * Exports a privacy-sanitized JSON evidence bundle keeping official records and
 * unverified user observations strictly separated.
 */
export function buildEvidenceBundle({
  facility = null,
  officialRecords = [],
  statuses = [],
  userObservations = [],
  editorialFlags = [],
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const facilityId = facility?.id || null;
  const scopedDocs = facilityId
    ? officialRecords.filter((doc) => doc.facilityId === facilityId)
    : officialRecords;
  const scopedStatuses = facilityId
    ? statuses.filter((st) => st.facilityId === facilityId)
    : statuses;
  const scopedObservations = facilityId
    ? userObservations.filter((obs) => obs.facilityId === facilityId)
    : userObservations;
  const scopedFlags = facilityId
    ? editorialFlags.filter((item) => item.facilityId === facilityId)
    : editorialFlags;

  const corePayload = sanitizeExportObject({
    bundleType: 'school-recognition-evidence-bundle',
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    referenceDate,
    disclaimer: MANDATORY_SCOPE_DISCLAIMER,
    facilityScope: facility
      ? {
          id: facility.id,
          maskedCode: facility.maskedCode,
          displayName: facility.displayName,
          facilityType: facility.facilityType,
          dataOrigin: facility.dataOrigin,
        }
      : 'filtered-selection',
    provenanceSummary: {
      officialDocumentCount: scopedDocs.length,
      currentOrderCount: scopedDocs.filter((d) => d.isCurrent).length,
      historicalOrderCount: scopedDocs.filter((d) => !d.isCurrent).length,
      conflictingCount: scopedDocs.filter((d) => (d.computedState || d.explicitState) === DATA_STATES.CONFLICTING).length,
      staleCount: scopedDocs.filter((d) => (d.computedState || d.explicitState) === DATA_STATES.STALE).length,
      missingUpdateCount: scopedDocs.filter((d) => (d.computedState || d.explicitState) === DATA_STATES.MISSING_UPDATE).length,
      unavailableCount: scopedDocs.filter((d) => (d.computedState || d.explicitState) === DATA_STATES.UNAVAILABLE).length,
      separateUnverifiedObservationCount: scopedObservations.length,
    },
    authorityPublishedRecords: scopedDocs.map((d) => ({
      id: d.id,
      lineageId: d.lineageId,
      version: d.version,
      orderNumber: d.orderNumber,
      title: d.title,
      documentType: d.documentType,
      sourceLayer: SOURCE_LAYERS.AUTHORITY_OFFICIAL,
      dataOrigin: d.dataOrigin,
      authorityId: d.authorityId,
      jurisdictionId: d.jurisdictionId,
      statusCode: d.statusCode,
      dataState: d.computedState || d.explicitState,
      isCurrent: d.isCurrent,
      effectiveFrom: d.effectiveFrom,
      effectiveTo: d.effectiveTo,
      publishedAt: d.publishedAt,
      retrievedAt: d.retrievedAt,
      reviewedAt: d.reviewedAt,
      sourceUrl: d.sourceUrl || null,
      conditions: d.conditions,
      rulesReferenced: d.rulesReferenced,
      inspectionSummary: d.inspectionSummary,
      withdrawnReason: d.withdrawnReason,
      contentHash: d.contentHash,
    })),
    statusLinks: scopedStatuses,
    separateUserObservationsUnverified: scopedObservations.map((obs) => ({
      ...obs,
      sourceLayer: SOURCE_LAYERS.USER_OBSERVATION,
      verifiedByAuthority: false,
      note: 'User-submitted observation kept separate from authority-published records.',
    })),
    editorialReviewFlags: scopedFlags,
  });

  return {
    ...corePayload,
    bundleDigest: computeDeterministicDigest(corePayload),
  };
}

/**
 * Exports formula-injection-safe CSV for the accessible records table.
 */
export function buildRecordsCsv(records = []) {
  const headers = [
    'Document ID',
    'Facility Code',
    'Jurisdiction',
    'Authority',
    'Document Type',
    'Version',
    'Current or Historical',
    'Status',
    'Data State',
    'Effective From',
    'Effective To',
    'Review Date',
    'Retrieved Timestamp',
    'Official Source URL',
    'Content Fingerprint',
    'Data Origin',
  ];

  const rows = records.map((rec) => [
    rec.id,
    rec.facility?.maskedCode || rec.facilityId,
    rec.jurisdiction?.name || rec.jurisdictionId,
    rec.authority?.shortName || rec.authorityId,
    DOCUMENT_TYPE_LABELS[rec.documentType] || rec.documentType,
    rec.version,
    rec.isCurrent ? 'Current' : 'Historical',
    RECOGNITION_STATUS_LABELS[rec.statusCode] || rec.statusCode,
    DATA_STATE_LABELS[rec.computedState || rec.explicitState] || rec.explicitState,
    rec.effectiveFrom || 'Unavailable',
    rec.effectiveTo || 'Unavailable',
    rec.reviewedAt || 'Unavailable',
    rec.retrievedAt || 'Unavailable',
    rec.sourceUrl || 'Unavailable',
    rec.contentHash || '',
    rec.dataOrigin || '',
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => neutralizeCsvCell(cell)).join(','))
    .join('\n');
}

/**
 * Role-aware human editorial review transition helper.
 * Rejects unauthorized roles and missing rationale.
 */
export function applyEditorialDecision({
  item,
  nextStatus,
  rationale,
  actor,
  decidedAt = new Date().toISOString(),
}) {
  if (!canPerformEditorialReview(actor)) {
    return {
      ok: false,
      error: 'Only users with the admin role may record editorial review decisions.',
    };
  }
  if (!item || typeof item !== 'object') {
    return { ok: false, error: 'Review item not found.' };
  }
  const allowed = EDITORIAL_TRANSITIONS[item.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Invalid transition from "${item.status}" to "${nextStatus}".`,
    };
  }
  const safeRationale = redactSensitiveText(rationale || '', { max: 600 });
  if (safeRationale.length < 10) {
    return {
      ok: false,
      error: 'Please enter an editorial rationale of at least 10 characters.',
    };
  }

  const reviewerLabel = actor.username || actor.fullName || 'Editorial Admin';
  const updatedItem = {
    ...item,
    status: nextStatus,
    rationale: safeRationale,
    reviewedBy: reviewerLabel,
    reviewedAt: decidedAt,
  };
  const auditEntry = {
    id: `eda-${Date.now()}-${item.id}`,
    reviewItemId: item.id,
    previousStatus: item.status,
    nextStatus,
    reviewedBy: reviewerLabel,
    reviewedAt: decidedAt,
    rationale: safeRationale,
  };

  return { ok: true, updatedItem, auditEntry };
}

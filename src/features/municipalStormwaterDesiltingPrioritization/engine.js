/**
 * @file engine.js
 * @description Pure deterministic logic for Municipal Stormwater Asset Inventory
 * and Catchment-Level Desilting Prioritization Model (#5794).
 *
 * Reuses shared sourceVerificationService helpers (formatVerificationDate,
 * inspectOfficialSource) and accessControl role checks (roleOf) without duplicating
 * upstream datasets.
 */

import { roleOf } from '../../services/accessControl.js';
import {
  formatVerificationDate,
  inspectOfficialSource,
} from '../../services/sourceVerificationService.js';
import {
  ASSET_INVENTORY_RECORDS,
  AUTHORITY_DIRECTORY,
  CATCHMENT_RECORDS,
  MAINTENANCE_PACKAGES,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
  STORMWATER_SOURCE_CATALOG,
} from './catalog.js';
import {
  containsSensitiveIdentifier,
  escapeCsvCell,
  getSafeHttpsUrl,
  redactSensitiveText,
  sanitizeAssetCode,
  sanitizeText,
} from './privacy.js';
import {
  ADMIN_SUBMISSION_STATUSES,
  ALLOWED_ADMIN_DECISIONS,
  ALLOWED_PACKET_TRANSITIONS,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_LIFECYCLE,
  FRESHNESS_STATES,
  FRESHNESS_THRESHOLDS,
  isValidIsoDate,
  PACKET_STATUSES,
  PRIORITIZATION_MODEL_VERSION,
  PRIORITIZATION_WEIGHTS,
  PRIORITY_TIERS,
  RECORD_ORIGINS,
} from './schema.js';

function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const a = Date.parse(`${earlierIso}T00:00:00Z`);
  const b = Date.parse(`${laterIso}T00:00:00Z`);
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
}

function tokenOverlapRatio(a, b) {
  const wordsA = new Set(normalizeToken(a).split(' ').filter((w) => w.length > 2));
  const wordsB = new Set(normalizeToken(b).split(' ').filter((w) => w.length > 2));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let shared = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) shared += 1;
  }
  return shared / Math.min(wordsA.size, wordsB.size);
}

function parseOptionalBoundedNumber(value, min = 0, max = 100) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

/**
 * Evaluates source freshness conservatively.
 * Explicit `freshnessOverride` (conflicting/incomplete/unavailable) always takes
 * precedence over age-based thresholds. Missing verification date => incomplete.
 */
export function evaluateFreshness(
  { lastVerifiedAt = null, freshnessOverride = null, officialUrl = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  if (
    freshnessOverride &&
    [
      FRESHNESS_STATES.CONFLICTING,
      FRESHNESS_STATES.INCOMPLETE,
      FRESHNESS_STATES.UNAVAILABLE,
    ].includes(freshnessOverride)
  ) {
    const reasons = {
      [FRESHNESS_STATES.CONFLICTING]: 'Overlapping or conflicting authority guidance — confirm road/drain owner directly.',
      [FRESHNESS_STATES.INCOMPLETE]: 'Required metadata (dates or asset parameters) not published in source record.',
      [FRESHNESS_STATES.UNAVAILABLE]: 'Linked source annexure or record is unavailable — do not estimate values.',
    };
    return {
      status: freshnessOverride,
      ageDays: isValidIsoDate(lastVerifiedAt) ? daysBetweenIso(lastVerifiedAt, referenceDate) : null,
      formattedDate: formatVerificationDate(lastVerifiedAt),
      reason: reasons[freshnessOverride],
    };
  }

  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt)) {
    return {
      status: FRESHNESS_STATES.INCOMPLETE,
      ageDays: null,
      formattedDate: null,
      reason: 'Last-verified timestamp is missing — treat guidance as unverified until confirmed.',
    };
  }

  const ageDays = daysBetweenIso(lastVerifiedAt, referenceDate);
  if (ageDays < 0) {
    return {
      status: FRESHNESS_STATES.CONFLICTING,
      ageDays,
      formattedDate: formatVerificationDate(lastVerifiedAt),
      reason: 'Verification date is after the reference date — check clock or source entry.',
    };
  }

  const urlCheck = officialUrl
    ? inspectOfficialSource({ url: officialUrl, name: 'Source' })
    : { isGovDomain: true };
  if (officialUrl && !urlCheck.isGovDomain) {
    return {
      status: FRESHNESS_STATES.INCOMPLETE,
      ageDays,
      formattedDate: formatVerificationDate(lastVerifiedAt),
      reason: 'Source URL is not a recognized official government domain.',
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.CURRENT_DAYS) {
    return {
      status: FRESHNESS_STATES.VERIFIED,
      ageDays,
      formattedDate: formatVerificationDate(lastVerifiedAt),
      reason: `Verified within the last ${FRESHNESS_THRESHOLDS.CURRENT_DAYS} days (${ageDays}d ago).`,
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.AGING_DAYS) {
    return {
      status: FRESHNESS_STATES.AGING,
      ageDays,
      formattedDate: formatVerificationDate(lastVerifiedAt),
      reason: `Aging record (${ageDays}d since verification) — re-check official portal before relying on dates.`,
    };
  }

  return {
    status: FRESHNESS_STATES.STALE,
    ageDays,
    formattedDate: formatVerificationDate(lastVerifiedAt),
    reason: `Stale record (${ageDays}d old, >${FRESHNESS_THRESHOLDS.AGING_DAYS}d threshold) — verify current notice directly.`,
  };
}

/**
 * Transparent catchment-level desilting prioritization model.
 *
 * Honesty invariant: if ANY required input is null/missing/invalid, returns
 * `rankable: false`, `score: null`, `tier: 'insufficient_data'`, and explicit
 * `missingInputs`. Never imputes 0 or estimates missing data.
 */
export function computeCatchmentPriorityScore(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const floodRecurrence = parseOptionalBoundedNumber(input.floodRecurrenceScore, 0, 100);
  const siltationRatio = parseOptionalBoundedNumber(input.siltationRatioPct, 0, 100);
  const outfallBottleneck = parseOptionalBoundedNumber(input.outfallBottleneckScore, 0, 100);
  const facilityExposure = parseOptionalBoundedNumber(input.criticalFacilityExposureScore, 0, 100);

  let daysSinceDesilting = null;
  if (input.daysSinceLastDesilting !== null && input.daysSinceLastDesilting !== undefined && input.daysSinceLastDesilting !== '') {
    const parsedDays = Number(input.daysSinceLastDesilting);
    if (Number.isFinite(parsedDays) && parsedDays >= 0) {
      daysSinceDesilting = Math.floor(parsedDays);
    }
  } else if (isValidIsoDate(input.lastDesiltedDate)) {
    const computed = daysBetweenIso(input.lastDesiltedDate, referenceDate);
    if (computed !== null && computed >= 0) {
      daysSinceDesilting = computed;
    }
  }

  const normalizedDaysScore =
    daysSinceDesilting === null ? null : Math.min(100, Math.round((daysSinceDesilting / 365) * 100));

  const missingInputs = [];
  if (floodRecurrence === null) missingInputs.push('floodRecurrenceScore');
  if (siltationRatio === null) missingInputs.push('siltationRatioPct');
  if (outfallBottleneck === null) missingInputs.push('outfallBottleneckScore');
  if (facilityExposure === null) missingInputs.push('criticalFacilityExposureScore');
  if (normalizedDaysScore === null) missingInputs.push('lastDesiltedDate');

  const totalInputs = 5;
  const availableInputs = totalInputs - missingInputs.length;
  const coveragePct = Math.round((availableInputs / totalInputs) * 100);

  const breakdown = [
    {
      key: 'floodRecurrenceScore',
      label: 'Flood Recurrence History',
      weight: PRIORITIZATION_WEIGHTS.floodRecurrenceScore,
      rawValue: floodRecurrence,
      weightedContribution:
        floodRecurrence === null
          ? null
          : Number(((floodRecurrence * PRIORITIZATION_WEIGHTS.floodRecurrenceScore) / 100).toFixed(1)),
    },
    {
      key: 'siltationRatioPct',
      label: 'Published Siltation Ratio (%)',
      weight: PRIORITIZATION_WEIGHTS.siltationRatioPct,
      rawValue: siltationRatio,
      weightedContribution:
        siltationRatio === null
          ? null
          : Number(((siltationRatio * PRIORITIZATION_WEIGHTS.siltationRatioPct) / 100).toFixed(1)),
    },
    {
      key: 'outfallBottleneckScore',
      label: 'Outfall / Tidal Bottleneck Risk',
      weight: PRIORITIZATION_WEIGHTS.outfallBottleneckScore,
      rawValue: outfallBottleneck,
      weightedContribution:
        outfallBottleneck === null
          ? null
          : Number(((outfallBottleneck * PRIORITIZATION_WEIGHTS.outfallBottleneckScore) / 100).toFixed(1)),
    },
    {
      key: 'criticalFacilityExposureScore',
      label: 'Nearby Critical Facility Exposure',
      weight: PRIORITIZATION_WEIGHTS.criticalFacilityExposureScore,
      rawValue: facilityExposure,
      weightedContribution:
        facilityExposure === null
          ? null
          : Number(((facilityExposure * PRIORITIZATION_WEIGHTS.criticalFacilityExposureScore) / 100).toFixed(1)),
    },
    {
      key: 'daysSinceLastDesilting',
      label: 'Time Since Last Verified Desilting',
      weight: PRIORITIZATION_WEIGHTS.daysSinceLastDesilting,
      rawValue: normalizedDaysScore,
      daysElapsed: daysSinceDesilting,
      weightedContribution:
        normalizedDaysScore === null
          ? null
          : Number(((normalizedDaysScore * PRIORITIZATION_WEIGHTS.daysSinceLastDesilting) / 100).toFixed(1)),
    },
  ];

  if (missingInputs.length > 0) {
    return {
      modelVersion: PRIORITIZATION_MODEL_VERSION,
      rankable: false,
      score: null,
      tier: PRIORITY_TIERS.INSUFFICIENT_DATA,
      coveragePct,
      missingInputs,
      breakdown,
      caveat:
        'Cannot rank: one or more required inputs are unavailable or unpublished. Civic Help Setu never estimates or replaces missing data with zero.',
    };
  }

  const rawTotal = breakdown.reduce((sum, row) => sum + (row.weightedContribution || 0), 0);
  const score = Math.round(Math.min(100, Math.max(0, rawTotal)));

  let tier = PRIORITY_TIERS.LOW;
  if (score >= 75) tier = PRIORITY_TIERS.CRITICAL;
  else if (score >= 55) tier = PRIORITY_TIERS.HIGH;
  else if (score >= 35) tier = PRIORITY_TIERS.MEDIUM;

  return {
    modelVersion: PRIORITIZATION_MODEL_VERSION,
    rankable: true,
    score,
    tier,
    coveragePct: 100,
    missingInputs: [],
    breakdown,
    caveat:
      'Illustrative decision-support score only. Actual municipal desilting priority, budgets, and tender scheduling are decided exclusively by the competent civic authority.',
  };
}

/**
 * Combines supplemental asset records with read-only reused Civic Help Setu
 * catchment records, maintenance packages, and national stormwater source catalog.
 */
export function buildAssetAndCatchmentIndex({ referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const docMap = new Map(SOURCE_DOCUMENTS.map((d) => [d.documentId, d]));
  const officeMap = new Map(RESPONSIBLE_OFFICES.map((o) => [o.officeId, o]));

  const records = [];

  for (const asset of ASSET_INVENTORY_RECORDS) {
    const auth = AUTHORITY_DIRECTORY[asset.authorityId];
    const office = officeMap.get(asset.responsibleOfficeId) || null;
    const priority = computeCatchmentPriorityScore(asset, referenceDate);
    const freshness = evaluateFreshness(
      {
        lastVerifiedAt: asset.lastVerifiedAt,
        freshnessOverride: asset.freshnessOverride,
        officialUrl: asset.officialUrl,
      },
      referenceDate,
    );
    const linkedDocs = (asset.sourceDocumentIds || []).map((id) => docMap.get(id)).filter(Boolean);
    const hasSupersededOrWithdrawn = linkedDocs.some(
      (d) =>
        d.lifecycleState === DOCUMENT_LIFECYCLE.SUPERSEDED ||
        d.lifecycleState === DOCUMENT_LIFECYCLE.WITHDRAWN,
    );

    records.push({
      ...asset,
      authorityName: auth ? auth.authorityName : asset.authorityId,
      responsibleOfficeName: office ? office.name : 'Verify locally',
      priority,
      freshness,
      hasSupersededOrWithdrawn,
      hasIncompleteMetadata:
        asset.publicationDate === null ||
        asset.lengthMeters === null ||
        !priority.rankable ||
        freshness.status === FRESHNESS_STATES.INCOMPLETE,
      officialUrl: getSafeHttpsUrl(asset.officialUrl, { officialOnly: true }),
    });
  }

  for (const catchment of CATCHMENT_RECORDS) {
    const auth = AUTHORITY_DIRECTORY[catchment.jurisdictionId];
    if (!auth) continue;
    const linkedPkg = MAINTENANCE_PACKAGES.find((p) => p.catchmentId === catchment.id);
    const totalLength = Array.isArray(catchment.drains)
      ? catchment.drains.reduce((sum, d) => sum + (Number(d.lengthMeters) || 0), 0)
      : null;
    const freshness = evaluateFreshness(
      {
        lastVerifiedAt: catchment.lastVerifiedDate,
        freshnessOverride: null,
        officialUrl: catchment.officialSourceUrl,
      },
      referenceDate,
    );
    // Reused catchment records do not publish siltation or flood recurrence inputs => honestly Insufficient Data
    const priority = computeCatchmentPriorityScore(
      {
        floodRecurrenceScore: null,
        siltationRatioPct: null,
        outfallBottleneckScore: null,
        criticalFacilityExposureScore: null,
        lastDesiltedDate: linkedPkg?.status === 'certified' ? linkedPkg.scheduledPeriod?.endDate : null,
      },
      referenceDate,
    );
    records.push({
      recordId: `CAT-REUSE-${catchment.id}`,
      assetCode: catchment.code,
      title: catchment.name,
      recordLayer: 'catchment',
      recordOrigin: RECORD_ORIGINS.EXISTING_CATCHMENT_AUDIT,
      authorityId: auth.authorityId,
      authorityName: auth.authorityName,
      stateCode: auth.stateCode,
      stateName: auth.stateName,
      district: auth.district,
      municipality: auth.municipality,
      jurisdictionKey: auth.jurisdictionKey,
      ward: catchment.ward,
      catchmentId: catchment.id,
      assetType: 'primary_trunk_drain',
      networkType: 'stormwater_only',
      responsibleOfficeId: null,
      responsibleOfficeName: auth.authorityName,
      sourceDocumentIds: [],
      locationDescription: catchment.textLocationDescription,
      lengthMeters: totalLength,
      designCapacityCumecs: null,
      desiltingBudgetInrLakhs: null,
      publicationDate: catchment.publicationDate || null,
      lastVerifiedAt: catchment.lastVerifiedDate || null,
      officialUrl: getSafeHttpsUrl(catchment.officialSourceUrl, { officialOnly: true }),
      priority,
      freshness,
      hasSupersededOrWithdrawn: false,
      hasIncompleteMetadata: true,
      notes: 'Reused read-only from existing drainageCatchmentAuditData.js. Prioritization metrics are unavailable in that dataset and not estimated.',
    });
  }

  for (const pkg of MAINTENANCE_PACKAGES) {
    const auth = AUTHORITY_DIRECTORY[pkg.jurisdictionId];
    if (!auth) continue;
    const freshness = evaluateFreshness(
      {
        lastVerifiedAt: pkg.lastVerifiedDate,
        freshnessOverride: pkg.officialSourceId === 'src-mcd-ward-pdf-mirror' ? FRESHNESS_STATES.UNAVAILABLE : null,
        officialUrl: pkg.officialSourceUrl,
      },
      referenceDate,
    );
    const missingDocs = Object.entries(pkg.documentation || {})
      .filter(([, present]) => !present)
      .map(([k]) => k);
    records.push({
      recordId: `PKG-REUSE-${pkg.id}`,
      assetCode: pkg.packageCode,
      title: pkg.title,
      recordLayer: 'maintenance_package',
      recordOrigin: RECORD_ORIGINS.EXISTING_CATCHMENT_AUDIT,
      authorityId: auth.authorityId,
      authorityName: auth.authorityName,
      stateCode: auth.stateCode,
      stateName: auth.stateName,
      district: auth.district,
      municipality: auth.municipality,
      jurisdictionKey: auth.jurisdictionKey,
      ward: pkg.ward,
      catchmentId: pkg.catchmentId,
      assetType: 'secondary_roadside_drain',
      networkType: 'stormwater_only',
      responsibleOfficeId: null,
      responsibleOfficeName: auth.authorityName,
      sourceDocumentIds: [],
      locationDescription: `Tender: ${pkg.tender?.tenderNumber || 'Unavailable'} | Work Order: ${pkg.workOrder?.workOrderNumber || 'Unavailable'}`,
      lengthMeters: pkg.measurements?.unit === 'linear_meter' ? pkg.measurements.plannedQuantity : null,
      designCapacityCumecs: null,
      desiltingBudgetInrLakhs: null,
      plannedQuantityLabel: pkg.measurements
        ? `${pkg.measurements.plannedQuantity} ${pkg.measurements.unit} (certified: ${
            pkg.measurements.certifiedCompletedQuantity === null
              ? 'Unavailable'
              : `${pkg.measurements.certifiedCompletedQuantity} ${pkg.measurements.unit}`
          })`
        : null,
      publicationDate: pkg.publicationDate || null,
      lastVerifiedAt: pkg.lastVerifiedDate || null,
      officialUrl: getSafeHttpsUrl(pkg.officialSourceUrl, { officialOnly: true }),
      priority: computeCatchmentPriorityScore({}, referenceDate),
      freshness,
      hasSupersededOrWithdrawn: false,
      hasIncompleteMetadata: missingDocs.length > 0 || pkg.measurements?.certifiedCompletedQuantity === null,
      notes:
        missingDocs.length > 0
          ? `Reused maintenance package template. Missing reference items for editorial review: ${missingDocs.join(', ')}.`
          : 'Reused maintenance package template. Planned vs certified quantities kept separate.',
    });
  }

  for (const src of STORMWATER_SOURCE_CATALOG) {
    const scope = src.jurisdiction?.scope;
    let auth = AUTHORITY_DIRECTORY['IN-CENTRAL'];
    if (src.id === 'SW-MH-BMC-007') auth = AUTHORITY_DIRECTORY['MH-BMC'];
    else if (src.id === 'SW-DL-MCD-008') auth = AUTHORITY_DIRECTORY['DL-MCD'];
    else if (src.id === 'SW-TN-GCC-009') auth = AUTHORITY_DIRECTORY['TN-GCC'];
    else if (src.id === 'SW-KA-BBMP-010') auth = AUTHORITY_DIRECTORY['KA-BBMP'];

    const override =
      src.verificationStatus === 'conflicting'
        ? FRESHNESS_STATES.CONFLICTING
        : src.verificationStatus === 'missing'
          ? FRESHNESS_STATES.INCOMPLETE
          : src.verificationStatus === 'unsupported'
            ? FRESHNESS_STATES.INCOMPLETE
            : null;
    const freshness = evaluateFreshness(
      {
        lastVerifiedAt: src.lastVerifiedDate,
        freshnessOverride: override,
        officialUrl: src.url,
      },
      referenceDate,
    );
    records.push({
      recordId: `SRC-REUSE-${src.id}`,
      assetCode: src.id,
      title: src.title,
      recordLayer: 'source_reference',
      recordOrigin: RECORD_ORIGINS.EXISTING_STORMWATER_CATALOG,
      authorityId: auth.authorityId,
      authorityName: src.issuingAuthority,
      stateCode: auth.stateCode,
      stateName: auth.stateName,
      district: scope === 'national' ? 'National' : auth.district,
      municipality: scope === 'national' ? 'Central Reference' : auth.municipality,
      jurisdictionKey: auth.jurisdictionKey,
      ward: 'All / check official notice',
      catchmentId: null,
      assetType: 'primary_trunk_drain',
      networkType: 'unconfirmed_stormwater_vs_sewer',
      responsibleOfficeId: null,
      responsibleOfficeName: src.issuingAuthority,
      sourceDocumentIds: [],
      locationDescription: src.conflictingNotes || `Reference portal (${scope || 'national'} scope).`,
      lengthMeters: null,
      designCapacityCumecs: null,
      desiltingBudgetInrLakhs: null,
      publicationDate: src.publicationDate || null,
      lastVerifiedAt: src.lastVerifiedDate || null,
      officialUrl: getSafeHttpsUrl(src.url, { officialOnly: true }),
      priority: computeCatchmentPriorityScore({}, referenceDate),
      freshness,
      hasSupersededOrWithdrawn: false,
      hasIncompleteMetadata: Array.isArray(src.missingFields) && src.missingFields.length > 0,
      notes: Array.isArray(src.maintainerNotes) && src.maintainerNotes[0] ? src.maintainerNotes[0] : 'Reused from stormwaterSourceCatalog.js.',
    });
  }

  return records;
}

export function getStateOptions() {
  const seen = new Map();
  for (const auth of Object.values(AUTHORITY_DIRECTORY)) {
    if (!seen.has(auth.stateCode)) {
      seen.set(auth.stateCode, { stateCode: auth.stateCode, stateName: auth.stateName });
    }
  }
  return [...seen.values()].sort((a, b) => a.stateName.localeCompare(b.stateName));
}

export function getDistrictOptions(stateCode) {
  if (!stateCode) return [];
  const districts = new Set();
  for (const auth of Object.values(AUTHORITY_DIRECTORY)) {
    if (auth.stateCode === stateCode) districts.add(auth.district);
  }
  return [...districts].sort((a, b) => a.localeCompare(b));
}

export function getMunicipalityOptions(stateCode, district) {
  if (!stateCode) return [];
  const list = [];
  for (const auth of Object.values(AUTHORITY_DIRECTORY)) {
    if (auth.stateCode === stateCode && (!district || auth.district === district)) {
      list.push(auth);
    }
  }
  return list.sort((a, b) => a.municipality.localeCompare(b.municipality));
}

export function filterIndexRecords(records = [], filters = {}) {
  const query = normalizeToken(filters.query || '');
  const stateCode = filters.stateCode || '';
  const district = filters.district || '';
  const municipality = filters.municipality || '';
  const recordLayer = filters.recordLayer || '';
  const assetType = filters.assetType || '';
  const priorityTier = filters.priorityTier || '';
  const freshnessStatus = filters.freshnessStatus || '';
  const sortBy = filters.sortBy || 'priority_desc';
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.max(1, Math.min(50, Number(filters.pageSize) || 6));

  const filtered = records.filter((rec) => {
    if (stateCode && rec.stateCode !== stateCode) return false;
    if (district && rec.district !== district) return false;
    if (municipality && rec.municipality !== municipality) return false;
    if (recordLayer && rec.recordLayer !== recordLayer) return false;
    if (assetType && rec.assetType !== assetType) return false;
    if (priorityTier && rec.priority?.tier !== priorityTier) return false;
    if (freshnessStatus && rec.freshness?.status !== freshnessStatus) return false;
    if (query) {
      const haystack = normalizeToken(
        [
          rec.recordId,
          rec.assetCode,
          rec.title,
          rec.authorityName,
          rec.ward,
          rec.municipality,
          rec.district,
          rec.stateName,
          rec.locationDescription,
          rec.notes,
        ].join(' '),
      );
      const terms = query.split(' ').filter(Boolean);
      if (!terms.every((term) => haystack.includes(term))) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'priority_desc') {
      const aScore = a.priority?.rankable ? a.priority.score : -1;
      const bScore = b.priority?.rankable ? b.priority.score : -1;
      if (bScore !== aScore) return bScore - aScore;
      return a.assetCode.localeCompare(b.assetCode);
    }
    if (sortBy === 'verified_newest') {
      const aDate = a.lastVerifiedAt || '';
      const bDate = b.lastVerifiedAt || '';
      if (bDate !== aDate) return bDate.localeCompare(aDate);
      return a.assetCode.localeCompare(b.assetCode);
    }
    if (sortBy === 'code_asc') {
      return a.assetCode.localeCompare(b.assetCode);
    }
    if (sortBy === 'freshness_risk') {
      const rank = {
        unavailable: 0,
        conflicting: 1,
        stale: 2,
        incomplete: 3,
        aging: 4,
        verified: 5,
      };
      const diff = (rank[a.freshness?.status] ?? 9) - (rank[b.freshness?.status] ?? 9);
      if (diff !== 0) return diff;
      return a.assetCode.localeCompare(b.assetCode);
    }
    return a.assetCode.localeCompare(b.assetCode);
  });

  const authorityIds = [...new Set(sorted.map((r) => r.authorityId))];
  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return {
    items: sorted.slice(startIdx, startIdx + pageSize),
    allFiltered: sorted,
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
    authorityIds,
    mixedAuthoritiesDetected: authorityIds.length > 1,
  };
}

export function computeSummaryMetrics(records = []) {
  const priorityCounts = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    insufficient_data: 0,
  };
  const freshnessCounts = {
    verified: 0,
    aging: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
  };
  const layerCounts = {};

  let incompleteCount = 0;
  let rankableCount = 0;

  for (const rec of records) {
    const tier = rec.priority?.tier || PRIORITY_TIERS.INSUFFICIENT_DATA;
    priorityCounts[tier] = (priorityCounts[tier] || 0) + 1;
    if (rec.priority?.rankable) rankableCount += 1;

    const fresh = rec.freshness?.status || FRESHNESS_STATES.INCOMPLETE;
    freshnessCounts[fresh] = (freshnessCounts[fresh] || 0) + 1;

    layerCounts[rec.recordLayer] = (layerCounts[rec.recordLayer] || 0) + 1;
    if (rec.hasIncompleteMetadata) incompleteCount += 1;
  }

  return {
    total: records.length,
    rankableCount,
    unrankableCount: records.length - rankableCount,
    incompleteCount,
    priorityCounts,
    freshnessCounts,
    layerCounts,
  };
}

export function compareDocumentVersions(docA, docB) {
  if (!docA || !docB) {
    return { comparable: false, reason: 'Select two valid documents to compare.', rows: [], changedFields: [] };
  }
  const fields = [
    { key: 'title', label: 'Title' },
    { key: 'version', label: 'Version' },
    { key: 'lifecycleState', label: 'Lifecycle Status' },
    { key: 'publicationDate', label: 'Publication Date' },
    { key: 'effectiveDate', label: 'Effective Date' },
    { key: 'lastVerifiedAt', label: 'Last Verified Date' },
    { key: 'supersededById', label: 'Superseded By' },
    { key: 'withdrawnReason', label: 'Withdrawn Reason' },
    { key: 'summary', label: 'Summary' },
  ];

  const rows = fields.map((f) => {
    const left = docA[f.key] ?? 'Unavailable — not published';
    const right = docB[f.key] ?? 'Unavailable — not published';
    return {
      key: f.key,
      label: f.label,
      left: String(left),
      right: String(right),
      changed: String(left) !== String(right),
    };
  });

  const leftProvisions = Array.isArray(docA.keyProvisions) ? docA.keyProvisions : [];
  const rightProvisions = Array.isArray(docB.keyProvisions) ? docB.keyProvisions : [];
  const addedProvisions = rightProvisions.filter((p) => !leftProvisions.includes(p));
  const removedProvisions = leftProvisions.filter((p) => !rightProvisions.includes(p));

  return {
    comparable: true,
    sameAuthority: docA.authorityId === docB.authorityId,
    sameFamily: docA.familyId === docB.familyId,
    rows,
    changedFields: rows.filter((r) => r.changed).map((r) => r.key),
    addedProvisions,
    removedProvisions,
  };
}

export function validateDraftStep(draft = {}, step = 1) {
  const errors = [];
  const warnings = [];

  if (step === 1) {
    if (!draft.stateCode) errors.push('Select a State / UT.');
    if (!draft.district) errors.push('Select a District.');
    if (!draft.municipality) errors.push('Select a Municipality / Authority.');
  }

  if (step === 2) {
    if (draft.assetCode && containsSensitiveIdentifier(draft.assetCode)) {
      errors.push('Asset / drain reference code cannot contain personal IDs, phone numbers, emails, or GPS coordinates.');
    }
    if (!draft.assetCode && !draft.catchmentId) {
      errors.push('Provide either a catchment selection or a masked municipal asset/drain code.');
    }
    if (!Array.isArray(draft.linkedDocumentIds) || draft.linkedDocumentIds.length === 0) {
      warnings.push('No official notice linked yet. Link at least one source document so provenance stays auditable.');
    }
  }

  if (step === 3) {
    if (draft.observedDate && !isValidIsoDate(draft.observedDate)) {
      errors.push('Observation date must be a valid YYYY-MM-DD date.');
    }
    if (draft.lastDesiltedDate && !isValidIsoDate(draft.lastDesiltedDate)) {
      errors.push('Last desilted date must be a valid YYYY-MM-DD date.');
    }
    for (const field of [
      'publishedFloodRecurrence',
      'publishedSiltationRatioPct',
      'publishedOutfallBottleneck',
      'publishedFacilityExposure',
    ]) {
      const val = draft[field];
      if (val !== '' && val !== null && val !== undefined) {
        const parsed = Number(val);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
          errors.push(`${field} must be between 0 and 100 (or left blank if unpublished).`);
        }
      }
    }
    if (draft.networkType === 'unconfirmed_stormwater_vs_sewer') {
      warnings.push('Drain network type is unconfirmed — note whether dry-weather foul odour is present before escalating.');
    }
  }

  if (step === 4) {
    const s1 = validateDraftStep(draft, 1);
    const s2 = validateDraftStep(draft, 2);
    const s3 = validateDraftStep(draft, 3);
    errors.push(...s1.errors, ...s2.errors, ...s3.errors);
    warnings.push(...s1.warnings, ...s2.warnings, ...s3.warnings);
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function createPrioritizationPacketFromDraft(
  draft,
  { existingPackets = [], referenceDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const check = validateDraftStep(draft, 4);
  if (!check.valid) {
    return { ok: false, errors: check.errors, warnings: check.warnings };
  }

  const redactedNotes = redactSensitiveText(draft.notes || '', 600);
  const maskedAssetCode = sanitizeAssetCode(draft.assetCode || '', 36);
  const auth =
    Object.values(AUTHORITY_DIRECTORY).find(
      (a) =>
        a.stateCode === draft.stateCode &&
        a.district === draft.district &&
        a.municipality === draft.municipality,
    ) || null;
  const jurisdictionKey = auth
    ? auth.jurisdictionKey
    : `${draft.stateCode}/${draft.district}/${draft.municipality}`;

  const priority = computeCatchmentPriorityScore(
    {
      floodRecurrenceScore: draft.publishedFloodRecurrence,
      siltationRatioPct: draft.publishedSiltationRatioPct,
      outfallBottleneckScore: draft.publishedOutfallBottleneck,
      criticalFacilityExposureScore: draft.publishedFacilityExposure,
      lastDesiltedDate: draft.lastDesiltedDate || null,
    },
    referenceDate,
  );

  const duplicateMatch = existingPackets.find(
    (pkt) =>
      pkt.jurisdictionKey === jurisdictionKey &&
      ((maskedAssetCode && pkt.assetCode === maskedAssetCode) ||
        (draft.catchmentId && pkt.catchmentId === draft.catchmentId)) &&
      pkt.observedDate === (draft.observedDate || ''),
  );

  const nowIso = new Date().toISOString();
  const id = `pkt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const sourceAttribution =
    Array.isArray(draft.linkedDocumentIds) && draft.linkedDocumentIds.length > 0
      ? `Citizen local draft linked to ${draft.linkedDocumentIds.join(', ')} (not verified by authority)`
      : 'Citizen local draft — awaiting official source verification';

  const packet = {
    id,
    status: PACKET_STATUSES.LOCAL_VALIDATED,
    recordOrigin: RECORD_ORIGINS.CITIZEN_LOCAL_DRAFT,
    transmittedToGovernment: false,
    officiallyVerified: false,
    journeyType: sanitizeText(draft.journeyType || 'catchment_desilting_enquiry', 60),
    authorityId: auth ? auth.authorityId : 'UNVERIFIED-LOCAL',
    stateCode: draft.stateCode,
    district: draft.district,
    municipality: draft.municipality,
    jurisdictionKey,
    catchmentId: sanitizeText(draft.catchmentId || '', 80),
    assetCode: maskedAssetCode || 'UNSPECIFIED',
    networkType: draft.networkType || 'unconfirmed_stormwater_vs_sewer',
    linkedDocumentIds: [...(draft.linkedDocumentIds || [])],
    observationCategory: sanitizeText(draft.observationCategory || 'chronic_silt_accumulation', 60),
    observedDate: draft.observedDate || null,
    standingWaterAfterHours: draft.standingWaterAfterHours === '' ? null : Number(draft.standingWaterAfterHours),
    prioritySnapshot: priority,
    notes: redactedNotes.sanitized,
    redactionsApplied: [...new Set([...(draft.redactionsApplied || []), ...redactedNotes.redactions])],
    duplicateWarning: duplicateMatch ? `Possible duplicate of local packet ${duplicateMatch.id}` : null,
    createdAt: nowIso,
    updatedAt: nowIso,
    auditEvents: [
      {
        eventId: `evt-${id}-1`,
        timestamp: nowIso,
        actorRole: 'citizen_local',
        action: 'PACKET_CREATED_LOCAL',
        fromStatus: PACKET_STATUSES.DRAFT,
        toStatus: PACKET_STATUSES.LOCAL_VALIDATED,
        sourceAttribution,
        note: 'Validated locally on this device. NOT submitted to any government authority.',
      },
    ],
  };

  return { ok: true, packet, warnings: check.warnings };
}

export function transitionPacketStatus(
  packet,
  nextStatus,
  { actorRole = 'citizen_local', sourceAttribution = 'Citizen-recorded local update (unverified)', note = '' } = {},
) {
  if (!packet || !Object.values(PACKET_STATUSES).includes(packet.status)) {
    return { ok: false, error: 'Invalid packet record.' };
  }
  const allowed = ALLOWED_PACKET_TRANSITIONS[packet.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition from "${packet.status}" to "${nextStatus}" is not allowed.`,
    };
  }
  const nowIso = new Date().toISOString();
  const safeNote = redactSensitiveText(note, 280).sanitized || `Local status updated to ${nextStatus}.`;
  const nextEvent = {
    eventId: `evt-${packet.id}-${(packet.auditEvents?.length || 0) + 1}`,
    timestamp: nowIso,
    actorRole: sanitizeText(actorRole, 40),
    action: `STATUS_${nextStatus.toUpperCase()}`,
    fromStatus: packet.status,
    toStatus: nextStatus,
    sourceAttribution: sanitizeText(sourceAttribution, 200),
    note: safeNote,
  };

  return {
    ok: true,
    packet: {
      ...packet,
      status: nextStatus,
      updatedAt: nowIso,
      auditEvents: [...(packet.auditEvents || []), nextEvent],
    },
  };
}

export function detectSubmissionDuplicates(candidate = {}, { catalogRecords = [], existingSubmissions = [] } = {}) {
  const matches = [];
  const candidateUrl = getSafeHttpsUrl(candidate.officialUrl || '', { officialOnly: true });

  for (const rec of catalogRecords) {
    const titleSim = tokenOverlapRatio(candidate.title, rec.title);
    const sameCode = candidate.assetCode && rec.assetCode && candidate.assetCode.toUpperCase() === rec.assetCode.toUpperCase();
    const sameJurisdiction = candidate.stateCode && rec.stateCode === candidate.stateCode;
    if (sameCode || (sameJurisdiction && titleSim >= 0.7)) {
      matches.push({
        kind: 'catalog_record',
        refId: rec.recordId,
        title: rec.title,
        reason: sameCode ? 'Matches existing asset/reference code.' : `High title overlap (${Math.round(titleSim * 100)}%) in same state.`,
      });
    }
  }

  for (const sub of existingSubmissions) {
    const titleSim = tokenOverlapRatio(candidate.title, sub.title);
    const sameUrl = candidateUrl && sub.officialUrl === candidateUrl && titleSim >= 0.4;
    if (sameUrl || (candidate.stateCode === sub.stateCode && titleSim >= 0.75)) {
      matches.push({
        kind: 'queued_submission',
        refId: sub.submissionId,
        title: sub.title,
        reason: sameUrl ? 'Similar proposal with identical official portal URL.' : 'High title overlap with existing queued submission.',
      });
    }
  }

  return matches.slice(0, 5);
}

export function createPublicInfoSubmission(
  input = {},
  { catalogRecords = [], existingSubmissions = [] } = {},
) {
  const errors = [];
  const stateCode = sanitizeText(input.stateCode || '', 12);
  const district = sanitizeText(input.district || '', 80);
  const titleCheck = redactSensitiveText(input.title || '', 160);
  const summaryCheck = redactSensitiveText(input.summary || '', 500);
  const assetCode = sanitizeAssetCode(input.assetCode || '', 36);
  const safeOfficialUrl = getSafeHttpsUrl(input.officialUrl || '', { officialOnly: true });

  if (!stateCode) errors.push('State is required.');
  if (!district) errors.push('District is required.');
  if (titleCheck.sanitized.length < 8) errors.push('Provide a clear title (at least 8 characters).');
  if (summaryCheck.sanitized.length < 15) errors.push('Provide factual update details (at least 15 characters).');
  if (input.assetCode && containsSensitiveIdentifier(input.assetCode)) {
    errors.push('Asset code cannot include personal identifiers, phone numbers, or GPS coordinates.');
  }
  if (!safeOfficialUrl) {
    errors.push('Official source URL must use https:// on an official .gov.in or .nic.in domain.');
  }
  if (input.publicationDate && !isValidIsoDate(input.publicationDate)) {
    errors.push('Publication date must be YYYY-MM-DD or left blank.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const duplicates = detectSubmissionDuplicates(
    {
      stateCode,
      title: titleCheck.sanitized,
      assetCode,
      officialUrl: safeOfficialUrl,
    },
    { catalogRecords, existingSubmissions },
  );

  const nowIso = new Date().toISOString();
  const submission = {
    submissionId: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    stateCode,
    district,
    category: sanitizeText(input.category || 'asset_metadata_update', 40),
    assetCode,
    title: titleCheck.sanitized,
    summary: summaryCheck.sanitized,
    officialUrl: safeOfficialUrl,
    publicationDate: input.publicationDate || null,
    status: ADMIN_SUBMISSION_STATUSES.PENDING_REVIEW,
    redactionsApplied: [...new Set([...titleCheck.redactions, ...summaryCheck.redactions])],
    duplicateMatches: duplicates,
    submittedAt: nowIso,
    reviewHistory: [],
    prDraftNote: null,
  };

  return { ok: true, submission };
}

export function reviewPublicInfoSubmission(
  submission,
  { actor = null, decision = '', note = '' } = {},
) {
  const actorRole = actor ? roleOf(actor) : 'guest';
  if (actorRole !== 'admin') {
    return {
      ok: false,
      error: 'Admin role required. Guest and citizen sessions are read-only for review decisions.',
    };
  }
  if (!submission || !ALLOWED_ADMIN_DECISIONS.includes(decision)) {
    return { ok: false, error: 'Unsupported administrative review decision.' };
  }
  const cleanNote = redactSensitiveText(note || '', 300).sanitized || `Reviewed as ${decision}.`;
  const nowIso = new Date().toISOString();
  const event = {
    eventId: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: nowIso,
    actorRole: 'admin',
    action: `REVIEW_${decision.toUpperCase()}`,
    fromStatus: submission.status,
    toStatus: decision,
    sourceAttribution: submission.officialUrl,
    note: cleanNote,
  };

  const prDraftNote =
    decision === ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR
      ? `PR Draft Note: Verify ${submission.officialUrl} for ${submission.stateCode}/${submission.district} — "${submission.title}" before updating catalog.js.`
      : submission.prDraftNote;

  return {
    ok: true,
    auditEvent: event,
    submission: {
      ...submission,
      status: decision,
      prDraftNote,
      reviewedAt: nowIso,
      reviewHistory: [...(submission.reviewHistory || []), event],
    },
  };
}

export function buildCitizenPacketText(packet) {
  if (!packet) return '';
  const lines = [
    'MUNICIPAL STORMWATER ENQUIRY PREPARATION PACKET (LOCAL-ONLY)',
    '============================================================',
    'DISCLAIMER: Civic Help Setu is NOT a government portal. This document',
    'was NOT submitted to any authority and does NOT confirm live drain status.',
    '',
    `Packet ID: ${packet.id}`,
    `Local Status: ${packet.status}`,
    `Jurisdiction: ${packet.jurisdictionKey}`,
    `Authority: ${packet.authorityId}`,
    `Catchment: ${packet.catchmentId || 'Not specified'}`,
    `Masked Asset Code: ${packet.assetCode}`,
    `Network Type: ${packet.networkType}`,
    `Observation Date: ${packet.observedDate || 'Not specified'}`,
    `Linked Notice IDs: ${(packet.linkedDocumentIds || []).join(', ') || 'None linked'}`,
    `Priority Model (${packet.prioritySnapshot?.modelVersion || PRIORITIZATION_MODEL_VERSION}): ${
      packet.prioritySnapshot?.rankable
        ? `${packet.prioritySnapshot.score}/100 (${packet.prioritySnapshot.tier})`
        : `INSUFFICIENT DATA — missing: ${(packet.prioritySnapshot?.missingInputs || []).join(', ')}`
    }`,
    '',
    'Neutral Observation Notes:',
    packet.notes || '(No additional notes)',
    '',
    'Auditable Local Event History:',
    ...(packet.auditEvents || []).map(
      (evt) => `- [${evt.timestamp}] ${evt.actorRole}: ${evt.action} -> ${evt.toStatus} | Source: ${evt.sourceAttribution}`,
    ),
  ];
  return lines.join('\n');
}

export function buildCitizenPacketJson(packet) {
  return JSON.stringify(
    {
      disclaimer:
        'Local-only citizen preparation packet. Not submitted to government, not officially verified.',
      exportedAt: new Date().toISOString(),
      ...packet,
    },
    null,
    2,
  );
}

export function buildIndexCsv(records = []) {
  const headers = [
    'recordId',
    'assetCode',
    'title',
    'recordLayer',
    'authorityId',
    'jurisdictionKey',
    'ward',
    'assetType',
    'networkType',
    'freshnessStatus',
    'priorityTier',
    'priorityScore',
    'missingPriorityInputs',
    'lengthMeters',
    'desiltingBudgetInrLakhs',
    'publicationDate',
    'lastVerifiedAt',
    'officialUrl',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const r of records) {
    rows.push(
      [
        r.recordId,
        r.assetCode,
        r.title,
        r.recordLayer,
        r.authorityId,
        r.jurisdictionKey,
        r.ward,
        r.assetType,
        r.networkType,
        r.freshness?.status || '',
        r.priority?.tier || PRIORITY_TIERS.INSUFFICIENT_DATA,
        r.priority?.rankable ? r.priority.score : 'UNAVAILABLE',
        (r.priority?.missingInputs || []).join('; '),
        r.lengthMeters === null || r.lengthMeters === undefined ? 'UNAVAILABLE' : r.lengthMeters,
        r.desiltingBudgetInrLakhs === null || r.desiltingBudgetInrLakhs === undefined
          ? 'UNAVAILABLE'
          : r.desiltingBudgetInrLakhs,
        r.publicationDate || 'UNAVAILABLE',
        r.lastVerifiedAt || 'UNAVAILABLE',
        r.officialUrl || 'UNAVAILABLE',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

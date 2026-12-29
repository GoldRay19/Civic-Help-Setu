/**
 * Core domain engine for Urban Flooding Hotspot Reporting and Drainage
 * Accountability Dashboard (#6855):
 *   - Form/draft validation & jurisdiction verification
 *   - Geospatial + temporal + obstruction deduplication & clustering
 *   - Source freshness evaluation & stale downgrading
 *   - Ward trend aggregation (raw vs deduplicated, hotspot & accountability gaps)
 *   - Outdated-information / correction report builder (zero-PII)
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DATA_STATUS_META,
  DEDUPE_DEFAULTS,
  DEPTH_RANGE_BY_ID,
  FRESHNESS_MAX_AGE_DAYS,
  OBSTRUCTION_BY_ID,
  OUTDATED_ISSUE_TYPES,
  REFERENCE_DATE,
  SCHEMA_VERSION,
  roundCoarseCoordinate,
} from './schemas.js';
import { scanForSensitiveData, toPublicReportSummary } from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcDay(isoDate) {
  if (!ISO_DATE_RE.test(String(isoDate || ''))) return null;
  const ms = Date.parse(`${isoDate}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return null;
  // Reject overflow dates like 2026-02-31
  const roundTripped = new Date(ms).toISOString().slice(0, 10);
  return roundTripped === isoDate ? ms : null;
}

export function diffDaysUtc(dateA, dateB) {
  const msA = parseUtcDay(dateA);
  const msB = parseUtcDay(dateB);
  if (msA === null || msB === null) return null;
  return Math.round((msB - msA) / MS_PER_DAY);
}

/**
 * Great-circle Haversine distance in meters between two {lat, lng} points.
 */
export function haversineMeters(a, b) {
  if (!a || !b) return null;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return null;

  const toRad = (deg) => (deg * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinLng * sinLng;
  return Math.round(2 * r * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h))));
}

/**
 * Validates a waterlogging report draft and returns structured field errors
 * plus automated privacy findings.
 */
export function validateReportDraft(draft, jurisdictions, referenceDate = REFERENCE_DATE) {
  const errors = [];
  const fieldErrors = {};
  const addError = (field, message) => {
    fieldErrors[field] = message;
    errors.push(message);
  };

  const jurisdiction = jurisdictions.find((j) => j.id === draft?.jurisdictionId);
  if (!jurisdiction) {
    addError('jurisdictionId', 'Select a valid state and district jurisdiction.');
  }

  const ward = jurisdiction?.wards?.find((w) => w.id === draft?.wardId);
  if (!ward) {
    addError('wardId', 'Select a ward or zone belonging to the chosen district.');
  }

  const dateStr = String(draft?.observedDate || '').trim();
  const dateMs = parseUtcDay(dateStr);
  const refMs = parseUtcDay(referenceDate);
  if (!dateStr) {
    addError('observedDate', 'Enter the observation date (YYYY-MM-DD).');
  } else if (dateMs === null) {
    addError('observedDate', 'Observation date must be a valid calendar date (YYYY-MM-DD).');
  } else if (refMs !== null) {
    const daysAgo = Math.round((refMs - dateMs) / MS_PER_DAY);
    if (daysAgo < 0) {
      addError('observedDate', 'Observation date cannot be in the future.');
    } else if (daysAgo > 365) {
      addError('observedDate', 'Observation date must be within the past 365 days.');
    }
  }

  if (!DEPTH_RANGE_BY_ID[draft?.depthRangeId]) {
    addError('depthRangeId', 'Select a water depth range.');
  }

  if (!OBSTRUCTION_BY_ID[draft?.obstructionId]) {
    addError('obstructionId', 'Select the visible drainage obstruction type (or choose Unknown).');
  }

  const rawLat = draft?.lat === '' || draft?.lat === null || draft?.lat === undefined ? null : String(draft.lat).trim();
  const rawLng = draft?.lng === '' || draft?.lng === null || draft?.lng === undefined ? null : String(draft.lng).trim();
  if ((rawLat !== null && rawLng === null) || (rawLat === null && rawLng !== null)) {
    addError('coordinates', 'Provide both latitude and longitude, or leave both blank to use the ward center.');
  } else if (rawLat !== null && rawLng !== null) {
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      addError('lat', 'Latitude must be a number between -90 and 90.');
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      addError('lng', 'Longitude must be a number between -180 and 180.');
    }
  }

  const landmarkScan = scanForSensitiveData(draft?.landmarkArea || '');
  const notesScan = scanForSensitiveData(draft?.notes || '');
  const privacyFindings = [...landmarkScan.findings, ...notesScan.findings];

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
    jurisdiction: jurisdiction || null,
    ward: ward || null,
    privacyFindings,
    hasSensitiveData: privacyFindings.length > 0,
    sanitizedLandmark: landmarkScan.sanitizedText,
    sanitizedNotes: notesScan.sanitizedText,
  };
}

/**
 * Builds a normalized, privacy-screened local report record from a validated draft.
 */
export function createLocalReport(draft, validation, evidence = [], nowIso = new Date().toISOString()) {
  const { jurisdiction, ward, hasSensitiveData, sanitizedLandmark, sanitizedNotes } = validation;
  const hasExplicitCoords =
    draft.lat !== '' && draft.lat !== null && draft.lat !== undefined &&
    draft.lng !== '' && draft.lng !== null && draft.lng !== undefined;

  const lat = roundCoarseCoordinate(hasExplicitCoords ? draft.lat : ward.center.lat);
  const lng = roundCoarseCoordinate(hasExplicitCoords ? draft.lng : ward.center.lng);

  return {
    id: `LOCAL-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'community_submitted',
    isDemo: false,
    jurisdictionId: jurisdiction.id,
    stateId: jurisdiction.state,
    districtId: jurisdiction.district,
    wardId: ward.id,
    wardLabel: ward.label,
    observedDate: String(draft.observedDate).slice(0, 10),
    timeWindow: String(draft.timeWindow || 'unknown'),
    depthRangeId: draft.depthRangeId,
    obstructionId: draft.obstructionId,
    coordinates: lat !== null && lng !== null ? { lat, lng } : null,
    coordinateSource: hasExplicitCoords ? 'user_coarse_rounded' : 'ward_centroid',
    landmarkArea: hasSensitiveData ? '[REDACTED — SENSITIVE DETAILS REMOVED]' : sanitizedLandmark.slice(0, 140),
    notes: sanitizedNotes.slice(0, 600),
    evidence: Array.isArray(evidence) ? evidence : [],
    privacyStatus: hasSensitiveData ? 'redacted_sensitive' : 'clean',
    withheldFromPublic: hasSensitiveData,
    createdAt: nowIso,
  };
}

/**
 * Scores whether two waterlogging reports represent the same real-world incident.
 */
export function evaluateDuplicatePair(a, b, options = {}) {
  const radiusMeters = options.radiusMeters ?? DEDUPE_DEFAULTS.radiusMeters;
  const dayWindow = options.dayWindow ?? DEDUPE_DEFAULTS.dayWindow;
  const duplicateThreshold = options.duplicateThreshold ?? DEDUPE_DEFAULTS.duplicateThreshold;
  const possibleThreshold = options.possibleThreshold ?? DEDUPE_DEFAULTS.possibleThreshold;

  let score = 0;
  const reasons = [];

  if (a.jurisdictionId !== b.jurisdictionId) {
    return {
      score: 0,
      classification: 'distinct',
      distanceMeters: haversineMeters(a.coordinates, b.coordinates),
      dayDiff: null,
      reasons: ['Different district / jurisdiction'],
    };
  }

  const sameWard = a.wardId && b.wardId && a.wardId === b.wardId;
  if (sameWard) {
    score += 25;
    reasons.push('Same ward/zone');
  }

  const distanceMeters = haversineMeters(a.coordinates, b.coordinates);
  if (distanceMeters !== null) {
    if (distanceMeters <= radiusMeters) {
      score += 35;
      reasons.push(`Within ${radiusMeters} m (${distanceMeters} m apart)`);
    } else if (distanceMeters <= radiusMeters * 2) {
      score += 15;
      reasons.push(`Nearby (${distanceMeters} m apart)`);
    }
  } else if (sameWard) {
    score += 10;
    reasons.push('No coordinates; matched on ward centroid only');
  }

  const dayDiffRaw = diffDaysUtc(a.observedDate, b.observedDate);
  const dayDiff = dayDiffRaw === null ? null : Math.abs(dayDiffRaw);
  if (dayDiff === 0) {
    score += 25;
    reasons.push('Same observation date');
  } else if (dayDiff !== null && dayDiff <= dayWindow) {
    score += 15;
    reasons.push(`Within ${dayWindow} days (${dayDiff} day apart)`);
  }

  if (
    a.obstructionId &&
    b.obstructionId &&
    a.obstructionId === b.obstructionId &&
    a.obstructionId !== 'unknown_obstruction'
  ) {
    score += 15;
    reasons.push('Same obstruction category');
  }

  const classification =
    score >= duplicateThreshold
      ? 'duplicate'
      : score >= possibleThreshold
      ? 'possible_duplicate'
      : 'distinct';

  return {
    score,
    classification,
    distanceMeters,
    dayDiff,
    reasons,
  };
}

/**
 * Finds duplicate / possible-duplicate matches for a candidate report against existing public reports.
 */
export function findDuplicateCandidates(candidate, existingReports, options = {}) {
  const matches = [];
  for (const existing of existingReports) {
    if (!existing || existing.id === candidate.id) continue;
    if (existing.withheldFromPublic || existing.privacyStatus === 'redacted_sensitive') continue;
    const evaluation = evaluateDuplicatePair(candidate, existing, options);
    if (evaluation.classification !== 'distinct') {
      matches.push({
        report: existing,
        ...evaluation,
      });
    }
  }
  return matches.sort((x, y) => y.score - x.score || x.report.observedDate.localeCompare(y.report.observedDate));
}

/**
 * Deterministically clusters public-eligible reports to prevent duplicate inflation.
 * Withheld sensitive reports are counted separately and never enter public clusters.
 */
export function clusterReports(reports, options = {}) {
  const publicEligible = [];
  let withheldCount = 0;

  for (const r of reports || []) {
    if (!r) continue;
    if (r.withheldFromPublic || r.privacyStatus === 'redacted_sensitive') {
      withheldCount += 1;
      continue;
    }
    const projected = toPublicReportSummary(r);
    if (projected) publicEligible.push(r);
  }

  const sorted = [...publicEligible].sort(
    (a, b) => a.observedDate.localeCompare(b.observedDate) || a.id.localeCompare(b.id)
  );

  const clusters = [];
  const clusterIdByReportId = new Map();

  for (const report of sorted) {
    let matchedCluster = null;
    let bestEval = null;

    for (const cluster of clusters) {
      for (const member of cluster.members) {
        const evalRes = evaluateDuplicatePair(report, member, options);
        if (evalRes.classification === 'duplicate' && (!bestEval || evalRes.score > bestEval.score)) {
          matchedCluster = cluster;
          bestEval = evalRes;
        }
      }
    }

    if (matchedCluster) {
      matchedCluster.members.push(report);
      for (const reason of bestEval.reasons) {
        matchedCluster.mergeReasons.add(reason);
      }
      matchedCluster.maxDepthRank = Math.max(
        matchedCluster.maxDepthRank,
        DEPTH_RANGE_BY_ID[report.depthRangeId]?.severityRank ?? 0
      );
      if (report.observedDate > matchedCluster.latestDate) matchedCluster.latestDate = report.observedDate;
      clusterIdByReportId.set(report.id, matchedCluster.clusterId);
    } else {
      const clusterId = `CL-${report.id}`;
      clusters.push({
        clusterId,
        canonicalReport: report,
        jurisdictionId: report.jurisdictionId,
        wardId: report.wardId,
        wardLabel: report.wardLabel,
        stateId: report.stateId,
        districtId: report.districtId,
        earliestDate: report.observedDate,
        latestDate: report.observedDate,
        maxDepthRank: DEPTH_RANGE_BY_ID[report.depthRangeId]?.severityRank ?? 0,
        coordinates: report.coordinates,
        obstructionId: report.obstructionId,
        members: [report],
        mergeReasons: new Set(),
      });
      clusterIdByReportId.set(report.id, clusterId);
    }
  }

  const finalizedClusters = clusters.map((c) => ({
    ...c,
    mergeReasons: Array.from(c.mergeReasons),
    memberCount: c.members.length,
    duplicateCount: Math.max(0, c.members.length - 1),
    publicMembers: c.members.map(toPublicReportSummary).filter(Boolean),
  }));

  const rawReportCount = sorted.length;
  const deduplicatedCount = finalizedClusters.length;
  const duplicateCount = Math.max(0, rawReportCount - deduplicatedCount);

  return {
    clusters: finalizedClusters,
    clusterIdByReportId,
    rawReportCount,
    deduplicatedCount,
    duplicateCount,
    withheldCount,
  };
}

/**
 * Evaluates authoritative record freshness against tier-based maximum age limits.
 */
export function evaluateSourceFreshness(record, referenceDate = REFERENCE_DATE) {
  const tier = record?.freshnessTier || 'municipal_grievance';
  const maxAgeDays = FRESHNESS_MAX_AGE_DAYS[tier] ?? 90;
  const ageDays = diffDaysUtc(record?.lastVerifiedDate, referenceDate);
  const isStale = ageDays === null || ageDays > maxAgeDays;

  let effectiveStatus = record?.status || 'partial';
  if (effectiveStatus === 'missing') {
    effectiveStatus = 'missing';
  } else if (effectiveStatus === 'conflicting') {
    effectiveStatus = 'conflicting';
  } else if (isStale) {
    effectiveStatus = 'unverified';
  }

  const meta = DATA_STATUS_META[effectiveStatus] || DATA_STATUS_META.partial;
  const hasValidUrl = Boolean(safeHttpUrl(record?.url));

  return {
    ...record,
    safeUrl: safeHttpUrl(record?.url),
    hasValidUrl,
    ageDays,
    maxAgeDays,
    isStale,
    effectiveStatus,
    effectiveStatusLabel: meta.label,
    statusSymbol: meta.symbol,
    statusTone: meta.tone,
    canDisplayAsCurrentVerified: effectiveStatus === 'verified' && !isStale && hasValidUrl,
  };
}

/**
 * Aggregates ward trends using deduplicated incident clusters alongside official
 * maintenance disclosures, clearly flagging incomplete, stale, or conflicting records.
 */
export function aggregateWardTrends(
  reports,
  jurisdictions,
  maintenanceRecords,
  sources,
  referenceDate = REFERENCE_DATE,
  dedupeOptions = {}
) {
  const { clusters, withheldCount } = clusterReports(reports, dedupeOptions);
  const sourcesById = new Map(
    sources.map((src) => [src.id, evaluateSourceFreshness(src, referenceDate)])
  );

  // Track withheld counts per ward (count only, never content)
  const withheldByWard = new Map();
  for (const r of reports || []) {
    if (r && (r.withheldFromPublic || r.privacyStatus === 'redacted_sensitive')) {
      withheldByWard.set(r.wardId, (withheldByWard.get(r.wardId) || 0) + 1);
    }
  }

  const trends = [];
  for (const jurisdiction of jurisdictions) {
    for (const ward of jurisdiction.wards) {
      const wardClusters = clusters.filter((c) => c.wardId === ward.id);
      const rawReportCount = wardClusters.reduce((sum, c) => sum + c.memberCount, 0);
      const deduplicatedIncidents = wardClusters.length;
      const duplicateCount = Math.max(0, rawReportCount - deduplicatedIncidents);
      const distinctDates = new Set(wardClusters.map((c) => c.earliestDate));

      const obstructionCounts = new Map();
      const depthCounts = new Map();
      let maxDepthRank = 0;

      for (const c of wardClusters) {
        obstructionCounts.set(c.obstructionId, (obstructionCounts.get(c.obstructionId) || 0) + 1);
        const depthId = c.canonicalReport.depthRangeId || 'unknown';
        depthCounts.set(depthId, (depthCounts.get(depthId) || 0) + 1);
        maxDepthRank = Math.max(maxDepthRank, c.maxDepthRank);
      }

      const topObstructionEntry = Array.from(obstructionCounts.entries()).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
      )[0];

      const maxDepthObj = Object.values(DEPTH_RANGE_BY_ID).find((d) => d.severityRank === maxDepthRank)
        || DEPTH_RANGE_BY_ID.unknown;

      let hotspotTier = 'no_reports';
      let hotspotLabel = 'No public reports';
      if (distinctDates.size >= 2) {
        hotspotTier = 'recurring_hotspot';
        hotspotLabel = 'Recurring hotspot (multiple dates)';
      } else if (deduplicatedIncidents >= 1 && duplicateCount >= 1) {
        hotspotTier = 'corroborated_event';
        hotspotLabel = 'Corroborated incident (duplicates merged)';
      } else if (deduplicatedIncidents >= 1) {
        hotspotTier = 'single_incident';
        hotspotLabel = 'Single reported incident';
      }

      // Compute simple trend direction if >= 2 dates exist
      let trendDirection = 'insufficient_data';
      if (distinctDates.size >= 2) {
        const sortedDates = wardClusters.map((c) => c.earliestDate).sort();
        const mid = Math.floor(sortedDates.length / 2);
        const early = wardClusters.filter((c) => c.earliestDate < sortedDates[mid]).reduce((s, c) => s + c.maxDepthRank, 0);
        const late = wardClusters.filter((c) => c.earliestDate >= sortedDates[mid]).reduce((s, c) => s + c.maxDepthRank, 0);
        if (late > early) trendDirection = 'rising';
        else if (late < early) trendDirection = 'declining';
        else trendDirection = 'steady';
      }

      const maintenance = maintenanceRecords.find((m) => m.wardId === ward.id) || null;
      const evaluatedMaintenance = maintenance
        ? evaluateSourceFreshness(
            {
              ...maintenance,
              url: sourcesById.get(maintenance.sourceId)?.url || jurisdiction.grievanceUrl,
            },
            referenceDate
          )
        : null;
      const source = maintenance ? sourcesById.get(maintenance.sourceId) : null;

      trends.push({
        jurisdictionId: jurisdiction.id,
        state: jurisdiction.state,
        district: jurisdiction.district,
        municipality: jurisdiction.municipality,
        primaryAuthority: jurisdiction.primaryAuthority,
        wardId: ward.id,
        wardLabel: ward.label,
        center: ward.center,
        rawReportCount,
        deduplicatedIncidents,
        duplicateCount,
        distinctDatesCount: distinctDates.size,
        withheldSensitiveCount: withheldByWard.get(ward.id) || 0,
        maxDepthRank,
        maxDepthLabel: deduplicatedIncidents > 0 ? maxDepthObj.label : 'None reported',
        topObstructionId: topObstructionEntry?.[0] || null,
        topObstructionLabel: topObstructionEntry
          ? OBSTRUCTION_BY_ID[topObstructionEntry[0]]?.label || topObstructionEntry[0]
          : 'None reported',
        depthBreakdown: Object.fromEntries(depthCounts),
        obstructionBreakdown: Object.fromEntries(obstructionCounts),
        hotspotTier,
        hotspotLabel,
        trendDirection,
        officialMaintenance: evaluatedMaintenance,
        officialSource: source || null,
        officialStatusLabel: evaluatedMaintenance
          ? evaluatedMaintenance.effectiveStatusLabel
          : DATA_STATUS_META.missing.label,
        hasOfficialGap:
          !evaluatedMaintenance ||
          evaluatedMaintenance.isStale ||
          evaluatedMaintenance.effectiveStatus === 'missing' ||
          evaluatedMaintenance.effectiveStatus === 'partial' ||
          (evaluatedMaintenance.missingFields || []).length > 0,
        hasOfficialConflict: evaluatedMaintenance?.effectiveStatus === 'conflicting',
      });
    }
  }

  return {
    trends,
    totalWithheldSensitive: withheldCount,
  };
}

/**
 * Builds jurisdiction-level comparison rows highlighting state and district differences.
 */
export function buildJurisdictionComparison(jurisdictions, wardTrends, referenceDate = REFERENCE_DATE) {
  return jurisdictions.map((j) => {
    const wards = wardTrends.filter((w) => w.jurisdictionId === j.id);
    const freshness = evaluateSourceFreshness(
      {
        ...j,
        url: j.grievanceUrl,
        status: j.dataStatus,
      },
      referenceDate
    );
    return {
      ...j,
      freshness,
      wardCount: j.wards.length,
      deduplicatedIncidents: wards.reduce((s, w) => s + w.deduplicatedIncidents, 0),
      rawReportCount: wards.reduce((s, w) => s + w.rawReportCount, 0),
      duplicateCount: wards.reduce((s, w) => s + w.duplicateCount, 0),
      recurringHotspots: wards.filter((w) => w.hotspotTier === 'recurring_hotspot').length,
      conflictCount: wards.filter((w) => w.hasOfficialConflict).length,
      gapCount: wards.filter((w) => w.hasOfficialGap).length,
    };
  });
}

/**
 * Validates and constructs a zero-PII local outdated-information report receipt.
 */
export function buildOutdatedInfoReport(input) {
  const targetId = sanitizePlainText(input?.targetId || '', { max: 60, multiline: false });
  const issueType = String(input?.issueType || '');
  const summary = sanitizePlainText(input?.summary || '', { max: 500, multiline: true });
  const rawUrl = String(input?.suggestedUrl || '').trim();

  if (!targetId) {
    return { ok: false, error: 'Select the official source or ward record that needs review.' };
  }
  if (!OUTDATED_ISSUE_TYPES.some((t) => t.id === issueType)) {
    return { ok: false, error: 'Select a valid issue category.' };
  }
  if (summary.length < 10) {
    return { ok: false, error: 'Describe what changed or is incomplete (at least 10 characters).' };
  }

  let safeSuggestedUrl = '';
  if (rawUrl) {
    const parsed = safeHttpUrl(rawUrl);
    if (!parsed || !parsed.startsWith('https://')) {
      return { ok: false, error: 'Suggested official URL must be a valid HTTPS link (no javascript:/http:).' };
    }
    safeSuggestedUrl = parsed;
  }

  const piiCheck = scanForSensitiveData(summary);
  if (piiCheck.hasSensitiveData) {
    return {
      ok: false,
      error: `Remove personal or sensitive data before saving (${piiCheck.findings.map((f) => f.label).join(', ')}).`,
      findings: piiCheck.findings,
    };
  }

  return {
    ok: true,
    receipt: {
      receiptId: `UFHR-COR-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      targetId,
      issueType,
      summary,
      suggestedUrl: safeSuggestedUrl || null,
      status: 'saved_locally_pending_maintainer',
      createdAt: new Date().toISOString(),
    },
  };
}

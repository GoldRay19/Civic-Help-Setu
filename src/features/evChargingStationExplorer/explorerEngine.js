/**
 * @file explorerEngine.js
 * @description Core comparison, availability, tariff-revision, notice,
 * accessibility, freshness, and printable summary engine for Issue #5508.
 *
 * Reuses src/services/evChargingDirectoryService.js for station filtering,
 * attribute freshness, 10-minute live feed validation, approved community
 * observation summarisation, and co-located duplicate candidate matching.
 */

import {
  ATTRIBUTE_STALE_DAYS,
  OPERATOR_FEED_MAX_AGE_MINUTES,
  describeAttribute,
  filterStations,
  getAvailability,
  summariseObservations,
} from '../../services/evChargingDirectoryService.js';
import { detectDuplicateStations } from './ingestion.js';
import {
  ACCESSIBILITY_FIELDS,
  AVAILABILITY_STATUSES,
  BASE_TARIFF_DISCLAIMER,
  DATA_LAYERS,
  FRESHNESS_STATUSES,
  NO_LIVE_AVAILABILITY_DISCLAIMER,
  NOTICE_TYPE_LABELS,
  PRIVACY_COLLECTION_NOTICE,
  isSafeHttpsUrl,
  isValidIsoDate,
  isValidIsoDateTime,
  toTimestampMs,
} from './schemas.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

function toDateOnly(isoOrMs) {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : toTimestampMs(isoOrMs);
  if (Number.isNaN(ms)) return '';
  return new Date(ms).toISOString().slice(0, 10);
}

export function isNoticeActiveOn(notice, asOfDate) {
  if (!notice || !isValidIsoDate(notice.effectiveFrom) || !isValidIsoDate(asOfDate)) {
    return false;
  }
  const day = toTimestampMs(asOfDate);
  const start = toTimestampMs(notice.effectiveFrom);
  if (day < start) return false;
  if (notice.effectiveUntil) {
    const end = toTimestampMs(notice.effectiveUntil);
    return day <= end;
  }
  return true;
}

export function isNoticeScheduledFuture(notice, asOfDate) {
  if (!notice || !isValidIsoDate(notice.effectiveFrom) || !isValidIsoDate(asOfDate)) {
    return false;
  }
  return toTimestampMs(notice.effectiveFrom) > toTimestampMs(asOfDate);
}

/**
 * Strictly separates operator live feeds from static listings, active outages,
 * and community reports. Never implies real-time availability without a valid
 * current operator feed and timestamp.
 */
export function resolveStationAvailability(station, notices = [], nowMs = Date.now()) {
  const today = toDateOnly(nowMs);
  const activeClosures = notices.filter(
    (n) => n.noticeType === 'temporary_closure' && isNoticeActiveOn(n, today)
  );
  const activeMaintenance = notices.filter(
    (n) => n.noticeType === 'maintenance' && isNoticeActiveOn(n, today)
  );

  const rawFeed = station?.operatorFeed;
  const baseAvailability = getAvailability(station, nowMs);
  const validLiveNumbers =
    baseAvailability.live === true &&
    typeof baseAvailability.available === 'number' &&
    typeof baseAvailability.total === 'number' &&
    Number.isFinite(baseAvailability.available) &&
    Number.isFinite(baseAvailability.total) &&
    baseAvailability.available >= 0 &&
    baseAvailability.total >= 0 &&
    baseAvailability.available <= baseAvailability.total &&
    rawFeed?.status !== 'offline';

  const feedAgeMinutes =
    rawFeed?.updatedAt && !Number.isNaN(new Date(rawFeed.updatedAt).getTime())
      ? Math.round((nowMs - new Date(rawFeed.updatedAt).getTime()) / MIN_MS)
      : null;

  if (activeClosures.length > 0) {
    const closure = activeClosures[0];
    if (validLiveNumbers && baseAvailability.available > 0) {
      return {
        status: AVAILABILITY_STATUSES.FEED_CONFLICT,
        dataLayer: DATA_LAYERS.DERIVED,
        canShowLiveCounts: false,
        feedHasConflict: true,
        badgeLabel: 'Conflict: Closure Notice vs Feed',
        message: `Official closure notice (${closure.referenceNo || closure.title}) overlaps this date while the operator feed reports ${baseAvailability.available}/${baseAvailability.total} available. Confirm with operator before travelling.`,
        updatedAt: baseAvailability.updatedAt,
        feedAgeMinutes,
        activeOutageNotice: closure,
      };
    }

    return {
      status: AVAILABILITY_STATUSES.TEMPORARY_CLOSURE,
      dataLayer: DATA_LAYERS.OFFICIAL,
      canShowLiveCounts: false,
      feedHasConflict: false,
      badgeLabel: 'Temporary Closure Notice',
      message: `Temporarily closed (${closure.effectiveFrom} to ${closure.effectiveUntil || 'further notice'}): ${closure.summary}`,
      updatedAt: rawFeed?.updatedAt || null,
      feedAgeMinutes,
      activeOutageNotice: closure,
    };
  }

  if (activeMaintenance.length > 0) {
    const maint = activeMaintenance[0];
    return {
      status: AVAILABILITY_STATUSES.MAINTENANCE_LIMITED,
      dataLayer: DATA_LAYERS.OFFICIAL,
      canShowLiveCounts: validLiveNumbers,
      available: validLiveNumbers ? baseAvailability.available : null,
      total: validLiveNumbers ? baseAvailability.total : null,
      feedHasConflict: false,
      badgeLabel: validLiveNumbers
        ? 'Partial Maintenance + Live Feed'
        : 'Maintenance Window (Status Unknown)',
      message: validLiveNumbers
        ? `Scheduled maintenance (${(maint.affectedConnectors || []).join(', ')}) active; operator feed updated ${feedAgeMinutes} min ago reports ${baseAvailability.available}/${baseAvailability.total} bay(s) open.`
        : `Scheduled maintenance (${(maint.affectedConnectors || []).join(', ')}) active from ${maint.effectiveFrom} to ${maint.effectiveUntil || 'further notice'}. Real-time availability is not known.`,
      updatedAt: validLiveNumbers ? baseAvailability.updatedAt : rawFeed?.updatedAt || null,
      feedAgeMinutes,
      activeOutageNotice: maint,
    };
  }

  if (validLiveNumbers) {
    return {
      status: AVAILABILITY_STATUSES.LIVE_CONFIRMED,
      dataLayer: DATA_LAYERS.OPERATOR_FEED,
      canShowLiveCounts: true,
      available: baseAvailability.available,
      total: baseAvailability.total,
      feedHasConflict: false,
      badgeLabel: `Live Operator Feed (${baseAvailability.available}/${baseAvailability.total} open)`,
      message: `Operator feed verified ${feedAgeMinutes} min ago (${baseAvailability.updatedAt}).`,
      updatedAt: baseAvailability.updatedAt,
      feedAgeMinutes,
      activeOutageNotice: null,
    };
  }

  if (rawFeed) {
    const reason =
      feedAgeMinutes === null
        ? 'Operator feed timestamp is missing or invalid.'
        : feedAgeMinutes < 0
          ? 'Operator feed timestamp is in the future and cannot be trusted.'
          : `Operator feed is stale (${feedAgeMinutes} min old; max ${OPERATOR_FEED_MAX_AGE_MINUTES} min).`;

    return {
      status: AVAILABILITY_STATUSES.STALE_FEED,
      dataLayer: DATA_LAYERS.DERIVED,
      canShowLiveCounts: false,
      feedHasConflict: false,
      badgeLabel: 'Stale Feed — Availability Unknown',
      message: `${reason} ${baseAvailability.message}`,
      updatedAt: rawFeed.updatedAt || null,
      feedAgeMinutes,
      activeOutageNotice: null,
    };
  }

  return {
    status: AVAILABILITY_STATUSES.STATIC_ONLY,
    dataLayer: DATA_LAYERS.OFFICIAL,
    canShowLiveCounts: false,
    feedHasConflict: false,
    badgeLabel: 'Static Directory Listing (No Live Feed)',
    message: baseAvailability.message,
    updatedAt: null,
    feedAgeMinutes: null,
    activeOutageNotice: null,
  };
}

/**
 * Evaluates accessibility attribute completeness without ever conflating
 * missing ("Not known") or stale (>180d) fields with confirmed compliance.
 */
export function evaluateAccessibility(station, nowMs = Date.now()) {
  const details = ACCESSIBILITY_FIELDS.map((field) => {
    const attr = describeAttribute(station, field.key, nowMs);
    return {
      key: field.key,
      label: field.label,
      ...attr,
    };
  });

  const confirmedCount = details.filter((d) => d.known && !d.stale).length;
  const staleCount = details.filter((d) => d.known && d.stale).length;
  const missingCount = details.filter((d) => !d.known).length;
  const knownCount = confirmedCount + staleCount;

  let coverageStatus = 'unlisted';
  let summaryLabel = `Not published (0/${ACCESSIBILITY_FIELDS.length} attributes)`;

  if (confirmedCount === ACCESSIBILITY_FIELDS.length) {
    coverageStatus = 'full';
    summaryLabel = `Full confirmed disclosure (${confirmedCount}/${ACCESSIBILITY_FIELDS.length})`;
  } else if (knownCount > 0) {
    coverageStatus = 'partial';
    summaryLabel = `Partial accessibility data (${confirmedCount} confirmed, ${staleCount} stale, ${missingCount} not known)`;
  }

  return {
    coverageStatus,
    summaryLabel,
    confirmedCount,
    staleCount,
    missingCount,
    totalFields: ACCESSIBILITY_FIELDS.length,
    details,
  };
}

export function evaluateStationFreshness(
  station,
  { availability, accessibility, notices = [], duplicateInfo, nowMs = Date.now() }
) {
  const reasons = [];
  const hasRequiredProvenance =
    Boolean(station.operator) &&
    Boolean(station.jurisdiction) &&
    isSafeHttpsUrl(station.sourceUrl) &&
    isValidIsoDate(station.tariffEffectiveDate) &&
    isValidIsoDateTime(station.lastVerifiedAt);

  if (!hasRequiredProvenance) {
    reasons.push('Missing or invalid operator, jurisdiction, source URL, tariff effective date, or verification date.');
    return { status: FRESHNESS_STATUSES.MISSING_PROVENANCE, label: 'Missing Provenance', reasons };
  }

  const today = toDateOnly(nowMs);
  const activeTariffRevisions = notices.filter(
    (n) =>
      n.noticeType === 'tariff_revision' &&
      isNoticeActiveOn(n, today) &&
      typeof n.revisedTariffPerKwh === 'number'
  );
  const tariffConflict = activeTariffRevisions.some(
    (n) =>
      Math.abs(n.revisedTariffPerKwh - Number(station.tariff?.energyRatePerKwh)) > 0.01 &&
      toTimestampMs(n.effectiveFrom) >= toTimestampMs(station.tariffEffectiveDate)
  );

  const isCoLocatedDuplicate = duplicateInfo.exactOrClosePairs.some((p) =>
    p.stationIds.includes(station.id)
  );

  if (availability.feedHasConflict || tariffConflict || isCoLocatedDuplicate) {
    if (availability.feedHasConflict) reasons.push('Active closure notice conflicts with live feed status.');
    if (tariffConflict) reasons.push('Active tariff revision notice differs from station base tariff.');
    if (isCoLocatedDuplicate) reasons.push('Co-located or duplicate station record flagged for reconciliation.');
    return { status: FRESHNESS_STATUSES.CONFLICTING, label: 'Conflicting / Duplicate', reasons };
  }

  const verifiedMs = toTimestampMs(station.lastVerifiedAt);
  const ageDays = (nowMs - verifiedMs) / DAY_MS;
  const hoursAttr = describeAttribute(station, 'hours', nowMs);
  const paymentAttr = describeAttribute(station, 'payment', nowMs);

  if (
    ageDays > ATTRIBUTE_STALE_DAYS ||
    availability.status === AVAILABILITY_STATUSES.STALE_FEED ||
    (hoursAttr.known && hoursAttr.stale) ||
    (paymentAttr.known && paymentAttr.stale) ||
    accessibility.staleCount > 0
  ) {
    if (ageDays > ATTRIBUTE_STALE_DAYS) {
      reasons.push(`Station record last verified ${Math.floor(ageDays)} days ago (>180 days).`);
    }
    if (availability.status === AVAILABILITY_STATUSES.STALE_FEED) {
      reasons.push('Operator live feed timestamp is stale or invalid.');
    }
    if (hoursAttr.known && hoursAttr.stale) reasons.push('Operating hours verification is >180 days old.');
    if (paymentAttr.known && paymentAttr.stale) reasons.push('Payment method verification is >180 days old.');
    if (accessibility.staleCount > 0) reasons.push('One or more accessibility attributes are >180 days old.');

    return { status: FRESHNESS_STATUSES.STALE, label: 'Stale (>180d or Stale Feed)', reasons };
  }

  if (ageDays > 120) {
    reasons.push(`Verification is ${Math.floor(ageDays)} days old (review due at 180 days).`);
    return { status: FRESHNESS_STATUSES.REVIEW_DUE_SOON, label: 'Review Due Soon', reasons };
  }

  return { status: FRESHNESS_STATUSES.HEALTHY, label: 'Verified & Current', reasons: [] };
}

export function buildDerivedExplorerView(
  stations = [],
  notices = [],
  corrections = [],
  { asOf = new Date().toISOString() } = {}
) {
  const nowMs = toTimestampMs(asOf);
  const effectiveNowMs = Number.isNaN(nowMs) ? Date.now() : nowMs;
  const today = toDateOnly(effectiveNowMs);
  const duplicateInfo = detectDuplicateStations(stations);

  const enrichedStations = stations.map((station) => {
    const stationNotices = notices
      .filter((n) => n.stationId === station.id)
      .sort((a, b) => toTimestampMs(b.effectiveFrom) - toTimestampMs(a.effectiveFrom));

    const availability = resolveStationAvailability(station, stationNotices, effectiveNowMs);
    const observations = summariseObservations(station, effectiveNowMs);
    const accessibility = evaluateAccessibility(station, effectiveNowMs);
    const hoursAttr = describeAttribute(station, 'hours', effectiveNowMs);
    const paymentAttr = describeAttribute(station, 'payment', effectiveNowMs);
    const accessAttr = describeAttribute(station, 'access', effectiveNowMs);

    const coLocatedMatches = duplicateInfo.exactOrClosePairs.filter((p) =>
      p.stationIds.includes(station.id)
    );
    const nameCollisionMatches = duplicateInfo.nameCollisionGroups.filter((g) =>
      g.stationIds.includes(station.id)
    );

    const freshness = evaluateStationFreshness(station, {
      availability,
      accessibility,
      notices: stationNotices,
      duplicateInfo,
      nowMs: effectiveNowMs,
    });

    const activeTariffRevisions = stationNotices.filter(
      (n) => n.noticeType === 'tariff_revision' && isNoticeActiveOn(n, today)
    );
    const upcomingNotices = stationNotices.filter((n) => isNoticeScheduledFuture(n, today));

    const maxPowerKw = Math.max(
      0,
      ...(station.connectors || []).map((c) => Number(c.powerKw) || 0)
    );

    return {
      ...station,
      maxPowerKw,
      availability,
      observations,
      accessibility,
      attributesResolved: {
        hours: hoursAttr,
        payment: paymentAttr,
        access: accessAttr,
      },
      notices: stationNotices,
      activeTariffRevisions,
      upcomingNotices,
      duplicateFlags: {
        isCoLocatedDuplicate: coLocatedMatches.length > 0,
        hasDuplicateName: nameCollisionMatches.length > 0,
        coLocatedMatches,
        nameCollisionMatches,
      },
      freshness,
      pendingCorrectionsCount: corrections.filter(
        (c) => c.stationId === station.id && c.status !== 'rejected'
      ).length,
    };
  });

  const sortedNotices = [...notices].sort(
    (a, b) => toTimestampMs(b.publishedAt) - toTimestampMs(a.publishedAt)
  );

  return {
    asOf: new Date(effectiveNowMs).toISOString(),
    stations: enrichedStations,
    notices: sortedNotices,
    duplicateInfo,
    kpis: {
      totalStations: enrichedStations.length,
      liveFeedsCount: enrichedStations.filter(
        (s) => s.availability.canShowLiveCounts
      ).length,
      activeOutagesCount: enrichedStations.filter((s) =>
        [
          AVAILABILITY_STATUSES.TEMPORARY_CLOSURE,
          AVAILABILITY_STATUSES.MAINTENANCE_LIMITED,
          AVAILABILITY_STATUSES.FEED_CONFLICT,
        ].includes(s.availability.status)
      ).length,
      staleOrConflictingCount: enrichedStations.filter((s) =>
        [FRESHNESS_STATUSES.STALE, FRESHNESS_STATUSES.CONFLICTING].includes(s.freshness.status)
      ).length,
      partialOrMissingAccessibilityCount: enrichedStations.filter(
        (s) => s.accessibility.coverageStatus !== 'full'
      ).length,
      duplicateNameWarningsCount: duplicateInfo.nameCollisionGroups.length,
      totalNoticesCount: sortedNotices.length,
    },
  };
}

export function filterEnrichedStations(enrichedStations = [], filters = {}) {
  const {
    connector = '',
    minPowerKw = '',
    operator = '',
    locality = '',
    jurisdiction = '',
    accessibility = 'all',
    liveFeedOnly = false,
    freshness = 'all',
    search = '',
  } = filters;

  const baseMatched = filterStations(enrichedStations, {
    connector: connector || undefined,
    minPowerKw: minPowerKw !== '' && minPowerKw != null ? Number(minPowerKw) : undefined,
    operator: operator || undefined,
    locality: locality || undefined,
  });

  const baseIds = new Set(baseMatched.map((s) => s.id));
  const query = String(search || '').trim().toLowerCase();

  return enrichedStations.filter((s) => {
    if (!baseIds.has(s.id)) return false;
    if (jurisdiction && jurisdiction !== 'all' && s.jurisdiction !== jurisdiction) return false;
    if (accessibility === 'full' && s.accessibility.coverageStatus !== 'full') return false;
    if (accessibility === 'confirmed_any' && s.accessibility.confirmedCount === 0) return false;
    if (accessibility === 'incomplete' && s.accessibility.coverageStatus === 'full') return false;
    if (liveFeedOnly && !s.availability.canShowLiveCounts) return false;
    if (freshness && freshness !== 'all' && s.freshness.status !== freshness) return false;

    if (query) {
      const haystack = [
        s.id,
        s.name,
        s.operator,
        s.jurisdiction,
        s.locality,
        ...(s.connectors || []).map((c) => `${c.type} ${c.powerKw}kW`),
        ...(s.notices || []).map((n) => `${n.title} ${n.referenceNo || ''}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function buildComparisonRows(selectedStations = []) {
  return selectedStations.map((s) => ({
    id: s.id,
    name: s.name,
    operator: s.operator,
    jurisdiction: s.jurisdiction,
    locality: s.locality,
    connectorsSummary: (s.connectors || [])
      .map((c) => `${c.type} (${c.powerKw} kW ${c.current}, ${c.bays || 1} bay)`)
      .join('; '),
    baseTariff: `₹${Number(s.tariff?.energyRatePerKwh ?? 0).toFixed(2)}/kWh (eff. ${s.tariffEffectiveDate})`,
    tariffNotes: s.tariff?.timeOfDayNotes || 'Published base tariff only.',
    operatingHours: s.attributesResolved?.hours?.known
      ? `${s.attributesResolved.hours.value}${s.attributesResolved.hours.stale ? ' [Stale >180d]' : ''}`
      : 'Not known',
    availabilityDisclosure: s.availability.canShowLiveCounts
      ? `Live operator feed: ${s.availability.available}/${s.availability.total} available (at ${s.availability.updatedAt})`
      : s.availability.badgeLabel,
    communityObservations:
      s.observations.reports > 0
        ? `${s.observations.reports} report(s) — ${s.observations.label}`
        : 'No recent reports',
    accessibilitySummary: s.accessibility.summaryLabel,
    duplicateWarning: s.duplicateFlags.hasDuplicateName
      ? `Name shared across ${s.duplicateFlags.nameCollisionMatches[0]?.stationIds.length || 2} entries`
      : 'Unique name in catalog',
    sourceUrl: s.sourceUrl,
    lastVerifiedAt: s.lastVerifiedAt,
    freshness: s.freshness.label,
  }));
}

export const COMPARISON_EXPORT_COLUMNS = Object.freeze([
  { key: 'id', label: 'Station ID' },
  { key: 'name', label: 'Station Name' },
  { key: 'operator', label: 'Operator' },
  { key: 'jurisdiction', label: 'Jurisdiction' },
  { key: 'locality', label: 'Locality' },
  { key: 'connectorsSummary', label: 'Connectors & Power' },
  { key: 'baseTariff', label: 'Base Tariff & Effective Date' },
  { key: 'operatingHours', label: 'Operating Hours' },
  { key: 'availabilityDisclosure', label: 'Status / Feed Disclosure' },
  { key: 'communityObservations', label: 'Community Observations (Unconfirmed)' },
  { key: 'accessibilitySummary', label: 'Accessibility Coverage' },
  { key: 'sourceUrl', label: 'Source URL' },
  { key: 'lastVerifiedAt', label: 'Last Verification' },
  { key: 'freshness', label: 'Record Health' },
]);

export function buildPrintableComparisonSummary(selectedStations = [], { asOf } = {}) {
  const rows = buildComparisonRows(selectedStations);
  const lines = [
    'PUBLIC EV CHARGING STATION TARIFF, UPTIME & ACCESSIBILITY COMPARISON SUMMARY',
    `Reference Snapshot: ${asOf || new Date().toISOString()}`,
    `Stations Compared: ${rows.length}`,
    '',
    `TARIFF NOTICE: ${BASE_TARIFF_DISCLAIMER}`,
    `AVAILABILITY NOTICE: ${NO_LIVE_AVAILABILITY_DISCLAIMER}`,
    `PRIVACY NOTICE: ${PRIVACY_COLLECTION_NOTICE}`,
    '======================================================================',
  ];

  if (rows.length === 0) {
    lines.push('No stations selected for comparison.');
    return lines.join('\n');
  }

  rows.forEach((row, index) => {
    lines.push(
      '',
      `[${index + 1}] ${row.name} (${row.id})`,
      `    Operator:         ${row.operator}`,
      `    Jurisdiction:     ${row.jurisdiction}`,
      `    Locality:         ${row.locality}`,
      `    Connectors:       ${row.connectorsSummary}`,
      `    Base Tariff:      ${row.baseTariff}`,
      `    Tariff Notes:     ${row.tariffNotes}`,
      `    Operating Hours:  ${row.operatingHours}`,
      `    Status / Feed:    ${row.availabilityDisclosure}`,
      `    Community Notes:  ${row.communityObservations}`,
      `    Accessibility:    ${row.accessibilitySummary}`,
      `    Duplicate Check:  ${row.duplicateWarning}`,
      `    Source URL:       ${row.sourceUrl}`,
      `    Last Verified:    ${row.lastVerifiedAt} (${row.freshness})`
    );
  });

  const relatedNotices = selectedStations.flatMap((s) =>
    (s.notices || []).map((n) => ({ stationName: s.name, ...n }))
  );
  if (relatedNotices.length > 0) {
    lines.push('', 'DATED NOTICES AFFECTING COMPARED STATIONS:');
    relatedNotices.forEach((n) => {
      lines.push(
        `- [${NOTICE_TYPE_LABELS[n.noticeType] || n.noticeType}] ${n.stationName}: ${n.title} (Effective ${n.effectiveFrom}${n.effectiveUntil ? ` to ${n.effectiveUntil}` : ''}; Ref: ${n.referenceNo || 'N/A'}; Source: ${n.sourceUrl})`
      );
    });
  }

  return lines.join('\n');
}

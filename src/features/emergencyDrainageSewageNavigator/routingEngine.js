/**
 * @file routingEngine.js
 * @description Deterministic core workflow engine for Issue #8120:
 * - Source freshness & availability evaluation
 * - Urgency triage (emergency vs urgent hazard vs rain-surge risk vs routine)
 * - Cross-agency routing across municipal, water/sewerage, sanitation, SPCB, DDMA, corridor, private
 * - Incomplete location evaluation & draft-readiness checks
 * - Duplicate / recurring complaint detection (category + location tokens + coarse distance + date window)
 * - Append-only status history transitions (never claiming official submission)
 * - Privacy-safe draft, JSON, and CWE-1236-safe CSV export builders
 */

import {
  DATA_LAYERS,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATES,
  FRESHNESS_TIERS,
  HAZARD_FLAG_OPTIONS,
  LOCATION_COMPLETENESS,
  MAX_TIMELINE_EVENTS,
  REPORT_STATUS_IDS,
  REPORT_STATUS_OPTIONS,
  SCHEMA_VERSION,
  URGENCY_LEVELS,
  URGENCY_META,
  isValidIsoDate,
} from './schema.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  stripForbiddenKeys,
} from './privacy.js';
import {
  AUTHORITIES,
  CATALOG_METADATA,
  ISSUE_CATEGORIES,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './sources.js';

const MS_PER_DAY = 86_400_000;
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'near', 'opp', 'opposite', 'beside', 'behind', 'front',
  'main', 'road', 'street', 'lane', 'area', 'side', 'outside', 'inside', 'from',
  'with', 'that', 'this', 'very', 'here', 'there', 'ward', 'zone', 'sector', 'park',
]);

const VAGUE_LANDMARK_PATTERNS = [
  /^(?:here|there|road|street|lane|park|drain|manhole|corner|outside|colony|town|city|unknown|tbd|na|n\/a)$/i,
  /^(?:near|opp|opposite|behind|beside)\s+(?:road|street|park|gate|shop|house|lane|drain|corner)$/i,
];

function parseUtcDayMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  return Date.parse(`${isoDate}T00:00:00.000Z`);
}

function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getCategoryById(categoryId) {
  return ISSUE_CATEGORIES.find((cat) => cat.id === categoryId) || ISSUE_CATEGORIES[0];
}

export function getStateProfile(stateCode) {
  return (
    STATE_PROFILES.find((profile) => profile.code === stateCode) ||
    STATE_PROFILES.find((profile) => profile.code === 'OTHER')
  );
}

export function getStatusLabel(statusId) {
  return REPORT_STATUS_OPTIONS.find((item) => item.id === statusId)?.label || statusId;
}

/**
 * Computes transparent freshness status for an official source record.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      state: FRESHNESS_STATES.MISSING,
      label: 'Missing source',
      ageDays: null,
      maxDays: null,
      safeUrl: null,
      reason: 'Source metadata is absent.',
      needsAttention: true,
    };
  }

  const tier = FRESHNESS_TIERS[source.freshnessTier] || FRESHNESS_TIERS.grievance_portal;
  const safeUrl = source.sourceUrl ? safeOfficialHttpsUrl(source.sourceUrl) : null;

  if (source.status === 'unavailable') {
    return {
      state: FRESHNESS_STATES.UNAVAILABLE,
      label: 'Unavailable source',
      ageDays: null,
      maxDays: tier.maxDays,
      safeUrl: null,
      reason: source.availabilityNote || 'No live official source or API is available.',
      needsAttention: true,
    };
  }

  if (source.status === 'missing' || !source.lastVerifiedDate) {
    return {
      state: FRESHNESS_STATES.MISSING,
      label: 'Missing verification / URL',
      ageDays: null,
      maxDays: tier.maxDays,
      safeUrl,
      reason:
        source.availabilityNote ||
        'Verification date or local official URL is missing. Confirm directly with the authority.',
      needsAttention: true,
    };
  }

  if (source.sourceUrl && !safeUrl) {
    return {
      state: FRESHNESS_STATES.UNAVAILABLE,
      label: 'Blocked unsafe URL',
      ageDays: null,
      maxDays: tier.maxDays,
      safeUrl: null,
      reason: 'Link failed HTTPS official-domain verification and was withheld.',
      needsAttention: true,
    };
  }

  const verifiedMs = parseUtcDayMs(source.lastVerifiedDate);
  const refMs = parseUtcDayMs(referenceDate);
  if (verifiedMs === null || refMs === null || verifiedMs > refMs) {
    return {
      state: FRESHNESS_STATES.CONFLICTING,
      label: 'Unverified / future date',
      ageDays: null,
      maxDays: tier.maxDays,
      safeUrl,
      reason: 'Verification date is invalid or ahead of the reference date.',
      needsAttention: true,
    };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);

  if (source.status === 'conflicting') {
    return {
      state: FRESHNESS_STATES.CONFLICTING,
      label: ageDays > tier.maxDays ? 'Conflicting & stale' : 'Conflicting jurisdiction',
      ageDays,
      maxDays: tier.maxDays,
      safeUrl,
      reason:
        source.availabilityNote ||
        'Overlapping authority boundaries require checking both agencies.',
      needsAttention: true,
    };
  }

  if (ageDays > 365) {
    return {
      state: FRESHNESS_STATES.EXPIRED,
      label: 'Expired (>365d)',
      ageDays,
      maxDays: tier.maxDays,
      safeUrl,
      reason: `Last verified ${ageDays} days ago. Re-verify directly on the official portal before relying on details.`,
      needsAttention: true,
    };
  }

  if (ageDays > tier.maxDays) {
    return {
      state: FRESHNESS_STATES.STALE,
      label: `Stale (${ageDays}d > ${tier.maxDays}d)`,
      ageDays,
      maxDays: tier.maxDays,
      safeUrl,
      reason: `Exceeds the ${tier.maxDays}-day ${tier.label.toLowerCase()} review window.`,
      needsAttention: true,
    };
  }

  if (source.status === 'incomplete') {
    return {
      state: FRESHNESS_STATES.INCOMPLETE,
      label: 'Incomplete / live feed not integrated',
      ageDays,
      maxDays: tier.maxDays,
      safeUrl,
      reason: source.availabilityNote || 'Partial official reference; confirm live status directly.',
      needsAttention: true,
    };
  }

  if (ageDays >= Math.floor(tier.maxDays * 0.75)) {
    return {
      state: FRESHNESS_STATES.AGING,
      label: `Aging (${ageDays}d of ${tier.maxDays}d)`,
      ageDays,
      maxDays: tier.maxDays,
      safeUrl,
      reason: `Approaching the ${tier.maxDays}-day review cycle; check for recent updates.`,
      needsAttention: false,
    };
  }

  return {
    state: FRESHNESS_STATES.VERIFIED,
    label: `Verified (${ageDays}d ago)`,
    ageDays,
    maxDays: tier.maxDays,
    safeUrl,
    reason: `Within the ${tier.maxDays}-day review cycle.`,
    needsAttention: false,
  };
}

export function summarizeSourceFreshness(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    missing: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };
  for (const source of sources) {
    const result = evaluateSourceFreshness(source, referenceDate);
    counts[result.state] = (counts[result.state] || 0) + 1;
  }
  return {
    ...counts,
    needsStaleBanner: counts.stale + counts.expired + counts.missing + counts.conflicting > 0,
    hasUnavailableSources: counts.unavailable > 0,
  };
}

/**
 * Evaluates urgency triage: immediate life-safety emergency vs urgent hazard vs rain-surge vs routine.
 */
export function evaluateUrgency({
  categoryId = 'sewage_overflow',
  hazardFlags = [],
  weatherContext = 'dry',
} = {}) {
  const category = getCategoryById(categoryId);
  const reasons = [];
  let level = category.baseUrgency;

  const activeFlags = HAZARD_FLAG_OPTIONS.filter((opt) => hazardFlags.includes(opt.id));
  for (const flag of activeFlags) {
    reasons.push(`${flag.label}: ${flag.note}`);
    if (URGENCY_META[flag.severity].rank > URGENCY_META[level].rank) {
      level = flag.severity;
    }
  }

  const isSevereRain =
    weatherContext === 'heavy_rain_active' || weatherContext === 'flood_emergency';
  const isPostRain = weatherContext === 'post_rain_surge' || weatherContext === 'light_rain';

  if (weatherContext === 'flood_emergency') {
    reasons.push('Declared flood or storm alert area escalates public-safety and multi-agency coordination.');
    if (URGENCY_META[level].rank < URGENCY_META[URGENCY_LEVELS.URGENT_HAZARD].rank) {
      level = URGENCY_LEVELS.URGENT_HAZARD;
    }
  } else if (weatherContext === 'heavy_rain_active') {
    reasons.push('Heavy rain or active waterlogging increases overflow speed, hidden-cover risk, and exposure spread.');
    if (level === URGENCY_LEVELS.ROUTINE_MAINTENANCE) {
      level = URGENCY_LEVELS.PRIORITY_RAIN_RISK;
    }
  } else if (isPostRain && level === URGENCY_LEVELS.ROUTINE_MAINTENANCE) {
    reasons.push('Recent rainfall can worsen blocked drains rapidly; flag rain-linked runoff in your report.');
    level = URGENCY_LEVELS.PRIORITY_RAIN_RISK;
  }

  if (reasons.length === 0) {
    reasons.push(
      level === URGENCY_LEVELS.URGENT_HAZARD
        ? `${category.label} typically involves active public exposure or structural safety risk.`
        : 'No immediate life-safety hazard flag selected; suitable for standard municipal maintenance intake.',
    );
  }

  return {
    level,
    meta: URGENCY_META[level],
    isEmergency: level === URGENCY_LEVELS.EMERGENCY_IMMEDIATE,
    isUrgentOrHigher:
      level === URGENCY_LEVELS.EMERGENCY_IMMEDIATE || level === URGENCY_LEVELS.URGENT_HAZARD,
    isRainEscalated: isSevereRain || isPostRain,
    reasons,
    activeFlags,
  };
}

/**
 * Evaluates whether a report has enough public location context to dispatch safely
 * without exposing private residential addresses or blocking emergency local draft saving.
 */
export function evaluateLocationCompleteness({
  district = '',
  wardOrZone = '',
  landmark = '',
  approxCoords = null,
  serviceAreaId = 'municipal_corporation',
} = {}) {
  const cleanDistrict = sanitizePlainLine(district, 80);
  const cleanWard = sanitizePlainLine(wardOrZone, 80);
  const cleanLandmark = sanitizePlainLine(landmark, 160);
  const hasCoords = Boolean(
    approxCoords && Number.isFinite(approxCoords.lat) && Number.isFinite(approxCoords.lng),
  );

  const missingFields = [];
  const warnings = [];

  if (!cleanDistrict) {
    missingFields.push('City / District name');
  }
  if (!cleanWard) {
    missingFields.push('Ward, Zone, or Panchayat label');
  }

  const isVagueLandmark =
    !cleanLandmark ||
    cleanLandmark.length < 5 ||
    VAGUE_LANDMARK_PATTERNS.some((pattern) => pattern.test(cleanLandmark));

  if (!cleanLandmark) {
    missingFields.push('Nearest public landmark or road junction');
  } else if (isVagueLandmark) {
    warnings.push(
      'Landmark is very generic (e.g., "road" or "near park"). Add a named junction, bus stop, school gate, or public building so crews can find the stretch.',
    );
  }

  if (serviceAreaId === 'highway_or_rail_corridor' && cleanLandmark && !/(?:km|bridge|culvert|crossing|station|nh|highway|gate)/i.test(cleanLandmark)) {
    warnings.push(
      'For highway or railway culverts, include a kilometre marker, crossing name, or bridge/culvert reference if visible safely.',
    );
  }

  if (missingFields.length === 0 && !isVagueLandmark) {
    return {
      status: LOCATION_COMPLETENESS.COMPLETE_COARSE,
      label: 'Ready (coarse public location)',
      readyForOfficialDispatch: true,
      canSaveAsDraft: true,
      missingFields: [],
      warnings,
      hasCoords,
      guidance:
        'Public landmark and ward context are sufficient to prepare a complaint without exposing your home address.',
    };
  }

  if (cleanDistrict && (cleanWard || cleanLandmark || hasCoords)) {
    return {
      status: LOCATION_COMPLETENESS.PARTIAL_DRAFT,
      label: 'Partial location (save as draft; add details before filing)',
      readyForOfficialDispatch: false,
      canSaveAsDraft: true,
      missingFields,
      warnings,
      hasCoords,
      guidance:
        'You can save this as a local incomplete draft now. Add the missing public landmark or ward details before contacting the official authority so your ticket is not bounced or closed as untraceable.',
    };
  }

  return {
    status: LOCATION_COMPLETENESS.INCOMPLETE_NEEDS_LOCATION,
    label: 'Incomplete location (missing city/district and landmark)',
    readyForOfficialDispatch: false,
    canSaveAsDraft: true,
    missingFields,
    warnings,
    hasCoords,
    guidance:
      'If there is immediate danger, call 112 and describe what you can see right now. Otherwise, add at least the city/district and a public landmark before sending to a municipal portal.',
  };
}

/**
 * Resolves full cross-agency routing plan with primary, parallel, and escalation authorities,
 * urgency classification, location readiness, and verified official URLs.
 */
export function resolveRoutingPlan({
  categoryId = 'sewage_overflow',
  hazardFlags = [],
  weatherContext = 'dry',
  stateCode = 'OTHER',
  serviceAreaId = 'municipal_corporation',
  district = '',
  wardOrZone = '',
  landmark = '',
  approxCoords = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const category = getCategoryById(categoryId);
  const urgency = evaluateUrgency({ categoryId, hazardFlags, weatherContext });
  const stateProfile = getStateProfile(stateCode);
  const locationAssessment = evaluateLocationCompleteness({
    district,
    wardOrZone,
    landmark,
    approxCoords,
    serviceAreaId,
  });

  let primaryId = category.primaryAuthority;
  const parallelSet = new Set(category.parallelAuthorities);
  const handoffNotes = [];

  if (serviceAreaId === 'highway_or_rail_corridor') {
    parallelSet.add(primaryId);
    primaryId = 'corridor_nhai_railways';
    handoffNotes.push(
      'Highway/railway culvert selected: route the culvert structure to NHAI/Railways and keep the municipal wing copied for connecting street drains.',
    );
  } else if (serviceAreaId === 'private_campus_or_estate') {
    parallelSet.add(primaryId);
    primaryId = 'private_or_campus_operator';
    handoffNotes.push(
      'Private/campus/estate boundary: ask the site operator to arrange safe mechanical remediation, and notify ULB/SPCB if discharge spills into public drains or roads.',
    );
  } else if (serviceAreaId === 'peri_urban_gram_panchayat') {
    parallelSet.add('municipal_swd_works');
    handoffNotes.push(
      'Peri-urban boundary: file with both the Block/Gram Panchayat (or District Collector) and the adjoining urban body to avoid cross-boundary handoff delays.',
    );
  } else if (serviceAreaId === 'cantonment_or_special_authority') {
    handoffNotes.push(
      'Cantonment or special authority area: confirm road/drain ownership before submitting on a city-corporation portal.',
    );
  }

  if (hazardFlags.includes('drinking_water_or_sensitive_site')) {
    parallelSet.add('drinking_water_quality');
    handoffNotes.push(
      'Sensitive site or drinking-water proximity flagged: notify the drinking-water/public-health wing in parallel and avoid using potentially contaminated tap water until advised.',
    );
  }

  if (
    weatherContext === 'heavy_rain_active' ||
    weatherContext === 'flood_emergency' ||
    categoryId === 'sewage_overflow' && weatherContext === 'post_rain_surge'
  ) {
    parallelSet.add(category.rainEscalatesTo);
    handoffNotes.push(
      'Rain/emergency surge condition active: include disaster-management or emergency control-room escalation if road access or public safety deteriorates.',
    );
  }

  if (urgency.isEmergency) {
    handoffNotes.unshift(
      'IMMEDIATE DANGER: Contact 112 (ERSS) first from a safe distance. Do not rely on web portals or app tickets while life-safety hazards remain active.',
    );
  }

  handoffNotes.push(stateProfile.agencyOverlapNote);
  if (!locationAssessment.readyForOfficialDispatch) {
    handoffNotes.push(
      'Location is currently incomplete — cross-agency routing is provisional until the city/district, ward, and nearest public landmark are confirmed.',
    );
  }

  parallelSet.delete(primaryId);
  const emergencyFirst = urgency.isEmergency ? AUTHORITIES.emergency_services_112 : null;
  const primaryAuthority = AUTHORITIES[primaryId];
  const parallelAuthorities = [...parallelSet]
    .map((id) => AUTHORITIES[id])
    .filter(Boolean);

  // Collect referenced sources with safe URLs and freshness metadata.
  const sourceIds = new Set([
    primaryAuthority.sourceId,
    ...parallelAuthorities.map((a) => a.sourceId),
    'src-manual-scavenging-act',
    'src-cdc-floodwater',
  ]);
  if (emergencyFirst) sourceIds.add(emergencyFirst.sourceId);
  if (weatherContext === 'heavy_rain_active' || weatherContext === 'flood_emergency') {
    sourceIds.add('src-imd-live-nowcast');
  }
  if (stateCode === 'DL') sourceIds.add('src-djb-delhi');
  if (stateCode === 'MH') sourceIds.add('src-bmc-mumbai');
  if (stateCode === 'KA') sourceIds.add('src-bwssb-bengaluru');
  if (stateCode === 'TN') sourceIds.add('src-cmwssb-chennai');
  if (stateCode === 'TG') sourceIds.add('src-hmwssb-hyderabad');
  if (stateCode === 'KL') sourceIds.add('src-kwa-kerala');

  const sourcesUsed = [...sourceIds]
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const safeStateLinks = {
    waterBoardUrl: safeOfficialHttpsUrl(stateProfile.waterBoardUrl),
    grievancePortalUrl: safeOfficialHttpsUrl(stateProfile.grievancePortalUrl),
    pollutionBoardUrl: safeOfficialHttpsUrl(stateProfile.pollutionBoardUrl),
  };

  return {
    category,
    urgency,
    stateProfile,
    safeStateLinks,
    emergencyFirst,
    primaryAuthority,
    parallelAuthorities,
    locationAssessment,
    handoffNotes,
    sourcesUsed,
    uncertaintyNote:
      'Routing guidance is informational based on published mandates. Actual ownership can vary by ward/road category; Civic Help Setu never guarantees response times, fees, or agency transfer.',
  };
}

function tokenizeLocationText(value) {
  return sanitizePlainLine(value, 200)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function tokenJaccard(tokensA, tokensB) {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : overlap / union;
}

export function haversineMeters(coordsA, coordsB) {
  if (!coordsA || !coordsB) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(coordsB.lat - coordsA.lat);
  const dLng = toRad(coordsB.lng - coordsA.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coordsA.lat)) *
      Math.cos(toRad(coordsB.lat)) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

function areRelatedCategories(a, b) {
  if (a === b) return 'exact';
  const drainageCluster = new Set([
    'sewage_overflow',
    'damaged_drain_or_cover',
    'storm_drain_blockage',
  ]);
  const sanitationCluster = new Set([
    'public_toilet_sanitation_hazard',
    'stagnant_wastewater_dumping',
    'sewage_overflow',
  ]);
  if (drainageCluster.has(a) && drainageCluster.has(b)) return 'related';
  if (sanitationCluster.has(a) && sanitationCluster.has(b)) return 'related';
  return 'none';
}

/**
 * Detects probable duplicate or recurring complaints among local saved reports
 * without merging automatically — always keeps human control explicit.
 */
export function detectDuplicateReports(candidate, existingReports = [], { windowDays = 14 } = {}) {
  if (!candidate || !Array.isArray(existingReports) || existingReports.length === 0) {
    return [];
  }

  const candDistrict = sanitizePlainLine(candidate.district, 80).toLowerCase();
  const candWard = sanitizePlainLine(candidate.wardOrZone, 80).toLowerCase();
  const candTokens = tokenizeLocationText(`${candidate.landmark || ''} ${candidate.title || ''}`);
  const candDateMs = parseUtcDayMs(candidate.observedDate);

  const matches = [];

  for (const existing of existingReports) {
    if (!existing || existing.id === candidate.id) continue;

    let score = 0;
    const reasons = [];

    const catMatch = areRelatedCategories(candidate.categoryId, existing.categoryId);
    if (catMatch === 'exact') {
      score += 30;
      reasons.push('Same hazard category');
    } else if (catMatch === 'related') {
      score += 15;
      reasons.push('Closely related drainage/sanitation category');
    } else {
      continue;
    }

    const existState = existing.stateCode || 'OTHER';
    const candState = candidate.stateCode || 'OTHER';
    if (candState && existState && candState === existState) {
      score += 10;
    } else {
      continue;
    }

    const existDistrict = sanitizePlainLine(existing.district, 80).toLowerCase();
    if (candDistrict && existDistrict && candDistrict === existDistrict) {
      score += 15;
      reasons.push('Same city / district');
    }

    const existWard = sanitizePlainLine(existing.wardOrZone, 80).toLowerCase();
    if (candWard && existWard && candWard === existWard) {
      score += 20;
      reasons.push('Same ward / zone label');
    }

    const existTokens = tokenizeLocationText(`${existing.landmark || ''} ${existing.title || ''}`);
    const overlap = tokenJaccard(candTokens, existTokens);
    if (overlap >= 0.5) {
      score += 25;
      reasons.push(`High landmark similarity (${Math.round(overlap * 100)}%)`);
    } else if (overlap >= 0.25) {
      score += 12;
      reasons.push(`Partial landmark overlap (${Math.round(overlap * 100)}%)`);
    }

    if (candidate.approxCoords && existing.approxCoords) {
      const dist = haversineMeters(candidate.approxCoords, existing.approxCoords);
      const maxDist =
        candidate.approxCoords.precision === 'approx_3dp' &&
        existing.approxCoords.precision === 'approx_3dp'
          ? 300
          : 1500;
      if (dist !== null && dist <= maxDist) {
        score += 20;
        reasons.push(`Same coarse area (~${dist} m between rounded points)`);
      }
    }

    const existDateMs = parseUtcDayMs(existing.observedDate);
    if (candDateMs !== null && existDateMs !== null) {
      const diffDays = Math.abs(Math.round((candDateMs - existDateMs) / MS_PER_DAY));
      if (diffDays <= windowDays) {
        score += 10;
        reasons.push(`Observed within ${diffDays} day(s)`);
      } else {
        reasons.push(`Earlier report is ${diffDays} day(s) apart (possible recurrence)`);
      }
    }

    // Require meaningful location evidence beyond category+state to avoid false positives.
    const hasLocationMatch =
      overlap >= 0.25 ||
      (candWard && existWard && candWard === existWard && candDistrict === existDistrict) ||
      (candidate.approxCoords &&
        existing.approxCoords &&
        (haversineMeters(candidate.approxCoords, existing.approxCoords) ?? Infinity) <= 1500);

    if (hasLocationMatch && score >= 55) {
      matches.push({
        report: existing,
        score: Math.min(100, score),
        confidence: score >= 75 ? 'high' : 'possible',
        reasons,
        recommendedAction: score >= 75 ? 'link_followup' : 'review_before_saving',
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * Appends a redacted, timestamped status history event without mutating the input report.
 */
export function appendStatusEvent(
  report,
  { status, note = '', timestamp = new Date().toISOString(), source = 'user_note' },
) {
  const safeStatus = REPORT_STATUS_IDS.includes(status) ? status : report.status;
  const { text: redactedNote } = redactSensitiveText(sanitizePlainLine(note, 320));
  const event = {
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    status: safeStatus,
    timestamp,
    note: redactedNote || `Status updated to "${getStatusLabel(safeStatus)}" (local user note).`,
    source: source === 'system_check' ? 'system_check' : 'user_note',
  };
  const prior = Array.isArray(report.statusHistory) ? report.statusHistory : [];
  return {
    ...report,
    officiallySubmitted: false,
    officiallyVerified: false,
    status: safeStatus,
    statusHistory: [event, ...prior].slice(0, MAX_TIMELINE_EVENTS),
    updatedAt: timestamp,
  };
}

/**
 * Creates a sanitized local report draft ready for localStorage persistence.
 */
export function createLocalReportRecord({
  title,
  categoryId,
  hazardFlags = [],
  weatherContext = 'dry',
  stateCode = 'OTHER',
  serviceAreaId = 'municipal_corporation',
  district = '',
  wardOrZone = '',
  landmark = '',
  approxCoords = null,
  includeCoordsInExport = false,
  observedDate = DEFAULT_REFERENCE_DATE,
  summary = '',
  maskedRef = '',
  evidenceCheckSummary = '',
  linkedParentId = null,
  forcedStatus = null,
  nowIso = new Date().toISOString(),
}) {
  const cleanTitle = redactSensitiveText(sanitizePlainLine(title, 120)).text;
  const cleanDistrict = redactSensitiveText(sanitizePlainLine(district, 80)).text;
  const cleanWard = redactSensitiveText(sanitizePlainLine(wardOrZone, 80)).text;
  const cleanLandmark = redactSensitiveText(sanitizePlainLine(landmark, 160)).text;
  const cleanSummary = redactSensitiveText(sanitizePlainLine(summary, 500)).text;
  const cleanEvidence = redactSensitiveText(sanitizePlainLine(evidenceCheckSummary, 240)).text;

  const locationAssessment = evaluateLocationCompleteness({
    district: cleanDistrict,
    wardOrZone: cleanWard,
    landmark: cleanLandmark,
    approxCoords,
    serviceAreaId,
  });
  const urgency = evaluateUrgency({ categoryId, hazardFlags, weatherContext });

  const defaultStatus = linkedParentId
    ? 'duplicate_linked_note'
    : locationAssessment.readyForOfficialDispatch
      ? 'ready_to_file'
      : 'incomplete_draft';
  const status =
    forcedStatus && REPORT_STATUS_IDS.includes(forcedStatus) ? forcedStatus : defaultStatus;

  const category = getCategoryById(categoryId);
  const recordTitle = cleanTitle || `${category.label}${cleanLandmark ? ` — ${cleanLandmark}` : ''}`;

  const hadRedactions =
    cleanTitle !== sanitizePlainLine(title, 120) ||
    cleanSummary !== sanitizePlainLine(summary, 500) ||
    cleanLandmark !== sanitizePlainLine(landmark, 160);

  return {
    schemaVersion: SCHEMA_VERSION,
    id: `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    dataLayer: DATA_LAYERS.LOCAL_REPORT,
    isSynthetic: false,
    officiallySubmitted: false,
    officiallyVerified: false,
    title: recordTitle,
    categoryId: category.id,
    urgencyId: urgency.level,
    hazardFlags: [...new Set(hazardFlags)],
    weatherContext,
    stateCode,
    serviceAreaId,
    district: cleanDistrict,
    wardOrZone: cleanWard,
    landmark: cleanLandmark,
    approxCoords,
    includeCoordsInExport: Boolean(includeCoordsInExport && approxCoords),
    observedDate: isValidIsoDate(observedDate) ? observedDate : DEFAULT_REFERENCE_DATE,
    summary: cleanSummary,
    maskedRef,
    locationCompleteness: locationAssessment.status,
    linkedParentId,
    status,
    statusHistory: [
      {
        id: `evt-${Date.now().toString(36)}-init`,
        status,
        timestamp: nowIso,
        note: linkedParentId
          ? `Saved locally and linked to earlier report (${linkedParentId}). Not submitted to any government authority.`
          : locationAssessment.readyForOfficialDispatch
            ? 'Saved locally as a prepared draft (not submitted to any government authority).'
            : 'Saved locally as an incomplete draft — add missing public location details before filing externally.',
        source: 'user_note',
      },
      ...(hadRedactions
        ? [
            {
              id: `evt-${Date.now().toString(36)}-redact`,
              status,
              timestamp: nowIso,
              note: 'Automatic privacy filter redacted personal/contact/precise-GPS text before saving locally.',
              source: 'system_check',
            },
          ]
        : []),
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
    evidenceCheckSummary: cleanEvidence,
  };
}

/**
 * Generates a plain-text, non-submitted dispatch draft for copying or .txt download.
 */
export function buildSafeDispatchDraft(report, routingPlan) {
  const plan =
    routingPlan ||
    resolveRoutingPlan({
      categoryId: report.categoryId,
      hazardFlags: report.hazardFlags,
      weatherContext: report.weatherContext,
      stateCode: report.stateCode,
      serviceAreaId: report.serviceAreaId,
      district: report.district,
      wardOrZone: report.wardOrZone,
      landmark: report.landmark,
      approxCoords: report.approxCoords,
    });

  const redactedSummary = redactSensitiveText(report.summary || '').text;
  const redactedLandmark = redactSensitiveText(report.landmark || '').text;
  const lines = [
    '=== CIVIC HELP SETU — LOCAL DRAFT ONLY ===',
    'NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY. NO OFFICIAL STATUS VERIFIED.',
    `Ruleset: ${CATALOG_METADATA.ruleVersion} | Schema: ${SCHEMA_VERSION}`,
    '',
    `Report title: ${redactSensitiveText(report.title || '').text}`,
    `Category: ${plan.category.label}`,
    `Urgency tier: ${plan.urgency.meta.label}`,
    `Weather / emergency context: ${report.weatherContext}`,
    `Observed date: ${report.observedDate}`,
    `Current local status: ${getStatusLabel(report.status)}`,
    `Masked reference (optional): ${report.maskedRef || 'None recorded'}`,
    '',
    '--- Location (Privacy-Minimized Public Area) ---',
    `State / UT: ${plan.stateProfile.name}`,
    `City / District: ${report.district || '[ADD BEFORE FILING]'}`,
    `Ward / Zone: ${report.wardOrZone || '[ADD BEFORE FILING]'}`,
    `Nearest public landmark: ${redactedLandmark || '[ADD BEFORE FILING]'}`,
    `Location readiness: ${plan.locationAssessment.label}`,
    report.includeCoordsInExport && report.approxCoords
      ? `Rounded public area coords (${report.approxCoords.precision}): ${report.approxCoords.lat}, ${report.approxCoords.lng}`
      : 'Coordinates: Omitted (privacy default)',
    '',
    '--- Safe Observation Summary ---',
    redactedSummary || 'No additional observation text added.',
    report.evidenceCheckSummary ? `Evidence note: ${report.evidenceCheckSummary}` : null,
    '',
    '--- Suggested Authorities (Confirm Locally) ---',
    plan.emergencyFirst ? `EMERGENCY FIRST: ${plan.emergencyFirst.name} (${plan.emergencyFirst.channelLabel})` : null,
    `Primary: ${plan.primaryAuthority.name} — ${plan.primaryAuthority.channelLabel}`,
    plan.parallelAuthorities.length > 0
      ? `Parallel / Escalation: ${plan.parallelAuthorities.map((a) => a.name).join('; ')}`
      : null,
    '',
    '--- Safety Reminder ---',
    'Do not enter drains/sewers, lift covers, wade in sewage/floodwater, or attempt chemical cleanup.',
    'Report hazards from a safe distance and wait for trained municipal/emergency personnel.',
  ];

  return lines.filter((line) => line !== null).join('\n');
}

/**
 * Formula-safe (CWE-1236) CSV export of local reports without private fields or unconsented coordinates.
 */
export function buildSafeCsvExport(reports = []) {
  const headers = [
    'Local ID',
    'Data Layer',
    'Officially Submitted',
    'Title',
    'Category',
    'Urgency',
    'Status',
    'State',
    'District',
    'Ward / Zone',
    'Public Landmark',
    'Location Readiness',
    'Observed Date',
    'Masked Ref',
    'Linked Parent ID',
    'Approx Coords (if opted in)',
    'Summary (Redacted)',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const report of reports) {
    const safeCoords =
      report.includeCoordsInExport && report.approxCoords
        ? `${report.approxCoords.lat},${report.approxCoords.lng} (${report.approxCoords.precision})`
        : 'omitted';
    rows.push(
      [
        report.id,
        report.isSynthetic ? 'synthetic_sample' : 'local_user_note',
        'false',
        redactSensitiveText(report.title || '').text,
        getCategoryById(report.categoryId).label,
        URGENCY_META[report.urgencyId]?.shortLabel || report.urgencyId,
        getStatusLabel(report.status),
        getStateProfile(report.stateCode).name,
        report.district || '',
        report.wardOrZone || '',
        redactSensitiveText(report.landmark || '').text,
        report.locationCompleteness,
        report.observedDate,
        report.maskedRef || '',
        report.linkedParentId || '',
        safeCoords,
        redactSensitiveText(report.summary || '').text,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

/**
 * Safe JSON export stripping forbidden keys and unconsented coordinates.
 */
export function buildSafeJsonExport(reports = []) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    rulesetVersion: CATALOG_METADATA.ruleVersion,
    exportedAt: new Date().toISOString(),
    disclaimer:
      'LOCAL CIVIC HELP SETU NOTES ONLY. NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY. NO OFFICIAL STATUS VERIFIED.',
    reports: reports.map((report) =>
      stripForbiddenKeys({
        ...report,
        officiallySubmitted: false,
        officiallyVerified: false,
        approxCoords: report.includeCoordsInExport ? report.approxCoords : null,
      }),
    ),
  };
  return JSON.stringify(payload, null, 2);
}

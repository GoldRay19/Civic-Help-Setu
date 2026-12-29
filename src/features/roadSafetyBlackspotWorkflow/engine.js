/**
 * @file engine.js
 * @description Pure, deterministic domain logic for Road Safety Blackspot
 * Reporting and Engineering Review Workflow (#7289):
 * - Source freshness evaluation (verified / stale / missing / conflicting / expired / unavailable)
 * - Geodesic distance calculation (Haversine)
 * - Transparent duplicate clustering (never silently deletes or merges distinct issues)
 * - Issue classification & citizen-vs-official blackspot separation
 * - Jurisdiction-aware competent authority routing (NH / SH / ULB / Rural / Disputed)
 * - Engineering review status-history transition validation
 * - Privacy-safe draft builders & formula-injection-safe JSON/CSV exports
 */

import {
  ESCALATION_LADDER,
  ISSUE_TYPE_META,
  OBSERVATION_TIME_LABELS,
  OFFICIAL_SOURCES,
  REVIEW_STATUS_META,
  ROAD_CLASS_META,
  STATE_PROFILES,
  WORKFLOW_META,
} from './catalog.js';
import { cleanDisplayUrl, csvEscapeCell, redactSafetyNote } from './privacy.js';
import {
  DEFAULT_CLUSTER_RADIUS_METERS,
  DEFAULT_REFERENCE_DATE,
  REVIEW_STATUS_KEYS,
  STALE_THRESHOLD_DAYS,
  daysBetweenIso,
  isValidIsoDate,
  validateStatusEventInput,
} from './schema.js';

const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Evaluates freshness and transparency flags for an official source record.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      warning: 'Source record is missing.',
      isReliable: false,
      safeUrl: '',
    };
  }

  const ref = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const safeUrl = cleanDisplayUrl(source.url);

  if (source.dataStatus === 'unavailable' || (!safeUrl && source.dataStatus !== 'conflicting' && source.dataStatus !== 'expired')) {
    return {
      status: 'unavailable',
      label: 'Link unavailable',
      ageDays: null,
      warning: 'No verified HTTPS link is recorded. Do not guess URLs — confirm with the District Collectorate or state directory.',
      isReliable: false,
      safeUrl: '',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting guidance',
      ageDays: source.lastVerifiedDate ? daysBetweenIso(source.lastVerifiedDate, ref) : null,
      warning: source.conflictNote || 'Sources disagree on jurisdiction or procedure. Verify directly before filing.',
      isReliable: false,
      safeUrl,
    };
  }

  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      label: 'Expired notice',
      ageDays: source.expiresOn ? daysBetweenIso(source.expiresOn, ref) : null,
      warning: source.expiresOn
        ? `Expired on ${source.expiresOn}. Do not rely on this notice as current policy.`
        : 'Marked expired. Confirm whether a replacement circular exists.',
      isReliable: false,
      safeUrl,
    };
  }

  if (source.expiresOn && isValidIsoDate(source.expiresOn)) {
    const pastExpiry = daysBetweenIso(source.expiresOn, ref);
    if (pastExpiry !== null && pastExpiry > 0) {
      return {
        status: 'expired',
        label: 'Expired notice',
        ageDays: pastExpiry,
        warning: `Expired ${pastExpiry} day(s) ago (on ${source.expiresOn}). Confirm active replacement.`,
        isReliable: false,
        safeUrl,
      };
    }
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing',
      label: 'Verification date missing',
      ageDays: null,
      warning: 'Last-verified date is missing or invalid. Treat as unverified until checked.',
      isReliable: false,
      safeUrl,
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedDate, ref);
  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'missing',
      label: 'Date check needed',
      ageDays,
      warning: `Last-verified date (${source.lastVerifiedDate}) is after the selected reference date (${ref}).`,
      isReliable: false,
      safeUrl,
    };
  }

  if (source.dataStatus === 'stale' || (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS)) {
    return {
      status: 'stale',
      label: 'Stale — re-verify',
      ageDays,
      warning: `Last verified ${ageDays ?? 'over 180'} day(s) ago (exceeds ${STALE_THRESHOLD_DAYS}-day review window). Confirm portal details directly.`,
      isReliable: false,
      safeUrl,
    };
  }

  return {
    status: 'verified',
    label: 'Verified snapshot',
    ageDays,
    warning: '',
    isReliable: true,
    safeUrl,
  };
}

/**
 * Returns a source enriched with freshness evaluation.
 */
export function getEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));
}

function parseOptionalCoord(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * Computes Haversine geodesic distance in meters between two WGS-84 points.
 * Returns null if either point lacks finite lat/lng.
 */
export function haversineDistanceMeters(a, b) {
  if (!a || !b) return null;
  const lat1 = parseOptionalCoord(a.lat);
  const lng1 = parseOptionalCoord(a.lng);
  const lat2 = parseOptionalCoord(b.lat);
  const lng2 = parseOptionalCoord(b.lng);
  if (lat1 === null || lng1 === null || lat2 === null || lng2 === null) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Transparent spatial duplicate clustering.
 * - Uses connected-component grouping within `radiusMeters` (default 150m).
 * - Reports lacking valid coordinates are placed into `unmapped` for manual review
 *   rather than silently dropped or falsely matched.
 * - Clusters with different road classifications or different issue types are
 *   flagged `needsManualReview: true` so distinct defects are never erased.
 */
export function clusterDuplicateReports(reports = [], { radiusMeters = DEFAULT_CLUSTER_RADIUS_METERS } = {}) {
  const safeRadius = Number.isFinite(Number(radiusMeters))
    ? Math.min(Math.max(Number(radiusMeters), 25), 2000)
    : DEFAULT_CLUSTER_RADIUS_METERS;

  const list = Array.isArray(reports) ? reports : [];
  const mapped = [];
  const unmapped = [];

  for (const r of list) {
    const hasCoords =
      r &&
      r.lat !== null &&
      r.lat !== undefined &&
      r.lng !== null &&
      r.lng !== undefined &&
      Number.isFinite(Number(r.lat)) &&
      Number.isFinite(Number(r.lng));
    if (hasCoords) {
      mapped.push({ ...r, lat: Number(r.lat), lng: Number(r.lng) });
    } else if (r) {
      unmapped.push(r);
    }
  }

  const visited = new Set();
  const clusters = [];

  for (let i = 0; i < mapped.length; i += 1) {
    if (visited.has(i)) continue;
    const queue = [i];
    visited.add(i);
    const members = [];
    let maxPairDistance = 0;

    while (queue.length > 0) {
      const currIdx = queue.shift();
      const curr = mapped[currIdx];
      members.push(curr);

      for (let j = 0; j < mapped.length; j += 1) {
        if (visited.has(j)) continue;
        const dist = haversineDistanceMeters(curr, mapped[j]);
        if (dist !== null && dist <= safeRadius) {
          visited.add(j);
          queue.push(j);
          if (dist > maxPairDistance) maxPairDistance = dist;
        }
      }
    }

    const issueTypes = Array.from(new Set(members.map((m) => m.issueType).filter(Boolean)));
    const roadClasses = Array.from(new Set(members.map((m) => m.roadClass).filter(Boolean)));
    const avgLat = members.reduce((s, m) => s + m.lat, 0) / members.length;
    const avgLng = members.reduce((s, m) => s + m.lng, 0) / members.length;
    const isDuplicateCandidate = members.length > 1;
    const hasRoadClassConflict = roadClasses.length > 1;
    const hasMultipleIssues = issueTypes.length > 1;
    const needsManualReview = isDuplicateCandidate && (hasRoadClassConflict || hasMultipleIssues);

    let confidence = 'single_report';
    if (isDuplicateCandidate) {
      if (hasRoadClassConflict) confidence = 'low_conflict_check_ownership';
      else if (hasMultipleIssues) confidence = 'medium_same_spot_mixed_defects';
      else confidence = 'high_same_defect_zone';
    }

    clusters.push({
      clusterId: `CL-${String(clusters.length + 1).padStart(3, '0')}`,
      memberIds: members.map((m) => m.id),
      members,
      count: members.length,
      center: {
        lat: Math.round(avgLat * 10000) / 10000,
        lng: Math.round(avgLng * 10000) / 10000,
      },
      radiusMeters: safeRadius,
      maxDistanceMeters: maxPairDistance,
      issueTypes,
      roadClasses,
      isDuplicateCandidate,
      hasRoadClassConflict,
      hasMultipleIssues,
      needsManualReview,
      confidence,
      guidance: !isDuplicateCandidate
        ? 'No nearby logged reports within radius.'
        : hasRoadClassConflict
          ? 'Reports sit close together but cite conflicting road owners. Escalate to DRSC or verify milestone ownership — do not silently merge.'
          : hasMultipleIssues
            ? 'Same corridor has multiple distinct hazards (e.g. lighting + sightline). Link them under one engineering review package while keeping each defect visible.'
            : 'Likely duplicate reports of the same defect within the cluster radius. Consolidate references transparently when filing.',
    });
  }

  return {
    radiusMeters: safeRadius,
    clusters,
    duplicateClusterCount: clusters.filter((c) => c.isDuplicateCandidate).length,
    unmapped,
    totalReports: list.length,
  };
}

/**
 * Classifies a citizen's road-safety report in plain language and explicitly
 * separates citizen observations from officially declared blackspots.
 */
export function classifyRoadSafetyIssue({
  issueType = 'unknown_multifactor',
  observationTime = 'recurring_all_day',
  recurringCount = null,
  immediateHazard = false,
} = {}) {
  const issue = ISSUE_TYPE_META[issueType] || ISSUE_TYPE_META.unknown_multifactor;
  const count = recurringCount === '' || recurringCount === null || recurringCount === undefined
    ? null
    : Number(recurringCount);

  let priorityTier = 'standard_engineering_review';
  let priorityLabel = 'Standard Engineering Review Queue';
  let emergencyNotice = null;

  if (immediateHazard) {
    priorityTier = 'immediate_life_safety';
    priorityLabel = 'Immediate Hazard — Emergency Response First';
    emergencyNotice =
      'If a crash just occurred, someone is injured, or a live wire/major collapse blocks traffic right now, call national emergency helpline 112 (or NHAI highway helpline 1033 on National Highways — verify availability locally) before logging a civic engineering review.';
  } else if (Number.isFinite(count) && count >= 3) {
    priorityTier = 'elevated_recurring_pattern';
    priorityLabel = 'Elevated Priority — Recurring Pattern Observed';
  }

  const timeLabel = OBSERVATION_TIME_LABELS[observationTime] || 'Not specified';

  return {
    issueType: ISSUE_TYPE_META[issueType] ? issueType : 'unknown_multifactor',
    issueLabel: issue.label,
    code: issue.code,
    engineeringDomain: issue.engineeringDomain,
    recommendedEvidence: issue.recommendedEvidence,
    typicalInterventions: issue.typicalInterventions,
    observationTimeLabel: timeLabel,
    priorityTier,
    priorityLabel,
    emergencyNotice,
    verificationStatus: 'citizen_observation_only',
    blackspotDisclaimer:
      'A citizen report or cluster here is NOT an official government blackspot declaration. Official blackspot identification uses verified police/iRAD crash data over a statutory multi-year window published by MoRTH or the State government. Check morth.nic.in for active criteria.',
  };
}

/**
 * Resolves the competent road authority transparently using state, road class,
 * issue type, and overlap flags. Never invents state URLs, fees, or SLAs.
 */
export function resolveCompetentAuthority({
  stateId = 'OTHER',
  roadClass = 'unclear_disputed',
  issueType = 'unknown_multifactor',
  immediateHazard = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const roadMeta = ROAD_CLASS_META[roadClass] || ROAD_CLASS_META.unclear_disputed;
  const issueMeta = ISSUE_TYPE_META[issueType] || ISSUE_TYPE_META.unknown_multifactor;

  const enrichedMap = new Map(
    getEnrichedSources(referenceDate).map((s) => [s.id, s])
  );

  let primaryAuthority = state.stateAgency;
  const secondaryAuthorities = [];
  const sourceIds = ['src-morth', 'src-indiacode'];
  let jurisdictionWarning = '';

  if (roadClass === 'national_highway') {
    primaryAuthority = 'NHAI Project Implementation Unit (PIU) / MoRTH Regional Office';
    secondaryAuthorities.push('State PWD NH Wing (if stretch is entrusted to state)');
    sourceIds.push('src-nhai', 'src-morth-accidents', 'src-cpgrams', 'src-rtionline');
    jurisdictionWarning =
      'Confirm whether the stretch is under NHAI, MoRTH/State NH Wing, a toll concessionaire, or BRO before filing.';
  } else if (roadClass === 'state_highway_mdr') {
    primaryAuthority = state.stateAgency;
    secondaryAuthorities.push(state.transportAgency);
    sourceIds.push(...state.sourceIds);
    if (state.hasUnverifiedGap) {
      jurisdictionWarning = state.gapNote || 'Verify the active state PWD portal directly.';
    }
  } else if (roadClass === 'municipal_urban') {
    primaryAuthority = 'Local Urban Body (Municipal Corporation / Municipality / Smart City SPV)';
    secondaryAuthorities.push(state.transportAgency);
    sourceIds.push(...state.sourceIds, 'src-edge-unavailable-ulb');
    jurisdictionWarning =
      'Municipal portal URLs vary by city and are not verified individually in this snapshot. Some urban arterial roads still belong to State PWD or Development Authorities.';
  } else if (roadClass === 'rural_pmgsy') {
    primaryAuthority = 'District PMGSY PIU / Rural Engineering Department / Zilla Parishad';
    secondaryAuthorities.push('Gram Panchayat (for approach/drain clearance)');
    sourceIds.push('src-pmgsy-ommas');
    jurisdictionWarning =
      'Check the roadside PMGSY package board or OMMAS portal to confirm whether the contractor maintenance window is active.';
  } else {
    primaryAuthority = 'District Road Safety Committee (DRSC) / District Collectorate (for ownership confirmation)';
    secondaryAuthorities.push('NHAI Regional Office', state.stateAgency, 'Local Urban Body / Traffic Police');
    sourceIds.push(...state.sourceIds, 'src-edge-conflicting-junction', 'src-cpgrams');
    jurisdictionWarning =
      'Road ownership is unclear or overlapping (common at bypasses, flyovers, and rail/bridge approaches). Request written agency confirmation via DRSC so complaints are not bounced indefinitely.';
  }

  if (issueType === 'junction_signal' || issueType === 'speeding_calming' || issueType === 'pedestrian_crossing') {
    secondaryAuthorities.push('City/District Traffic Police (signal timing, markings, enforcement coordination)');
  }
  if (issueType === 'lighting_visibility') {
    secondaryAuthorities.push('Municipal / Highway Electrical Maintenance Wing or DISCOM (if power feed fault)');
  }

  const uniqueSourceIds = Array.from(new Set(sourceIds));
  const sources = uniqueSourceIds.map((id) => enrichedMap.get(id)).filter(Boolean);
  const staleOrGapSources = sources.filter((s) => !s.freshness.isReliable);

  const uniqueSecondary = Array.from(new Set(secondaryAuthorities)).filter(
    (name) => name && name !== primaryAuthority
  );

  return {
    stateId: state.id,
    stateName: state.name,
    roadClass,
    roadClassLabel: roadMeta.label,
    roadShortCode: roadMeta.shortCode,
    ownershipMarkers: roadMeta.markers,
    ownershipCaveat: roadMeta.caveat,
    issueDomain: issueMeta.engineeringDomain,
    primaryAuthority,
    secondaryAuthorities: uniqueSecondary,
    jurisdictionWarning,
    stateGrievanceNote: state.stateGrievanceNote,
    feeNote: 'Not verified — confirm applicable filing or RTI fees directly on the official authority portal.',
    deadlineNote: 'Not verified — citizen-charter response and engineering rectification timelines vary by authority.',
    immediateEmergencyBanner: immediateHazard
      ? 'Immediate safety hazard selected: contact emergency services (112) or highway helpline (1033 for NHs, verify availability locally) first.'
      : null,
    sources,
    hasDataCaveats: staleOrGapSources.length > 0,
    staleOrGapCount: staleOrGapSources.length,
    escalationLadder: ESCALATION_LADDER,
    ruleVersion: WORKFLOW_META.ruleVersion,
  };
}

/**
 * Defines allowed forward/review status transitions so status history remains
 * transparent and auditable.
 */
export function getAllowedStatusTransitions(currentStatus) {
  const idx = REVIEW_STATUS_KEYS.indexOf(currentStatus);
  if (idx === -1) return ['observation_logged'];
  if (currentStatus === 'closed_resolved') {
    return ['reopened_recurring'];
  }
  if (currentStatus === 'reopened_recurring') {
    return ['agency_identified', 'engineering_inspection_logged', 'countermeasure_planned', 'closed_resolved'];
  }
  const allowed = [];
  // Allow moving forward to any subsequent stage up to closed_resolved (except reopened)
  for (let i = idx + 1; i < REVIEW_STATUS_KEYS.length; i += 1) {
    const candidate = REVIEW_STATUS_KEYS[i];
    if (candidate !== 'reopened_recurring') allowed.push(candidate);
  }
  return allowed;
}

/**
 * Appends a validated, redacted status-history event without mutating the
 * existing report object. Enforces allowed transitions unless an explicit
 * override reason is given.
 */
export function appendStatusEvent(report, eventInput, { allowOverride = false } = {}) {
  if (!report || typeof report !== 'object') {
    return { ok: false, error: 'Report not found.' };
  }
  const validation = validateStatusEventInput(eventInput);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    return { ok: false, error: firstMsg, fieldErrors: validation.errors };
  }

  const allowed = getAllowedStatusTransitions(report.status);
  if (!allowed.includes(eventInput.status) && !allowOverride) {
    const fromLabel = REVIEW_STATUS_META[report.status]?.label || report.status;
    const toLabel = REVIEW_STATUS_META[eventInput.status]?.label || eventInput.status;
    return {
      ok: false,
      error: `Cannot transition directly from "${fromLabel}" to "${toLabel}". Choose a valid next stage (${allowed.map((k) => REVIEW_STATUS_META[k]?.label || k).join(', ')}).`,
    };
  }

  const safeNote = redactSafetyNote(eventInput.note, { max: 500, multiline: true });
  const safeUrl = eventInput.evidenceUrl ? cleanDisplayUrl(eventInput.evidenceUrl) : '';
  if (eventInput.evidenceUrl && !safeUrl) {
    return { ok: false, error: 'Optional evidence URL must be a valid HTTPS link without embedded credentials.' };
  }

  const newEvent = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    status: eventInput.status,
    entryRole: eventInput.entryRole,
    date: eventInput.date.trim(),
    note: safeNote,
    evidenceUrl: safeUrl,
  };

  return {
    ok: true,
    report: {
      ...report,
      status: newEvent.status,
      history: [...(Array.isArray(report.history) ? report.history : []), newEvent],
    },
    event: newEvent,
  };
}

/**
 * Generates a privacy-safe, plain-language complaint / engineering review draft
 * for the citizen to copy and submit manually on the official portal.
 */
export function buildEvidenceSummaryDraft(report, route, cluster = null) {
  if (!report) return '';
  const safeTitle = redactSafetyNote(report.title || 'Road safety engineering review request', { max: 160, multiline: false });
  const safeLocation = redactSafetyNote(report.locationLabel || 'Location not provided', { max: 240, multiline: false });
  const safeDesc = redactSafetyNote(report.description || '', { max: 1000, multiline: true });
  const classification = classifyRoadSafetyIssue({
    issueType: report.issueType,
    observationTime: report.observationTime,
    recurringCount: report.recurringCount,
    immediateHazard: Boolean(report.immediateHazard),
  });

  const latNum = parseOptionalCoord(report.lat);
  const lngNum = parseOptionalCoord(report.lng);
  const coordLine =
    latNum !== null && lngNum !== null
      ? `${latNum}, ${lngNum}${report.coordinatesGeneralized ? ' (generalized corridor grid)' : ''}`
      : 'Not provided — landmark reference only';

  const lines = [
    'DRAFT FOR MANUAL SUBMISSION (NOT SUBMITTED BY CIVIC HELP SETU)',
    `Rule snapshot: ${WORKFLOW_META.ruleVersion} | Review date: ${WORKFLOW_META.lastReviewedDate}`,
    '',
    `Subject: Engineering safety review request — ${safeTitle}`,
    `To: ${route?.primaryAuthority || 'Competent Road Authority (verify locally)'}`,
    route?.secondaryAuthorities?.length
      ? `Copy / Coordination: ${route.secondaryAuthorities.join('; ')}`
      : null,
    `State / UT: ${route?.stateName || report.stateId || 'Not specified'}`,
    `Road classification: ${route?.roadClassLabel || report.roadClass}`,
    `Issue category: ${classification.issueLabel}`,
    `Location / Chainage: ${safeLocation}`,
    `Approximate coordinates: ${coordLine}`,
    `Observed date: ${report.observedDate || 'Not recorded'}`,
    `Typical condition / time: ${classification.observationTimeLabel}`,
    `Reported recurring observations (citizen count): ${
      report.recurringCount !== null && report.recurringCount !== undefined && report.recurringCount !== ''
        ? report.recurringCount
        : 'Unknown'
    }`,
    cluster && cluster.isDuplicateCandidate
      ? `Cluster note: ${cluster.count} nearby local reports within ${cluster.radiusMeters}m (${cluster.clusterId}; max spread ${cluster.maxDistanceMeters}m).`
      : null,
    '',
    'Factual description (personal identifiers redacted):',
    safeDesc,
    '',
    'Suggested engineering audit scope:',
    `- Domain: ${classification.engineeringDomain}`,
    `- Reference checks: ${classification.typicalInterventions}`,
    '',
    'Important disclaimer:',
    '- This is a citizen engineering observation, NOT an official blackspot declaration.',
    '- No fees, statutory timelines, or outcomes are assumed; please verify on the authority portal.',
    '- Do not attach unredacted victim photos, vehicle plates, FIRs, or ID documents.',
  ].filter((line) => line !== null);

  return lines.join('\n');
}

/**
 * Exports local reports as redacted JSON with explicit provenance metadata.
 */
export function exportReportsJson(reports = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeList = (Array.isArray(reports) ? reports : []).map((r) => ({
    id: r.id,
    dataKind: r.dataKind || 'citizen_observation',
    title: redactSafetyNote(r.title || '', { max: 160, multiline: false }),
    stateId: r.stateId,
    roadClass: r.roadClass,
    issueType: r.issueType,
    locationLabel: redactSafetyNote(r.locationLabel || '', { max: 240, multiline: false }),
    lat: parseOptionalCoord(r.lat),
    lng: parseOptionalCoord(r.lng),
    coordinatesGeneralized: Boolean(r.coordinatesGeneralized),
    observedDate: r.observedDate || '',
    observationTime: r.observationTime || '',
    recurringCount: r.recurringCount ?? null,
    immediateHazard: Boolean(r.immediateHazard),
    description: redactSafetyNote(r.description || '', { max: 1000, multiline: true }),
    status: r.status,
    history: (Array.isArray(r.history) ? r.history : []).map((ev) => ({
      date: ev.date,
      status: ev.status,
      entryRole: ev.entryRole,
      note: redactSafetyNote(ev.note || '', { max: 500, multiline: true }),
      evidenceUrl: ev.evidenceUrl ? cleanDisplayUrl(ev.evidenceUrl) : '',
    })),
  }));

  return JSON.stringify(
    {
      schema: 'civic-help-setu.road-safety-blackspot.v1',
      ruleVersion: WORKFLOW_META.ruleVersion,
      exportedForReferenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      disclaimer: WORKFLOW_META.disclaimer,
      reportCount: safeList.length,
      reports: safeList,
    },
    null,
    2
  );
}

/**
 * Exports local reports as CSV with spreadsheet formula-injection neutralization.
 */
export function exportReportsCsv(reports = []) {
  const headers = [
    'id',
    'dataKind',
    'stateId',
    'roadClass',
    'issueType',
    'status',
    'observedDate',
    'lat',
    'lng',
    'locationLabel',
    'description',
    'historyCount',
  ];
  const rows = [headers.map(csvEscapeCell).join(',')];

  for (const r of Array.isArray(reports) ? reports : []) {
    const row = [
      r.id || '',
      r.dataKind || 'citizen_observation',
      r.stateId || '',
      r.roadClass || '',
      r.issueType || '',
      r.status || '',
      r.observedDate || '',
      parseOptionalCoord(r.lat) ?? '',
      parseOptionalCoord(r.lng) ?? '',
      redactSafetyNote(r.locationLabel || '', { max: 240, multiline: false }),
      redactSafetyNote(r.description || '', { max: 600, multiline: false }),
      Array.isArray(r.history) ? r.history.length : 0,
    ];
    rows.push(row.map(csvEscapeCell).join(','));
  }

  return rows.join('\n');
}

/**
 * Builds a sanitized GitHub-ready data-gap or correction draft (zero PII).
 */
export function buildCorrectionIssueDraft({ issueKind, stateId, sourceId, summary, suggestedUrl }) {
  const safeSummary = redactSafetyNote(summary || '', { max: 800, multiline: true });
  const safeUrl = suggestedUrl ? cleanDisplayUrl(suggestedUrl) : '';
  return [
    `Title: [Data Check] Road safety blackspot workflow — ${issueKind || 'gap'} (${stateId || 'General'})`,
    '',
    `- Workflow rule version: ${WORKFLOW_META.ruleVersion}`,
    `- Issue type: ${issueKind || 'Not specified'}`,
    `- State / Jurisdiction: ${stateId || 'General'}`,
    `- Affected source ID: ${sourceId || 'N/A'}`,
    `- Suggested official HTTPS URL: ${safeUrl || 'None provided'}`,
    '',
    'Details (no personal data):',
    safeSummary,
    '',
    'Privacy confirmation: No victim names, vehicle plates, FIR numbers, phone numbers, or exact private addresses included.',
  ].join('\n');
}

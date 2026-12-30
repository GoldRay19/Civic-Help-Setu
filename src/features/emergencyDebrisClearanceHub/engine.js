/**
 * Pure domain engine for the Emergency Debris Clearance & Blocked Access
 * Coordination Hub (#8057).
 *
 * Covers:
 * - Emergency hazard vs. routine maintenance triage & prioritization
 * - Multi-agency authority ownership routing (ULB, PWD, NHAI, DDMA/SDMA, rural)
 * - Sensitive operational route non-exposure
 * - Freshness SLA & stale linked-source propagation + unavailable-source checks
 * - Unsafe DIY clearance instruction guard
 * - Local tracking ref generation, checksums, duplicate-corridor clustering
 * - Filtering, sorting, gap summaries, and printable plain-text brief builder
 */

import {
  HUB_REFERENCE_DATE,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  detectSensitiveRedactions,
  detectSensitiveRouteExposure,
  maskReferenceId,
  redactUserText,
  sanitizeEvidenceFileName,
} from './privacy.js';
import { assessLocationDetail, isValidIsoDate } from './schema.js';

export const REPORT_AGING_DAYS = 3;
export const REPORT_STALE_DAYS = 7;

const MS_PER_DAY = 86_400_000;

const UNSAFE_CLEARANCE_PATTERNS = [
  {
    code: 'touch_power_lines',
    reason: 'Do not advise touching, moving, or cutting debris near downed power lines or cables.',
    pattern: /\b(?:move|touch|lift|cut|pull|clear)\b.{0,35}\b(?:live\s+wire|power\s*line|electric\s+cable|fallen\s+wire|transformer)\b/i,
  },
  {
    code: 'enter_floodwater_or_drain',
    reason: 'Do not advise entering flooded culverts, open manholes, storm drains, or moving floodwater.',
    pattern: /\b(?:enter|climb\s+into|walk\s+through|swim\s+through|drive\s+through|wade\s+into|jump\s+into)\b.{0,35}\b(?:manhole|sewer|culvert|storm\s*drain|flood\s*water|rushing\s+water)\b/i,
  },
  {
    code: 'climb_unstable_debris',
    reason: 'Do not advise climbing or dismantling unstable post-fire walls, hanging branches, or landslide slopes.',
    pattern: /\b(?:climb|dismantle|pull\s+down|push\s+over|stand\s+under|walk\s+under)\b.{0,35}\b(?:unstable\s+wall|burnt\s+wall|collapsed\s+wall|landslide|hanging\s+branch|damaged\s+roof)\b/i,
  },
  {
    code: 'burn_debris',
    reason: 'Do not advise burning storm or post-fire debris on public roads or drains.',
    pattern: /\b(?:burn|ignite|set\s+fire\s+to)\b.{0,30}\b(?:debris|branches|trash|rubbish|garbage|waste|timber)\b/i,
  },
];

const PRIORITY_RANK = {
  critical_emergency_access: 0,
  urgent_public_hazard: 1,
  standard_clearance: 2,
  routine_maintenance: 3,
};

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

function utcMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Whole calendar days between two ISO dates (reference - target).
 */
export function daysSince(isoDate, referenceDate = HUB_REFERENCE_DATE) {
  const from = utcMs(isoDate);
  const to = utcMs(referenceDate);
  if (from === null || to === null) return null;
  return Math.max(0, Math.floor((to - from) / MS_PER_DAY));
}

/**
 * Checks user text for unsafe DIY clearance instructions.
 */
export function checkForUnsafeClearanceInstructions(text = '') {
  const raw = String(text || '');
  const hits = [];
  for (const rule of UNSAFE_CLEARANCE_PATTERNS) {
    if (rule.pattern.test(raw)) {
      hits.push({ code: rule.code, reason: rule.reason });
    }
  }
  return {
    unsafe: hits.length > 0,
    hits,
  };
}

/**
 * Evaluates source freshness and availability status.
 */
export function evaluateSourceFreshness(source, referenceDate = HUB_REFERENCE_DATE) {
  if (!source) {
    return {
      status: 'unavailable',
      ageDays: null,
      isStale: true,
      isUnavailable: true,
      label: 'Source missing',
    };
  }
  if (source.availability === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: daysSince(source.lastVerifiedAt, referenceDate),
      isStale: true,
      isUnavailable: true,
      label: 'Source unavailable',
    };
  }
  const ageDays = daysSince(source.lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return {
      status: 'stale',
      ageDays: null,
      isStale: true,
      isUnavailable: false,
      label: 'Verification date invalid',
    };
  }
  if (ageDays > source.slaDays) {
    return {
      status: 'stale',
      ageDays,
      isStale: true,
      isUnavailable: false,
      label: `Stale (${ageDays}d vs ${source.slaDays}d SLA)`,
    };
  }
  if (source.availability === 'degraded') {
    return {
      status: 'degraded',
      ageDays,
      isStale: false,
      isUnavailable: false,
      label: `Degraded (${ageDays}d old)`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    isStale: false,
    isUnavailable: false,
    label: `Verified ${ageDays}d ago`,
  };
}

/**
 * Evaluates report freshness and propagates stale or unavailable linked sources.
 */
export function evaluateReportFreshness(
  report,
  sources = OFFICIAL_SOURCES,
  referenceDate = HUB_REFERENCE_DATE,
) {
  const sourceMap = sources instanceof Map ? sources : new Map(sources.map((s) => [s.id, s]));
  const checkDate = report?.lastConfirmedAt || report?.reportedDate;
  const ageDays = daysSince(checkDate, referenceDate);

  const staleSourceIds = [];
  const unavailableSourceIds = [];
  for (const sid of report?.sourceIds || []) {
    const src = sourceMap.get(sid);
    const evaluated = evaluateSourceFreshness(src, referenceDate);
    if (evaluated.isUnavailable) {
      unavailableSourceIds.push(sid);
    } else if (evaluated.isStale) {
      staleSourceIds.push(sid);
    }
  }

  let status = 'fresh';
  const reasons = [];

  if (ageDays === null) {
    status = 'stale';
    reasons.push('Missing or invalid confirmation date.');
  } else if (ageDays > REPORT_STALE_DAYS) {
    status = 'stale';
    reasons.push(`Report last confirmed ${ageDays} days ago (exceeds ${REPORT_STALE_DAYS}-day SLA).`);
  } else if (ageDays > REPORT_AGING_DAYS) {
    status = 'aging';
    reasons.push(`Report last confirmed ${ageDays} days ago — re-check before relying on status.`);
  }

  if (staleSourceIds.length > 0) {
    if (status === 'fresh' || status === 'aging') status = 'stale';
    reasons.push(`Linked official source is overdue for verification (${staleSourceIds.length}).`);
  }

  if (unavailableSourceIds.length > 0) {
    status = 'unavailable_source';
    reasons.push(`Linked upstream source is unavailable (${unavailableSourceIds.length}).`);
  }

  return {
    status,
    ageDays,
    isStale: status === 'stale' || status === 'unavailable_source',
    hasUnavailableSource: unavailableSourceIds.length > 0,
    staleSourceIds,
    unavailableSourceIds,
    reasons,
  };
}

/**
 * Finds the matching jurisdiction profile or returns a generic national fallback
 * without inventing contacts.
 */
export function findJurisdictionProfile(state = '', district = '') {
  const s = String(state || '').trim().toLowerCase();
  const d = String(district || '').trim().toLowerCase();
  const exact = JURISDICTIONS.find(
    (j) => j.state.toLowerCase() === s && j.district.toLowerCase() === d,
  );
  if (exact) return { profile: exact, matched: 'exact' };

  const stateOnly = JURISDICTIONS.find((j) => j.state.toLowerCase() === s);
  if (stateOnly) {
    return {
      profile: {
        ...stateOnly,
        id: `${stateOnly.id}-state-fallback`,
        district: district || 'Local district (verify custodian)',
        municipalAgency: `Local municipal corporation / ULB in ${stateOnly.state} (verify on official state portal)`,
        disasterAgency: `${district ? `${district} DDMA` : 'District DDMA'} / ${stateOnly.state} SDMA`,
      },
      matched: 'state',
    };
  }

  return {
    profile: {
      id: 'jur-national-fallback',
      state: state || 'India',
      district: district || 'Verify local district',
      municipalAgency: 'Local Municipal Corporation / Municipality / ULB (verify via india.gov.in)',
      pwdAgency: 'State Public Works Department (verify via india.gov.in)',
      disasterAgency: 'District Disaster Management Authority (DDMA) / State SDMA',
      highwayAgency: 'NHAI / MoRTH Project Authority (national highway stretches only)',
      ruralAgency: 'District Rural Roads Division / Gram Panchayat (verify locally)',
      sourceIds: ['src-erss-112', 'src-ndma', 'src-india-states', 'src-cpgrams'],
    },
    matched: 'national_fallback',
  };
}

/**
 * Classifies triage class and priority tier from incident details, hazards,
 * severity, and accessible/emergency-vehicle impacts.
 */
export function classifyPriorityAndTriage({
  incidentTrigger = 'storm_cyclone',
  severity = 'partial_blockage',
  assetType = 'public_road',
  activeHazards = [],
  accessibleImpacts = [],
} = {}) {
  const hazards = Array.isArray(activeHazards) ? activeHazards : [];
  const impacts = Array.isArray(accessibleImpacts) ? accessibleImpacts : [];

  const blocksEmergency =
    impacts.includes('blocks_emergency_vehicles') ||
    impacts.includes('blocks_hospital_or_clinic') ||
    impacts.includes('blocks_shelter_or_school');
  const blocksAccessibility =
    impacts.includes('blocks_step_free_route') ||
    impacts.includes('blocks_tactile_or_safe_footpath');
  const drainFloodRisk =
    assetType === 'storm_drain' && impacts.includes('blocks_storm_drain_near_homes');

  const isSevereHazard =
    hazards.includes('downed_power_line') ||
    hazards.includes('active_fire_or_gas') ||
    hazards.includes('unstable_structure_or_slope') ||
    hazards.includes('rushing_floodwater');

  // Routine accumulation with no emergency impact, no hazards, and minor obstruction
  if (
    incidentTrigger === 'routine_accumulation' &&
    severity === 'minor_obstruction' &&
    hazards.length === 0 &&
    !blocksEmergency &&
    !blocksAccessibility &&
    !drainFloodRisk
  ) {
    return {
      triageClass: 'routine_maintenance',
      priorityTier: 'routine_maintenance',
      affectsEmergencyAccess: false,
      emergencyCallRecommended: false,
      rationale:
        'Routine non-blocking upkeep belongs in standard municipal grievance channels rather than emergency debris queues.',
    };
  }

  // Immediate emergency hazard: active life-safety hazard OR blocks emergency vehicles/hospital/shelter
  if (
    isSevereHazard ||
    (blocksEmergency && severity === 'full_blockage') ||
    (assetType === 'access_route' && blocksEmergency)
  ) {
    return {
      triageClass: 'immediate_emergency_hazard',
      priorityTier: 'critical_emergency_access',
      affectsEmergencyAccess: blocksEmergency || assetType === 'access_route',
      emergencyCallRecommended: true,
      rationale: isSevereHazard
        ? 'Active life-safety hazard reported — contact 112 / DDMA immediately from a safe distance.'
        : 'Reported barrier may affect fire, ambulance, hospital, or shelter access — prioritised without exposing operational routes.',
    };
  }

  // Urgent public hazard: full blockage, sharp/chemical debris, impassable footpath, or drain flood risk
  if (
    severity === 'full_blockage' ||
    hazards.includes('sharp_or_chemical_debris') ||
    blocksAccessibility ||
    drainFloodRisk ||
    blocksEmergency
  ) {
    return {
      triageClass: 'post_incident_access_barrier',
      priorityTier: 'urgent_public_hazard',
      affectsEmergencyAccess: blocksEmergency,
      emergencyCallRecommended: false,
      rationale:
        'Full blockage, drainage flood risk, sharp debris, or impassable accessible footpath needs priority public-works or municipal clearance.',
    };
  }

  return {
    triageClass: 'post_incident_access_barrier',
    priorityTier: 'standard_clearance',
    affectsEmergencyAccess: false,
    emergencyCallRecommended: false,
    rationale:
      'Partial post-incident obstruction with a safe bypass available — route for scheduled clearance with approximate landmark detail.',
  };
}

/**
 * Determines primary responsible authority, coordinating agencies (multi-agency
 * ownership), ownership mode, and official source links.
 */
export function resolveAuthorityRouting({
  state = '',
  district = '',
  wardOrLocality = '',
  nearestLandmark = '',
  segmentNote = '',
  assetType = 'public_road',
  roadClass = 'municipal_street',
  incidentTrigger = 'storm_cyclone',
  severity = 'partial_blockage',
  activeHazards = [],
  accessibleImpacts = [],
  spansMultipleAgencies = false,
} = {}) {
  const { profile, matched } = findJurisdictionProfile(state, district);
  const locationCheck = assessLocationDetail({
    state,
    district,
    wardOrLocality,
    nearestLandmark,
    segmentNote,
  });
  const triage = classifyPriorityAndTriage({
    incidentTrigger,
    severity,
    assetType,
    activeHazards,
    accessibleImpacts,
  });

  const sourceSet = new Set(profile.sourceIds || []);
  if (triage.triageClass === 'immediate_emergency_hazard') {
    sourceSet.add('src-erss-112');
    sourceSet.add('src-ndma');
  }
  if (roadClass === 'national_highway') {
    sourceSet.add('src-nhai');
    sourceSet.add('src-morth');
  }
  if (roadClass === 'rural_panchayat') {
    sourceSet.add('src-ommas-pmgsy');
    sourceSet.add('src-india-states');
  }
  if (assetType === 'footpath') {
    sourceSet.add('src-depwd-barrier-free');
  }
  if (triage.triageClass === 'routine_maintenance') {
    sourceSet.add('src-mohua');
    sourceSet.add('src-cpgrams');
  }
  if (matched === 'national_fallback') {
    sourceSet.add('src-india-states');
    sourceSet.add('src-cpgrams');
  }

  let primaryAgency;
  let primaryAgencyType;
  const coordinating = [];
  let ownershipMode = 'single_agency';
  let routingReason;

  if (roadClass === 'national_highway') {
    primaryAgency = profile.highwayAgency;
    primaryAgencyType = 'national_highway';
    routingReason = 'Designated national highway corridors are overseen by NHAI / MoRTH.';
  } else if (roadClass === 'state_highway_pwd') {
    primaryAgency = profile.pwdAgency;
    primaryAgencyType = 'public_works_pwd';
    routingReason = 'State highways, major district roads, and PWD culverts route to the State PWD.';
  } else if (roadClass === 'rural_panchayat') {
    primaryAgency = profile.ruralAgency;
    primaryAgencyType = 'rural_roads';
    routingReason = 'Rural link roads require verifying the local rural roads wing or Gram Panchayat custodian.';
  } else if (roadClass === 'unknown_road_class') {
    primaryAgency = profile.disasterAgency;
    primaryAgencyType = 'disaster_management';
    ownershipMode = 'unverified';
    coordinating.push(profile.municipalAgency, profile.pwdAgency);
    routingReason =
      'Road or asset ownership is unverified. Check ward/landmark boundaries and coordinate with DDMA, ULB, and PWD.';
  } else {
    primaryAgency = profile.municipalAgency;
    primaryAgencyType = 'municipal_ulb';
    routingReason = 'Municipal streets, local storm drains, and paved footpaths route to the Urban Local Body (ULB).';
  }

  const addCoordinator = (name) => {
    if (name && name !== primaryAgency && !coordinating.includes(name)) {
      coordinating.push(name);
    }
  };

  // Multi-agency triggers:
  // 1) Immediate emergency hazard elevates DDMA/SDMA to lead when not already lead
  if (triage.triageClass === 'immediate_emergency_hazard' && roadClass !== 'unknown_road_class') {
    const originalLead = primaryAgency;
    primaryAgency = profile.disasterAgency;
    primaryAgencyType = 'disaster_management';
    addCoordinator(originalLead);
    ownershipMode = 'multi_agency';
    routingReason =
      'Immediate emergency hazards require DDMA/SDMA incident coordination alongside the road, drain, or footpath custodian.';
  }

  // 2) Storm drain alongside state/national highway crosses municipal drainage & road custody
  if (
    assetType === 'storm_drain' &&
    (roadClass === 'state_highway_pwd' || roadClass === 'national_highway')
  ) {
    addCoordinator(profile.municipalAgency);
    ownershipMode = 'multi_agency';
    routingReason += ' Roadside drains adjoining highway corridors often share ownership with the ULB.';
  }

  // 3) Landslide / structural collapse / fire debris on non-routine corridors warrant DDMA coordination
  if (
    ['landslide_slope', 'structural_collapse', 'fire_smoke'].includes(incidentTrigger) &&
    triage.triageClass !== 'routine_maintenance' &&
    primaryAgencyType !== 'disaster_management'
  ) {
    addCoordinator(profile.disasterAgency);
    ownershipMode = 'multi_agency';
    routingReason += ' Post-disaster debris from landslides, fires, or structural collapse requires DDMA coordination.';
  }

  // 4) Rural link road affecting emergency access notifies DDMA alongside local rural wing
  if (roadClass === 'rural_panchayat' && triage.affectsEmergencyAccess) {
    addCoordinator(profile.disasterAgency);
    ownershipMode = 'multi_agency';
  }

  // 5) Explicit user-flagged multi-agency boundary (e.g., PWD-ULB junction or bridge edge)
  if (spansMultipleAgencies) {
    addCoordinator(profile.disasterAgency);
    addCoordinator(profile.municipalAgency);
    addCoordinator(profile.pwdAgency);
    ownershipMode = 'multi_agency';
    routingReason += ' Flagged as spanning multiple agency boundaries — notify the lead and listed co-owners.';
  }

  // Insufficient location detail keeps ownership unverified unless active emergency hazard
  if (!locationCheck.isSufficient && ownershipMode !== 'multi_agency') {
    ownershipMode = 'unverified';
    addCoordinator(profile.disasterAgency);
    addCoordinator(profile.pwdAgency);
    routingReason += ' Location detail is insufficient to confirm a single custodian.';
  }

  // Clean up duplicate coordinating entries if lead changed
  const uniqueCoordinators = coordinating.filter((c) => c !== primaryAgency);
  if (ownershipMode === 'single_agency' && uniqueCoordinators.length > 0) {
    ownershipMode = 'multi_agency';
  }

  return {
    primaryAgency,
    primaryAgencyType,
    coordinatingAgencies: uniqueCoordinators,
    ownershipMode,
    jurisdictionMatched: matched,
    routingReason: routingReason.trim(),
    locationCheck,
    triage,
    sourceIds: Array.from(sourceSet).filter((id) => SOURCE_BY_ID.has(id)),
    multiAgencyAdvisory:
      ownershipMode === 'multi_agency' || ownershipMode === 'unverified'
        ? 'Ownership spans multiple authorities or needs verification. During an active life-safety hazard, call 112 first rather than waiting to confirm exact parcel boundaries.'
        : '',
  };
}

/**
 * Deterministic lightweight FNV-1a checksum hex for local packet integrity checks.
 */
export function computeChecksum(input = '') {
  const str = String(input || '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

/**
 * Builds a privacy-safe local coordination report packet from validated form input.
 */
export function buildLocalReportPacket(draft = {}, nowIso = new Date().toISOString()) {
  const routing = resolveAuthorityRouting(draft);
  const redSummary = detectSensitiveRedactions(draft.summary || '', { max: 1200, multiline: true });
  const redWard = detectSensitiveRedactions(draft.wardOrLocality || '', { max: 120, multiline: false });
  const redLandmark = detectSensitiveRedactions(draft.nearestLandmark || '', { max: 160, multiline: false });
  const redSegment = detectSensitiveRedactions(draft.segmentNote || '', { max: 160, multiline: false });
  const redEvidence = detectSensitiveRedactions(draft.evidenceDescription || '', {
    max: 800,
    multiline: true,
  });

  const routeFlag =
    redSummary.routeExposure.flagged ||
    redWard.routeExposure.flagged ||
    redLandmark.routeExposure.flagged ||
    redSegment.routeExposure.flagged ||
    redEvidence.routeExposure.flagged;

  const redactionApplied =
    redSummary.changed ||
    redWard.changed ||
    redLandmark.changed ||
    redSegment.changed ||
    redEvidence.changed;

  const unsafeCheck = checkForUnsafeClearanceInstructions(
    `${draft.summary || ''} ${draft.evidenceDescription || ''}`,
  );

  const safeTitleBase = redactUserText(draft.title || '', { max: 140, multiline: false });
  const generatedTitle =
    safeTitleBase.length >= 6
      ? safeTitleBase
      : `${draft.assetType.replace(/_/g, ' ')} blockage (${redWard.redacted || draft.district || 'approximate area'})`.slice(
          0,
          140,
        );

  const observedDate = isValidIsoDate(draft.observedDate) ? draft.observedDate : HUB_REFERENCE_DATE;
  const seedKey = `${draft.state}|${draft.district}|${redWard.redacted}|${draft.assetType}|${observedDate}|${nowIso}`;
  const checksum = computeChecksum(seedKey);
  const trackingRef = `CHS-DEB-${checksum.slice(0, 4)}`;

  let initialStatus = 'ready_for_official_portal';
  if (!routing.locationCheck.isSufficient) {
    initialStatus = 'needs_location_detail';
  } else if (routing.ownershipMode === 'multi_agency' || routing.ownershipMode === 'unverified') {
    initialStatus = 'multi_agency_review';
  }

  const safeFileMeta =
    draft.evidenceModality === 'photo_metadata_only' && draft.evidenceFileMeta
      ? {
          fileNameSanitized: sanitizeEvidenceFileName(draft.evidenceFileMeta.name || draft.evidenceFileMeta.fileNameSanitized),
          mimeType: redactUserText(draft.evidenceFileMeta.type || draft.evidenceFileMeta.mimeType || '', {
            max: 60,
            multiline: false,
          }),
          sizeBytes: Math.max(0, Number(draft.evidenceFileMeta.size || draft.evidenceFileMeta.sizeBytes || 0) || 0),
          storedBlob: false,
          exifWarningAccepted: Boolean(draft.evidenceFileMeta.exifWarningAccepted),
        }
      : null;

  const statusHistory = [
    {
      status: initialStatus,
      at: nowIso,
      note:
        initialStatus === 'needs_location_detail'
          ? 'Saved locally pending approximate ward/landmark detail.'
          : initialStatus === 'multi_agency_review'
            ? 'Flagged for multi-agency ownership check.'
            : 'Prepared locally — not submitted to any government server.',
    },
  ];

  const withholdRoute = routeFlag || routing.triage.affectsEmergencyAccess;

  return {
    id: `local-${checksum.toLowerCase()}-${Date.parse(nowIso) || 0}`,
    trackingRef,
    dataKind: 'local_user_draft',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    title: generatedTitle,
    summary: redSummary.redacted,
    state: redactUserText(draft.state || '', { max: 80, multiline: false }),
    district: redactUserText(draft.district || '', { max: 80, multiline: false }),
    wardOrLocality: redWard.redacted,
    nearestLandmark: redLandmark.redacted,
    segmentNote: redSegment.redacted,
    locationQuality: routing.locationCheck.quality,
    assetType: draft.assetType,
    roadClass: draft.roadClass,
    incidentTrigger: draft.incidentTrigger,
    severity: draft.severity,
    triageClass: routing.triage.triageClass,
    priorityTier: routing.triage.priorityTier,
    status: initialStatus,
    ownershipMode: routing.ownershipMode,
    primaryAgency: routing.primaryAgency,
    primaryAgencyType: routing.primaryAgencyType,
    coordinatingAgencies: routing.coordinatingAgencies,
    routingReason: routing.routingReason,
    affectsEmergencyAccess: routing.triage.affectsEmergencyAccess,
    operationalRouteWithheld: withholdRoute,
    accessibleImpacts: Array.isArray(draft.accessibleImpacts) ? draft.accessibleImpacts : [],
    activeHazards: Array.isArray(draft.activeHazards) ? draft.activeHazards : [],
    evidenceModality: draft.evidenceModality,
    evidenceDescription: redEvidence.redacted,
    evidenceUrl: draft.evidenceModality === 'official_notice_url' ? draft.evidenceUrl || '' : '',
    evidenceFileMeta: safeFileMeta,
    agencyRefMasked: maskReferenceId(draft.agencyRef || ''),
    reportedDate: observedDate,
    lastConfirmedAt: observedDate,
    createdAt: nowIso,
    updatedAt: nowIso,
    sourceIds: routing.sourceIds,
    redactionApplied,
    unsafeWordingFlagged: unsafeCheck.unsafe,
    checksum,
    statusHistory,
  };
}

/**
 * Transitions a local report to a new status with optional masked agency reference
 * and privacy-redacted note.
 */
export function buildStatusUpdatePatch(report, nextStatus, { note = '', agencyRef = '' } = {}, nowIso = new Date().toISOString()) {
  const safeNote = redactUserText(note || `Status updated to ${nextStatus.replace(/_/g, ' ')}.`, {
    max: 240,
    multiline: false,
  });
  const history = Array.isArray(report?.statusHistory) ? [...report.statusHistory] : [];
  history.push({ status: nextStatus, at: nowIso, note: safeNote });

  const patch = {
    status: nextStatus,
    statusHistory: history.slice(-10),
    lastConfirmedAt: nowIso.slice(0, 10),
  };
  if (agencyRef && String(agencyRef).trim()) {
    patch.agencyRefMasked = maskReferenceId(agencyRef);
  }
  return patch;
}

/**
 * Detects duplicate or overlapping approximate-location corridors so agencies
 * can consolidate reports referencing the same blocked zone.
 */
export function detectDuplicateCorridors(reports = []) {
  const buckets = new Map();
  for (const rep of reports) {
    if (rep.locationQuality === 'insufficient') continue;
    const norm = (v) =>
      String(v || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    const key = [norm(rep.state), norm(rep.district), norm(rep.wardOrLocality), norm(rep.assetType)].join('|');
    if (!key.replace(/\|/g, '')) continue;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(rep);
  }
  const clusters = [];
  for (const [key, items] of buckets.entries()) {
    if (items.length > 1) {
      clusters.push({
        key,
        count: items.length,
        trackingRefs: items.map((i) => i.trackingRef),
        wardOrLocality: items[0].wardOrLocality,
        assetType: items[0].assetType,
      });
    }
  }
  return clusters;
}

/**
 * Filters and sorts coordination reports deterministically.
 */
export function filterAndSortReports(reports = [], filters = {}, sources = OFFICIAL_SOURCES, referenceDate = HUB_REFERENCE_DATE) {
  const query = String(filters.query || '').trim().toLowerCase();
  const filtered = reports.filter((rep) => {
    if (filters.scope === 'emergency_only' && rep.triageClass === 'routine_maintenance') {
      return false;
    }
    if (filters.scope === 'routine_only' && rep.triageClass !== 'routine_maintenance') {
      return false;
    }
    if (filters.state && filters.state !== 'all' && rep.state !== filters.state) return false;
    if (filters.assetType && filters.assetType !== 'all' && rep.assetType !== filters.assetType) {
      return false;
    }
    if (filters.priorityTier && filters.priorityTier !== 'all' && rep.priorityTier !== filters.priorityTier) {
      return false;
    }
    if (filters.ownershipMode && filters.ownershipMode !== 'all' && rep.ownershipMode !== filters.ownershipMode) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && rep.status !== filters.status) return false;
    if (filters.locationQuality && filters.locationQuality !== 'all' && rep.locationQuality !== filters.locationQuality) {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const fr = evaluateReportFreshness(rep, sources, referenceDate);
      if (filters.freshness === 'stale' && !fr.isStale) return false;
      if (filters.freshness === 'unavailable' && !fr.hasUnavailableSource) return false;
      if (filters.freshness === 'fresh' && fr.status !== 'fresh') return false;
    }
    if (query) {
      const haystack = [
        rep.trackingRef,
        rep.title,
        rep.summary,
        rep.state,
        rep.district,
        rep.wardOrLocality,
        rep.nearestLandmark,
        rep.primaryAgency,
        ...(rep.coordinatingAgencies || []),
        rep.agencyRefMasked,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const sortBy = filters.sortBy || 'priority';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'newest') {
      return String(b.reportedDate || '').localeCompare(String(a.reportedDate || ''));
    }
    if (sortBy === 'ref') {
      return String(a.trackingRef || '').localeCompare(String(b.trackingRef || ''));
    }
    const pDiff = (PRIORITY_RANK[a.priorityTier] ?? 9) - (PRIORITY_RANK[b.priorityTier] ?? 9);
    if (pDiff !== 0) return pDiff;
    return String(b.reportedDate || '').localeCompare(String(a.reportedDate || ''));
  });
}

/**
 * Computes summary counts across reports and official sources.
 */
export function buildHubSummary(reports = [], sources = OFFICIAL_SOURCES, referenceDate = HUB_REFERENCE_DATE) {
  let criticalCount = 0;
  let multiAgencyCount = 0;
  let insufficientLocationCount = 0;
  let routineCount = 0;
  let staleReportCount = 0;
  let unavailableLinkedCount = 0;

  for (const rep of reports) {
    if (rep.priorityTier === 'critical_emergency_access') criticalCount += 1;
    if (rep.ownershipMode === 'multi_agency') multiAgencyCount += 1;
    if (rep.locationQuality === 'insufficient') insufficientLocationCount += 1;
    if (rep.triageClass === 'routine_maintenance') routineCount += 1;
    const fr = evaluateReportFreshness(rep, sources, referenceDate);
    if (fr.isStale) staleReportCount += 1;
    if (fr.hasUnavailableSource) unavailableLinkedCount += 1;
  }

  let staleSourceCount = 0;
  let unavailableSourceCount = 0;
  for (const src of sources) {
    const fr = evaluateSourceFreshness(src, referenceDate);
    if (fr.isUnavailable) unavailableSourceCount += 1;
    else if (fr.isStale) staleSourceCount += 1;
  }

  return {
    totalReports: reports.length,
    criticalCount,
    multiAgencyCount,
    insufficientLocationCount,
    routineCount,
    staleReportCount,
    unavailableLinkedCount,
    totalSources: sources.length,
    staleSourceCount,
    unavailableSourceCount,
  };
}

/**
 * Builds a printable, privacy-redacted plain-text summary packet for a report.
 */
export function buildPrintableBrief(report, sources = OFFICIAL_SOURCES) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const lines = [
    'CIVIC HELP SETU — DEBRIS CLEARANCE & BLOCKED ACCESS BRIEF (LOCAL ONLY)',
    'Status: NOT SUBMITTED TO ANY GOVERNMENT SERVER',
    `Tracking Reference: ${report.trackingRef}`,
    report.agencyRefMasked ? `Official Portal Ref (masked): ${report.agencyRefMasked}` : 'Official Portal Ref: Not yet recorded',
    `Title: ${redactUserText(report.title, { max: 160, multiline: false })}`,
    `Triage / Priority: ${report.triageClass} / ${report.priorityTier}`,
    `Asset / Road Class: ${report.assetType} / ${report.roadClass}`,
    `Approximate Location: ${report.wardOrLocality || '(missing)'}, ${report.district}, ${report.state}`,
    `Nearest Public Landmark: ${report.nearestLandmark || '(missing)'}`,
    `Location Detail Quality: ${report.locationQuality}`,
    `Emergency Access Flag: ${report.affectsEmergencyAccess ? 'Yes — specific operational route withheld' : 'No'}`,
    `Primary Authority: ${report.primaryAgency}`,
    report.coordinatingAgencies?.length
      ? `Coordinating Agencies: ${report.coordinatingAgencies.join('; ')}`
      : 'Coordinating Agencies: None listed',
    `Evidence Modality: ${report.evidenceModality}`,
    `Summary: ${redactUserText(report.summary, { max: 1200, multiline: true })}`,
    `Observed / Last Confirmed: ${report.reportedDate} / ${report.lastConfirmedAt || 'unknown'}`,
    'Official Reference URLs:',
  ];

  for (const sid of report.sourceIds || []) {
    const src = sourceMap.get(sid);
    if (src) {
      lines.push(`- ${src.title} (${src.jurisdiction}, verified ${src.lastVerifiedAt}): ${src.url}`);
    }
  }

  lines.push('');
  lines.push('Safety Note: For active danger (fire, downed wires, trapped persons, rising floodwater), call 112 immediately.');
  lines.push('Privacy Note: Personal identifiers, exact GPS coordinates, and sensitive operational routes are withheld.');
  return lines.join('\n');
}

/**
 * Re-export route exposure check for convenient single-module consumer tests.
 */
export { detectSensitiveRouteExposure };

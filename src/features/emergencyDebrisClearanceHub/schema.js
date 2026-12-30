/**
 * Schema validation and controlled vocabularies for the Emergency Debris
 * Clearance & Blocked Access Coordination Hub (#8057).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { detectSensitiveRouteExposure } from './privacy.js';

export const ASSET_TYPES = [
  { id: 'public_road', label: 'Public road / carriageway' },
  { id: 'storm_drain', label: 'Storm drain / culvert' },
  { id: 'footpath', label: 'Footpath / accessible walkway' },
  { id: 'access_route', label: 'Essential access route / approach lane' },
];

export const ROAD_CLASSES = [
  { id: 'national_highway', label: 'National highway (NH) / NH approach' },
  { id: 'state_highway_pwd', label: 'State highway / PWD district road' },
  { id: 'municipal_street', label: 'Municipal street / ward lane / footpath' },
  { id: 'rural_panchayat', label: 'Rural link road / panchayat lane' },
  { id: 'unknown_road_class', label: 'Not sure / mixed ownership' },
];

export const INCIDENT_TRIGGERS = [
  { id: 'storm_cyclone', label: 'Storm / cyclone debris' },
  { id: 'flood_waterlogging', label: 'Flood / waterlogging silt & blockage' },
  { id: 'fire_smoke', label: 'Post-fire debris / heat damage' },
  { id: 'tree_fall_wind', label: 'Fallen tree / broken branches' },
  { id: 'landslide_slope', label: 'Landslide / mudslide / rockfall' },
  { id: 'structural_collapse', label: 'Collapsed wall / damaged culvert / debris' },
  { id: 'routine_accumulation', label: 'Routine litter / minor silt (non-emergency)' },
];

export const AGENCY_TYPES = [
  { id: 'municipal_ulb', label: 'Municipal / Urban Local Body (ULB)' },
  { id: 'public_works_pwd', label: 'State Public Works Dept. (PWD / Works)' },
  { id: 'national_highway', label: 'National Highway Authority (NHAI / MoRTH)' },
  { id: 'disaster_management', label: 'Disaster Management Authority (DDMA / SDMA)' },
  { id: 'rural_roads', label: 'Rural Roads / Gram Panchayat' },
];

export const TRIAGE_CLASSES = [
  { id: 'immediate_emergency_hazard', label: 'Immediate emergency hazard' },
  { id: 'post_incident_access_barrier', label: 'Post-incident access barrier' },
  { id: 'routine_maintenance', label: 'Routine maintenance' },
];

export const PRIORITY_TIERS = [
  { id: 'critical_emergency_access', label: 'Critical — emergency access or active danger' },
  { id: 'urgent_public_hazard', label: 'Urgent — full public blockage or severe hazard' },
  { id: 'standard_clearance', label: 'Standard — partial blockage with safe bypass' },
  { id: 'routine_maintenance', label: 'Routine — non-emergency upkeep' },
];

export const REPORT_STATUSES = [
  { id: 'local_draft', label: 'Local draft' },
  { id: 'needs_location_detail', label: 'Needs approximate location' },
  { id: 'multi_agency_review', label: 'Multi-agency ownership review' },
  { id: 'ready_for_official_portal', label: 'Ready to copy to official portal' },
  { id: 'referred_local_only', label: 'Tracked locally after official filing' },
  { id: 'cleared_pending_verification', label: 'Marked cleared (unverified locally)' },
];

export const EVIDENCE_MODALITIES = [
  { id: 'text_description', label: 'Plain-text description (no camera needed)' },
  { id: 'audio_transcript_note', label: 'Dictated / transcribed audio note' },
  { id: 'photo_metadata_only', label: 'Photo metadata only (file stays on device)' },
  { id: 'official_notice_url', label: 'Link to official public notice' },
];

export const ACCESSIBLE_IMPACT_OPTIONS = [
  { id: 'blocks_emergency_vehicles', label: 'May block fire, ambulance, or rescue access' },
  { id: 'blocks_hospital_or_clinic', label: 'Blocks public approach to hospital / clinic' },
  { id: 'blocks_shelter_or_school', label: 'Blocks approach to shelter / school / relief point' },
  { id: 'blocks_step_free_route', label: 'Blocks step-free wheelchair or mobility-aid route' },
  { id: 'blocks_tactile_or_safe_footpath', label: 'Forces pedestrians onto live carriageway' },
  { id: 'blocks_storm_drain_near_homes', label: 'Blocks storm drain / raises local flooding risk' },
];

export const ACTIVE_HAZARD_OPTIONS = [
  { id: 'downed_power_line', label: 'Downed power line or hanging cables' },
  { id: 'active_fire_or_gas', label: 'Active fire, smoke, or suspected gas leak' },
  { id: 'unstable_structure_or_slope', label: 'Unstable wall, tree trunk, or active landslide' },
  { id: 'rushing_floodwater', label: 'Moving floodwater or open collapsed culvert' },
  { id: 'sharp_or_chemical_debris', label: 'Sharp metal, glass, or unknown hazardous waste' },
];

export const ALLOWED_EVIDENCE_MIME_PREFIXES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_EVIDENCE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB local metadata check only

const ASSET_IDS = new Set(ASSET_TYPES.map((x) => x.id));
const ROAD_CLASS_IDS = new Set(ROAD_CLASSES.map((x) => x.id));
const TRIGGER_IDS = new Set(INCIDENT_TRIGGERS.map((x) => x.id));
const AGENCY_TYPE_IDS = new Set(AGENCY_TYPES.map((x) => x.id));
const TRIAGE_IDS = new Set(TRIAGE_CLASSES.map((x) => x.id));
const PRIORITY_IDS = new Set(PRIORITY_TIERS.map((x) => x.id));
const STATUS_IDS = new Set(REPORT_STATUSES.map((x) => x.id));
const EVIDENCE_MODALITY_IDS = new Set(EVIDENCE_MODALITIES.map((x) => x.id));
const AVAILABILITY_STATES = new Set(['available', 'degraded', 'unavailable']);
const DATA_KINDS = new Set(['official_reference', 'illustrative_demo', 'local_user_draft']);
const OWNERSHIP_MODES = new Set(['single_agency', 'multi_agency', 'unverified']);
const SEVERITY_LEVELS = new Set(['full_blockage', 'partial_blockage', 'minor_obstruction']);

const GENERIC_LOCATION_WORDS = new Set([
  'road',
  'street',
  'lane',
  'here',
  'there',
  'outside',
  'inside',
  'blocked',
  'tree',
  'drain',
  'footpath',
  'debris',
  'water',
  'area',
  'place',
  'spot',
  'location',
  'main',
  'main road',
  'near',
  'near tree',
  'near road',
  'near drain',
  'near gate',
  'near market',
  'market',
  'junction',
  'crossing',
  'corner',
  'side',
  'unknown',
  'tbd',
  'na',
  'n/a',
  'none',
]);

/**
 * Validates strict calendar ISO date YYYY-MM-DD (rejects e.g. 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

/**
 * Evaluates whether an approximate location description is usable for
 * multi-agency dispatch preparation without requiring exact GPS or house numbers.
 */
export function assessLocationDetail({
  state = '',
  district = '',
  wardOrLocality = '',
  nearestLandmark = '',
  segmentNote = '',
} = {}) {
  const cleanState = sanitizePlainText(state, { max: 80, multiline: false });
  const cleanDistrict = sanitizePlainText(district, { max: 80, multiline: false });
  const cleanWard = sanitizePlainText(wardOrLocality, { max: 120, multiline: false });
  const cleanLandmark = sanitizePlainText(nearestLandmark, { max: 160, multiline: false });
  const cleanSegment = sanitizePlainText(segmentNote, { max: 160, multiline: false });

  const combined = `${cleanWard} ${cleanLandmark} ${cleanSegment}`.trim();
  const routeExposure = detectSensitiveRouteExposure(combined);
  const missing = [];
  const prompts = [];

  if (!cleanState) {
    missing.push('state');
    prompts.push('Select or enter the state / union territory.');
  }
  if (!cleanDistrict) {
    missing.push('district');
    prompts.push('Select or enter the district or city.');
  }

  const wardNormalized = cleanWard.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const landmarkNormalized = cleanLandmark.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();

  const wardTooVague =
    !wardNormalized ||
    wardNormalized.length < 4 ||
    GENERIC_LOCATION_WORDS.has(wardNormalized);

  const landmarkTooVague =
    !landmarkNormalized ||
    landmarkNormalized.length < 8 ||
    GENERIC_LOCATION_WORDS.has(landmarkNormalized) ||
    landmarkNormalized.split(/\s+/).filter((w) => w.length >= 3 && !GENERIC_LOCATION_WORDS.has(w)).length === 0;

  if (wardTooVague) {
    missing.push('wardOrLocality');
    prompts.push('Add a ward number, neighbourhood, sector, or village / panchayat name.');
  }
  if (landmarkTooVague) {
    missing.push('nearestLandmark');
    prompts.push(
      'Name the nearest public landmark or junction (for example, "Opposite Ward 12 primary school bus stop" or "North culvert past weekly market road") without giving a private house number.',
    );
  }

  if (routeExposure.flagged) {
    prompts.push(
      'Remove exact GPS coordinates or sensitive emergency-service route details; use a public landmark instead.',
    );
  }

  let quality = 'sufficient';
  if (!cleanState || !cleanDistrict || (wardTooVague && landmarkTooVague)) {
    quality = 'insufficient';
  } else if (wardTooVague || landmarkTooVague) {
    quality = 'coarse';
  }

  return {
    quality,
    isSufficient: quality === 'sufficient',
    missing,
    prompts,
    sensitiveLocationFlag: routeExposure.flagged,
    sensitiveReasons: routeExposure.reasons,
  };
}

/**
 * Validates optional file metadata (no blob upload, no EXIF/location read).
 */
export function validateEvidenceMetadata(meta = null) {
  if (!meta) return { valid: true, errors: [] };
  const errors = [];
  const mime = sanitizePlainText(meta.mimeType || '', { max: 60, multiline: false }).toLowerCase();
  const sizeBytes = Number(meta.sizeBytes ?? 0);

  if (mime && !ALLOWED_EVIDENCE_MIME_PREFIXES.includes(mime)) {
    errors.push('Attach only JPEG, PNG, or WebP metadata (or choose text-only evidence).');
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_EVIDENCE_FILE_BYTES) {
    errors.push('Reference file metadata must be 5 MB or smaller for low-bandwidth workflows.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an official government / statutory source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Official source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Source id is required.');
  if (!source.title || typeof source.title !== 'string') errors.push('Source title is required.');
  if (!source.owner || typeof source.owner !== 'string') errors.push('Source owner is required.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Source jurisdiction is required.');
  }
  if (!AGENCY_TYPE_IDS.has(source.agencyType) && source.agencyType !== 'cross_agency') {
    errors.push(`Invalid source agencyType: ${source.agencyType}`);
  }
  const safeUrl = safeHttpUrl(source.url);
  if (!safeUrl || !safeUrl.startsWith('https://')) {
    errors.push(`Official source URL must use HTTPS: ${source.url}`);
  } else {
    try {
      const parsed = new URL(safeUrl);
      if (parsed.search || parsed.hash) {
        errors.push(`Official source URL must omit query/fragment parameters: ${source.url}`);
      }
    } catch {
      errors.push(`Malformed URL: ${source.url}`);
    }
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt calendar date: ${source.lastVerifiedAt}`);
  }
  if (!Number.isInteger(source.slaDays) || source.slaDays < 1 || source.slaDays > 365) {
    errors.push(`Invalid slaDays for source ${source.id}: ${source.slaDays}`);
  }
  if (!AVAILABILITY_STATES.has(source.availability)) {
    errors.push(`Invalid availability state for source ${source.id}: ${source.availability}`);
  }
  if (source.dataKind !== 'official_reference') {
    errors.push(`Source ${source.id} must have dataKind 'official_reference'.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a seeded or local blockage coordination report.
 */
export function validateBlockageReport(record, knownSourceIds = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Report record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Report id is required.');
  if (!record.trackingRef || typeof record.trackingRef !== 'string') {
    errors.push('Report trackingRef is required.');
  }
  if (!DATA_KINDS.has(record.dataKind)) errors.push(`Invalid dataKind: ${record.dataKind}`);
  if (!ASSET_IDS.has(record.assetType)) errors.push(`Invalid assetType: ${record.assetType}`);
  if (!ROAD_CLASS_IDS.has(record.roadClass)) errors.push(`Invalid roadClass: ${record.roadClass}`);
  if (!TRIGGER_IDS.has(record.incidentTrigger)) {
    errors.push(`Invalid incidentTrigger: ${record.incidentTrigger}`);
  }
  if (!TRIAGE_IDS.has(record.triageClass)) errors.push(`Invalid triageClass: ${record.triageClass}`);
  if (!PRIORITY_IDS.has(record.priorityTier)) {
    errors.push(`Invalid priorityTier: ${record.priorityTier}`);
  }
  if (!STATUS_IDS.has(record.status)) errors.push(`Invalid status: ${record.status}`);
  if (!OWNERSHIP_MODES.has(record.ownershipMode)) {
    errors.push(`Invalid ownershipMode: ${record.ownershipMode}`);
  }
  if (!SEVERITY_LEVELS.has(record.severity)) errors.push(`Invalid severity: ${record.severity}`);
  if (!isValidIsoDate(record.reportedDate)) {
    errors.push(`Invalid reportedDate: ${record.reportedDate}`);
  }
  if (record.lastConfirmedAt !== null && !isValidIsoDate(record.lastConfirmedAt)) {
    errors.push(`Invalid lastConfirmedAt: ${record.lastConfirmedAt}`);
  }
  if (!record.title || typeof record.title !== 'string') errors.push('Report title is required.');
  if (!record.summary || typeof record.summary !== 'string') errors.push('Report summary is required.');
  if (!EVIDENCE_MODALITY_IDS.has(record.evidenceModality)) {
    errors.push(`Invalid evidenceModality: ${record.evidenceModality}`);
  }
  if (Array.isArray(record.sourceIds) && knownSourceIds instanceof Set) {
    for (const sid of record.sourceIds) {
      if (!knownSourceIds.has(sid)) {
        errors.push(`Unknown sourceId "${sid}" on report ${record.id}`);
      }
    }
  }
  // Routine maintenance must never be flagged as critical emergency access
  if (
    record.triageClass === 'routine_maintenance' &&
    record.priorityTier === 'critical_emergency_access'
  ) {
    errors.push(`Routine report ${record.id} cannot have critical_emergency_access priority.`);
  }
  // Multi-agency records must list at least one secondary/coordinating authority
  if (
    record.ownershipMode === 'multi_agency' &&
    (!Array.isArray(record.coordinatingAgencies) || record.coordinatingAgencies.length === 0)
  ) {
    errors.push(`Multi-agency report ${record.id} must list coordinatingAgencies.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates interactive report intake draft fields and returns inline errors.
 */
export function validateReportDraft(draft = {}) {
  const errors = {};
  const warnings = [];

  if (!ASSET_IDS.has(draft.assetType)) {
    errors.assetType = 'Choose the blocked public asset type.';
  }
  if (!ROAD_CLASS_IDS.has(draft.roadClass)) {
    errors.roadClass = 'Choose the road or right-of-way category (or "Not sure").';
  }
  if (!TRIGGER_IDS.has(draft.incidentTrigger)) {
    errors.incidentTrigger = 'Choose what caused the blockage or accumulation.';
  }
  if (!SEVERITY_LEVELS.has(draft.severity)) {
    errors.severity = 'Select how severely the route is blocked.';
  }
  if (!EVIDENCE_MODALITY_IDS.has(draft.evidenceModality)) {
    errors.evidenceModality = 'Select an accessible evidence option.';
  }

  const summaryClean = sanitizePlainText(draft.summary || '', { max: 1200, multiline: true });
  if (summaryClean.length < 12) {
    errors.summary = 'Describe the blockage in plain language (at least 12 characters).';
  }

  const observedDate = String(draft.observedDate || '').trim();
  if (!isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter a valid date observed (YYYY-MM-DD).';
  }

  const locationCheck = assessLocationDetail({
    state: draft.state,
    district: draft.district,
    wardOrLocality: draft.wardOrLocality,
    nearestLandmark: draft.nearestLandmark,
    segmentNote: draft.segmentNote,
  });

  if (!locationCheck.isSufficient) {
    if (locationCheck.missing.includes('state')) {
      errors.state = 'Select or enter a state / union territory.';
    }
    if (locationCheck.missing.includes('district')) {
      errors.district = 'Select or enter a district or city.';
    }
    if (draft.requireCompleteLocation !== false) {
      if (locationCheck.missing.includes('wardOrLocality')) {
        errors.wardOrLocality =
          'Add a ward, sector, locality, or village so the agency can route your report.';
      }
      if (locationCheck.missing.includes('nearestLandmark')) {
        errors.nearestLandmark =
          'Add a public landmark or cross-junction (at least 8 descriptive characters; no private house number).';
      }
    } else {
      warnings.push(
        'Location detail is incomplete — this report will be flagged as "Needs approximate location" instead of ready for dispatch.',
      );
    }
  }

  if (draft.evidenceModality === 'photo_metadata_only') {
    const altText = sanitizePlainText(draft.evidenceDescription || '', {
      max: 400,
      multiline: false,
    });
    if (altText.length < 8) {
      errors.evidenceDescription =
        'Add a short text description (alt text) so screen-reader and low-bandwidth reviewers can understand the evidence.';
    }
    const metaCheck = validateEvidenceMetadata(draft.evidenceFileMeta);
    if (!metaCheck.valid) {
      errors.evidenceFileMeta = metaCheck.errors.join(' ');
    }
  }

  if (draft.evidenceModality === 'official_notice_url') {
    const cleanUrl = safeHttpUrl(draft.evidenceUrl || '');
    if (!cleanUrl || !cleanUrl.startsWith('https://')) {
      errors.evidenceUrl = 'Enter a valid HTTPS link to an official public notice.';
    }
  }

  if (draft.evidenceModality === 'audio_transcript_note') {
    const note = sanitizePlainText(draft.evidenceDescription || '', {
      max: 800,
      multiline: true,
    });
    if (note.length < 10) {
      errors.evidenceDescription =
        'Enter the short transcript or spoken summary (at least 10 characters).';
    }
  }

  if (!draft.safeDistanceConfirmed) {
    errors.safeDistanceConfirmed =
      'Confirm you observed the blockage from a safe distance and did not enter active danger.';
  }

  if (locationCheck.sensitiveLocationFlag) {
    warnings.push(
      'Sensitive route or coordinate wording was detected and will be redacted from coordination summaries.',
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
    locationCheck,
  };
}

/**
 * Validates the entire static catalog dataset for CI/unit-test integrity.
 */
export function validateHubDataset(catalog = {}) {
  const errors = [];
  const sources = Array.isArray(catalog.OFFICIAL_SOURCES) ? catalog.OFFICIAL_SOURCES : [];
  const reports = Array.isArray(catalog.SEED_BLOCKAGE_REPORTS) ? catalog.SEED_BLOCKAGE_REPORTS : [];
  const jurisdictions = Array.isArray(catalog.JURISDICTIONS) ? catalog.JURISDICTIONS : [];

  const sourceIds = new Set();
  for (const src of sources) {
    const res = validateOfficialSource(src);
    if (!res.valid) errors.push(...res.errors.map((e) => `[source:${src?.id}] ${e}`));
    if (sourceIds.has(src?.id)) errors.push(`Duplicate source id: ${src.id}`);
    sourceIds.add(src?.id);
  }

  for (const jur of jurisdictions) {
    if (!jur.state || !jur.district) {
      errors.push(`Jurisdiction missing state/district: ${jur?.id}`);
    }
    for (const sid of jur.sourceIds || []) {
      if (!sourceIds.has(sid)) {
        errors.push(`Jurisdiction ${jur.id} references unknown sourceId: ${sid}`);
      }
    }
  }

  const reportIds = new Set();
  for (const rep of reports) {
    const res = validateBlockageReport(rep, sourceIds);
    if (!res.valid) errors.push(...res.errors.map((e) => `[report:${rep?.id}] ${e}`));
    if (reportIds.has(rep?.id)) errors.push(`Duplicate report id: ${rep.id}`);
    reportIds.add(rep?.id);
  }

  return { valid: errors.length === 0, errors };
}

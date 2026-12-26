/**
 * @file schemas.js
 * @description Domain schemas, constants, validation rules, and legacy record
 * migration for the Public Municipal Park Facility Closure, Maintenance Contract
 * and Restoration Accountability Tracker (#5511).
 */

export const SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([
  LEGACY_SCHEMA_VERSION,
  SCHEMA_VERSION,
]);

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'park',
  'closure_notice',
  'contract',
  'work_order',
  'completion_notice',
  'citizen_observation',
]);

export const DATA_LAYERS = Object.freeze([
  'official_record',
  'derived_comparison',
  'citizen_observation',
]);

export const DATA_LAYER_LABELS = Object.freeze({
  official_record: 'Official Record',
  derived_comparison: 'Derived Comparison',
  citizen_observation: 'Citizen Observation (Unverified)',
});

export const CLOSURE_SCOPES = Object.freeze([
  'open',
  'partial_closure',
  'full_closure',
  'emergency_closure',
]);

export const CLOSURE_SCOPE_LABELS = Object.freeze({
  open: 'Open (Restored / Normal Access)',
  partial_closure: 'Partial Closure (Select Amenities Closed)',
  full_closure: 'Full Park Closure',
  emergency_closure: 'Emergency Closure',
});

export const CLOSURE_REASONS = Object.freeze([
  'planned_restoration',
  'emergency_maintenance',
  'structural_safety',
  'utility_or_drainage',
  'accessibility_upgrade',
  'horticulture_renovation',
]);

export const CLOSURE_REASON_LABELS = Object.freeze({
  planned_restoration: 'Planned Facility Restoration',
  emergency_maintenance: 'Emergency Maintenance',
  structural_safety: 'Structural / Tree / Electrical Safety',
  utility_or_drainage: 'Drainage & Water Utility Works',
  accessibility_upgrade: 'Pathway & Accessibility Upgrade',
  horticulture_renovation: 'Horticulture & Turf Renovation',
});

export const PARK_AMENITIES = Object.freeze([
  'children_play_area',
  'walking_track',
  'accessible_ramp_and_pathway',
  'public_restroom',
  'drinking_water_kiosk',
  'open_gym',
  'park_lighting',
  'seating_pavilion',
  'fountain_plaza',
]);

export const PARK_AMENITY_LABELS = Object.freeze({
  children_play_area: "Children's Play Area",
  walking_track: 'Perimeter Walking Track',
  accessible_ramp_and_pathway: 'Accessible Ramp & Tactile Pathway',
  public_restroom: 'Public Restroom',
  drinking_water_kiosk: 'Drinking Water Kiosk',
  open_gym: 'Open-Air Gym',
  park_lighting: 'Park Lighting & Electrical Poles',
  seating_pavilion: 'Seating & Shade Pavilion',
  fountain_plaza: 'Fountain & Central Plaza',
});

export const DOCUMENT_TYPES = Object.freeze([
  'closure_notice',
  'maintenance_contract',
  'work_order',
  'completion_notice',
  'revised_schedule_corrigendum',
  'contractor_change_order',
  'emergency_repair_order',
  'reopening_notice',
]);

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  closure_notice: 'Official Closure Notice',
  maintenance_contract: 'Maintenance Contract Award',
  work_order: 'Work Order & Milestones',
  completion_notice: 'Completion / Handover Notice',
  revised_schedule_corrigendum: 'Revised Completion Date Corrigendum',
  contractor_change_order: 'Contractor Change / Novation Order',
  emergency_repair_order: 'Emergency Repair Order',
  reopening_notice: 'Reopening / Restoration Notice',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'available',
  'unavailable',
  'withdrawn',
  'archived',
]);

export const SOURCE_HEALTH_STATES = Object.freeze([
  'healthy',
  'review_due_soon',
  'stale',
  'conflicting',
  'unavailable',
  'missing_provenance',
]);

export const SOURCE_HEALTH_LABELS = Object.freeze({
  healthy: 'Current Official Source',
  review_due_soon: 'Verification Due Soon',
  stale: 'Stale Source (>180 days)',
  conflicting: 'Conflicting Reopening / Status Notices',
  unavailable: 'Official Source Unavailable',
  missing_provenance: 'Incomplete Provenance',
});

export const CONFIDENCE_STATUSES = Object.freeze([
  'verified_official',
  'official_revised',
  'conflicting_official',
  'expected_date_unpublished',
  'stale_record',
  'source_unavailable',
  'unverified_citizen_observation',
]);

export const CONFIDENCE_STATUS_LABELS = Object.freeze({
  verified_official: 'Verified Official Record',
  official_revised: 'Official Revised Schedule',
  conflicting_official: 'Conflicting Official Notices',
  expected_date_unpublished: 'Expected Reopening Not Published',
  stale_record: 'Stale Record — Refresh Needed',
  source_unavailable: 'Source Unavailable — Verify Directly',
  unverified_citizen_observation: 'Unverified Citizen Observation',
});

export const OUTDATED_REPORT_CATEGORIES = Object.freeze([
  'park_already_reopened',
  'reopening_date_revised',
  'contractor_changed',
  'emergency_closure_unlisted',
  'partial_closure_scope_wrong',
  'completion_notice_published',
  'broken_source_link',
  'duplicate_or_wrong_park',
]);

export const OUTDATED_REPORT_CATEGORY_LABELS = Object.freeze({
  park_already_reopened: 'Park Already Reopened on Ground / Portal',
  reopening_date_revised: 'Expected Reopening / Completion Date Revised',
  contractor_changed: 'Maintenance Contractor Changed / Reassigned',
  emergency_closure_unlisted: 'Emergency Closure Notice Not Reflected',
  partial_closure_scope_wrong: 'Partial Closure / Affected Amenities Changed',
  completion_notice_published: 'New Completion Notice Published',
  broken_source_link: 'Broken or Unavailable Official Notice Link',
  duplicate_or_wrong_park: 'Duplicate or Mismatched Park Identity',
});

export const OUTDATED_REPORT_STATUSES = Object.freeze([
  'submitted',
  'under_review',
  'needs_official_source',
  'verified_update_queued',
  'rejected',
]);

export const OUTDATED_REPORT_STATUS_LABELS = Object.freeze({
  submitted: 'Submitted (Separated from Official Records)',
  under_review: 'Under Editorial Review',
  needs_official_source: 'Needs Official Notice Link / Date',
  verified_update_queued: 'Verified Against Official Notice — Queued',
  rejected: 'Not Accepted / Out of Policy Scope',
});

export const FORBIDDEN_PII_AND_SAFETY_KEYS = Object.freeze([
  'reporterName',
  'reporterEmail',
  'reporterPhone',
  'reporterMobile',
  'reporterAddress',
  'submitterName',
  'submitterEmail',
  'submitterPhone',
  'citizenName',
  'citizenPhone',
  'phone',
  'mobile',
  'email',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'passport',
  'voterId',
  'bankAccount',
  'ifsc',
  'upiId',
  'dob',
  'dateOfBirth',
  'homeAddress',
  'exactGps',
  'latitude',
  'longitude',
  'childPhoto',
  'childImage',
  'childrenImage',
  'childrenImages',
  'childrenPhoto',
  'minorPhoto',
  'minorImage',
  'playgroundPhotoWithChildren',
  'studentImage',
  'cctvLocations',
  'cctvBlindSpots',
  'cameraCoverageMap',
  'guardSchedule',
  'guardPatrolTiming',
  'patrolShift',
  'alarmCode',
  'alarmPin',
  'lockCode',
  'lockCombination',
  'padlockCode',
  'keyholderName',
  'keyholderPhone',
  'securityBlueprint',
  'perimeterWeakness',
]);

export const FORBIDDEN_INFERENCE_KEYS = Object.freeze([
  'contractorBreach',
  'breachOfContract',
  'breachVerdict',
  'misappropriationFlag',
  'misappropriationScore',
  'embezzlementFlag',
  'corruptionScore',
  'fraudVerdict',
  'guiltFinding',
  'blacklistedByInference',
  'legalLiabilityVerdict',
  'penaltyAssessedByTool',
]);

export function isHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateOfficialUrl(url) {
  if (!isHttpsUrl(url)) {
    return { valid: false, reason: 'Official source URL must use HTTPS.' };
  }
  const host = new URL(url.trim()).hostname.toLowerCase();
  const isOfficialDomain =
    host === 'gov.in' ||
    host.endsWith('.gov.in') ||
    host === 'nic.in' ||
    host.endsWith('.nic.in') ||
    /\.org\.in$/.test(host);
  if (!isOfficialDomain) {
    return {
      valid: false,
      reason: 'Official records require a verified municipal/government (.gov.in / .nic.in) HTTPS domain.',
    };
  }
  return { valid: true, reason: null };
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/.test(trimmed)) {
    return false;
  }
  const datePart = trimmed.slice(0, 10);
  const parsed = new Date(`${datePart}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === datePart;
}

export function parseTimestamp(value) {
  if (!isValidIsoDate(value)) return null;
  const normalized = value.length === 10 ? `${value}T00:00:00Z` : value;
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

export function diffCalendarDays(startDate, endDate) {
  const startMs = parseTimestamp(startDate);
  const endMs = parseTimestamp(endDate);
  if (startMs === null || endMs === null) return null;
  return Math.round((endMs - startMs) / 86_400_000);
}

export function isValidSemver(version) {
  return typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version.trim());
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return 0;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/**
 * Migrates a legacy 0.9.0 park closure record to schema 1.0.0 without mutating input.
 */
export function migrateLegacyRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Cannot migrate non-object record.');
  }
  if (record.schemaVersion === SCHEMA_VERSION) {
    return record;
  }
  if (record.schemaVersion !== LEGACY_SCHEMA_VERSION) {
    throw new Error(`Unsupported schemaVersion for migration: ${String(record.schemaVersion)}`);
  }

  const migrated = {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: record.dataLayer || 'official_record',
    provenance: {
      sourceName: record.sourceName || record.provenance?.sourceName || 'Municipal Park Notice Board',
      sourceUrl: record.sourceUrl || record.provenance?.sourceUrl || '',
      publishedAt: record.publishedAt || record.provenance?.publishedAt || '2026-01-01',
      retrievedAt: record.retrievedAt || record.provenance?.retrievedAt || '2026-01-02T00:00:00Z',
      reviewedAt: record.reviewedAt || record.provenance?.reviewedAt || '2026-01-02',
      documentVersion: record.provenance?.documentVersion || '1.0.0',
      retrievalStatus: record.provenance?.retrievalStatus || 'available',
      checksumSha256: record.provenance?.checksumSha256 || null,
      supersededBy: record.provenance?.supersededBy || null,
    },
  };

  delete migrated.sourceName;
  delete migrated.sourceUrl;
  delete migrated.publishedAt;
  delete migrated.retrievedAt;
  delete migrated.reviewedAt;

  if (migrated.entityType === 'closure_notice' && migrated.expectedReopeningDate === undefined) {
    migrated.expectedReopeningDate = null;
  }

  return migrated;
}

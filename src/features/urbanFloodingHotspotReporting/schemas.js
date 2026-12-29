/**
 * Versioned domain schemas, enums, and constants for the Urban Flooding Hotspot
 * Reporting and Drainage Accountability Dashboard (#6855).
 *
 * Scope boundary: Information and navigation aid only — not a government service,
 * legal determination, emergency dispatch system, or guarantee of eligibility or outcome.
 */

export const SCHEMA_VERSION = '2.0.0';
export const REFERENCE_DATE = '2026-12-29';

export const SCOPE_DISCLAIMER =
  'Information and navigation aid only — not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome. For immediate life-safety flooding emergencies, contact local emergency services (112 in India) directly.';

export const STORAGE_EXPLANATION = Object.freeze({
  whereStored: 'Only in this browser (localStorage with in-memory fallback if storage is blocked or unavailable).',
  whatIsSent: 'Nothing is uploaded to Civic Help Setu servers or submitted to any government portal.',
  whatIsStored: 'Coarse ward/grid coordinates (rounded to ~110 m), observation date, depth range, obstruction category, screened notes, optional image metadata (never raw file bytes), and local outdated-information receipts.',
  whatIsNeverStored: 'Reporter names, phone numbers, email addresses, Aadhaar/PAN, bank/UPI details, exact house/flat/door numbers, vehicle plates, unredacted sensitive notes, or original image EXIF/GPS tags.',
  retentionPolicy: 'Local drafts stay on this device until you click "Clear local data". Sensitive submissions flagged by automated screening are withheld from public aggregation and exports.',
});

export const DEPTH_RANGES = Object.freeze([
  {
    id: 'ankle',
    label: 'Ankle-deep (under 15 cm)',
    shortLabel: '<15 cm',
    minCm: 0,
    maxCm: 15,
    severityRank: 1,
    symbol: '1',
    guidance: 'Splash hazard and hidden kerb/pothole risk; avoid walking near open drains.',
  },
  {
    id: 'shin',
    label: 'Shin-deep (15–30 cm)',
    shortLabel: '15–30 cm',
    minCm: 15,
    maxCm: 30,
    severityRank: 2,
    symbol: '2',
    guidance: 'Can stall two-wheelers and conceal missing drain covers; observe from dry ground.',
  },
  {
    id: 'knee',
    label: 'Knee-deep (30–60 cm)',
    shortLabel: '30–60 cm',
    minCm: 30,
    maxCm: 60,
    severityRank: 3,
    symbol: '3',
    guidance: 'Severe mobility disruption; do NOT enter water to measure depth.',
  },
  {
    id: 'waist',
    label: 'Waist-deep (60–100 cm)',
    shortLabel: '60–100 cm',
    minCm: 60,
    maxCm: 100,
    severityRank: 4,
    symbol: '4',
    guidance: 'High life-safety and electrical hazard; move to higher ground and use emergency services (112) if needed.',
  },
  {
    id: 'above_waist',
    label: 'Above waist (over 100 cm)',
    shortLabel: '>100 cm',
    minCm: 100,
    maxCm: 200,
    severityRank: 5,
    symbol: '5',
    guidance: 'Extreme flooding condition; prioritize personal safety and local emergency dispatch (112).',
  },
  {
    id: 'unknown',
    label: 'Unable to estimate safely',
    shortLabel: 'Unknown',
    minCm: null,
    maxCm: null,
    severityRank: 0,
    symbol: '?',
    guidance: 'Never wade into water just to estimate depth.',
  },
]);

export const DEPTH_RANGE_BY_ID = Object.freeze(
  Object.fromEntries(DEPTH_RANGES.map((item) => [item.id, item]))
);

export const OBSTRUCTION_TYPES = Object.freeze([
  { id: 'blocked_gully_inlet', label: 'Blocked roadside gully / inlet grating' },
  { id: 'silt_debris_buildup', label: 'Silt or leaf debris buildup' },
  { id: 'plastic_solid_waste', label: 'Plastic / solid waste choking drain' },
  { id: 'construction_rubble', label: 'Construction rubble or excavation spoil' },
  { id: 'encroached_drain', label: 'Narrowed / encroached drain channel' },
  { id: 'broken_drain_cover', label: 'Broken or missing drain cover / slab' },
  { id: 'pump_not_operating', label: 'Stormwater pump or sluice not running' },
  { id: 'outfall_backflow', label: 'Outfall / tidal / river backflow' },
  { id: 'unknown_obstruction', label: 'Unknown / submerged (not visible safely)' },
]);

export const OBSTRUCTION_BY_ID = Object.freeze(
  Object.fromEntries(OBSTRUCTION_TYPES.map((item) => [item.id, item]))
);

export const TIME_WINDOWS = Object.freeze([
  { id: 'early_morning', label: 'Early morning (00:00–06:00)' },
  { id: 'morning', label: 'Morning (06:00–12:00)' },
  { id: 'afternoon', label: 'Afternoon (12:00–18:00)' },
  { id: 'evening', label: 'Evening / night (18:00–24:00)' },
  { id: 'unknown', label: 'Time not recorded' },
]);

export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  live_rainfall_alert: 1,
  work_order_status: 7,
  desilting_schedule: 30,
  municipal_grievance: 90,
  statutory_guideline: 180,
});

export const FRESHNESS_TIER_LABELS = Object.freeze({
  live_rainfall_alert: 'Live rainfall alert (1-day freshness limit)',
  work_order_status: 'Operational / work status (7-day freshness limit)',
  desilting_schedule: 'Seasonal desilting schedule (30-day freshness limit)',
  municipal_grievance: 'Municipal portal / charter (90-day freshness limit)',
  statutory_guideline: 'Statutory / technical framework (180-day freshness limit)',
});

export const DATA_STATUS_META = Object.freeze({
  verified: { label: 'Verified & current', symbol: '✓', tone: 'ok' },
  partial: { label: 'Partial / incomplete', symbol: '◐', tone: 'warn' },
  conflicting: { label: 'Conflicting official data', symbol: '⇄', tone: 'conflict' },
  stale: { label: 'Stale — needs re-verification', symbol: '◷', tone: 'warn' },
  missing: { label: 'Missing official record', symbol: '○', tone: 'muted' },
  unverified: { label: 'Unverified (stale downgrade)', symbol: '!', tone: 'warn' },
});

export const EVIDENCE_POLICY = Object.freeze({
  maxFiles: 4,
  maxBytesPerFile: 5 * 1024 * 1024,
  maxImageDimension: 6000,
  allowedMimeTypes: Object.freeze(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  exifWarning:
    'Raster images (JPEG, PNG, WebP) are re-encoded in-browser to strip EXIF/GPS metadata when supported. PDF metadata, faces, vehicle number plates, house numbers, and text printed inside photos are NOT automatically removed. Never include identifiable people or exact home addresses.',
});

export const DEDUPE_DEFAULTS = Object.freeze({
  radiusMeters: 250,
  dayWindow: 2,
  duplicateThreshold: 70,
  possibleThreshold: 45,
});

export const OUTDATED_ISSUE_TYPES = Object.freeze([
  { id: 'stale_url', label: 'Broken or outdated official URL' },
  { id: 'wrong_jurisdiction', label: 'Wrong authority / agency boundary' },
  { id: 'conflict_update', label: 'Conflicting official notice update' },
  { id: 'missing_schedule', label: 'New official schedule or version published' },
  { id: 'privacy_concern', label: 'Privacy / sensitive-data concern' },
]);

/**
 * Coarse coordinate rounding (~110 m at equator) to avoid pinpointing exact houses.
 */
export function roundCoarseCoordinate(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 1000) / 1000;
}

/**
 * Forward-migrates legacy v1.0.0 draft reports (flat fields) to schema v2.0.0.
 */
export function migrateLegacyReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.schemaVersion === SCHEMA_VERSION) return raw;

  const lat = roundCoarseCoordinate(raw.lat ?? raw.coordinates?.lat);
  const lng = roundCoarseCoordinate(raw.lng ?? raw.coordinates?.lng);

  return {
    id: String(raw.id || `migrated-${Date.now()}`),
    schemaVersion: SCHEMA_VERSION,
    dataLayer: raw.dataLayer === 'official' ? 'official' : 'community_submitted',
    stateId: String(raw.stateId || ''),
    districtId: String(raw.districtId || ''),
    wardId: String(raw.wardId || ''),
    wardLabel: String(raw.wardLabel || raw.ward || ''),
    observedDate: String(raw.observedDate || raw.date || '').slice(0, 10),
    timeWindow: String(raw.timeWindow || 'unknown'),
    depthRangeId: DEPTH_RANGE_BY_ID[raw.depthRangeId || raw.depth] ? (raw.depthRangeId || raw.depth) : 'unknown',
    obstructionId: OBSTRUCTION_BY_ID[raw.obstructionId || raw.obstruction]
      ? (raw.obstructionId || raw.obstruction)
      : 'unknown_obstruction',
    coordinates: lat !== null && lng !== null ? { lat, lng } : null,
    landmarkArea: String(raw.landmarkArea || raw.area || '').slice(0, 140),
    notes: String(raw.notes || raw.description || '').slice(0, 600),
    evidence: Array.isArray(raw.evidence) ? raw.evidence : [],
    privacyStatus: raw.privacyStatus || 'clean',
    withheldFromPublic: Boolean(raw.withheldFromPublic),
    createdAt: raw.createdAt || `${REFERENCE_DATE}T00:00:00.000Z`,
    migratedFromVersion: String(raw.schemaVersion || '1.0.0'),
  };
}

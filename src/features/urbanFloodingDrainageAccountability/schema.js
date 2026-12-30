/**
 * Versioned schema, freshness tiers, strict HTTPS .gov.in/.nic.in validation,
 * and immutable forward migration for Urban Flooding Hotspot Reporting and
 * Drainage Accountability Dashboard (#6915).
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  RESIDENT_LOCAL: 'resident_local',
  PRIVATE_NOTE: 'private_note',
  COMMUNITY_CORRECTION: 'community_correction',
});

export const AUTHORITY_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central',
  state: 'State',
  district: 'District',
  local_body: 'Local Body (ULB / Panchayat)',
});

/** Maximum verification windows (days) before a source downgrades to outdated. */
export const FRESHNESS_TIERS = Object.freeze({
  operational_feed: Object.freeze({
    id: 'operational_feed',
    label: 'Operational / weather feed',
    maxAgeDays: 7,
    agingRatio: 0.75,
  }),
  grievance_portal: Object.freeze({
    id: 'grievance_portal',
    label: 'Grievance / citizen portal',
    maxAgeDays: 90,
    agingRatio: 0.75,
  }),
  notice_circular: Object.freeze({
    id: 'notice_circular',
    label: 'Notice / circular / GR index',
    maxAgeDays: 120,
    agingRatio: 0.75,
  }),
  statutory_framework: Object.freeze({
    id: 'statutory_framework',
    label: 'Statutory / national manual',
    maxAgeDays: 180,
    agingRatio: 0.75,
  }),
});

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'missing_date',
]);

export const DISCREPANCY_TYPES = Object.freeze([
  { id: 'outdated_rule', label: 'Outdated rule, circular, or version' },
  { id: 'broken_url', label: 'Broken or redirected official link' },
  { id: 'jurisdiction_conflict', label: 'Conflicting authority / boundary split' },
  { id: 'missing_info', label: 'Missing portal, SLA, or district details' },
  { id: 'sensitive_data_risk', label: 'Possible sensitive or personal data exposure' },
]);

export const DEPTH_BANDS = Object.freeze([
  { id: 'ankle', label: 'Surface pooling / ankle-deep (up to 15 cm)' },
  { id: 'calf', label: 'Roadway waterlogging / calf-deep (15–30 cm)' },
  { id: 'knee', label: 'Disruptive flooding / knee-deep (30–50 cm)' },
  { id: 'above_knee', label: 'Severe inundation (above 50 cm — avoid entry)' },
  { id: 'unknown', label: 'Unknown / not safely observable' },
]);

export const DRAIN_ASSET_TYPES = Object.freeze([
  { id: 'roadside_gully', label: 'Roadside stormwater gully / catch pit' },
  { id: 'stormwater_culvert', label: 'Stormwater drain / box culvert' },
  { id: 'open_nullah', label: 'Open nullah / major nala' },
  { id: 'sewer_manhole', label: 'Sewage manhole / foul-water overflow' },
  { id: 'underpass', label: 'Road or rail underpass / subway' },
  { id: 'canal_riverbank', label: 'Canal, tank weir, or river outfall' },
  { id: 'unsure', label: 'Unsure / multiple connected assets' },
]);

export const CORRIDOR_TYPES = Object.freeze([
  { id: 'ward_street', label: 'Municipal ward road / residential lane' },
  { id: 'arterial_pwd', label: 'City arterial / state highway / PWD road' },
  { id: 'national_highway', label: 'National highway corridor (NHAI / MoRTH)' },
  { id: 'railway_corridor', label: 'Railway culvert / trackside boundary' },
  { id: 'industrial_effluent', label: 'Industrial discharge / suspected effluent' },
  { id: 'unsure', label: 'Unsure / mixed ownership corridor' },
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_HOST_RE = /(?:^|\.)(?:gov\.in|nic\.in)$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Only HTTPS links on .gov.in or .nic.in are accepted as official source URLs.
 * Rejects http:, javascript:, data:, credentials in URL, and third-party hosts.
 */
export function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return OFFICIAL_HOST_RE.test(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (record.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`Expected schemaVersion ${SCHEMA_VERSION}, got ${String(record.schemaVersion)}.`);
  }
  if (record.dataLayer !== DATA_LAYERS.OFFICIAL) {
    errors.push(`Source record must use dataLayer "${DATA_LAYERS.OFFICIAL}".`);
  }
  if (!Object.values(AUTHORITY_LEVELS).includes(record.level)) {
    errors.push(`Invalid authority level: ${String(record.level)}.`);
  }
  if (!record.authority || typeof record.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!record.title || typeof record.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!record.geography || typeof record.geography !== 'string') {
    errors.push('Missing applicable geography.');
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
    errors.push('Missing rule or notice version.');
  }
  if (!FRESHNESS_TIERS[record.freshnessTier]) {
    errors.push(`Unknown freshness tier: ${String(record.freshnessTier)}.`);
  }
  if (!SOURCE_STATUSES.includes(record.status)) {
    errors.push(`Unknown status: ${String(record.status)}.`);
  }
  if (record.sourceUrl === null) {
    if (record.status !== 'unavailable' || !record.availabilityNote) {
      errors.push('Null sourceUrl requires status="unavailable" and an availabilityNote.');
    }
  } else if (!isOfficialGovUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be HTTPS on .gov.in or .nic.in: ${String(record.sourceUrl)}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(record.lastVerifiedDate)}`);
  }
  if (!Array.isArray(record.versionHistory) || record.versionHistory.length === 0) {
    errors.push('versionHistory must contain at least one revision.');
  }
  if (record.status === 'incomplete' && (!Array.isArray(record.missingFields) || record.missingFields.length === 0)) {
    errors.push('Incomplete source must list missingFields.');
  }
  if (record.status === 'conflicting' && !record.conflictingNotes) {
    errors.push('Conflicting source must explain conflictingNotes.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Immutable forward migration from legacy 0.9.0 drafts/records to 1.0.0.
 * Never mutates the caller's object.
 */
export function migrateRecordToCurrentVersion(input) {
  if (!input || typeof input !== 'object') {
    return null;
  }
  if (input.schemaVersion === SCHEMA_VERSION) {
    return { ...input };
  }
  if (input.schemaVersion === '0.9.0') {
    return {
      schemaVersion: SCHEMA_VERSION,
      migratedFrom: '0.9.0',
      dataLayer: input.dataLayer || DATA_LAYERS.RESIDENT_LOCAL,
      jurisdictionId: input.jurisdictionId || input.cityKey || 'generic_fallback',
      wardOrZone: String(input.wardOrZone || input.ward || '').trim(),
      publicLandmark: String(input.publicLandmark || input.landmark || '').trim(),
      observedDate: isValidIsoDate(input.observedDate || input.date)
        ? (input.observedDate || input.date)
        : '',
      drainAssetType: input.drainAssetType || 'unsure',
      corridorType: input.corridorType || 'ward_street',
      depthBand: input.depthBand || 'unknown',
      summary: String(input.summary || input.description || '').trim(),
      priorReferencePresent: Boolean(input.priorReferencePresent),
      recurringHotspot: Boolean(input.recurringHotspot),
      privateNote: String(input.privateNote || '').trim(),
      isPubliclyPublished: false,
      updatedAt: input.updatedAt || null,
    };
  }
  return null;
}

export function validateHotspotDraft(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Draft data is missing.' } };
  }
  const ward = String(draft.wardOrZone || '').trim();
  const landmark = String(draft.publicLandmark || '').trim();
  const observedDate = String(draft.observedDate || '').trim();
  const summary = String(draft.summary || '').trim();

  if (ward.length < 2 || ward.length > 80) {
    fieldErrors.wardOrZone = 'Enter a general ward or zone label (2–80 characters; no house number).';
  }
  if (landmark.length < 4 || landmark.length > 120) {
    fieldErrors.publicLandmark = 'Enter a public landmark or intersection (4–120 characters).';
  }
  if (!isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Choose a valid observation date (YYYY-MM-DD).';
  }
  if (summary.length < 15 || summary.length > 800) {
    fieldErrors.summary = 'Describe the drainage or flooding observation in 15–800 characters.';
  }
  if (!DRAIN_ASSET_TYPES.some((a) => a.id === draft.drainAssetType)) {
    fieldErrors.drainAssetType = 'Select a valid drainage asset type.';
  }
  if (!DEPTH_BANDS.some((b) => b.id === draft.depthBand)) {
    fieldErrors.depthBand = 'Select an approximate water depth band.';
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

export function validateCorrectionReport(report) {
  const fieldErrors = {};
  if (!report || typeof report !== 'object') {
    return { valid: false, fieldErrors: { form: 'Correction report data is missing.' } };
  }
  if (!String(report.targetSourceId || '').trim()) {
    fieldErrors.targetSourceId = 'Select the source record you are flagging.';
  }
  if (!DISCREPANCY_TYPES.some((t) => t.id === report.discrepancyType)) {
    fieldErrors.discrepancyType = 'Select a discrepancy type.';
  }
  const description = String(report.description || '').trim();
  if (description.length < 15 || description.length > 800) {
    fieldErrors.description = 'Describe the issue in 15–800 characters without personal data.';
  }
  const suggestedUrl = String(report.suggestedUrl || '').trim();
  if (suggestedUrl && !isOfficialGovUrl(suggestedUrl)) {
    fieldErrors.suggestedUrl = 'Replacement URL must use HTTPS on a .gov.in or .nic.in domain.';
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

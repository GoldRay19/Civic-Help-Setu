/**
 * Versioned domain schemas and boundary validators for the
 * Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (#6895).
 *
 * Non-implication guarantee:
 *   Civic Help Setu is an information and navigation aid only. It is NOT a
 *   government service, legal determination, emergency dispatch system, or
 *   guarantee of eligibility or outcome.
 */

export const SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  RESIDENT_LOCAL: 'resident_local',
  PRIVATE_NOTE: 'private_note',
  COMMUNITY_CORRECTION: 'community_correction',
});

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central',
  state: 'State',
  district: 'District',
  local_body: 'Local Body (ULB)',
});

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
]);

export const FRESHNESS_TIERS = Object.freeze({
  operational_feed: 7,
  grievance_portal: 90,
  notice_circular: 120,
  statutory_framework: 180,
});

export const ISSUE_CATEGORIES = Object.freeze([
  { id: 'road_waterlogging', label: 'Recurring road or street waterlogging' },
  { id: 'choked_stormwater_drain', label: 'Blocked or silted stormwater drain / inlet' },
  { id: 'overflowing_culvert_outfall', label: 'Culvert, nallah, or outfall overflow / encroachment' },
  { id: 'sewer_mix_overflow', label: 'Suspected sewage / foul-water mix during rain' },
  { id: 'missing_drain_cover', label: 'Open manhole or damaged drain grate / slab' },
  { id: 'multi_ward_flooding', label: 'Multi-ward or highway/rail corridor flooding' },
]);

export const SEVERITY_LEVELS = Object.freeze([
  { id: 'low', label: 'Minor pooling (passable on foot)' },
  { id: 'moderate', label: 'Moderate (ankle-to-shin depth, slow traffic)' },
  { id: 'high', label: 'Severe (knee-deep or repeated access disruption)' },
]);

export const WATER_DEPTH_BANDS = Object.freeze([
  { id: 'ankle', label: 'Below ankle (< 15 cm)' },
  { id: 'shin', label: 'Ankle to shin (15–35 cm)' },
  { id: 'knee_plus', label: 'Knee-deep or higher (> 35 cm)' },
  { id: 'unknown', label: 'Observed from safe distance (depth unknown)' },
]);

export const RECURRENCE_OPTIONS = Object.freeze([
  { id: 'first_observed', label: 'First time observed' },
  { id: 'seasonal', label: 'Recurring every monsoon / heavy rain' },
  { id: 'frequent', label: 'Frequent even after moderate rainfall' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_rule', label: 'Outdated rule, notice, or version' },
  { id: 'broken_url', label: 'Broken or redirected official URL' },
  { id: 'conflicting_jurisdiction', label: 'Conflicting or overlapping authority' },
  { id: 'missing_information', label: 'Missing geography, fee, or process detail' },
  { id: 'sensitive_data_exposure', label: 'Possible sensitive or personal data shown' },
  { id: 'other', label: 'Other factual discrepancy' },
]);

export const EVIDENCE_ALLOWED_EXTENSIONS = Object.freeze([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
]);

export const EVIDENCE_BLOCKED_EXTENSIONS = Object.freeze([
  '.exe',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.jsx',
  '.html',
  '.htm',
  '.svg',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.php',
  '.py',
  '.jar',
  '.apk',
  '.dmg',
  '.msi',
  '.zip',
]);

export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Ensures an official source URL uses strictly HTTPS and points to a
 * Government of India (.gov.in) or National Informatics Centre (.nic.in) host.
 */
export function isOfficialGovernmentUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  if (/[\s<>'"\\]/.test(trimmed)) return false;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (host === 'gov.in' || host === 'nic.in') return false;
  return host.endsWith('.gov.in') || host.endsWith('.nic.in');
}

/**
 * Returns today's date as YYYY-MM-DD in UTC.
 */
export function todayIsoDate(now = new Date()) {
  const safe = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  return safe.toISOString().slice(0, 10);
}

/**
 * Upgrades legacy v0.9.0 source records immutably into v1.0.0 schema shape.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new TypeError('Source record must be a non-null object.');
  }
  if (record.schemaVersion === SCHEMA_VERSION) {
    return { ...record, geography: { ...(record.geography || {}) } };
  }
  const geography =
    record.geography && typeof record.geography === 'object'
      ? { ...record.geography }
      : {
          state: record.state || 'All States / UTs',
          district: record.district || null,
          localBody: record.municipality || record.localBody || null,
          wardScope: record.wardScope || 'Not specified',
        };

  return {
    id: String(record.id || '').trim(),
    schemaVersion: SCHEMA_VERSION,
    dataLayer: record.dataLayer || DATA_LAYERS.OFFICIAL,
    title: String(record.title || '').trim(),
    issuingAuthority: String(record.issuingAuthority || record.authority || '').trim(),
    authorityLevel: record.authorityLevel || record.level || 'local_body',
    category: record.category || 'drainage_grievance',
    geography,
    sourceUrl: record.sourceUrl !== undefined ? record.sourceUrl : record.url || null,
    fallbackOfficialUrl: record.fallbackOfficialUrl || null,
    ruleOrNoticeVersion: String(record.ruleOrNoticeVersion || record.version || 'v1.0').trim(),
    publishedDate: isValidIsoDate(record.publishedDate) ? record.publishedDate : null,
    lastVerifiedDate: isValidIsoDate(record.lastVerifiedDate || record.verifiedDate)
      ? record.lastVerifiedDate || record.verifiedDate
      : null,
    freshnessTier: record.freshnessTier || 'grievance_portal',
    status: SOURCE_STATUSES.includes(record.status) ? record.status : 'incomplete',
    availabilityNote: record.availabilityNote || null,
    supersededBy: record.supersededBy || null,
    versionHistory: Array.isArray(record.versionHistory) ? [...record.versionHistory] : [],
    missingFields: Array.isArray(record.missingFields) ? [...record.missingFields] : [],
    conflictingNotes: record.conflictingNotes || null,
    summary: String(record.summary || '').trim(),
    officialGuidance: Array.isArray(record.officialGuidance) ? [...record.officialGuidance] : [],
    preparatoryNotes: Array.isArray(record.preparatoryNotes) ? [...record.preparatoryNotes] : [],
    feesNote: record.feesNote || 'Verify current fee rules directly on the official portal.',
    timelineNote: record.timelineNote || 'Verify current timelines directly on the official portal.',
    migratedFromVersion: record.schemaVersion || LEGACY_SCHEMA_VERSION,
  };
}

/**
 * Validates a normalized official source record against v1.0.0 rules.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (record.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`schemaVersion must be "${SCHEMA_VERSION}".`);
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('id is required.');
  }
  if (!record.title || typeof record.title !== 'string') {
    errors.push('title is required.');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string') {
    errors.push('issuingAuthority is required.');
  }
  if (!AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`authorityLevel must be one of: ${AUTHORITY_LEVELS.join(', ')}.`);
  }
  if (!SOURCE_STATUSES.includes(record.status)) {
    errors.push(`status must be one of: ${SOURCE_STATUSES.join(', ')}.`);
  }
  if (!Object.prototype.hasOwnProperty.call(FRESHNESS_TIERS, record.freshnessTier)) {
    errors.push('freshnessTier is invalid.');
  }
  if (record.sourceUrl !== null && !isOfficialGovernmentUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be null or an HTTPS .gov.in/.nic.in URL.');
  }
  if (record.sourceUrl === null && !['unavailable', 'incomplete'].includes(record.status)) {
    errors.push('Records with null sourceUrl must be marked unavailable or incomplete.');
  }
  if (
    record.fallbackOfficialUrl !== null &&
    record.fallbackOfficialUrl !== undefined &&
    !isOfficialGovernmentUrl(record.fallbackOfficialUrl)
  ) {
    errors.push('fallbackOfficialUrl must be null or an HTTPS .gov.in/.nic.in URL.');
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be null or a valid YYYY-MM-DD date.');
  }
  if (record.publishedDate !== null && !isValidIsoDate(record.publishedDate)) {
    errors.push('publishedDate must be null or a valid YYYY-MM-DD date.');
  }
  if (!record.ruleOrNoticeVersion || typeof record.ruleOrNoticeVersion !== 'string') {
    errors.push('ruleOrNoticeVersion is required.');
  }
  if (!record.geography || !record.geography.state) {
    errors.push('geography.state is required.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a resident's local-only hotspot observation draft.
 */
export function validateHotspotDraft(draft, referenceDate = todayIsoDate()) {
  const fieldErrors = {};
  const title = typeof draft?.title === 'string' ? draft.title.trim() : '';
  const landmark = typeof draft?.landmark === 'string' ? draft.landmark.trim() : '';
  const wardArea = typeof draft?.wardArea === 'string' ? draft.wardArea.trim() : '';
  const observationSummary =
    typeof draft?.observationSummary === 'string' ? draft.observationSummary.trim() : '';
  const privateNotes = typeof draft?.privateNotes === 'string' ? draft.privateNotes.trim() : '';
  const observedDate = typeof draft?.observedDate === 'string' ? draft.observedDate.trim() : '';

  if (title.length < 6 || title.length > 120) {
    fieldErrors.title = 'Enter a short descriptive title (6–120 characters).';
  }
  if (!draft?.jurisdictionId || typeof draft.jurisdictionId !== 'string') {
    fieldErrors.jurisdictionId = 'Select a jurisdiction or "Unsure / Overlapping boundary".';
  }
  if (!ISSUE_CATEGORIES.some((item) => item.id === draft?.issueCategory)) {
    fieldErrors.issueCategory = 'Select a flooding or drainage issue category.';
  }
  if (wardArea.length < 2 || wardArea.length > 80) {
    fieldErrors.wardArea = 'Provide a general ward, zone, or locality label (2–80 characters).';
  }
  if (landmark.length < 5 || landmark.length > 160) {
    fieldErrors.landmark =
      'Enter a public landmark or road stretch (5–160 characters; avoid house numbers or GPS).';
  }
  if (!SEVERITY_LEVELS.some((item) => item.id === draft?.severity)) {
    fieldErrors.severity = 'Select a waterlogging severity level.';
  }
  if (!WATER_DEPTH_BANDS.some((item) => item.id === draft?.waterDepthBand)) {
    fieldErrors.waterDepthBand = 'Select an estimated safe depth band.';
  }
  if (!RECURRENCE_OPTIONS.some((item) => item.id === draft?.recurrence)) {
    fieldErrors.recurrence = 'Select how often this hotspot occurs.';
  }
  if (!isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Choose a valid observation date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && observedDate > referenceDate) {
    fieldErrors.observedDate = 'Observation date cannot be in the future.';
  }
  if (observationSummary.length < 15 || observationSummary.length > 800) {
    fieldErrors.observationSummary =
      'Describe road/drain conditions briefly (15–800 characters; omit personal details).';
  }
  if (privateNotes.length > 600) {
    fieldErrors.privateNotes = 'Private notes must be 600 characters or fewer.';
  }

  const errors = Object.values(fieldErrors);
  return {
    valid: errors.length === 0,
    fieldErrors,
    errors,
  };
}

/**
 * Validates a local source-correction or freshness report.
 */
export function validateCorrectionReport(report) {
  const fieldErrors = {};
  const targetRecordId =
    typeof report?.targetRecordId === 'string' ? report.targetRecordId.trim() : '';
  const summary = typeof report?.summary === 'string' ? report.summary.trim() : '';
  const suggestedOfficialUrl =
    typeof report?.suggestedOfficialUrl === 'string' ? report.suggestedOfficialUrl.trim() : '';

  if (!targetRecordId) {
    fieldErrors.targetRecordId = 'Select the official record or rule to flag.';
  }
  if (!CORRECTION_ISSUE_TYPES.some((item) => item.id === report?.issueType)) {
    fieldErrors.issueType = 'Select a discrepancy type.';
  }
  if (summary.length < 15 || summary.length > 800) {
    fieldErrors.summary =
      'Explain what needs verification (15–800 characters; do not include personal data).';
  }
  if (suggestedOfficialUrl && !isOfficialGovernmentUrl(suggestedOfficialUrl)) {
    fieldErrors.suggestedOfficialUrl =
      'Suggested URL must use HTTPS and belong to a .gov.in or .nic.in domain.';
  }

  const errors = Object.values(fieldErrors);
  return {
    valid: errors.length === 0,
    fieldErrors,
    errors,
  };
}

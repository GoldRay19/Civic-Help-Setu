export const DIRECTORY_SCHEMA_VERSION = '1.0.0';

export const DEFAULT_REFERENCE_DATE = '2026-12-26';
export const DEFAULT_STALE_AFTER_DAYS = 180;

export const FACILITY_TYPES = Object.freeze([
  'crematorium',
  'cemetery',
  'hybrid',
]);

export const NOTICE_CATEGORIES = Object.freeze([
  'environmental_permission',
  'emissions_controls',
  'wastewater',
  'waste_handling',
  'maintenance',
  'compliance_submission',
]);

export const NOTICE_EVENT_TYPES = Object.freeze([
  'original_permission',
  'amended_condition',
  'compliance_submission',
  'renewal',
  'maintenance_notice',
  'corrigendum',
]);

export const RECORD_LAYERS = Object.freeze([
  'official_reference',
  'illustrative_demo',
  'local_draft',
]);

export const LINK_STATUS_VALUES = Object.freeze([
  'live',
  'expired',
  'broken',
  'unavailable',
]);

export const SOURCE_FRESHNESS_STATES = Object.freeze([
  'current',
  'stale',
  'future_dated',
  'unknown',
]);

export const MISSING_DOC_TYPES = Object.freeze([
  'environmental_permission',
  'emissions_monitoring_notice',
  'wastewater_discharge_notice',
  'waste_handling_notice',
  'maintenance_schedule_notice',
  'inspection_publication',
  'amended_condition_copy',
]);

export const JURISDICTION_STATES = Object.freeze([
  'Maharashtra',
  'Karnataka',
  'Delhi',
  'Tamil Nadu',
  'Uttar Pradesh',
  'West Bengal',
  'India (Central Reference)',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

/**
 * Strictly validates a calendar date formatted as YYYY-MM-DD (rejects rollover dates like 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900 || year > 2100) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

/**
 * Accepts a full ISO date, a 4-digit year, or a fiscal year range like "2015-2016".
 */
export function isValidPublicationDate(value) {
  if (typeof value !== 'string') return false;
  if (isValidIsoDate(value)) return true;
  if (/^\d{4}$/.test(value)) return true;
  const range = value.match(/^(\d{4})-(\d{4})$/);
  return Boolean(range && Number(range[2]) === Number(range[1]) + 1);
}

/**
 * Computes whole UTC calendar days between `fromIso` and `toIso` (positive if `toIso` is later).
 */
export function diffIsoDays(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Validates that a URL is an absolute HTTPS URL without embedded credentials or unsafe schemes.
 */
export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (!parsed.hostname || !parsed.hostname.includes('.')) return false;
  return true;
}

/**
 * Identifies whether a URL points to an Indian government host (.gov.in / .nic.in)
 * or an explicitly reserved placeholder host (example.gov.in / example.org).
 */
export function classifySourceDomain(url) {
  if (!isSafeHttpsUrl(url)) return 'invalid';
  const host = new URL(url.trim()).hostname.toLowerCase();
  if (host === 'example.gov.in' || host.endsWith('.example.gov.in') || host === 'example.org') {
    return 'illustrative_placeholder';
  }
  if (host.endsWith('.gov.in') || host.endsWith('.nic.in')) {
    return 'official_gov_domain';
  }
  return 'external_https';
}

export function validateNoticeRecord(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object' || Array.isArray(notice)) {
    return ['Notice record must be an object.'];
  }
  if (!SLUG_ID_RE.test(String(notice.id || ''))) {
    errors.push('Notice id must be a stable alphanumeric slug.');
  }
  if (!String(notice.title || '').trim()) {
    errors.push('Notice title is required.');
  }
  if (!NOTICE_CATEGORIES.includes(notice.category)) {
    errors.push(`Invalid notice category: ${String(notice.category)}`);
  }
  if (!NOTICE_EVENT_TYPES.includes(notice.eventType)) {
    errors.push(`Invalid notice event type: ${String(notice.eventType)}`);
  }
  if (!String(notice.issuingAuthority || '').trim()) {
    errors.push('Issuing authority is required.');
  }
  if (!String(notice.jurisdiction || '').trim()) {
    errors.push('Jurisdiction is required.');
  }
  if (notice.publicationDate != null && !isValidPublicationDate(notice.publicationDate)) {
    errors.push('Publication date must be YYYY-MM-DD, YYYY, YYYY-YYYY, or null.');
  }
  if (notice.effectiveDate != null && !isValidIsoDate(notice.effectiveDate)) {
    errors.push('Effective date must be YYYY-MM-DD or null.');
  }
  if (notice.expiryDate != null && !isValidIsoDate(notice.expiryDate)) {
    errors.push('Expiry date must be YYYY-MM-DD or null.');
  }
  if (
    notice.effectiveDate &&
    notice.expiryDate &&
    isValidIsoDate(notice.effectiveDate) &&
    isValidIsoDate(notice.expiryDate) &&
    diffIsoDays(notice.effectiveDate, notice.expiryDate) < 0
  ) {
    errors.push('Expiry date cannot precede effective date.');
  }
  if (!isValidIsoDate(notice.lastVerifiedDate)) {
    errors.push('A valid lastVerifiedDate (YYYY-MM-DD) is required.');
  }
  if (!LINK_STATUS_VALUES.includes(notice.linkStatus)) {
    errors.push(`Invalid linkStatus: ${String(notice.linkStatus)}`);
  }
  if (notice.officialSourceUrl != null && !isSafeHttpsUrl(notice.officialSourceUrl)) {
    errors.push('officialSourceUrl must be a safe HTTPS URL without credentials.');
  }
  if (!RECORD_LAYERS.includes(notice.layer)) {
    errors.push(`Invalid record layer: ${String(notice.layer)}`);
  }
  if (notice.inspectionDate != null) {
    if (!isValidIsoDate(notice.inspectionDate)) {
      errors.push('inspectionDate must be YYYY-MM-DD or null.');
    }
    if (!String(notice.inspectionPublishedBy || '').trim()) {
      errors.push('inspectionPublishedBy is required when inspectionDate is supplied.');
    }
  }
  return errors;
}

export function validateFacilityRecord(facility) {
  const errors = [];
  if (!facility || typeof facility !== 'object' || Array.isArray(facility)) {
    return ['Facility record must be an object.'];
  }
  if (!SLUG_ID_RE.test(String(facility.id || ''))) {
    errors.push('Facility id must be a stable alphanumeric slug.');
  }
  if (!String(facility.name || '').trim()) {
    errors.push('Facility name is required.');
  }
  if (!FACILITY_TYPES.includes(facility.facilityType)) {
    errors.push(`Invalid facilityType: ${String(facility.facilityType)}`);
  }
  if (!String(facility.jurisdiction || '').trim()) {
    errors.push('Jurisdiction is required.');
  }
  if (!String(facility.localAuthorityId || '').trim() || !String(facility.localAuthorityName || '').trim()) {
    errors.push('Local authority id and name are required.');
  }
  if (!String(facility.operatingBodyName || '').trim()) {
    errors.push('Operating body name is required.');
  }
  if (!RECORD_LAYERS.includes(facility.layer)) {
    errors.push(`Invalid record layer: ${String(facility.layer)}`);
  }
  if (!Array.isArray(facility.notices)) {
    errors.push('Facility notices must be an array.');
  } else {
    facility.notices.forEach((notice, index) => {
      const noticeErrors = validateNoticeRecord(notice);
      noticeErrors.forEach((msg) => errors.push(`notices[${index}]: ${msg}`));
    });
  }
  return errors;
}

/**
 * Normalizes a partial or legacy facility entry without inventing missing official dates or rules.
 */
export function normalizeFacilityRecord(raw = {}) {
  const notices = Array.isArray(raw.notices) ? raw.notices.map((n) => ({ ...n })) : [];
  return {
    schemaVersion: raw.schemaVersion || DIRECTORY_SCHEMA_VERSION,
    id: String(raw.id || '').trim(),
    name: String(raw.name || '').trim(),
    facilityType: FACILITY_TYPES.includes(raw.facilityType) ? raw.facilityType : 'crematorium',
    jurisdiction: String(raw.jurisdiction || '').trim(),
    city: String(raw.city || '').trim(),
    ward: String(raw.ward || '').trim(),
    localAuthorityId: String(raw.localAuthorityId || '').trim(),
    localAuthorityName: String(raw.localAuthorityName || '').trim(),
    operatingBodyName: String(raw.operatingBodyName || '').trim(),
    operatingBodyType: String(raw.operatingBodyType || 'unspecified').trim(),
    pollutionAuthorityHint: String(raw.pollutionAuthorityHint || '').trim(),
    layer: RECORD_LAYERS.includes(raw.layer) ? raw.layer : 'illustrative_demo',
    isIllustrative: raw.layer !== 'official_reference',
    routineServiceInfo: {
      modes: Array.isArray(raw.routineServiceInfo?.modes) ? [...raw.routineServiceInfo.modes] : [],
      accessHoursNote: String(raw.routineServiceInfo?.accessHoursNote || 'Not published in this directory.').trim(),
      publicAmenitiesNote: String(raw.routineServiceInfo?.publicAmenitiesNote || 'Confirm directly with the operating body.').trim(),
      maintenanceWindowNote: String(raw.routineServiceInfo?.maintenanceWindowNote || 'Not published.').trim(),
      sourceNote: String(raw.routineServiceInfo?.sourceNote || 'Routine service info only — not a statutory compliance condition.').trim(),
    },
    inspectionRecord:
      raw.inspectionRecord &&
      isValidIsoDate(raw.inspectionRecord.date) &&
      String(raw.inspectionRecord.publishedBy || '').trim()
        ? {
            date: raw.inspectionRecord.date,
            publishedBy: String(raw.inspectionRecord.publishedBy).trim(),
            referenceUrl: isSafeHttpsUrl(raw.inspectionRecord.referenceUrl)
              ? raw.inspectionRecord.referenceUrl.trim()
              : null,
            summary: String(raw.inspectionRecord.summary || '').trim(),
          }
        : null,
    notices,
  };
}

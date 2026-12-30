/**
 * @file schema.js
 * @description Versioned enums, freshness thresholds, and validation helpers for
 * Issue #8033: Industrial Incident Public Advisory & Authority Contact Hub.
 */

export const CATALOG_VERSION = '2026-12-30.1';
export const SCHEMA_VERSION = 1;
export const DEFAULT_STORAGE_KEY = 'chs_industrial_incident_hub_8033_v1';

export const ADVISORY_STATUSES = Object.freeze([
  'active',
  'updated',
  'withdrawn',
  'superseded',
  'conflicting',
  'unavailable',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const SOURCE_TIERS = Object.freeze([
  'emergency',
  'central',
  'regional',
  'state',
  'district',
]);

export const FRESHNESS_STATES = Object.freeze([
  'fresh',
  'aging',
  'stale',
  'unknown',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  emergency_directory: Object.freeze({ aging: 30, stale: 90 }),
  alert_portal: Object.freeze({ aging: 30, stale: 60 }),
  affected_area_notice: Object.freeze({ aging: 7, stale: 21 }),
  district_contact: Object.freeze({ aging: 14, stale: 45 }),
  pollution_board: Object.freeze({ aging: 45, stale: 90 }),
  state_sdma: Object.freeze({ aging: 45, stale: 90 }),
  safety_directorate: Object.freeze({ aging: 60, stale: 120 }),
  statutory_framework: Object.freeze({ aging: 120, stale: 240 }),
  grievance_portal: Object.freeze({ aging: 60, stale: 120 }),
});

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'broken_or_moved_url', labelKey: 'correction.catBrokenUrl' },
  { id: 'outdated_jurisdiction_or_contact', labelKey: 'correction.catOutdatedContact' },
  { id: 'withdrawn_or_superseded_notice', labelKey: 'correction.catWithdrawn' },
  { id: 'conflicting_official_update', labelKey: 'correction.catConflict' },
  { id: 'translation_or_plain_language_error', labelKey: 'correction.catTranslation' },
  { id: 'safety_scope_concern', labelKey: 'correction.catSafety' },
]);

export const HUB_VIEW_MODES = Object.freeze([
  'normal',
  'loading',
  'empty',
  'stale',
  'error',
  'unavailable-source',
]);

export const STATUTORY_EMERGENCY_SHORTCODES = Object.freeze([
  '112',
  '100',
  '101',
  '108',
  '102',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((toMs - fromMs) / 86_400_000);
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing source title.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!SOURCE_TIERS.includes(record.tier)) errors.push(`Invalid source tier: ${record.tier}`);
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${record.verificationStatus}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${record.lastVerifiedDate}`);
  }
  if (record.publicationDate !== null && !isValidIsoDate(record.publicationDate)) {
    errors.push(`Invalid publicationDate: ${record.publicationDate}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateAdvisoryRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Advisory record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing advisory id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing advisory title.');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!ADVISORY_STATUSES.includes(record.status)) {
    errors.push(`Invalid advisory status: ${record.status}`);
  }
  if (!isValidIsoDate(record.issuedDate)) {
    errors.push(`Invalid issuedDate: ${record.issuedDate}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${record.lastVerifiedDate}`);
  }
  if (record.status === 'withdrawn' && !isValidIsoDate(record.withdrawnDate)) {
    errors.push('Withdrawn advisories must record a valid withdrawnDate.');
  }
  if (record.status === 'conflicting') {
    if (!Array.isArray(record.conflictingUpdates) || record.conflictingUpdates.length < 2) {
      errors.push('Conflicting advisories must include at least two dated updates.');
    }
  }
  if (typeof record.isIllustrative !== 'boolean') {
    errors.push('Advisory must explicitly declare isIllustrative boolean.');
  }
  return { valid: errors.length === 0, errors };
}

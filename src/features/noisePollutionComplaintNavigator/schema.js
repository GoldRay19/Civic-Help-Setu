export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const FRESHNESS_MAX_AGE_DAYS = 180;

export const ALLOWED_OFFICIAL_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'unverified',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const ALLOWED_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const ALLOWED_CORRECTION_TYPES = Object.freeze([
  'outdated_url',
  'authority_change',
  'rule_version',
  'conflicting_guidance',
  'accessibility_issue',
  'privacy_concern',
]);

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) {
    return false;
  }
  return new Date(timestamp).toISOString().startsWith(value);
}

export function parseClockMinutes(value, allowMidnightEnd = false) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (allowMidnightEnd && trimmed === '24:00') return 1440;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidClockTime(value, allowMidnightEnd = false) {
  return parseClockMinutes(value, allowMidnightEnd) !== null;
}

export function isOfficialHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_OFFICIAL_SUFFIXES.some(
      (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!isNonEmptyString(record.id)) errors.push('Missing source id.');
  if (!isNonEmptyString(record.title)) errors.push('Missing source title.');
  if (!isNonEmptyString(record.authority)) errors.push('Missing authority name.');
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in or .nic.in URL without credentials.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!isNonEmptyString(record.geography)) errors.push('Missing geography.');
  if (!isNonEmptyString(record.ruleVersion)) errors.push('Missing ruleVersion.');
  if (!ALLOWED_TIERS.includes(record.tier)) {
    errors.push(`tier must be one of: ${ALLOWED_TIERS.join(', ')}.`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${ALLOWED_FRESHNESS_STATES.join(', ')}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`dataKind must be one of: ${ALLOWED_DATA_KINDS.join(', ')}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateWindowInput(input = {}) {
  const fieldErrors = {};
  const errors = [];

  const eventDate = typeof input.eventDate === 'string' ? input.eventDate.trim() : '';
  const startTime = typeof input.startTime === 'string' ? input.startTime.trim() : '';
  const endTime = typeof input.endTime === 'string' ? input.endTime.trim() : '';

  if (eventDate && !isValidIsoDate(eventDate)) {
    fieldErrors.eventDate = 'Enter a valid date in YYYY-MM-DD format.';
    errors.push(fieldErrors.eventDate);
  }
  if (!startTime || !isValidClockTime(startTime, false)) {
    fieldErrors.startTime = 'Enter a valid local start time (HH:MM, 00:00–23:59).';
    errors.push(fieldErrors.startTime);
  }
  if (endTime) {
    const startMin = parseClockMinutes(startTime, false);
    const endMin = parseClockMinutes(endTime, true);
    if (endMin === null) {
      fieldErrors.endTime = 'Enter a valid end time (HH:MM, or 24:00 for midnight).';
      errors.push(fieldErrors.endTime);
    } else if (startMin !== null && endMin === startMin) {
      fieldErrors.endTime = 'End time must differ from start time.';
      errors.push(fieldErrors.endTime);
    }
  }

  return { valid: errors.length === 0, errors, fieldErrors };
}

export function validateCorrectionReport(input = {}) {
  const fieldErrors = {};
  const errors = [];

  if (!ALLOWED_CORRECTION_TYPES.includes(input.issueType)) {
    fieldErrors.issueType = 'Select a valid correction issue type.';
    errors.push(fieldErrors.issueType);
  }

  const geography = typeof input.geography === 'string' ? input.geography.trim() : '';
  if (geography.length < 2 || geography.length > 120) {
    fieldErrors.geography = 'Enter the affected State, UT, district, or local body (2–120 characters).';
    errors.push(fieldErrors.geography);
  }

  const officialUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  if (officialUrl && !isOfficialHttpsUrl(officialUrl)) {
    fieldErrors.officialUrl = 'Optional URL must be an HTTPS .gov.in or .nic.in link without credentials.';
    errors.push(fieldErrors.officialUrl);
  }

  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 15 || summary.length > 1000) {
    fieldErrors.summary = 'Describe the correction clearly in 15–1000 characters without personal data.';
    errors.push(fieldErrors.summary);
  }

  return { valid: errors.length === 0, errors, fieldErrors };
}

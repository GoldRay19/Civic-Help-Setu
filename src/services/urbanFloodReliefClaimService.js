/**
 * Urban Flood Relief Claim and Household Damage Documentation Workflow
 * Issue #3814 | Level 3 Feature
 *
 * Pure, dependency-free domain service plus a deterministic in-memory workflow
 * store. It never sends data anywhere, never stores raw photos or credentials,
 * and never infers eligibility, deadlines, amounts or legal outcomes without a
 * current authoritative source that expressly states them.
 *
 * Main capabilities:
 *  - Jurisdiction-aware separation of emergency routes and recovery routes.
 *  - Source freshness, conflict detection and unknown/unavailable states.
 *  - Household damage inventory with photo-metadata stripping and duplicate checks.
 *  - Inspection timeline with official records vs private user milestones.
 *  - Private-by-default community observations with explicit share + moderation.
 *  - Human review queue for corrections, conflicts and outdated entries.
 *  - Downloadable chronology, audit history, multilingual copy, accessibility
 *    descriptors and low-bandwidth compaction.
 */

import {
  ACCESSIBILITY_GUIDANCE,
  DAMAGE_CATEGORIES,
  DAMAGE_SEVERITIES,
  EMERGENCY_ROUTES,
  ERROR_STATES,
  FIXTURES,
  GLOSSARY,
  INSPECTION_TIMELINE_GUIDE,
  INSPECTION_TIMELINE_KINDS,
  JURISDICTIONS,
  LOCALE_META,
  MESSAGES,
  MODULE_METADATA,
  OBSERVATION_STATUS,
  OFFICIAL_RELIEF_LINKS,
  ORIGIN,
  ORIGIN_LABELS,
  PHOTO_MEDIA_TYPES,
  PLAIN_LANGUAGE_STEPS,
  RECOVERY_ROUTES,
  REVIEWER_ROLES,
  REVIEW_QUEUE_STATUS,
  REVIEW_REASONS,
  ROLES,
  ROLE_CHECKLISTS,
  ROUTE_TYPES,
  SCHEMA_VERSION,
  SERVICE_CATEGORIES,
  SOURCE_STATUS,
  SOURCE_STATUS_LABELS,
  SUPPORTED_LOCALES,
  TRANSLATION_KEYS,
  VISIBILITY,
} from '../data/urbanFloodReliefClaimData.js';

export const DEFAULT_NOW = '2026-12-19T00:00:00.000Z';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const MAX_PHOTOS_PER_ITEM = 12;
export const MAX_FREE_TEXT_LENGTH = 600;

export const ERROR_CODES = Object.freeze({
  INCOMPLETE_RECORD: 'incomplete_record',
  DUPLICATE_REPORT: 'duplicate_report',
  SENSITIVE_DATA: 'sensitive_data',
  RAW_IMAGE_NOT_STORED: 'raw_image_not_stored',
  UNKNOWN_JURISDICTION: 'unknown_jurisdiction',
  PERMISSION_DENIED: 'permission_denied',
  MODERATION_REQUIRED: 'moderation_required',
  NOT_FOUND: 'not_found',
  INVALID_EXPORT_FORMAT: 'invalid_export_format',
});

export class UrbanFloodReliefError extends Error {
  constructor(code, messageKey, details) {
    super(messageKey || code);
    this.name = 'UrbanFloodReliefError';
    this.code = code;
    this.messageKey = messageKey || 'error.generic';
    if (details !== undefined) this.details = details;
  }
}

export function getErrorState(code) {
  const found = ERROR_STATES.find((item) => item.code === code);
  return found ? { ...found } : { code, messageKey: 'error.generic', description: 'Unexpected workflow error.' };
}

/* ------------------------------------------------------------------------- */
/* Date and text helpers                                                      */
/* ------------------------------------------------------------------------- */

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/;

/** Returns true when `value` is a real YYYY-MM-DD calendar date. */
export function isValidDateOnly(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Extracts a validated YYYY-MM-DD date from a date or ISO timestamp string. */
export function toDateOnly(value) {
  if (typeof value !== 'string') return null;
  const match = DATE_ONLY_RE.exec(value.trim());
  if (!match) return null;
  const candidate = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidDateOnly(candidate)) return null;
  // If a time component exists, verify it is parseable.
  if (value.trim().length > 10) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
  }
  return candidate;
}

/** Normalises any valid date or ISO timestamp into an ISO-8601 UTC string. */
export function normalizeTimestamp(value, fallback = DEFAULT_NOW) {
  if (value === undefined || value === null) {
    return normalizeTimestamp(fallback, DEFAULT_NOW);
  }
  if (typeof value !== 'string') {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.invalidDate', { field: 'timestamp' });
  }
  const trimmed = value.trim();
  if (isValidDateOnly(trimmed)) return `${trimmed}T00:00:00.000Z`;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.invalidDate', { field: 'timestamp' });
  }
  return parsed.toISOString();
}

function resolveNow(now, defaultNow) {
  const iso = normalizeTimestamp(now === undefined ? defaultNow : now, DEFAULT_NOW);
  return { nowIso: iso, today: iso.slice(0, 10) };
}

function daysBetweenDates(fromDateOnly, toDateOnlyValue) {
  const from = Date.parse(`${fromDateOnly}T00:00:00.000Z`);
  const to = Date.parse(`${toDateOnlyValue}T00:00:00.000Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return null;
  return Math.floor((to - from) / 86400000);
}

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeForFingerprint(value) {
  return normalizeKey(value).replace(/\s+/g, ' ');
}

function clone(value) {
  if (value === undefined || value === null) return value;
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

function requireText(value, field, options = {}) {
  const { required = true, min = 1, max = MAX_FREE_TEXT_LENGTH, label } = options;
  if (value === undefined || value === null || value === '') {
    if (!required) return '';
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${label || field} is required.` },
    });
  }
  if (typeof value !== 'string') {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${label || field} must be text.` },
    });
  }
  const trimmed = value.trim();
  if (required && trimmed.length < min) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${label || field} is required and must be at least ${min} characters.` },
    });
  }
  if (!required && trimmed.length === 0) return '';
  if (trimmed.length > max) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${label || field} must be ${max} characters or fewer.` },
    });
  }
  return trimmed;
}

function requireDate(value, field, options = {}) {
  const { required = true, nowIso, label, allowFuture = false } = options;
  if (value === undefined || value === null || value === '') {
    if (!required) return null;
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${label || field} is required.` },
    });
  }
  const dateOnly = toDateOnly(value);
  if (!dateOnly) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.invalidDate', {
      field,
      fields: { [field]: `${label || field} must be a real date in YYYY-MM-DD form.` },
    });
  }
  const today = nowIso.slice(0, 10);
  if (!allowFuture && dateOnly > today) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.futureDate', {
      field,
      fields: { [field]: `${label || field} cannot be in the future.` },
    });
  }
  return dateOnly;
}

/* ------------------------------------------------------------------------- */
/* Privacy: sensitive identifiers, credentials and raw image data             */
/* ------------------------------------------------------------------------- */

export const SENSITIVE_TYPES = Object.freeze({
  AADHAAR: 'aadhaar',
  PAN: 'pan',
  PHONE: 'phone',
  EMAIL: 'email',
  FINANCIAL: 'financial',
  CREDENTIAL: 'credential',
  IDENTITY_DOCUMENT: 'identity_document',
  ADDRESS_DETAIL: 'address_detail',
});

const TEXT_SENSITIVE_PATTERNS = Object.freeze([
  { type: SENSITIVE_TYPES.EMAIL, regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { type: SENSITIVE_TYPES.AADHAAR, regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { type: SENSITIVE_TYPES.PAN, regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { type: SENSITIVE_TYPES.PHONE, regex: /(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/g },
  { type: SENSITIVE_TYPES.PHONE, regex: /\b[6-9]\d{4}[\s-]\d{5}\b/g },
  { type: SENSITIVE_TYPES.FINANCIAL, regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi },
  {
    type: SENSITIVE_TYPES.FINANCIAL,
    regex: /\b(?:account|acct|a\/c|khata)\s*(?:no\.?|number|#)?\s*[:#-]?\s*\d{9,18}\b/gi,
  },
  { type: SENSITIVE_TYPES.FINANCIAL, regex: /\b\d{11,18}\b/g },
  {
    type: SENSITIVE_TYPES.CREDENTIAL,
    regex: /\b(?:otp|password|passcode|cvv|pin)\b\s*(?:is|[:=#-]\s*|\s+)\s*[A-Za-z0-9@#$%^&*!._-]{3,}/gi,
  },
  { type: SENSITIVE_TYPES.CREDENTIAL, regex: /\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*/g },
  { type: SENSITIVE_TYPES.CREDENTIAL, regex: /\b(?:sk|pk|api[_-]?key)[_-][A-Za-z0-9]{12,}\b/gi },
  { type: SENSITIVE_TYPES.IDENTITY_DOCUMENT, regex: /\b[A-Z]{3}\d{7}\b/g },
  { type: SENSITIVE_TYPES.IDENTITY_DOCUMENT, regex: /\b[A-Z]{2}\d{2}\s?\d{11}\b/g },
  {
    type: SENSITIVE_TYPES.ADDRESS_DETAIL,
    regex: /\b(?:house|flat|door|plot)\s*(?:no\.?|number|#)\s*[:.#-]?\s*[A-Za-z0-9/-]{1,10}\b/gi,
  },
]);

const FORBIDDEN_KEY_TYPES = Object.freeze({
  aadhaar: SENSITIVE_TYPES.AADHAAR,
  aadhar: SENSITIVE_TYPES.AADHAAR,
  aadharnumber: SENSITIVE_TYPES.AADHAAR,
  aadhaarnumber: SENSITIVE_TYPES.AADHAAR,
  uid: SENSITIVE_TYPES.AADHAAR,
  pan: SENSITIVE_TYPES.PAN,
  pannumber: SENSITIVE_TYPES.PAN,
  pancard: SENSITIVE_TYPES.PAN,
  phone: SENSITIVE_TYPES.PHONE,
  phonenumber: SENSITIVE_TYPES.PHONE,
  mobile: SENSITIVE_TYPES.PHONE,
  mobilenumber: SENSITIVE_TYPES.PHONE,
  contactnumber: SENSITIVE_TYPES.PHONE,
  whatsapp: SENSITIVE_TYPES.PHONE,
  email: SENSITIVE_TYPES.EMAIL,
  emailaddress: SENSITIVE_TYPES.EMAIL,
  password: SENSITIVE_TYPES.CREDENTIAL,
  passcode: SENSITIVE_TYPES.CREDENTIAL,
  otp: SENSITIVE_TYPES.CREDENTIAL,
  cvv: SENSITIVE_TYPES.CREDENTIAL,
  pin: SENSITIVE_TYPES.CREDENTIAL,
  token: SENSITIVE_TYPES.CREDENTIAL,
  accesstoken: SENSITIVE_TYPES.CREDENTIAL,
  bankaccount: SENSITIVE_TYPES.FINANCIAL,
  bankaccountnumber: SENSITIVE_TYPES.FINANCIAL,
  accountnumber: SENSITIVE_TYPES.FINANCIAL,
  ifsc: SENSITIVE_TYPES.FINANCIAL,
  ifsccode: SENSITIVE_TYPES.FINANCIAL,
  upi: SENSITIVE_TYPES.FINANCIAL,
  upiid: SENSITIVE_TYPES.FINANCIAL,
});

/** Finds sensitive identifier types in free text without echoing the values. */
export function detectSensitiveText(text) {
  if (typeof text !== 'string' || text.length === 0) return [];
  const found = new Set();
  for (const { type, regex } of TEXT_SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(text)) found.add(type);
    regex.lastIndex = 0;
  }
  return Array.from(found);
}

/** Replaces sensitive identifiers in free text with a neutral marker. */
export function redactSensitiveText(text) {
  if (typeof text !== 'string' || text.length === 0) return '';
  let output = text;
  for (const { regex } of TEXT_SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    output = output.replace(regex, '[redacted]');
  }
  return output;
}

function forbiddenKeyType(key) {
  const normalized = String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return FORBIDDEN_KEY_TYPES[normalized] || null;
}

/** Throws when any forbidden personal-data key is present at the top level. */
export function assertNoForbiddenKeys(input, allowedKeys = []) {
  if (!isPlainObject(input)) return;
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(input)) {
    if (allowed.has(key)) continue;
    const type = forbiddenKeyType(key);
    if (type) {
      throw new UrbanFloodReliefError(ERROR_CODES.SENSITIVE_DATA, 'error.sensitive', {
        types: [type],
        field: key,
      });
    }
  }
}

/** Scans named free-text fields and throws without echoing sensitive values. */
export function assertNoSensitiveText(fields, options = {}) {
  const types = new Set();
  const fieldNames = [];
  for (const [field, value] of Object.entries(fields || {})) {
    if (typeof value !== 'string') continue;
    if (options.skipEmpty && value.trim() === '') continue;
    const found = detectSensitiveText(value);
    if (found.length > 0) {
      fieldNames.push(field);
      for (const type of found) types.add(type);
    }
  }
  if (types.size > 0) {
    throw new UrbanFloodReliefError(ERROR_CODES.SENSITIVE_DATA, 'error.sensitive', {
      types: Array.from(types),
      fields: fieldNames,
    });
  }
}

/** Recursively finds sensitive keys/values. Returns safe findings, never raw values. */
export function detectSensitiveData(value, path = '$') {
  const findings = [];
  if (typeof value === 'string') {
    for (const type of detectSensitiveText(value)) findings.push({ type, path });
    return findings;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => findings.push(...detectSensitiveData(item, `${path}[${index}]`)));
    return findings;
  }
  if (isPlainObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      const keyType = forbiddenKeyType(key);
      if (keyType) findings.push({ type: keyType, path: `${path}.${key}` });
      findings.push(...detectSensitiveData(child, `${path}.${key}`));
    }
  }
  return findings;
}

/* ------------------------------------------------------------------------- */
/* Photo metadata privacy                                                     */
/* ------------------------------------------------------------------------- */

const RAW_IMAGE_KEYS = new Set([
  'dataurl',
  'datauri',
  'data',
  'base64',
  'bytes',
  'binary',
  'buffer',
  'arraybuffer',
  'blob',
  'file',
  'imagedata',
  'raw',
  'rawdata',
  'contents',
  'imagebytes',
]);

const PHOTO_ALLOWED_KEYS = new Set(['caption', 'capturedOn', 'mediaType']);

function looksLikeRawImage(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    /^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed) ||
    /^data:application\/octet-stream;base64,/i.test(trimmed) ||
    /^iVBORw0KGgo/.test(trimmed) ||
    /^\/9j\//.test(trimmed) ||
    /^R0lGOD/.test(trimmed)
  );
}

/**
 * Keeps only safe photo details: caption, date (time removed) and media type.
 * Raw image bytes/data URLs are refused. GPS, device, serial, EXIF, face and
 * file-name metadata are dropped and only their field names are reported.
 */
export function stripPhotoMetadata(photo, options = {}) {
  const { nowIso } = options;
  if (!isPlainObject(photo)) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { photo: 'Photo details must be an object.' },
    });
  }
  for (const [key, value] of Object.entries(photo)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (RAW_IMAGE_KEYS.has(normalizedKey) || looksLikeRawImage(value)) {
      throw new UrbanFloodReliefError(ERROR_CODES.RAW_IMAGE_NOT_STORED, 'error.rawImage', { field: key });
    }
    if (typeof value === 'string' && looksLikeRawImage(value)) {
      throw new UrbanFloodReliefError(ERROR_CODES.RAW_IMAGE_NOT_STORED, 'error.rawImage', { field: key });
    }
  }

  const previousStrippedFields = Array.isArray(photo.strippedFields)
    ? photo.strippedFields.filter((field) => typeof field === 'string')
    : [];
  const newlyStrippedFields = Object.keys(photo)
    .filter(
      (key) =>
        !PHOTO_ALLOWED_KEYS.has(key) && key !== 'metadataStripped' && key !== 'strippedFields'
    )
    .sort();
  const strippedFields = Array.from(new Set([...previousStrippedFields, ...newlyStrippedFields])).sort();

  const caption = requireText(photo.caption, 'photo.caption', {
    required: false,
    max: 160,
    label: 'Photo caption',
  });
  if (caption) {
    assertNoSensitiveText({ 'photo.caption': caption });
  }

  const mediaType = requireText(photo.mediaType, 'photo.mediaType', {
    required: true,
    max: 10,
    label: 'Photo file type',
  }).toLowerCase();
  if (!PHOTO_MEDIA_TYPES.includes(mediaType)) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { 'photo.mediaType': `File type must be one of: ${PHOTO_MEDIA_TYPES.join(', ')}.` },
    });
  }

  const capturedOn = photo.capturedOn
    ? requireDate(photo.capturedOn, 'photo.capturedOn', {
        required: false,
        nowIso,
        label: 'Photo date',
      })
    : null;

  return {
    caption,
    capturedOn,
    mediaType,
    metadataStripped: strippedFields.length > 0 || photo.metadataStripped === true,
    strippedFields,
  };
}

/* ------------------------------------------------------------------------- */
/* Multilingual copy and accessibility                                        */
/* ------------------------------------------------------------------------- */

export function normalizeLocale(locale) {
  const raw = String(locale || '').trim().toLowerCase();
  if (SUPPORTED_LOCALES.includes(raw)) return raw;
  const base = raw.split('-')[0];
  return SUPPORTED_LOCALES.includes(base) ? base : 'en';
}

/**
 * Resolves a message key with locale fallback to English. Accepts an optional
 * partial catalog so fallback behaviour can be verified for new content.
 */
export function resolveMessage(key, locale, catalog = MESSAGES) {
  const normalized = normalizeLocale(locale);
  const source = catalog && typeof catalog === 'object' ? catalog : MESSAGES;
  const localeCatalog = source[normalized] || {};
  const englishCatalog = source.en || MESSAGES.en;
  if (typeof localeCatalog[key] === 'string') {
    return { text: localeCatalog[key], localeUsed: normalized, fallback: false, key };
  }
  if (typeof englishCatalog[key] === 'string') {
    return { text: englishCatalog[key], localeUsed: 'en', fallback: normalized !== 'en', key };
  }
  return { text: key, localeUsed: 'en', fallback: true, key, missing: true };
}

/** Translates a message key, safely substituting `{name}` placeholders. */
export function translate(key, locale = 'en', vars = {}) {
  const resolved = resolveMessage(key, locale);
  let text = resolved.text;
  for (const [name, value] of Object.entries(vars || {})) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

export function getLocaleMeta(locale) {
  return { ...(LOCALE_META[normalizeLocale(locale)] || LOCALE_META.en) };
}

export function getLocalizedStepKeys(routeType) {
  if (routeType === ROUTE_TYPES.EMERGENCY) return [...PLAIN_LANGUAGE_STEPS.emergency];
  if (routeType === ROUTE_TYPES.RECOVERY) return [...PLAIN_LANGUAGE_STEPS.recovery];
  return [];
}

export function getLocalizedSteps(routeType, locale = 'en') {
  return getLocalizedStepKeys(routeType).map((key) => ({
    key,
    text: translate(key, locale),
  }));
}

export function getStatusLabel(status, locale = 'en') {
  const key = `status.${status}`;
  const resolved = resolveMessage(key, locale);
  return resolved.missing ? SOURCE_STATUS_LABELS[status] || status : resolved.text;
}

export function getOriginLabel(origin, locale = 'en') {
  if (origin === ORIGIN.OFFICIAL) return translate('origin.official', locale);
  if (origin === ORIGIN.COMMUNITY) return translate('origin.community', locale);
  return translate('origin.user', locale);
}

export function getLocalizedGlossary(locale = 'en') {
  // Glossary terms are authoritative plain-language definitions kept in English
  // with their stable ids; the surrounding UI labels are localized.
  return GLOSSARY.map((item) => ({ ...item }));
}

export function getAccessibilityLabels(locale = 'en') {
  const l = normalizeLocale(locale);
  return {
    locale: l,
    dir: getLocaleMeta(l).dir,
    skipLink: ACCESSIBILITY_GUIDANCE.keyboard.skipLink,
    landmarks: ACCESSIBILITY_GUIDANCE.landmarks.map((item) => ({ ...item })),
    labels: {
      jurisdiction: translate('nav.jurisdiction', l),
      language: translate('nav.language', l),
      lowBandwidth: translate('nav.lowBandwidth', l),
      emergencyRoute: translate('nav.emergency', l),
      recoveryRoute: translate('nav.recovery', l),
      officialLinks: translate('nav.officialLinks', l),
      damageInventory: translate('nav.damageInventory', l),
      timeline: translate('nav.timeline', l),
      community: translate('nav.community', l),
      reviewQueue: translate('nav.reviewQueue', l),
      checklists: translate('nav.checklists', l),
      glossary: translate('nav.glossary', l),
      exportChronology: translate('action.exportChronology', l),
      statusCurrent: translate('status.current', l),
      statusUnknown: translate('status.unknown', l),
      statusStale: translate('status.stale', l),
      statusConflicting: translate('status.conflicting', l),
      privateNotice: translate('app.privateNotice', l),
    },
    keyboard: { ...ACCESSIBILITY_GUIDANCE.keyboard },
    screenReader: {
      liveStatus: ACCESSIBILITY_GUIDANCE.screenReader.liveStatus,
      errors: ACCESSIBILITY_GUIDANCE.screenReader.errors,
      labels: { ...ACCESSIBILITY_GUIDANCE.screenReader.labels },
    },
    reducedMotion: ACCESSIBILITY_GUIDANCE.reducedMotion,
    contrast: ACCESSIBILITY_GUIDANCE.contrast,
    roleChecklists: getLocalizedChecklists(l),
  };
}

export function getLocalizedChecklists(locale = 'en') {
  const l = normalizeLocale(locale);
  return Object.values(ROLE_CHECKLISTS).map((checklist) => ({
    id: checklist.id,
    title: translate(checklist.titleKey, l),
    items: checklist.items.map((item) => ({ id: item.id, label: item.label })),
  }));
}

export function getGlossaryTerm(id) {
  const term = GLOSSARY.find((item) => item.id === id);
  return term ? { ...term } : null;
}

export function getModuleGuide(locale = 'en') {
  const l = normalizeLocale(locale);
  return {
    metadata: clone(MODULE_METADATA),
    locale: l,
    localeMeta: getLocaleMeta(l),
    title: translate('app.title', l),
    disclaimer: translate('app.disclaimer', l),
    privateNotice: translate('app.privateNotice', l),
    unknownNotice: translate('app.unknownNotice', l),
    privacy: {
      photoNote: translate('privacy.photoNote', l),
      noPiiNote: translate('privacy.noPiiNote', l),
    },
    timelineGuide: { ...INSPECTION_TIMELINE_GUIDE },
    damageCategories: DAMAGE_CATEGORIES.map((item) => ({ ...item })),
    damageSeverities: DAMAGE_SEVERITIES.map((item) => ({ ...item })),
    inspectionTimelineKinds: INSPECTION_TIMELINE_KINDS.map((item) => ({ ...item })),
    glossary: getLocalizedGlossary(l),
    checklists: getLocalizedChecklists(l),
    steps: {
      emergency: getLocalizedSteps(ROUTE_TYPES.EMERGENCY, l),
      recovery: getLocalizedSteps(ROUTE_TYPES.RECOVERY, l),
    },
    accessibility: getAccessibilityLabels(l),
    availableTranslationKeys: [...TRANSLATION_KEYS],
    errorStates: ERROR_STATES.map((item) => ({ ...item })),
  };
}

/* ------------------------------------------------------------------------- */
/* Jurisdictions and authoritative source evaluation                         */
/* ------------------------------------------------------------------------- */

export function listJurisdictions() {
  return JURISDICTIONS.map((item) => clone(item));
}

export function findJurisdiction(query) {
  if (typeof query !== 'string') return null;
  const needle = normalizeKey(query);
  if (!needle) return null;
  const found = JURISDICTIONS.find(
    (item) =>
      normalizeKey(item.id) === needle ||
      normalizeKey(item.name) === needle ||
      (Array.isArray(item.aliases) && item.aliases.some((alias) => normalizeKey(alias) === needle))
  );
  return found ? clone(found) : null;
}

/** Resolves a jurisdiction and never invents guidance for an unknown one. */
export function resolveJurisdiction(query) {
  const requested = typeof query === 'string' ? query.trim() : '';
  const jurisdiction = findJurisdiction(requested);
  if (jurisdiction) {
    return {
      status: 'verified',
      jurisdiction,
      requested,
      messageKey: null,
    };
  }
  return {
    status: 'unknown',
    jurisdiction: null,
    requested,
    messageKey: 'error.unknownJurisdiction',
  };
}

function matchesJurisdiction(source, jurisdictionId) {
  if (!jurisdictionId) return true;
  if (source.jurisdictionId === jurisdictionId) return true;
  if (Array.isArray(source.jurisdictionIds) && source.jurisdictionIds.includes(jurisdictionId)) return true;
  return source.jurisdictionId === 'IN';
}

function matchesServiceCategory(source, serviceCategory) {
  if (!serviceCategory) return true;
  if (source.serviceCategory === serviceCategory) return true;
  return Array.isArray(source.relatedServiceCategories) && source.relatedServiceCategories.includes(serviceCategory);
}

function makeFreshness(status, reasons, daysSinceVerification, evaluatedOn) {
  return {
    status,
    label: SOURCE_STATUS_LABELS[status],
    messageKey: `status.${status}`,
    isCurrent: status === SOURCE_STATUS.CURRENT,
    usableAsCurrent: status === SOURCE_STATUS.CURRENT,
    requiresWarning: status !== SOURCE_STATUS.CURRENT,
    reasons: reasons.length > 0 ? reasons : [`status_${status}`],
    daysSinceVerification: daysSinceVerification ?? null,
    evaluatedOn,
  };
}

/**
 * Evaluates a single source record. Only `current` sources may support
 * authoritative facts. Stale, expired, upcoming, unavailable, conflicting,
 * unknown and incomplete sources stay clearly labelled and are never inferred.
 */
export function evaluateSourceFreshness(source, options = {}) {
  const { nowIso, today } = resolveNow(options.now, DEFAULT_NOW);

  if (!isPlainObject(source)) {
    return makeFreshness(SOURCE_STATUS.INVALID, ['missing_source'], null, today);
  }
  if (source.availability === 'unavailable') {
    return makeFreshness(SOURCE_STATUS.UNAVAILABLE, ['source_unavailable'], null, today);
  }
  if (source.availability === 'unknown') {
    return makeFreshness(SOURCE_STATUS.UNKNOWN, ['source_unknown'], null, today);
  }
  if (source.status === SOURCE_STATUS.CONFLICTING) {
    return makeFreshness(SOURCE_STATUS.CONFLICTING, ['explicit_conflict'], null, today);
  }

  const invalidReasons = [];
  if (typeof source.title !== 'string' || source.title.trim() === '') invalidReasons.push('missing_title');
  if (typeof source.publisher !== 'string' || source.publisher.trim() === '') invalidReasons.push('missing_publisher');
  if (!isHttpsUrl(source.url)) invalidReasons.push('invalid_url');
  if (typeof source.jurisdictionId !== 'string' || source.jurisdictionId.trim() === '') {
    invalidReasons.push('missing_jurisdiction');
  }
  if (typeof source.serviceCategory !== 'string' || source.serviceCategory.trim() === '') {
    invalidReasons.push('missing_service_category');
  }

  const requiredDates = ['publicationDate', 'effectiveFrom', 'verifiedAt'];
  const missingDates = [];
  const invalidDateReasons = [];
  for (const field of requiredDates) {
    const value = source[field];
    if (value === undefined || value === null || value === '') {
      missingDates.push(`missing_${field}`);
      continue;
    }
    if (!toDateOnly(value)) invalidDateReasons.push(`invalid_${field}`);
  }
  if (source.effectiveTo !== undefined && source.effectiveTo !== null && source.effectiveTo !== '') {
    if (!toDateOnly(source.effectiveTo)) invalidDateReasons.push('invalid_effectiveTo');
  }

  invalidReasons.push(...invalidDateReasons);
  if (invalidReasons.length > 0) {
    return makeFreshness(SOURCE_STATUS.INVALID, invalidReasons, null, today);
  }
  if (missingDates.length > 0) {
    return makeFreshness(SOURCE_STATUS.UNKNOWN, missingDates, null, today);
  }

  const publicationDate = toDateOnly(source.publicationDate);
  const effectiveFrom = toDateOnly(source.effectiveFrom);
  const effectiveTo = source.effectiveTo ? toDateOnly(source.effectiveTo) : null;
  const verifiedAt = toDateOnly(source.verifiedAt);

  const dateReasons = [];
  if (publicationDate > today) dateReasons.push('publication_in_future');
  if (verifiedAt > today) dateReasons.push('verification_in_future');
  if (effectiveTo && effectiveFrom > effectiveTo) dateReasons.push('effective_range_invalid');
  if (publicationDate > effectiveFrom && !effectiveTo) dateReasons.push('published_after_effective_start');
  if (dateReasons.length > 0) {
    return makeFreshness(SOURCE_STATUS.INVALID, dateReasons, null, today);
  }

  const daysSinceVerification = daysBetweenDates(verifiedAt, today);

  if (effectiveFrom > today) {
    return makeFreshness(SOURCE_STATUS.UPCOMING, ['effective_date_in_future'], daysSinceVerification, today);
  }
  if (effectiveTo && effectiveTo < today) {
    return makeFreshness(SOURCE_STATUS.EXPIRED, ['effective_period_ended'], daysSinceVerification, today);
  }
  if (daysSinceVerification > STALE_AFTER_DAYS) {
    return makeFreshness(SOURCE_STATUS.STALE, ['verification_older_than_180_days'], daysSinceVerification, today);
  }
  if (daysSinceVerification > AGING_AFTER_DAYS) {
    return makeFreshness(SOURCE_STATUS.AGING, ['verification_older_than_90_days'], daysSinceVerification, today);
  }
  return makeFreshness(SOURCE_STATUS.CURRENT, ['verified_within_90_days'], daysSinceVerification, today);
}

function sourceStatement(source) {
  if (typeof source.statement === 'string' && source.statement.trim() !== '') {
    return normalizeForFingerprint(source.statement);
  }
  if (isPlainObject(source.authoritativeFields) && Object.keys(source.authoritativeFields).length > 0) {
    return JSON.stringify(source.authoritativeFields);
  }
  return normalizeForFingerprint(source.description || source.title || '');
}

/**
 * Evaluates a collection of sources and marks active conflicts. Conflicting
 * entries are never treated as current, even if their dates look fresh.
 */
export function evaluateSources(sources, options = {}) {
  const list = Array.isArray(sources) ? sources : [];
  const entries = list.map((source, index) => {
    const base = evaluateSourceFreshness(source, options);
    const id = isPlainObject(source) && typeof source.id === 'string' ? source.id : `source-${index + 1}`;
    return {
      ...base,
      id,
      source,
      conflict: base.status === SOURCE_STATUS.CONFLICTING,
      conflictingWith: [],
    };
  });

  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  const groups = new Map();
  for (const entry of entries) {
    const group = entry.source && typeof entry.source.conflictGroup === 'string' ? entry.source.conflictGroup : '';
    if (!group) continue;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(entry);
  }

  const markConflict = (ids) => {
    const uniqueIds = Array.from(new Set(ids)).sort();
    for (const id of uniqueIds) {
      const entry = byId.get(id);
      if (!entry) continue;
      entry.conflict = true;
      entry.conflictingWith = uniqueIds.filter((other) => other !== id);
    }
  };

  for (const groupEntries of groups.values()) {
    const active = groupEntries.filter(
      (entry) => entry.status === SOURCE_STATUS.CURRENT || entry.status === SOURCE_STATUS.AGING
    );
    if (active.length < 2) continue;
    const statements = new Set(active.map((entry) => sourceStatement(entry.source)));
    if (statements.size >= 2) markConflict(active.map((entry) => entry.id));
  }

  for (const entry of entries) {
    const listed = entry.source && Array.isArray(entry.source.conflictsWith) ? entry.source.conflictsWith : [];
    for (const otherId of listed) {
      const other = byId.get(otherId);
      if (!other) continue;
      const entryActive = entry.status === SOURCE_STATUS.CURRENT || entry.status === SOURCE_STATUS.AGING;
      const otherActive = other.status === SOURCE_STATUS.CURRENT || other.status === SOURCE_STATUS.AGING;
      if (entryActive && otherActive) markConflict([entry.id, other.id]);
    }
  }

  return entries.map((entry) => {
    if (!entry.conflict) return entry;
    const conflictingWith = entry.conflictingWith.length > 0 ? entry.conflictingWith : [entry.id];
    return {
      ...entry,
      ...makeFreshness(
        SOURCE_STATUS.CONFLICTING,
        ['conflicting_sources'],
        entry.daysSinceVerification,
        entry.evaluatedOn
      ),
      conflict: true,
      conflictingWith,
    };
  });
}

/**
 * Resolves one factual field strictly from current authoritative sources.
 * Without a current source that expressly states the field, value is null and
 * the status is unknown / stale / expired / unavailable / conflicting.
 */
export function resolveFact(options = {}) {
  const {
    sources = [],
    field,
    jurisdictionId,
    serviceCategory,
    now = DEFAULT_NOW,
  } = options;
  const { today } = resolveNow(now, DEFAULT_NOW);
  const base = {
    field: field || null,
    value: null,
    sourceId: null,
    sourceUrl: null,
    publicationDate: null,
    effectiveFrom: null,
    effectiveTo: null,
    verifiedAt: null,
    inferred: false,
    evaluatedOn: today,
  };

  if (typeof field !== 'string' || field.trim() === '') {
    return {
      ...base,
      status: SOURCE_STATUS.INVALID,
      label: SOURCE_STATUS_LABELS[SOURCE_STATUS.INVALID],
      messageKey: `status.${SOURCE_STATUS.INVALID}`,
      reason: 'field_required',
    };
  }

  const matchingSources = (Array.isArray(sources) ? sources : []).filter(
    (source) =>
      isPlainObject(source) &&
      matchesJurisdiction(source, jurisdictionId) &&
      matchesServiceCategory(source, serviceCategory)
  );
  if (matchingSources.length === 0) {
    return {
      ...base,
      field,
      status: SOURCE_STATUS.UNKNOWN,
      label: SOURCE_STATUS_LABELS[SOURCE_STATUS.UNKNOWN],
      messageKey: `status.${SOURCE_STATUS.UNKNOWN}`,
      reason: 'no_matching_source',
    };
  }

  const evaluated = evaluateSources(matchingSources, { now });
  const conflicts = evaluated.filter((entry) => entry.status === SOURCE_STATUS.CONFLICTING);
  if (conflicts.length > 0) {
    return {
      ...base,
      field,
      status: SOURCE_STATUS.CONFLICTING,
      label: SOURCE_STATUS_LABELS[SOURCE_STATUS.CONFLICTING],
      messageKey: `status.${SOURCE_STATUS.CONFLICTING}`,
      reason: 'conflicting_sources',
      conflictingSourceIds: conflicts.map((entry) => entry.id).sort(),
    };
  }

  const currentEntries = evaluated.filter((entry) => entry.status === SOURCE_STATUS.CURRENT);
  if (currentEntries.length > 0) {
    const withField = currentEntries.filter(
      (entry) =>
        isPlainObject(entry.source.authoritativeFields) &&
        Object.prototype.hasOwnProperty.call(entry.source.authoritativeFields, field) &&
        entry.source.authoritativeFields[field] !== null &&
        entry.source.authoritativeFields[field] !== undefined &&
        entry.source.authoritativeFields[field] !== ''
    );
    if (withField.length === 0) {
      return {
        ...base,
        field,
        status: SOURCE_STATUS.UNKNOWN,
        label: SOURCE_STATUS_LABELS[SOURCE_STATUS.UNKNOWN],
        messageKey: `status.${SOURCE_STATUS.UNKNOWN}`,
        reason: 'not_stated_in_current_source',
        currentSourceIds: currentEntries.map((entry) => entry.id).sort(),
      };
    }
    const distinct = new Map();
    for (const entry of withField) {
      const serialized = JSON.stringify(entry.source.authoritativeFields[field]);
      if (!distinct.has(serialized)) distinct.set(serialized, entry);
    }
    if (distinct.size > 1) {
      return {
        ...base,
        field,
        status: SOURCE_STATUS.CONFLICTING,
        label: SOURCE_STATUS_LABELS[SOURCE_STATUS.CONFLICTING],
        messageKey: `status.${SOURCE_STATUS.CONFLICTING}`,
        reason: 'conflicting_field_values',
        conflictingSourceIds: withField.map((entry) => entry.id).sort(),
      };
    }
    const chosen = withField[0];
    return {
      ...base,
      field,
      value: clone(chosen.source.authoritativeFields[field]),
      sourceId: chosen.id,
      sourceUrl: chosen.source.url,
      publicationDate: chosen.source.publicationDate,
      effectiveFrom: chosen.source.effectiveFrom,
      effectiveTo: chosen.source.effectiveTo ?? null,
      verifiedAt: chosen.source.verifiedAt,
      status: SOURCE_STATUS.CURRENT,
      label: SOURCE_STATUS_LABELS[SOURCE_STATUS.CURRENT],
      messageKey: `status.${SOURCE_STATUS.CURRENT}`,
      reason: 'stated_by_current_source',
      inferred: false,
    };
  }

  const priority = [
    SOURCE_STATUS.STALE,
    SOURCE_STATUS.EXPIRED,
    SOURCE_STATUS.UNAVAILABLE,
    SOURCE_STATUS.UPCOMING,
    SOURCE_STATUS.INVALID,
    SOURCE_STATUS.UNKNOWN,
    SOURCE_STATUS.AGING,
  ];
  const chosenStatus =
    priority.find((status) => evaluated.some((entry) => entry.status === status)) || SOURCE_STATUS.UNKNOWN;
  return {
    ...base,
    field,
    status: chosenStatus,
    label: SOURCE_STATUS_LABELS[chosenStatus],
    messageKey: `status.${chosenStatus}`,
    reason: 'no_current_authoritative_source',
    sourceIds: evaluated.filter((entry) => entry.status === chosenStatus).map((entry) => entry.id).sort(),
  };
}

export function resolveAuthoritativeFacts(options = {}) {
  const fields = Array.isArray(options.fields) ? options.fields : [];
  const result = {};
  for (const field of fields) {
    result[field] = resolveFact({ ...options, field });
  }
  return result;
}

/* ------------------------------------------------------------------------- */
/* Routes and official links                                                  */
/* ------------------------------------------------------------------------- */

function decorateRoute(route, now, locale) {
  const evaluationSource = {
    ...route.source,
    jurisdictionId: route.jurisdictionIds && route.jurisdictionIds[0] ? route.jurisdictionIds[0] : 'IN',
    serviceCategory: route.serviceCategory,
  };
  const freshness = evaluateSourceFreshness(evaluationSource, { now });
  const steps = getLocalizedSteps(route.routeType, locale).map((step) => step.text);
  return {
    ...clone(route),
    freshness,
    status: freshness.status,
    statusLabel: getStatusLabel(freshness.status, locale),
    originLabel: getOriginLabel(ORIGIN.OFFICIAL, locale),
    steps,
    isOfficial: true,
  };
}

function validateRouteType(routeType) {
  if (routeType === undefined || routeType === null) return null;
  if (routeType !== ROUTE_TYPES.EMERGENCY && routeType !== ROUTE_TYPES.RECOVERY) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { routeType: 'Route type must be emergency or recovery.' },
    });
  }
  return routeType;
}

/**
 * Builds the jurisdiction-aware route context. Emergency and recovery routes
 * are always returned in separate arrays and never mixed. Unknown jurisdictions
 * receive no routes and an explicit unknown warning.
 */
export function getRouteContext(jurisdictionQuery, options = {}) {
  const { now = DEFAULT_NOW, routeType, locale = 'en' } = options;
  const selectedType = validateRouteType(routeType);
  const l = normalizeLocale(locale);
  const resolved = resolveJurisdiction(jurisdictionQuery);

  if (resolved.status !== 'verified') {
    return {
      status: 'unknown',
      jurisdictionVerified: false,
      jurisdiction: null,
      requestedJurisdictionId: resolved.requested || null,
      requestedRouteType: selectedType,
      messageKey: 'error.unknownJurisdiction',
      warning: translate('error.unknownJurisdiction', l),
      emergencyRoutes: [],
      recoveryRoutes: [],
      routes: [],
      steps: selectedType ? getLocalizedSteps(selectedType, l) : null,
    };
  }

  const jurisdiction = resolved.jurisdiction;
  const emergencyIds = new Set(jurisdiction.emergencyRouteIds || []);
  const recoveryIds = new Set(jurisdiction.recoveryRouteIds || []);

  const emergencyRoutes = EMERGENCY_ROUTES.filter(
    (route) => route.routeType === ROUTE_TYPES.EMERGENCY && emergencyIds.has(route.id)
  ).map((route) => decorateRoute(route, now, l));

  const recoveryRoutes = RECOVERY_ROUTES.filter(
    (route) => route.routeType === ROUTE_TYPES.RECOVERY && recoveryIds.has(route.id)
  ).map((route) => decorateRoute(route, now, l));

  let routes = [...emergencyRoutes, ...recoveryRoutes];
  if (selectedType === ROUTE_TYPES.EMERGENCY) routes = emergencyRoutes;
  if (selectedType === ROUTE_TYPES.RECOVERY) routes = recoveryRoutes;

  return {
    status: 'verified',
    jurisdictionVerified: true,
    jurisdiction,
    requestedJurisdictionId: resolved.requested || jurisdiction.id,
    requestedRouteType: selectedType,
    messageKey: null,
    warning: null,
    emergencyRoutes,
    recoveryRoutes,
    routes,
    steps: selectedType ? getLocalizedSteps(selectedType, l) : null,
    stepsByRoute: {
      emergency: getLocalizedSteps(ROUTE_TYPES.EMERGENCY, l),
      recovery: getLocalizedSteps(ROUTE_TYPES.RECOVERY, l),
    },
  };
}

function findKnownOfficialSource(id) {
  const fromLinks = OFFICIAL_RELIEF_LINKS.find((item) => item.id === id);
  if (fromLinks) return fromLinks;
  const fixturePool = [
    FIXTURES.staleSource,
    FIXTURES.unavailableSource,
    FIXTURES.authoritativeCurrentSource,
    FIXTURES.incompleteSource,
    ...FIXTURES.conflictingSources,
  ];
  return fixturePool.find((item) => item && item.id === id) || null;
}

export function getOfficialReliefLinks(jurisdictionQuery, options = {}) {
  const { now = DEFAULT_NOW, serviceCategory, locale = 'en' } = options;
  const l = normalizeLocale(locale);
  if (serviceCategory !== undefined && serviceCategory !== null && !SERVICE_CATEGORIES.includes(serviceCategory)) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { serviceCategory: 'Unknown service category.' },
    });
  }
  const resolved = resolveJurisdiction(jurisdictionQuery);
  if (resolved.status !== 'verified') {
    return {
      status: 'unknown',
      jurisdictionVerified: false,
      jurisdiction: null,
      jurisdictionId: resolved.requested || null,
      requestedJurisdictionId: resolved.requested || null,
      messageKey: 'error.unknownJurisdiction',
      warning: translate('error.unknownJurisdiction', l),
      links: [],
    };
  }
  const jurisdiction = resolved.jurisdiction;
  const orderedIds = Array.isArray(jurisdiction.officialLinkIds) ? jurisdiction.officialLinkIds : [];
  const byId = new Map(OFFICIAL_RELIEF_LINKS.map((link) => [link.id, link]));
  let links = orderedIds.map((id) => byId.get(id)).filter(Boolean);
  if (serviceCategory) links = links.filter((link) => link.serviceCategory === serviceCategory);

  const evaluated = evaluateSources(links, { now });
  const evaluationById = new Map(evaluated.map((entry) => [entry.id, entry]));
  const decorated = links.map((link) => {
    const evaluation = evaluationById.get(link.id);
    const status = evaluation ? evaluation.status : SOURCE_STATUS.UNKNOWN;
    const freshness = evaluation
      ? {
          status: evaluation.status,
          label: evaluation.label,
          messageKey: evaluation.messageKey,
          isCurrent: evaluation.isCurrent,
          usableAsCurrent: evaluation.usableAsCurrent,
          requiresWarning: evaluation.requiresWarning,
          reasons: [...evaluation.reasons],
          daysSinceVerification: evaluation.daysSinceVerification,
          evaluatedOn: evaluation.evaluatedOn,
        }
      : evaluateSourceFreshness(null, { now });
    return {
      ...clone(link),
      freshness,
      status,
      statusLabel: getStatusLabel(status, l),
      originLabel: getOriginLabel(ORIGIN.OFFICIAL, l),
      authoritativeFields: status === SOURCE_STATUS.CURRENT ? clone(link.authoritativeFields || {}) : {},
    };
  });

  return {
    status: 'verified',
    jurisdictionVerified: true,
    jurisdiction,
    jurisdictionId: jurisdiction.id,
    jurisdictionName: jurisdiction.name,
    requestedJurisdictionId: resolved.requested || jurisdiction.id,
    messageKey: null,
    warning: null,
    links: decorated,
  };
}

/* ------------------------------------------------------------------------- */
/* Fixtures and source inspection helpers                                     */
/* ------------------------------------------------------------------------- */

export function getFixture(name) {
  if (!Object.prototype.hasOwnProperty.call(FIXTURES, name)) {
    throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { fixture: name });
  }
  return clone(FIXTURES[name]);
}

export function evaluateFixtureSources(name, options = {}) {
  const fixture = FIXTURES[name];
  if (!fixture) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { fixture: name });
  const list = Array.isArray(fixture) ? fixture : [fixture];
  return evaluateSources(list, options).map((entry) => ({
    ...entry,
    source: clone(entry.source),
  }));
}

/* ------------------------------------------------------------------------- */
/* Household damage inventory validation                                      */
/* ------------------------------------------------------------------------- */

const DAMAGE_INPUT_KEYS = Object.freeze([
  'categoryId',
  'itemLabel',
  'severity',
  'observedOn',
  'description',
  'photos',
]);

const SEVERITY_IDS = new Set(DAMAGE_SEVERITIES.map((item) => item.id));
const CATEGORY_BY_ID = new Map(DAMAGE_CATEGORIES.map((item) => [item.id, item]));

/** Validates and normalises a household damage entry. */
export function validateDamageInput(input, options = {}) {
  const { nowIso, today } = resolveNow(options.now, DEFAULT_NOW);
  if (!isPlainObject(input)) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { item: 'Damage entry must be an object.' },
    });
  }
  assertNoForbiddenKeys(input, DAMAGE_INPUT_KEYS);

  const fieldErrors = {};
  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : '';
  if (!CATEGORY_BY_ID.has(categoryId)) {
    fieldErrors.categoryId = 'Choose a valid damage category.';
  }
  let itemLabel = '';
  try {
    itemLabel = requireText(input.itemLabel, 'itemLabel', {
      required: true,
      min: 2,
      max: 120,
      label: 'Item or area',
    });
  } catch (error) {
    if (error instanceof UrbanFloodReliefError && error.details && error.details.fields) {
      Object.assign(fieldErrors, error.details.fields);
    } else {
      throw error;
    }
  }
  const severity = typeof input.severity === 'string' ? input.severity.trim().toLowerCase() : '';
  if (!SEVERITY_IDS.has(severity)) {
    fieldErrors.severity = 'Choose a valid severity, or "unknown".';
  }
  let observedOn = null;
  let dateError = null;
  try {
    observedOn = requireDate(input.observedOn, 'observedOn', {
      nowIso,
      label: 'Date observed',
    });
  } catch (error) {
    if (error instanceof UrbanFloodReliefError) {
      dateError = error;
      const message =
        error.messageKey === 'error.futureDate'
          ? 'Date observed cannot be in the future.'
          : 'Date observed must be a real date in YYYY-MM-DD form.';
      fieldErrors.observedOn = message;
    } else {
      throw error;
    }
  }
  let description = '';
  try {
    description = requireText(input.description, 'description', {
      required: false,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Description',
    });
  } catch (error) {
    if (error instanceof UrbanFloodReliefError && error.details && error.details.fields) {
      Object.assign(fieldErrors, error.details.fields);
    } else {
      throw error;
    }
  }
  const errorFieldNames = Object.keys(fieldErrors);
  if (errorFieldNames.length > 0) {
    if (dateError && errorFieldNames.length === 1 && errorFieldNames[0] === 'observedOn') {
      throw dateError;
    }
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: fieldErrors,
    });
  }

  let photoInputs = [];
  if (input.photos !== undefined && input.photos !== null) {
    if (!Array.isArray(input.photos)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { photos: 'Photos must be a list of safe photo details.' },
      });
    }
    if (input.photos.length > MAX_PHOTOS_PER_ITEM) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { photos: `At most ${MAX_PHOTOS_PER_ITEM} photos can be attached to one item.` },
      });
    }
    photoInputs = input.photos;
  }

  const photos = photoInputs.map((photo) => stripPhotoMetadata(photo, { nowIso }));

  assertNoSensitiveText({ itemLabel, description });
  for (const photo of photos) {
    if (photo.caption) assertNoSensitiveText({ 'photo.caption': photo.caption });
  }

  return {
    categoryId,
    categoryLabel: CATEGORY_BY_ID.get(categoryId).label,
    serviceCategory: CATEGORY_BY_ID.get(categoryId).serviceCategory,
    itemLabel,
    severity,
    severityLabel: DAMAGE_SEVERITIES.find((item) => item.id === severity).label,
    observedOn,
    description,
    photos,
    origin: ORIGIN.USER,
    visibility: VISIBILITY.PRIVATE,
    collectedOn: today,
  };
}

/** Stable fingerprint for catching duplicate damage entries. */
export function damageFingerprint(item) {
  const categoryId = String(item && item.categoryId ? item.categoryId : '').trim().toLowerCase();
  const label = normalizeForFingerprint(item && item.itemLabel ? item.itemLabel : '');
  const observedOn = typeof item?.observedOn === 'string' ? toDateOnly(item.observedOn) || item.observedOn : '';
  return `${categoryId}|${label}|${observedOn}`;
}

/* ------------------------------------------------------------------------- */
/* Low-bandwidth compaction                                                   */
/* ------------------------------------------------------------------------- */

/**
 * Builds the low-bandwidth payload with only essential labels, statuses,
 * dates, links and counts. Long descriptions, glossary text, photo captions,
 * community text and audit detail are omitted from the rendered payload.
 */
export function buildLowBandwidthPayload(options = {}) {
  const {
    jurisdictionId,
    routeType = ROUTE_TYPES.EMERGENCY,
    locale = 'en',
    now = DEFAULT_NOW,
    inventory = [],
    timeline = [],
    observations = [],
  } = options;
  const l = normalizeLocale(locale);
  const selectedType = validateRouteType(routeType) || ROUTE_TYPES.EMERGENCY;
  const routeContext = getRouteContext(jurisdictionId, { now, locale: l });
  const linksResult = getOfficialReliefLinks(jurisdictionId, { now, locale: l });

  const compactRoute = (route) => ({
    id: route.id,
    routeType: route.routeType,
    title: route.title,
    status: route.freshness.status,
    statusLabel: route.statusLabel,
    sourceUrl: route.source.url,
    verifiedAt: route.source.verifiedAt,
    effectiveFrom: route.source.effectiveFrom,
    effectiveTo: route.source.effectiveTo ?? null,
    contact: route.contact ? { ...route.contact } : null,
  });

  const compactLink = (link) => ({
    id: link.id,
    title: link.title,
    status: link.freshness.status,
    statusLabel: link.statusLabel,
    sourceUrl: link.url,
    verifiedAt: link.verifiedAt,
    effectiveFrom: link.effectiveFrom,
    effectiveTo: link.effectiveTo ?? null,
  });

  const compactTimeline = (entry) => ({
    id: entry.id,
    occurredOn: entry.occurredOn,
    origin: entry.origin,
    status: entry.status,
    statusLabel: entry.statusLabel,
    title: entry.title,
  });

  const activeRoutes =
    selectedType === ROUTE_TYPES.EMERGENCY ? routeContext.emergencyRoutes : routeContext.recoveryRoutes;

  const payload = {
    lowBandwidth: true,
    locale: l,
    dir: getLocaleMeta(l).dir,
    generatedFor: toDateOnly(now) || DEFAULT_NOW.slice(0, 10),
    jurisdiction: {
      id: routeContext.jurisdiction ? routeContext.jurisdiction.id : routeContext.requestedJurisdictionId,
      name: routeContext.jurisdiction ? routeContext.jurisdiction.name : null,
      status: routeContext.status,
    },
    routeType: selectedType,
    routes: activeRoutes.map(compactRoute),
    officialLinks: linksResult.links.map(compactLink),
    counts: {
      emergencyRoutes: routeContext.emergencyRoutes.length,
      recoveryRoutes: routeContext.recoveryRoutes.length,
      officialLinks: linksResult.links.length,
      damageItems: inventory.length,
      timelineEntries: timeline.length,
      communityObservations: observations.length,
    },
    timeline: timeline.map(compactTimeline),
    inventory: inventory.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      severity: item.severity,
      observedOn: item.observedOn,
      photoCount: item.photos.length,
    })),
    notices: {
      title: translate('app.title', l),
      disclaimer: translate('app.disclaimer', l),
      privateNotice: translate('app.privateNotice', l),
      unknownNotice: translate('app.unknownNotice', l),
      warning: routeContext.warning,
    },
  };
  return payload;
}

/* ------------------------------------------------------------------------- */
/* Chronology export helpers                                                  */
/* ------------------------------------------------------------------------- */

export const OBSERVATION_STATUS_LABELS = Object.freeze({
  private: 'Private — only visible to you',
  pending_moderation: 'Shared — waiting for moderator review',
  published: 'Published community observation (not an official record)',
  rejected: 'Not published',
});

export const REVIEW_STATUS_LABELS = Object.freeze({
  open: 'Open',
  in_review: 'In review',
  resolved: 'Resolved',
  rejected: 'Rejected',
});

const EXPORT_FORMATS = Object.freeze({
  json: { extension: 'json', mimeType: 'application/json' },
  csv: { extension: 'csv', mimeType: 'text/csv;charset=utf-8' },
  text: { extension: 'txt', mimeType: 'text/plain;charset=utf-8' },
});

function buildChronologyDocument({ caseData, inventory, timeline, observations, nowIso, locale, completeness }) {
  const doc = {
    schemaVersion: SCHEMA_VERSION,
    documentType: 'urban-flood-relief-household-chronology',
    generatedAt: nowIso,
    locale,
    disclaimer: translate('app.disclaimer', locale),
    privateNotice: translate('app.privateNotice', locale),
    caseSummary: {
      caseId: caseData.id,
      jurisdictionId: caseData.jurisdictionId,
      jurisdictionName: caseData.jurisdictionName,
      jurisdictionStatus: caseData.jurisdictionVerified ? 'verified' : 'unknown',
      incidentDate: caseData.incidentDate,
      completeness: {
        complete: completeness.complete,
        missing: [...completeness.missing],
        warnings: [...completeness.warnings],
      },
    },
    damageInventory: inventory.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      categoryLabel: item.categoryLabel,
      serviceCategory: item.serviceCategory,
      itemLabel: redactSensitiveText(item.itemLabel),
      severity: item.severity,
      severityLabel: item.severityLabel,
      observedOn: item.observedOn,
      description: redactSensitiveText(item.description),
      origin: item.origin,
      originLabel: getOriginLabel(item.origin, locale),
      visibility: item.visibility,
      photos: item.photos.map((photo) => ({
        caption: redactSensitiveText(photo.caption),
        capturedOn: photo.capturedOn,
        mediaType: photo.mediaType,
        metadataStripped: Boolean(photo.metadataStripped),
      })),
    })),
    timeline: timeline.map((entry) => {
      const base = {
        id: entry.id,
        kind: entry.kind,
        occurredOn: entry.occurredOn,
        title: redactSensitiveText(entry.title),
        note: redactSensitiveText(entry.note),
        referenceNumber: entry.referenceNumber || null,
        origin: entry.origin,
        originLabel: getOriginLabel(entry.origin, locale),
        isOfficial: Boolean(entry.isOfficial),
        status: entry.status,
        statusLabel: entry.statusLabel,
        recordedAt: entry.createdAt,
        outsideCurrentJurisdiction: Boolean(entry.outsideCurrentJurisdiction),
      };
      if (entry.isOfficial && entry.source) {
        return {
          ...base,
          authority: entry.authority || entry.source.publisher,
          source: {
            title: entry.source.title,
            url: entry.source.url,
            publisher: entry.source.publisher,
            publicationDate: entry.source.publicationDate,
            effectiveFrom: entry.source.effectiveFrom,
            effectiveTo: entry.source.effectiveTo ?? null,
            verifiedAt: entry.source.verifiedAt,
          },
        };
      }
      return base;
    }),
    communityObservations: observations.map((obs) => ({
      id: obs.id,
      jurisdictionId: obs.jurisdictionId,
      targetType: obs.targetType,
      targetId: obs.targetId || null,
      observedOn: obs.observedOn,
      text: redactSensitiveText(obs.text),
      origin: obs.origin,
      originLabel: getOriginLabel(obs.origin, locale),
      status: obs.status,
      visibility: obs.visibility,
      sharedAt: obs.sharedAt || null,
      moderatedAt: obs.moderatedAt || null,
    })),
  };
  return doc;
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

function csvRow(values) {
  return values.map(csvCell).join(',');
}

function formatCsv(doc) {
  const header = [
    'section',
    'date',
    'origin',
    'status',
    'title',
    'detail',
    'source_url',
    'publication_date',
    'effective_from',
    'effective_to',
    'verified_at',
    'reference',
  ];
  const rows = [csvRow(header)];
  for (const entry of doc.timeline) {
    rows.push(
      csvRow([
        'timeline',
        entry.occurredOn,
        entry.originLabel,
        entry.statusLabel,
        entry.title,
        entry.note,
        entry.source ? entry.source.url : '',
        entry.source ? entry.source.publicationDate : '',
        entry.source ? entry.source.effectiveFrom : '',
        entry.source ? entry.source.effectiveTo : '',
        entry.source ? entry.source.verifiedAt : '',
        entry.referenceNumber || '',
      ])
    );
  }
  for (const item of doc.damageInventory) {
    rows.push(
      csvRow([
        'damage_inventory',
        item.observedOn,
        item.originLabel,
        item.visibility,
        `${item.categoryLabel}: ${item.itemLabel} (${item.severityLabel})`,
        item.description,
        '',
        '',
        '',
        '',
        '',
        item.id,
      ])
    );
  }
  for (const obs of doc.communityObservations) {
    rows.push(
      csvRow([
        'community_observation',
        obs.observedOn,
        obs.originLabel,
        obs.status,
        obs.targetTitle || obs.targetType,
        obs.text,
        '',
        '',
        '',
        '',
        '',
        obs.id,
      ])
    );
  }
  return rows.join('\n');
}

function formatText(doc) {
  const lines = [];
  lines.push('Urban Flood Relief Claim — Household Damage Chronology');
  lines.push(`Generated: ${doc.generatedAt}`);
  lines.push(`Case: ${doc.caseSummary.caseId}`);
  lines.push(
    `Jurisdiction: ${doc.caseSummary.jurisdictionName || 'Unknown jurisdiction'} (${doc.caseSummary.jurisdictionStatus})`
  );
  lines.push(`Incident date: ${doc.caseSummary.incidentDate || 'Not recorded'}`);
  lines.push(
    `Completeness: ${doc.caseSummary.completeness.complete ? 'Complete' : 'Incomplete'} ${
      doc.caseSummary.completeness.missing.length
        ? `(missing: ${doc.caseSummary.completeness.missing.join(', ')})`
        : ''
    }`.trim()
  );
  lines.push('');
  lines.push(`DISCLAIMER: ${doc.disclaimer}`);
  lines.push(`PRIVACY: ${doc.privateNotice}`);
  lines.push('');

  const official = doc.timeline.filter((entry) => entry.isOfficial);
  const privateEntries = doc.timeline.filter((entry) => !entry.isOfficial);

  lines.push('OFFICIAL RECORDS');
  if (official.length === 0) {
    lines.push('- None recorded.');
  } else {
    for (const entry of official) {
      lines.push(`- [${entry.occurredOn}] [OFFICIAL] ${entry.title} — ${entry.statusLabel}`);
      if (entry.note) lines.push(`  Note: ${entry.note}`);
      if (entry.source) {
        lines.push(`  Authority: ${entry.authority || entry.source.publisher}`);
        lines.push(`  Source: ${entry.source.title} — ${entry.source.url}`);
        lines.push(
          `  Published: ${entry.source.publicationDate} | Effective: ${entry.source.effectiveFrom} to ${
            entry.source.effectiveTo || 'open-ended'
          } | Verified: ${entry.source.verifiedAt}`
        );
      }
      if (entry.referenceNumber) lines.push(`  Reference: ${entry.referenceNumber}`);
      if (entry.outsideCurrentJurisdiction) lines.push('  Warning: recorded under a previous jurisdiction.');
    }
  }
  lines.push('');
  lines.push('PRIVATE USER-ENTERED MILESTONES');
  if (privateEntries.length === 0) {
    lines.push('- None recorded.');
  } else {
    for (const entry of privateEntries) {
      lines.push(`- [${entry.occurredOn}] [PRIVATE] ${entry.title} — ${entry.originLabel}`);
      if (entry.note) lines.push(`  Note: ${entry.note}`);
      if (entry.referenceNumber) lines.push(`  Reference: ${entry.referenceNumber}`);
    }
  }
  lines.push('');
  lines.push('HOUSEHOLD DAMAGE INVENTORY (PRIVATE)');
  if (doc.damageInventory.length === 0) {
    lines.push('- None recorded.');
  } else {
    for (const item of doc.damageInventory) {
      lines.push(`- [${item.observedOn}] ${item.categoryLabel}: ${item.itemLabel} (${item.severityLabel})`);
      if (item.description) lines.push(`  Description: ${item.description}`);
      if (item.photos.length > 0) {
        lines.push(
          `  Photos: ${item.photos.length} (${item.photos
            .map((photo) => `${photo.mediaType}${photo.capturedOn ? ` on ${photo.capturedOn}` : ''}`)
            .join('; ')}; metadata stripped)`
        );
      }
    }
  }
  lines.push('');
  lines.push('COMMUNITY OBSERVATIONS');
  if (doc.communityObservations.length === 0) {
    lines.push('- None recorded.');
  } else {
    for (const obs of doc.communityObservations) {
      lines.push(`- [${obs.observedOn}] ${OBSERVATION_STATUS_LABELS[obs.status] || obs.status}: ${obs.text}`);
    }
  }
  return lines.join('\n');
}

export function formatChronologyExport(doc, format = 'text') {
  if (!Object.prototype.hasOwnProperty.call(EXPORT_FORMATS, format)) {
    throw new UrbanFloodReliefError(ERROR_CODES.INVALID_EXPORT_FORMAT, 'error.generic', {
      format,
      allowed: Object.keys(EXPORT_FORMATS),
    });
  }
  const meta = EXPORT_FORMATS[format];
  let content;
  if (format === 'json') content = JSON.stringify(doc, null, 2);
  else if (format === 'csv') content = formatCsv(doc);
  else content = formatText(doc);
  return { content, extension: meta.extension, mimeType: meta.mimeType };
}

/* ------------------------------------------------------------------------- */
/* Timeline decoration and store helpers                                      */
/* ------------------------------------------------------------------------- */

const PRIVATE_MILESTONE_KINDS = new Set(
  INSPECTION_TIMELINE_KINDS.map((item) => item.id).filter((id) => id !== 'official_update')
);

const OBSERVATION_TARGET_TYPES = new Set([
  'official_link',
  'route',
  'timeline_entry',
  'damage_item',
  'community_observation',
  'other',
]);

const REVIEW_TARGET_TYPES = new Set([
  'official_link',
  'route',
  'timeline_entry',
  'damage_item',
  'community_observation',
]);

const REVIEW_REASON_VALUES = new Set(Object.values(REVIEW_REASONS));

function isReviewerRole(role) {
  return REVIEWER_ROLES.includes(role);
}

function requireReviewerRole(role) {
  if (!isReviewerRole(role)) {
    throw new UrbanFloodReliefError(ERROR_CODES.PERMISSION_DENIED, 'error.permission', {
      requiredRoles: [...REVIEWER_ROLES],
    });
  }
}

function normalizeOpaqueToken(value, field, options = {}) {
  const { required = false } = options;
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { [field]: `${field} is required.` },
      });
    }
    return null;
  }
  if (typeof value !== 'string') {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${field} must be an opaque token.` },
    });
  }
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9._:-]{1,80}$/.test(trimmed)) {
    throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
      fields: { [field]: `${field} must be an opaque token without personal details.` },
    });
  }
  assertNoSensitiveText({ [field]: trimmed });
  return trimmed;
}

function decorateTimelineEntry(entry, caseObj, options) {
  const { nowIso, locale } = options;
  const kindMeta = INSPECTION_TIMELINE_KINDS.find((item) => item.id === entry.kind);
  const outsideCurrentJurisdiction = entry.jurisdictionId !== caseObj.jurisdictionId;
  if (entry.isOfficial) {
    const freshness = evaluateSourceFreshness(entry.source, { now: nowIso });
    return {
      ...clone(entry),
      kindLabel: kindMeta ? kindMeta.label : entry.kind,
      originLabel: getOriginLabel(entry.origin, locale),
      freshness,
      status: freshness.status,
      statusLabel: getStatusLabel(freshness.status, locale),
      outsideCurrentJurisdiction,
      isOfficial: true,
    };
  }
  return {
    ...clone(entry),
    kindLabel: kindMeta ? kindMeta.label : entry.kind,
    originLabel: getOriginLabel(ORIGIN.USER, locale),
    freshness: null,
    status: 'private',
    statusLabel: translate('origin.user', locale),
    outsideCurrentJurisdiction,
    isOfficial: false,
  };
}

function decorateObservation(observation, locale) {
  const { reporterToken, fingerprint, ...safe } = clone(observation);
  return {
    ...safe,
    originLabel: getOriginLabel(ORIGIN.COMMUNITY, locale),
    statusLabel: OBSERVATION_STATUS_LABELS[observation.status] || observation.status,
  };
}

/**
 * Creates a deterministic in-memory workflow store. All state stays local;
 * every mutating action records an audit event, and each call accepts a `now`
 * timestamp so stale-source behaviour is deterministic in tests.
 */
export function createUrbanFloodReliefStore(options = {}) {
  const defaultNow = options.now || DEFAULT_NOW;
  const state = {
    cases: new Map(),
    reviewQueue: [],
    auditTrail: [],
  };
  const counters = {
    case: 0,
    damage: 0,
    timeline: 0,
    observation: 0,
    review: 0,
    audit: 0,
  };

  const appendAudit = (payload) => {
    counters.audit += 1;
    const entry = {
      id: `audit-${counters.audit}`,
      sequence: counters.audit,
      at: payload.at,
      action: payload.action,
      caseId: payload.caseId || null,
      targetType: payload.targetType || null,
      targetId: payload.targetId || null,
      actorRole: payload.actorRole || null,
      actorRef: payload.actorRef || null,
      summary: payload.summary || '',
      details: payload.details ? clone(payload.details) : null,
    };
    state.auditTrail.push(entry);
    return clone(entry);
  };

  const getCaseInternal = (caseId) => {
    const found = typeof caseId === 'string' ? state.cases.get(caseId) : null;
    if (!found) {
      throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { caseId: caseId || null });
    }
    return found;
  };

  const appendTimelineEntry = (caseObj, fields, nowIso) => {
    counters.timeline += 1;
    const entry = {
      id: `timeline-${counters.timeline}`,
      kind: fields.kind,
      occurredOn: fields.occurredOn,
      title: fields.title,
      note: fields.note || '',
      referenceNumber: fields.referenceNumber || null,
      origin: fields.origin,
      isOfficial: Boolean(fields.isOfficial),
      visibility: fields.visibility || VISIBILITY.PRIVATE,
      jurisdictionId: fields.jurisdictionId || caseObj.jurisdictionId,
      createdAt: nowIso,
    };
    if (fields.authority) entry.authority = fields.authority;
    if (fields.source) entry.source = clone(fields.source);
    if (fields.relatedDamageItemId) entry.relatedDamageItemId = fields.relatedDamageItemId;
    caseObj.timeline.push(entry);
    return entry;
  };

  const createCase = (input = {}) => {
    const { nowIso, today } = resolveNow(input && input.now, defaultNow);
    if (!isPlainObject(input)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { case: 'Case details must be an object.' },
      });
    }
    assertNoForbiddenKeys(input, ['jurisdictionId', 'locale', 'role', 'lowBandwidth', 'incidentDate', 'now']);

    const requestedJurisdiction = typeof input.jurisdictionId === 'string' ? input.jurisdictionId.trim() : '';
    if (!requestedJurisdiction) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { jurisdictionId: 'Jurisdiction is required.' },
      });
    }
    const resolved = resolveJurisdiction(requestedJurisdiction);
    const verified = resolved.status === 'verified';

    const locale = normalizeLocale(input.locale);
    const requestedRole =
      input.role === undefined || input.role === null || input.role === ''
        ? ROLES.RESIDENT
        : String(input.role).trim().toLowerCase();
    const validRoles = new Set([...Object.values(ROLES), 'moderator']);
    if (!validRoles.has(requestedRole)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { role: 'Choose a valid workflow role.' },
      });
    }
    const role = requestedRole === 'moderator' ? ROLES.REVIEWER : requestedRole;

    let incidentDate = null;
    if (input.incidentDate !== undefined && input.incidentDate !== null && input.incidentDate !== '') {
      incidentDate = requireDate(input.incidentDate, 'incidentDate', {
        nowIso,
        label: 'Incident date',
      });
    }

    counters.case += 1;
    const caseObj = {
      id: `case-${counters.case}`,
      schemaVersion: SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
      jurisdictionId: verified ? resolved.jurisdiction.id : requestedJurisdiction,
      jurisdictionVerified: verified,
      jurisdictionName: verified ? resolved.jurisdiction.name : null,
      jurisdictionStatus: verified ? 'verified' : SOURCE_STATUS.UNKNOWN,
      locale,
      role,
      lowBandwidth: Boolean(input.lowBandwidth),
      incidentDate,
      selectedRouteId: null,
      damageItems: [],
      timeline: [],
      observations: [],
    };
    state.cases.set(caseObj.id, caseObj);
    appendTimelineEntry(
      caseObj,
      {
        kind: 'case_opened',
        occurredOn: today,
        title: 'Case opened privately',
        origin: ORIGIN.USER,
        isOfficial: false,
        visibility: VISIBILITY.PRIVATE,
        jurisdictionId: caseObj.jurisdictionId,
      },
      nowIso
    );
    appendAudit({
      at: nowIso,
      action: 'case_created',
      caseId: caseObj.id,
      targetType: 'case',
      targetId: caseObj.id,
      actorRole: role,
      summary: verified ? 'Private case created' : 'Private case created with unknown jurisdiction',
      details: { jurisdictionId: caseObj.jurisdictionId, jurisdictionStatus: caseObj.jurisdictionStatus, locale },
    });
    return clone(caseObj);
  };

  const getCase = (caseId) => clone(getCaseInternal(caseId));

  const changeJurisdiction = (caseId, jurisdictionQuery, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const requested = typeof jurisdictionQuery === 'string' ? jurisdictionQuery.trim() : '';
    if (!requested) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { jurisdictionId: 'Jurisdiction is required.' },
      });
    }
    const resolved = resolveJurisdiction(requested);
    const verified = resolved.status === 'verified';
    const newId = verified ? resolved.jurisdiction.id : requested;
    if (newId === caseObj.jurisdictionId && verified === caseObj.jurisdictionVerified) {
      return {
        changed: false,
        previousJurisdictionId: caseObj.jurisdictionId,
        clearedRouteId: null,
        warning: verified ? null : translate('error.unknownJurisdiction', caseObj.locale),
        case: clone(caseObj),
        routeContext: getRouteContext(caseObj.jurisdictionId, {
          now: nowIso,
          locale: caseObj.locale,
        }),
      };
    }
    const previousJurisdictionId = caseObj.jurisdictionId;
    const previousJurisdictionVerified = caseObj.jurisdictionVerified;
    const clearedRouteId = caseObj.selectedRouteId;
    caseObj.jurisdictionId = newId;
    caseObj.jurisdictionVerified = verified;
    caseObj.jurisdictionName = verified ? resolved.jurisdiction.name : null;
    caseObj.jurisdictionStatus = verified ? 'verified' : SOURCE_STATUS.UNKNOWN;
    caseObj.selectedRouteId = null;
    caseObj.updatedAt = nowIso;
    const warning = verified ? null : translate('error.unknownJurisdiction', caseObj.locale);
    const routeContext = getRouteContext(caseObj.jurisdictionId, {
      now: nowIso,
      locale: caseObj.locale,
    });
    appendAudit({
      at: nowIso,
      action: 'jurisdiction_changed',
      caseId: caseObj.id,
      targetType: 'case',
      targetId: caseObj.id,
      actorRole: caseObj.role,
      summary: 'Jurisdiction changed; route context cleared',
      details: {
        previousJurisdictionId,
        previousJurisdictionVerified,
        jurisdictionId: newId,
        jurisdictionStatus: caseObj.jurisdictionStatus,
        clearedRouteId,
      },
    });
    return {
      changed: true,
      previousJurisdictionId,
      previousJurisdictionVerified,
      clearedRouteId,
      warning,
      case: clone(caseObj),
      routeContext,
    };
  };

  const getCaseRouteContext = (caseId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    return getRouteContext(caseObj.jurisdictionId, {
      now: nowIso,
      routeType: opts.routeType,
      locale: opts.locale || caseObj.locale,
    });
  };

  const selectRoute = (caseId, routeId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    if (typeof routeId !== 'string' || routeId.trim() === '') {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { routeId: 'Route is required.' },
      });
    }
    if (!caseObj.jurisdictionVerified) {
      throw new UrbanFloodReliefError(ERROR_CODES.UNKNOWN_JURISDICTION, 'error.unknownJurisdiction', {
        jurisdictionId: caseObj.jurisdictionId,
      });
    }
    const context = getRouteContext(caseObj.jurisdictionId, {
      now: nowIso,
      locale: caseObj.locale,
    });
    const allRoutes = [...context.emergencyRoutes, ...context.recoveryRoutes];
    const route = allRoutes.find((item) => item.id === routeId);
    if (!route) {
      throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { routeId });
    }
    caseObj.selectedRouteId = route.id;
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'route_selected',
      caseId: caseObj.id,
      targetType: 'route',
      targetId: route.id,
      actorRole: caseObj.role,
      summary: `Route selected: ${route.routeType}`,
      details: { routeType: route.routeType, jurisdictionId: caseObj.jurisdictionId },
    });
    return { case: clone(caseObj), route: clone(route) };
  };

  const getCaseOfficialLinks = (caseId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    return getOfficialReliefLinks(caseObj.jurisdictionId, {
      now: nowIso,
      serviceCategory: opts.serviceCategory,
      locale: opts.locale || caseObj.locale,
    });
  };

  const setIncidentDate = (caseId, dateValue, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const incidentDate = requireDate(dateValue, 'incidentDate', {
      nowIso,
      label: 'Incident date',
    });
    caseObj.incidentDate = incidentDate;
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'incident_date_set',
      caseId: caseObj.id,
      targetType: 'case',
      targetId: caseObj.id,
      actorRole: caseObj.role,
      summary: 'Incident date recorded privately',
    });
    return clone(caseObj);
  };

  const addDamageItem = (caseId, input, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const normalized = validateDamageInput(input, { now: nowIso });
    const fingerprint = damageFingerprint(normalized);
    const duplicate = caseObj.damageItems.find((item) => item.fingerprint === fingerprint);
    if (duplicate) {
      throw new UrbanFloodReliefError(ERROR_CODES.DUPLICATE_REPORT, 'error.duplicate', {
        existingId: duplicate.id,
        targetType: 'damage_item',
      });
    }
    counters.damage += 1;
    const item = {
      id: `damage-${counters.damage}`,
      caseId: caseObj.id,
      ...normalized,
      fingerprint,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    caseObj.damageItems.push(item);
    appendTimelineEntry(
      caseObj,
      {
        kind: 'damage_recorded',
        occurredOn: item.observedOn,
        title: `Damage recorded: ${item.itemLabel}`,
        origin: ORIGIN.USER,
        isOfficial: false,
        visibility: VISIBILITY.PRIVATE,
        jurisdictionId: caseObj.jurisdictionId,
        relatedDamageItemId: item.id,
      },
      nowIso
    );
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'damage_item_added',
      caseId: caseObj.id,
      targetType: 'damage_item',
      targetId: item.id,
      actorRole: caseObj.role,
      summary: 'Household damage item added privately',
      details: {
        categoryId: item.categoryId,
        severity: item.severity,
        photoCount: item.photos.length,
        metadataStripped: item.photos.some((photo) => photo.metadataStripped),
      },
    });
    return clone(item);
  };

  const updateDamageItem = (caseId, itemId, patch = {}, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    if (!isPlainObject(patch)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { patch: 'Update must be an object.' },
      });
    }
    assertNoForbiddenKeys(patch, DAMAGE_INPUT_KEYS);
    const existing = caseObj.damageItems.find((item) => item.id === itemId);
    if (!existing) {
      throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { itemId });
    }
    const candidate = {
      categoryId: patch.categoryId !== undefined ? patch.categoryId : existing.categoryId,
      itemLabel: patch.itemLabel !== undefined ? patch.itemLabel : existing.itemLabel,
      severity: patch.severity !== undefined ? patch.severity : existing.severity,
      observedOn: patch.observedOn !== undefined ? patch.observedOn : existing.observedOn,
      description: patch.description !== undefined ? patch.description : existing.description,
      photos: patch.photos !== undefined ? patch.photos : existing.photos,
    };
    const normalized = validateDamageInput(candidate, { now: nowIso });
    const fingerprint = damageFingerprint(normalized);
    const duplicate = caseObj.damageItems.find(
      (item) => item.id !== existing.id && item.fingerprint === fingerprint
    );
    if (duplicate) {
      throw new UrbanFloodReliefError(ERROR_CODES.DUPLICATE_REPORT, 'error.duplicate', {
        existingId: duplicate.id,
        targetType: 'damage_item',
      });
    }
    Object.assign(existing, normalized, {
      fingerprint,
      updatedAt: nowIso,
    });
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'damage_item_updated',
      caseId: caseObj.id,
      targetType: 'damage_item',
      targetId: existing.id,
      actorRole: caseObj.role,
      summary: 'Household damage item updated privately',
    });
    return clone(existing);
  };

  const listDamageItems = (caseId) => {
    const caseObj = getCaseInternal(caseId);
    return caseObj.damageItems.map((item) => clone(item));
  };

  const getCaseCompleteness = (caseId) => {
    const caseObj = getCaseInternal(caseId);
    const missing = [];
    const warnings = [];
    if (!caseObj.jurisdictionVerified) missing.push('jurisdiction');
    if (!caseObj.incidentDate) missing.push('incidentDate');
    if (caseObj.damageItems.length === 0) missing.push('damageInventory');
    if (!caseObj.jurisdictionVerified) warnings.push('jurisdiction_unknown');
    if (caseObj.damageItems.length > 0 && !caseObj.damageItems.some((item) => item.photos.length > 0)) {
      warnings.push('no_photos_recorded');
    }
    if (!caseObj.timeline.some((entry) => entry.isOfficial)) {
      warnings.push('no_official_record_yet');
    }
    return {
      complete: missing.length === 0,
      missing,
      warnings,
      counts: {
        damageItems: caseObj.damageItems.length,
        timelineEntries: caseObj.timeline.length,
        officialRecords: caseObj.timeline.filter((entry) => entry.isOfficial).length,
        privateMilestones: caseObj.timeline.filter((entry) => !entry.isOfficial).length,
        communityObservations: caseObj.observations.length,
      },
    };
  };

  const addMilestone = (caseId, input, opts = {}) => {
    const { nowIso, today } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    if (!isPlainObject(input)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { milestone: 'Milestone must be an object.' },
      });
    }
    assertNoForbiddenKeys(input, ['kind', 'occurredOn', 'title', 'note', 'referenceNumber']);
    const kind = typeof input.kind === 'string' ? input.kind.trim() : '';
    if (!PRIVATE_MILESTONE_KINDS.has(kind)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: {
          kind:
            kind === 'official_update'
              ? 'Use an official timeline record with source details for official updates.'
              : 'Choose a valid private milestone kind.',
        },
      });
    }
    const occurredOn = requireDate(input.occurredOn, 'occurredOn', {
      nowIso,
      label: 'Milestone date',
    });
    const title = requireText(input.title, 'title', {
      required: true,
      min: 2,
      max: 160,
      label: 'Milestone title',
    });
    const note = requireText(input.note, 'note', {
      required: false,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Milestone note',
    });
    const referenceNumberRaw = requireText(input.referenceNumber, 'referenceNumber', {
      required: false,
      max: 80,
      label: 'Reference number',
    });
    const referenceNumber = referenceNumberRaw || null;
    assertNoSensitiveText({ title, note, referenceNumber: referenceNumber || '' });

    const entry = appendTimelineEntry(
      caseObj,
      {
        kind,
        occurredOn,
        title,
        note,
        referenceNumber,
        origin: ORIGIN.USER,
        isOfficial: false,
        visibility: VISIBILITY.PRIVATE,
        jurisdictionId: caseObj.jurisdictionId,
      },
      nowIso
    );
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'milestone_added',
      caseId: caseObj.id,
      targetType: 'timeline_entry',
      targetId: entry.id,
      actorRole: caseObj.role,
      summary: 'Private milestone added',
      details: { kind, recordedOn: today },
    });
    return decorateTimelineEntry(entry, caseObj, { nowIso, locale: caseObj.locale });
  };

  const isValidTimelineKind = (kind) => {
    const validKinds = [
      'official_update',
      'application_received',
      'missing_document_requested',
    ];
    return validKinds.includes(kind);
  };

  const addOfficialTimelineRecord = (caseId, input, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    if (!isPlainObject(input)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { record: 'Official timeline record must be an object.' },
      });
    }
    assertNoForbiddenKeys(input, [
      'kind',
      'occurredOn',
      'title',
      'note',
      'authority',
      'referenceNumber',
      'source',
      'serviceCategory',
      'jurisdictionId',
    ]);
    const kind = typeof input.kind === 'string' ? input.kind.trim() : '';
    if (!isValidTimelineKind(kind)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { kind: 'Invalid timeline kind.' },
      });
    }
    const isOfficialUpdate = kind === 'official_update';
    const occurredOn = requireDate(input.occurredOn, 'occurredOn', {
      nowIso,
      label: 'Record date',
    });
    const title = requireText(input.title, 'title', {
      required: true,
      min: 2,
      max: 160,
      label: 'Record title',
    });
    const authority = requireText(input.authority, 'authority', {
      required: true,
      min: 2,
      max: 160,
      label: 'Authority',
    });
    const note = requireText(input.note, 'note', {
      required: false,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Record note',
    });
    const referenceNumberRaw = requireText(input.referenceNumber, 'referenceNumber', {
      required: false,
      max: 80,
      label: 'Reference number',
    });
    const referenceNumber = referenceNumberRaw || null;
    assertNoSensitiveText({ title, authority, note, referenceNumber: referenceNumber || '' });

    let sourceInput, sourceTitle, sourcePublisher, publicationDate, effectiveFrom, effectiveTo, verifiedAt;

    // Source validation: required for official_update, optional for other kinds
    if (isOfficialUpdate) {
      sourceInput = input.source;
      if (!isPlainObject(sourceInput)) {
        throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
          fields: { source: 'An official source is required.' },
        });
      }
      sourceTitle = requireText(sourceInput.title, 'source.title', {
        required: true,
        min: 2,
        max: 200,
        label: 'Source title',
      });
      sourcePublisher = requireText(sourceInput.publisher, 'source.publisher', {
        required: true,
        min: 2,
        max: 200,
        label: 'Source publisher',
      });
      if (!isHttpsUrl(sourceInput.url)) {
        throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
          fields: { 'source.url': 'Official source URL must be a valid https URL.' },
        });
      }
      assertNoSensitiveText({ 'source.title': sourceTitle, 'source.publisher': sourcePublisher });

      publicationDate = requireDate(sourceInput.publicationDate, 'source.publicationDate', {
        nowIso,
        allowFuture: true,
        label: 'Source publication date',
      });
      effectiveFrom = requireDate(sourceInput.effectiveFrom, 'source.effectiveFrom', {
        nowIso,
        allowFuture: true,
        label: 'Source effective start date',
      });
      effectiveTo = (() => {
        if (
          sourceInput.effectiveTo !== undefined &&
          sourceInput.effectiveTo !== null &&
          sourceInput.effectiveTo !== ''
        ) {
          return requireDate(sourceInput.effectiveTo, 'source.effectiveTo', {
            nowIso,
            allowFuture: true,
            label: 'Source effective end date',
          });
        }
        return null;
      })();
      verifiedAt = requireDate(sourceInput.verifiedAt, 'source.verifiedAt', {
        nowIso,
        allowFuture: true,
        label: 'Source verification date',
      });
    }

    const serviceCategory = input.serviceCategory || 'Inspection Follow-up';
    if (!SERVICE_CATEGORIES.includes(serviceCategory)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { serviceCategory: 'Choose a valid service category.' },
      });
    }
    const jurisdictionId =
      typeof input.jurisdictionId === 'string' && input.jurisdictionId.trim()
        ? input.jurisdictionId.trim()
        : caseObj.jurisdictionId;

    const normalizedSource = isOfficialUpdate
      ? {
          id: `timeline-source-${counters.timeline + 1}`,
          title: sourceTitle,
          url: sourceInput.url.trim(),
          publisher: sourcePublisher,
          jurisdictionId,
          serviceCategory,
          publicationDate,
          effectiveFrom,
          effectiveTo,
          verifiedAt,
          availability: 'available',
          isOfficial: true,
          origin: ORIGIN.OFFICIAL,
          authoritativeFields: {},
        }
      : undefined;
    const freshness = isOfficialUpdate ? evaluateSourceFreshness(normalizedSource, { now: nowIso }) : undefined;

    const entry = appendTimelineEntry(
      caseObj,
      {
        kind: 'official_update',
        occurredOn,
        title,
        note,
        referenceNumber,
        authority,
        source: normalizedSource,
        origin: ORIGIN.OFFICIAL,
        isOfficial: true,
        visibility: VISIBILITY.PRIVATE,
        jurisdictionId,
      },
      nowIso
    );
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'official_record_added',
      caseId: caseObj.id,
      targetType: 'timeline_entry',
      targetId: entry.id,
      actorRole: caseObj.role,
      summary: 'Official record added with source provenance',
      details: { officialStatus: freshness.status, jurisdictionId, serviceCategory },
    });
    return decorateTimelineEntry(entry, caseObj, { nowIso, locale: caseObj.locale });
  };

  const listTimeline = (caseId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const locale = normalizeLocale(opts.locale || caseObj.locale);
    return caseObj.timeline
      .map((entry) => decorateTimelineEntry(entry, caseObj, { nowIso, locale }))
      .sort((a, b) => {
        if (a.occurredOn !== b.occurredOn) return a.occurredOn < b.occurredOn ? -1 : 1;
        if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
  };

  const groupTimelineByOrigin = (caseId, opts = {}) => {
    const all = listTimeline(caseId, opts);
    return {
      officialRecords: all.filter((entry) => entry.isOfficial),
      privateMilestones: all.filter((entry) => !entry.isOfficial),
      all,
    };
  };

  const addCommunityObservation = (caseId, input, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    if (!isPlainObject(input)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { observation: 'Observation must be an object.' },
      });
    }
    assertNoForbiddenKeys(input, [
      'jurisdictionId',
      'targetType',
      'targetId',
      'text',
      'observedOn',
      'reporterToken',
    ]);
    const requestedJurisdiction =
      typeof input.jurisdictionId === 'string' && input.jurisdictionId.trim()
        ? input.jurisdictionId.trim()
        : caseObj.jurisdictionId;
    const resolved = resolveJurisdiction(requestedJurisdiction);
    if (resolved.status !== 'verified') {
      throw new UrbanFloodReliefError(ERROR_CODES.UNKNOWN_JURISDICTION, 'error.unknownJurisdiction', {
        jurisdictionId: requestedJurisdiction,
      });
    }
    const jurisdiction = resolved.jurisdiction;

    const targetType = typeof input.targetType === 'string' ? input.targetType.trim() : '';
    if (!OBSERVATION_TARGET_TYPES.has(targetType)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { targetType: 'Choose a valid observation target.' },
      });
    }
    let targetId = null;
    let targetTitle = null;
    if (targetType !== 'other') {
      targetId = requireText(input.targetId, 'targetId', {
        required: true,
        min: 1,
        max: 100,
        label: 'Target',
      });
      if (targetType === 'official_link') {
        const source = findKnownOfficialSource(targetId);
        if (!source) {
          throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
        }
        if (source.jurisdictionId !== jurisdiction.id && source.jurisdictionId !== 'IN') {
          throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
            fields: { targetId: 'Target belongs to a different jurisdiction.' },
          });
        }
        targetTitle = source.title;
      } else if (targetType === 'route') {
        const route = [...EMERGENCY_ROUTES, ...RECOVERY_ROUTES].find((item) => item.id === targetId);
        if (!route) {
          throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
        }
        if (!route.jurisdictionIds.includes(jurisdiction.id) && !route.jurisdictionIds.includes('IN')) {
          throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
            fields: { targetId: 'Target route belongs to a different jurisdiction.' },
          });
        }
        targetTitle = route.title;
      } else if (targetType === 'timeline_entry') {
        const entry = caseObj.timeline.find((item) => item.id === targetId);
        if (!entry) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
        targetTitle = entry.title;
      } else if (targetType === 'damage_item') {
        const item = caseObj.damageItems.find((entry) => entry.id === targetId);
        if (!item) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
        targetTitle = `${item.categoryLabel}: ${item.itemLabel}`;
      } else if (targetType === 'community_observation') {
        const obs = caseObj.observations.find((entry) => entry.id === targetId);
        if (!obs) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
        targetTitle = 'Community observation';
      }
    } else if (input.targetId !== undefined && input.targetId !== null && input.targetId !== '') {
      targetId = requireText(input.targetId, 'targetId', {
        required: false,
        max: 100,
        label: 'Target',
      });
      if (targetId) assertNoSensitiveText({ targetId });
    }

    const text = requireText(input.text, 'text', {
      required: true,
      min: 5,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Observation',
    });
    assertNoSensitiveText({ text });
    const observedOn = requireDate(input.observedOn, 'observedOn', {
      nowIso,
      label: 'Observation date',
    });
    const reporterToken = normalizeOpaqueToken(input.reporterToken, 'reporterToken');

    const fingerprint = `observation|${jurisdiction.id}|${targetType}|${targetId || ''}|${normalizeForFingerprint(
      text
    )}|${observedOn}`;
    const duplicate = caseObj.observations.find((item) => item.fingerprint === fingerprint);
    if (duplicate) {
      throw new UrbanFloodReliefError(ERROR_CODES.DUPLICATE_REPORT, 'error.duplicate', {
        existingId: duplicate.id,
        targetType: 'community_observation',
      });
    }

    counters.observation += 1;
    const observation = {
      id: `observation-${counters.observation}`,
      caseId: caseObj.id,
      jurisdictionId: jurisdiction.id,
      targetType,
      targetId,
      targetTitle,
      text,
      observedOn,
      reporterToken,
      origin: ORIGIN.COMMUNITY,
      status: OBSERVATION_STATUS.PRIVATE,
      visibility: VISIBILITY.PRIVATE,
      sharedAt: null,
      moderatedAt: null,
      moderatedBy: null,
      moderationDecision: null,
      moderationNote: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      fingerprint,
    };
    caseObj.observations.push(observation);
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'observation_added',
      caseId: caseObj.id,
      targetType: 'community_observation',
      targetId: observation.id,
      actorRole: caseObj.role,
      summary: 'Community observation saved privately',
      details: { jurisdictionId: jurisdiction.id, targetType, visibility: VISIBILITY.PRIVATE },
    });
    return decorateObservation(observation, caseObj.locale);
  };

  const shareCommunityObservation = (caseId, observationId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const observation = caseObj.observations.find((item) => item.id === observationId);
    if (!observation) {
      throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { observationId });
    }
    if (opts.confirmedExplicit !== true) {
      throw new UrbanFloodReliefError(ERROR_CODES.MODERATION_REQUIRED, 'error.moderationRequired', {
        reason: 'explicit_share_required',
      });
    }
    if (observation.status === OBSERVATION_STATUS.REJECTED) {
      throw new UrbanFloodReliefError(ERROR_CODES.MODERATION_REQUIRED, 'error.moderationRequired', {
        reason: 'observation_rejected',
      });
    }
    if (observation.status !== OBSERVATION_STATUS.PRIVATE) {
      return decorateObservation(observation, caseObj.locale);
    }
    observation.status = OBSERVATION_STATUS.PENDING_MODERATION;
    observation.visibility = VISIBILITY.SHARED;
    observation.sharedAt = nowIso;
    observation.updatedAt = nowIso;
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'observation_shared',
      caseId: caseObj.id,
      targetType: 'community_observation',
      targetId: observation.id,
      actorRole: caseObj.role,
      summary: 'Observation explicitly shared for moderation (not yet public)',
      details: { status: observation.status, visibility: observation.visibility },
    });
    return decorateObservation(observation, caseObj.locale);
  };

  const moderateCommunityObservation = (caseId, observationId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    requireReviewerRole(opts.reviewerRole);
    const caseObj = getCaseInternal(caseId);
    const observation = caseObj.observations.find((item) => item.id === observationId);
    if (!observation) {
      throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { observationId });
    }
    if (observation.status !== OBSERVATION_STATUS.PENDING_MODERATION) {
      throw new UrbanFloodReliefError(ERROR_CODES.MODERATION_REQUIRED, 'error.moderationRequired', {
        reason: 'observation_not_pending',
      });
    }
    const decision = typeof opts.decision === 'string' ? opts.decision.trim().toLowerCase() : '';
    if (decision !== 'approve' && decision !== 'reject') {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { decision: 'Moderation decision must be approve or reject.' },
      });
    }
    const reviewerId = normalizeOpaqueToken(opts.reviewerId, 'reviewerId');
    if (reviewerId && observation.reporterToken && reviewerId === observation.reporterToken) {
      throw new UrbanFloodReliefError(ERROR_CODES.PERMISSION_DENIED, 'error.permission', {
        reason: 'self_moderation_forbidden',
      });
    }
    const note = requireText(opts.note, 'note', {
      required: false,
      max: 300,
      label: 'Moderation note',
    });
    if (note) assertNoSensitiveText({ note });

    observation.moderationDecision = decision === 'approve' ? 'approved' : 'rejected';
    observation.moderationNote = note || null;
    observation.moderatedAt = nowIso;
    observation.moderatedBy = reviewerId || opts.reviewerRole;
    observation.updatedAt = nowIso;
    if (decision === 'approve') {
      observation.status = OBSERVATION_STATUS.PUBLISHED;
      observation.visibility = VISIBILITY.PUBLIC;
    } else {
      observation.status = OBSERVATION_STATUS.REJECTED;
      observation.visibility = VISIBILITY.PRIVATE;
    }
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'observation_moderated',
      caseId: caseObj.id,
      targetType: 'community_observation',
      targetId: observation.id,
      actorRole: opts.reviewerRole,
      actorRef: reviewerId || opts.reviewerRole,
      summary:
        decision === 'approve'
          ? 'Community observation approved for publication'
          : 'Community observation rejected and kept private',
      details: { decision, status: observation.status, visibility: observation.visibility },
    });
    return decorateObservation(observation, caseObj.locale);
  };

  const listCommunityObservations = (caseId, opts = {}) => {
    const caseObj = getCaseInternal(caseId);
    const locale = normalizeLocale(opts.locale || caseObj.locale);
    const source = opts.publicOnly
      ? caseObj.observations.filter(
          (obs) => obs.status === OBSERVATION_STATUS.PUBLISHED && obs.visibility === VISIBILITY.PUBLIC
        )
      : caseObj.observations;
    return source
      .map((obs) => decorateObservation(obs, locale))
      .sort((a, b) => {
        if (a.observedOn !== b.observedOn) return a.observedOn < b.observedOn ? -1 : 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
  };

  const getPublishedObservations = (opts = {}) => {
    const locale = normalizeLocale(opts.locale || 'en');
    const jurisdictionFilter = opts.jurisdictionId ? resolveJurisdiction(opts.jurisdictionId) : null;
    const results = [];
    for (const caseObj of state.cases.values()) {
      for (const obs of caseObj.observations) {
        if (obs.status !== OBSERVATION_STATUS.PUBLISHED || obs.visibility !== VISIBILITY.PUBLIC) continue;
        if (jurisdictionFilter) {
          if (jurisdictionFilter.status !== 'verified') continue;
          if (obs.jurisdictionId !== jurisdictionFilter.jurisdiction.id) continue;
        }
        results.push(decorateObservation(obs, locale));
      }
    }
    return results.sort((a, b) => {
      if (a.observedOn !== b.observedOn) return a.observedOn < b.observedOn ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  };

  const findReviewEntry = (reviewId) => {
    const entry = state.reviewQueue.find((item) => item.id === reviewId);
    if (!entry) {
      throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { reviewId });
    }
    return entry;
  };

  const resolveReviewTarget = (caseObj, targetType, targetId, jurisdictionId) => {
    if (targetType === 'official_link') {
      const source = findKnownOfficialSource(targetId);
      if (!source) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
      if (source.jurisdictionId !== jurisdictionId && source.jurisdictionId !== 'IN') {
        throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
          fields: { targetId: 'Target belongs to a different jurisdiction.' },
        });
      }
      return source.title;
    }
    if (targetType === 'route') {
      const route = [...EMERGENCY_ROUTES, ...RECOVERY_ROUTES].find((item) => item.id === targetId);
      if (!route) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
      if (!route.jurisdictionIds.includes(jurisdictionId) && !route.jurisdictionIds.includes('IN')) {
        throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
          fields: { targetId: 'Target route belongs to a different jurisdiction.' },
        });
      }
      return route.title;
    }
    if (targetType === 'timeline_entry') {
      const entry = caseObj.timeline.find((item) => item.id === targetId);
      if (!entry) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
      return entry.title;
    }
    if (targetType === 'damage_item') {
      const item = caseObj.damageItems.find((entry) => entry.id === targetId);
      if (!item) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
      return `${item.categoryLabel}: ${item.itemLabel}`;
    }
    const obs = caseObj.observations.find((entry) => entry.id === targetId);
    if (!obs) throw new UrbanFloodReliefError(ERROR_CODES.NOT_FOUND, 'error.notFound', { targetId });
    return 'Community observation';
  };

  const submitReviewRequest = (caseId, input, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    if (!isPlainObject(input)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { review: 'Review request must be an object.' },
      });
    }
    assertNoForbiddenKeys(input, [
      'targetType',
      'targetId',
      'reason',
      'jurisdictionId',
      'description',
      'proposedChange',
      'reporterRole',
      'reporterToken',
    ]);
    const targetType = typeof input.targetType === 'string' ? input.targetType.trim() : '';
    if (!REVIEW_TARGET_TYPES.has(targetType)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { targetType: 'Choose a valid review target type.' },
      });
    }
    const targetId = requireText(input.targetId, 'targetId', {
      required: true,
      min: 1,
      max: 100,
      label: 'Target',
    });
    const reason = typeof input.reason === 'string' ? input.reason.trim().toLowerCase() : '';
    if (!REVIEW_REASON_VALUES.has(reason)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { reason: 'Choose a valid review reason.' },
      });
    }
    const requestedJurisdiction =
      typeof input.jurisdictionId === 'string' && input.jurisdictionId.trim()
        ? input.jurisdictionId.trim()
        : caseObj.jurisdictionId;
    const resolved = resolveJurisdiction(requestedJurisdiction);
    if (resolved.status !== 'verified') {
      throw new UrbanFloodReliefError(ERROR_CODES.UNKNOWN_JURISDICTION, 'error.unknownJurisdiction', {
        jurisdictionId: requestedJurisdiction,
      });
    }
    const jurisdictionId = resolved.jurisdiction.id;
    const targetTitle = resolveReviewTarget(caseObj, targetType, targetId, jurisdictionId);
    const description = requireText(input.description, 'description', {
      required: true,
      min: 5,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Review description',
    });
    const proposedChange = requireText(input.proposedChange, 'proposedChange', {
      required: false,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Proposed change',
    });
    assertNoSensitiveText({ description, proposedChange });
    const reporterToken = normalizeOpaqueToken(input.reporterToken, 'reporterToken');
    const reporterRole =
      typeof input.reporterRole === 'string' && input.reporterRole.trim()
        ? input.reporterRole.trim().toLowerCase()
        : caseObj.role;

    const fingerprint = `review|${jurisdictionId}|${targetType}|${targetId}|${reason}|${normalizeForFingerprint(
      description
    )}`;
    const duplicate = state.reviewQueue.find(
      (item) => item.fingerprint === fingerprint && item.status !== REVIEW_QUEUE_STATUS.REJECTED
    );
    if (duplicate) {
      throw new UrbanFloodReliefError(ERROR_CODES.DUPLICATE_REPORT, 'error.duplicate', {
        existingId: duplicate.id,
        targetType: 'review_request',
      });
    }

    counters.review += 1;
    const entry = {
      id: `review-${counters.review}`,
      caseId: caseObj.id,
      jurisdictionId,
      targetType,
      targetId,
      targetTitle,
      reason,
      description,
      proposedChange,
      reporterRole,
      reporterToken,
      status: REVIEW_QUEUE_STATUS.OPEN,
      assignedTo: null,
      assignedAt: null,
      resolvedAt: null,
      resolvedBy: null,
      decision: null,
      resolutionNote: null,
      officialSourceModified: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      fingerprint,
    };
    state.reviewQueue.push(entry);
    caseObj.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'review_requested',
      caseId: caseObj.id,
      targetType: 'review_entry',
      targetId: entry.id,
      actorRole: caseObj.role,
      summary: `Human review requested: ${reason}`,
      details: { reviewTargetType: targetType, reviewTargetId: targetId, reason, jurisdictionId },
    });
    return clone(entry);
  };

  const listReviewQueue = (filters = {}) => {
    requireReviewerRole(filters.reviewerRole);
    const list = state.reviewQueue.filter((entry) => {
      if (filters.status && entry.status !== filters.status) return false;
      if (filters.reason && entry.reason !== filters.reason) return false;
      if (filters.jurisdictionId && entry.jurisdictionId !== filters.jurisdictionId) return false;
      if (filters.targetType && entry.targetType !== filters.targetType) return false;
      return true;
    });
    return list
      .map((entry) => clone(entry))
      .sort((a, b) => {
        if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
  };

  const getReviewQueueSummary = (options = {}) =>
    {
      requireReviewerRole(options.reviewerRole);
      const counts = {
        open: 0,
        in_review: 0,
        resolved: 0,
        rejected: 0,
        total: state.reviewQueue.length,
      };
      const byReason = {};
      for (const entry of state.reviewQueue) {
        if (Object.prototype.hasOwnProperty.call(counts, entry.status)) counts[entry.status] += 1;
        byReason[entry.reason] = (byReason[entry.reason] || 0) + 1;
      }
      return { counts, byReason };
    };

  const getReviewEntry = (reviewId, opts = {}) => {
    requireReviewerRole(opts.reviewerRole);
    return clone(findReviewEntry(reviewId));
  };

  const assignReviewEntry = (reviewId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    requireReviewerRole(opts.reviewerRole);
    const entry = findReviewEntry(reviewId);
    if (
      entry.status === REVIEW_QUEUE_STATUS.RESOLVED ||
      entry.status === REVIEW_QUEUE_STATUS.REJECTED
    ) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { status: 'Only open or in-review entries can be assigned.' },
      });
    }
    if (entry.status === REVIEW_QUEUE_STATUS.IN_REVIEW) {
      return clone(entry);
    }
    const reviewerId = normalizeOpaqueToken(opts.reviewerId, 'reviewerId');
    entry.status = REVIEW_QUEUE_STATUS.IN_REVIEW;
    entry.assignedTo = reviewerId || opts.reviewerRole;
    entry.assignedAt = nowIso;
    entry.updatedAt = nowIso;
    appendAudit({
      at: nowIso,
      action: 'review_assigned',
      caseId: entry.caseId,
      targetType: 'review_entry',
      targetId: entry.id,
      actorRole: opts.reviewerRole,
      actorRef: reviewerId || opts.reviewerRole,
      summary: 'Review entry assigned to a human reviewer',
      details: { reason: entry.reason },
    });
    return clone(entry);
  };

  const resolveReviewEntry = (reviewId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    requireReviewerRole(opts.reviewerRole);
    const entry = findReviewEntry(reviewId);
    if (
      entry.status === REVIEW_QUEUE_STATUS.RESOLVED ||
      entry.status === REVIEW_QUEUE_STATUS.REJECTED
    ) {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { status: 'This review entry is already closed.' },
      });
    }
    const decision = typeof opts.decision === 'string' ? opts.decision.trim().toLowerCase() : 'resolve';
    if (decision !== 'resolve' && decision !== 'reject') {
      throw new UrbanFloodReliefError(ERROR_CODES.INCOMPLETE_RECORD, 'error.incomplete', {
        fields: { decision: 'Review decision must be resolve or reject.' },
      });
    }
    const resolutionNote = requireText(opts.resolutionNote, 'resolutionNote', {
      required: true,
      min: 5,
      max: MAX_FREE_TEXT_LENGTH,
      label: 'Resolution note',
    });
    assertNoSensitiveText({ resolutionNote });
    const reviewerId = normalizeOpaqueToken(opts.reviewerId, 'reviewerId');

    entry.status =
      decision === 'resolve' ? REVIEW_QUEUE_STATUS.RESOLVED : REVIEW_QUEUE_STATUS.REJECTED;
    entry.decision = decision;
    entry.resolutionNote = resolutionNote;
    entry.resolvedBy = reviewerId || opts.reviewerRole;
    entry.resolvedAt = nowIso;
    entry.updatedAt = nowIso;
    entry.officialSourceModified = false;
    appendAudit({
      at: nowIso,
      action: 'review_resolved',
      caseId: entry.caseId,
      targetType: 'review_entry',
      targetId: entry.id,
      actorRole: opts.reviewerRole,
      actorRef: reviewerId || opts.reviewerRole,
      summary: `Review entry ${decision === 'resolve' ? 'resolved' : 'rejected'} by a human reviewer`,
      details: { decision, reason: entry.reason, officialSourceModified: false },
    });
    return clone(entry);
  };

  const getAuditHistory = (filters = {}) => {
    const list = filters && filters.caseId
      ? state.auditTrail.filter((entry) => entry.caseId === filters.caseId)
      : state.auditTrail;
    return list.map((entry) => clone(entry));
  };

  const getLowBandwidthView = (caseId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const locale = normalizeLocale(opts.locale || caseObj.locale);
    const routeType = opts.routeType || ROUTE_TYPES.EMERGENCY;
    const timeline = listTimeline(caseId, { now: nowIso, locale });
    const payload = buildLowBandwidthPayload({
      jurisdictionId: caseObj.jurisdictionId,
      routeType,
      locale,
      now: nowIso,
      inventory: caseObj.damageItems,
      timeline,
      observations: caseObj.observations,
    });
    return payload;
  };

  const exportChronology = (caseId, opts = {}) => {
    const { nowIso } = resolveNow(opts.now, defaultNow);
    const caseObj = getCaseInternal(caseId);
    const locale = normalizeLocale(opts.locale || caseObj.locale);
    const format = opts.format === undefined ? 'text' : String(opts.format).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(EXPORT_FORMATS, format)) {
      throw new UrbanFloodReliefError(ERROR_CODES.INVALID_EXPORT_FORMAT, 'error.generic', {
        format,
        allowed: Object.keys(EXPORT_FORMATS),
      });
    }
    const timeline = listTimeline(caseId, { now: nowIso, locale });
    const completeness = getCaseCompleteness(caseId);
    const observations = caseObj.observations.map((obs) => decorateObservation(obs, locale));
    const doc = buildChronologyDocument({
      caseData: caseObj,
      inventory: caseObj.damageItems,
      timeline,
      observations,
      nowIso,
      locale,
      completeness,
    });
    const formatted = formatChronologyExport(doc, format);
    const filename = `urban-flood-relief-chronology-${caseObj.id}-${nowIso.slice(0, 10)}.${formatted.extension}`;
    appendAudit({
      at: nowIso,
      action: 'chronology_exported',
      caseId: caseObj.id,
      targetType: 'case',
      targetId: caseObj.id,
      actorRole: caseObj.role,
      summary: 'Private chronology exported by the user',
      details: {
        format,
        timelineEntries: timeline.length,
        damageItems: caseObj.damageItems.length,
        communityObservations: caseObj.observations.length,
      },
    });
    return {
      caseId: caseObj.id,
      format,
      filename,
      mimeType: formatted.mimeType,
      generatedAt: nowIso,
      locale,
      entryCount: timeline.length,
      counts: {
        timeline: timeline.length,
        damageInventory: caseObj.damageItems.length,
        communityObservations: caseObj.observations.length,
      },
      completeness,
      content: formatted.content,
    };
  };

  return {
    createCase,
    getCase,
    changeJurisdiction,
    getCaseRouteContext,
    selectRoute,
    getCaseOfficialLinks,
    setIncidentDate,
    addDamageItem,
    updateDamageItem,
    listDamageItems,
    getCaseCompleteness,
    addMilestone,
    addOfficialTimelineRecord,
    listTimeline,
    groupTimelineByOrigin,
    addCommunityObservation,
    shareCommunityObservation,
    moderateCommunityObservation,
    listCommunityObservations,
    getPublishedObservations,
    submitReviewRequest,
    listReviewQueue,
    getReviewQueueSummary,
    getReviewEntry,
    assignReviewEntry,
    resolveReviewEntry,
    getAuditHistory,
    getLowBandwidthView,
    exportChronology,
  };
}

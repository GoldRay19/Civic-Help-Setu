/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-data detection, safe redaction,
 * URL allowlist verification, calendar ISO date validation, and schema sanitization
 * for Issue #7863: Rural Road Damage Reporting and Maintenance Follow-Up Guide.
 */

import {
  ALLOWED_OFFICIAL_HOSTS,
  DAMAGE_TYPES,
  FOLLOW_UP_STATUSES,
  LOCATION_MODES,
  MAX_CHECKED_ITEMS,
  MAX_LOCAL_REPORTS,
  MAX_UPDATES_PER_REPORT,
  OFFICIAL_CHANNELS,
  PHOTO_STATUSES,
  ROAD_CATEGORIES,
  STATE_UT_OPTIONS,
} from './schema.js';

export const FORBIDDEN_KEYS = Object.freeze([
  'name',
  'fullName',
  'complainantName',
  'reporterName',
  'officerName',
  'contractorName',
  'email',
  'phone',
  'mobile',
  'phoneNumber',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'epic',
  'voterId',
  'passport',
  'drivingLicence',
  'vehicleNumber',
  'bankAccount',
  'ifsc',
  'address',
  'homeAddress',
  'houseNumber',
  'flatNumber',
  'gps',
  'latitude',
  'longitude',
  'coords',
  'exactCoords',
  'photo',
  'photos',
  'photoData',
  'imageData',
  'exif',
  'attachments',
  'signature',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_KEYS.map((key) => key.toLowerCase()));
const VALID_STATES = new Set(STATE_UT_OPTIONS.map((item) => item.code));
const VALID_ROAD_CATEGORIES = new Set(ROAD_CATEGORIES.map((item) => item.id));
const VALID_DAMAGE_TYPES = new Set(DAMAGE_TYPES.map((item) => item.id));
const VALID_STATUSES = new Set(FOLLOW_UP_STATUSES.map((item) => item.id));
const VALID_LOCATION_MODES = new Set(LOCATION_MODES.map((item) => item.id));
const VALID_PHOTO_STATUSES = new Set(PHOTO_STATUSES.map((item) => item.id));
const VALID_CHANNELS = new Set(OFFICIAL_CHANNELS.map((item) => item.id));
const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS.map((host) => host.toLowerCase()));

const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'email', label: 'email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { id: 'aadhaar', label: '12-digit ID-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'phone', label: 'mobile/phone number', regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/g },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'vehicle', label: 'vehicle plate number', regex: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi },
  {
    id: 'precise_gps',
    label: 'precise GPS coordinates',
    regex: /(?<!\d)-?(?:[1-8]?\d(?:\.\d{3,})|90\.0{3,})\s*,\s*-?(?:1[0-7]\d(?:\.\d{3,})|[1-9]?\d(?:\.\d{3,})|180\.0{3,})(?!\d)/g,
  },
  {
    id: 'home_address',
    label: 'house/flat number wording',
    regex: /\b(?:house|flat|h\.?\s*no\.?|door\s*no\.?|plot\s*no\.?)\s*[:#-]?\s*[a-z0-9/-]{1,12}\b/gi,
  },
]);

export function stripControlChars(value) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9) {
      out += ' ';
    } else if (code >= 32 && code !== 127) {
      out += value[i];
    }
  }
  return out;
}

export function sanitizeText(value, maxLength = 240) {
  return stripControlChars(value).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port &&
      ALLOWED_HOST_SET.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
    const fresh = new RegExp(rule.regex.source, flags);
    if (fresh.test(text)) {
      findings.push({ id: rule.id, label: rule.label });
    }
  }
  return findings;
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let cleaned = stripControlChars(text);
  for (const rule of SENSITIVE_PATTERNS) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
    const fresh = new RegExp(rule.regex.source, flags);
    cleaned = cleaned.replace(fresh, `[REDACTED ${rule.id.toUpperCase()}]`);
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

export function maskReferenceId(raw) {
  const cleaned = sanitizeText(raw, 40).replace(/[^a-zA-Z0-9/_-]/g, '');
  if (!cleaned) return '';
  if (cleaned.includes('****')) return cleaned;
  if (cleaned.length <= 4) return '****';
  return `****-${cleaned.slice(-4)}`;
}

export function stripForbiddenKeys(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const safe = {};
  for (const [key, value] of Object.entries(obj)) {
    if (!FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      safe[key] = value;
    }
  }
  return safe;
}

export function sanitizeUpdateRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const clean = stripForbiddenKeys(raw);
  const id = sanitizeText(clean.id, 80);
  const date = isValidIsoDate(clean.date) ? clean.date.trim() : '';
  const statusId = VALID_STATUSES.has(clean.statusId) ? clean.statusId : 'draft_local';
  const note = redactSensitiveText(sanitizeText(clean.note, 320));
  if (!id || !date) return null;
  return {
    id,
    date,
    statusId,
    note,
    sourceType: 'self_recorded',
  };
}

export function sanitizeReportRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const clean = stripForbiddenKeys(raw);
  const id = sanitizeText(clean.id, 80);
  const district = sanitizeText(clean.district, 100);
  const block = sanitizeText(clean.block, 100);
  const village = sanitizeText(clean.village, 120);
  const stretchLabel = redactSensitiveText(sanitizeText(clean.stretchLabel, 180));
  const landmark = redactSensitiveText(sanitizeText(clean.landmark, 180));
  const observedDate = isValidIsoDate(clean.observedDate) ? clean.observedDate.trim() : '';

  if (!id || !district || !village || !stretchLabel || !observedDate) return null;

  const updates = Array.isArray(clean.updates)
    ? clean.updates
        .map((item) => sanitizeUpdateRecord(item))
        .filter(Boolean)
        .slice(0, MAX_UPDATES_PER_REPORT)
    : [];

  return {
    id,
    isSynthetic: Boolean(clean.isSynthetic),
    stateCode: VALID_STATES.has(clean.stateCode) ? clean.stateCode : 'MH',
    district,
    block,
    village,
    stretchLabel,
    landmark,
    roadCategoryId: VALID_ROAD_CATEGORIES.has(clean.roadCategoryId)
      ? clean.roadCategoryId
      : 'unknown_road_owner',
    damageTypeId: VALID_DAMAGE_TYPES.has(clean.damageTypeId)
      ? clean.damageTypeId
      : 'potholes_surface_loss',
    observedDate,
    locationMode: VALID_LOCATION_MODES.has(clean.locationMode)
      ? clean.locationMode
      : 'landmark_only',
    photoStatus: VALID_PHOTO_STATUSES.has(clean.photoStatus)
      ? clean.photoStatus
      : 'no_photo_written_note',
    channelId: VALID_CHANNELS.has(clean.channelId) ? clean.channelId : 'not_submitted_yet',
    maskedReferenceId: maskReferenceId(clean.maskedReferenceId || ''),
    statusId: VALID_STATUSES.has(clean.statusId) ? clean.statusId : 'draft_local',
    summary: redactSensitiveText(sanitizeText(clean.summary, 400)),
    boardInfo: redactSensitiveText(sanitizeText(clean.boardInfo, 160)),
    createdAt: sanitizeText(clean.createdAt, 40) || `${observedDate}T00:00:00.000Z`,
    updates,
  };
}

export function sanitizeCheckedItems(rawList) {
  if (!Array.isArray(rawList)) return [];
  return Array.from(
    new Set(
      rawList
        .filter((item) => typeof item === 'string')
        .map((item) => sanitizeText(item, 60))
        .filter(Boolean),
    ),
  ).slice(0, MAX_CHECKED_ITEMS);
}

export function sanitizeReportsList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((item) => sanitizeReportRecord(item))
    .filter(Boolean)
    .slice(0, MAX_LOCAL_REPORTS);
}

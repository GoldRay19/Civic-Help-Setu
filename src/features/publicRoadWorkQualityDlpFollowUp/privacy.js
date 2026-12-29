/**
 * @file privacy.js
 * @description Privacy minimization, automatic PII/location redaction, reference ID
 * masking, forbidden-key stripping, and allowlist-enforced official HTTPS URL checks
 * for Issue #6926: Public Road Work Quality Inspection and Defect Liability Follow-Up.
 */

import {
  ALLOWED_OFFICIAL_HOSTS,
  CASE_STATUS_OPTIONS,
  CORRECTION_TYPES,
  DEFECT_SCENARIOS,
  DLP_WINDOW_OPTIONS,
  LOCAL_BODY_TYPES,
  ROAD_CATEGORIES,
} from './schema.js';

export const FORBIDDEN_KEYS = Object.freeze([
  'name',
  'fullName',
  'complainantName',
  'reporterName',
  'contractorName',
  'engineerName',
  'ownerName',
  'witnessName',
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
  'bidAmount',
  'unitRate',
  'address',
  'homeAddress',
  'houseNumber',
  'plotNumber',
  'flatNumber',
  'gps',
  'latitude',
  'longitude',
  'coords',
  'photo',
  'photos',
  'photoData',
  'imageData',
  'attachments',
  'signature',
]);

const VALID_CASE_STATUSES = new Set(CASE_STATUS_OPTIONS.map((item) => item.id));
const VALID_DEFECTS = new Set(DEFECT_SCENARIOS.map((item) => item.id));
const VALID_ROAD_CATEGORIES = new Set(ROAD_CATEGORIES.map((item) => item.id));
const VALID_LOCAL_BODIES = new Set(LOCAL_BODY_TYPES.map((item) => item.id));
const VALID_DLP_WINDOWS = new Set(DLP_WINDOW_OPTIONS.map((item) => item.id));
const VALID_CORRECTION_TYPES = new Set(CORRECTION_TYPES.map((item) => item.id));

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_KEYS.map((key) => key.toLowerCase()));

/**
 * Strips ASCII control characters (except spaces) and trims length.
 */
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

export function sanitizeTextField(value, maxLength = 240) {
  return stripControlChars(value).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Checks whether a string is a valid calendar ISO date YYYY-MM-DD.
 */
export function isSafeIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Enforces credential-free HTTPS URLs strictly matching ALLOWED_OFFICIAL_HOSTS
 * (exact match or subdomain). Returns '' if blocked or invalid.
 */
export function safeHttpsUrl(rawUrl, allowlist = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!hostname) return '';
    const allowed = allowlist.some((host) => {
      const normalized = String(host).toLowerCase().replace(/^\.+|\.+$/g, '');
      return hostname === normalized || hostname.endsWith(`.${normalized}`);
    });
    if (!allowed) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Automatically redacts likely personal identifiers, sensitive financial/vehicle data,
 * URL credentials, exact house/plot numbers, and GPS coordinates from free-text notes.
 */
export function redactSensitiveText(input, maxLength = 320) {
  const cleaned = sanitizeTextField(input, Math.max(maxLength * 2, 600));
  if (!cleaned) return '';

  const redacted = cleaned
    // URL credentials (https://user:pass@host)
    .replace(/https?:\/\/[^\s/@]+:[^\s/@]+@/gi, 'https://[REDACTED-CREDENTIAL]@')
    // Email addresses
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED-EMAIL]')
    // Aadhaar-like 12-digit numbers (grouped or continuous)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-ID]')
    // PAN numbers
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED-PAN]')
    // IFSC codes
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED-IFSC]')
    // EPIC / Voter IDs
    .replace(/\b[A-Z]{3}\d{7}\b/gi, '[REDACTED-EPIC]')
    // Indian Passport numbers
    .replace(/\b[A-PR-WYa-pr-wy]\d{7}\b/g, '[REDACTED-PASSPORT]')
    // Vehicle registration plates (e.g., MH12AB1234 or DL 01 AA 1234)
    .replace(/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, '[REDACTED-VEHICLE]')
    // Indian phone / mobile numbers (+91 or 10 digits starting with 6-9)
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[REDACTED-PHONE]')
    // Decimal GPS coordinates (e.g., 19.0760, 72.8777)
    .replace(/\b-?\d{1,2}\.\d{3,}\s*[,;\s]\s*-?\d{1,3}\.\d{3,}\b/g, '[REDACTED-GPS]')
    // 6-digit Indian PIN codes when labeled or standalone
    .replace(/\b(?:pin(?:code)?[\s:=#-]*)?[1-9]\d{5}\b/gi, (match) =>
      /\d{6}/.test(match) ? '[REDACTED-PIN]' : match,
    )
    // Bank account references
    .replace(/\b(?:a\/c|acct|account)(?:\s*(?:no|number|#))?[\s:=#-]*\d{6,18}\b/gi, '[REDACTED-ACCOUNT]')
    // Exact house / plot / flat / door numbers
    .replace(/\b(?:house|flat|plot|door|shop|h\.?no|d\.?no)(?:\s*(?:no|number|#))?[\s:=#-]*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED-UNIT]')
    // Named person labels
    .replace(
      /\b(?:complainant|reporter|owner|tenant|contractor|engineer|witness|officer|signed\s+by)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi,
      (match) => `${match.split(/[:=-]/)[0].trim()}: [REDACTED-NAME]`,
    );

  return redacted.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Returns true if the input contained content that triggered automatic PII redaction.
 */
export function detectRedactionChanges(rawInput) {
  const baseline = sanitizeTextField(rawInput, 600);
  if (!baseline) return false;
  return redactSensitiveText(baseline, 600) !== baseline;
}

/**
 * Masks an optional work-order, tender, or municipal grievance ID by keeping only
 * the last 4 alphanumeric characters. Never exposes the full identifier.
 */
export function maskReferenceId(rawId) {
  const cleaned = sanitizeTextField(rawId, 64).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!cleaned) return '';
  if (cleaned.length <= 4) return `****${cleaned}`;
  return `****${cleaned.slice(-4)}`;
}

/**
 * Recursively strips forbidden personal/sensitive keys from plain objects.
 */
export function stripForbiddenKeys(input) {
  if (Array.isArray(input)) {
    return input.map((item) => stripForbiddenKeys(item));
  }
  if (!input || typeof input !== 'object') return input;
  const clean = {};
  for (const [key, val] of Object.entries(input)) {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) continue;
    clean[key] = stripForbiddenKeys(val);
  }
  return clean;
}

/**
 * Validates and sanitizes a single local-only follow-up tracker entry.
 */
export function sanitizeTrackerEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const stripped = stripForbiddenKeys(raw);

  const id = sanitizeTextField(stripped.id || '', 64).replace(/[^A-Za-z0-9_-]/g, '');
  if (!id) return null;

  const stretchLabel = redactSensitiveText(stripped.stretchLabel || '', 120);
  if (!stretchLabel) return null;

  const status = VALID_CASE_STATUSES.has(stripped.status)
    ? stripped.status
    : 'draft_prepared';
  const defectScenarioId = VALID_DEFECTS.has(stripped.defectScenarioId)
    ? stripped.defectScenarioId
    : 'premature_surface_failure';
  const roadCategoryId = VALID_ROAD_CATEGORIES.has(stripped.roadCategoryId)
    ? stripped.roadCategoryId
    : 'urban_municipal_road';
  const localBodyTypeId = VALID_LOCAL_BODIES.has(stripped.localBodyTypeId)
    ? stripped.localBodyTypeId
    : 'municipal_corporation';
  const dlpWindowId = VALID_DLP_WINDOWS.has(stripped.dlpWindowId)
    ? stripped.dlpWindowId
    : 'unclear_unknown';

  const stateCode = sanitizeTextField(stripped.stateCode || 'OTHER', 8)
    .toUpperCase()
    .replace(/[^A-Z]/g, '') || 'OTHER';

  // Ensure already-masked values stay masked cleanly without doubling asterisks
  const rawRef = sanitizeTextField(stripped.maskedRefId || '', 64);
  const maskedRefId = rawRef ? maskReferenceId(rawRef) : '';

  const note = redactSensitiveText(stripped.note || '', 280);
  const dlpEndDate = isSafeIsoDate(stripped.dlpEndDate) ? stripped.dlpEndDate.trim() : '';
  const followUpDate = isSafeIsoDate(stripped.followUpDate) ? stripped.followUpDate.trim() : '';
  const savedDate = isSafeIsoDate(stripped.savedDate) ? stripped.savedDate.trim() : '';

  return {
    id,
    stretchLabel,
    stateCode,
    roadCategoryId,
    localBodyTypeId,
    defectScenarioId,
    dlpWindowId,
    status,
    maskedRefId,
    dlpEndDate,
    followUpDate,
    savedDate,
    note,
    localOnly: true,
    transmitted: false,
  };
}

/**
 * Validates and sanitizes a local-only source correction report draft.
 * External suggested URLs are accepted ONLY if they pass the official host allowlist.
 */
export function sanitizeCorrectionDraft(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const stripped = stripForbiddenKeys(raw);

  const id = sanitizeTextField(stripped.id || '', 64).replace(/[^A-Za-z0-9_-]/g, '');
  if (!id) return null;

  const sourceId = sanitizeTextField(stripped.sourceId || '', 80).replace(/[^A-Za-z0-9_-]/g, '');
  const correctionType = VALID_CORRECTION_TYPES.has(stripped.correctionType)
    ? stripped.correctionType
    : 'outdated_rule';
  const summary = redactSensitiveText(stripped.summary || '', 320);
  if (!summary) return null;

  const rawSuggestedUrl = sanitizeTextField(stripped.suggestedUrl || '', 300);
  const safeSuggestedUrl = rawSuggestedUrl ? safeHttpsUrl(rawSuggestedUrl) : '';
  const suggestedUrlRejected = Boolean(rawSuggestedUrl && !safeSuggestedUrl);

  const createdDate = isSafeIsoDate(stripped.createdDate) ? stripped.createdDate.trim() : '';

  return {
    id,
    sourceId: sourceId || 'general-catalog',
    correctionType,
    summary,
    suggestedUrl: safeSuggestedUrl,
    suggestedUrlRejected,
    createdDate,
    isLocalDraftOnly: true,
    transmitted: false,
    officiallyConfirmed: false,
  };
}

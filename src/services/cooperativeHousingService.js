/**
 * @file cooperativeHousingService.js
 * @description Domain engine for Cooperative Housing Society Public Record and
 * Registrar Complaint Preparation (#4350).
 *
 * Works identically in browser (Vite) and plain Node ESM (api/[...path].js).
 * All relative imports carry explicit `.js` extensions and zero Node-only modules are used.
 */

import {
  AUDIT_AVAILABILITY_STATUS,
  AUDIT_GLOSSARY_TERMS,
  AUDIT_GUIDE_RECORDS,
  AUDIT_JURISDICTION_TIERS,
  AUDIT_MEMBER_JOURNEY_STEPS,
  AUDIT_VERIFICATION_STATUS,
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  COMPLAINT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  JOURNEY_STATES,
  NO_GUARANTEE_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  PUBLIC_SOCIETY_RECORDS,
  RECORD_TYPES,
  REGISTRAR_PROCEDURE_STAGES,
  RESPONSIBLE_AUTHORITIES,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  UPLOAD_PRIVACY_DISCLOSURE,
  VOLATILITY_INTERVALS,
} from '../data/cooperativeHousingData.js';
import { createAttachmentBatch, DEFAULT_POLICY } from './attachmentSafeUploadService.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export {
  AUDIT_AVAILABILITY_STATUS,
  AUDIT_GLOSSARY_TERMS,
  AUDIT_GUIDE_RECORDS,
  AUDIT_JURISDICTION_TIERS,
  AUDIT_MEMBER_JOURNEY_STEPS,
  AUDIT_VERIFICATION_STATUS,
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  COMPLAINT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  JOURNEY_STATES,
  NO_GUARANTEE_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  PUBLIC_SOCIETY_RECORDS,
  RECORD_TYPES,
  REGISTRAR_PROCEDURE_STAGES,
  RESPONSIBLE_AUTHORITIES,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  UPLOAD_PRIVACY_DISCLOSURE,
  VOLATILITY_INTERVALS,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.org.in',
  '.ac.in',
  '.edu.in',
]);

const VALID_AUTHORITY_LEVELS = new Set(AUTHORITY_LEVELS.map((l) => l.id));
const VALID_RECORD_TYPES = new Set(RECORD_TYPES.map((r) => r.id));
const VALID_COMPLAINT_CATEGORIES = new Set(COMPLAINT_CATEGORIES.map((c) => c.id));
const VALID_STAGES = new Set(REGISTRAR_PROCEDURE_STAGES.map((s) => s.id));
const VALID_REVIEW_STATES = new Set(Object.values(SOURCE_REVIEW_STATES));
const VALID_BINDING_NATURES = new Set(Object.values(BINDING_NATURE));
const ALLOWED_MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);
const REG_NO_RE = /^[A-Z0-9][A-Z0-9()/._-]{3,48}$/i;

const PII_PATTERNS = [
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // 12-digit Aadhaar
  /\b[A-Z]{5}\d{4}[A-Z]\b/i, // PAN
  /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/, // Indian mobile number
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/i, // IFSC code
  /\b\d{11,18}\b/, // Unmasked 11-18 digit bank/account/phone digits
  /\b(?:otp|password|passcode|mpin|cvv|biometric|aadhaar|pan)\b\s*[:=#-]?\s*\S+/i,
  /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/, // JWT
];

const FORBIDDEN_KEY_RE =
  /^(?:aadhaar\w*|aadhar\w*|pan\w*|phone|mobile|email|e_?mail|ifsc\w*|bank_?account\w*|full_?address|resident_?name|otp|password|passcode|pin|mpin|cvv|biometric\w*)$/i;

/**
 * Pure-JS synchronous SHA-256 hex digest (works in both Browser and Node without node:crypto).
 */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256SyncHex(inputText) {
  const bytes = new TextEncoder().encode(String(inputText));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return Array.from(h, (v) => v.toString(16).padStart(8, '0')).join('');
}

export function computeRecordFingerprint(parts = []) {
  const canonical = parts.map((p) => String(p ?? '').trim().toLowerCase()).join('|');
  return sha256SyncHex(canonical);
}

export function computeStableId(prefix, parts = []) {
  const safePrefix = String(prefix || 'id').replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'id';
  return `${safePrefix}-${computeRecordFingerprint(parts).slice(0, 16)}`;
}

/**
 * Recursively detects prohibited PII, full phone/Aadhaar/PAN/IFSC/bank numbers, or credentials.
 */
export function hasForbiddenCooperativePII(payload) {
  if (payload === null || payload === undefined) return false;
  if (typeof payload === 'string') {
    return PII_PATTERNS.some((re) => re.test(payload));
  }
  if (Array.isArray(payload)) {
    return payload.some((item) => hasForbiddenCooperativePII(item));
  }
  if (typeof payload === 'object') {
    return Object.entries(payload).some(([key, value]) => {
      if (FORBIDDEN_KEY_RE.test(key) && value !== null && value !== undefined && String(value).trim() !== '') {
        return true;
      }
      return hasForbiddenCooperativePII(value);
    });
  }
  return false;
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DAY_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Returns day difference (toDate - fromDate). Returns null when either date is invalid.
 */
export function daysBetweenIsoDates(fromDate, toDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const start = Date.parse(`${fromDate}T00:00:00.000Z`);
  const end = Date.parse(`${toDate}T00:00:00.000Z`);
  return Math.round((end - start) / 86400000);
}

/**
 * Validates official regulator/government HTTPS URLs (rejects HTTP, shorteners, IPs, credentials, JS URLs).
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, reason: 'Official source URL is required.', normalizedUrl: '' };
  }
  const trimmed = rawUrl.trim();
  // eslint-disable-next-line no-control-regex -- intentionally reject control characters in URLs
  if (trimmed.length > 2048 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return { ok: false, reason: 'URL contains disallowed control characters or exceeds length.', normalizedUrl: '' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'URL format is invalid.', normalizedUrl: '' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Official source URLs must use HTTPS.', normalizedUrl: '' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'URLs must not embed credentials.', normalizedUrl: '' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || IPV4_RE.test(host) || SHORTENER_HOST_RE.test(host)) {
    return { ok: false, reason: 'URL host must be an official government or statutory domain, not a shortener or IP.', normalizedUrl: '' };
  }
  const isOfficialSuffix = OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  if (!isOfficialSuffix) {
    return { ok: false, reason: `Domain "${host}" is not recognized as an official Indian government/regulator host (.gov.in, .nic.in, .org.in, .ac.in, .edu.in).`, normalizedUrl: '' };
  }
  return { ok: true, reason: '', normalizedUrl: parsed.href };
}

/**
 * Validates multi-level authority alignment.
 */
export function validateAuthorityMapping(authorityLevel, authorityId = '', jurisdiction = '') {
  const errors = [];
  if (!VALID_AUTHORITY_LEVELS.has(authorityLevel)) {
    errors.push(`Authority level "${authorityLevel}" must be one of central, state, district, municipal, or institutional.`);
  }
  const auth = authorityId ? RESPONSIBLE_AUTHORITIES.find((a) => a.id === authorityId) : null;
  if (authorityId && !auth) {
    errors.push(`Authority ID "${authorityId}" is not in the verified authority registry.`);
  }
  if (auth && authorityLevel && auth.level !== authorityLevel) {
    errors.push(`Authority "${auth.name}" belongs to level "${auth.level}", not "${authorityLevel}".`);
  }
  if (auth && jurisdiction && auth.jurisdiction && !auth.jurisdiction.startsWith('All India') && auth.level === 'state') {
    if (auth.jurisdiction.toLowerCase() !== String(jurisdiction).trim().toLowerCase()) {
      errors.push(`Authority "${auth.name}" covers "${auth.jurisdiction}", not "${jurisdiction}".`);
    }
  }
  return { ok: errors.length === 0, errors, authority: auth };
}

/**
 * Validates an official source entry (name, authority, jurisdiction, URL, dates, review interval).
 */
export function validateSourceRecord(source = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const missingFields = [];

  if (hasForbiddenCooperativePII(source)) {
    errors.push('Source entry must not contain personal data.');
  }

  const sourceName = sanitizePlainText(String(source.sourceName || '').trim(), { max: 220 });
  const authority = sanitizePlainText(String(source.authority || '').trim(), { max: 180 });
  const jurisdiction = sanitizePlainText(String(source.jurisdiction || '').trim(), { max: 100 });
  const authorityLevel = String(source.authorityLevel || '').trim();
  const authorityId = String(source.authorityId || '').trim();
  const bindingNature = String(source.bindingNature || BINDING_NATURE.EXPLANATORY_NOTE).trim();
  const reviewStatus = String(source.reviewStatus || SOURCE_REVIEW_STATES.AWAITING_VERIFICATION).trim();

  if (!sourceName) missingFields.push('sourceName');
  if (!authority) missingFields.push('authority');
  if (!jurisdiction) missingFields.push('jurisdiction');
  if (!source.url) missingFields.push('url');
  if (!source.issueDate) missingFields.push('issueDate');
  if (!source.lastCheckedAt) missingFields.push('lastCheckedAt');

  const urlCheck = source.url ? validateOfficialUrl(source.url) : { ok: false, reason: 'URL is missing.', normalizedUrl: '' };
  if (!urlCheck.ok) errors.push(urlCheck.reason);

  if (source.issueDate && !isValidIsoDate(source.issueDate)) {
    errors.push('Issue date must be a real YYYY-MM-DD calendar date.');
  }
  if (source.lastCheckedAt && !isValidIsoDate(source.lastCheckedAt)) {
    errors.push('Last-checked date must be a real YYYY-MM-DD calendar date.');
  }
  if (isValidIsoDate(source.issueDate) && isValidIsoDate(source.lastCheckedAt) && source.issueDate > source.lastCheckedAt) {
    errors.push('Issue date cannot be later than last-checked date.');
  }
  if (isValidIsoDate(source.lastCheckedAt) && isValidIsoDate(asOfDate) && source.lastCheckedAt > asOfDate) {
    errors.push('Last-checked date cannot be in the future.');
  }

  const interval = Number(source.reviewIntervalDays);
  if (!Number.isInteger(interval) || interval < 7 || interval > 365) {
    errors.push('Review interval must be an integer between 7 and 365 days.');
  }

  const authCheck = validateAuthorityMapping(authorityLevel, authorityId, jurisdiction);
  errors.push(...authCheck.errors);

  if (!VALID_BINDING_NATURES.has(bindingNature)) {
    errors.push('Binding nature must be binding_requirement, explanatory_note, or unverified_submission.');
  }
  if (!VALID_REVIEW_STATES.has(reviewStatus)) {
    errors.push('Review status is invalid.');
  }

  return {
    ok: errors.length === 0 && missingFields.length === 0,
    errors,
    missingFields,
    normalizedUrl: urlCheck.normalizedUrl,
  };
}

/**
 * Evaluates freshness, staleness, missing fields, conflict status, and trust warnings.
 */
export function evaluateSourceFreshness(source = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const missingFields = [];
  if (!source.sourceName) missingFields.push('sourceName');
  if (!source.authority) missingFields.push('authority');
  if (!source.jurisdiction) missingFields.push('jurisdiction');
  if (!source.url || !validateOfficialUrl(source.url).ok) missingFields.push('url');
  if (!isValidIsoDate(source.issueDate)) missingFields.push('issueDate');
  if (!isValidIsoDate(source.lastCheckedAt)) missingFields.push('lastCheckedAt');

  const intervalDays = Number(source.reviewIntervalDays) || VOLATILITY_INTERVALS.medium_volatility;
  const daysSinceChecked = isValidIsoDate(source.lastCheckedAt)
    ? daysBetweenIsoDates(source.lastCheckedAt, asOfDate)
    : null;
  const isStale = daysSinceChecked === null || daysSinceChecked > intervalDays;
  const isAwaitingVerification =
    source.reviewStatus === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION ||
    source.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION;
  const hasConflict = Boolean(source.hasConflict);
  const isRetired = source.reviewStatus === SOURCE_REVIEW_STATES.RETIRED;
  const isRejected = source.reviewStatus === SOURCE_REVIEW_STATES.REJECTED;

  const warnings = [];
  if (isStale) {
    warnings.push(
      daysSinceChecked === null
        ? 'Missing valid verification timestamp.'
        : `Source last checked ${daysSinceChecked} days ago (exceeds ${intervalDays}-day review interval).`
    );
  }
  if (hasConflict) {
    warnings.push(source.conflictNote || 'Source conflict reported; review before relying on exact rule.');
  }
  if (missingFields.length > 0) {
    warnings.push(`Missing or unverified fields: ${missingFields.join(', ')}.`);
  }
  if (isAwaitingVerification) {
    warnings.push(`Status is "${source.reviewStatus}"; not yet cleared as verified guidance.`);
  }
  if (isRetired) {
    warnings.push('Source has been retired; consult replacement circular.');
  }

  return {
    daysSinceChecked,
    reviewIntervalDays: intervalDays,
    isStale,
    hasConflict,
    missingFields,
    isAwaitingVerification,
    isRetired,
    isRejected,
    requiresCaution: isStale || hasConflict || missingFields.length > 0 || isAwaitingVerification || isRetired,
    warnings,
  };
}

/**
 * Validates a public society record (registration, AGM minutes, audit, or member notice).
 */
export function validateSocietyRecord(record = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (hasForbiddenCooperativePII(record)) {
    errors.push('Society record contains prohibited personal identifiers (phone, email, Aadhaar, PAN, IFSC, or full bank digits).');
  }

  const regNo = sanitizePlainText(String(record.regNo || '').trim(), { max: 50 });
  if (!regNo || !REG_NO_RE.test(regNo)) {
    errors.push('Society registration number must be 4–48 alphanumeric characters (letters, digits, /, -, ()).');
  }

  const societyName = sanitizePlainText(String(record.societyName || '').trim(), { max: 140 });
  if (!societyName || societyName.length < 5) {
    errors.push('Society name must be at least 5 characters.');
  }

  const recordType = String(record.recordType || '').trim();
  if (!VALID_RECORD_TYPES.has(recordType)) {
    errors.push('Record type must be registration, agm_minutes, audit_report, or member_notice.');
  }

  const title = sanitizePlainText(String(record.title || '').trim(), { max: 180 });
  if (!title || title.length < 8) {
    errors.push('Record title must be at least 8 characters.');
  }

  const jurisdiction = sanitizePlainText(String(record.jurisdiction || '').trim(), { max: 80 });
  if (!jurisdiction) {
    errors.push('Jurisdiction (state or central) is required.');
  }

  const district = sanitizePlainText(String(record.district || '').trim(), { max: 80 });
  const authorityLevel = String(record.authorityLevel || 'institutional').trim();
  const authorityId = String(record.authorityId || '').trim();
  const authCheck = validateAuthorityMapping(authorityLevel, authorityId, jurisdiction);
  errors.push(...authCheck.errors);

  const recordDate = String(record.recordDate || '').trim();
  if (!isValidIsoDate(recordDate)) {
    errors.push('Record date must be a valid YYYY-MM-DD date.');
  } else if (recordDate > asOfDate) {
    errors.push('Record date cannot be in the future.');
  }

  const summary = sanitizePlainText(String(record.summary || '').trim(), { max: 500 });
  if (!summary || summary.length < 12) {
    errors.push('Neutral summary must be at least 12 characters.');
  }

  const fingerprint = computeRecordFingerprint([regNo, recordType, jurisdiction, recordDate, title]);

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      id: record.id && typeof record.id === 'string' ? record.id : computeStableId('rec', [fingerprint]),
      regNo,
      societyName,
      recordType,
      title,
      jurisdiction,
      district: district || 'Not specified',
      authorityId,
      authorityLevel: VALID_AUTHORITY_LEVELS.has(authorityLevel) ? authorityLevel : 'institutional',
      sourceId: sanitizePlainText(String(record.sourceId || '').trim(), { max: 80 }),
      recordDate: isValidIsoDate(recordDate) ? recordDate : asOfDate,
      lastCheckedAt: isValidIsoDate(record.lastCheckedAt) ? record.lastCheckedAt : '',
      reviewIntervalDays: Number.isInteger(record.reviewIntervalDays) ? record.reviewIntervalDays : 90,
      summary,
      fingerprint,
    },
  };
}

/**
 * Validates Registrar complaint preparation intake (strictly minimized, masked folio only).
 */
export function validateComplaintPreparationIntake(input = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (hasForbiddenCooperativePII(input)) {
    errors.push('Complaint preparation fields must not contain Aadhaar, PAN, phone numbers, emails, IFSC, or full account numbers.');
  }

  const jurisdiction = sanitizePlainText(String(input.jurisdiction || 'Maharashtra').trim(), { max: 80 });
  if (!jurisdiction) errors.push('Jurisdiction is required.');

  const district = sanitizePlainText(String(input.district || '').trim(), { max: 80 });
  const societyRegNo = sanitizePlainText(String(input.societyRegNo || '').trim(), { max: 50 });
  if (societyRegNo && !REG_NO_RE.test(societyRegNo)) {
    errors.push('Society registration reference contains invalid characters or exceeds length.');
  }

  const maskedMemberFolio = sanitizePlainText(String(input.maskedMemberFolio || 'MEM-XXXX').trim(), { max: 32 });
  if (!maskedMemberFolio || /\d{7,}/.test(maskedMemberFolio)) {
    errors.push('Use a masked member/share folio (e.g., MEM-XXXX-042) with 6 or fewer consecutive digits.');
  }

  const complaintCategory = String(input.complaintCategory || 'records_inspection_denied').trim();
  if (!VALID_COMPLAINT_CATEGORIES.has(complaintCategory)) {
    errors.push('Complaint category is invalid.');
  }

  const targetAuthorityLevel = String(input.targetAuthorityLevel || 'district').trim();
  const authorityId = String(input.authorityId || '').trim();
  const authCheck = validateAuthorityMapping(targetAuthorityLevel, authorityId, jurisdiction);
  errors.push(...authCheck.errors);

  const currentStageId = String(input.currentStageId || 'stage_1_written_notice').trim();
  if (!VALID_STAGES.has(currentStageId)) {
    errors.push('Selected Registrar procedure stage is invalid.');
  }

  const writtenNoticeDate = String(input.writtenNoticeDate || '').trim();
  const incidentDate = String(input.incidentDate || asOfDate).trim();
  if (writtenNoticeDate && !isValidIsoDate(writtenNoticeDate)) {
    errors.push('Written notice date must be a real YYYY-MM-DD date.');
  } else if (writtenNoticeDate && writtenNoticeDate > asOfDate) {
    errors.push('Written notice date cannot be in the future.');
  }

  if (!isValidIsoDate(incidentDate)) {
    errors.push('Incident / latest refusal date must be a real YYYY-MM-DD date.');
  } else if (incidentDate > asOfDate) {
    errors.push('Incident date cannot be in the future.');
  }

  if (isValidIsoDate(writtenNoticeDate) && isValidIsoDate(incidentDate) && writtenNoticeDate > incidentDate) {
    errors.push('Written notice date cannot be later than the incident / follow-up date.');
  }

  const issueSummary = sanitizePlainText(String(input.issueSummary || '').trim(), { max: 600 });

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      jurisdiction,
      district: district || 'Not specified',
      societyRegNo: societyRegNo || 'REG-UNSPECIFIED',
      maskedMemberFolio,
      complaintCategory: VALID_COMPLAINT_CATEGORIES.has(complaintCategory) ? complaintCategory : 'records_inspection_denied',
      targetAuthorityLevel: VALID_AUTHORITY_LEVELS.has(targetAuthorityLevel) ? targetAuthorityLevel : 'district',
      authorityId,
      currentStageId: VALID_STAGES.has(currentStageId) ? currentStageId : 'stage_1_written_notice',
      writtenNoticeDate: isValidIsoDate(writtenNoticeDate) ? writtenNoticeDate : '',
      incidentDate: isValidIsoDate(incidentDate) ? incidentDate : asOfDate,
      issueSummary,
    },
  };
}

/**
 * Evaluates statutory complaint readiness & matches jurisdiction-specific Registrar guidance.
 */
export function evaluateComplaintPreparation(intakeInput = {}, sources = OFFICIAL_SOURCES, asOfDate = DEFAULT_REFERENCE_DATE) {
  const intakeCheck = validateComplaintPreparationIntake(intakeInput, asOfDate);
  const intake = intakeCheck.normalized;
  const category = COMPLAINT_CATEGORIES.find((c) => c.id === intake.complaintCategory) || COMPLAINT_CATEGORIES[0];
  const stage = REGISTRAR_PROCEDURE_STAGES.find((s) => s.id === intake.currentStageId) || REGISTRAR_PROCEDURE_STAGES[0];

  const daysSinceWrittenNotice = intake.writtenNoticeDate
    ? daysBetweenIsoDates(intake.writtenNoticeDate, asOfDate)
    : null;

  const recommendedNoticeDays = category.recommendedNoticeDays || 15;
  const noticeWindowMet =
    daysSinceWrittenNotice !== null && daysSinceWrittenNotice >= recommendedNoticeDays;

  const matchingSources = projectPublicSources(sources, asOfDate).filter((src) => {
    const jurisdictionMatch =
      src.jurisdiction === intake.jurisdiction || src.jurisdiction.startsWith('All India');
    const categoryMatch =
      !Array.isArray(src.applicableCategories) ||
      src.applicableCategories.includes(intake.complaintCategory);
    return jurisdictionMatch && categoryMatch && src.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED;
  });

  const matchingAuthorities = RESPONSIBLE_AUTHORITIES.filter(
    (auth) =>
      auth.jurisdiction === intake.jurisdiction ||
      auth.jurisdiction.startsWith('All India') ||
      auth.level === intake.targetAuthorityLevel
  );

  const readinessNotes = [];
  if (!intake.writtenNoticeDate) {
    readinessNotes.push(
      `Stage 1 check: Record the date of your written request/notice to the Managing Committee (typical statutory waiting window: ${recommendedNoticeDays} days).`
    );
  } else if (!noticeWindowMet) {
    readinessNotes.push(
      `${daysSinceWrittenNotice} days elapsed since written notice (${recommendedNoticeDays} days usually advised before Registrar escalation).`
    );
  } else {
    readinessNotes.push(
      `${daysSinceWrittenNotice} days elapsed since written notice (${recommendedNoticeDays}-day statutory waiting window satisfied for escalation readiness).`
    );
  }

  if (matchingSources.some((s) => s.freshness.requiresCaution)) {
    readinessNotes.push(
      'Caution: One or more matching jurisdiction sources are stale, conflicting, or awaiting verification. Verify current rule text at the official portal link.'
    );
  }

  return {
    valid: intakeCheck.ok,
    errors: intakeCheck.errors,
    intake,
    category,
    currentStage: stage,
    daysSinceWrittenNotice,
    recommendedNoticeDays,
    noticeWindowMet,
    matchingAuthorities,
    matchingSources,
    readinessNotes,
    officialHandoff: OFFICIAL_HANDOFF_NOTICE,
    disclaimer: NO_GUARANTEE_DISCLAIMER,
  };
}

/**
 * Projects official sources strictly for public display with computed freshness/trust flags.
 */
export function projectPublicSources(sources = OFFICIAL_SOURCES, asOfDate = DEFAULT_REFERENCE_DATE) {
  return (Array.isArray(sources) ? sources : []).map((src) => {
    const freshness = evaluateSourceFreshness(src, asOfDate);
    return {
      id: src.id,
      sourceName: sanitizePlainText(src.sourceName || ''),
      authorityId: src.authorityId || '',
      authority: sanitizePlainText(src.authority || ''),
      authorityLevel: src.authorityLevel || 'state',
      jurisdiction: sanitizePlainText(src.jurisdiction || ''),
      district: sanitizePlainText(src.district || ''),
      url: src.url || '',
      issueDate: src.issueDate || '',
      lastCheckedAt: src.lastCheckedAt || '',
      volatilityTier: src.volatilityTier || 'medium_volatility',
      reviewIntervalDays: freshness.reviewIntervalDays,
      bindingNature: src.bindingNature || BINDING_NATURE.EXPLANATORY_NOTE,
      reviewStatus: src.reviewStatus || SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
      summary: sanitizePlainText(src.summary || ''),
      applicableCategories: Array.isArray(src.applicableCategories) ? [...src.applicableCategories] : [],
      hasConflict: freshness.hasConflict,
      conflictNote: sanitizePlainText(src.conflictNote || ''),
      moderationReason: sanitizePlainText(src.moderationReason || ''),
      freshness,
    };
  });
}

/**
 * Projects public cooperative housing society records with strict PII & unverified-allegation scrubbing.
 */
export function projectPublicSocietyRecords(records = PUBLIC_SOCIETY_RECORDS, asOfDate = DEFAULT_REFERENCE_DATE) {
  return (Array.isArray(records) ? records : []).map((rec) => {
    const interval = Number(rec.reviewIntervalDays) || 90;
    const daysSinceChecked = isValidIsoDate(rec.lastCheckedAt)
      ? daysBetweenIsoDates(rec.lastCheckedAt, asOfDate)
      : null;
    const isStale = daysSinceChecked === null || daysSinceChecked > interval;
    const missingFields = Array.isArray(rec.missingFields) ? [...rec.missingFields] : [];
    if (!isValidIsoDate(rec.lastCheckedAt) && !missingFields.includes('lastCheckedAt')) {
      missingFields.push('lastCheckedAt');
    }
    if (!rec.sourceId && !missingFields.includes('sourceId')) {
      missingFields.push('sourceId');
    }
    const isUnverified =
      rec.bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION ||
      rec.reviewStatus === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION ||
      rec.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION;

    // Never leak private actor fields, drafts, or raw attachments into public views.
    return {
      id: rec.id,
      regNo: minimizeForExternal(sanitizePlainText(rec.regNo || '')),
      societyName: minimizeForExternal(sanitizePlainText(rec.societyName || '')),
      recordType: rec.recordType || 'registration',
      title: minimizeForExternal(sanitizePlainText(rec.title || '')),
      jurisdiction: sanitizePlainText(rec.jurisdiction || ''),
      district: sanitizePlainText(rec.district || ''),
      authorityId: rec.authorityId || '',
      authorityLevel: rec.authorityLevel || 'institutional',
      sourceId: rec.sourceId || '',
      recordDate: rec.recordDate || '',
      lastCheckedAt: rec.lastCheckedAt || '',
      reviewIntervalDays: interval,
      bindingNature: rec.bindingNature || BINDING_NATURE.EXPLANATORY_NOTE,
      reviewStatus: rec.reviewStatus || SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
      summary: isUnverified
        ? `Unverified / awaiting verification: ${minimizeForExternal(sanitizePlainText(rec.summary || ''))}`
        : minimizeForExternal(sanitizePlainText(rec.summary || '')),
      keyMetrics: rec.keyMetrics && typeof rec.keyMetrics === 'object' ? { ...rec.keyMetrics } : {},
      hasConflict: Boolean(rec.hasConflict),
      conflictNote: sanitizePlainText(rec.conflictNote || ''),
      freshness: {
        daysSinceChecked,
        reviewIntervalDays: interval,
        isStale,
        hasConflict: Boolean(rec.hasConflict),
        missingFields,
        isAwaitingVerification: isUnverified,
        requiresCaution: isStale || Boolean(rec.hasConflict) || missingFields.length > 0 || isUnverified,
      },
    };
  });
}

export function createDefaultFilters() {
  return {
    query: '',
    jurisdiction: 'all',
    district: '',
    authorityLevel: 'all',
    recordType: 'all',
    reviewStatus: 'all',
    dateFrom: '',
    dateTo: '',
    onlyVerified: false,
    sortBy: 'relevance',
  };
}

/**
 * Accessible multi-filter search and transparent sorting across public records & official sources.
 */
export function searchAndFilterCooperativeWorkspace(
  rawFilters = {},
  {
    records = PUBLIC_SOCIETY_RECORDS,
    sources = OFFICIAL_SOURCES,
    asOfDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const filters = { ...createDefaultFilters(), ...rawFilters };
  const query = sanitizePlainText(String(filters.query || '').trim().toLowerCase(), { max: 120 });
  const districtFilter = sanitizePlainText(String(filters.district || '').trim().toLowerCase(), { max: 80 });
  const dateFrom = isValidIsoDate(filters.dateFrom) ? filters.dateFrom : '';
  const dateTo = isValidIsoDate(filters.dateTo) ? filters.dateTo : '';

  const projectedRecords = projectPublicSocietyRecords(records, asOfDate);
  const projectedSources = projectPublicSources(sources, asOfDate);

  const authorityOrderMap = new Map(AUTHORITY_LEVELS.map((a) => [a.id, a.order]));

  const filteredRecords = [];
  for (const item of projectedRecords) {
    if (filters.jurisdiction !== 'all' && item.jurisdiction.toLowerCase() !== filters.jurisdiction.toLowerCase()) {
      continue;
    }
    if (districtFilter && !item.district.toLowerCase().includes(districtFilter)) {
      continue;
    }
    if (filters.authorityLevel !== 'all' && item.authorityLevel !== filters.authorityLevel) {
      continue;
    }
    if (filters.recordType !== 'all' && item.recordType !== filters.recordType) {
      continue;
    }
    if (filters.reviewStatus !== 'all' && item.reviewStatus !== filters.reviewStatus) {
      continue;
    }
    if (filters.onlyVerified && item.reviewStatus !== SOURCE_REVIEW_STATES.APPROVED) {
      continue;
    }
    if (dateFrom && item.recordDate && item.recordDate < dateFrom) {
      continue;
    }
    if (dateTo && item.recordDate && item.recordDate > dateTo) {
      continue;
    }

    const matchReasons = [];
    let score = 0;
    if (query) {
      const hayTitle = item.title.toLowerCase();
      const hayReg = item.regNo.toLowerCase();
      const haySummary = item.summary.toLowerCase();
      const haySociety = item.societyName.toLowerCase();
      const hayPlace = `${item.jurisdiction} ${item.district}`.toLowerCase();
      const matched =
        hayTitle.includes(query) ||
        hayReg.includes(query) ||
        haySummary.includes(query) ||
        haySociety.includes(query) ||
        hayPlace.includes(query);
      if (!matched) continue;
      if (hayReg.includes(query)) {
        score += 40;
        matchReasons.push(`Matched registration ref "${query}"`);
      }
      if (hayTitle.includes(query)) {
        score += 30;
        matchReasons.push(`Matched term "${query}" in title`);
      }
      if (haySummary.includes(query) || haySociety.includes(query) || hayPlace.includes(query)) {
        score += 15;
        matchReasons.push(`Matched term "${query}" in record details`);
      }
    } else {
      matchReasons.push('Included by active filters');
    }

    if (item.reviewStatus === SOURCE_REVIEW_STATES.APPROVED) {
      score += 20;
      matchReasons.push('Verification status: approved');
    } else {
      matchReasons.push(`Verification status: ${item.reviewStatus}`);
    }
    if (filters.jurisdiction !== 'all') matchReasons.push(`Jurisdiction: ${item.jurisdiction}`);
    if (filters.authorityLevel !== 'all') matchReasons.push(`Authority level: ${item.authorityLevel}`);
    if (item.freshness.isStale) matchReasons.push('Caution: verification overdue');
    if (item.hasConflict) matchReasons.push('Caution: conflict flagged');

    filteredRecords.push({
      ...item,
      relevanceScore: score,
      matchReasons,
    });
  }

  const sortBy = ['relevance', 'newest', 'staleness', 'authority_tier'].includes(filters.sortBy)
    ? filters.sortBy
    : 'relevance';

  filteredRecords.sort((a, b) => {
    if (sortBy === 'newest') {
      return (b.recordDate || '').localeCompare(a.recordDate || '') || a.id.localeCompare(b.id);
    }
    if (sortBy === 'staleness') {
      const aDays = a.freshness.daysSinceChecked ?? 99999;
      const bDays = b.freshness.daysSinceChecked ?? 99999;
      return bDays - aDays || a.id.localeCompare(b.id);
    }
    if (sortBy === 'authority_tier') {
      return (
        (authorityOrderMap.get(a.authorityLevel) || 99) -
        (authorityOrderMap.get(b.authorityLevel) || 99) ||
        a.id.localeCompare(b.id)
      );
    }
    return b.relevanceScore - a.relevanceScore || (b.recordDate || '').localeCompare(a.recordDate || '') || a.id.localeCompare(b.id);
  });

  const filteredSources = projectedSources.filter((src) => {
    if (
      filters.jurisdiction !== 'all' &&
      src.jurisdiction.toLowerCase() !== filters.jurisdiction.toLowerCase() &&
      !src.jurisdiction.startsWith('All India')
    ) {
      return false;
    }
    if (filters.authorityLevel !== 'all' && src.authorityLevel !== filters.authorityLevel) {
      return false;
    }
    if (filters.reviewStatus !== 'all' && src.reviewStatus !== filters.reviewStatus) {
      return false;
    }
    if (filters.onlyVerified && src.reviewStatus !== SOURCE_REVIEW_STATES.APPROVED) {
      return false;
    }
    if (query) {
      const hay = `${src.sourceName} ${src.authority} ${src.jurisdiction} ${src.summary}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const orderingLabels = {
    relevance: 'Weighted match score (registration ref +40, title +30, text +15, approved status +20), then newest date.',
    newest: 'Newest record date first (descending ISO date).',
    staleness: 'Oldest/missing verification timestamps first so overdue records are easy to spot.',
    authority_tier: 'Statutory hierarchy order: Central -> State -> District -> Municipal -> Institutional.',
  };

  return {
    filters,
    sortBy,
    orderingExplanation: `${orderingLabels[sortBy]} Ordering reflects search/verification metadata only and never ranks legal merits or complaint validity.`,
    records: filteredRecords,
    sources: filteredSources,
    staleCount: filteredRecords.filter((r) => r.freshness.isStale).length + filteredSources.filter((s) => s.freshness.isStale).length,
    conflictCount: filteredRecords.filter((r) => r.hasConflict).length + filteredSources.filter((s) => s.hasConflict).length,
    unverifiedCount: filteredRecords.filter((r) => r.freshness.isAwaitingVerification).length + filteredSources.filter((s) => s.freshness.isAwaitingVerification).length,
  };
}

/**
 * Validates, strips metadata, deduplicates, and summarizes private evidence files via attachmentSafeUploadService.
 */
export async function validateAndPrepareEvidenceFile({
  file,
  existingAttachments = [],
  consentConfirmed = false,
  policy = DEFAULT_POLICY,
  encoder,
  now = () => new Date(),
} = {}) {
  if (!consentConfirmed) {
    return {
      ok: false,
      error: {
        code: 'CONSENT_REQUIRED',
        message: 'Confirm the storage, privacy, and residual-risk disclosure before selecting a file.',
        fix: 'Read the privacy notice and check the pre-upload confirmation box.',
      },
    };
  }
  if (!file || !file.bytes) {
    return {
      ok: false,
      error: {
        code: 'INVALID_FILE',
        message: 'Select a valid file (JPEG, PNG, WebP, or PDF).',
        fix: 'Choose an image or PDF document from your device.',
      },
    };
  }

  const batch = createAttachmentBatch({ policy, encoder, now });
  for (const prev of existingAttachments) {
    if (prev && prev.sha256 && prev.bytes) {
      await batch.add({
        name: prev.displayName,
        type: prev.mime,
        bytes: prev.bytes,
      });
    }
  }

  const result = await batch.add(file);
  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
    };
  }

  const att = result.attachment;
  if (existingAttachments.some((item) => item.sha256 === att.sha256)) {
    return {
      ok: false,
      error: {
        code: 'duplicate',
        message: 'An identical file (matching SHA-256 digest) is already attached.',
        fix: 'Attach a distinct document or remove the existing copy first.',
      },
    };
  }

  return {
    ok: true,
    attachment: {
      id: att.id,
      displayName: att.displayName,
      mime: att.mime,
      originalBytes: att.originalBytes,
      finalBytes: att.finalBytes,
      sha256: att.sha256,
      metadataRemoved: att.metadata?.removed || [],
      gpsFound: Boolean(att.metadata?.gpsFound),
      warnings: att.warnings || [],
      reviewRequired: Boolean(att.reviewRequired),
      preparedAt: att.preparedAt,
      residualRiskNotice:
        att.mime === 'application/pdf'
          ? 'PDF /Info fields cleared and active scripts checked; unparsed XMP packets or personal text inside page visuals are not auto-redacted.'
          : 'EXIF, GPS, XMP, IPTC, and comments stripped; personal text visibly captured inside pixels is not auto-redacted.',
      bytes: att.bytes,
    },
  };
}

/**
 * Source-review queue & hash-chained moderation audit log engine.
 */
export function createSourceGovernanceEngine({
  initialSources = OFFICIAL_SOURCES,
  initialRecords = PUBLIC_SOCIETY_RECORDS,
  initialSubmissions = [],
  initialAuditLog = [],
  enforceClientPermission = false,
  now = () => new Date().toISOString(),
} = {}) {
  const sources = new Map((initialSources || []).map((s) => [s.id, structuredClone(s)]));
  const records = new Map((initialRecords || []).map((r) => [r.id, structuredClone(r)]));
  const submissions = new Map((initialSubmissions || []).map((s) => [s.id, structuredClone(s)]));
  const submissionFingerprints = new Set(
    Array.from(submissions.values()).map((s) => s.fingerprint).filter(Boolean)
  );
  const recordFingerprints = new Set(
    Array.from(records.values())
      .map((r) => r.fingerprint || computeRecordFingerprint([r.regNo, r.recordType, r.jurisdiction, r.recordDate, r.title]))
      .filter(Boolean)
  );
  const auditLog = Array.isArray(initialAuditLog) ? initialAuditLog.map((e) => structuredClone(e)) : [];

  function appendAudit(actor, action, targetKind, targetId, fromStatus, toStatus, reason) {
    const timestamp = now();
    const prevHash = auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const cleanReason = minimizeForExternal(String(reason || ''));
    const entryHash = computeRecordFingerprint([
      prevHash,
      timestamp,
      actor?.id || 'anon',
      action,
      targetKind,
      targetId,
      fromStatus || '',
      toStatus || '',
      cleanReason,
    ]);
    const entry = {
      id: computeStableId('aud', [timestamp, targetId, action, entryHash]),
      timestamp,
      actorId: actor?.id || 'anonymous',
      actorRole: actor?.role || 'citizen',
      action,
      targetKind,
      targetId,
      fromStatus,
      toStatus,
      reason: cleanReason,
      prevHash,
      entryHash,
    };
    auditLog.push(entry);
    return entry;
  }

  function assertReviewer(actor) {
    if (enforceClientPermission) {
      requirePermission('cooperativeHousing.review', actor);
    } else if (!actor || !ALLOWED_MODERATION_ROLES.has(String(actor.role || '').toLowerCase())) {
      const err = new Error('Reviewer or admin authorization is required.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  function assertAuditReader(actor) {
    if (enforceClientPermission) {
      requirePermission('cooperativeHousing.audit', actor);
    } else if (!actor || !ALLOWED_MODERATION_ROLES.has(String(actor.role || '').toLowerCase())) {
      const err = new Error('Audit access requires reviewer or admin role.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  return {
    listSources() {
      return Array.from(sources.values()).map((s) => structuredClone(s));
    },

    listRecords() {
      return Array.from(records.values()).map((r) => structuredClone(r));
    },

    listSubmissions() {
      return Array.from(submissions.values()).map((s) => structuredClone(s));
    },

    submitPublicSocietyRecord(payload = {}, actor = { id: 'public_visitor', role: 'citizen' }, asOfDate = DEFAULT_REFERENCE_DATE) {
      const check = validateSocietyRecord(payload, asOfDate);
      if (!check.ok) {
        const err = new Error(check.errors[0]);
        err.code = check.errors[0].includes('personal') ? 'PII_REJECTED' : 'VALIDATION_ERROR';
        err.details = check.errors;
        throw err;
      }
      if (recordFingerprints.has(check.normalized.fingerprint)) {
        const err = new Error('An identical society record entry already exists.');
        err.code = 'DUPLICATE_SUBMISSION';
        throw err;
      }
      recordFingerprints.add(check.normalized.fingerprint);
      const item = {
        ...check.normalized,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        submittedByRef: actor?.id || 'public_visitor',
        keyMetrics: {},
        missingFields: ['lastCheckedAt'],
        hasConflict: false,
        conflictNote: '',
        createdAt: now(),
      };
      records.set(item.id, item);
      const auditEntry = appendAudit(
        actor,
        'record_submitted',
        'record',
        item.id,
        null,
        SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        `Public record contribution queued for verification (${item.regNo})`
      );
      return { record: structuredClone(item), auditEntry };
    },

    submitFlagOrCorrection(payload = {}, actor = { id: 'public_visitor', role: 'citizen' }) {
      if (hasForbiddenCooperativePII(payload)) {
        const err = new Error('Submissions must not contain personal data, Aadhaar, PAN, phone numbers, or emails.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const sourceId = sanitizePlainText(String(payload.sourceId || '').trim(), { max: 80 });
      const submissionType = sanitizePlainText(String(payload.submissionType || 'stale_or_conflict').trim(), { max: 40 });
      const jurisdiction = sanitizePlainText(String(payload.jurisdiction || 'Maharashtra').trim(), { max: 80 });
      const reportedIssue = sanitizePlainText(String(payload.reportedIssue || '').trim(), { max: 500 });

      if (!reportedIssue || reportedIssue.length < 10) {
        const err = new Error('Describe the stale rule, conflict, missing field, or broken link in at least 10 neutral characters.');
        err.code = 'VALIDATION_ERROR';
        throw err;
      }

      let normalizedUrl = '';
      if (payload.proposedUrl) {
        const urlCheck = validateOfficialUrl(payload.proposedUrl);
        if (!urlCheck.ok) {
          const err = new Error(urlCheck.reason);
          err.code = 'INVALID_URL';
          throw err;
        }
        normalizedUrl = urlCheck.normalizedUrl;
      }

      const fingerprint = computeRecordFingerprint([
        sourceId,
        submissionType,
        jurisdiction,
        reportedIssue.toLowerCase(),
        normalizedUrl,
      ]);
      if (submissionFingerprints.has(fingerprint)) {
        const err = new Error('An identical source correction or staleness flag has already been logged.');
        err.code = 'DUPLICATE_SUBMISSION';
        throw err;
      }
      submissionFingerprints.add(fingerprint);

      const submission = {
        id: computeStableId('sub', [fingerprint]),
        sourceId: sourceId || 'general-coop-source',
        submissionType,
        jurisdiction,
        reportedIssue,
        proposedUrl: normalizedUrl,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        submittedByRef: actor?.id || 'public_visitor',
        fingerprint,
        createdAt: now(),
        moderationReason: '',
      };

      submissions.set(submission.id, submission);
      const auditEntry = appendAudit(
        actor,
        'submission_created',
        'submission',
        submission.id,
        null,
        SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        `Public source flag logged for ${submission.sourceId}`
      );
      return { submission: structuredClone(submission), auditEntry };
    },

    moderateItem(actor, { targetKind = 'source', targetId, decision, reason = '', correctedFields = {} } = {}) {
      assertReviewer(actor);
      if (!VALID_REVIEW_STATES.has(decision) || decision === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION) {
        const err = new Error('Moderation decision must be approved, needs_correction, rejected, or retired.');
        err.code = 'INVALID_DECISION';
        throw err;
      }
      const cleanReason = sanitizePlainText(String(reason || '').trim(), { max: 300 });
      if (cleanReason.length < 5) {
        const err = new Error('Provide a neutral moderation reason (at least 5 characters).');
        err.code = 'REASON_REQUIRED';
        throw err;
      }
      if (hasForbiddenCooperativePII(correctedFields) || hasForbiddenCooperativePII(cleanReason)) {
        const err = new Error('Moderation fields must not contain personal data.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const map =
        targetKind === 'submission' ? submissions : targetKind === 'record' ? records : sources;
      const item = map.get(targetId);
      if (!item) {
        const err = new Error(`Target ${targetKind} (${targetId}) not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }

      const fromStatus = item.reviewStatus;
      if (correctedFields.url) {
        const urlCheck = validateOfficialUrl(correctedFields.url);
        if (!urlCheck.ok) {
          const err = new Error(urlCheck.reason);
          err.code = 'INVALID_URL';
          throw err;
        }
        item.url = urlCheck.normalizedUrl;
      }
      if (correctedFields.authority) {
        item.authority = sanitizePlainText(correctedFields.authority, { max: 180 });
      }
      if (correctedFields.issueDate && isValidIsoDate(correctedFields.issueDate)) {
        item.issueDate = correctedFields.issueDate;
      }
      if (correctedFields.lastCheckedAt && isValidIsoDate(correctedFields.lastCheckedAt)) {
        item.lastCheckedAt = correctedFields.lastCheckedAt;
      }
      if (typeof correctedFields.hasConflict === 'boolean') {
        item.hasConflict = correctedFields.hasConflict;
      }
      if (typeof correctedFields.conflictNote === 'string') {
        item.conflictNote = sanitizePlainText(correctedFields.conflictNote, { max: 300 });
      }

      if (decision === SOURCE_REVIEW_STATES.APPROVED) {
        if (item.hasConflict && correctedFields.hasConflict !== false) {
          const err = new Error('Resolve active conflict (set hasConflict: false) before approving.');
          err.code = 'CONFLICT_UNRESOLVED';
          throw err;
        }
        if (targetKind === 'source') {
          item.lastCheckedAt = item.lastCheckedAt || now().slice(0, 10);
          const check = validateSourceRecord(item, now().slice(0, 10));
          if (!check.ok) {
            const err = new Error(`Cannot approve incomplete source: ${check.missingFields.concat(check.errors).join('; ')}`);
            err.code = 'INCOMPLETE_SOURCE';
            throw err;
          }
          if (item.bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION) {
            item.bindingNature = BINDING_NATURE.EXPLANATORY_NOTE;
          }
        } else if (targetKind === 'record') {
          item.lastCheckedAt = item.lastCheckedAt || now().slice(0, 10);
          item.missingFields = [];
          if (item.bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION) {
            item.bindingNature = BINDING_NATURE.EXPLANATORY_NOTE;
          }
        }
      }

      item.reviewStatus = decision;
      item.moderationReason = cleanReason;
      if (decision === SOURCE_REVIEW_STATES.RETIRED && correctedFields.supersededBy) {
        item.supersededBy = sanitizePlainText(String(correctedFields.supersededBy), { max: 80 });
      }
      item.updatedAt = now();
      map.set(item.id, item);

      const auditEntry = appendAudit(
        actor,
        `moderate_${decision}`,
        targetKind,
        item.id,
        fromStatus,
        decision,
        cleanReason
      );
      return { item: structuredClone(item), auditEntry };
    },

    appealModeration(actor, { targetKind = 'submission', targetId, reason = '' } = {}) {
      const cleanReason = sanitizePlainText(String(reason || '').trim(), { max: 300 });
      if (cleanReason.length < 8) {
        const err = new Error('Appeal reason must be at least 8 characters.');
        err.code = 'REASON_REQUIRED';
        throw err;
      }
      if (hasForbiddenCooperativePII(cleanReason)) {
        const err = new Error('Appeal reason must not contain personal data.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const map =
        targetKind === 'submission' ? submissions : targetKind === 'record' ? records : sources;
      const item = map.get(targetId);
      if (!item) {
        const err = new Error(`Target ${targetKind} (${targetId}) not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }
      if (
        item.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED &&
        item.reviewStatus !== SOURCE_REVIEW_STATES.NEEDS_CORRECTION
      ) {
        const err = new Error('Only rejected or needs_correction items can be appealed.');
        err.code = 'INVALID_STATE_TRANSITION';
        throw err;
      }

      const fromStatus = item.reviewStatus;
      item.reviewStatus = SOURCE_REVIEW_STATES.AWAITING_VERIFICATION;
      item.appealNote = cleanReason;
      item.updatedAt = now();
      map.set(item.id, item);

      const auditEntry = appendAudit(
        actor,
        'appeal_submitted',
        targetKind,
        item.id,
        fromStatus,
        item.reviewStatus,
        cleanReason
      );
      return { item: structuredClone(item), auditEntry };
    },

    listQueue(actor) {
      assertReviewer(actor);
      return {
        sources: Array.from(sources.values()).map((s) => structuredClone(s)),
        records: Array.from(records.values()).map((r) => structuredClone(r)),
        submissions: Array.from(submissions.values()).map((s) => structuredClone(s)),
      };
    },

    getAuditLog(actor) {
      assertAuditReader(actor);
      return auditLog.map((e) => structuredClone(e));
    },
  };
}

/**
 * Builds an editable, neutral structured Registrar complaint summary with dates, evidence references, and citations.
 */
export function buildStructuredComplaintSummary({
  intake = {},
  evaluation = null,
  checkedItemIds = [],
  attachments = [],
  citedSources = [],
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const evalResult = evaluation || evaluateComplaintPreparation(intake, citedSources, asOfDate);
  const norm = evalResult.intake;
  const cat = evalResult.category;
  const stage = evalResult.currentStage;
  const auth = RESPONSIBLE_AUTHORITIES.find((a) => a.id === norm.authorityId) || evalResult.matchingAuthorities[0];

  const lines = [
    'COOPERATIVE HOUSING SOCIETY RECORD & REGISTRAR COMPLAINT PREPARATION SUMMARY',
    `Prepared Date: ${asOfDate} | Jurisdiction: ${norm.jurisdiction} (${norm.district})`,
    `Society Registration Ref: ${norm.societyRegNo} | Masked Member Folio: ${norm.maskedMemberFolio}`,
    `Complaint Category: ${cat.label}`,
    `Target Authority (${norm.targetAuthorityLevel}): ${auth ? auth.name : 'Jurisdictional Registrar of Cooperative Societies'}`,
    `Current Preparation Stage: ${stage.label}`,
    '',
    '1. KEY DATES & STATUTORY PRE-REQUISITES',
    `- Written Request / Notice Date to Managing Committee: ${norm.writtenNoticeDate || 'Not yet recorded'}`,
    `- Incident / Refusal / Follow-up Date: ${norm.incidentDate}`,
    `- Statutory Notice Waiting Window: ${evalResult.recommendedNoticeDays} days (${evalResult.daysSinceWrittenNotice !== null ? `${evalResult.daysSinceWrittenNotice} days elapsed` : 'Pending dated request'})`,
    `- Applicable Legal Basis: ${cat.statutoryBasis}`,
    '',
    '2. NEUTRAL ISSUE SUMMARY (USER-SUPPLIED)',
    norm.issueSummary || 'Describe factual events, dated notices, and specific record/audit requests without unverified accusations or personal IDs.',
    '',
    '3. EVIDENCE CHECKLIST & LOCAL ATTACHMENT REFERENCES',
    ...EVIDENCE_CHECKLIST_ITEMS.map((item) => {
      const done = checkedItemIds.includes(item.id) ? '[READY]' : '[PENDING]';
      return `- ${done} ${item.label} (${item.stage})`;
    }),
  ];

  if (attachments.length > 0) {
    lines.push('Sanitized Local Attachments (SHA-256 metadata only):');
    for (const att of attachments) {
      lines.push(`- ${att.displayName} (${att.mime}, sha256:${String(att.sha256 || '').slice(0, 12)})`);
    }
  }

  lines.push('', '4. CITED OFFICIAL SOURCES & VERIFICATION TIMESTAMPS');
  const citations = (citedSources.length ? citedSources : evalResult.matchingSources).slice(0, 8);
  if (citations.length === 0) {
    lines.push('- No matched verified source in current filter; consult State Registrar portal.');
  } else {
    for (const src of citations) {
      lines.push(
        `- ${src.sourceName} | Authority: ${src.authority} | URL: ${src.url || 'N/A'} | Issued: ${src.issueDate || 'N/A'} | Last Checked: ${src.lastCheckedAt || 'N/A'} | Status: ${src.reviewStatus} (${src.bindingNature})`
      );
    }
  }

  lines.push(
    '',
    '5. HAND-OFF & NON-SUBMISSION NOTICE',
    OFFICIAL_HANDOFF_NOTICE.body,
    NO_GUARANTEE_DISCLAIMER
  );

  return lines.join('\n');
}

/**
 * Enforces mandatory user review confirmation before copying, printing, or sharing generated complaint text.
 */
export function prepareSummarySharePayload({
  summaryText = '',
  reviewedByUser = false,
  citedSources = [],
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  if (!reviewedByUser) {
    return {
      ok: false,
      error: 'Review and confirm the generated complaint summary before copying, printing, or sharing.',
    };
  }
  const cleanText = minimizeForExternal(sanitizePlainText(String(summaryText || ''), { max: 12000 }));
  if (!cleanText || cleanText.length < 30) {
    return {
      ok: false,
      error: 'Summary text is too short to copy or print.',
    };
  }
  return {
    ok: true,
    payload: {
      reviewedByUser: true,
      preparedAt: asOfDate,
      text: cleanText,
      citations: projectPublicSources(citedSources, asOfDate).map((s) => ({
        id: s.id,
        sourceName: s.sourceName,
        authority: s.authority,
        url: s.url,
        issueDate: s.issueDate,
        lastCheckedAt: s.lastCheckedAt,
        bindingNature: s.bindingNature,
        reviewStatus: s.reviewStatus,
      })),
      disclaimer: OFFICIAL_HANDOFF_NOTICE.body,
    },
  };
}

/**
 * Exports a registration-free Markdown checklist or JSON evidence index with source citations & verification dates.
 */
export function exportComplaintChecklistBundle({
  format = 'markdown',
  intake = {},
  evaluation = null,
  checkedItemIds = [],
  attachments = [],
  records = [],
  citedSources = [],
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const evalResult = evaluation || evaluateComplaintPreparation(intake, citedSources, asOfDate);
  const sources = projectPublicSources(citedSources.length ? citedSources : evalResult.matchingSources, asOfDate);
  const projectedRecs = projectPublicSocietyRecords(records, asOfDate);

  if (format === 'json') {
    const manifest = {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: asOfDate,
      registrationRequired: false,
      officialSubmissionOccurred: false,
      nonSubmissionNotice: OFFICIAL_HANDOFF_NOTICE.body,
      disclaimer: NO_GUARANTEE_DISCLAIMER,
      intake: evalResult.intake,
      complaintCategory: evalResult.category,
      currentStage: evalResult.currentStage,
      checklist: EVIDENCE_CHECKLIST_ITEMS.map((item) => ({
        id: item.id,
        label: item.label,
        stage: item.stage,
        completed: checkedItemIds.includes(item.id),
      })),
      sanitizedAttachments: attachments.map((att) => ({
        id: att.id,
        displayName: att.displayName,
        mime: att.mime,
        finalBytes: att.finalBytes,
        sha256: att.sha256,
        metadataRemoved: att.metadataRemoved || [],
        residualRiskNotice: att.residualRiskNotice || '',
      })),
      publicSocietyRecords: projectedRecs,
      citations: sources.map((s) => ({
        id: s.id,
        sourceName: s.sourceName,
        authority: s.authority,
        authorityLevel: s.authorityLevel,
        jurisdiction: s.jurisdiction,
        url: s.url,
        issueDate: s.issueDate,
        lastCheckedAt: s.lastCheckedAt,
        bindingNature: s.bindingNature,
        reviewStatus: s.reviewStatus,
        isStale: s.freshness.isStale,
        hasConflict: s.hasConflict,
      })),
    };
    return {
      filename: `coop-housing-evidence-index-${asOfDate}.json`,
      mimeType: 'application/json',
      content: JSON.stringify(manifest, null, 2),
    };
  }

  const mdLines = [
    '# Cooperative Housing Society & Registrar Complaint Preparation Checklist',
    '',
    `- **Exported Date:** ${asOfDate}`,
    `- **Jurisdiction:** ${evalResult.intake.jurisdiction} (${evalResult.intake.district})`,
    `- **Society Registration Ref:** ${evalResult.intake.societyRegNo}`,
    `- **Complaint Category:** ${evalResult.category.label}`,
    `- **Official Submission Status:** NOT SUBMITTED (Preparation Checklist Only)`,
    '',
    '## Statutory & Evidence Checklist',
    ...EVIDENCE_CHECKLIST_ITEMS.map(
      (item) => `- [${checkedItemIds.includes(item.id) ? 'x' : ' '}] **${item.label}** _(${item.stage})_`
    ),
    '',
    '## Sanitized Evidence Index (No Raw Files or PII)',
    ...(attachments.length > 0
      ? attachments.map(
          (a) =>
            `- \`${a.displayName}\` (${a.mime}, ${a.finalBytes} bytes, SHA-256: \`${a.sha256}\`, stripped: ${(a.metadataRemoved || []).join(', ') || 'none'})`
        )
      : ['- No local evidence files attached yet.']),
    '',
    '## Cited Official Sources & Verification Dates',
    ...(sources.length > 0
      ? sources.map(
          (s) =>
            `- **${s.sourceName}** (${s.authority}, ${s.jurisdiction}) — [Official URL](${s.url || 'https://crcs.gov.in/'}) | Issued: ${s.issueDate || 'Missing'} | Last Checked: ${s.lastCheckedAt || 'Missing'} | Type: ${s.bindingNature} | Status: ${s.reviewStatus}${s.freshness.isStale ? ' [STALE]' : ''}${s.hasConflict ? ' [CONFLICT]' : ''}`
        )
      : ['- No matched citations in current view.']),
    '',
    '## Official Next-Step Portals',
    ...OFFICIAL_HANDOFF_NOTICE.officialPortals.map((p) => `- ${p.label}: ${p.url}`),
    '',
    `> **Notice:** ${OFFICIAL_HANDOFF_NOTICE.body}`,
  ];

  return {
    filename: `coop-housing-checklist-${asOfDate}.md`,
    mimeType: 'text/markdown',
    content: mdLines.join('\n'),
  };
}

/**
 * Safely migrates legacy v0 workspace snapshots to v1 non-destructively.
 */
export function migrateCooperativeHousingState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return {
      schemaVersion: SCHEMA_VERSION,
      actorId: null,
      consentGranted: false,
      intake: validateComplaintPreparationIntake({}).normalized,
      checkedItemIds: [],
      attachments: [],
      summaryDraft: '',
      reviewedByUser: false,
      updatedAt: null,
    };
  }

  const intakeCheck = validateComplaintPreparationIntake(rawState.intake || {});
  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: rawState.actorId || null,
    consentGranted: Boolean(rawState.consentGranted),
    intake: intakeCheck.normalized,
    checkedItemIds: Array.isArray(rawState.checkedItemIds) ? [...rawState.checkedItemIds] : [],
    attachments: Array.isArray(rawState.attachments)
      ? rawState.attachments.map((a) => ({
          id: a.id,
          displayName: a.displayName,
          mime: a.mime,
          finalBytes: a.finalBytes,
          sha256: a.sha256,
          metadataRemoved: Array.isArray(a.metadataRemoved) ? [...a.metadataRemoved] : [],
          residualRiskNotice: a.residualRiskNotice || '',
          preparedAt: a.preparedAt || '',
        }))
      : [],
    summaryDraft: sanitizePlainText(String(rawState.summaryDraft || ''), { max: 12000 }),
    reviewedByUser: Boolean(rawState.reviewedByUser),
    auditGuide: rawState.auditGuide && typeof rawState.auditGuide === 'object'
      ? {
          stateKey: sanitizePlainText(String(rawState.auditGuide.stateKey || 'maharashtra'), { max: 40 }),
          tierFilter: sanitizePlainText(String(rawState.auditGuide.tierFilter || 'all'), { max: 24 }),
          completedStepIds: Array.isArray(rawState.auditGuide.completedStepIds)
            ? rawState.auditGuide.completedStepIds.filter((id) => typeof id === 'string')
            : [],
          checkedEvidence: Array.isArray(rawState.auditGuide.checkedEvidence)
            ? rawState.auditGuide.checkedEvidence.filter((id) => typeof id === 'string')
            : [],
          userEntries: Array.isArray(rawState.auditGuide.userEntries)
            ? rawState.auditGuide.userEntries
                .filter((e) => e && typeof e === 'object')
                .slice(0, 50)
                .map((e) => ({
                  id: sanitizePlainText(String(e.id || ''), { max: 60 }),
                  date: isValidIsoDate(e.date) ? e.date : '',
                  note: redactSensitiveAuditText(sanitizePlainText(String(e.note || ''), { max: 400 })),
                  sourceKind: 'user_entered',
                  officialConfirmed: false,
                }))
            : [],
        }
      : {
          stateKey: 'maharashtra',
          tierFilter: 'all',
          completedStepIds: [],
          checkedEvidence: [],
          userEntries: [],
        },
    updatedAt: rawState.updatedAt || null,
    migratedFrom:
      rawState.schemaVersion && rawState.schemaVersion !== SCHEMA_VERSION
        ? rawState.schemaVersion
        : undefined,
  };
}

/**
 * Safely rolls back v1 workspace state to v0 without losing core user checklist or draft text.
 */
export function rollbackCooperativeHousingState(v1State) {
  if (!v1State || typeof v1State !== 'object') return null;
  return {
    schemaVersion: 'chs-coop-housing/v0',
    actorId: v1State.actorId || null,
    consentGranted: Boolean(v1State.consentGranted),
    intake: {
      jurisdiction: v1State.intake?.jurisdiction || 'Maharashtra',
      societyRegNo: v1State.intake?.societyRegNo || 'REG-UNSPECIFIED',
      complaintCategory: v1State.intake?.complaintCategory || 'records_inspection_denied',
    },
    checkedItemIds: Array.isArray(v1State.checkedItemIds) ? [...v1State.checkedItemIds] : [],
    attachments: Array.isArray(v1State.attachments) ? [...v1State.attachments] : [],
    summaryDraft: v1State.summaryDraft || '',
    reviewedByUser: Boolean(v1State.reviewedByUser),
  };
}

/* -------------------------------------------------------------------------- */
/* Audit Filing & Member Information Guide Engine (#6128)                     */
/* -------------------------------------------------------------------------- */

const VALID_AUDIT_TIERS = new Set(AUDIT_JURISDICTION_TIERS.map((t) => t.id));
const VALID_AUDIT_AVAILABILITY = new Set(Object.values(AUDIT_AVAILABILITY_STATUS));
const VALID_AUDIT_VERIFICATION = new Set(Object.values(AUDIT_VERIFICATION_STATUS));

/**
 * Redacts Aadhaar, PAN, Indian phone numbers, emails, IFSC, OTP/password/credentials,
 * JWT tokens, and 11+ digit bank/account numbers from logs, notes, and printable exports.
 */
export function redactSensitiveAuditText(input = '') {
  if (input === null || input === undefined) return '';
  let text = String(input);
  text = text.replace(/\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/g, '[REDACTED_TOKEN]');
  text = text.replace(
    /\b(otp|password|passcode|mpin|cvv|biometric|aadhaar|pan)\b(\s*[:=#-]?\s*)\S+/gi,
    '$1$2[REDACTED]'
  );
  text = text.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]');
  text = text.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED_PAN]');
  text = text.replace(/(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g, '[REDACTED_PHONE]');
  text = text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]');
  text = text.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]');
  text = text.replace(/\b\d{11,18}\b/g, '[REDACTED_NUMBER]');
  return text;
}

/**
 * Validates an audit filing / member-access guide record across provenance, dates,
 * jurisdiction tier boundary, official URL, availability, and PII rules.
 */
export function validateAuditGuideRecord(record = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const missingFields = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return {
      ok: false,
      errors: ['Audit guide record must be an object.'],
      missingFields: ['record'],
      fingerprint: '',
    };
  }

  if (hasForbiddenCooperativePII(record)) {
    errors.push('Audit guide record must not contain personal data, full identity numbers, or credentials.');
  }

  const title = sanitizePlainText(String(record.title || '').trim(), { max: 220 });
  const issuingAuthority = sanitizePlainText(String(record.issuingAuthority || '').trim(), { max: 200 });
  const jurisdictionTier = String(record.jurisdictionTier || '').trim();
  const jurisdiction = sanitizePlainText(String(record.jurisdiction || '').trim(), { max: 100 });
  const ruleCode = sanitizePlainText(String(record.ruleCode || '').trim(), { max: 64 });
  const version = sanitizePlainText(String(record.version || '').trim(), { max: 20 });
  const availabilityStatus = String(record.availabilityStatus || AUDIT_AVAILABILITY_STATUS.AVAILABLE).trim();
  const verificationStatus = String(record.verificationStatus || AUDIT_VERIFICATION_STATUS.AWAITING_VERIFICATION).trim();

  if (!title) missingFields.push('title');
  if (!issuingAuthority) missingFields.push('issuingAuthority');
  if (!jurisdiction) missingFields.push('jurisdiction');
  if (!record.sourceUrl) missingFields.push('sourceUrl');
  if (!record.publicationDate) missingFields.push('publicationDate');
  if (!record.effectiveDate) missingFields.push('effectiveDate');
  if (!record.lastVerifiedAt) missingFields.push('lastVerifiedAt');

  if (!VALID_AUDIT_TIERS.has(jurisdictionTier)) {
    errors.push('jurisdictionTier must be one of national, state, district, municipal, or agency.');
  }

  if (record.sourceUrl) {
    const urlCheck = validateOfficialUrl(record.sourceUrl);
    if (!urlCheck.ok) errors.push(urlCheck.reason);
  }

  if (record.publicationDate && !isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be a valid YYYY-MM-DD date.');
  }
  if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be a valid YYYY-MM-DD date.');
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (isValidIsoDate(record.publicationDate) && isValidIsoDate(record.lastVerifiedAt) && record.publicationDate > record.lastVerifiedAt) {
    errors.push('publicationDate cannot be later than lastVerifiedAt.');
  }
  if (isValidIsoDate(record.lastVerifiedAt) && isValidIsoDate(asOfDate) && record.lastVerifiedAt > asOfDate) {
    errors.push('lastVerifiedAt cannot be in the future.');
  }

  if (!VALID_AUDIT_AVAILABILITY.has(availabilityStatus)) {
    errors.push('availabilityStatus must be available or unavailable.');
  }
  if (!VALID_AUDIT_VERIFICATION.has(verificationStatus)) {
    errors.push('verificationStatus is invalid.');
  }

  const fingerprint = computeRecordFingerprint([
    jurisdictionTier,
    jurisdiction,
    issuingAuthority,
    ruleCode || title,
    record.effectiveDate || '',
    version || '1.0',
  ]);

  return {
    ok: errors.length === 0 && missingFields.length === 0,
    errors,
    missingFields,
    fingerprint,
  };
}

/**
 * Evaluates superseded, conflicting, incomplete, unavailable, and stale flags
 * on an audit guide record without hiding or fabricating status.
 */
export function evaluateAuditGuideStatus(record = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateAuditGuideRecord(record, asOfDate);
  const intervalDays = Number(record.reviewIntervalDays) || VOLATILITY_INTERVALS.medium_volatility;
  const daysSinceVerified = isValidIsoDate(record.lastVerifiedAt)
    ? daysBetweenIsoDates(record.lastVerifiedAt, asOfDate)
    : null;

  const isStale = daysSinceVerified === null || daysSinceVerified > intervalDays;
  const isSuperseded =
    Boolean(record.supersededBy) || record.verificationStatus === AUDIT_VERIFICATION_STATUS.SUPERSEDED;
  const isConflicting =
    Boolean(record.hasConflict) || record.verificationStatus === AUDIT_VERIFICATION_STATUS.CONFLICTING;
  const isUnavailable = record.availabilityStatus === AUDIT_AVAILABILITY_STATUS.UNAVAILABLE;
  const isIncomplete =
    validation.missingFields.length > 0 || record.verificationStatus === AUDIT_VERIFICATION_STATUS.INCOMPLETE;

  const reviewFlags = [];
  if (isSuperseded) reviewFlags.push('superseded');
  if (isConflicting) reviewFlags.push('conflicting');
  if (isIncomplete) reviewFlags.push('incomplete');
  if (isUnavailable) reviewFlags.push('unavailable');
  if (isStale) reviewFlags.push('stale');

  const warnings = [];
  if (isSuperseded) {
    warnings.push(
      `Superseded by newer version (${record.supersededBy || 'see amendment history'}). Do not rely on this historical rule alone.`
    );
  }
  if (isConflicting) {
    warnings.push(record.conflictNote || 'Conflicting source guidance flagged for reviewer verification.');
  }
  if (isUnavailable) {
    warnings.push('Official source link or document is currently unavailable; verify directly on the government portal.');
  }
  if (isIncomplete) {
    warnings.push(`Incomplete record metadata (missing: ${validation.missingFields.join(', ') || 'required provenance'}).`);
  }
  if (isStale) {
    warnings.push(
      daysSinceVerified === null
        ? 'Missing valid last-verified date.'
        : `Last verified ${daysSinceVerified} days ago (exceeds ${intervalDays}-day review window).`
    );
  }

  return {
    daysSinceVerified,
    reviewIntervalDays: intervalDays,
    isSuperseded,
    isConflicting,
    isIncomplete,
    isUnavailable,
    isStale,
    requiresReview: reviewFlags.length > 0,
    reviewFlags,
    warnings,
    missingFields: validation.missingFields,
    fingerprint: validation.fingerprint,
  };
}

/**
 * Detects duplicate audit guide records using deterministic jurisdiction + authority + rule/date fingerprints.
 */
export function detectDuplicateAuditGuideRecords(records = []) {
  const seen = new Map();
  const duplicates = [];

  for (const rec of Array.isArray(records) ? records : []) {
    const check = validateAuditGuideRecord(rec);
    if (!check.fingerprint) continue;
    if (seen.has(check.fingerprint)) {
      duplicates.push({
        fingerprint: check.fingerprint,
        originalId: seen.get(check.fingerprint),
        duplicateId: rec.id || 'unknown',
        ruleCode: rec.ruleCode || rec.title || '',
      });
    } else {
      seen.set(check.fingerprint, rec.id || 'unknown');
    }
  }
  return duplicates;
}

/**
 * Keeps national, state, district, municipal, and agency-specific audit guide records
 * strictly separated and clearly labelled.
 */
export function filterAuditGuideByJurisdiction(
  records = AUDIT_GUIDE_RECORDS,
  filters = {},
  asOfDate = DEFAULT_REFERENCE_DATE
) {
  const tierFilter = String(filters.tierFilter || 'all').trim();
  const stateKey = String(filters.stateKey || 'all').trim();
  const query = sanitizePlainText(String(filters.query || '').trim().toLowerCase(), { max: 120 });
  const tierOrder = new Map(AUDIT_JURISDICTION_TIERS.map((t) => [t.id, t.order]));

  const projected = (Array.isArray(records) ? records : []).map((rec) => {
    const status = evaluateAuditGuideStatus(rec, asOfDate);
    const tierMeta = AUDIT_JURISDICTION_TIERS.find((t) => t.id === rec.jurisdictionTier);
    return {
      ...rec,
      tierLabel: tierMeta?.label || rec.jurisdictionTier,
      amendmentHistory: Array.isArray(rec.amendmentHistory) ? [...rec.amendmentHistory] : [],
      reviewerNotes: Array.isArray(rec.reviewerNotes) ? [...rec.reviewerNotes] : [],
      status,
    };
  });

  const filtered = projected.filter((rec) => {
    if (tierFilter !== 'all' && rec.jurisdictionTier !== tierFilter) return false;
    if (stateKey !== 'all') {
      const matchesState = rec.stateKey === stateKey || rec.stateKey === 'all' || rec.stateKey === 'multi_state';
      if (!matchesState) return false;
    }
    if (query) {
      const hay = `${rec.title} ${rec.issuingAuthority} ${rec.jurisdiction} ${rec.summary} ${rec.ruleCode || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  filtered.sort(
    (a, b) =>
      (tierOrder.get(a.jurisdictionTier) || 99) - (tierOrder.get(b.jurisdictionTier) || 99) ||
      String(a.jurisdiction || '').localeCompare(String(b.jurisdiction || '')) ||
      String(a.id || '').localeCompare(String(b.id || ''))
  );

  const groupedByTier = {};
  for (const tier of AUDIT_JURISDICTION_TIERS) {
    groupedByTier[tier.id] = filtered.filter((r) => r.jurisdictionTier === tier.id);
  }

  return {
    records: filtered,
    groupedByTier,
    reviewCount: filtered.filter((r) => r.status.requiresReview).length,
    supersededCount: filtered.filter((r) => r.status.isSuperseded).length,
    conflictingCount: filtered.filter((r) => r.status.isConflicting).length,
    unavailableCount: filtered.filter((r) => r.status.isUnavailable).length,
    staleCount: filtered.filter((r) => r.status.isStale).length,
    incompleteCount: filtered.filter((r) => r.status.isIncomplete).length,
  };
}

/**
 * Evaluates guided citizen journey progress, required vs. optional evidence counts,
 * and strict separation between user-entered chronology and officially confirmed records.
 */
export function evaluateAuditMemberJourney({
  stateKey = 'maharashtra',
  completedStepIds = [],
  checkedEvidence = [],
  userEntries = [],
  records = AUDIT_GUIDE_RECORDS,
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const completedSet = new Set(Array.isArray(completedStepIds) ? completedStepIds : []);
  const evidenceSet = new Set(Array.isArray(checkedEvidence) ? checkedEvidence : []);

  let totalRequired = 0;
  let completedRequired = 0;
  let totalOptional = 0;
  let completedOptional = 0;

  const steps = AUDIT_MEMBER_JOURNEY_STEPS.map((step) => {
    const reqItems = step.requiredEvidence.map((label, idx) => {
      const id = `${step.id}:req:${idx}`;
      const done = evidenceSet.has(id);
      totalRequired += 1;
      if (done) completedRequired += 1;
      return { id, label, required: true, completed: done };
    });
    const optItems = step.optionalEvidence.map((label, idx) => {
      const id = `${step.id}:opt:${idx}`;
      const done = evidenceSet.has(id);
      totalOptional += 1;
      if (done) completedOptional += 1;
      return { id, label, required: false, completed: done };
    });
    return {
      ...step,
      completed: completedSet.has(step.id),
      requiredEvidenceItems: reqItems,
      optionalEvidenceItems: optItems,
    };
  });

  const completedStepsCount = steps.filter((s) => s.completed).length;
  const progressPercent = steps.length > 0 ? Math.round((completedStepsCount / steps.length) * 100) : 0;
  const nextStep = steps.find((s) => !s.completed) || null;

  const matchedSources = filterAuditGuideByJurisdiction(
    records,
    { stateKey, tierFilter: 'all' },
    asOfDate
  ).records.filter((r) => !r.status.isSuperseded);

  const sanitizedUserEntries = (Array.isArray(userEntries) ? userEntries : []).map((entry) => ({
    id: sanitizePlainText(String(entry?.id || computeStableId('note', [entry?.date, entry?.note])), { max: 60 }),
    date: isValidIsoDate(entry?.date) ? entry.date : '',
    note: redactSensitiveAuditText(sanitizePlainText(String(entry?.note || ''), { max: 400 })),
    sourceKind: 'user_entered',
    officialConfirmed: false,
    statusLabel: 'User-entered note — NOT officially confirmed status',
  }));

  return {
    stateKey,
    steps,
    completedStepsCount,
    totalSteps: steps.length,
    progressPercent,
    requiredEvidence: { completed: completedRequired, total: totalRequired },
    optionalEvidence: { completed: completedOptional, total: totalOptional },
    nextStep,
    officialSources: matchedSources.map((s) => ({
      ...s,
      sourceKind: 'official_source',
      officialConfirmed: s.verificationStatus === AUDIT_VERIFICATION_STATUS.VERIFIED && !s.status.requiresReview,
    })),
    userEntries: sanitizedUserEntries,
    nonAuthorityNotice:
      'Independent civic-information guide only. User-entered notes are never treated as official Registrar status, filing confirmation, or legal advice.',
  };
}

/**
 * Generates a redacted, printable citizen summary strictly distinguishing
 * official source-backed rules from user-entered notes.
 */
export function buildAuditGuidePrintableSummary({
  journey = null,
  stateKey = 'maharashtra',
  completedStepIds = [],
  checkedEvidence = [],
  userEntries = [],
  records = AUDIT_GUIDE_RECORDS,
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const evaluated =
    journey ||
    evaluateAuditMemberJourney({
      stateKey,
      completedStepIds,
      checkedEvidence,
      userEntries,
      records,
      asOfDate,
    });

  const lines = [
    'COOPERATIVE HOUSING SOCIETY — AUDIT FILING & MEMBER INFORMATION GUIDE SUMMARY',
    `Prepared Date: ${asOfDate} | Selected Jurisdiction Key: ${evaluated.stateKey}`,
    `Journey Progress: ${evaluated.completedStepsCount}/${evaluated.totalSteps} steps (${evaluated.progressPercent}%)`,
    `Evidence Checklist: Required ${evaluated.requiredEvidence.completed}/${evaluated.requiredEvidence.total} | Optional ${evaluated.optionalEvidence.completed}/${evaluated.optionalEvidence.total}`,
    '',
    'IMPORTANT BOUNDARY NOTICE',
    evaluated.nonAuthorityNotice,
    'Live filing statuses, deadlines, exact copy fees, and officer phone numbers are NOT fabricated here; verify at the official portals below.',
    '',
    '1. GUIDED CITIZEN JOURNEY CHECKLIST',
    ...evaluated.steps.map(
      (s) => `- [${s.completed ? 'x' : ' '}] Step ${s.stepNumber}: ${s.title}`
    ),
    '',
    '2. OFFICIAL NEXT STEP',
    evaluated.nextStep
      ? `- Step ${evaluated.nextStep.stepNumber}: ${evaluated.nextStep.title} — ${evaluated.nextStep.plainSummary}`
      : '- All preparation steps checked. Proceed to the official government portal or inward desk with your redacted packet.',
    '',
    '3. SOURCE-BACKED RULES (SEPARATED BY JURISDICTION TIER)',
    ...evaluated.officialSources.map((s) => {
      const flags = s.status.reviewFlags.length ? ` [FLAGS: ${s.status.reviewFlags.join(', ').toUpperCase()}]` : ' [VERIFIED]';
      return `- [${s.tierLabel}] ${s.title} | Authority: ${s.issuingAuthority} | Source: ${s.sourceUrl || 'UNAVAILABLE'} | Published: ${s.publicationDate || 'Missing'} | Effective: ${s.effectiveDate || 'Missing'} | Last Verified: ${s.lastVerifiedAt || 'Missing'} | v${s.version}${flags}`;
    }),
    '',
    '4. USER-ENTERED UPDATES & EVIDENCE CHRONOLOGY (NOT OFFICIAL CASE STATUS)',
    ...(evaluated.userEntries.length > 0
      ? evaluated.userEntries.map(
          (e) => `- [${e.date || 'No date'}] (USER-ENTERED — NOT OFFICIALLY CONFIRMED) ${redactSensitiveAuditText(e.note)}`
        )
      : ['- No user-entered notes recorded yet.']),
    '',
    '5. NON-SUBMISSION & VERIFICATION REMINDER',
    OFFICIAL_HANDOFF_NOTICE.body,
    NO_GUARANTEE_DISCLAIMER,
  ];

  return redactSensitiveAuditText(lines.join('\n'));
}

/**
 * Maintains versioned audit guide records with duplicate detection, reviewer notes,
 * amendment preservation, RBAC enforcement, and hash-chained change history.
 */
export function createAuditGuideRegistry({
  initialRecords = AUDIT_GUIDE_RECORDS,
  enforceClientPermission = true,
  now = () => new Date().toISOString(),
} = {}) {
  const entries = new Map((initialRecords || []).map((r) => [r.id, structuredClone(r)]));
  const fingerprints = new Set(
    Array.from(entries.values())
      .map((r) => validateAuditGuideRecord(r).fingerprint)
      .filter(Boolean)
  );
  const changeHistory = [];

  function appendHistory(actor, action, recordId, summary, previousVersion = null, nextVersion = null) {
    const timestamp = now();
    const prevHash = changeHistory.length > 0 ? changeHistory[changeHistory.length - 1].entryHash : 'GENESIS';
    const cleanSummary = redactSensitiveAuditText(minimizeForExternal(String(summary || '')));
    const entryHash = computeRecordFingerprint([
      prevHash,
      timestamp,
      actor?.id || 'system',
      action,
      recordId,
      previousVersion || '',
      nextVersion || '',
      cleanSummary,
    ]);
    const item = {
      id: computeStableId('chg', [timestamp, recordId, action, entryHash]),
      timestamp,
      actorId: actor?.id || 'system',
      actorRole: actor?.role || 'citizen',
      action,
      recordId,
      previousVersion,
      nextVersion,
      summary: cleanSummary,
      prevHash,
      entryHash,
    };
    changeHistory.push(item);
    return item;
  }

  function assertReviewer(actor) {
    if (enforceClientPermission) {
      requirePermission('cooperativeHousing.review', actor);
    } else if (!actor || !ALLOWED_MODERATION_ROLES.has(String(actor.role || '').toLowerCase())) {
      const err = new Error('Reviewer or admin permission is required.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  return {
    listRecords() {
      return Array.from(entries.values()).map((r) => structuredClone(r));
    },

    addRecord(payload = {}, actor = { id: 'reviewer', role: 'admin' }, asOfDate = DEFAULT_REFERENCE_DATE) {
      assertReviewer(actor);
      const check = validateAuditGuideRecord(payload, asOfDate);
      if (hasForbiddenCooperativePII(payload)) {
        const err = new Error('Audit guide record rejected: contains prohibited personal data.');
        err.code = 'PII_REJECTED';
        throw err;
      }
      if (check.errors.length > 0) {
        const err = new Error(check.errors.join(' '));
        err.code = 'VALIDATION_ERROR';
        err.details = check.errors;
        throw err;
      }
      if (check.fingerprint && fingerprints.has(check.fingerprint)) {
        const err = new Error('Duplicate audit guide record detected for this jurisdiction, authority, rule, and version.');
        err.code = 'DUPLICATE_RECORD';
        throw err;
      }
      const id = payload.id || computeStableId('aud', [check.fingerprint]);
      const record = {
        ...structuredClone(payload),
        id,
        verificationStatus:
          check.missingFields.length > 0
            ? AUDIT_VERIFICATION_STATUS.INCOMPLETE
            : payload.verificationStatus || AUDIT_VERIFICATION_STATUS.AWAITING_VERIFICATION,
        availabilityStatus: payload.availabilityStatus || AUDIT_AVAILABILITY_STATUS.AVAILABLE,
        amendmentHistory: Array.isArray(payload.amendmentHistory) ? structuredClone(payload.amendmentHistory) : [],
        reviewerNotes: Array.isArray(payload.reviewerNotes) ? structuredClone(payload.reviewerNotes) : [],
      };
      entries.set(id, record);
      if (check.fingerprint) fingerprints.add(check.fingerprint);
      const historyEntry = appendHistory(
        actor,
        'record_added',
        id,
        `Added audit guide record v${record.version || '1.0'} (${record.jurisdictionTier})`,
        null,
        record.version || '1.0'
      );
      return { record: structuredClone(record), historyEntry };
    },

    addReviewerNote(actor, recordId, noteText = '', nextStatus = null) {
      assertReviewer(actor);
      const record = entries.get(recordId);
      if (!record) {
        const err = new Error(`Audit guide record "${recordId}" not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }
      const cleanNote = redactSensitiveAuditText(sanitizePlainText(String(noteText || '').trim(), { max: 400 }));
      if (cleanNote.length < 5) {
        const err = new Error('Reviewer note must be at least 5 characters.');
        err.code = 'NOTE_REQUIRED';
        throw err;
      }
      if (nextStatus && !VALID_AUDIT_VERIFICATION.has(nextStatus)) {
        const err = new Error('Invalid verification status.');
        err.code = 'INVALID_STATUS';
        throw err;
      }
      const noteObj = {
        id: computeStableId('rev', [recordId, now(), cleanNote]),
        timestamp: now(),
        reviewerRole: actor?.role || 'reviewer',
        note: cleanNote,
      };
      record.reviewerNotes = [...(record.reviewerNotes || []), noteObj];
      const prevStatus = record.verificationStatus;
      if (nextStatus) {
        record.verificationStatus = nextStatus;
        record.amendmentHistory = [
          ...(record.amendmentHistory || []),
          {
            version: record.version || '1.0',
            date: now().slice(0, 10),
            changeType: `status_${nextStatus}`,
            summary: `Reviewer updated status from ${prevStatus} to ${nextStatus}: ${cleanNote}`,
            sourceUrl: record.sourceUrl || '',
          },
        ];
      }
      entries.set(recordId, record);
      const historyEntry = appendHistory(
        actor,
        'reviewer_note_added',
        recordId,
        cleanNote,
        prevStatus,
        record.verificationStatus
      );
      return { record: structuredClone(record), note: noteObj, historyEntry };
    },

    supersedeRecord(actor, oldRecordId, newRecordPayload, asOfDate = DEFAULT_REFERENCE_DATE) {
      assertReviewer(actor);
      const oldRec = entries.get(oldRecordId);
      if (!oldRec) {
        const err = new Error(`Record "${oldRecordId}" not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }
      const added = this.addRecord(
        {
          ...newRecordPayload,
          supersedesId: oldRecordId,
          amendmentHistory: [
            ...(oldRec.amendmentHistory || []),
            {
              version: newRecordPayload.version || '2.0',
              date: newRecordPayload.effectiveDate || asOfDate,
              changeType: 'amended',
              summary: `Supersedes ${oldRecordId} (v${oldRec.version || '1.0'}).`,
              sourceUrl: newRecordPayload.sourceUrl || '',
            },
          ],
        },
        actor,
        asOfDate
      );
      oldRec.supersededBy = added.record.id;
      oldRec.verificationStatus = AUDIT_VERIFICATION_STATUS.SUPERSEDED;
      entries.set(oldRecordId, oldRec);
      const historyEntry = appendHistory(
        actor,
        'record_superseded',
        oldRecordId,
        `Superseded by ${added.record.id} (v${added.record.version || '2.0'})`,
        oldRec.version || '1.0',
        added.record.version || '2.0'
      );
      return {
        supersededRecord: structuredClone(oldRec),
        newRecord: added.record,
        historyEntry,
      };
    },

    getChangeHistory(actor) {
      if (enforceClientPermission) {
        requirePermission('cooperativeHousing.audit', actor);
      } else if (!actor || !ALLOWED_MODERATION_ROLES.has(String(actor.role || '').toLowerCase())) {
        const err = new Error('Change history access requires reviewer or admin permission.');
        err.code = 'FORBIDDEN';
        throw err;
      }
      return changeHistory.map((e) => structuredClone(e));
    },
  };
}

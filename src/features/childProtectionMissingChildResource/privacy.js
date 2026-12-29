/**
 * Privacy, Section 74 JJ Act 2015 child-identity protection, PII redaction,
 * and official-domain allowlisting helpers (#7290).
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
  sanitizeTextFields,
} from '../../utils/safeContent.js';

/**
 * Keys that must NEVER be stored, exported, or accepted because they could
 * expose a minor's identity (Section 74, JJ Act 2015) or sensitive personal data.
 */
export const DISALLOWED_SENSITIVE_KEYS = Object.freeze([
  'childName',
  'child_name',
  'minorName',
  'minor_name',
  'firstName',
  'lastName',
  'fullName',
  'parentName',
  'guardianName',
  'dob',
  'dateOfBirth',
  'birthDate',
  'ageExact',
  'photo',
  'photograph',
  'image',
  'avatar',
  'fileUpload',
  'attachment',
  'school',
  'schoolName',
  'schoolAddress',
  'classRoll',
  'address',
  'homeAddress',
  'streetAddress',
  'landmarkExact',
  'pincodeExact',
  'aadhaar',
  'aadhar',
  'pan',
  'passport',
  'voterId',
  'epic',
  'phone',
  'mobile',
  'telephone',
  'email',
  'upi',
  'ifsc',
  'bankAccount',
  'accountNumber',
  'firNumber',
  'fir_no',
  'cnr',
  'caseNumber',
  'gps',
  'latitude',
  'longitude',
  'coordinates',
  'narrative',
  'incidentNarrative',
  'caseDetails',
  'story',
  'medicalRecord',
  'diagnosis',
  'password',
  'otp',
  'token',
  'secret',
  'apiKey',
]);

const DISALLOWED_KEY_SET = new Set(DISALLOWED_SENSITIVE_KEYS.map((k) => k.toLowerCase()));

const EXTRA_PII_PATTERNS = [
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  [/\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|paytm|ibl|axl|upi)\b/gi, '[REDACTED_UPI]'],
  [/\bFIR\s*(?:No\.?|#|:)?\s*[A-Z0-9/-]{3,20}\b/gi, '[REDACTED_FIR_REF]'],
  [/\b[A-Z]{4}\d{12}\b/g, '[REDACTED_CNR]'],
  [/\b\d{9,18}\b/g, '[REDACTED_ACCOUNT_NUM]'],
];

const OFFICIAL_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);
const OFFICIAL_EXACT_HOSTS = Object.freeze(['gov.in', 'nic.in']);

const QUICK_EXIT_ALLOWLIST = Object.freeze([
  'https://www.google.com/',
  'https://weather.com/',
  'https://en.wikipedia.org/wiki/Main_Page',
]);

export const DEFAULT_QUICK_EXIT_URL = QUICK_EXIT_ALLOWLIST[0];

/**
 * Checks whether a URL is HTTPS and hosted on an official Indian government domain.
 */
export function isOfficialIndianGovUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      OFFICIAL_EXACT_HOSTS.includes(host) ||
      OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
    );
  } catch {
    return false;
  }
}

/**
 * Returns a sanitized HTTPS official URL or '' if invalid/non-official.
 */
export function sanitizeOfficialUrl(value) {
  if (!isOfficialIndianGovUrl(value)) return '';
  return stripUrlForSharing(safeHttpUrl(value)) || safeHttpUrl(value);
}

/**
 * Returns a safe neutral HTTPS redirect URL for Quick Exit.
 */
export function safeQuickExitUrl(value) {
  const safe = safeHttpUrl(value);
  if (safe && QUICK_EXIT_ALLOWLIST.includes(safe)) return safe;
  return DEFAULT_QUICK_EXIT_URL;
}

/**
 * Returns a safe tel: href or '' for helpline buttons.
 */
export function sanitizeHelplineHref(value) {
  return safeTelHref(value);
}

/**
 * Redacts PII, child-identifying numbers, FIR/CNR references, IFSC, UPI,
 * secrets, and coordinates from free text.
 */
export function redactChildSafeText(text = '') {
  if (text === null || text === undefined) return '';
  const base = minimizeForExternal(sanitizePlainText(String(text)));
  return EXTRA_PII_PATTERNS.reduce((out, [re, label]) => out.replace(re, label), base);
}

/**
 * Detects whether text appears to contain personal/identifying details.
 * Returns { hasPii, findings[] }.
 */
export function detectSensitiveData(text = '') {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasPii: false, findings: [] };
  }
  const findings = [];
  const raw = text;
  const minimized = redactChildSafeText(raw);
  if (minimized !== sanitizePlainText(raw)) {
    if (minimized.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (minimized.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (minimized.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like 12-digit number');
    if (minimized.includes('[REDACTED_PAN]')) findings.push('PAN number');
    if (minimized.includes('[REDACTED_ID]')) findings.push('identity document number');
    if (minimized.includes('[REDACTED_REF]')) findings.push('case/application reference ID');
    if (minimized.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (minimized.includes('[REDACTED_IFSC]')) findings.push('IFSC bank code');
    if (minimized.includes('[REDACTED_UPI]')) findings.push('UPI ID');
    if (minimized.includes('[REDACTED_FIR_REF]')) findings.push('FIR number');
    if (minimized.includes('[REDACTED_CNR]')) findings.push('court CNR number');
    if (minimized.includes('[REDACTED_ACCOUNT_NUM]')) findings.push('long numeric ID/account number');
    if (minimized.includes('[REDACTED_SECRET]')) findings.push('secret/token/credential');
    if (findings.length === 0) findings.push('potentially identifying pattern');
  }
  return {
    hasPii: findings.length > 0,
    findings,
  };
}

/**
 * Deeply removes disallowed child-identifying / sensitive keys and sanitizes
 * + redacts every remaining string value. Safe for storage and JSON export.
 */
export function stripDisallowedAndRedact(value, depth = 0) {
  if (typeof value === 'string') return redactChildSafeText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 6) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => stripDisallowedAndRedact(item, depth + 1));
  }
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    if (DISALLOWED_KEY_SET.has(key.toLowerCase())) continue;
    clean[key] = stripDisallowedAndRedact(item, depth + 1);
  }
  return sanitizeTextFields(clean);
}

/**
 * Lists any disallowed sensitive keys present in an object (recursively).
 */
export function findDisallowedKeys(value, prefix = '', depth = 0) {
  if (!value || typeof value !== 'object' || depth >= 6) return [];
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      found.push(...findDisallowedKeys(item, `${prefix}[${idx}]`, depth + 1));
    });
    return found;
  }
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (DISALLOWED_KEY_SET.has(key.toLowerCase())) {
      found.push(path);
    } else if (item && typeof item === 'object') {
      found.push(...findDisallowedKeys(item, path, depth + 1));
    }
  }
  return found;
}

export { redactPersonalData, redactSecrets, sanitizePlainText };

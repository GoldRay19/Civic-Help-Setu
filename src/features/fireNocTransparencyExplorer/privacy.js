/**
 * @file privacy.js
 * @description Personal data redaction, restricted floor-plan / security-layout safeguards,
 * safe official URL verification, and public record sanitization for the
 * Public Building Fire NOC Renewal and Inspection Record Transparency Explorer (#5475).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_PII_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

/**
 * Patterns indicating restricted floor plans, internal security layouts, access credentials,
 * or tactical infrastructure schematics that must NOT be exposed in public civic records.
 */
const RESTRICTED_SECURITY_DETECTORS = [
  { category: 'floor_plan', pattern: /\b(?:restricted\s+floor\s*plan|internal\s+floor\s*plan|cad\s+blueprint|architectural\s+blueprint|dwg\s+schematic)\b/i },
  { category: 'security_layout', pattern: /\b(?:security\s+layout|cctv\s+(?:blind\s*spot|camera\s+map)|guard\s+(?:post|patrol\s+schedule)|surveillance\s+grid)\b/i },
  { category: 'access_control', pattern: /\b(?:keycard\s+code|door\s+(?:pin|passcode)|biometric\s+bypass|master\s+key\s+schedule|alarm\s+override\s+code)\b/i },
  { category: 'restricted_zone_map', pattern: /\b(?:vault\s+layout|server\s+room\s+layout|armoury\s+plan|control\s+room\s+schematic|cash\s+room\s+diagram)\b/i },
];

const FORBIDDEN_PUBLIC_RECORD_KEYS = new Set([
  'floorPlanUrl',
  'floorPlans',
  'restrictedBlueprint',
  'securityLayout',
  'cctvLocations',
  'guardSchedule',
  'accessCodes',
  'ownerPhone',
  'ownerEmail',
  'ownerAadhaar',
  'personalData',
  'residentDirectory',
]);

/**
 * Scans text for personal data (PII) or credential patterns without mutating it.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [] };
  const categories = [];
  for (const { category, pattern } of SENSITIVE_PII_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories };
}

/**
 * Scans text for restricted floor plans, security-sensitive layouts, or access-control secrets.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[] }}
 */
export function scanRestrictedSecurityContent(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [] };
  const categories = [];
  for (const { category, pattern } of RESTRICTED_SECURITY_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories };
}

/**
 * Deterministically redacts emails, phones, IDs, UPI/IFSC, and credential strings.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const applyMask = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  applyMask(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-2)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Validates that an official source link uses HTTPS without embedded credentials or unsafe schemes.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, status: 'verified' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string }}
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, status: 'unavailable', normalizedUrl: '' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) {
      return { valid: false, status: 'invalid_url', normalizedUrl: '' };
    }
    if (parsed.protocol === 'http:') {
      return { valid: false, status: 'insecure_http', normalizedUrl: '' };
    }
    if (parsed.protocol !== 'https:') {
      return { valid: false, status: 'invalid_url', normalizedUrl: '' };
    }
    return { valid: true, status: 'verified', normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, status: 'invalid_url', normalizedUrl: '' };
  }
}

/**
 * Strips any restricted floor-plan, security-layout, or personal data fields from a building
 * record before rendering or exporting in a public transparency context.
 * @param {object} record
 * @returns {{ sanitized: object, strippedFields: string[] }}
 */
export function sanitizeBuildingForPublicDisplay(record) {
  if (!record || typeof record !== 'object') {
    return { sanitized: null, strippedFields: [] };
  }
  const strippedFields = [];
  const sanitized = {};
  for (const [key, value] of Object.entries(record)) {
    if (FORBIDDEN_PUBLIC_RECORD_KEYS.has(key)) {
      strippedFields.push(key);
      continue;
    }
    if (typeof value === 'string') {
      const redacted = redactSensitiveText(value);
      sanitized[key] = redacted.text;
    } else {
      sanitized[key] = value;
    }
  }
  return { sanitized, strippedFields };
}

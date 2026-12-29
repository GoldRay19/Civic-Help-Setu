/**
 * @file privacy.js
 * @description Zero-PII guardrails, sensitive identifier redaction, URL safety
 * checks, and spreadsheet formula neutralization for Issue #7489.
 */

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const RATION_CARD_LABELED_PATTERN =
  /\b(?:ration\s*card(?:\s*no\.?|\s*number)?|rc\s*no\.?|card\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{8,20}\b/gi;
const RATION_CARD_RAW_PATTERN = /\b(?=[A-Z0-9]{10,16}\b)(?=.*\d{6})[A-Z]{0,4}\d{6,16}\b/gi;
const OTP_PATTERN = /\b(?:otp|pin|passcode|biometric\s*code)\s*[:#-]?\s*\d{4,8}\b/gi;
const LABELED_NAME_PATTERN =
  /\b(name|cardholder|beneficiary|dealer|complainant|call|contact|applicant)\s*[:=-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/gi;

function stripControlChars(input) {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    out += code <= 31 || code === 127 ? ' ' : input[i];
  }
  return out;
}

export function sanitizePlainLine(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  return stripControlChars(value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMaskedShopCode(value) {
  const cleaned = sanitizePlainLine(value, 32).toUpperCase();
  return cleaned.replace(/[^A-Z0-9-_]/g, '');
}

export function containsForbiddenIdentifier(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const text = value.trim();
  const checks = [
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
    /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/,
    /\b[A-Z]{5}\d{4}[A-Z]\b/i,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /\b(?=[A-Z0-9]{10,16}\b)(?=.*\d{6})[A-Z]{0,4}\d{6,16}\b/i,
  ];
  return checks.some((regex) => regex.test(text));
}

export function redactSensitiveText(input) {
  const original = typeof input === 'string' ? input : '';
  const redactions = [];
  let sanitized = original;

  const replaceWithLog = (pattern, token, label, customReplacer) => {
    sanitized = sanitized.replace(pattern, (...args) => {
      redactions.push(label);
      return customReplacer ? customReplacer(...args) : token;
    });
  };

  replaceWithLog(AADHAAR_PATTERN, '[REDACTED-AADHAAR]', 'aadhaar');
  replaceWithLog(RATION_CARD_LABELED_PATTERN, '[REDACTED-RATION-CARD]', 'ration_card');
  replaceWithLog(PAN_PATTERN, '[REDACTED-PAN]', 'pan');
  replaceWithLog(EMAIL_PATTERN, '[REDACTED-EMAIL]', 'email');
  replaceWithLog(PHONE_PATTERN, '[REDACTED-PHONE]', 'phone');
  replaceWithLog(OTP_PATTERN, '[REDACTED-OTP]', 'otp');
  replaceWithLog(RATION_CARD_RAW_PATTERN, '[REDACTED-RATION-CARD]', 'ration_card');
  replaceWithLog(
    LABELED_NAME_PATTERN,
    null,
    'name',
    (_match, label) => `${label}: [REDACTED-NAME]`,
  );

  return {
    sanitized: sanitizePlainLine(sanitized, 600),
    redactions: [...new Set(redactions)],
  };
}

export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

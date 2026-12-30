/**
 * @file privacy.js
 * @description Data-minimization, redaction, and approximate-location helpers
 * for the Flooded Road and Underpass Closure Verification Tool (#8056).
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { COORD_DECIMAL_PLACES } from './catalog.js';

const EXTRA_SENSITIVE_PATTERNS = [
  {
    label: 'OTP / verification code',
    pattern: /\b(?:otp|one[\s-]?time[\s-]?password|verification\s*code|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    label: 'Password / PIN',
    pattern: /\b(?:password|passwd|pwd|pin\s*code|login\s*pin|mpin|upi\s*pin)\s*[:=]\s*[^\s,;]+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    label: 'Bank account number',
    pattern: /\b(?:a\/c|acct|account(?:\s*no\.?|\s*number)?)\s*[:=#-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_BANK_ACCOUNT]',
  },
  {
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    label: 'UPI ID',
    pattern: /\b[A-Za-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    label: 'Payment card number',
    pattern: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    label: 'Driving licence number',
    pattern: /\b[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{7}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    label: 'Vehicle registration number',
    pattern: /\b[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{4}\b/g,
    replacement: '[REDACTED_VEHICLE_REF]',
  },
];

const REPO_REDACTION_LABELS = [
  { token: '[REDACTED_SECRET]', label: 'Secret / token' },
  { token: '[REDACTED_EMAIL]', label: 'Email address' },
  { token: '[REDACTED_PHONE]', label: 'Phone number' },
  { token: '[REDACTED_AADHAAR]', label: '12-digit ID / Aadhaar-like number' },
  { token: '[REDACTED_PAN]', label: 'PAN-like identifier' },
  { token: '[REDACTED_ID]', label: 'Identity document number' },
  { token: '[REDACTED_REF]', label: 'Personal reference ID' },
  { token: '[REDACTED_LOCATION]', label: 'Precise coordinates' },
];

/**
 * Rounds coordinates to ~1.1 km grid (2 decimal places by default) so exact
 * homes or personal movements are never exposed in public or local records.
 */
export function coarsenCoordinate(value, decimals = COORD_DECIMAL_PLACES) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const factor = 10 ** decimals;
  return Math.round(num * factor) / factor;
}

/**
 * Strips HTML/control characters and redacts personal identifiers, secrets,
 * vehicle numbers, and inline precise coordinates.
 */
export function redactText(input, { maxLength = 400, multiline = true } = {}) {
  const cleaned = sanitizePlainText(input, { max: maxLength, multiline });
  if (!cleaned) {
    return { text: '', redactedKinds: [], hadSensitiveData: false };
  }

  const foundLabels = new Set();
  let next = cleaned;

  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(next)) {
      foundLabels.add(rule.label);
      rule.pattern.lastIndex = 0;
      next = next.replace(rule.pattern, rule.replacement);
    }
  }

  next = minimizeForExternal(next);

  for (const marker of REPO_REDACTION_LABELS) {
    if (next.includes(marker.token)) {
      foundLabels.add(marker.label);
    }
  }

  const redactedKinds = Array.from(foundLabels);
  return {
    text: next,
    redactedKinds,
    hadSensitiveData: redactedKinds.length > 0,
  };
}

/**
 * Sanitizes and minimizes a citizen flood report draft before storage/display.
 */
export function sanitizeCommunityReportInput(raw = {}) {
  const corridorRes = redactText(raw.corridor, { maxLength: 140, multiline: false });
  const noteRes = redactText(raw.note, { maxLength: 400, multiline: true });
  const redactedKinds = Array.from(new Set([...corridorRes.redactedKinds, ...noteRes.redactedKinds]));

  const rawLat = raw.approxLat;
  const rawLng = raw.approxLng;
  const approxLat = coarsenCoordinate(rawLat);
  const approxLng = coarsenCoordinate(rawLng);
  const coordinatesCoarsened =
    (rawLat !== '' && rawLat !== null && rawLat !== undefined && approxLat !== null && Number(rawLat) !== approxLat) ||
    (rawLng !== '' && rawLng !== null && rawLng !== undefined && approxLng !== null && Number(rawLng) !== approxLng);

  return {
    sanitized: {
      ...raw,
      corridor: corridorRes.text,
      note: noteRes.text,
      approxLat,
      approxLng,
      // Community submissions are always forced to unverified.
      verificationStatus: 'unverified',
    },
    redactedKinds,
    hadSensitiveData: redactedKinds.length > 0,
    coordinatesCoarsened,
  };
}

export function isSafeHttpUrl(value) {
  return Boolean(safeHttpUrl(value));
}

export { safeHttpUrl, sanitizePlainText };

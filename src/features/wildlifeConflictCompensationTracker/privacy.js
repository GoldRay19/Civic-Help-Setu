/**
 * Privacy minimization and safe-content guards for #6957.
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const DOMAIN_REDACTION_PATTERNS = Object.freeze([
  // OTP / verification PIN tags
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // Long numeric bank account / card numbers (9-18 digits, ignoring already redacted tokens)
  [/\b(?:\d[\s-]?){9,18}\b/g, '[REDACTED_ACCOUNT_OR_NUMBER]'],
  // DMS GPS coordinates protecting wildlife habitats/dens/nests and home addresses
  [/\b\d{1,3}°\s*\d{1,2}['′]\s*(?:\d{1,2}(?:\.\d+)?["″]?)?\s*[NSEW]\b/gi, '[REDACTED_COORDS]'],
  // Indian vehicle registration numbers
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // Explicit claim / FIR / forest office reference numbers
  [/\b(?:HWC|DFO|RFO|FIR|PMR)-[A-Z0-9-]{4,}\b/gi, '[REDACTED_CASE_REF]'],
  // Sensitive labeled health / diagnosis / ABHA notes
  [/\b(?:diagnosis|medical\s*condition|abha|blood\s*group|post[- ]?mortem\s*no\.?)\s*[:=-]\s*[^\n,;]{2,80}/gi, '[REDACTED_HEALTH_INFO]'],
]);

const DETECTION_CHECKS = Object.freeze([
  { id: 'email', label: 'email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { id: 'phone', label: 'phone number', pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit ID', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN-like tax ID', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { id: 'ifsc', label: 'IFSC bank code', pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { id: 'upi', label: 'UPI handle', pattern: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|paytm|apl)\b/i },
  { id: 'otp', label: 'OTP/PIN code', pattern: /\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/i },
  { id: 'account', label: 'long bank/account number', pattern: /\b(?:\d[\s-]?){9,18}\b/ },
  { id: 'coords', label: 'exact GPS coordinates', pattern: /(?:-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}|\b\d{1,3}°\s*\d{1,2}['′])/i },
  { id: 'vehicle', label: 'vehicle number plate', pattern: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/i },
  { id: 'health', label: 'medical/health identifier', pattern: /\b(?:diagnosis|medical\s*condition|abha|blood\s*group|post[- ]?mortem\s*no\.?)\s*[:=-]\s*[^\n,;]{2,}/i },
  { id: 'secret', label: 'credential/token', pattern: /\b(?:Bearer\s+\S+|eyJ[A-Za-z0-9_-]{6,}|(?:api[_-]?key|token|password|secret)\s*[:=])/i },
]);

/**
 * Strips HTML/control chars and redacts secrets, PII, banking info,
 * health notes, and exact wildlife/home GPS coordinates.
 */
export function redactSensitiveText(input = '', { max = 1500, multiline = true } = {}) {
  if (input === null || input === undefined) return '';
  let text = sanitizePlainText(String(input), { max, multiline });
  text = minimizeForExternal(text);
  for (const [pattern, replacement] of DOMAIN_REDACTION_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text.trim().slice(0, max);
}

/**
 * Returns user-facing warning labels for sensitive patterns present in raw input.
 */
export function detectSensitivePatterns(input = '') {
  if (!input || typeof input !== 'string') return [];
  const findings = [];
  for (const check of DETECTION_CHECKS) {
    if (check.pattern.test(input)) {
      findings.push(check.label);
    }
  }
  return findings;
}

/**
 * Sanitizes and redacts a local claim preparation or response-log draft before persistence/export.
 */
export function redactClaimDraft(draft = {}) {
  const safe = draft && typeof draft === 'object' ? draft : {};
  const rawFields = [
    safe.generalLocality || '',
    safe.summaryNote || '',
    safe.officeName || '',
    safe.followUpNote || '',
  ].join('\n');

  const detectedSensitive = detectSensitivePatterns(rawFields);

  return {
    id: sanitizePlainText(String(safe.id || ''), { max: 80, multiline: false }),
    jurisdictionId: sanitizePlainText(String(safe.jurisdictionId || 'other'), { max: 60, multiline: false }),
    damageType: sanitizePlainText(String(safe.damageType || 'crop_damage'), { max: 60, multiline: false }),
    zoneContext: sanitizePlainText(String(safe.zoneContext || 'uncertain_zone'), { max: 60, multiline: false }),
    statusId: sanitizePlainText(String(safe.statusId || 'intimated_locally'), { max: 60, multiline: false }),
    incidentDate: sanitizePlainText(String(safe.incidentDate || ''), { max: 20, multiline: false }),
    generalLocality: redactSensitiveText(safe.generalLocality || '', { max: 140, multiline: false }),
    officeName: redactSensitiveText(safe.officeName || '', { max: 140, multiline: false }),
    summaryNote: redactSensitiveText(safe.summaryNote || '', { max: 1000, multiline: true }),
    followUpNote: redactSensitiveText(safe.followUpNote || '', { max: 500, multiline: true }),
    privacyAcknowledged: Boolean(safe.privacyAcknowledged),
    savedAt: sanitizePlainText(String(safe.savedAt || ''), { max: 40, multiline: false }),
    provenanceTag: 'local_draft_unverified',
    redactedCount: detectedSensitive.length,
    detectedSensitive,
  };
}

/**
 * Ensures any rendered external source URL is strictly http/https with no creds or control chars.
 */
export function toSafeExternalUrl(url = '') {
  return safeHttpUrl(url);
}

/**
 * Strips query parameters and fragments before showing/exporting shareable source URLs.
 */
export function toShareableSourceUrl(url = '') {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

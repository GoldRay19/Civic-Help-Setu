/**
 * Privacy & data-minimization layer for #7323.
 *
 * Reuses Civic Help Setu's shared `minimizeForExternal` and `safeHttpUrl` / `safeTelHref`
 * helpers, plus extra scrubbing for financial/bank/UPI strings, worker health notes,
 * home addresses, and masked grievance reference numbers before anything hits localStorage
 * or clipboard/print output.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode values
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*[:=#-]?\s*\d{3,8}\b/gi, '[REDACTED_SECRET]'],
  // IFSC codes (e.g., SBIN0001234)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_BANK]'],
  // UPI handles (e.g., name@okaxis)
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl)\b/gi, '[REDACTED_UPI]'],
  // Bank account / card-like long digit runs (9-18 digits)
  [/(?<![\d])(?:\d[ -]?){9,18}(?![\d])/g, '[REDACTED_NUMBER]'],
  // Explicit health/medical symptom disclosures attached to a person
  [/\b(?:bp|blood\s*pressure|diabetes|pregnant|pregnancy|hiv|tb|asthma|hospitalized|hospitalised|prescription|diagnosis)\s*[:=-]?\s*[^\n.;,]{0,60}/gi, '[REDACTED_HEALTH]'],
  // House / flat / door address prefixes
  [/\b(?:house|h\.?\s*no\.?|flat|plot|door|quarter|qtr)\s*(?:no\.?|#)?\s*[:=-]?\s*[A-Za-z0-9/-]{1,20}(?:\s+[A-Za-z0-9/-]{1,20})?/gi, '[REDACTED_ADDRESS]'],
];

export function redactSensitiveText(input, { max = 2000 } = {}) {
  const cleaned = sanitizePlainText(input ?? '', { max });
  if (!cleaned) return '';
  let result = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result.trim();
}

export function maskTicketCode(raw) {
  const cleaned = sanitizePlainText(raw ?? '', { max: 40, multiline: false }).replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

export function detectSensitiveContent(input) {
  const raw = sanitizePlainText(input ?? '', { max: 2000 });
  if (!raw) return false;
  return redactSensitiveText(raw) !== raw;
}

export function validateOfficialHttpsUrl(raw) {
  if (raw === null || raw === undefined || raw === '') return '';
  const safe = safeHttpUrl(String(raw).trim());
  if (!safe || !safe.startsWith('https://')) return '';
  return safe;
}

export function validateEmergencyTelHref(raw) {
  return safeTelHref(String(raw ?? '').trim());
}

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

const EC_SENSITIVE_PATTERNS = [
  // Survey / Khasra / Gat / Plot / Khata numbers
  [
    /\b(?:survey|khasra|gat|khata|plot|dag|patta)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Za-z0-9/-]{1,24}\b/gi,
    '[REDACTED_PARCEL]',
  ],
  // PARIVESH / EC / ToR proposal numbers (e.g., IA/MH/IND/12345/2026 or SIA/KA/MIN/...)
  [/\b(?:S?IA)\/[A-Z]{2}\/[A-Z0-9]+\/[A-Za-z0-9/-]{3,32}\b/gi, '[REDACTED_PROPOSAL_ID]'],
  // Decimal latitude/longitude pairs (fallback in addition to dataMinimization.js)
  [/(?<![\d.])-?\d{1,2}\.\d{4,}\s*[,;\s]\s*-?\d{1,3}\.\d{4,}(?![\d.])/g, '[REDACTED_COORDS]'],
  // DMS coordinates (e.g., 19°04'33"N 72°52'39"E)
  [/\b\d{1,3}°\s*\d{1,2}['′]\s*(?:\d{1,2}(?:\.\d+)?["″]?)?\s*[NSEW]\b/gi, '[REDACTED_COORDS]'],
  // Indian bank IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers labeled in prose
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{8,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // OTP / PIN mentions
  [/\b(?:otp|pin|passcode)\s*(?:is|code)?\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Card-like 13-19 digit sequences
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

const DETECTION_PATTERNS = [
  { key: 'email', label: 'email address', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i },
  { key: 'phone', label: 'phone number', re: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { key: 'aadhaar', label: '12-digit ID / Aadhaar-like number', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { key: 'pan', label: 'PAN-like identifier', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { key: 'parcel', label: 'survey/khasra/plot number', re: /\b(?:survey|khasra|gat|khata|plot|dag|patta)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Za-z0-9/-]{1,24}\b/i },
  { key: 'coords', label: 'GPS coordinates', re: /(?<![\d.])-?\d{1,2}\.\d{4,}\s*[,;\s]\s*-?\d{1,3}\.\d{4,}(?![\d.])|\b\d{1,3}°\s*\d{1,2}['′]\s*(?:\d{1,2}(?:\.\d+)?["″]?)?\s*[NSEW]\b/i },
  { key: 'secret', label: 'token/credential', re: /\b(?:Bearer\s+[A-Za-z0-9._~+/=-]+|(?:api[_-]?key|access[_-]?token|password|secret)\s*[:=]\s*\S+)/i },
  { key: 'financial', label: 'bank/IFSC/UPI/card detail', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b|\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{8,18}\b/i },
];

/**
 * Strips markup/control chars and redacts personal, financial, credential, parcel,
 * proposal-ID, and exact-coordinate patterns so drafts stay privacy-safe.
 */
export function redactEcSensitiveText(input, { max = 2000, multiline = true } = {}) {
  const plain = sanitizePlainText(input, { max, multiline });
  if (!plain) return '';
  let out = minimizeForExternal(plain);
  for (const [re, token] of EC_SENSITIVE_PATTERNS) {
    out = out.replace(re, token);
  }
  return out;
}

/**
 * Detects potentially sensitive personal, parcel, coordinate, or credential details
 * before saving or exporting so users receive an explicit warning.
 */
export function detectSensitiveFindings(input) {
  if (typeof input !== 'string' || !input.trim()) return [];
  const findings = [];
  for (const item of DETECTION_PATTERNS) {
    if (item.re.test(input)) {
      findings.push(item.label);
    }
  }
  return findings;
}

/**
 * Masks any proposal/reference/acknowledgement code so only the last 4 alphanumeric
 * characters are retained in local storage or printable exports.
 */
export function maskReferenceCode(rawCode) {
  if (typeof rawCode !== 'string') return '';
  const cleaned = sanitizePlainText(rawCode, { max: 80, multiline: false }).replace(/\s+/g, '');
  if (!cleaned) return '';
  if (/^••••[A-Za-z0-9]{4}$/.test(cleaned) || cleaned === '••••') return cleaned;
  const alnum = cleaned.replace(/[^A-Za-z0-9]/g, '');
  if (alnum.length <= 4) return '••••';
  return `••••${alnum.slice(-4)}`;
}

/**
 * Neutralizes spreadsheet formula prefixes (CWE-1236) and safely quotes CSV cells.
 */
export function neutralizeCsvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  text = sanitizePlainText(text, { max: 2000, multiline: false });
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Returns a safe https/http URL or empty string. Only official HTTPS links should pass schema checks.
 */
export function safeExternalHref(rawUrl) {
  return safeHttpUrl(rawUrl);
}

export function safeHelplineHref(rawNumber) {
  return safeTelHref(rawNumber);
}

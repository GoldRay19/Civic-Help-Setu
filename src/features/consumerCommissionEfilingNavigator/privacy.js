/**
 * @file privacy.js
 * @description Privacy, data-minimization, reference-masking, credential-blocking,
 * and CSV formula-injection neutralization helpers for the Consumer Commission
 * E-Filing Readiness and Case Defect Rectification Navigator (#6077).
 *
 * Reuses shared redaction helpers from `src/utils/dataMinimization.js`.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';

const EXTRA_SECRET_PATTERNS = [
  // OTP / PIN / CVV / passcode labeled values
  [
    /\b(?:otp|one[\s-]?time[\s-]?password|pin|cvv|cvc|passcode|mpin|tpin|upi[\s-]?pin)\s*[:=#-]?\s*[A-Za-z0-9@#$%!&*_-]{3,}/gi,
    '[REDACTED_SECRET]',
  ],
  // IFSC code (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Payment card number (13 to 19 digits with optional single space/dash separators)
  [/(?<!\d)(?:\d[ -]?){13,18}\d(?!\d)/g, '[REDACTED_CARD]'],
  // Labeled bank account numbers (9 to 18 digits)
  [
    /\b(?:bank\s*)?(?:account|acct|a\/c)\s*(?:no\.?|number|#)?\s*[:=#-]?\s*\d{9,18}\b/gi,
    '[REDACTED_ACCOUNT]',
  ],
  // UPI handles (name@bankhandle)
  [
    /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl|apl|fbl|kotak|sbi|icici|hdfc|axisbank|barodampay|pnb|unionbank|jupiteraxis|sliceaxis|fam|postbank|airtel|jio)\b/gi,
    '[REDACTED_UPI]',
  ],
  // Full consumer commission case/diary/filing numbers
  [
    /\b(?:CC|SC|NC|RP|FA|EA|MA|DC|DCDRC|SCDRC|NCDRC|E-?DAAKHIL|EDK|EJAG)[/-][A-Z0-9/-]{4,24}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
];

const SENSITIVE_CHECKS = [
  {
    code: 'password_or_otp',
    label: 'password, OTP, PIN, or CVV',
    pattern:
      /\b(?:password|passphrase|passcode|otp|one[\s-]?time[\s-]?password|mpin|tpin|upi[\s-]?pin|cvv|cvc|pin\s*[:=#])/i,
  },
  {
    code: 'aadhaar',
    label: '12-digit Aadhaar-like number',
    pattern: /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/,
  },
  {
    code: 'pan',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
  },
  {
    code: 'voter_or_passport',
    label: 'Voter ID or passport-like number',
    pattern: /\b(?:[A-Z]{3}[0-9]{7}|[A-PR-WY][0-9]{7})\b/i,
  },
  {
    code: 'ifsc',
    label: 'bank IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  },
  {
    code: 'card_number',
    label: 'payment card-like number',
    pattern: /(?<!\d)(?:\d[ -]?){13,18}\d(?!\d)/,
  },
  {
    code: 'bank_account',
    label: 'bank account number',
    pattern: /\b(?:bank\s*)?(?:account|acct|a\/c)\s*(?:no\.?|number|#)?\s*[:=#-]?\s*\d{9,18}\b/i,
  },
  {
    code: 'upi',
    label: 'UPI handle',
    pattern:
      /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl|apl|fbl|kotak|sbi|icici|hdfc|axisbank|barodampay|pnb|unionbank|jupiteraxis|sliceaxis|fam|postbank|airtel|jio)\b/i,
  },
  {
    code: 'email',
    label: 'email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  },
  {
    code: 'phone',
    label: 'mobile phone number',
    pattern: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/,
  },
  {
    code: 'secret_token',
    label: 'access token or API key',
    pattern:
      /\b(?:eyJ[A-Za-z0-9_-]{6,}|Bearer\s+\S+|sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{16,})\b/,
  },
  {
    code: 'full_case_number',
    label: 'full commission case or diary number (enter last 4 characters only)',
    pattern:
      /\b(?:CC|SC|NC|RP|FA|EA|MA|DC|DCDRC|SCDRC|NCDRC|E-?DAAKHIL|EDK|EJAG)[/-][A-Z0-9/-]{4,24}\b/i,
  },
];

const DISALLOWED_LOG_KEYS = new Set([
  'password',
  'otp',
  'pin',
  'cvv',
  'token',
  'secret',
  'aadhaar',
  'pan',
  'passport',
  'bankAccount',
  'cardNumber',
  'ifsc',
  'upi',
  'email',
  'phone',
  'fullCaseNumber',
  'rawReference',
]);

/**
 * Redacts credentials, personal identity numbers, banking data, contact details,
 * and full consumer case references from free text.
 */
export function redactText(value = '') {
  if (value === null || value === undefined) return '';
  let out = String(value);
  for (const [pattern, replacement] of EXTRA_SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return minimizeForExternal(out);
}

/**
 * Detects disallowed sensitive values in user-entered fields before saving.
 * Returns an array of `{ code, label }`.
 */
export function detectSensitiveInput(value = '') {
  if (value === null || value === undefined) return [];
  const text = String(value);
  if (!text.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_CHECKS) {
    if (rule.pattern.test(text)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return findings;
}

/**
 * Masks any diary/filing/defect reference down to the last 4 alphanumeric characters.
 * Short values (< 6 alphanumeric chars) are completely masked to avoid revealing OTPs or PINs.
 */
export function maskReference(raw = '') {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (/^••••[A-Za-z0-9]{4}$/.test(trimmed)) {
    return `••••${trimmed.slice(-4).toUpperCase()}`;
  }
  const cleaned = trimmed.replace(/[^A-Za-z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.length < 6) return '••••';
  return `••••${cleaned.slice(-4).toUpperCase()}`;
}

/**
 * Strips query strings and fragments from URLs before logging/exporting,
 * allowing only https:// or http:// links.
 */
export function sanitizeUrl(url = '') {
  const stripped = stripUrlForSharing(String(url ?? '').trim());
  if (!stripped) return '';
  try {
    const parsed = new URL(stripped);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return stripped;
  } catch {
    return '';
  }
}

/**
 * Recursively redacts audit-log payloads and removes forbidden credential keys.
 */
export function sanitizeForLog(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item));
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      if (DISALLOWED_LOG_KEYS.has(key)) {
        clean[key] = '[REDACTED_FIELD]';
      } else {
        clean[key] = sanitizeForLog(entry);
      }
    }
    return clean;
  }
  return redactText(String(value));
}

/**
 * Produces a redacted, RFC-4180 CSV cell safe against spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, `\t`, `\r`).
 */
export function csvEscape(value = '') {
  let safe = redactText(value).replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Creates an immutable, redacted audit-log entry.
 */
export function createAuditEntry({
  id,
  timestamp,
  actorRole,
  action,
  targetType,
  targetId,
  summary,
  note = '',
}) {
  return Object.freeze({
    id: String(id || `audit-${Date.now()}`),
    timestamp: String(timestamp || new Date().toISOString()),
    actorRole: actorRole === 'reviewer' ? 'reviewer' : 'resident',
    action: redactText(action).slice(0, 80),
    targetType: redactText(targetType).slice(0, 40),
    targetId: redactText(targetId).slice(0, 64),
    summary: redactText(summary).slice(0, 240),
    note: redactText(note).slice(0, 300),
  });
}

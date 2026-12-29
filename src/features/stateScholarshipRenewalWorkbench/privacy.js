/**
 * @file privacy.js
 * @description Privacy-by-default PII detection, redaction, masked-reference
 * validation, HTTPS-only official URL guard, and CSV formula neutralization
 * for Issue #6440 (State Scholarship Renewal, Attendance Exception and
 * Institution Verification Workbench).
 */

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in', '.org.in', '.ac.in', '.edu.in'];

const REDACTION_PATTERNS = [
  {
    type: 'password_or_credential',
    label: 'Password / PIN / credential',
    regex:
      /\b(?:password|passwd|pwd|passcode|login\s*pin|mpin|tpin|upi\s*pin|atm\s*pin|cvv|cvc)\s*[:=-]?\s*\S+/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    type: 'otp_or_code',
    label: 'OTP / verification code',
    regex: /\b(?:otp|one[\s-]*time[\s-]*password|verification\s*code)\s*[:=-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED-OTP]',
  },
  {
    type: 'upi_id',
    label: 'UPI ID',
    regex:
      /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl|sbi|hdfcbank|icici|kotak|apl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'bank_account_labeled',
    label: 'Bank account number',
    regex:
      /\b(?:a\/c|acct|account(?:\s*(?:no|num|number))?)\s*[:#=-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    type: 'card_number',
    label: 'Payment card number',
    regex: /\b(?:\d[ -]?){13,19}\b/g,
    replacement: '[REDACTED-CARD]',
  },
  {
    type: 'otr_or_aadhaar_12_14',
    label: '12–14 digit ID / Aadhaar / OTR number',
    regex: /\b(?:\d{4}[\s-]?\d{4}[\s-]?\d{4}|\d{14})\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    type: 'phone_number',
    label: 'Mobile / phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'long_numeric_id',
    label: 'Long numeric bank or application ID',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    type: 'identity_doc',
    label: 'Identity document number',
    regex: /\b(?:epic|passport|dl|ration|voter)\s*(?:no|num|number|#|:)?\s*[A-Z0-9/-]{6,20}\b/gi,
    replacement: '[REDACTED-DOC-ID]',
  },
];

/**
 * Scans free-form user input and replaces sensitive identifiers with placeholders.
 * Never echoes raw matched values in findings metadata.
 */
export function scanAndRedactSensitiveText(input) {
  const original = String(input ?? '');
  let redactedText = original;
  const findings = [];

  for (const rule of REDACTION_PATTERNS) {
    const matches = redactedText.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        count: matches.length,
      });
      redactedText = redactedText.replace(rule.regex, rule.replacement);
    }
  }

  return {
    redactedText,
    hadSensitiveData: findings.length > 0,
    findings,
    redactedCount: findings.reduce((sum, item) => sum + item.count, 0),
  };
}

/**
 * Validates that a user-supplied case/application reference is safe and masked.
 * Rejects raw PII and caps length to reduce accidental data exposure.
 */
export function validateMaskedReference(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return { valid: true, sanitized: '', reason: '', findings: [] };
  }
  if (trimmed.length > 48) {
    return {
      valid: false,
      sanitized: trimmed.slice(0, 48),
      reason: 'Use a short masked reference alias (maximum 48 characters), not a full application record.',
      findings: [],
    };
  }
  const scan = scanAndRedactSensitiveText(trimmed);
  if (scan.hadSensitiveData) {
    const labels = scan.findings.map((f) => f.label).join(', ');
    return {
      valid: false,
      sanitized: scan.redactedText,
      reason: `Possible sensitive identifier detected (${labels}). Replace with a masked alias such as REF-XXXX-104.`,
      findings: scan.findings,
    };
  }
  return { valid: true, sanitized: trimmed, reason: '', findings: [] };
}

/**
 * Validates that a URL is HTTPS and optionally checks whether its hostname
 * matches an official Indian public-sector / education domain suffix.
 */
export function checkSafeHttpsUrl(rawUrl, { requireOfficialDomain = false } = {}) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { valid: false, safeUrl: '', isOfficialDomain: false, reason: 'URL is empty.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, safeUrl: '', isOfficialDomain: false, reason: 'URL format is invalid.' };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      safeUrl: '',
      isOfficialDomain: false,
      reason: 'Only HTTPS URLs are permitted.',
    };
  }
  if (parsed.username || parsed.password) {
    return {
      valid: false,
      safeUrl: '',
      isOfficialDomain: false,
      reason: 'Embedded credentials in URLs are not permitted.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  const isOfficialDomain = OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) || host === suffix.slice(1)
  );
  if (requireOfficialDomain && !isOfficialDomain) {
    return {
      valid: false,
      safeUrl: parsed.href,
      isOfficialDomain: false,
      reason: 'Hostname is not a recognized Indian government/official domain suffix (.gov.in, .nic.in, .org.in, .ac.in, .edu.in).',
    };
  }
  return { valid: true, safeUrl: parsed.href, isOfficialDomain, reason: '' };
}

/**
 * Neutralizes spreadsheet formula injection prefixes before CSV quoting.
 */
export function csvCell(value) {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Produces a redacted log-safe payload so sensitive user inputs are never logged.
 */
export function redactForLog(payload) {
  if (payload == null) return payload;
  if (typeof payload === 'string') {
    return scanAndRedactSensitiveText(payload).redactedText;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => redactForLog(item));
  }
  if (typeof payload === 'object') {
    const out = {};
    for (const [key, value] of Object.entries(payload)) {
      if (/(password|otp|pin|aadhaar|account|secret|token|phone|email|pan)/i.test(key)) {
        out[key] = '[REDACTED-FIELD]';
      } else {
        out[key] = redactForLog(value);
      }
    }
    return out;
  }
  return payload;
}

/**
 * Sanitizes a user draft field before storing in browser memory / localStorage.
 */
export function sanitizeUserNote(value, maxLength = 500) {
  const clipped = String(value ?? '').slice(0, maxLength);
  return scanAndRedactSensitiveText(clipped);
}

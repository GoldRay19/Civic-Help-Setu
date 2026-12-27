/**
 * @file privacy.js
 * @description Privacy, URL allowlisting, unsafe legal-determination / POSH-misrouting
 * claim scanning, and CWE-1236-safe CSV helpers for Issue #3300: Maternity Benefit Claim
 * and Employer-Compliance Preparation Guide.
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const SENSITIVE_PATTERNS = [
  {
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    label: 'Indian mobile number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|axl|paytm|upi)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    label: 'Bank account number (9–18 digits)',
    regex: /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-BANK-ACCOUNT]',
  },
  {
    label: 'Hospital / Clinical Record ID (UHID / MRN / IP No)',
    regex: /\b(?:uhid|mrn|ip\s*no\.?|patient\s*id)\s*(?::|#|=)?\s*[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED-MEDICAL-ID]',
  },
  {
    label: 'OTP / Password / Credential token',
    regex: /\b(?:otp|password|passcode|pin|secret|token)\s*(?:is|:|=)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
];

const UNSAFE_CLAIM_PATTERNS = [
  {
    reason:
      'Remove final legal eligibility declarations (e.g., "legally eligible for sure" or "final legal determination"); state only factual dates and ask the employer or competent authority for written confirmation.',
    regex:
      /\b(?:final\s+legal\s+(?:determination|eligibility|verdict)|legally\s+eligible\s+(?:for\s+sure|beyond\s+doubt)|binding\s+eligibility\s+decision)\b/i,
  },
  {
    reason:
      'Remove guaranteed-payout or guaranteed-approval claims; official payouts and orders are determined only by the employer, ESIC, Labour Authority, or Tribunal.',
    regex:
      /\b(?:guarantee(?:s|d)?\s+(?:maternity\s+)?(?:payout|benefit|approval|leave|reinstatement|order)|100%\s+(?:guaranteed|approved)\s+(?:claim|payout))\b/i,
  },
  {
    reason:
      'Remove claims that Civic Help Setu files or adjudicates claims on your behalf; this tool generates private preparation drafts only.',
    regex: /\bcivic\s*help\s*setu\s+(?:files|submits|approves|orders|adjudicates|certifies)\b/i,
  },
  {
    reason:
      'Do not route standalone maternity-benefit claims through POSH Internal Committee / Local Committee / SHe-Box; keep sexual-harassment redressal and maternity-benefit claims on separate tracks.',
    regex:
      /\b(?:file|submit|escalate)\s+(?:this\s+)?maternity[\s-]?(?:benefit|leave|bonus)\s+(?:claim|dispute)\s+(?:to|with|before)\s+(?:the\s+)?(?:posh|internal\s+committee|local\s+committee|she[\s-]?box)\b/i,
  },
];

/**
 * Verifies that a URL uses strict HTTPS and belongs to an allowlisted official authority host.
 * @param {string | null | undefined} url
 * @returns {boolean}
 */
export function isSafeAuthorityUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_AUTHORITY_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

/**
 * Redacts PII, bank identifiers, clinical IDs, and secrets from user-supplied text.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let output = text;
  for (const { regex, replacement } of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    output = output.replace(regex, replacement);
  }
  return output;
}

/**
 * Scans text for accidental PII, clinical IDs, or secrets before local saving or export.
 * @param {string | null | undefined} text
 * @returns {{ hasSensitiveData: boolean, matches: string[] }}
 */
export function scanSensitiveInput(text) {
  if (typeof text !== 'string' || !text) {
    return { hasSensitiveData: false, matches: [] };
  }
  const matches = [];
  for (const { label, regex } of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(text)) {
      matches.push(label);
    }
  }
  return { hasSensitiveData: matches.length > 0, matches };
}

/**
 * Rejects text containing final legal eligibility determinations, guaranteed outcome
 * promises, or POSH-misrouting instructions.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  for (const { reason, regex } of UNSAFE_CLAIM_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(text)) {
      reasons.push(reason);
    }
  }
  return { hasUnsafeClaim: reasons.length > 0, reasons };
}

/**
 * Neutralizes CSV cells against spreadsheet formula injection (CWE-1236) and redacts PII.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const cleaned = redactSensitiveText(str).replace(/\r\n|\r|\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

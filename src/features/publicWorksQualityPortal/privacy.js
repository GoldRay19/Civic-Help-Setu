/**
 * @file privacy.js
 * @description Privacy protection, protected procurement redaction, safe URL validation,
 * and CSV formula-injection neutralization for the Public Works Quality Test Report
 * and Defect Rectification Disclosure Portal (#6228).
 */

export const SAFE_URL_PROTOCOLS = new Set(['https:', 'http:']);

/**
 * Keys that represent protected procurement details or personal/confidential records
 * and must never appear in public-facing views or downloadable exports.
 */
export const PROTECTED_FIELD_KEYS = new Set([
  'bidBreakdown',
  'unitRates',
  'financialBidAmount',
  'tenderReservePrice',
  'bankGuaranteeRef',
  'securityDepositDetails',
  'evaluationNotes',
  'evaluationScoreBreakdown',
  'committeeMembers',
  'internalNegotiationLog',
  'proprietaryMixFormula',
  'contractorTaxId',
  'personalContact',
  'privatePhone',
  'privateEmail',
  'contactPhone',
  'contactEmail',
  'aadhaarNumber',
  'panNumber',
  'bankAccountNumber',
  'ifscCode',
  'inspectorPersonalName',
]);

const SENSITIVE_PATTERNS = [
  {
    type: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    type: 'bank_account',
    regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|number)?\s*(?:#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    type: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    type: 'phone',
    regex: /\b(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
];

/**
 * Validates that an external link uses an explicit http: or https: scheme.
 * Returns normalized URL string or null when unsafe or malformed.
 */
export function sanitizeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Redacts personal identifiers (email, phone, Aadhaar, PAN, IFSC, labeled bank accounts)
 * from free-text input such as user-authored information request drafts.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return { redacted: '', findings: [], hasRedactions: false };
  }

  let redacted = input;
  const findings = [];

  for (const rule of SENSITIVE_PATTERNS) {
    const matches = redacted.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ type: rule.type, count: matches.length });
      redacted = redacted.replace(rule.regex, rule.replacement);
    }
  }

  return {
    redacted,
    findings,
    hasRedactions: findings.length > 0,
  };
}

/**
 * Recursively strips protected procurement and personal keys from a record object.
 * Returns `{ record, redactedFields }` so callers can audit what was removed without
 * exposing the underlying protected values.
 */
export function stripProtectedFields(value, parentPath = '') {
  const redactedFields = [];

  const clean = (node, path) => {
    if (Array.isArray(node)) {
      return node.map((item, idx) => clean(item, `${path}[${idx}]`));
    }
    if (node === null || typeof node !== 'object') {
      return node;
    }
    const output = {};
    for (const [key, val] of Object.entries(node)) {
      const nextPath = path ? `${path}.${key}` : key;
      if (PROTECTED_FIELD_KEYS.has(key)) {
        redactedFields.push(nextPath);
        continue;
      }
      output[key] = clean(val, nextPath);
    }
    return output;
  };

  return {
    record: clean(value, parentPath),
    redactedFields,
  };
}

/**
 * Safely escapes a single CSV cell per RFC-4180 and neutralizes spreadsheet
 * formula injection prefixes (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Builds a complete CSV document string with optional neutral comment/disclaimer lines.
 */
export function buildCsvDocument(headers, rows, preambleLines = []) {
  const lines = [];
  for (const line of preambleLines) {
    lines.push(escapeCsvCell(line));
  }
  lines.push(headers.map((h) => escapeCsvCell(h)).join(','));
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return lines.join('\r\n');
}

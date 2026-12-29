/**
 * @file privacy.js
 * @description PII detection, redaction, reference masking, CSV formula-injection
 * neutralization, safe HTTPS link guard, and out-of-scope claim assertions (#6447).
 */

import { isSafeOfficialGovUrl } from './schema.js';

export { isSafeOfficialGovUrl };

const PII_PATTERNS = Object.freeze([
  {
    name: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    name: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    name: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    name: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'phone',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'gps',
    regex: /\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g,
    replacement: '[REDACTED_COORDS]',
  },
  {
    name: 'labeled_account_or_plot',
    regex:
      /\b(account|a\/c|acct|khasra|khata|gat|survey\s*no\.?|farmer\s*id|ration\s*card|bank\s+(?:account|a\/c|acct|no\.?|number))\s*(?:no\.?|number|#|:)?\s*[:=-]?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,}\b/gi,
    replacement: '$1 [REDACTED_ID]',
  },
]);

const FORBIDDEN_CLAIM_PATTERNS = Object.freeze([
  /\bwe\s+have\s+submitted\s+your\s+(complaint|application|grievance)\b/i,
  /\bofficially\s+submitted\s+to\s+(the\s+)?(government|department|irrigation)\b/i,
  /\blegal\s+water\s+entitlement\s+verified\b/i,
  /\beligibility\s+officially\s+verified\b/i,
  /\bwater\s+delivery\s+guaranteed\b/i,
  /\blive\s+telemetry\s+connected\b/i,
]);

export function detectSensitiveKinds(text) {
  if (typeof text !== 'string' || !text) return [];
  const hits = [];
  for (const rule of PII_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(text)) hits.push(rule.name);
  }
  return hits;
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string') {
    return { sanitized: '', redactedCount: 0, redactedKinds: [] };
  }
  let sanitized = text;
  let redactedCount = 0;
  const redactedKinds = new Set();

  for (const rule of PII_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    sanitized = sanitized.replace(matcher, (...args) => {
      redactedCount += 1;
      redactedKinds.add(rule.name);
      if (rule.replacement.includes('$1') && typeof args[1] === 'string') {
        return rule.replacement.replace('$1', args[1]);
      }
      return rule.replacement;
    });
  }

  return {
    sanitized: sanitized.replace(/\s{2,}/g, ' ').trim(),
    redactedCount,
    redactedKinds: Array.from(redactedKinds),
  };
}

export function maskReferenceId(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const cleaned = rawRef.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('[MASKED_REF:')) return cleaned;
  if (/^SYNTH-[A-Z0-9-]+$/i.test(cleaned)) return cleaned.toUpperCase();

  const alnum = cleaned.replace(/[^A-Za-z0-9]/g, '');
  if (alnum.length <= 3) return '[MASKED_REF:***]';
  const tail = alnum.slice(-3).toUpperCase();
  return `[MASKED_REF:**${tail}]`;
}

export function sanitizeComplaintForStorage(entry) {
  const safeSummary = redactSensitiveText(entry.summary || '');
  const safeCommandArea = redactSensitiveText(entry.commandAreaLabel || '');
  const safeOutlet = redactSensitiveText(entry.outletRef || '');
  const safeDistrict = redactSensitiveText(entry.district || '');
  const safeReceipt = entry.receiptRef ? maskReferenceId(entry.receiptRef) : '';
  const combinedKinds = Array.from(
    new Set([
      ...safeSummary.redactedKinds,
      ...safeCommandArea.redactedKinds,
      ...safeOutlet.redactedKinds,
      ...safeDistrict.redactedKinds,
    ])
  );
  const redactedCount =
    safeSummary.redactedCount +
    safeCommandArea.redactedCount +
    safeOutlet.redactedCount +
    safeDistrict.redactedCount;

  return {
    sanitizedEntry: {
      ...entry,
      commandAreaLabel: safeCommandArea.sanitized,
      outletRef: safeOutlet.sanitized,
      district: safeDistrict.sanitized,
      summary: safeSummary.sanitized,
      receiptRef: safeReceipt,
    },
    redactedCount,
    redactedKinds: combinedKinds,
  };
}

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const trimmedLeading = raw.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedLeading)
    ? `'${trimmedLeading}`
    : trimmedLeading;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function assertNoForbiddenClaims(text) {
  if (typeof text !== 'string') return { ok: true, violations: [] };
  const violations = FORBIDDEN_CLAIM_PATTERNS.filter((pattern) => pattern.test(text)).map((p) =>
    p.toString()
  );
  return { ok: violations.length === 0, violations };
}

export function getSafeHref(source) {
  if (!source || source.dataStatus === 'unavailable') return '';
  return isSafeOfficialGovUrl(source.url) ? source.url.trim() : '';
}

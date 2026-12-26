/**
 * @file privacy.js
 * @description Data-minimization, sensitive-pattern detection, redaction, and safe summary
 * export utilities for the LPG Delivery Exception & Subsidy Status Troubleshooting Guide (#6126).
 *
 * Explicitly guards against storing or logging:
 * - Passwords, OTPs, DAC delivery codes, PINs
 * - Full Aadhaar numbers (12 digits), PAN numbers
 * - 17-digit LPG IDs / long consumer account numbers
 * - Bank account numbers, IFSC codes, UPI IDs
 * - Personal 10-digit Indian mobile numbers (while preserving published official helplines)
 * - Personal email addresses
 */

import { TRUSTED_HELPLINE_NUMBERS } from './catalog.js';

const NORMALIZED_HELPLINES = new Set(
  TRUSTED_HELPLINE_NUMBERS.map((n) => String(n).replace(/[\s-]/g, ''))
);

function isTrustedHelpline(rawMatch) {
  const digits = String(rawMatch).replace(/\D/g, '');
  if (!digits) return false;
  return NORMALIZED_HELPLINES.has(digits);
}

const REDACTION_RULES = [
  {
    type: 'credential_or_otp',
    label: 'Password / OTP / DAC / PIN',
    pattern: /\b(otp|dac|pin|password|passcode|mpin|cvv)\s*(?:is|=|:|-|\s)\s*[A-Za-z0-9@#$_*!-]{3,16}\b/gi,
    replace: (match, keyword) => `${keyword}: [REDACTED]`,
  },
  {
    type: 'pan',
    label: 'PAN number',
    pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g,
    replace: () => '[REDACTED-PAN]',
  },
  {
    type: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replace: () => '[REDACTED-IFSC]',
  },
  {
    type: 'upi',
    label: 'UPI ID',
    pattern: /\b[a-zA-Z0-9._-]{2,64}@(?:upi|ybl|ibl|okhdfcbank|okaxis|okicici|oksbi|paytm|axl|apl|fbl|kotak|sbi|hdfc|icici)\b/gi,
    replace: () => '[REDACTED-UPI]',
  },
  {
    type: 'email',
    label: 'Email address',
    pattern: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    replace: () => '[REDACTED-EMAIL]',
  },
  {
    type: 'lpg_id',
    label: '17-digit LPG ID / long account number',
    pattern: /\b\d(?:[\s-]?\d){16,17}\b/g,
    replace: (match) => (isTrustedHelpline(match) ? match : '[REDACTED-LPG-ID]'),
  },
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replace: (match) => (isTrustedHelpline(match) ? match : '[REDACTED-AADHAAR]'),
  },
  {
    type: 'bank_account',
    label: 'Bank/consumer numeric ID (11–16 digits)',
    pattern: /\b\d{11,16}\b/g,
    replace: (match) => (isTrustedHelpline(match) ? match : '[REDACTED-ACCOUNT]'),
  },
  {
    type: 'mobile',
    label: 'Personal phone number',
    pattern: /\b(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replace: (match) => (isTrustedHelpline(match) ? match : '[REDACTED-PHONE]'),
  },
];

/**
 * Redacts sensitive personal data from free-form text without stripping published official helplines.
 */
export function sanitizeUserInput(value) {
  if (value === null || value === undefined) {
    return { sanitized: '', redactedCount: 0, detectedTypes: [] };
  }
  let text = String(value);
  let redactedCount = 0;
  const detectedTypes = new Set();

  for (const rule of REDACTION_RULES) {
    rule.pattern.lastIndex = 0;
    text = text.replace(rule.pattern, (...args) => {
      const match = args[0];
      const replacement = rule.replace(...args);
      if (replacement !== match) {
        redactedCount += 1;
        detectedTypes.add(rule.type);
      }
      return replacement;
    });
  }

  return {
    sanitized: text,
    redactedCount,
    detectedTypes: Array.from(detectedTypes),
  };
}

/**
 * Recursively scans a draft or fixture object to confirm no unredacted sensitive data remains.
 */
export function scanObjectForSensitiveData(value, path = 'root', findings = []) {
  if (typeof value === 'string') {
    const result = sanitizeUserInput(value);
    if (result.redactedCount > 0) {
      findings.push({
        path,
        detectedTypes: result.detectedTypes,
        count: result.redactedCount,
      });
    }
    return findings;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      scanObjectForSensitiveData(item, `${path}[${index}]`, findings);
    });
    return findings;
  }

  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      scanObjectForSensitiveData(entry, `${path}.${key}`, findings);
    }
  }

  return findings;
}

/**
 * Deeply redacts all string leaves of a plain JSON-serializable object before saving or exporting.
 */
export function redactObjectStrings(value) {
  if (typeof value === 'string') return sanitizeUserInput(value).sanitized;
  if (Array.isArray(value)) return value.map((item) => redactObjectStrings(item));
  if (value && typeof value === 'object') {
    const next = {};
    for (const [key, entry] of Object.entries(value)) {
      next[key] = redactObjectStrings(entry);
    }
    return next;
  }
  return value;
}

/**
 * Ensures an external URL uses safe https:// (or empty string if unavailable).
 */
export function sanitizeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Builds a plain-text, privacy-safe printable/copyable summary.
 * Explicitly separates published source guidance from user-entered notes.
 */
export function buildSafePrintableSummary({
  categoryLabel = 'LPG troubleshooting',
  agencyLabel = 'Not specified',
  jurisdictionLabel = 'National / check locally',
  completedSteps = [],
  totalSteps = 0,
  evidenceItems = [],
  chronology = [],
  officialSources = [],
  generatedAt = new Date().toISOString().slice(0, 10),
} = {}) {
  const lines = [
    'CIVIC HELP SETU — LPG DELIVERY & SUBSIDY TROUBLESHOOTING SUMMARY',
    `Generated locally on: ${generatedAt}`,
    'NOTICE: Independent civic-information summary. NOT an official government record, decision, or complaint submission.',
    '',
    `Issue category: ${sanitizeUserInput(categoryLabel).sanitized}`,
    `Oil marketing company (user selected): ${sanitizeUserInput(agencyLabel).sanitized}`,
    `Jurisdiction scope viewed: ${sanitizeUserInput(jurisdictionLabel).sanitized}`,
    `Checklist progress: ${completedSteps.length}/${totalSteps} steps completed`,
    '',
    '--- COMPLETED STEPS ---',
  ];

  if (completedSteps.length === 0) {
    lines.push('None marked completed yet.');
  } else {
    completedSteps.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${sanitizeUserInput(step).sanitized}`);
    });
  }

  lines.push('', '--- EVIDENCE READINESS CHECKLIST ---');
  if (evidenceItems.length === 0) {
    lines.push('No evidence items listed.');
  } else {
    evidenceItems.forEach((item) => {
      const marker = item.checked ? '[x]' : '[ ]';
      const req = item.required ? 'Required' : 'Optional';
      lines.push(`${marker} (${req}) ${sanitizeUserInput(item.label).sanitized}`);
    });
  }

  lines.push('', '--- USER-ENTERED CHRONOLOGY (NOT OFFICIAL CASE STATUS) ---');
  if (chronology.length === 0) {
    lines.push('No user-entered notes recorded.');
  } else {
    chronology.forEach((entry, idx) => {
      const dateText = entry.date ? sanitizeUserInput(entry.date).sanitized : 'Date not provided';
      const noteText = sanitizeUserInput(entry.note).sanitized;
      lines.push(`${idx + 1}. [${dateText}] (User-entered note — NOT official status) ${noteText}`);
    });
  }

  lines.push('', '--- REFERENCED SOURCE RECORDS (VERIFY DIRECTLY WITH AUTHORITY) ---');
  if (officialSources.length === 0) {
    lines.push('No source records attached.');
  } else {
    officialSources.forEach((src) => {
      const safeUrl = sanitizeExternalUrl(src.sourceUrl) || 'URL unavailable / not yet verified';
      const verified = src.lastVerifiedAt || 'Not verified';
      lines.push(
        `- ${sanitizeUserInput(src.title).sanitized} | ${sanitizeUserInput(src.jurisdictionLabel || src.jurisdiction).sanitized} | Status: ${src.verificationStatus} | Last verified: ${verified} | Source: ${safeUrl}`
      );
    });
  }

  lines.push(
    '',
    'PRIVACY REMINDER: Do not write passwords, OTPs, DAC delivery codes, Aadhaar/PAN, LPG IDs, or bank credentials on this printout.',
    'EMERGENCY: For a suspected gas leak, call 1906 or 112 immediately.'
  );

  return lines.join('\n');
}

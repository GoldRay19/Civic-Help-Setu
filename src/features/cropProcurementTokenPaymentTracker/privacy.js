/**
 * @file privacy.js
 * @description Client-side PII detection and masking for local procurement records (Issue #7815).
 */

import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';

const PII_RULES = [
  {
    type: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[AADHAAR-REDACTED]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[PAN-REDACTED]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[IFSC-REDACTED]',
  },
  {
    type: 'mobile',
    regex: /\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g,
    replacement: '[MOBILE-REDACTED]',
  },
  {
    type: 'bank_account',
    regex: /\b\d{9,18}\b/g,
    replacement: '[ACCOUNT-REDACTED]',
  },
];

export function detectAndMaskPII(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { masked: '', findings: [] };
  }
  let masked = input.trim();
  const findings = [];

  for (const rule of PII_RULES) {
    const matches = masked.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push(rule.type);
      masked = masked.replace(rule.regex, rule.replacement);
    }
  }

  return { masked, findings };
}

export function maskReferenceId(raw) {
  if (typeof raw !== 'string') return 'REF-NONE';
  const cleaned = raw.replace(/[^A-Za-z0-9]/g, '');
  if (!cleaned) return 'REF-NONE';
  if (cleaned.length <= 4) return `****${cleaned}`;
  return `****${cleaned.slice(-4)}`;
}

let entryCounter = 0;

export function buildLocalLogEntry({
  referenceId = '',
  stage = 'token',
  status = 'recorded',
  note = '',
  recordedAt = DEFAULT_REFERENCE_DATE,
} = {}) {
  entryCounter += 1;
  const dateStr = isValidIsoDate(recordedAt) ? recordedAt : DEFAULT_REFERENCE_DATE;
  const { masked: maskedNote, findings } = detectAndMaskPII(note);
  const safeStage = typeof stage === 'string' && stage.trim() ? stage.trim().slice(0, 40) : 'token';
  const safeStatus = typeof status === 'string' && status.trim() ? status.trim().slice(0, 40) : 'recorded';

  return {
    id: `proc-${dateStr}-${entryCounter}`,
    recordedAt: dateStr,
    stage: safeStage,
    maskedRef: maskReferenceId(referenceId),
    status: safeStatus,
    note: maskedNote.slice(0, 400),
    redactionsApplied: findings,
  };
}

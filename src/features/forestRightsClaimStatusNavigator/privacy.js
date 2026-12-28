/**
 * @file privacy.js
 * @description Privacy and community-safety protections for the Forest Rights Claim Status
 * and Gram Sabha Documentation Navigator (#6954).
 *
 * Safeguards:
 * - Zero file uploads and zero server transmission
 * - Detects and redacts Aadhaar, PAN, Voter ID, phone, email, IFSC, UPI,
 *   GPS coordinates, compartment/beat/khasra/survey numbers, sacred-site cues,
 *   and claimant name cues
 * - Masks claim/receipt reference codes for safe display and export
 * - Neutralizes spreadsheet formula injection in CSV exports
 */

import { MAX_NOTE_LENGTH, MAX_REF_LENGTH } from './schema.js';

const SENSITIVE_PATTERNS = [
  {
    id: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    id: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    id: 'voter_id',
    label: 'Voter ID-like code',
    regex: /\b[A-Z]{3}\d{7}\b/g,
    replacement: '[REDACTED-VOTER-ID]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    id: 'ifsc',
    label: 'Bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    id: 'upi',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    id: 'gps',
    label: 'GPS coordinates',
    regex: /\b-?(?:[0-8]?\d(?:\.\d{3,})|90(?:\.0{3,}))\s*[,°]\s*(?:N|S)?\s*-?(?:1[0-7]\d(?:\.\d{3,})|[0-9]?\d(?:\.\d{3,})|180(?:\.0{3,}))(?:\s*[EW])?\b/gi,
    replacement: '[REDACTED-COORDINATES]',
  },
  {
    id: 'forest_location_ref',
    label: 'Compartment, beat, khasra, or survey number',
    regex: /\b(?:compartment|comp\.?|beat|khasra|survey|plot)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9/-]{2,16}\b/gi,
    replacement: '[REDACTED-LOCATION-REF]',
  },
  {
    id: 'sacred_site',
    label: 'Sacred or ecologically sensitive site cue',
    regex: /\b(?:sacred\s+grove|devrai|burial\s+site|nesting\s+site|den\s+site)\b/gi,
    replacement: '[REDACTED-SENSITIVE-SITE]',
  },
  {
    id: 'name_cue',
    label: 'Possible personal or claimant name cue',
    regex: /\b(?:[Cc]laimant|[Aa]pplicant|[Ss]\/[Oo]|[Ww]\/[Oo]|[Dd]\/[Oo]|[Ss]hri|[Ss]mt\.?|[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?)\s*[:.]?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g,
    replacement: '[REDACTED-NAME]',
  },
];

/**
 * Detects potential sensitive personal or community-safety identifiers without
 * echoing raw sensitive values back in warnings.
 *
 * @param {string} text
 * @returns {Array<{ id: string, label: string, count: number }>}
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || text.length === 0) return [];
  const findings = [];
  for (const pattern of SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      findings.push({
        id: pattern.id,
        label: pattern.label,
        count: matches.length,
      });
    }
  }
  return findings;
}

/**
 * Redacts detected sensitive patterns from free text and enforces a length cap.
 *
 * @param {string} text
 * @param {number} maxLen
 * @returns {string}
 */
export function redactSensitiveText(text, maxLen = MAX_NOTE_LENGTH) {
  if (typeof text !== 'string') return '';
  let cleaned = text.slice(0, maxLen);
  for (const pattern of SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    cleaned = cleaned.replace(regex, pattern.replacement);
  }
  return cleaned;
}

/**
 * Masks an acknowledgement or claim reference code so only the last 3 characters
 * remain visible (e.g. "FRA-2026-00491" -> "**********491").
 *
 * @param {string} rawCode
 * @returns {string}
 */
export function maskReferenceCode(rawCode) {
  if (typeof rawCode !== 'string') return '';
  const trimmed = rawCode.trim().slice(0, MAX_REF_LENGTH);
  if (!trimmed) return '';
  if (trimmed.length <= 4) {
    return '*'.repeat(Math.max(1, trimmed.length - 1)) + trimmed.slice(-1);
  }
  const keep = 3;
  return '*'.repeat(trimmed.length - keep) + trimmed.slice(-keep);
}

/**
 * Safely encodes a CSV cell and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, CR).
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Sanitizes a free-text note prior to local persistence by trimming length and
 * redacting personal or community-sensitive identifiers.
 *
 * @param {string} text
 * @returns {{ value: string, redactedCount: number, findings: Array<{ id: string, label: string, count: number }> }}
 */
export function sanitizeForStorage(text) {
  const raw = typeof text === 'string' ? text.slice(0, MAX_NOTE_LENGTH) : '';
  const findings = detectSensitiveData(raw);
  const value = redactSensitiveText(raw, MAX_NOTE_LENGTH);
  const redactedCount = findings.reduce((sum, f) => sum + f.count, 0);
  return { value, redactedCount, findings };
}

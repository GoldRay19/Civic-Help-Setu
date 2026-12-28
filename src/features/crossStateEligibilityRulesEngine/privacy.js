/**
 * @file privacy.js
 * @description Data-minimization and sensitive-data detection/redaction helpers
 * for the Cross-State Civic Service Eligibility Rules and Jurisdiction Engine (#7339).
 *
 * Safeguards:
 *  - Independent informational platform: never imply government affiliation.
 *  - Advisory only: never guarantee eligibility or service outcomes.
 *  - No live status integration implied.
 *  - Local-only evaluation: zero network transmission of applicant answers.
 */

import { FORBIDDEN_FIELDS } from '../../services/versionedEligibilityPolicyService.js';

export const SAFEGUARD_NOTICES = Object.freeze({
  independence:
    'Civic Help Setu is an independent informational platform. It is NOT affiliated with any government department, portal, or authority, and does NOT guarantee eligibility or approval outcomes.',
  noLiveStatus:
    'Offline / static rules evaluation only. This tool has NO live integration with government portals and cannot check live application status, quotas, or open registration windows.',
  dataMinimization:
    'Privacy & data minimization: Do NOT enter Aadhaar numbers, PAN, Voter ID, passport numbers, mobile numbers, emails, bank/UPI details, OTPs, passwords, or biometric data. All checks stay strictly in your browser.',
});

const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'aadhaar_like', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan_like', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { id: 'phone_in', label: 'Phone number', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { id: 'ifsc_like', label: 'IFSC bank code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { id: 'upi_like', label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm)\b/gi },
  { id: 'secret_keyword', label: 'Credential/OTP keyword', regex: /\b(?:otp|password|passcode|mpin|cvv)\s*[:=-]\s*\S+/gi },
]);

/**
 * Inspects a string or plain object for forbidden keys or sensitive PII patterns.
 * Returns { hasSensitive: boolean, findings: Array<{ type, label, field? }> }.
 */
export function detectSensitiveData(input) {
  const findings = [];
  const seen = new Set();

  const pushFinding = (entry) => {
    const key = `${entry.type}:${entry.field || ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      findings.push(entry);
    }
  };

  const scanString = (text, field) => {
    if (typeof text !== 'string' || !text.trim()) return;
    SENSITIVE_PATTERNS.forEach((pattern) => {
      pattern.regex.lastIndex = 0;
      if (pattern.regex.test(text)) {
        pushFinding({ type: pattern.id, label: pattern.label, ...(field ? { field } : {}) });
      }
    });
  };

  if (typeof input === 'string') {
    scanString(input);
  } else if (input && typeof input === 'object') {
    Object.entries(input).forEach(([key, value]) => {
      if (FORBIDDEN_FIELDS.includes(key.toLowerCase())) {
        pushFinding({ type: 'forbidden_field', label: `Forbidden field "${key}"`, field: key });
      }
      if (typeof value === 'string') {
        scanString(value, key);
      } else if (Array.isArray(value)) {
        value.forEach((item) => {
          if (typeof item === 'string') scanString(item, key);
        });
      }
    });
  }

  return {
    hasSensitive: findings.length > 0,
    findings,
  };
}

/**
 * Redacts sensitive PII patterns from plain text before export or copying.
 */
export function redactText(text) {
  if (typeof text !== 'string') return '';
  let result = text;
  SENSITIVE_PATTERNS.forEach((pattern) => {
    pattern.regex.lastIndex = 0;
    result = result.replace(pattern.regex, '[REDACTED]');
  });
  return result;
}

/**
 * Returns a copy of an exportable evaluation summary with forbidden keys stripped
 * and any sensitive text redacted.
 */
export function sanitizeExportPayload(payload) {
  if (payload === null || payload === undefined) return payload;
  if (typeof payload === 'string') return redactText(payload);
  if (typeof payload !== 'object') return payload;
  if (Array.isArray(payload)) return payload.map(sanitizeExportPayload);

  const out = {};
  Object.entries(payload).forEach(([key, value]) => {
    if (FORBIDDEN_FIELDS.includes(key.toLowerCase())) return;
    out[key] = sanitizeExportPayload(value);
  });
  return out;
}

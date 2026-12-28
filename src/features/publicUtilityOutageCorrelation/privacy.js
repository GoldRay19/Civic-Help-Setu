/**
 * @file privacy.js
 * @description Privacy minimization, PII detection/redaction, plain-text
 * sanitization, URL safety, and validation utilities for the Public Utility
 * Outage Correlation & Multi-Department Incident Dashboard (#6963).
 *
 * Reuses safeHttpUrl & sanitizePlainText from src/utils/safeContent.js and
 * hasForbiddenOutagePII from src/services/utilityOutageAssistanceService.js.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { hasForbiddenOutagePII } from '../../services/utilityOutageAssistanceService.js';

export const PRIVACY_PATTERNS = [
  {
    id: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    id: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    id: 'upi',
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    id: 'consumer_id',
    label: 'Consumer / meter / account ID',
    regex: /\b(?:consumer|meter|account|ca|k[\s-]?no)\s*(?:no|number|id|#)?\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi,
    replacement: '[REDACTED_ACCOUNT_ID]',
  },
  {
    id: 'house_address',
    label: 'Exact house / flat / plot number',
    regex: /\b(?:house|flat|apt|apartment|plot|door|h\.?\s*no|d\.?\s*no)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
  {
    id: 'secret_keyword',
    label: 'OTP / password / biometric reference',
    regex: /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|biometric|fingerprint|iris)\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
];

/**
 * Wraps repo-standard safeHttpUrl so external links can never use unsafe schemes.
 */
export function safeExternalUrl(rawUrl) {
  return safeHttpUrl(rawUrl);
}

/**
 * Sanitizes plain text input against HTML/script fragments and control chars.
 */
export function cleanText(value, options) {
  return sanitizePlainText(value, options);
}

/**
 * Detects potential sensitive personal data inside arbitrary text or object.
 * Combines repo-wide hasForbiddenOutagePII with extra utility-specific patterns
 * (UPI handles, consumer/meter IDs, exact house/flat numbers).
 *
 * @param {unknown} input
 * @returns {{ hasPII: boolean, findings: string[] }}
 */
export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const findings = [];

  for (const pattern of PRIVACY_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      findings.push(pattern.label);
    }
  }

  if (findings.length === 0 && hasForbiddenOutagePII(text)) {
    findings.push('Sensitive personal identifier');
  }

  return {
    hasPII: findings.length > 0,
    findings: Array.from(new Set(findings)),
  };
}

/**
 * Redacts detected PII patterns so exported/copied summaries stay safe to share.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function redactSensitiveText(value) {
  let output = cleanText(value, { max: 4000, multiline: true });
  for (const pattern of PRIVACY_PATTERNS) {
    pattern.regex.lastIndex = 0;
    output = output.replace(pattern.regex, pattern.replacement);
  }
  return output;
}

/**
 * Validates the resident's local incident summary draft before copy/download.
 *
 * @param {{ corridor?: string, observedSince?: string, notes?: string }} draft
 * @returns {{ valid: boolean, errors: Record<string, string>, piiFindings: string[] }}
 */
export function validateIncidentDraft(draft = {}) {
  const errors = {};
  const corridor = cleanText(draft.corridor || '', { max: 140, multiline: false });
  const notes = cleanText(draft.notes || '', { max: 600, multiline: true });
  const piiCheck = detectSensitiveData(`${corridor}\n${notes}`);

  if (corridor.length > 0 && corridor.length < 4) {
    errors.corridor = 'Enter at least 4 characters (area/ward/corridor only, no house number).';
  }
  if (detectSensitiveData(corridor).hasPII) {
    errors.corridor = 'Remove personal identifiers or exact house/flat numbers from the corridor field.';
  }
  if (notes.length > 500) {
    errors.notes = 'Keep incident notes concise (maximum 500 characters).';
  }
  if (detectSensitiveData(notes).hasPII) {
    errors.notes = 'Remove Aadhaar, PAN, phone, email, OTP, meter/consumer IDs, UPI, or house numbers from notes.';
  }

  return {
    valid: Object.keys(errors).length === 0 && !piiCheck.hasPII,
    errors,
    piiFindings: piiCheck.findings,
  };
}

/**
 * Validates a local source-correction report draft.
 * Never transmits over the network; exported/saved locally only.
 *
 * @param {object} draft
 * @returns {{ valid: boolean, errors: Record<string, string>, piiFindings: string[] }}
 */
export function validateCorrectionDraft(draft = {}) {
  const errors = {};
  const sourceId = cleanText(draft.sourceId || '', { max: 80, multiline: false });
  const issueType = cleanText(draft.issueType || '', { max: 40, multiline: false });
  const suggestedUrl = cleanText(draft.suggestedUrl || '', { max: 300, multiline: false });
  const details = cleanText(draft.details || '', { max: 600, multiline: true });

  const allowedIssueTypes = ['outdated', 'broken_link', 'wrong_authority', 'conflicting_rule', 'missing_jurisdiction'];

  if (!sourceId) {
    errors.sourceId = 'Select the source record that needs review.';
  }
  if (!allowedIssueTypes.includes(issueType)) {
    errors.issueType = 'Select a valid correction category.';
  }
  if (suggestedUrl && !safeExternalUrl(suggestedUrl)) {
    errors.suggestedUrl = 'Suggested URL must be a valid http:// or https:// address with no credentials.';
  }
  if (details.length < 15) {
    errors.details = 'Provide at least 15 characters explaining what needs correction.';
  }

  const piiCheck = detectSensitiveData(`${suggestedUrl}\n${details}`);
  if (piiCheck.hasPII) {
    errors.details = `Remove sensitive personal data before generating a report: ${piiCheck.findings.join(', ')}.`;
  }

  return {
    valid: Object.keys(errors).length === 0 && !piiCheck.hasPII,
    errors,
    piiFindings: piiCheck.findings,
  };
}

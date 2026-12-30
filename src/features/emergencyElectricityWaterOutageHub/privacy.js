/**
 * @file privacy.js
 * @description Privacy minimization, sensitive health/vulnerability blocking,
 * utility PII detection, redaction, and safe URL/text helpers for the
 * Emergency Electricity & Water Outage Impact Reporting Hub (#8041).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { hasForbiddenOutagePII } from '../../services/utilityOutageAssistanceService.js';

export const BLOCKED_PATTERNS = [
  // Standard personal identifiers
  {
    id: 'aadhaar',
    category: 'pii',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    id: 'pan',
    category: 'pii',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    id: 'phone',
    category: 'pii',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    id: 'email',
    category: 'pii',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    id: 'upi',
    category: 'pii',
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    id: 'consumer_id',
    category: 'pii',
    label: 'Consumer, meter, or account ID',
    regex: /\b(?:consumer|meter|account|ca|k[\s-]?no)\s*(?:no|number|id|#)?\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi,
    replacement: '[REDACTED_ACCOUNT_ID]',
  },
  {
    id: 'house_address',
    category: 'pii',
    label: 'Exact house, flat, or plot number',
    regex: /\b(?:house|flat|apt|apartment|plot|door|h\.?\s*no|d\.?\s*no)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
  {
    id: 'secret_keyword',
    category: 'pii',
    label: 'OTP, password, or biometric reference',
    regex: /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|biometric|fingerprint|iris)\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  // Sensitive health and medical details (explicitly excluded by #8041)
  {
    id: 'health_device_or_condition',
    category: 'health',
    label: 'Medical device or health condition',
    regex: /\b(?:dialysis|ventilator|oxygen\s+concentrator|oxygen\s+tank|home\s+oxygen|nebulizer|insulin|pacemaker|cpap|bipap|bedridden|bed-ridden|chemotherapy|pregnant|pregnancy|maternity|asthma|heart\s+patient|kidney\s+patient|medical\s+condition|chronic\s+illness|prescription|hospitalized|hospitalised|disability|wheelchair|blind|visually\s+impaired)\b/gi,
    replacement: '[REDACTED_HEALTH_INFO]',
  },
  // Household vulnerability / socioeconomic details (explicitly excluded by #8041)
  {
    id: 'household_vulnerability',
    category: 'vulnerability',
    label: 'Household vulnerability or socioeconomic detail',
    regex: /\b(?:bpl|below\s+poverty|ration\s+card|antyodaya|income\s+level|monthly\s+income|elderly\s+alone|senior\s+living\s+alone|lives\s+alone|living\s+alone|single\s+parent|widow|orphan|newborn|infant\s+at\s+home|caste|religion|minority|domestic\s+abuse|domestic\s+violence|unemployed|indigent)\b/gi,
    replacement: '[REDACTED_VULNERABILITY_INFO]',
  },
];

export function safeExternalUrl(rawUrl) {
  return safeHttpUrl(rawUrl);
}

export function cleanText(value, options = {}) {
  return sanitizePlainText(value, options);
}

/**
 * Checks free text or structured fields for PII, sensitive health details,
 * and household vulnerability disclosures.
 *
 * @param {unknown} input
 * @returns {{ hasBlockedData: boolean, categories: string[], findings: string[] }}
 */
export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const findings = [];
  const categories = new Set();

  for (const pattern of BLOCKED_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      findings.push(pattern.label);
      categories.add(pattern.category);
    }
  }

  if (findings.length === 0 && hasForbiddenOutagePII(text)) {
    findings.push('Sensitive personal identifier');
    categories.add('pii');
  }

  return {
    hasBlockedData: findings.length > 0,
    categories: Array.from(categories),
    findings,
  };
}

/**
 * Replaces blocked PII, health, and household vulnerability fragments with
 * explicit redaction markers so users can review and clean drafts locally.
 */
export function redactSensitiveText(value) {
  let text = cleanText(value, { max: 2000, multiline: true });
  for (const pattern of BLOCKED_PATTERNS) {
    pattern.regex.lastIndex = 0;
    text = text.replace(pattern.regex, pattern.replacement);
  }
  return text;
}

/**
 * @file privacy.js
 * @description Data-minimization, redaction, masked reference handling, safe URL
 * helpers, and CWE-1236-safe CSV neutralization for the Coastal Fisher
 * Registration and Welfare Scheme Navigator (#7321).
 *
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

const FISHER_WELFARE_SENSITIVE_PATTERNS = [
  {
    kind: 'vessel_registration',
    label: 'Vessel registration number',
    pattern:
      /\bIND-[A-Z]{2}-\d{1,2}-[A-Z]{1,3}-\d{1,6}\b|\b(?:vessel|boat|craft|trawler)\s*(?:reg(?:istration)?|id|no\.?|number)\s*[:=#-]?\s*[A-Z0-9/-]{4,24}\b/gi,
    replacement: '[REDACTED_VESSEL_ID]',
  },
  {
    kind: 'fisher_id_or_pass',
    label: 'Fisher ID / NFDP ID / harbour pass',
    pattern:
      /\b(?:nfdp|harbour\s*pass|harbor\s*pass|fisher\s*(?:id|card)|biometric\s*(?:id|card)|token\s*(?:no\.?|number)|licen[sc]e\s*(?:no\.?|number)|ration\s*card)\s*[:=#-]?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{3,24}\b/gi,
    replacement: '[REDACTED_FISHER_ID]',
  },
  {
    kind: 'person_name_hint',
    label: 'Possible personal name reference',
    pattern:
      /\b(?:[Cc]laimant|[Aa]pplicant|[Cc]rew|[Oo]wner|[Ss]kipper|[Ff]isher(?:man|woman)?|[Bb]eneficiary|[Ss]on\s+of|[Dd]aughter\s+of|[Ww]ife\s+of)\s+(?:[Nn]ame\s*[:=-]\s*)?[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED_PERSON_REF]',
  },
  {
    kind: 'otp',
    label: 'OTP / verification code',
    pattern:
      /\b(?:otp|one[\s-]?time[\s-]?password|verification\s*code|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    kind: 'credential',
    label: 'Password / PIN',
    pattern:
      /\b(?:password|passwd|pwd|pin\s*code|login\s*pin|mpin|upi\s*pin)\s*[:=]\s*[^\s,;]+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    kind: 'bank_account',
    label: 'Bank account number',
    pattern:
      /\b(?:a\/c|acct|account)\s*(?:no\.?|number)?\s*[:=#-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    kind: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    kind: 'upi',
    label: 'UPI ID',
    pattern:
      /\b[a-zA-Z0-9._-]{2,64}@(?:okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    kind: 'card_number',
    label: 'Payment card number',
    pattern: /\b(?:\d{4}[\s-]){3}\d{4}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    kind: 'dms_coordinates',
    label: 'GPS coordinates (degrees/minutes)',
    pattern:
      /\b\d{1,3}°\s*\d{1,2}['′]\s*(?:\d{1,2}(?:\.\d+)?["″])?\s*[NSns][,\s]+\d{1,3}°\s*\d{1,2}['′]\s*(?:\d{1,2}(?:\.\d+)?["″])?\s*[EWew]\b/g,
    replacement: '[REDACTED_LOCATION]',
  },
];

/**
 * Redacts personal, fisher ID, vessel registration, bank/UPI, credential, and
 * exact location details from free text before local storage, preview, or export.
 */
export function redactSensitiveText(input, { max = 600, multiline = true } = {}) {
  const cleaned = sanitizePlainText(input ?? '', { max, multiline });
  if (!cleaned) {
    return { text: '', findings: [], wasRedacted: false };
  }

  let output = cleaned;
  const findings = [];

  for (const rule of FISHER_WELFARE_SENSITIVE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(output)) {
      rule.pattern.lastIndex = 0;
      output = output.replace(rule.pattern, rule.replacement);
      findings.push(rule.label);
    }
  }

  const afterCore = minimizeForExternal(output);
  if (afterCore !== output) {
    if (afterCore.includes('[REDACTED_EMAIL]')) findings.push('Email address');
    if (afterCore.includes('[REDACTED_PHONE]')) findings.push('Phone number');
    if (afterCore.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterCore.includes('[REDACTED_PAN]')) findings.push('PAN number');
    if (afterCore.includes('[REDACTED_ID]')) findings.push('Government ID number');
    if (afterCore.includes('[REDACTED_REF]')) findings.push('Application/grievance ref');
    if (afterCore.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (afterCore.includes('[REDACTED_SECRET]')) findings.push('Credential/token');
    output = afterCore;
  }

  const uniqueFindings = [...new Set(findings)];
  return {
    text: output,
    findings: uniqueFindings,
    wasRedacted: uniqueFindings.length > 0,
  };
}

/**
 * Masks any acknowledgement, application, or grievance reference code so the
 * raw identifier is never persisted or exported.
 */
export function maskReferenceCode(raw) {
  const cleaned = sanitizePlainText(raw ?? '', { max: 80, multiline: false }).replace(
    /\s+/g,
    ''
  );
  if (!cleaned) {
    return { masked: '', length: 0, present: false };
  }
  if (cleaned.length <= 4) {
    return {
      masked: '*'.repeat(cleaned.length),
      length: cleaned.length,
      present: true,
    };
  }
  const visible = cleaned.slice(-4);
  const maskedCount = Math.min(cleaned.length - 4, 16);
  return {
    masked: `${'*'.repeat(maskedCount)}${visible}`,
    length: cleaned.length,
    present: true,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely quotes CSV cells.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  str = sanitizePlainText(str, { max: 2000, multiline: true }).replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Builds a safe external HTTPS href or empty string.
 */
export function getSafeSourceHref(url) {
  return safeHttpUrl(url);
}

/**
 * Builds a safe tel: href or empty string.
 */
export function getSafeTelHref(phone) {
  return safeTelHref(phone);
}

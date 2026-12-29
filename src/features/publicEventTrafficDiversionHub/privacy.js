/**
 * Privacy minimization, redaction, and upload-blocking helpers for Public Event
 * Permission and Temporary Traffic Diversion Information Hub (#6959).
 *
 * Reuses repository-wide helpers from `dataMinimization.js` and `safeContent.js`
 * and adds domain-specific scrubbing for OTPs, permit/application IDs, vehicle
 * registration numbers, bank/UPI handles, and street/house addresses.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'photo',
  'photos',
  'image',
  'images',
  'video',
  'pdf',
  'documentBlob',
  'permitFile',
  'idProof',
  'routeMapFile',
]);

const DOMAIN_SENSITIVE_PATTERNS = [
  {
    code: 'otp',
    label: 'One-time password (OTP)',
    pattern: /\b(?:otp|one[\s-]?time[\s-]?pass(?:word|code))\s*(?:is|:|=)?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    code: 'bank_ifsc_upi',
    label: 'Bank IFSC or UPI handle',
    pattern:
      /\b(?:[A-Z]{4}0[A-Z0-9]{6}|[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl))\b/gi,
    replacement: '[REDACTED_PAYMENT_ID]',
  },
  {
    code: 'vehicle_reg',
    label: 'Vehicle registration number',
    pattern: /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi,
    replacement: '[REDACTED_VEHICLE_NO]',
  },
  {
    code: 'permit_ref',
    label: 'Permit / application / diary reference number',
    pattern: /\b(?:PRM|APP|NOC|EVT|FIR|DD|REF|DI)[-/][A-Z0-9-/]{4,}\b/gi,
    replacement: '[REDACTED_PERMIT_REF]',
  },
  {
    code: 'street_address',
    label: 'House / flat / apartment identifier',
    pattern: /\b(?:flat|house|h\.?\s*no\.?|plot|door|apartment|apt\.?)\s*(?:no\.?|#|:)?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
];

/**
 * Strips HTML/control characters, redacts repo-standard PII and secrets, and
 * scrubs event/traffic domain identifiers. Reports which categories fired.
 */
export function redactSensitiveContent(rawText = '') {
  if (rawText === null || rawText === undefined) {
    return { text: '', findings: [] };
  }

  let working = sanitizePlainText(String(rawText), { max: 2000, multiline: true });
  const findings = new Set();

  const afterSecrets = redactSecrets(working);
  if (afterSecrets !== working) {
    findings.add('credential_or_token');
    working = afterSecrets;
  }

  const afterPersonal = redactPersonalData(working);
  if (afterPersonal !== working) {
    findings.add('personal_identifier');
    working = afterPersonal;
  }

  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    const replaced = working.replace(rule.pattern, rule.replacement);
    if (replaced !== working) {
      findings.add(rule.code);
      working = replaced;
    }
  }

  return {
    text: working,
    findings: Array.from(findings),
  };
}

/**
 * Rejects payloads containing file/attachment/upload fields.
 */
export function detectDisallowedUploadKeys(payload) {
  if (!payload || typeof payload !== 'object') return [];
  const blocked = [];
  for (const key of Object.keys(payload)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) {
      blocked.push(key);
    }
  }
  return blocked;
}

/**
 * Normalizes an official URL for safe external linking and sharing
 * (removes query strings, fragments, and unsafe schemes).
 */
export function cleanShareableUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

/**
 * Returns true if the input contains obvious personal-data markers after scrubbing.
 */
export function hasSensitiveFindings(rawText = '') {
  return redactSensitiveContent(rawText).findings.length > 0;
}

/**
 * @file privacy.js
 * @description Child- and family-safe data minimization, redaction, safe URL
 * handling, and disallowed upload guards for the Anganwadi Service Access and
 * Nutrition Entitlement Grievance Guide (#7331).
 *
 * Reuses shared repository utilities directly so security safeguards stay
 * consistent across Civic Help Setu.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing };

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'dataURL',
  'base64',
  'childPhoto',
  'motherPhoto',
  'mcpCardScan',
  'rationCardScan',
  'healthRecord',
  'idProof',
  'signature',
]);

const LABELED_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode / CVV / MPIN
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account numbers (labeled — before Aadhaar so 12-digit accounts get labeled clearly)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // RCH / MCTS / Poshan / Beneficiary / Ration Card / MCP / Case / Ticket IDs (labeled)
  [
    /\b(?:rch|mcts|poshan|beneficiary|ration\s*card|mcp|bpl|apl|antyodaya|sam|mam|ticket|grievance|complaint|ref|case)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[A-Z0-9/-]{3,28}\b/gi,
    '[REDACTED_BENEFICIARY_REF]',
  ],
  [
    /\b(?:rch|mcts|poshan|beneficiary|ration\s*card|mcp|ticket|grievance|complaint|ref|case)\s*(?:no\.?|number|id|#)\s+[A-Z0-9/-]{3,28}\b/gi,
    '[REDACTED_BENEFICIARY_REF]',
  ],
  // Date of birth (labeled) — protects child/mother identity
  [
    /\b(?:dob|d\.o\.b\.?|date\s+of\s+birth|born\s+on|birth\s*date)\s*[:=-]?\s*(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}[/.-]\d{1,2}[/.-]\d{1,2})\b/gi,
    '[REDACTED_DOB]',
  ],
  // Labeled personal / child / family / guardian / worker names
  [
    /\b(?:child|kid|baby|infant|son|daughter|mother|father|parent|guardian|husband|wife|beneficiary|patient|name|aww|awh|worker|helper|complainant|informant)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const UNLABELED_SENSITIVE_PATTERNS = [
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // Card-like 13–19 digit sequences
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

export function redactGuideText(text = '') {
  if (text === null || text === undefined) return '';
  let out = sanitizePlainText(String(text));
  out = redactSecrets(out);
  for (const [pattern, replacement] of LABELED_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  out = redactPersonalData(out);
  for (const [pattern, replacement] of UNLABELED_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function detectSensitiveData(text = '') {
  if (text === null || text === undefined) return { hasSensitive: false, categories: [] };
  const raw = String(text);
  if (!raw.trim()) return { hasSensitive: false, categories: [] };

  const redacted = redactGuideText(raw);
  const categories = new Set();

  if (redacted.includes('[REDACTED_AADHAAR]')) categories.add('aadhaar');
  if (redacted.includes('[REDACTED_PAN]')) categories.add('pan');
  if (redacted.includes('[REDACTED_ID]')) categories.add('government_id');
  if (redacted.includes('[REDACTED_PHONE]')) categories.add('phone');
  if (redacted.includes('[REDACTED_EMAIL]')) categories.add('email');
  if (redacted.includes('[REDACTED_SECRET]')) categories.add('secret_or_token');
  if (redacted.includes('[REDACTED_OTP]')) categories.add('otp_or_pin');
  if (redacted.includes('[REDACTED_ACCOUNT]')) categories.add('bank_account');
  if (redacted.includes('[REDACTED_IFSC]')) categories.add('ifsc');
  if (redacted.includes('[REDACTED_UPI]')) categories.add('upi');
  if (redacted.includes('[REDACTED_CARD]')) categories.add('card_number');
  if (redacted.includes('[REDACTED_BENEFICIARY_REF]')) categories.add('beneficiary_or_card_ref');
  if (redacted.includes('[REDACTED_DOB]')) categories.add('date_of_birth');
  if (redacted.includes('[REDACTED_REF]')) categories.add('app_ref');
  if (redacted.includes('[REDACTED_NAME]')) categories.add('personal_or_child_name');
  if (redacted.includes('[REDACTED_LOCATION]')) categories.add('coordinates');

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

export function stripDisallowedUploadKeys(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { cleaned: {}, strippedKeys: [] };
  }
  const cleaned = {};
  const strippedKeys = [];
  const disallowedSet = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));

  for (const [key, value] of Object.entries(payload)) {
    if (disallowedSet.has(key.toLowerCase())) {
      strippedKeys.push(key);
    } else {
      cleaned[key] = value;
    }
  }
  return { cleaned, strippedKeys };
}

export function redactDraftObject(draft = {}) {
  const { cleaned, strippedKeys } = stripDisallowedUploadKeys(draft);
  const redactedFields = [...strippedKeys];
  const output = {};

  for (const [key, value] of Object.entries(cleaned)) {
    if (typeof value === 'string') {
      const sanitized = sanitizePlainText(value);
      const redacted = redactGuideText(sanitized);
      if (redacted !== sanitized) {
        redactedFields.push(key);
      }
      output[key] = redacted;
    } else {
      output[key] = value;
    }
  }

  return { draft: output, redactedFields };
}

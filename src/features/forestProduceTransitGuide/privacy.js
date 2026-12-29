/**
 * @file privacy.js
 * @description Privacy minimization, detection and redaction of personal details,
 * vehicle plates, forest compartment/khasra IDs, and transit-pass references, plus
 * HTTPS link safety and CSV formula-injection neutralization (#6452).
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // Indian vehicle registration numbers (e.g. MH12AB1234 or MH-12-AB-1234)
  [/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{1,4}\b/g, '[REDACTED_VEHICLE_NO]'],
  // Labeled transit pass, NOC, waybill, challan, CFR or permit references containing digits
  [
    /\b(?:transit\s*pass|tp|noc|waybill|challan|permit|cfr|frc|ro|dfo|inward|token|receipt)\s*(?:no\.?|number|id|#|:|-)?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{1,22}\b/gi,
    '[REDACTED_TRANSIT_REF]',
  ],
  // Forest compartment, beat, coupe, khasra, survey, or plot references
  [
    /\b(?:compartment|comp\.?|beat|coupe|khasra|survey|plot|khata|gat|dag)\s*(?:no\.?|number|id|#|:|-)?\s*[A-Z0-9/-]{1,18}\b/gi,
    '[REDACTED_LOCATION_REF]',
  ],
  // Bank IFSC
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // UPI handles
  [
    /\b[A-Za-z0-9._-]{2,}@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi)\b/gi,
    '[REDACTED_UPI]',
  ],
  // OTP / PIN numbers
  [/\b(?:otp|passcode|pin)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account numbers
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCT]'],
  // Explicit name cues for driver, gatherer, applicant, or family member
  [
    /\b(?:driver|gatherer|applicant|claimant|owner|transporter|father|husband|mother|wife|s\/o|d\/o|w\/o)\s*(?:name)?\s*[:=-]\s*[^\n.;,]{2,48}/gi,
    '[REDACTED_NAME]',
  ],
];

const ALREADY_MASKED_RE = /^\[(?:MASKED|REDACTED)_[A-Z0-9_:*]+\]$/;

/**
 * Strips markup, secrets, PII, vehicle plates, compartment refs, and labeled
 * permit/transit-pass IDs from user-entered notes or draft labels.
 */
export function redactTransitNote(text = '', options = { max: 1200, multiline: true }) {
  const cleaned = sanitizePlainText(text, options);
  if (!cleaned) return '';
  const withoutBase = redactPersonalData(redactSecrets(cleaned));
  return EXTRA_SENSITIVE_PATTERNS.reduce(
    (out, [pattern, replacement]) => out.replace(pattern, replacement),
    withoutBase
  );
}

/**
 * Masks an optional user-entered transit pass / NOC / Gram Sabha receipt reference
 * so only trailing characters remain visible in logs and exports.
 */
export function maskTransitReference(rawValue = '') {
  const cleaned = sanitizePlainText(String(rawValue || ''), {
    max: 60,
    multiline: false,
  }).replace(/\s+/g, '');
  if (!cleaned) return 'Not recorded';
  if (ALREADY_MASKED_RE.test(cleaned)) return cleaned;
  const redacted = redactPersonalData(redactSecrets(cleaned));
  if (redacted !== cleaned) return '[REDACTED_REF]';
  if (cleaned.length <= 3) return '***';
  const tail = cleaned.slice(-2);
  return `[MASKED_REF:***${tail}]`;
}

/**
 * Detects sensitive patterns in user input so the UI can warn the user and
 * confirm automatic redaction.
 */
export function detectSensitivePatterns(text = '') {
  if (!text || typeof text !== 'string') return [];
  const cleaned = sanitizePlainText(text, { max: 3000, multiline: true });
  const findings = [];

  const baseRedacted = redactPersonalData(redactSecrets(cleaned));
  if (baseRedacted !== cleaned) {
    if (baseRedacted.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (baseRedacted.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (baseRedacted.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like 12-digit number');
    if (baseRedacted.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (baseRedacted.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (baseRedacted.includes('[REDACTED_REF]')) findings.push('application reference ID');
    if (baseRedacted.includes('[REDACTED_SECRET]')) findings.push('token or credential');
    if (baseRedacted.includes('[REDACTED_ID]')) findings.push('ID document number');
  }

  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(
        replacement
          .replace(/^\[REDACTED_|\]$/g, '')
          .replace(/_/g, ' ')
          .toLowerCase()
      );
    }
    pattern.lastIndex = 0;
  }

  return Array.from(new Set(findings));
}

/**
 * Permits only HTTPS URLs without embedded credentials.
 */
export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Strips query parameters and fragments from HTTPS URLs before sharing/exporting.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes spreadsheet formula injection prefixes (`=`, `+`, `-`, `@`, tab, CR),
 * redacts sensitive details, and quotes CSV cells safely.
 */
export function escapeCsvCell(value = '') {
  const str = redactTransitNote(String(value ?? ''), {
    max: 2000,
    multiline: false,
  });
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a transit preparation log draft before saving locally or exporting.
 */
export function sanitizePrepRecordForStorage(record = {}) {
  const raw = record && typeof record === 'object' ? record : {};
  return {
    id: sanitizePlainText(String(raw.id || 'draft-local'), { max: 48, multiline: false }),
    isSample: Boolean(raw.isSample),
    shortLabel: redactTransitNote(raw.shortLabel || '', { max: 120, multiline: false }),
    stateId: sanitizePlainText(String(raw.stateId || 'other_state_ut'), {
      max: 48,
      multiline: false,
    }),
    districtTier: sanitizePlainText(String(raw.districtTier || 'fifth_schedule_pesa'), {
      max: 48,
      multiline: false,
    }),
    districtHint: redactTransitNote(raw.districtHint || '', { max: 80, multiline: false }),
    produceCategory: sanitizePlainText(String(raw.produceCategory || 'mfp_non_nationalized'), {
      max: 48,
      multiline: false,
    }),
    originTenure: sanitizePlainText(String(raw.originTenure || 'cfr_gram_sabha'), {
      max: 48,
      multiline: false,
    }),
    movementScope: sanitizePlainText(String(raw.movementScope || 'headload_local_sale'), {
      max: 48,
      multiline: false,
    }),
    departmentTrack: sanitizePlainText(String(raw.departmentTrack || 'gram_sabha_tribal'), {
      max: 48,
      multiline: false,
    }),
    serviceVariation: sanitizePlainText(String(raw.serviceVariation || 'gram_sabha_frc'), {
      max: 48,
      multiline: false,
    }),
    maskedReference: maskTransitReference(raw.maskedReference || raw.rawReference || ''),
    plannedDate: sanitizePlainText(String(raw.plannedDate || ''), {
      max: 10,
      multiline: false,
    }),
    quantityLabel: redactTransitNote(String(raw.quantityLabel || ''), {
      max: 40,
      multiline: false,
    }),
    notes: redactTransitNote(raw.notes || '', { max: 1000, multiline: true }),
    createdAt: sanitizePlainText(String(raw.createdAt || ''), { max: 32, multiline: false }),
  };
}

/**
 * @file privacy.js
 * @description Privacy-conscious sanitization, land-reference masking, HTTPS link
 * safety, and CSV injection neutralization for the District Land Record Map Boundary
 * Mismatch & Survey Request Case Tracker (#6453).
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // ULPIN / Bhu-Aadhaar (14 alphanumeric characters starting with 2 state letters or 14 digits)
  [/\b(?:[A-Z]{2}[0-9A-Z]{12}|\d{14})\b/g, '[REDACTED_ULPIN]'],
  // Labeled Survey / Gat / Khasra / Khata / Patta / CTS / Mojni / Challan / Inward references containing digits
  [
    /\b(?:survey|gat|khasra|khata(?:uni)?|patta|cts|mojni|phodi|hadbandi|challan|inward|application|acknowledgement|token|case)\s*(?:no\.?|number|id|#|:|-)?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{0,22}\b/gi,
    '[REDACTED_LAND_REF]',
  ],
  // Bank IFSC
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi)\b/gi, '[REDACTED_UPI]'],
  // OTP / PIN numbers
  [/\b(?:otp|passcode|pin)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account references
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCT]'],
];

const ALREADY_MASKED_RE = /^\[(?:MASKED|REDACTED)_[A-Z0-9_:*]+\]$/;

/**
 * Strips markup, secrets, PII, ULPINs, and explicit land/application reference IDs
 * from user-entered notes or case labels.
 */
export function redactLandTrackerNote(text = '', options = { max: 1200, multiline: true }) {
  const cleaned = sanitizePlainText(text, options);
  const withoutBasePii = redactPersonalData(redactSecrets(cleaned));
  return EXTRA_SENSITIVE_PATTERNS.reduce(
    (out, [pattern, replacement]) => out.replace(pattern, replacement),
    withoutBasePii
  );
}

/**
 * Masks a standalone reference identifier (e.g., survey ref or inward receipt ID)
 * so raw parcel or filing IDs are never written verbatim to exports or shared packets.
 */
export function maskLandReference(value = '') {
  const cleaned = sanitizePlainText(String(value || ''), { max: 80, multiline: false });
  if (!cleaned) return 'Not recorded';
  if (ALREADY_MASKED_RE.test(cleaned)) return cleaned;
  const redacted = redactPersonalData(redactSecrets(cleaned));
  if (redacted !== cleaned) return '[REDACTED_REF]';
  if (cleaned.length <= 3) return '***';
  const tail = cleaned.slice(-2);
  return `[MASKED_REF:***${tail}]`;
}

/**
 * Detects whether text contains sensitive patterns that were or would be redacted,
 * returning human-readable descriptions so the UI can alert the user.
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

  for (const [pattern, label] of EXTRA_SENSITIVE_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').replace(/_/g, ' ').toLowerCase());
    }
    pattern.lastIndex = 0;
  }

  return Array.from(new Set(findings));
}

/**
 * Permits only HTTPS URLs without embedded credentials or unsafe schemes.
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
 * Prevents spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a case record before storing in localStorage or exporting.
 */
export function sanitizeCaseRecordForStorage(record) {
  const chronology = Array.isArray(record?.chronology)
    ? record.chronology.slice(0, 25).map((item) => ({
        id: sanitizePlainText(String(item?.id || ''), { max: 60, multiline: false }),
        date: sanitizePlainText(String(item?.date || ''), { max: 10, multiline: false }),
        category: sanitizePlainText(String(item?.category || 'office_order_note'), {
          max: 40,
          multiline: false,
        }),
        summary: redactLandTrackerNote(item?.summary || '', { max: 180, multiline: false }),
      }))
    : [];

  return {
    id: sanitizePlainText(String(record?.id || ''), { max: 80, multiline: false }),
    shortLabel: redactLandTrackerNote(record?.shortLabel || '', { max: 100, multiline: false }),
    stateId: sanitizePlainText(String(record?.stateId || 'other_state_ut'), {
      max: 40,
      multiline: false,
    }),
    localityTier: sanitizePlainText(String(record?.localityTier || 'rural_revenue_village'), {
      max: 40,
      multiline: false,
    }),
    departmentTrack: sanitizePlainText(String(record?.departmentTrack || 'survey_settlement'), {
      max: 40,
      multiline: false,
    }),
    discrepancyType: sanitizePlainText(
      String(record?.discrepancyType || 'area_mismatch_ror_vs_map'),
      { max: 50, multiline: false }
    ),
    surveyStage: sanitizePlainText(String(record?.surveyStage || 'intake_certified_copies'), {
      max: 45,
      multiline: false,
    }),
    districtAreaHint: redactLandTrackerNote(record?.districtAreaHint || '', {
      max: 80,
      multiline: false,
    }),
    maskedReference: maskLandReference(record?.maskedReference || record?.referenceInput || ''),
    appliedDate: sanitizePlainText(String(record?.appliedDate || ''), { max: 10, multiline: false }),
    nextActionDate: sanitizePlainText(String(record?.nextActionDate || ''), {
      max: 10,
      multiline: false,
    }),
    completedCheckIds: Array.isArray(record?.completedCheckIds)
      ? record.completedCheckIds
          .filter((id) => typeof id === 'string')
          .map((id) => sanitizePlainText(id, { max: 60, multiline: false }))
          .slice(0, 40)
      : [],
    notes: redactLandTrackerNote(record?.notes || '', { max: 700, multiline: true }),
    chronology,
    noPersonalDataConfirmed: Boolean(record?.noPersonalDataConfirmed),
    recordOrigin:
      record?.recordOrigin === 'synthetic_sample' ? 'synthetic_sample' : 'local_unverified_draft',
    updatedAt: sanitizePlainText(String(record?.updatedAt || ''), { max: 25, multiline: false }),
  };
}

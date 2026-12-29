/**
 * @file privacy.js
 * @description Privacy-conscious sanitization, redaction, masking, and export
 * safety helpers for the Municipal Streetlight Asset Failure, Repair SLA and
 * Repeat-Outage Tracker (#6445).
 *
 * Reuses repository-wide helpers from `dataMinimization.js` and `safeContent.js`
 * and layers domain-specific masking for complaint acknowledgements, reporter
 * details, financial/ID numbers, GPS coordinates, disallowed upload keys, and
 * CSV formula injection.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
  sanitizeTextFields,
} from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, sanitizeTextFields, stripUrlForSharing };

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'photo',
  'photos',
  'image',
  'images',
  'video',
  'videos',
  'audio',
  'attachment',
  'attachments',
  'exif',
  'gpsTrack',
  'base64',
  'dataUrl',
  'idScan',
  'aadhaarScan',
]);

const EXTRA_PII_PATTERNS = Object.freeze([
  // UPI handles (e.g., name@okaxis)
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi, '[REDACTED_UPI]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // OTP / PIN labeled values
  [/\b(?:otp|pin|passcode|password)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Card / long bank account numbers (13-19 digits, optional spaces/dashes)
  [/\b(?:\d[\s-]?){13,19}\b/g, '[REDACTED_ACCOUNT]'],
  // Labeled reporter identity / contact fields
  [/\b(?:reporter|complainant|citizen|caller|owner|applicant|my\s+name|name|flat|house\s*no|door\s*no|apartment|residence)\s*[:=-]\s*[^\n,;]{1,80}/gi, '[REDACTED_REPORTER_DETAIL]'],
  // Labeled complaint / docket / receipt references inside free text (avoid matching prose like "receipt deadline")
  [/\b(?:docket|complaint|ticket|ack(?:nowledgement)?|receipt|grievance|ref(?:erence)?)(?:\s*(?:no\.?|id|#)\s*[:=-]?\s*[A-Za-z0-9/-]{4,24}|\s*[:=-]\s*[A-Za-z0-9/-]{5,24}|\s+(?=[A-Za-z0-9/-]*\d)[A-Za-z0-9/-]{5,24})\b/gi, '[MASKED_ACK_REF]'],
  // Indian mobile numbers with varied separators (extra safety beyond dataMinimization)
  [/(?<!\d)(?:\+91[\s.-]?|0)?[6-9]\d{2}[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g, '[REDACTED_PHONE]'],
  // Generic decimal GPS pairs with 2+ decimal places
  [/\b\d{1,2}\.\d{2,}\s*[,;/\s]\s*\d{2,3}\.\d{2,}\b/g, '[REDACTED_LOCATION]'],
]);

/**
 * Redacts personal data, secrets, reporter labels, acknowledgement IDs, and
 * coordinates from arbitrary free-text input. Returns plain sanitized text.
 */
export function redactFreeText(rawValue, options = {}) {
  const cleaned = sanitizePlainText(rawValue, options);
  if (!cleaned) return '';
  let result = redactSecrets(redactPersonalData(cleaned));
  for (const [pattern, replacement] of EXTRA_PII_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Detects which privacy categories were scrubbed from a text string so the UI
 * can show clear, transparent feedback before saving or exporting.
 */
export function inspectPrivacyFindings(rawValue) {
  const input = typeof rawValue === 'string' ? rawValue : '';
  const sanitized = redactFreeText(input);
  const tokens = [];
  const tokenChecks = [
    ['[REDACTED_AADHAAR]', 'Aadhaar-like 12-digit ID'],
    ['[REDACTED_PAN]', 'PAN-like tax ID'],
    ['[REDACTED_PHONE]', 'Phone number'],
    ['[REDACTED_EMAIL]', 'Email address'],
    ['[REDACTED_ID]', 'Voter ID / Passport-like code'],
    ['[REDACTED_LOCATION]', 'GPS coordinates'],
    ['[REDACTED_UPI]', 'UPI handle'],
    ['[REDACTED_IFSC]', 'IFSC code'],
    ['[REDACTED_OTP]', 'OTP / PIN'],
    ['[REDACTED_ACCOUNT]', 'Bank / card number'],
    ['[REDACTED_REPORTER_DETAIL]', 'Reporter or home-address detail'],
    ['[MASKED_ACK_REF]', 'Docket / acknowledgement reference'],
    ['[REDACTED_REF]', 'Service reference ID'],
    ['[REDACTED_SECRET]', 'Token / secret'],
  ];
  for (const [marker, label] of tokenChecks) {
    if (sanitized.includes(marker)) {
      tokens.push(label);
    }
  }
  return {
    changed: sanitized !== sanitizePlainText(input),
    sanitized,
    findings: tokens,
  };
}

/**
 * Converts a user-entered official acknowledgement / docket reference into a
 * privacy-safe masked token keeping at most the final 3 alphanumeric characters.
 * Full acknowledgement numbers stay only on the citizen's official receipt.
 */
export function maskAcknowledgementRef(rawRef) {
  const cleaned = sanitizePlainText(rawRef, { max: 40, multiline: false });
  if (!cleaned) return '';
  if (cleaned.startsWith('[MASKED_ACK:')) return cleaned;
  const alnum = cleaned.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!alnum) return '';
  if (alnum.length <= 3) return '[MASKED_ACK:***]';
  return `[MASKED_ACK:***${alnum.slice(-3)}]`;
}

/**
 * Blocks disallowed file/photo/EXIF/audio/video payload keys before validation
 * or local storage writes.
 */
export function findDisallowedUploadKeys(payload) {
  if (!payload || typeof payload !== 'object') return [];
  const lowerSet = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  return Object.keys(payload).filter((key) => {
    const value = payload[key];
    if (value === undefined || value === null || value === '') return false;
    return lowerSet.has(key.toLowerCase());
  });
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes
 * CSV cells safely per RFC 4180.
 */
export function escapeCsvCell(rawValue) {
  let str = rawValue === null || rawValue === undefined ? '' : String(rawValue);
  str = redactFreeText(str, { max: 1000, multiline: false });
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Strips query/fragment where unneeded and rejects unsafe URLs for external
 * share or display contexts. Official portal URLs with intentional routing
 * query parameters are validated separately via `isOfficialGovernmentUrl`.
 */
export function sanitizeExportUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  return stripUrlForSharing(safe) || safe;
}

/**
 * Returns a storage-safe clone of a tracker record with all free-text fields
 * scrubbed, acknowledgement reference masked, and any accidental reporter
 * metadata removed.
 */
export function scrubRecordForPublicShare(record) {
  if (!record || typeof record !== 'object') return null;
  return {
    id: sanitizePlainText(record.id, { max: 64, multiline: false }),
    dataKind: record.dataKind === 'synthetic_sample' ? 'synthetic_sample' : 'local_draft',
    jurisdictionId: sanitizePlainText(record.jurisdictionId, { max: 48, multiline: false }),
    districtLabel: redactFreeText(record.districtLabel || '', { max: 80, multiline: false }),
    localityTierId: sanitizePlainText(record.localityTierId, { max: 48, multiline: false }),
    departmentTrackId: sanitizePlainText(record.departmentTrackId, { max: 48, multiline: false }),
    serviceVariationId: sanitizePlainText(record.serviceVariationId, { max: 48, multiline: false }),
    failureTypeId: sanitizePlainText(record.failureTypeId, { max: 48, multiline: false }),
    priorityContextId: sanitizePlainText(record.priorityContextId, { max: 48, multiline: false }),
    wardLabel: redactFreeText(record.wardLabel || '', { max: 60, multiline: false }),
    corridorLabel: redactFreeText(record.corridorLabel || '', { max: 100, multiline: false }),
    landmarkNote: redactFreeText(record.landmarkNote || '', { max: 120, multiline: false }),
    assetCode: sanitizePlainText(record.assetCode || '', { max: 40, multiline: false }).toUpperCase(),
    darkPoleCount: Number.isFinite(Number(record.darkPoleCount)) ? Math.max(1, Math.min(500, Math.round(Number(record.darkPoleCount)))) : 1,
    maskedAckRef: maskAcknowledgementRef(record.maskedAckRef || record.acknowledgementRef || ''),
    observedDate: sanitizePlainText(record.observedDate || '', { max: 10, multiline: false }),
    reportedDate: sanitizePlainText(record.reportedDate || '', { max: 10, multiline: false }),
    officialReceiptDueDate: sanitizePlainText(record.officialReceiptDueDate || '', { max: 10, multiline: false }),
    trackingStatus: sanitizePlainText(record.trackingStatus || 'draft_not_submitted', { max: 40, multiline: false }),
    summaryNote: redactFreeText(record.summaryNote || '', { max: 500, multiline: true }),
    wardOwnershipVerified: Boolean(record.wardOwnershipVerified),
    closureEvents: Array.isArray(record.closureEvents)
      ? record.closureEvents.map((ev) => ({
          id: sanitizePlainText(ev.id || '', { max: 48, multiline: false }),
          eventDate: sanitizePlainText(ev.eventDate || '', { max: 10, multiline: false }),
          status: sanitizePlainText(ev.status || '', { max: 40, multiline: false }),
          evidenceIds: Array.isArray(ev.evidenceIds)
            ? ev.evidenceIds.map((id) => sanitizePlainText(id, { max: 48, multiline: false })).filter(Boolean)
            : [],
          note: redactFreeText(ev.note || '', { max: 300, multiline: true }),
        }))
      : [],
    createdAtDate: sanitizePlainText(record.createdAtDate || '', { max: 10, multiline: false }),
    updatedAtDate: sanitizePlainText(record.updatedAtDate || '', { max: 10, multiline: false }),
  };
}

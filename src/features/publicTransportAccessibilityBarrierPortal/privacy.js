/**
 * @file privacy.js
 * @description Data-minimization, redaction, safe URL handling, CSV formula-injection
 * neutralization, and public-exposure safeguards for the Public Transport
 * Accessibility Audit and Barrier Resolution Portal (#6897, #6917).
 *
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js so redaction and URL validation stay consistent.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const TRANSIT_REDACTION_PATTERNS = [
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]', 'OTP or passcode'],
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]', 'vehicle registration number'],
  [/\b\d{2}[\s-]?BH[\s-]?\d{4}[\s-]?[A-HJ-NP-Z]{1,2}\b/gi, '[REDACTED_VEHICLE]', 'vehicle registration number'],
  [
    /\b(?:dob|d\.o\.b\.?|date\s+of\s+birth)\s*[:=-]?\s*(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b/gi,
    '[REDACTED_DOB]',
    'date of birth',
  ],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]', 'IFSC code'],
  [
    /\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi,
    '[REDACTED_UPI]',
    'UPI handle',
  ],
  [
    /\b(?:udid|disability\s*id|cert(?:ificate)?\s*(?:no\.?|id)?)\s*[:#-]?\s*[A-Z0-9/-]{6,22}\b/gi,
    '[REDACTED_DISABILITY_ID]',
    'UDID or disability certificate ID',
  ],
  [
    /\b(?:pnr|ticket|booking|pass)\s*(?:no\.?|id|#)?\s*[:=-]?\s*[A-Z0-9-]{6,16}\b/gi,
    '[REDACTED_TICKET_REF]',
    'ticket or PNR reference',
  ],
  [
    /\b(?:cmp|comp|rti|cpgrams|railmadad|complaint|grievance|ref)\s*[:#/-]?\s*[A-Z0-9/-]{5,24}\b/gi,
    '[REDACTED_REF]',
    'complaint or RTI reference ID',
  ],
  [
    /\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|room)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    '[REDACTED_ADDRESS]',
    'house or flat number',
  ],
  [
    /\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi,
    '[REDACTED_ACCOUNT]',
    'bank account number',
  ],
];

const BASE_REDACTION_LABELS = [
  ['[REDACTED_EMAIL]', 'email address'],
  ['[REDACTED_PHONE]', 'phone number'],
  ['[REDACTED_AADHAAR]', 'Aadhaar-like number'],
  ['[REDACTED_PAN]', 'PAN-like identifier'],
  ['[REDACTED_LOCATION]', 'exact GPS coordinates'],
  ['[REDACTED_REF]', 'reference ID'],
  ['[REDACTED_SECRET]', 'token or credential'],
  ['[REDACTED_ID]', 'ID document number'],
];

/**
 * Strips markup, control characters, secrets, personal identifiers, and
 * transit-specific reference IDs from free-text input.
 */
export function redactBarrierText(value, { max = 900, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let output = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of TRANSIT_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    output = output.replace(pattern, replacement);
    pattern.lastIndex = 0;
  }
  return output.trim().slice(0, max);
}

/**
 * Reports sensitive identifier categories found in input text so the UI can
 * display an immediate privacy warning before saving or exporting.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = new Set();
  const cleaned = sanitizePlainText(value, { max: 2500, multiline: true });
  const afterBase = minimizeForExternal(cleaned);

  if (afterBase !== cleaned) {
    for (const [marker, label] of BASE_REDACTION_LABELS) {
      if (afterBase.includes(marker)) findings.add(label);
    }
  }

  for (const [pattern, , label] of TRANSIT_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) findings.add(label);
    pattern.lastIndex = 0;
  }

  return Array.from(findings);
}

/**
 * Accepts only valid HTTPS URLs without embedded credentials or control chars.
 */
export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Strips query parameters and hash fragments before displaying or exporting URLs.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Prevents spreadsheet formula injection (OWASP CSV injection) and quotes cells.
 */
export function escapeCsvCell(value) {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function safeEnumToken(value, fallback, max = 48) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline: false })
    .replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned || fallback;
}

function safeDateToken(value) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max: 10, multiline: false });
  return /^\d{4}-\d{2}-\d{2}$/.test(cleaned) ? cleaned : '';
}

/**
 * Sanitizes a local barrier audit draft prior to localStorage persistence.
 * Marks drafts explicitly as local-only and never publicly submitted.
 */
export function sanitizeAuditDraftForStorage(draft) {
  const input = draft && typeof draft === 'object' ? draft : {};
  return {
    id: safeEnumToken(input.id, `draft-${Date.now()}`, 80),
    shortTitle: redactBarrierText(input.shortTitle || '', { max: 120, multiline: false }),
    generalLandmark: redactBarrierText(input.generalLandmark || '', { max: 140, multiline: false }),
    stateId: safeEnumToken(input.stateId, 'other_incomplete', 40),
    areaType: safeEnumToken(input.areaType, 'unsure', 40),
    transportMode: safeEnumToken(input.transportMode, 'bus_stop_shelter', 40),
    barrierCategory: safeEnumToken(input.barrierCategory, 'step_free_access', 40),
    operatorType: safeEnumToken(input.operatorType, 'unknown', 40),
    urgency: safeEnumToken(input.urgency, 'routine_audit', 40),
    observedDate: safeDateToken(input.observedDate),
    stage: safeEnumToken(input.stage, 'audit_observed', 40),
    factualObservation: redactBarrierText(input.factualObservation || '', { max: 700, multiline: true }),
    publicLocationConfirmed: Boolean(input.publicLocationConfirmed),
    excludeSensitiveDataConfirmed: Boolean(input.excludeSensitiveDataConfirmed),
    dataKind: 'local_draft_only',
    publicSubmission: false,
    updatedAt: sanitizePlainText(String(input.updatedAt || ''), { max: 32, multiline: false }),
  };
}

/**
 * Builds a strictly minimized, public-safe projection of a draft.
 * Prevents exact dates, free-text personal references, IDs, or unredacted notes
 * from appearing in any public/shared listing or summary.
 */
export function buildPublicSafeProjection(draft) {
  const sanitized = sanitizeAuditDraftForStorage(draft);
  const observationWarnings = detectSensitiveData(draft?.factualObservation || '');
  const titleWarnings = detectSensitiveData(draft?.shortTitle || '');
  const landmarkWarnings = detectSensitiveData(draft?.generalLandmark || '');
  const redactionsApplied = Array.from(
    new Set([...observationWarnings, ...titleWarnings, ...landmarkWarnings]),
  );

  return {
    id: sanitized.id,
    shortTitle: sanitized.shortTitle || 'Accessibility barrier note',
    generalAreaOnly: sanitized.generalLandmark
      ? sanitized.generalLandmark.replace(/\[REDACTED_[^\]]+\]/g, '[detail removed]')
      : 'General area omitted',
    stateId: sanitized.stateId,
    areaType: sanitized.areaType,
    transportMode: sanitized.transportMode,
    barrierCategory: sanitized.barrierCategory,
    stage: sanitized.stage,
    observationMonth: sanitized.observedDate ? sanitized.observedDate.slice(0, 7) : 'Unknown month',
    factualSummary: sanitized.factualObservation
      ? sanitized.factualObservation.replace(/\[REDACTED_[^\]]+\]/g, '[detail removed]')
      : 'No public observation text included.',
    visibility: 'private_preview_only_not_published',
    redactionsApplied,
    containsRedactedPlaceholders: redactionsApplied.length > 0,
  };
}

/**
 * Strips any sensitive fields from a correction report note before copying.
 */
export function sanitizeCorrectionNote(value) {
  return redactBarrierText(value, { max: 500, multiline: true });
}

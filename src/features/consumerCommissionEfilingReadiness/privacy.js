/**
 * @file privacy.js
 * @description Data-minimization, redaction, HTTPS-only URL enforcement, and
 * CSV formula-injection protection for the Consumer Commission E-Filing
 * Readiness and Case Progress Assistant (#6900).
 *
 * Reuses repository-shared helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js so sensitive identifiers are scrubbed before local
 * storage, draft previews, or user-initiated downloads.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { MAX_TEXT_LENGTH } from './schema.js';

const CONSUMER_REDACTION_PATTERNS = [
  // OTP / PIN / passcode
  [/\b(?:otp|pin|passcode|mpin)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Card-like 13–19 digit sequences (spaced or dashed)
  [/\b(?:\d{4}[\s-]){3}\d{1,7}\b/g, '[REDACTED_CARD]'],
  // Bank / account numbers prefixed by account labels
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // IFSC codes (e.g., SBIN0001234)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (e.g., name@oksbi, user@ybl)
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm|apl|axl)\b/gi, '[REDACTED_UPI]'],
  // Consumer commission case, diary, filing, appeal, revision, NCH, or e-Jagriti IDs
  [
    /\b(?:CC|DC|SC|NC|DCDRC|SCDRC|NCDRC|FA|RP|EA|MA|RA|ED|EJG|NCH|CONF|DOCKET|DIARY)[/-][A-Z0-9/-]{3,}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
  // Spaced official case / complaint / filing / diary reference numbers
  [
    /\b(?:case|complaint|filing|diary|docket)\s*(?:no\.?|number|id|#)\s*[:=-]?\s*[A-Z0-9][A-Z0-9/-]{2,}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
  // House / flat / plot / door / street numbers
  [
    /\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|ward\s*no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,14}\b/gi,
    '[REDACTED_ADDRESS]',
  ],
];

/**
 * Strips markup, secrets, personal identifiers, financial credentials, and
 * consumer commission case/filing IDs from free-text input.
 */
export function redactConsumerNote(value, { max = MAX_TEXT_LENGTH, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of CONSUMER_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Reports human-readable categories of sensitive data detected in text so the
 * UI can display an accessible privacy notice explaining what was masked.
 */
export function detectSensitivePatterns(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 4000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);

  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('exact GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('grievance reference ID');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('credential or token');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('government ID number');
  }

  for (const [pattern, replacement] of CONSUMER_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(replacement.replace(/^\[REDACTED_|\]$/g, '').toLowerCase().replace(/_/g, ' '));
    }
    pattern.lastIndex = 0;
  }

  return Array.from(new Set(findings));
}

/**
 * Permits HTTPS URLs only and rejects embedded credentials, control chars,
 * and non-HTTPS schemes (javascript:, data:, http:, file:, etc.).
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Removes query strings and fragments before displaying or exporting an HTTPS URL.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const text = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a local case-progress entry before saving to browser storage or exporting.
 */
export function sanitizeProgressEntryForStorage(entry = {}) {
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    shortLabel: redactConsumerNote(entry.shortLabel || '', { max: 100, multiline: false }),
    stateId: sanitizePlainText(String(entry.stateId || 'other'), { max: 40, multiline: false }),
    forumLevel: sanitizePlainText(String(entry.forumLevel || 'district'), { max: 20, multiline: false }),
    stage: sanitizePlainText(String(entry.stage || 'pre_filing'), { max: 40, multiline: false }),
    checkedDate: sanitizePlainText(String(entry.checkedDate || ''), { max: 10, multiline: false }),
    nextActionDate: sanitizePlainText(String(entry.nextActionDate || ''), { max: 10, multiline: false }),
    sourceConfirmed: Boolean(entry.sourceConfirmed),
    notes: redactConsumerNote(entry.notes || '', { max: MAX_TEXT_LENGTH, multiline: true }),
    dataKind: 'local_private_note',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 25, multiline: false }),
  };
}

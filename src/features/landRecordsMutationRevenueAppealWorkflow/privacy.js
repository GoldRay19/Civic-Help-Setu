/**
 * @file privacy.js
 * @description Allowlisted HTTPS enforcement, personal-data redaction, safe
 * URL handling, and CSV formula-injection neutralization for the Land Records
 * Mutation and Revenue Appeal Workflow (#7275).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  CHECKPOINT_STATUSES,
  MAX_DRAFT_NOTES,
  MAX_NOTE_LENGTH,
  MUTATION_TRIGGERS,
  STATE_IDS,
  CASE_POSTURES,
  WORKFLOW_STAGES,
  isValidIsoDate,
} from './schema.js';

/**
 * Strictly allowlisted official Indian government and statutory repository hosts.
 * Subdomains of an allowlisted host are matched explicitly (`host === d || host.endsWith('.' + d)`).
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'dolr.gov.in',
  'dilrmp.gov.in',
  'indiacode.nic.in',
  'sci.gov.in',
  'ecourts.gov.in',
  'upbhulekh.gov.in',
  'vaad.up.nic.in',
  'igrsup.gov.in',
  'mahabhumi.gov.in',
  'bhulekh.mahabhumi.gov.in',
  'landrecords.karnataka.gov.in',
  'bhoomi.karnataka.gov.in',
  'eservices.tn.gov.in',
  'mpbhulekh.gov.in',
  'rcms.mp.gov.in',
  'apnakhata.rajasthan.gov.in',
  'anyror.gujarat.gov.in',
  'revenuedepartment.gujarat.gov.in',
]);

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN / passcode
  [/\b(?:otp|pin|passcode|password)\s*[:=-]?\s*[A-Za-z0-9]{4,12}\b/gi, '[REDACTED_OTP]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm|ibl)\b/gi, '[REDACTED_UPI]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Bank account references
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Deed / Mutation / Case / Khata / Survey identifiers labeled with a number
  [/\b(?:deed|mutation|ferfar|case|appeal|khata|khatauni|gata|khasra|survey|patta|ulpin|rtc)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*[A-Z0-9/-]{3,24}\b/gi, '[REDACTED_PARCEL_REF]'],
  // Explicit labeled names (e.g., "Owner: Ramesh Kumar", "Heir - Sita Devi")
  [/\b(?:owner|buyer|seller|heir|appellant|respondent|applicant|name)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\b/g, '[REDACTED_NAME]'],
  // Exact GPS coordinates with 4+ decimals
  [/-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g, '[REDACTED_COORDS]'],
];

/**
 * Redacts personal, financial, parcel-identifying, and secret patterns before
 * storing locally or exporting any note text.
 */
export function redactCivicNote(value, { max = MAX_NOTE_LENGTH, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max: max * 2, multiline });
  let output = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    output = output.replace(pattern, replacement);
  }
  return output.trim().slice(0, max);
}

/**
 * Returns unique human-readable labels of sensitive pattern types detected in input.
 */
export function detectSensitivePatterns(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2500, multiline: true });
  const baseRedacted = minimizeForExternal(cleaned);

  if (baseRedacted !== cleaned) {
    if (baseRedacted.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (baseRedacted.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (baseRedacted.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (baseRedacted.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (baseRedacted.includes('[REDACTED_ID]')) findings.push('ID document number');
    if (baseRedacted.includes('[REDACTED_REF]')) findings.push('application/reference ID');
    if (baseRedacted.includes('[REDACTED_LOCATION]')) findings.push('coordinates');
    if (baseRedacted.includes('[REDACTED_SECRET]')) findings.push('credential/token');
  }

  for (const [pattern, label] of EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').toLowerCase().replace(/_/g, ' '));
    }
    pattern.lastIndex = 0;
  }

  return Array.from(new Set(findings));
}

/**
 * Validates that a URL uses HTTPS, has no credentials, and returns the normalized URL or ''.
 */
export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Checks whether a hostname matches the strict official government allowlist.
 */
export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string' || !hostname.trim()) return false;
  const host = hostname.trim().toLowerCase();
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

/**
 * Returns a clean, query-stripped HTTPS URL only if its host is allowlisted.
 * Otherwise returns `''`.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  try {
    const parsed = new URL(valid);
    if (!isAllowedOfficialHost(parsed.hostname)) return '';
    const stripped = stripUrlForSharing(valid);
    return stripped && stripped.startsWith('https://') ? stripped : `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '';
  }
}

/**
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Validates and redacts a full local preparation draft before persistence or export.
 */
export function sanitizeDraftForStorage(draft) {
  const src = draft && typeof draft === 'object' ? draft : {};
  const stateId = STATE_IDS.includes(src.stateId) ? src.stateId : 'UP';
  const triggerId = MUTATION_TRIGGERS.includes(src.triggerId) ? src.triggerId : 'inheritance';
  const postureId = CASE_POSTURES.includes(src.postureId) ? src.postureId : 'undisputed';
  const anchorDate = isValidIsoDate(src.anchorDate) ? src.anchorDate.trim() : '';

  const validStageIds = new Set(WORKFLOW_STAGES.map((s) => s.id));
  const rawNotes = Array.isArray(src.notes) ? src.notes.slice(0, MAX_DRAFT_NOTES) : [];
  const notes = rawNotes
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: sanitizePlainText(String(item.id || `note-${idx + 1}`), { max: 64, multiline: false }),
      title: redactCivicNote(item.title || 'Preparation note', { max: 100, multiline: false }),
      body: redactCivicNote(item.body || '', { max: MAX_NOTE_LENGTH, multiline: true }),
      stageId: validStageIds.has(item.stageId) ? item.stageId : 'overview',
      noteDate: isValidIsoDate(item.noteDate) ? item.noteDate.trim() : '',
      updatedAt: sanitizePlainText(String(item.updatedAt || ''), { max: 25, multiline: false }),
    }))
    .filter((item) => item.body.length > 0);

  const docChecks = {};
  if (src.docChecks && typeof src.docChecks === 'object') {
    for (const [k, v] of Object.entries(src.docChecks)) {
      const cleanKey = sanitizePlainText(k, { max: 80, multiline: false });
      if (cleanKey && typeof v === 'boolean') docChecks[cleanKey] = v;
    }
  }

  const checkpointStatuses = {};
  if (src.checkpointStatuses && typeof src.checkpointStatuses === 'object') {
    for (const [k, v] of Object.entries(src.checkpointStatuses)) {
      const cleanKey = sanitizePlainText(k, { max: 80, multiline: false });
      if (cleanKey && CHECKPOINT_STATUSES.includes(v)) checkpointStatuses[cleanKey] = v;
    }
  }

  const hearingChecks = {};
  if (src.hearingChecks && typeof src.hearingChecks === 'object') {
    for (const [k, v] of Object.entries(src.hearingChecks)) {
      const cleanKey = sanitizePlainText(k, { max: 80, multiline: false });
      if (cleanKey && typeof v === 'boolean') hearingChecks[cleanKey] = v;
    }
  }

  return {
    schemaVersion: '1.0.0',
    dataKind: 'local_draft_unverified',
    stateId,
    triggerId,
    postureId,
    anchorDate,
    docChecks,
    checkpointStatuses,
    hearingChecks,
    notes,
    updatedAt: new Date().toISOString().slice(0, 19) + 'Z',
  };
}

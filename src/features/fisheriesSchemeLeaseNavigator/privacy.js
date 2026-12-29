/**
 * Privacy-conscious sanitization, redaction, safe HTTPS URL enforcement,
 * and CSV formula-injection neutralization for the Fisheries Scheme &
 * Pond Lease Notice Navigator (#6451).
 *
 * Reuses repository-standard utilities:
 * - src/utils/dataMinimization.js
 * - src/utils/safeContent.js
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_RE = /\b[a-zA-Z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi;
const OTP_RE = /\b(otp|one[\s-]?time[\s-]?password|pin)\s*[:=#-]?\s*\d{4,8}\b/gi;
const BANK_ACCOUNT_RE = /\b(a\/c|acct|account(?:\s*no\.?|\s*number)?)\s*[:=#-]?\s*\d{6,18}\b/gi;

// Fisheries- and lease-specific identifiers masked to last 2 chars when non-empty.
const NFDP_ID_RE = /\b(NFDP(?:[-\s/]?ID)?)\s*[:=#-]?\s*([A-Z0-9/-]{5,24})\b/gi;
const SOCIETY_REG_RE = /\b(FCS|SHG|FFPO|COOP(?:ERATIVE)?)(?:\s*REG(?:\.?|NO\.?)?)?\s*[:=#-]\s*([A-Z0-9/-]{4,24})\b/gi;
const LABELED_REF_RE =
  /\b(patta|lease|notice|tender|auction|e-?bid|khasra|khata|plot|dag|gata|mouza|application|app|beneficiary|passbook|ack(?:nowledgement)?|inward|challan|docket|grievance|appeal|file)(?:\s*(?:id|no\.?|num(?:ber)?|ref(?:erence)?))?\s*[:=#-]\s*([A-Z0-9][A-Z0-9/_-]{3,28})\b/gi;

function maskKeepTail(raw) {
  const compact = String(raw || '').replace(/[^A-Za-z0-9]/g, '');
  if (!compact) return '[MASKED_REF]';
  const tail = compact.slice(-2).toUpperCase();
  return `[MASKED_REF:**${tail}]`;
}

/**
 * Redacts personal data, secrets, banking identifiers, OTPs, and fisheries/lease
 * reference numbers from user-entered text before saving locally or exporting.
 */
export function redactFisheriesText(value, { max = 2000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';

  let out = minimizeForExternal(cleaned);
  out = out.replace(IFSC_RE, '[REDACTED_IFSC]');
  out = out.replace(UPI_RE, '[REDACTED_UPI]');
  out = out.replace(OTP_RE, (_, label) => `${label}: [REDACTED_OTP]`);
  out = out.replace(BANK_ACCOUNT_RE, (_, label) => `${label}: [REDACTED_ACCOUNT]`);
  out = out.replace(NFDP_ID_RE, (_, label, val) => `${label}: ${maskKeepTail(val)}`);
  out = out.replace(SOCIETY_REG_RE, (_, label, val) => `${label}: ${maskKeepTail(val)}`);
  out = out.replace(LABELED_REF_RE, (_, label, val) => `${label}: ${maskKeepTail(val)}`);

  return out.trim();
}

/**
 * Masks a standalone user-entered reference ID (e.g., notice/application/patta ref)
 * while keeping only the last 2 alphanumeric characters for personal recall.
 */
export function maskReferenceId(rawValue) {
  const cleaned = sanitizePlainText(rawValue, { max: 80, multiline: false });
  if (!cleaned) return '';
  if (cleaned.startsWith('[MASKED_REF:')) return cleaned;
  return maskKeepTail(cleaned);
}

/**
 * Returns true if text appears to contain unmasked sensitive data.
 * Used to display non-blocking privacy guidance notices before saving/exporting.
 */
export function detectSensitiveInput(value) {
  const text = sanitizePlainText(value, { max: 5000, multiline: true });
  if (!text) return false;
  const redacted = redactFisheriesText(text, { max: 5000, multiline: true });
  return redacted !== text;
}

/**
 * Strictly enforces HTTPS-only external government URLs.
 * Rejects http:, javascript:, data:, file:, credentials, or control chars.
 */
export function safeHttpsGovUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Strips query strings and fragments before displaying/sharing reference URLs.
 */
export function cleanShareableUrl(value) {
  const safe = safeHttpsGovUrl(value);
  if (!safe) return '';
  return stripUrlForSharing(safe) || safe;
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and safely quotes CSV cells.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Recursively sanitizes and redacts a draft case object prior to storage or export.
 */
export function sanitizeCaseRecord(record) {
  if (!record || typeof record !== 'object') return null;

  const timeline = Array.isArray(record.timeline)
    ? record.timeline.map((event) => ({
        id: sanitizePlainText(event?.id || '', { max: 64, multiline: false }),
        date: sanitizePlainText(event?.date || '', { max: 20, multiline: false }),
        stage: sanitizePlainText(event?.stage || '', { max: 40, multiline: false }),
        note: redactFisheriesText(event?.note || '', { max: 600, multiline: true }),
      }))
    : [];

  const checklistStatus = {};
  if (record.checklistStatus && typeof record.checklistStatus === 'object') {
    for (const [key, val] of Object.entries(record.checklistStatus)) {
      const safeKey = sanitizePlainText(key, { max: 80, multiline: false });
      if (safeKey) checklistStatus[safeKey] = Boolean(val);
    }
  }

  return {
    id: sanitizePlainText(record.id || '', { max: 64, multiline: false }),
    isSyntheticSample: Boolean(record.isSyntheticSample),
    title: redactFisheriesText(record.title || '', { max: 120, multiline: false }),
    stateId: sanitizePlainText(record.stateId || 'other_state_ut', { max: 40, multiline: false }),
    districtLabel: redactFisheriesText(record.districtLabel || '', { max: 80, multiline: false }),
    localityTier: sanitizePlainText(record.localityTier || 'gram_panchayat', { max: 40, multiline: false }),
    departmentTrack: sanitizePlainText(record.departmentTrack || 'fisheries_dept', { max: 40, multiline: false }),
    serviceVariation: sanitizePlainText(record.serviceVariation || 'scheme_application', { max: 40, multiline: false }),
    beneficiaryType: sanitizePlainText(record.beneficiaryType || 'individual_fisher', { max: 40, multiline: false }),
    waterbodyType: sanitizePlainText(record.waterbodyType || 'gram_panchayat_pond', { max: 40, multiline: false }),
    areaHectares: typeof record.areaHectares === 'number' && Number.isFinite(record.areaHectares) ? record.areaHectares : null,
    leaseYears: Number.isInteger(record.leaseYears) ? record.leaseYears : null,
    maskedRef: maskReferenceId(record.maskedRef || ''),
    targetDeadline: sanitizePlainText(record.targetDeadline || '', { max: 20, multiline: false }),
    currentStage: sanitizePlainText(record.currentStage || 'authority_check', { max: 40, multiline: false }),
    status: sanitizePlainText(record.status || 'preparing', { max: 40, multiline: false }),
    notes: redactFisheriesText(record.notes || '', { max: 1000, multiline: true }),
    checklistStatus,
    timeline,
    createdAt: sanitizePlainText(record.createdAt || '', { max: 32, multiline: false }),
    updatedAt: sanitizePlainText(record.updatedAt || '', { max: 32, multiline: false }),
  };
}

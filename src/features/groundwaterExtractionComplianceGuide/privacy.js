/**
 * @file privacy.js
 * @description Data minimization, PII/secret redaction, official HTTPS URL validation,
 * CSV formula-injection neutralization, and public-vs-private payload allow-listing
 * for the Groundwater Extraction Permission and Borewell Compliance Guide (#6876).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DRAFT_SCHEMA_VERSION = 1;
export const MAX_IMPORT_BYTES = 16384; // 16 KB limit for offline private draft restore
export const OFFICIAL_GOV_HOST_SUFFIXES = ['.gov.in', '.nic.in'];

const EXTRA_GROUNDWATER_PATTERNS = [
  // OTP / PIN / passcode values
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian drilling rig / vehicle registration numbers (e.g., KA 01 AB 1234, MH-12-DE-4567)
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE_OR_RIG]'],
  // Bank IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // House, flat, plot, door, survey, khasra, khata numbers
  [
    /\b(?:house|flat|apt|apartment|door|plot|survey|khasra|khata|gat|h\.?no\.?|s\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,16}\b/gi,
    '[REDACTED_PROPERTY_ID]',
  ],
  // Groundwater NOC / Borewell / Rig / RTI / Grievance / Board application IDs
  [
    /\b(?:NOC|CGWA|CGWB|KGWA|UPGWD|GSDA|DJB|CMWSSB|WALTA|RIG|BW|RTI|APP|CMP|COMP)[-/][A-Z0-9/-]{3,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Bank account numbers with labels
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Decimal GPS coordinate pairs (2+ decimal places, including optional N/S/E/W)
  [
    /(?<!\d)-?\d{1,3}\.\d{2,}\s*[°]?\s*[NSns]?\s*[,;/]\s*-?\d{1,3}\.\d{2,}\s*[°]?\s*[EWew]?(?!\d)/g,
    '[REDACTED_LOCATION]',
  ],
  // Standalone 8+ digit identifiers (utility meter numbers, consumer IDs, etc.)
  [/(?<!\d)\d{8,18}(?!\d)/g, '[REDACTED_NUMBER]'],
];

/**
 * Strips markup, secrets, personal identifiers, property/survey numbers,
 * coordinates, and application reference IDs from free-text inputs.
 */
export function redactGroundwaterNote(value, { max = 800, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_GROUNDWATER_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects sensitive pattern categories present in text so the UI can warn users
 * transparently before saving locally or generating a public correction payload.
 */
export function detectSensitivePatterns(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);

  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('token or credential');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('ID document number');
  }

  for (const [pattern, label] of EXTRA_GROUNDWATER_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(
        label
          .replace(/^\[REDACTED_|\]$/g, '')
          .replaceAll('_', ' ')
          .toLowerCase(),
      );
    }
    pattern.lastIndex = 0;
  }

  return Array.from(new Set(findings));
}

/**
 * Allows strictly HTTPS URLs with no embedded credentials or dangerous protocols.
 */
export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Verifies whether a URL is a strict HTTPS official Indian government host (.gov.in / .nic.in).
 */
export function isOfficialGovUrl(rawUrl) {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_GOV_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

/**
 * Strips query parameters and fragments from an HTTPS URL before sharing or displaying.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes CSV formula injection (`=`, `+`, `-`, `@`, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Allowed public correction issue types.
 */
export const CORRECTION_ISSUE_TYPES = [
  'outdated_rule_or_date',
  'broken_or_moved_url',
  'conflicting_notices',
  'wrong_authority_or_tier',
  'missing_local_body_rule',
  'accessibility_or_clarity',
];

/**
 * Builds a strictly allow-listed public correction report payload.
 * Guarantees private notes, case labels, checklist progress, owner identity,
 * and exact location/coordinates can never leak into public views or issue drafts.
 */
export function buildPublicSourceCorrectionPayload(input = {}, catalogSources = [], reportedOn = '2026-12-29') {
  const errors = [];
  const recordId = sanitizePlainText(String(input.recordId ?? ''), { max: 80, multiline: false });
  const issueType = sanitizePlainText(String(input.issueType ?? ''), { max: 60, multiline: false });
  const rawSummary = String(input.summary ?? '');
  const checkedUrlRaw = String(input.sourceUrlChecked ?? '').trim();

  const source = catalogSources.find((entry) => entry.id === recordId);
  if (!recordId || !source) {
    errors.push('Select a valid source record from the catalog.');
  }
  if (!CORRECTION_ISSUE_TYPES.includes(issueType)) {
    errors.push('Select the type of issue you found.');
  }

  const trimmedRaw = sanitizePlainText(rawSummary, { max: 600, multiline: true });
  if (trimmedRaw.length < 15) {
    errors.push('Describe the discrepancy in at least 15 characters without personal data.');
  }

  const sensitiveFindings = detectSensitivePatterns(rawSummary);
  const sanitizedSummary = redactGroundwaterNote(rawSummary, { max: 500, multiline: true });

  let sourceUrlChecked = '';
  if (checkedUrlRaw) {
    sourceUrlChecked = safeShareableHttpsUrl(checkedUrlRaw);
    if (!sourceUrlChecked) {
      errors.push('Replacement or checked URL must be a valid HTTPS link without credentials.');
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      sensitiveFindings,
      payload: null,
    };
  }

  // Strict allow-list: intentionally excludes privateNotes, caseTag, checklist, name, email, phone, coordinates.
  return {
    ok: true,
    errors: [],
    sensitiveFindings,
    payload: {
      schemaVersion: DRAFT_SCHEMA_VERSION,
      visibility: 'public_sanitized_report',
      recordId: source.id,
      ruleVersion: source.ruleVersion || 'unspecified',
      geography: source.geography,
      issueType,
      sanitizedSummary,
      sourceUrlChecked: sourceUrlChecked || safeShareableHttpsUrl(source.url) || 'none_provided',
      reportedOn: sanitizePlainText(String(reportedOn), { max: 16, multiline: false }),
      privacyNote: 'Personal identifiers, case notes, and coordinates are excluded from this public report.',
    },
  };
}

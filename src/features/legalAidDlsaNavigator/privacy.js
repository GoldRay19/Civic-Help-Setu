/**
 * @file privacy.js
 * @description Privacy minimization, automatic PII/case-identifier redaction,
 * and strict official HTTPS .gov.in / .nic.in URL enforcement (#7309).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_LEGAL_AID_PATTERNS = [
  // OTP / PIN / passcode
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Court CNR number (16 alphanumeric starting with 4 letters)
  [/\b[A-Z]{4}[0-9A-Z]{12}\b/g, '[REDACTED_CNR]'],
  // Legal aid / LSAMS / FIR / Case / UDID references
  [/\b(?:LSAMS|DLSA|SLSA|TLSC|FIR|CASE|UDID|CR|SLP|WP|APP)[-/][A-Z0-9/-]{3,}\b/gi, '[REDACTED_LEGAL_REF]'],
  // Labeled personal names
  [/\b(?:name|applicant|accused|victim|complainant|petitioner|advocate)\s*[:=-]\s*[A-Za-z][A-Za-z.\s]{1,40}(?=[,;\n]|$)/gi, '[REDACTED_NAME]'],
];

const PATTERN_LABELS = [
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, 'OTP or PIN'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, 'IFSC code'],
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, 'UPI handle'],
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, 'bank account number'],
  [/\b[A-Z]{4}[0-9A-Z]{12}\b/g, 'CNR case number'],
  [/\b(?:LSAMS|DLSA|SLSA|TLSC|FIR|CASE|UDID|CR|SLP|WP|APP)[-/][A-Z0-9/-]{3,}\b/gi, 'case/LSAMS/FIR reference'],
  [/\b(?:name|applicant|accused|victim|complainant|petitioner|advocate)\s*[:=-]\s*[A-Za-z][A-Za-z.\s]{1,40}(?=[,;\n]|$)/gi, 'personal name'],
];

/**
 * Checks that a URL is HTTPS and hosted strictly on a .gov.in or .nic.in domain.
 */
export function isOfficialGovUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'gov.in' || host.endsWith('.gov.in') || host === 'nic.in' || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

/**
 * Returns a clean, query-stripped official URL or '' if rejected.
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (!isOfficialGovUrl(rawUrl)) return '';
  return stripUrlForSharing(safeHttpUrl(rawUrl));
}

/**
 * Redacts HTML/control chars, base secrets/PII, and legal-aid-specific
 * identifiers from free-text inputs before saving locally or exporting.
 */
export function redactLegalAidNote(value, { max = 600, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_LEGAL_AID_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Lists human-readable names of sensitive categories detected without ever
 * echoing the sensitive value itself.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('ID document number');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('credential or token');
  }
  for (const [pattern, label] of PATTERN_LABELS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) findings.push(label);
  }
  return [...new Set(findings)];
}

/**
 * Sanitizes a progress note record prior to localStorage persistence.
 */
export function sanitizeProgressNoteForStorage(entry) {
  if (!entry || typeof entry !== 'object') {
    return {
      id: 'note-invalid',
      label: '',
      stageId: 'preparing_docs',
      noteText: '',
      nextFollowUpDate: '',
      createdAt: '',
      redactedFlags: [],
    };
  }
  const combinedRaw = `${entry.label || ''}\n${entry.noteText || ''}`;
  return {
    id: sanitizePlainText(String(entry.id || `note-${Date.now()}`), { max: 60, multiline: false }),
    label: redactLegalAidNote(entry.label || '', { max: 80, multiline: false }),
    stageId: sanitizePlainText(String(entry.stageId || 'preparing_docs'), { max: 50, multiline: false }),
    noteText: redactLegalAidNote(entry.noteText || '', { max: 600, multiline: true }),
    nextFollowUpDate: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.nextFollowUpDate || ''))
      ? String(entry.nextFollowUpDate)
      : '',
    createdAt: sanitizePlainText(String(entry.createdAt || ''), { max: 40, multiline: false }),
    redactedFlags: Array.isArray(entry.redactedFlags)
      ? entry.redactedFlags.map((f) => sanitizePlainText(String(f), { max: 40, multiline: false })).slice(0, 8)
      : detectSensitiveData(combinedRaw),
  };
}

/**
 * Sanitizes an admin source-record draft for local-only storage/export.
 */
export function sanitizeAdminDraft(draft) {
  if (!draft || typeof draft !== 'object') return {};
  return {
    id: sanitizePlainText(String(draft.id || ''), { max: 80, multiline: false }).toLowerCase(),
    title: redactLegalAidNote(draft.title || '', { max: 160, multiline: false }),
    authority: redactLegalAidNote(draft.authority || '', { max: 160, multiline: false }),
    tier: sanitizePlainText(String(draft.tier || 'district'), { max: 20, multiline: false }),
    jurisdiction: redactLegalAidNote(draft.jurisdiction || '', { max: 120, multiline: false }),
    sourceUrl: sanitizePlainText(String(draft.sourceUrl || '').trim(), { max: 300, multiline: false }),
    lastVerifiedAt: sanitizePlainText(String(draft.lastVerifiedAt || '').trim(), { max: 20, multiline: false }),
    ruleVersion: sanitizePlainText(String(draft.ruleVersion || '').trim(), { max: 60, multiline: false }),
    freshnessState: sanitizePlainText(String(draft.freshnessState || 'verified'), { max: 20, multiline: false }),
    dataKind: sanitizePlainText(String(draft.dataKind || 'official_reference'), { max: 30, multiline: false }),
    notes: redactLegalAidNote(draft.notes || '', { max: 500, multiline: true }),
  };
}

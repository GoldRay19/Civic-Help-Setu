/**
 * Privacy & data-minimization helpers for Fire Safety Certificate Verification
 * and Building Complaint Navigator (#7324).
 *
 * Reuses repository-shared helpers from `src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`, plus domain-specific detectors/redactors for
 * fire NOC serials, flat/unit numbers, OTPs, and payment identifiers.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'photo',
  'photos',
  'image',
  'images',
  'documentFile',
  'certificatePdf',
]);

const DOMAIN_REDACT_PATTERNS = [
  // Fire NOC / FSC / certificate serial patterns
  [/\b(?:NOC|FSC|FCC|FIRE|DFS|MFS|KSFES|TNFRS|TSFIRE)[/\s-]?[A-Z0-9]{2,}[/\s-]?[A-Z0-9-]{3,}\b/gi, '[REDACTED_CERT_REF]'],
  // Grievance / complaint IDs
  [/\b(?:CMP|IGRS|CPGRAMS|RTI|REQ|ACK)[/\s-]?[0-9]{4,}[A-Z0-9/-]*\b/gi, '[REDACTED_TICKET]'],
  // Private flat / apartment / unit numbers
  [/\b(?:flat|apt|apartment|unit|room|door)\s*(?:no\.?|number|#)?\s*[-:]?\s*[A-Z]?\d{1,5}[A-Z]?\b/gi, '[REDACTED_UNIT]'],
  // OTP values
  [/\b(?:otp|one[\s-]?time[\s-]?password)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI IDs
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okhdfcbank|okaxis|okicici|oksbi|paytm)\b/gi, '[REDACTED_UPI]'],
  // Card-like 13-19 digit sequences
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

const LEGAL_JUDGMENT_PATTERNS = [
  /\b(?:unsafe|death\s*trap|illegal\s+building|corrupt|bribe|fraud|criminal|guaranteed\s+fire|definitely\s+unlicensed|definitely\s+safe)\b/i,
];

export function redactNavigatorText(input = '') {
  if (input === null || input === undefined) return '';
  let out = sanitizePlainText(String(input), { max: 2000, multiline: true });
  out = redactSecrets(out);
  out = redactPersonalData(out);
  for (const [pattern, replacement] of DOMAIN_REDACT_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function detectSensitiveData(input = '') {
  if (typeof input !== 'string' || !input.trim()) {
    return { hasSensitiveData: false, findings: [] };
  }
  const findings = [];
  const baseRedacted = redactPersonalData(redactSecrets(input));
  if (baseRedacted !== input) {
    if (baseRedacted.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (baseRedacted.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (baseRedacted.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (baseRedacted.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (baseRedacted.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (baseRedacted.includes('[REDACTED_SECRET]')) findings.push('credential/token');
    if (baseRedacted.includes('[REDACTED_REF]')) findings.push('reference/ticket ID');
  }
  for (const [pattern, marker] of DOMAIN_REDACT_PATTERNS) {
    const fresh = new RegExp(pattern.source, pattern.flags);
    if (fresh.test(input)) {
      if (marker === '[REDACTED_CERT_REF]') findings.push('certificate/NOC serial number');
      else if (marker === '[REDACTED_TICKET]') findings.push('complaint/grievance ticket ID');
      else if (marker === '[REDACTED_UNIT]') findings.push('private flat/unit number');
      else if (marker === '[REDACTED_OTP]') findings.push('OTP code');
      else if (marker === '[REDACTED_IFSC]' || marker === '[REDACTED_UPI]' || marker === '[REDACTED_CARD]') {
        findings.push('financial/payment identifier');
      }
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings: [...new Set(findings)],
  };
}

export function detectJudgmentalLanguage(input = '') {
  if (typeof input !== 'string' || !input.trim()) {
    return { hasJudgmentalTerms: false, warning: '' };
  }
  const matched = LEGAL_JUDGMENT_PATTERNS.some((re) => re.test(input));
  return {
    hasJudgmentalTerms: matched,
    warning: matched
      ? 'Avoid declaring a building "unsafe", "safe", "illegal", or alleging wrongdoing. State only observable facts so competent authorities can inspect objectively.'
      : '',
  };
}

export function hasDisallowedUploadKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.keys(obj).some((k) => DISALLOWED_UPLOAD_KEYS.includes(k));
}

export function stripUploadsAndRedactDraft(draft) {
  if (!draft || typeof draft !== 'object') return {};
  const cleaned = {};
  for (const [key, value] of Object.entries(draft)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) continue;
    if (typeof value === 'string') {
      cleaned[key] = redactNavigatorText(value);
    } else if (Array.isArray(value)) {
      cleaned[key] = value.map((item) =>
        typeof item === 'string' ? redactNavigatorText(item) : item,
      );
    } else if (value && typeof value === 'object') {
      cleaned[key] = stripUploadsAndRedactDraft(value);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function sanitizeShareableOfficialUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

/**
 * @file privacy.js
 * @description Privacy-first & patient-identity protection helpers for Issue #7822.
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds biomedical-waste-specific safeguards:
 * - Redacts patient identifiers (UHID, MRN, IPD/OPD numbers, ward/bed tags,
 *   case sheets, discharge summaries, bag bar-code manifests)
 * - Redacts labeled patient, clinician, witness, or whistleblower names
 * - Redacts Aadhaar, PAN, EPIC, Passport, phone, email, UPI, bank/IFSC,
 *   OTP/passwords/tokens, and high-precision GPS coordinates (5+ decimals)
 * - Enforces HTTPS-only allowlisted official .gov.in / .nic.in URLs
 * - Validates masked incident references (rejects unmasked IDs/phones/PAN)
 * - Neutralizes spreadsheet formulas (CWE-1236) for CSV exports
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'cpcb.nic.in',
  'cpcb.gov.in',
  'moef.gov.in',
  'greentribunal.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'www.india.gov.in',
  'india.gov.in',
  'www.indiacode.nic.in',
  'indiacode.nic.in',
  'www.mpcb.gov.in',
  'mpcb.gov.in',
  'kspcb.karnataka.gov.in',
  'www.tnpcb.gov.in',
  'tnpcb.gov.in',
  'dpcc.delhi.gov.in',
  'dpccocmms.nic.in',
  'kspcb.kerala.gov.in',
  'www.uppcb.up.gov.in',
  'uppcb.up.gov.in',
  'upocmms.nic.in',
  'gpcb.gujarat.gov.in',
]);

const BLOCKED_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'shorturl.at',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export const DISALLOWED_UPLOAD_KEYS = new Set([
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'photo',
  'photos',
  'image',
  'images',
  'video',
  'audio',
  'blob',
  'dataurl',
  'base64',
  'medicalrecord',
  'patientrecord',
  'dischargesummary',
]);

const BIOMEDICAL_REDACTION_PATTERNS = Object.freeze([
  {
    key: 'patient_clinical_id',
    label: 'Patient / clinical identifier (UHID, MRN, IPD, OPD, Case Sheet)',
    pattern:
      /\b(?:uhid|mrn|ipd(?:\s*(?:no|number|id))?|opd(?:\s*(?:no|number|id))?|case\s*(?:sheet|no|id)|discharge\s*(?:summary|id)|patient\s*id|reg(?:istration)?\s*no\.?\s*for\s*patient)\s*[:=#-]?\s*[A-Z0-9/_-]{2,24}\b/gi,
    replacement: '[REDACTED-PATIENT-ID]',
  },
  {
    key: 'ward_bed_reference',
    label: 'Ward / bed number linked to a patient',
    pattern: /\b(?:ward|bed|room|icu\s*bed)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9-]{1,10}\b/gi,
    replacement: '[REDACTED-WARD-BED]',
  },
  {
    key: 'barcode_manifest',
    label: 'Waste bag bar-code / manifest identifier',
    pattern:
      /\b(?:bar[\s-]*code|manifest(?:\s*(?:no|number|id|log))?|bag\s*(?:id|code|tag)|qr\s*code\s*id)\s*[:=#-]?\s*[A-Z0-9/_-]{4,32}\b/gi,
    replacement: '[REDACTED-MANIFEST-ID]',
  },
  {
    key: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'email',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    pattern:
      /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'high_precision_gps',
    label: 'High-precision GPS coordinates (5+ decimals)',
    pattern: /[-+]?\d{1,2}\.\d{5,}\s*[,/]\s*[-+]?\d{1,3}\.\d{5,}/g,
    replacement: '[REDACTED-COORDS]',
  },
  {
    key: 'bank_or_ifsc',
    label: 'Bank account or IFSC code',
    pattern: /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED-BANK]',
  },
  {
    key: 'secret_or_otp',
    label: 'OTP / password / token / secret',
    pattern: /\b(?:otp|pin|password|passcode|token|secret)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    key: 'labeled_person_name',
    label: 'Labeled patient, clinician, witness, or whistleblower name',
    pattern:
      /(?<!REDACTED-)\b(?:patient|doctor|dr\.?|nurse|staff|occupier|complainant|informant|witness|whistleblower|driver|handler|relative|attendant|respondent|accused)(?:\s+name)?\s*[:=-]\s*(?!\[?REDACTED)(?!ID\b)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|phone|mobile|email|near|from|with|and|for|reported|observed|found|stored|is|was|has|in|to|by|after)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

export function sanitizePlainLine(value, maxLength = 240) {
  return sanitizePlainText(value, { max: maxLength, multiline: false });
}

export function scanSensitiveText(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const rule of BIOMEDICAL_REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (regex.test(text)) {
      findings.push({ key: rule.key, label: rule.label });
    }
  }
  return findings;
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string' || !text) {
    return { sanitized: '', redactedCount: 0, findings: [] };
  }

  let sanitized = text;
  const findings = [];
  let redactedCount = 0;

  for (const rule of BIOMEDICAL_REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let matched = false;
    sanitized = sanitized.replace(regex, () => {
      matched = true;
      redactedCount += 1;
      return rule.replacement;
    });
    if (matched) {
      findings.push({ key: rule.key, label: rule.label });
    }
  }

  // Secondary defense-in-depth pass via shared repository redactors.
  const repoPass = redactPersonalData(redactSecrets(sanitized));
  if (repoPass !== sanitized) {
    sanitized = repoPass;
    redactedCount += 1;
    if (!findings.some((f) => f.key === 'repo_data_minimization')) {
      findings.push({
        key: 'repo_data_minimization',
        label: 'Additional personal identifier or secret pattern',
      });
    }
  }

  return { sanitized, redactedCount, findings };
}

export function hasDisallowedUploadKey(input) {
  if (!input || typeof input !== 'object') return false;
  return Object.keys(input).some((key) =>
    DISALLOWED_UPLOAD_KEYS.has(key.toLowerCase().replace(/[^a-z0-9]/g, '')),
  );
}

export function stripDisallowedUploadKeys(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const cleaned = {};
  for (const [key, value] of Object.entries(input)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!DISALLOWED_UPLOAD_KEYS.has(normalized)) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string' || !hostname) return false;
  const host = hostname.toLowerCase();
  if (host === 'localhost' || IPV4_PATTERN.test(host) || host.includes(':')) {
    return false;
  }
  if (BLOCKED_SHORTENERS.has(host)) return false;
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

export function safeOfficialHttpsUrl(rawUrl, options = {}) {
  const { allowAnyOfficialGov = false } = options;
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) return null;

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || IPV4_PATTERN.test(host) || host.includes(':')) {
    return null;
  }
  if (BLOCKED_SHORTENERS.has(host)) return null;

  if (isAllowedOfficialHost(host)) return parsed.href;
  if (
    allowAnyOfficialGov &&
    (host.endsWith('.gov.in') || host.endsWith('.nic.in'))
  ) {
    return parsed.href;
  }
  return null;
}

export function safeShareableOfficialOrigin(rawUrl) {
  const safe = safeOfficialHttpsUrl(rawUrl, { allowAnyOfficialGov: true });
  return safe ? stripUrlForSharing(safe) : '';
}

export function validateMaskedIncidentRef(value) {
  const cleaned = sanitizePlainLine(value, 48).toUpperCase();
  if (!cleaned) {
    return {
      valid: false,
      value: '',
      error: 'Enter a short masked incident reference (for example, BMW-MH-2026-014).',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9/_-]{2,31}$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Use only letters, digits, hyphens, slashes, or underscores (3–32 characters).',
    };
  }
  if (/\b\d{10,}\b/.test(cleaned) || /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not enter phone numbers, Aadhaar-like numbers, or long unmasked IDs.',
    };
  }
  if (/^[A-Z]{5}\d{4}[A-Z]$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not enter a PAN identifier as an incident reference.',
    };
  }
  if (/\b(?:UHID|MRN|IPD|OPD)/i.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not include patient identifiers (UHID, MRN, IPD, OPD) in the reference.',
    };
  }
  return { valid: true, value: cleaned, error: '' };
}

export function neutralizeCsvCell(value) {
  const raw = sanitizePlainLine(String(value ?? ''), 500);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

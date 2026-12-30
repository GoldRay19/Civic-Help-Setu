/**
 * Privacy, content safety, unsafe-instruction, unverified-ETA, and operational
 * redaction safeguards for the Critical Public-Service Power Outage Dashboard (#8349).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { DASHBOARD_META } from './catalog.js';

const EXTRA_PERSONAL_PATTERNS = [
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  [/\b(?:DDMA|SDMA|DISCOM|ULB|OUT|INC|RPT|GRV|TKT|ACK|REF|CA|BP|EMP)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  [/\b(?:UDID|PMJAY|ABHA|RATION|METER|CONSUMER|ACCOUNT)\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi, '[REDACTED_ID]'],
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  [/\b(?:flat|house|door|plot|apt|apartment)\s*(?:no\.?|#|:)?\s*[A-Z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
];

const UNSAFE_TECHNICAL_PATTERNS = [
  {
    code: 'bypass_protection',
    label: 'Do not publish instructions to bypass breakers, RCDs, earthing, or meters.',
    pattern: /\b(?:bypass|bridge|short(?:\s+out)?|override|disable)\b[^.\n]{0,36}\b(?:breaker|mcb|rcd|elcb|fuse|meter|earth(?:ing)?|relay|trip)\b/i,
  },
  {
    code: 'improvised_fuse',
    label: 'Do not publish instructions to replace fuses with wire, foil, nails, or coins.',
    pattern: /\b(?:replace|wrap|jump|fix|stuff)\b[^.\n]{0,36}\b(?:fuse)\b[^.\n]{0,36}\b(?:wire|foil|copper|coin|nail)\b|\b(?:copper\s+wire|aluminum\s+foil|tin\s+foil)\b[^.\n]{0,28}\bfuse\b/i,
  },
  {
    code: 'backfeed_generator',
    label: 'Do not publish instructions to backfeed a generator into a wall socket or household main panel.',
    pattern: /\b(?:back\s*feed|plug\s+(?:a\s+)?generator\s+into|suicide\s+cord|double[- ]male\s+(?:plug|cord))\b|\bgenerator\b[^.\n]{0,40}\b(?:wall\s+(?:socket|outlet)|main\s+switch)\b/i,
  },
  {
    code: 'live_high_voltage_tampering',
    label: 'Do not publish DIY instructions to open transformers, substations, or splice live lines.',
    pattern: /\b(?:open|climb|touch|cut|splice|tap|repair|reset)\b[^.\n]{0,36}\b(?:transformer|substation|11\s*kv|33\s*kv|overhead\s+line|live\s+(?:wire|cable|line)|distribution\s+panel|feeder\s+pillar)\b/i,
  },
  {
    code: 'indoor_generator_exhaust',
    label: 'Do not instruct residents to run fuel generators indoors or in enclosed spaces.',
    pattern: /\b(?:run|operate|place|keep)\b[^.\n]{0,30}\b(?:diesel|petrol|fuel|gas)\s+generator\b[^.\n]{0,30}\b(?:indoors?|inside|basement|stairwell|closed\s+room)\b/i,
  },
];

const UNVERIFIED_ETA_PATTERNS = [
  /\b(?:guaranteed|definitely|certainly|100%|confirmed)\b[^.\n]{0,40}\b(?:restor(?:ed|ation)|power(?:\s+\w+)?\s+back|supply(?:\s+\w+)?\s+back|back\s+(?:by|at|in)|online)\b/i,
  /\b(?:eta|restor(?:ed|ation)|power(?:\s+\w+)?\s+back|supply(?:\s+\w+)?\s+back)\b[^.\n]{0,28}\b(?:by|at|in)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm|hrs?|hours?|mins?|minutes?)\b/i,
  /\bwill\s+be\s+back\s+(?:in|by|at)\s+\d{1,2}/i,
];

const SENSITIVE_OPERATIONAL_KEYS = new Set([
  'fuelReserveLiters',
  'fuelLevelPercent',
  'generatorSerial',
  'generatorModel',
  'securityCode',
  'gatePin',
  'staffContact',
  'staffPhone',
  'directorPhone',
  'patientCount',
  'icuOccupancy',
  'residentCount',
  'exactCoordinates',
  'latitude',
  'longitude',
  'lat',
  'lng',
  'scadaEndpoint',
  'ipAddress',
  'networkCredentials',
  'substationPassword',
  'internalExtension',
  'batterySerial',
  'privateNotes',
]);

const ALLOWED_EVIDENCE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

/**
 * Strips markup, control characters, secrets, personal contact data, and
 * fine-grained identifiers from text destined for public display or storage.
 */
export function redactPublicText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_PERSONAL_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic redaction modified input text.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactPublicText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Scans text for unsafe electrical DIY instructions before storage/publishing.
 */
export function detectUnsafeTechnicalInstructions(value = '') {
  const text = sanitizePlainText(String(value ?? ''), { max: 4000, multiline: true });
  const matches = [];
  for (const rule of UNSAFE_TECHNICAL_PATTERNS) {
    if (rule.pattern.test(text)) {
      matches.push({ code: rule.code, message: rule.label });
    }
  }
  return {
    unsafe: matches.length > 0,
    matches,
  };
}

/**
 * Blocks unverified updates/reports from asserting confirmed restoration ETAs.
 */
export function detectUnverifiedRestorationEstimate(
  value = '',
  { verificationState = 'unverified_report', hasVerifiedEta = false } = {},
) {
  const text = sanitizePlainText(String(value ?? ''), { max: 4000, multiline: true });
  const isOfficiallyVerified = verificationState === 'verified_official';
  const assertsEta = UNVERIFIED_ETA_PATTERNS.some((pattern) => pattern.test(text));
  const blocked = !isOfficiallyVerified && (assertsEta || Boolean(hasVerifiedEta));
  return {
    blocked,
    assertsEta,
    reason: blocked
      ? 'Restoration time estimates can only be published from verified official utility sources.'
      : '',
  };
}

/**
 * Strips sensitive operational fields from an essential-service facility record.
 */
export function stripSensitiveOperationalFields(record = {}) {
  if (!record || typeof record !== 'object') return {};
  const clean = {};
  for (const [key, value] of Object.entries(record)) {
    if (SENSITIVE_OPERATIONAL_KEYS.has(key)) continue;
    if (typeof value === 'string') {
      clean[key] = redactPublicText(value, { max: 400, multiline: false });
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      clean[key] = stripSensitiveOperationalFields(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Produces a masked contact summary safe for self-view metadata headers.
 */
export function maskContactSummary(contact = null) {
  if (!contact || typeof contact !== 'object') return null;
  const phoneDigits = String(contact.phone || '').replace(/\D/g, '');
  const email = String(contact.email || '').trim();
  const maskedPhone = phoneDigits.length >= 4 ? `••••••${phoneDigits.slice(-4)}` : phoneDigits ? '••••' : '';
  let maskedEmail = '';
  const atIndex = email.indexOf('@');
  if (atIndex > 0) {
    const local = email.slice(0, atIndex);
    const domain = email.slice(atIndex + 1);
    maskedEmail = `${local[0]}***@${domain}`;
  }
  const cleanName = sanitizePlainText(contact.contactName || '', { max: 80, multiline: false });
  return {
    contactLabel: cleanName ? `${cleanName[0]}***` : 'Reporter',
    maskedPhone,
    maskedEmail,
  };
}

/**
 * Validates uploaded evidence metadata (never allows active markup, executables,
 * path traversal, or oversized files).
 */
export function validateEvidenceMetadata(fileMeta = {}) {
  const errors = [];
  if (!fileMeta || typeof fileMeta !== 'object') {
    return { valid: false, errors: ['Evidence metadata must be an object.'], sanitized: null };
  }
  const rawName = String(fileMeta.fileName || '').trim();
  const hasPathTraversal = /\.\.|[/\\]/.test(rawName);
  const safeName = sanitizePlainText(rawName.replace(/[/\\]/g, '_').replace(/\.\./g, ''), {
    max: 120,
    multiline: false,
  });
  const mimeType = String(fileMeta.mimeType || '').trim().toLowerCase();
  const sizeBytes = Number(fileMeta.sizeBytes);

  if (!safeName || hasPathTraversal) {
    errors.push('Provide a simple filename without folders or ".." path segments.');
  }
  if (!ALLOWED_EVIDENCE_MIME_TYPES.has(mimeType)) {
    errors.push('Only JPEG, PNG, WebP, or PDF evidence files are accepted.');
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > DASHBOARD_META.maxEvidenceBytes) {
    errors.push('Evidence file size must be between 1 byte and 5 MB.');
  }
  if (fileMeta.referenceUrl && !safeOfficialUrl(fileMeta.referenceUrl)) {
    errors.push('Evidence reference link must be a valid http(s) URL.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized:
      errors.length === 0
        ? {
            id: sanitizePlainText(fileMeta.id || `ev_${Date.now()}`, { max: 60, multiline: false }),
            fileName: safeName,
            mimeType,
            sizeBytes,
            uploadedAt: fileMeta.uploadedAt || DASHBOARD_META.referenceAsOf,
            classification: 'restricted_evidence',
          }
        : null,
  };
}

/**
 * Validates an http(s) URL and removes query strings / fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

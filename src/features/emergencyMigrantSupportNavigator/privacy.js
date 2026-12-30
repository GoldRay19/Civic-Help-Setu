/**
 * @file privacy.js
 * @description Privacy, identity-document blocking, anti-worker-list guardrails,
 * HTTPS official-host allowlisting, and CSV formula neutralization (#8099).
 *
 * Reuses src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl, safeTelHref } from '../../utils/safeContent.js';
import { ALLOWED_OFFICIAL_HOSTS, RECORD_KINDS, VERIFICATION_STATUSES } from './schema.js';

const OFFICIAL_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS.map((h) => h.toLowerCase()));

/**
 * Keys forbidden anywhere in saved state, exports, or public record projections
 * to guarantee zero identity-document collection and zero published worker lists.
 */
export const DISALLOWED_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'documentScan',
  'documentCopy',
  'aadhaar',
  'aadhaarNumber',
  'uidNumber',
  'pan',
  'panNumber',
  'passport',
  'passportNumber',
  'visa',
  'visaNumber',
  'visaStatus',
  'immigrationStatus',
  'workPermit',
  'nationality',
  'rationCardNumber',
  'epicNumber',
  'voterId',
  'drivingLicence',
  'uanNumber',
  'eshramNumber',
  'bocwId',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'otp',
  'pin',
  'password',
  'cvv',
  'photo',
  'selfie',
  'image',
  'biometric',
  'fingerprint',
  'iris',
  'workerList',
  'workers',
  'workerNames',
  'roster',
  'attendanceSheet',
  'employeeList',
  'employerName',
  'contractorPhone',
  'homeAddress',
]);

const EXTRA_REDACTION_RULES = Object.freeze([
  {
    category: 'IMMIGRATION_OR_ID',
    re: /\b(?:visa|passport|work\s*permit|immigration|alien\s*reg|frro|oci|pio|nrc|citizenship)\s*(?:no|number|id|status)?\s*[:#=-]?\s*[A-Z0-9/-]{3,24}\b/gi,
    replacement: '[REDACTED_IMMIGRATION_ID]',
  },
  {
    category: 'BENEFIT_OR_GOV_ID',
    re: /\b(?:uan|e-?shram|epfo|esic|bocw|upbocw|mbocwwb|ration\s*(?:card|no|number)|nfsa\s*(?:id|no)|pm-?jay|abha|epic|voter\s*id|dl\s*no)\s*[:#=-]?\s*[A-Z0-9/-]{5,24}\b/gi,
    replacement: '[REDACTED_ID]',
  },
  {
    category: 'LABELED_AADHAAR',
    re: /\b(?:aadhaar|aadhar|uid)\s*(?:no|number|id)?\s*[:#=-]?\s*\d[\d\s-]{8,14}\d\b/gi,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    category: 'CARD_NUMBER',
    re: /\b(?:\d{4}[\s-]){3}\d{1,7}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    category: 'BANK_ACCOUNT',
    re: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    category: 'IFSC',
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    category: 'UPI_ID',
    re: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl|fbl|kotak|sbi)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    category: 'OTP_OR_PIN',
    re: /\b(?:otp|pin|cvv|mpin|passcode|security\s*code)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    category: 'CASE_REF',
    re: /\b(?:CLM|REG|APP|BEN|FIR|GDR|PNR|CPG|PGP|DLSA|SLSA|SHRAM)-[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  {
    category: 'LABELED_PERSON_NAME',
    re: /\b(?:full\s*name|worker\s*name|applicant\s*name|father(?:'s)?\s*name|mother(?:'s)?\s*name|spouse\s*name|employer\s*name|contractor\s*name|name)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,50}/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

const WORKER_LIST_PATTERNS = Object.freeze([
  /\b(?:worker\s*list|list\s*of\s*workers|labour\s*roster|migrant\s*list|employee\s*list|attendance\s*sheet|headcount\s*list)\b/i,
  /(?:^|\n)\s*(?:\d+[.)]|[-*•])\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}(?:\s*[,—-]\s*(?:age|phone|mob|aadhaar|id|site|bihar|up|odisha|wb|jharkhand|male|female|\d{2}))?/im,
]);

const IMMIGRATION_EXPOSURE_PATTERN = /\b(?:visa|passport|immigration\s*status|work\s*permit|undocumented|illegal\s*migrant|deportation|citizenship\s*proof)\b/i;

const SCAM_PAYMENT_PATTERN = /\b(?:processing\s*fee|advance\s*money|registration\s*charge|pay\s*now|transfer\s*money|send\s*otp|share\s*otp|upi\s*pay|agent\s*fee|seat\s*booking\s*fee|guaranteed\s*ticket)\b/i;

/**
 * Redacts personal data, identity documents, immigration identifiers, secrets,
 * financial IDs, and labeled names from any free-text input.
 */
export function redactSensitiveText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const rule of EXTRA_REDACTION_RULES) {
    out = out.replace(rule.re, rule.replacement);
  }
  return out;
}

/**
 * Inspects user-provided text for privacy, immigration, worker-list, or scam risks
 * without echoing back the raw sensitive values.
 */
export function detectRiskyContent(value = '') {
  const cleaned = sanitizePlainText(value, { max: 3000, multiline: true });
  if (!cleaned) {
    return {
      hasRisk: false,
      hasIdentityDoc: false,
      hasImmigrationDetails: false,
      hasWorkerListPattern: false,
      hasPaymentOrOtpDemand: false,
      categories: [],
    };
  }

  const categories = new Set();
  const baseOut = minimizeForExternal(cleaned);
  if (baseOut !== cleaned) {
    if (baseOut.includes('[REDACTED_AADHAAR]')) categories.add('AADHAAR');
    if (baseOut.includes('[REDACTED_PAN]')) categories.add('PAN');
    if (baseOut.includes('[REDACTED_PHONE]')) categories.add('PHONE');
    if (baseOut.includes('[REDACTED_EMAIL]')) categories.add('EMAIL');
    if (baseOut.includes('[REDACTED_ID]')) categories.add('IDENTITY_DOC');
    if (baseOut.includes('[REDACTED_SECRET]')) categories.add('SECRET');
    if (baseOut.includes('[REDACTED_REF]')) categories.add('REFERENCE_ID');
    if (baseOut.includes('[REDACTED_LOCATION]')) categories.add('COORDINATES');
  }

  for (const rule of EXTRA_REDACTION_RULES) {
    rule.re.lastIndex = 0;
    if (rule.re.test(cleaned)) categories.add(rule.category);
    rule.re.lastIndex = 0;
  }

  const hasImmigrationDetails =
    IMMIGRATION_EXPOSURE_PATTERN.test(cleaned) || categories.has('IMMIGRATION_OR_ID');

  const bulletLines = cleaned
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:\d+[.)]|[-*•])\s*[A-Za-z][A-Za-z\s.]{3,}/.test(line)).length;
  const hasWorkerListPattern =
    bulletLines >= 2 || WORKER_LIST_PATTERNS.some((re) => re.test(cleaned));

  const hasPaymentOrOtpDemand =
    SCAM_PAYMENT_PATTERN.test(cleaned) ||
    categories.has('OTP_OR_PIN') ||
    categories.has('UPI_ID');

  const hasIdentityDoc =
    categories.has('AADHAAR') ||
    categories.has('LABELED_AADHAAR') ||
    categories.has('PAN') ||
    categories.has('IDENTITY_DOC') ||
    categories.has('BENEFIT_OR_GOV_ID') ||
    categories.has('CARD_NUMBER') ||
    categories.has('BANK_ACCOUNT');

  if (hasImmigrationDetails) categories.add('IMMIGRATION_EXPOSURE');
  if (hasWorkerListPattern) categories.add('WORKER_LIST_RISK');
  if (hasPaymentOrOtpDemand) categories.add('PAYMENT_OR_OTP_RISK');

  return {
    hasRisk: categories.size > 0,
    hasIdentityDoc,
    hasImmigrationDetails,
    hasWorkerListPattern,
    hasPaymentOrOtpDemand,
    categories: Array.from(categories),
  };
}

/**
 * Recursively strips forbidden upload, identity, immigration, and worker-list keys.
 */
export function stripDisallowedKeys(payload, depth = 0) {
  if (depth >= 6 || payload === null || typeof payload !== 'object') {
    return payload;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  const blocked = new Set(DISALLOWED_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, value] of Object.entries(payload)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = stripDisallowedKeys(value, depth + 1);
  }
  return out;
}

/**
 * Validates that an outbound URL is HTTPS, has no embedded credentials,
 * and belongs to ALLOWED_OFFICIAL_HOSTS. Strips query strings and fragments.
 */
export function safeOfficialHttpsUrl(rawUrl = '') {
  const checked = safeHttpUrl(rawUrl);
  if (!checked || !checked.startsWith('https://')) return '';
  try {
    const parsed = new URL(checked);
    if (!OFFICIAL_HOST_SET.has(parsed.hostname.toLowerCase())) return '';
    return stripUrlForSharing(checked) || '';
  } catch {
    return '';
  }
}

/**
 * Checks whether a claimed URL belongs to the official allowlist without turning
 * an untrusted link into a clickable anchor.
 */
export function inspectClaimedUrl(rawUrl = '') {
  const text = sanitizePlainText(rawUrl, { max: 300, multiline: false });
  if (!text) {
    return { provided: false, isHttps: false, isAllowlistedOfficial: false, hostname: '' };
  }
  const checked = safeHttpUrl(text);
  if (!checked) {
    return { provided: true, isHttps: false, isAllowlistedOfficial: false, hostname: '' };
  }
  try {
    const parsed = new URL(checked);
    const hostname = parsed.hostname.toLowerCase();
    return {
      provided: true,
      isHttps: parsed.protocol === 'https:',
      isAllowlistedOfficial: parsed.protocol === 'https:' && OFFICIAL_HOST_SET.has(hostname),
      hostname,
    };
  } catch {
    return { provided: true, isHttps: false, isAllowlistedOfficial: false, hostname: '' };
  }
}

/**
 * Builds a sanitized tel: link for verified helplines only.
 */
export function safeConfirmedTelHref(value = '') {
  return safeTelHref(value);
}

/**
 * Public-view safety gate.
 * Ensures:
 * - Private drafts (`isPublicView === false`) never leak into public views.
 * - Unverified submissions can NEVER masquerade as confirmed official records.
 * - Forbidden keys and personal/worker-list content are never exposed publicly.
 */
export function toPublicServiceRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView === false) return null;
  const cleaned = stripDisallowedKeys(record);

  const isConfirmed = cleaned.recordKind === RECORD_KINDS.CONFIRMED_OFFICIAL;
  const safeUrl = isConfirmed ? safeOfficialHttpsUrl(cleaned.url || '') : '';
  const safeStatus = isConfirmed
    ? [VERIFICATION_STATUSES.CONFIRMED, VERIFICATION_STATUSES.AGING, VERIFICATION_STATUSES.STALE, VERIFICATION_STATUSES.VERIFY_LOCALLY].includes(cleaned.verificationStatus)
      ? cleaned.verificationStatus
      : VERIFICATION_STATUSES.VERIFY_LOCALLY
    : [VERIFICATION_STATUSES.UNVERIFIED, VERIFICATION_STATUSES.DISPUTED, VERIFICATION_STATUSES.EXPIRED].includes(cleaned.verificationStatus)
      ? cleaned.verificationStatus
      : VERIFICATION_STATUSES.UNVERIFIED;

  const combinedText = `${cleaned.title || ''} ${cleaned.summary || ''} ${cleaned.caveat || ''}`;
  const risk = detectRiskyContent(combinedText);
  if (risk.hasWorkerListPattern || risk.hasImmigrationDetails) {
    return null;
  }

  return {
    ...cleaned,
    url: safeUrl,
    verificationStatus: safeStatus,
    recordKind: isConfirmed ? RECORD_KINDS.CONFIRMED_OFFICIAL : RECORD_KINDS.UNVERIFIED_SUBMISSION,
  };
}

/**
 * Escapes a CSV cell and neutralizes spreadsheet formula injection (CWE-1236),
 * including when formula characters follow leading whitespace.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const trimmedLeading = str.replace(/^[ \u00A0]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(str) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safe = needsPrefix ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

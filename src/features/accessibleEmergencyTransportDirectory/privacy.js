/**
 * Privacy-minimization, disability-status/location redaction, and safe URL
 * helpers for the Accessible Emergency Transport Directory (#8042).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds safeguards so public reports and local
 * drafts never expose disability status, medical diagnoses, precise locations,
 * IDs, or personal contact details.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_PUBLIC_REPORT_PATTERNS = [
  // Email / UPI handles
  {
    label: 'contact',
    re: /\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g,
    replacement: '[REDACTED_CONTACT]',
  },
  // Notice / ticket / emergency reference IDs
  {
    label: 'reference_id',
    re: /\b(?:DDMA|SDMA|EVAC|TRP|AETD|CORR|NOTICE|REF|ACK|EMP|ID)-[A-Z0-9-]{3,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  // Disability / health / ration card numbers prefixed explicitly
  {
    label: 'card_id',
    re: /\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi,
    replacement: '[REDACTED_ID]',
  },
  // Long digit strings (landlines, bank accounts, IDs)
  {
    label: 'number',
    re: /\b\d{10,18}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
  // OTP / PIN codes
  {
    label: 'code',
    re: /\b(?:otp|passcode)\s*[:=-]?\s*\d{3,8}\b/gi,
    replacement: '[REDACTED_CODE]',
  },
  // Precise location markers: DMS coords, house/flat/door/plot numbers, labeled pincodes
  {
    label: 'precise_location',
    re: /\b\d{1,3}°\s*\d{1,2}['′]\s*(?:\d{1,2}(?:\.\d+)?["″]\s*)?[NSEW]\b/gi,
    replacement: '[REDACTED_LOCATION]',
  },
  {
    label: 'precise_location',
    re: /\b(?:house|flat|apt|apartment|door|plot|room|unit|quarter|h\.?\s*no\.?|d\.?\s*no\.?)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_LOCATION]',
  },
  {
    label: 'precise_location',
    re: /\b(?:pin\s*code|pincode|postal\s*code|pin)\s*[:#=-]?\s*\d{6}\b/gi,
    replacement: '[REDACTED_LOCATION]',
  },
  {
    label: 'precise_location',
    re: /\b(?:lat(?:itude)?|lon(?:gitude)?|lng)\s*[:=]?\s*-?\d{1,3}\.\d{2,}\b/gi,
    replacement: '[REDACTED_LOCATION]',
  },
  // Personal disability status / diagnosis disclosures (preserves infrastructure terms
  // like "wheelchair ramp missing" or "no audio announcement")
  {
    label: 'disability_status',
    re: /\b(?:i\s+am|my\s+child\s+is|my\s+mother\s+is|my\s+father\s+is|he\s+is|she\s+is|patient\s+is|resident\s+is|user\s+is)\s+(?:blind|deaf|mute|disabled|paraplegic|quadriplegic|autistic|wheelchair[- ]bound|bedridden|visually\s+impaired|hearing\s+impaired|mobility\s+impaired|intellectually\s+disabled)\b/gi,
    replacement: '[REDACTED_PERSONAL_STATUS]',
  },
  {
    label: 'disability_status',
    re: /\b(?:disability\s+status|medical\s+diagnosis|diagnosis|impairment\s+type|benchmark\s+disability|disability\s+percentage|udid\s+status)\s*[:=-]\s*[^.,;\n]{2,80}/gi,
    replacement: '[REDACTED_PERSONAL_STATUS]',
  },
  {
    label: 'disability_status',
    re: /\b(?:(?:i|we|he|she|they)\s+(?:have|has)|and\s+(?:have|has)|diagnosed\s+with|suffers?\s+from|living\s+with)\s+(?:cerebral\s+palsy|muscular\s+dystrophy|epilepsy|parkinson'?s|autism|schizophrenia|bipolar|dementia|paralysis|spinal\s+cord\s+injury|low\s+vision|deafness|blindness|dialysis|a\s+disability|multiple\s+disabilities)\b/gi,
    replacement: '[REDACTED_PERSONAL_STATUS]',
  },
  {
    label: 'disability_status',
    re: /\b(?:cerebral\s+palsy|muscular\s+dystrophy|paraplegic|quadriplegic|spinal\s+cord\s+injury)\b/gi,
    replacement: '[REDACTED_PERSONAL_STATUS]',
  },
];

/**
 * Strips markup, secrets, personal contact details, IDs, precise locations,
 * and personal disability-status disclosures from public-report or note text.
 */
export function redactPublicReportText(
  value = '',
  { max = 1000, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const { re, replacement } of EXTRA_PUBLIC_REPORT_PATTERNS) {
    masked = masked.replace(re, replacement);
  }
  return masked;
}

/**
 * Reports whether sensitive items were redacted and categorizes what matched,
 * so the UI can give clear plain-language feedback before local saving.
 */
export function detectPrivacyFlags(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1000,
    multiline: options.multiline ?? true,
  });
  const afterBase = minimizeForExternal(raw);
  const categories = new Set();

  if (afterBase !== raw) {
    if (afterBase.includes('[REDACTED_LOCATION]')) categories.add('precise_location');
    if (afterBase.includes('[REDACTED_PHONE]')) categories.add('contact');
    if (afterBase.includes('[REDACTED_EMAIL]')) categories.add('contact');
    if (
      afterBase.includes('[REDACTED_AADHAAR]') ||
      afterBase.includes('[REDACTED_PAN]') ||
      afterBase.includes('[REDACTED_ID]')
    ) {
      categories.add('card_id');
    }
    if (afterBase.includes('[REDACTED_REF]')) categories.add('reference_id');
    if (afterBase.includes('[REDACTED_SECRET]')) categories.add('secret');
  }

  let redacted = afterBase;
  for (const { label, re, replacement } of EXTRA_PUBLIC_REPORT_PATTERNS) {
    const next = redacted.replace(re, replacement);
    if (next !== redacted) categories.add(label);
    redacted = next;
  }

  return {
    changed: redacted !== raw,
    redacted,
    categories: Array.from(categories),
    hasDisabilityStatus: categories.has('disability_status'),
    hasPreciseLocation: categories.has('precise_location'),
  };
}

/**
 * Masks an optional reference code so only the last 4 characters appear.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), {
    max: 60,
    multiline: false,
  });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Returns a validated http(s) URL stripped of query params and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

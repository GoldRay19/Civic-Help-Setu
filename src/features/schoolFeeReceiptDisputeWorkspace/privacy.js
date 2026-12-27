/**
 * @file privacy.js
 * @description Deterministic privacy detection, redaction of personal, identity,
 * bank, and credential strings, safe HTTPS URL checks, reference masking, and
 * formula-injection-safe CSV escaping (#6094).
 */

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_RE = /\b\d{12}\b/g;
const GSTIN_RE = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const VOTER_ID_RE = /\b[A-Z]{3}\d{7}\b/gi;
const PASSPORT_RE = /\b[A-PR-WY][1-9]\d{6}\b/gi;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_RE =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|icici|hdfc)\b/gi;
const BANK_ACCOUNT_RE = /\b\d{9,18}\b/g;
const SECRET_RE =
  /\b(?:otp|passcode|password|pin|auth_?token|cvv|mpin|secret)\b\s*[:=]\s*\S+/gi;

const LABELED_BANK_REF_RE =
  /\b(A\/c|Account\s*(?:No\.?|Number)?|Bank\s*Account|IFSC|UTR|Cheque\s*No\.?|Card\s*No\.?)\s*(?:[:=#-]\s*|\s+(?=[A-Z0-9-]*\d))([A-Z0-9-]{6,22})/gi;

const LABELED_PERSONAL_RE =
  /\b(Student(?:\s+Name)?|Child(?:\s+Name)?|Parent(?:\s+Name)?|Guardian(?:\s+Name)?|Father(?:'s)?\s+Name|Mother(?:'s)?\s+Name|Admission\s*No\.?|Enrollment\s*No\.?|Roll\s*No\.?|Residential\s+Address|Home\s+Address)\s*[:=]\s*(?!\[REDACTED)([^\n,;]+)/gi;

const RELATION_CUE_RE =
  /\b(s\/o|d\/o|w\/o|c\/o|son\s+of|daughter\s+of|wife\s+of)\s+([A-Za-z][A-Za-z.\s]{1,40}?)(?=\s*(?:[,.;\n]|$))/gi;

const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3})/g;

const SPECIFIC_RULES = [
  { key: 'secret', group: 'credential', regex: SECRET_RE, replacement: '[REDACTED-SECRET]' },
  { key: 'gstin', group: 'tax', regex: GSTIN_RE, replacement: '[REDACTED-GSTIN]' },
  { key: 'pan', group: 'tax', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'upi', group: 'bank', regex: UPI_RE, replacement: '[REDACTED-UPI]' },
  { key: 'email', group: 'personal', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'ifsc', group: 'bank', regex: IFSC_RE, replacement: '[REDACTED-IFSC]' },
  { key: 'aadhaar_spaced', group: 'identity', regex: AADHAAR_SPACED_RE, replacement: '[REDACTED-AADHAAR]' },
  { key: 'voter_id', group: 'identity', regex: VOTER_ID_RE, replacement: '[REDACTED-VOTER-ID]' },
  { key: 'passport', group: 'identity', regex: PASSPORT_RE, replacement: '[REDACTED-PASSPORT]' },
];

const GENERIC_RULES = [
  { key: 'aadhaar_compact', group: 'identity', regex: AADHAAR_COMPACT_RE, replacement: '[REDACTED-AADHAAR]' },
  { key: 'phone', group: 'personal', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'bank_account', group: 'bank', regex: BANK_ACCOUNT_RE, replacement: '[REDACTED-BANK-ACCOUNT]' },
];

const SENSITIVE_FIELD_KEYS = new Set([
  'aadhaar',
  'aadhar',
  'pan',
  'gstin',
  'voterid',
  'passport',
  'password',
  'otp',
  'mpin',
  'cvv',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'utr',
  'phone',
  'mobile',
  'contactnumber',
  'email',
  'residentialaddress',
  'homeaddress',
]);

function cloneRegex(re) {
  return new RegExp(re.source, re.flags);
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isVerifiedOfficialGovUrl(url) {
  if (!isSafeHttpUrl(url)) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return (
      host.endsWith('.gov.in') ||
      host.endsWith('.nic.in') ||
      host === 'gov.in' ||
      host === 'nic.in'
    );
  } catch {
    return false;
  }
}

export function maskReference(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'Not provided';
  const cleaned = raw.replace(/\s+/g, '');
  if (cleaned.length <= 4) return 'XXXX';
  return `${'X'.repeat(Math.min(cleaned.length - 4, 8))}${cleaned.slice(-4)}`;
}

export function inspectSensitiveData(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return { hasSensitiveData: false, categories: [], groups: [] };
  }

  const categories = new Set();
  const groups = new Set();

  for (const rule of [...SPECIFIC_RULES, ...GENERIC_RULES]) {
    if (cloneRegex(rule.regex).test(raw)) {
      categories.add(rule.key);
      groups.add(rule.group);
    }
  }
  if (cloneRegex(LABELED_BANK_REF_RE).test(raw)) {
    categories.add('labeled_bank_ref');
    groups.add('bank');
  }
  if (cloneRegex(LABELED_PERSONAL_RE).test(raw)) {
    categories.add('labeled_personal');
    groups.add('personal');
  }
  if (cloneRegex(RELATION_CUE_RE).test(raw)) {
    categories.add('relation_cue');
    groups.add('personal');
  }
  if (cloneRegex(HONORIFIC_NAME_RE).test(raw)) {
    categories.add('person_name');
    groups.add('personal');
  }

  return {
    hasSensitiveData: categories.size > 0,
    categories: Array.from(categories),
    groups: Array.from(groups),
  };
}

export function redactSensitiveText(text) {
  let output = String(text ?? '');
  if (!output) return { text: '', redactedCategories: [] };

  const redactedCategories = new Set();

  for (const rule of SPECIFIC_RULES) {
    output = output.replace(cloneRegex(rule.regex), () => {
      redactedCategories.add(rule.key);
      return rule.replacement;
    });
  }

  output = output.replace(cloneRegex(LABELED_BANK_REF_RE), (_match, label) => {
    redactedCategories.add('labeled_bank_ref');
    return `${label}: [REDACTED-BANK-REF]`;
  });

  output = output.replace(cloneRegex(LABELED_PERSONAL_RE), (_match, label) => {
    redactedCategories.add('labeled_personal');
    const normalized = label.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z-]/g, '');
    return `${label}: [REDACTED-${normalized.toUpperCase() || 'PERSONAL'}]`;
  });

  output = output.replace(cloneRegex(RELATION_CUE_RE), (_match, cue) => {
    redactedCategories.add('relation_cue');
    return `${cue} [REDACTED-NAME]`;
  });

  output = output.replace(cloneRegex(HONORIFIC_NAME_RE), (_match, title) => {
    redactedCategories.add('person_name');
    return `${title} [REDACTED-NAME]`;
  });

  for (const rule of GENERIC_RULES) {
    output = output.replace(cloneRegex(rule.regex), () => {
      redactedCategories.add(rule.key);
      return rule.replacement;
    });
  }

  return {
    text: output,
    redactedCategories: Array.from(redactedCategories),
  };
}

export function deepRedactObject(value, keyHint = '') {
  const normalizedKey = String(keyHint).toLowerCase().replace(/[^a-z]/g, '');
  if (normalizedKey && SENSITIVE_FIELD_KEYS.has(normalizedKey)) {
    return '[REDACTED]';
  }
  if (typeof value === 'string') {
    return redactSensitiveText(value).text;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepRedactObject(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_FIELD_KEYS.has(k.toLowerCase().replace(/[^a-z]/g, ''))) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = deepRedactObject(v, k);
      }
    }
    return out;
  }
  return value;
}

export function csvSafeCell(value) {
  const raw = redactSensitiveText(String(value ?? '')).text.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function sanitizePlainText(value, maxLength = 500) {
  return String(value ?? '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export const SESSION_STORAGE_POLICY = Object.freeze({
  persistedToServer: false,
  usesLocalStorage: false,
  usesSessionStorage: false,
  usesCookies: false,
  hasPublicSubmissionFeed: false,
  retention: 'current-page-memory-only',
});

export const PUBLIC_SAFE_FIELDS = Object.freeze([
  'stateId',
  'modeId',
  'localBodyType',
  'barrierCategory',
  'stageId',
  'sourceId',
  'reportedStatus',
  'issueCategory',
]);

const SAFE_URL_PROTOCOLS = new Set(['https:']);

const SENSITIVE_RULES = [
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    token: '[REDACTED-AADHAAR]',
    pattern: /\b(?:\d{4}[\s-]\d{4}[\s-]\d{4}|[2-9]\d{11})\b/g,
  },
  {
    type: 'pan',
    label: 'PAN identifier',
    token: '[REDACTED-PAN]',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
  },
  {
    type: 'ifsc',
    label: 'Bank IFSC code',
    token: '[REDACTED-IFSC]',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    type: 'passport',
    label: 'Passport-like identifier',
    token: '[REDACTED-PASSPORT]',
    pattern: /\b[A-PR-WY][1-9]\d{6}\b/g,
  },
  {
    type: 'email',
    label: 'Email address',
    token: '[REDACTED-EMAIL]',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    type: 'phone',
    label: 'Indian phone number',
    token: '[REDACTED-PHONE]',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
  },
  {
    type: 'udid',
    label: 'UDID / disability certificate identifier',
    token: '[REDACTED-UDID]',
    pattern: /\b((?:udid|swavlamban|disability\s*cert(?:ificate)?)(?:\s*(?:id|no\.?|number|#))?\s*[:#=-]?\s*)[A-Z0-9/-]{6,22}\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'pnr_ticket',
    label: 'PNR / ticket / booking / pass number',
    token: '[REDACTED-TICKET-ID]',
    pattern: /\b((?:pnr|ticket|booking|concession\s*pass|bus\s*pass|smart\s*card)(?:\s*(?:id|no\.?|number|#))?\s*[:#=-]?\s*)[A-Z0-9/-]{6,20}\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'vehicle_reg',
    label: 'Vehicle registration number',
    token: '[REDACTED-VEHICLE-REG]',
    pattern: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g,
  },
  {
    type: 'badge_id',
    label: 'Driver / conductor badge or employee ID',
    token: '[REDACTED-STAFF-ID]',
    pattern: /\b((?:badge|conductor\s*id|driver\s*id|employee\s*id|staff\s*id)(?:\s*(?:no\.?|number|#))?\s*[:#=-]?\s*)[A-Z0-9/-]{3,16}\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'bank_account',
    label: 'Bank account number',
    token: '[REDACTED-BANK-ACCOUNT]',
    pattern: /\b((?:a\/c|acct|account)(?:\s*no\.?|\s*number)?\s*[:#=-]?\s*)\d{9,18}\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'secret',
    label: 'OTP / password / PIN credential',
    token: '[REDACTED-SECRET]',
    pattern: /\b((?:otp|password|passwd|passcode|pin)\s*[:#=-]?\s*)[^\s,;]{3,32}/gi,
    preserveGroup: 1,
  },
  {
    type: 'dob',
    label: 'Date of birth',
    token: '[REDACTED-DOB]',
    pattern: /\b((?:dob|date\s*of\s*birth|born\s*on)\s*[:#=-]?\s*)(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'person_name',
    label: 'Labeled personal name',
    token: '[REDACTED-NAME]',
    pattern: /\b((?:passenger|complainant|applicant|witness|guardian|contact\s*person|name)\s*(?:name)?\s*[:=-]\s*)[A-Za-z][A-Za-z.'\s-]{1,40}(?=[,;\n]|$)/gi,
    preserveGroup: 1,
  },
];

export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function detectSensitivePatterns(input) {
  const text = typeof input === 'string' ? input : String(input ?? '');
  if (!text) return [];
  const findings = [];
  for (const rule of SENSITIVE_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        count: matches.length,
      });
    }
  }
  return findings;
}

export function redactSensitiveText(input) {
  let text = typeof input === 'string' ? input : String(input ?? '');
  if (!text) return '';
  for (const rule of SENSITIVE_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (rule.preserveGroup) {
      text = text.replace(regex, `$1${rule.token}`);
    } else {
      text = text.replace(regex, rule.token);
    }
  }
  return text;
}

export function stripToPublicSummary(record = {}) {
  const output = {};
  if (!record || typeof record !== 'object') return output;
  for (const key of PUBLIC_SAFE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      const val = record[key];
      if (val === null || val === undefined || val === '') {
        output[key] = null;
      } else if (typeof val === 'string') {
        output[key] = redactSensitiveText(val.trim().slice(0, 120));
      } else if (typeof val === 'boolean' || typeof val === 'number') {
        output[key] = val;
      }
    }
  }
  return output;
}

export function sanitizeFilenamePart(value, fallback = 'audit') {
  const cleaned = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

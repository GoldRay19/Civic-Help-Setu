/**
 * @file privacy.js
 * @description Privacy-by-design controls for the Child Welfare Service Referral
 * Directory Governance System (#7503), aligned with Section 74 of the Juvenile
 * Justice (Care and Protection of Children) Act, 2015:
 *  - Spoof-resistant HTTPS allowlist validation for official Indian sources
 *  - Strict blocking of credential / OTP / password collection prompts
 *  - Detection and redaction of PII and child-identifying details (names, photos,
 *    school names, case IDs, phone numbers, Aadhaar/PAN, GPS coordinates)
 *  - Masked role handle validation (no personal emails or full names)
 *  - CWE-1236 formula neutralization for safe CSV exports
 */

/**
 * Explicit allowlist of official Indian government and statutory domains
 * relevant to child welfare, protection, education, and legal aid.
 * Subdomains of these exact entries are permitted; lookalike suffixes are rejected.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'wcd.gov.in',
  'wcd.nic.in',
  'missionvatsalya.wcd.gov.in',
  'cara.wcd.gov.in',
  'ncpcr.gov.in',
  'trackchild.gov.in',
  'khoyapaya.gov.in',
  '112.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'indiacode.nic.in',
  'indiacode.gov.in',
  'dsel.education.gov.in',
  'samagra.education.gov.in',
  'udiseplus.gov.in',
  'services.india.gov.in',
  'pgportal.gov.in',
  'dwcd.karnataka.gov.in',
  'dwd.karnataka.gov.in',
  'ksgkb.karnataka.gov.in',
  'bangalurupolice.gov.in',
  'wcd.delhi.gov.in',
  'delhi.gov.in',
  'delhipolice.gov.in',
  'womenchild.maharashtra.gov.in',
  'wcd.maharashtra.gov.in',
  'mumbaipolice.gov.in',
  'tnsocialwelfare.tn.gov.in',
  'wbcdwdsw.gov.in',
  'wcd.up.gov.in',
  'jejudata.nic.in',
]);

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'rb.gy',
  'is.gd',
  'cutt.ly',
]);

function isIpOrLocalhost(hostname) {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) return true;
  if (lower.includes(':') || lower.startsWith('[')) return true;
  return false;
}

export function isHostAllowlisted(hostname) {
  if (typeof hostname !== 'string' || !hostname.trim()) return false;
  const clean = hostname.trim().toLowerCase().replace(/\.+$/, '');
  if (SHORTENER_HOSTS.has(clean) || isIpOrLocalhost(clean)) return false;
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => clean === allowed || clean.endsWith(`.${allowed}`),
  );
}

/**
 * Validates that an official source URL is HTTPS-only, contains no embedded
 * credentials, is not a shortener/localhost/IP literal, and matches the explicit
 * official domain allowlist without suffix-spoofing.
 */
export function validateOfficialSourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, normalized: '', error: 'Official HTTPS source URL is required.' };
  }
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalized: '', error: 'Source URL is not a valid absolute URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalized: '',
      error: 'Only HTTPS official URLs are permitted (http:// and non-web schemes are rejected).',
    };
  }
  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalized: '',
      error: 'URLs containing embedded credentials are rejected.',
    };
  }
  if (SHORTENER_HOSTS.has(parsed.hostname.toLowerCase())) {
    return {
      valid: false,
      normalized: '',
      error: 'Shortened URLs are rejected. Use the direct official .gov.in or .nic.in link.',
    };
  }
  if (isIpOrLocalhost(parsed.hostname)) {
    return {
      valid: false,
      normalized: '',
      error: 'IP addresses and localhost URLs are not accepted as official public sources.',
    };
  }
  if (!isHostAllowlisted(parsed.hostname)) {
    return {
      valid: false,
      normalized: '',
      error: `Host "${parsed.hostname}" is not in the verified official source allowlist.`,
    };
  }
  return { valid: true, normalized: parsed.toString(), hostname: parsed.hostname, error: '' };
}

export function sanitizePlainLine(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9) {
      out += ' ';
    } else if (code >= 32 && code !== 127) {
      out += value[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

const CREDENTIAL_PROMPT_PATTERNS = [
  /\b(?:enter|share|submit|provide|type|paste)\s+(?:your\s+)?(?:password|passcode|otp|one[- ]time\s+password|pin|mpin|cvv|api\s*key|secret\s*key|login\s*credentials?)\b/i,
  /\b(?:login|sign[- ]?in)\s+(?:with\s+)?(?:username\s+and\s+password|aadhaar\s+otp)\b/i,
];

export function containsCredentialRequestPrompt(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return CREDENTIAL_PROMPT_PATTERNS.some((pattern) => pattern.test(text));
}

const MINOR_IDENTITY_PATTERNS = [
  {
    flag: 'minor_name',
    pattern: /\b(?:child\s+name|minor\s+name|name\s+of\s+(?:the\s+)?(?:child|minor|victim|student))\s*[:=-]\s*[A-Za-z][A-Za-z\s.'-]{1,50}/gi,
    replacement: '[REDACTED-MINOR-NAME]',
  },
  {
    flag: 'minor_photo',
    pattern: /\b(?:upload|attach|paste|share)\s+(?:a\s+|the\s+)?(?:child|minor|missing\s+child|victim)(?:'s)?\s+(?:photo|photograph|picture|image|selfie)\b/gi,
    replacement: '[BLOCKED-MINOR-PHOTO-REQUEST]',
  },
  {
    flag: 'minor_school',
    pattern: /\b(?:school\s+name|child(?:'s)?\s+school|admission\s+no\.?)\s*[:=-]\s*[A-Za-z0-9\s.,'-]{2,60}/gi,
    replacement: '[REDACTED-SCHOOL-DETAIL]',
  },
  {
    flag: 'minor_case_ref',
    pattern: /\b(?:fir\s*(?:no|number)?|pocso\s*case|jj\s*case|case\s*id|cwc\s*case)\s*[:=#-]?\s*[A-Z0-9/-]{4,24}/gi,
    replacement: '[REDACTED-CASE-REF]',
  },
];

const SENSITIVE_PATTERNS = [
  {
    flag: 'credential_secret',
    pattern: /\b(?:password|passcode|otp|api[_-]?key|secret|token|bearer)\s*[:=]\s*\S+/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    flag: 'aadhaar_like',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    flag: 'pan_like',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    flag: 'ifsc_like',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    flag: 'email',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    flag: 'upi',
    pattern: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okhdfcbank|okaxis|okicici|paytm|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    flag: 'phone',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    flag: 'gps_coords',
    pattern: /\b-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b/g,
    replacement: '[REDACTED-COORDS]',
  },
  {
    flag: 'person_label',
    pattern: /\b(?:name|guardian|parent|complainant|officer\s+name|contact\s+person)\s*[:=-]\s*[A-Za-z][A-Za-z\s.'-]{2,40}/gi,
    replacement: '[REDACTED-NAME]',
  },
];

/**
 * Checks whether text includes prohibited minor-identity requests or disclosures
 * under Section 74 of the Juvenile Justice Act, 2015.
 */
export function detectMinorIdentityRisk(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { flagged: false, flags: [] };
  }
  const flags = [];
  for (const rule of MINOR_IDENTITY_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(input)) {
      flags.push(rule.flag);
    }
  }
  return { flagged: flags.length > 0, flags };
}

/**
 * Redacts personal identifiers, credentials, case IDs, and minor-identifying
 * details from free-text governance notes or intake submissions.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string' || !input) {
    return { sanitized: '', flags: [], minorIdentityFlags: [], modified: false };
  }
  let sanitized = input;
  const flags = [];
  const minorIdentityFlags = [];

  for (const rule of MINOR_IDENTITY_PATTERNS) {
    rule.pattern.lastIndex = 0;
    const next = sanitized.replace(rule.pattern, rule.replacement);
    if (next !== sanitized) {
      minorIdentityFlags.push(rule.flag);
      flags.push(rule.flag);
      sanitized = next;
    }
  }

  for (const rule of SENSITIVE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    const next = sanitized.replace(rule.pattern, rule.replacement);
    if (next !== sanitized) {
      flags.push(rule.flag);
      sanitized = next;
    }
  }

  return {
    sanitized,
    flags: [...new Set(flags)],
    minorIdentityFlags: [...new Set(minorIdentityFlags)],
    modified: sanitized !== input,
  };
}

/**
 * Enforces masked role handles (e.g., CW-SRC-03, CW-DFT-11) rather than real
 * personal names or email addresses.
 */
export function validateMaskedHandle(handle) {
  const clean = sanitizePlainLine(handle, 24).toUpperCase();
  if (!/^CW-[A-Z]{2,4}-\d{2,3}$/.test(clean)) {
    return {
      valid: false,
      normalized: clean,
      error: 'Use a masked role handle matching CW-ROLE-00 (e.g., CW-SRC-03). Do not enter real names or emails.',
    };
  }
  return { valid: true, normalized: clean, error: '' };
}

/**
 * CWE-1236 CSV formula neutralization: prefixes leading trigger characters
 * with a single quote so spreadsheet software treats the cell as literal text.
 */
export function neutralizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = raw.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

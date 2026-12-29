/**
 * @file privacy.js
 * @description Privacy-by-design controls for the Senior Citizen Service Access
 * Coordination and Escalation Planner (#7502):
 * - Spoof-resistant HTTPS .gov.in / .nic.in official-source allowlist
 * - Credential-request blocker (passwords, OTPs, PINs, MPINs, API keys, CVVs)
 * - Senior-citizen sensitive case detail & PII redactor (Aadhaar, PAN, IFSC,
 *   bank account hints, phone, email, UPI, medical details, case refs, names)
 * - Masked reviewer handle validator
 * - CWE-1236 CSV formula neutralization
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'socialjustice.gov.in',
  'elderline.dosje.gov.in',
  'dosje.gov.in',
  'nsap.nic.in',
  'rural.nic.in',
  'jeevanpramaan.gov.in',
  'pensionersportal.gov.in',
  'pgportal.gov.in',
  'nalsa.gov.in',
  'mohfw.gov.in',
  'nha.gov.in',
  'pmjay.gov.in',
  'india.gov.in',
  'services.india.gov.in',
  'sje.maharashtra.gov.in',
  'mahasocialwelfare.gov.in',
  'sspy-up.gov.in',
  'sevasindhu.karnataka.gov.in',
  'tn.gov.in',
  'kerala.gov.in',
  'wb.gov.in',
  'delhi.gov.in',
  'ecourts.gov.in',
  'doj.gov.in',
  'digitalindia.gov.in',
  'umang.gov.in',
  'gov.in',
  'nic.in',
]);

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'rb.gy',
  'is.gd',
  'cutt.ly',
]);

const CREDENTIAL_PROMPT_PATTERNS = [
  /\b(enter|share|provide|send|submit|type|give)\s+(your\s+)?(password|passcode|otp|one[- ]time\s+password|pin|mpin|cvv|atm\s+pin|secret\s+key|api\s+key|bearer\s+token|bank\s+login|net\s*banking\s+password)\b/i,
  /\b(aadhaar|pan|bank\s+account|debit\s+card|credit\s+card)\s*(number|no\.?)?\s*(is|:|=)?\s*(required\s+here|enter\s+here|paste\s+here)\b/i,
  /\b(upload|attach)\s+(your\s+)?(aadhaar|pan|bank\s+passbook|cheque|medical\s+report|discharge\s+summary)\b/i,
];

const SENSITIVE_CASE_PATTERNS = [
  {
    code: 'AADHAAR_REF',
    label: 'Aadhaar-like 12-digit identifier',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'PAN_REF',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/,
  },
  {
    code: 'BANK_IFSC',
    label: 'IFSC bank branch code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  },
  {
    code: 'SENIOR_NAME_LABEL',
    label: 'Labeled personal name (do not store beneficiary names)',
    pattern: /\b(senior\s+name|beneficiary\s+name|applicant\s+name|patient\s+name|parent\s+name|elder\s+name)\s*[:=-]\s*[A-Za-z][A-Za-z\s.'-]{1,40}/i,
  },
  {
    code: 'TRIBUNAL_CASE_REF',
    label: 'Specific tribunal/FIR/hospital case number',
    pattern: /\b(case\s+no|tribunal\s+case|fir\s+no|mrn|uhid|patient\s+id|pension\s+id|ppo\s+no)\s*[:#=-]?\s*[A-Z0-9/-]{4,}/i,
  },
  {
    code: 'MEDICAL_DETAIL',
    label: 'Labeled medical diagnosis or prescription detail',
    pattern: /\b(diagnosis|prescription|medication|disease|blood\s+group|sugar\s+level|bp\s+reading)\s*[:=-]\s*[^\n.;]{3,}/i,
  },
  {
    code: 'HOME_ADDRESS',
    label: 'Labeled residential address',
    pattern: /\b(home\s+address|residential\s+address|flat\s+no|house\s+no)\s*[:=-]\s*[^\n;]{5,}/i,
  },
  {
    code: 'BANK_ACCOUNT',
    label: 'Labeled bank account number',
    pattern: /\b(account\s+no|a\/c\s*no|bank\s+account)\s*[:#=-]?\s*\d{9,18}\b/i,
  },
];

function isIpLiteral(hostname) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true;
  if (hostname.startsWith('[') && hostname.endsWith(']')) return true;
  return false;
}

function matchesOfficialHost(hostname) {
  const normalized = hostname.toLowerCase().replace(/\.$/, '');
  if (!normalized || normalized === 'localhost') return false;
  if (isIpLiteral(normalized)) return false;
  if (SHORTENER_HOSTS.has(normalized)) return false;

  // Reject lookalikes such as "nsap.nic.in.evil.example" or "fakegov.in"
  const endsWithOfficialTld =
    normalized === 'gov.in' ||
    normalized.endsWith('.gov.in') ||
    normalized === 'nic.in' ||
    normalized.endsWith('.nic.in');

  if (!endsWithOfficialTld) return false;

  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => normalized === allowed || normalized.endsWith(`.${allowed}`),
  );
}

/**
 * Validates that an official source URL is HTTPS, has no embedded credentials,
 * is not a shortener/IP/localhost, and belongs to an allowlisted .gov.in or
 * .nic.in domain without lookalike suffixes.
 */
export function validateOfficialSourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return { valid: false, normalized: '', reason: 'Official source URL is required.' };
  }
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalized: '', reason: 'URL is not a valid absolute web address.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, normalized: '', reason: 'Only HTTPS official URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, normalized: '', reason: 'URLs containing embedded credentials are blocked.' };
  }
  if (isIpLiteral(parsed.hostname)) {
    return { valid: false, normalized: '', reason: 'IP-address URLs are not allowed for official sources.' };
  }
  if (parsed.hostname.toLowerCase() === 'localhost') {
    return { valid: false, normalized: '', reason: 'localhost URLs are not allowed for official sources.' };
  }
  if (SHORTENER_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { valid: false, normalized: '', reason: 'URL shorteners hide the destination domain and are blocked.' };
  }
  if (!matchesOfficialHost(parsed.hostname)) {
    return {
      valid: false,
      normalized: '',
      reason: `Domain "${parsed.hostname}" is not an allowlisted official .gov.in or .nic.in host.`,
    };
  }

  return { valid: true, normalized: parsed.toString(), host: parsed.hostname.toLowerCase(), reason: '' };
}

export function containsCredentialRequestPrompt(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return CREDENTIAL_PROMPT_PATTERNS.some((pattern) => pattern.test(text));
}

export function detectSensitiveCaseDetails(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasRisk: false, findings: [] };
  }
  const findings = [];
  for (const item of SENSITIVE_CASE_PATTERNS) {
    if (item.pattern.test(text)) {
      findings.push({ code: item.code, label: item.label });
    }
  }
  if (containsCredentialRequestPrompt(text)) {
    findings.push({
      code: 'CREDENTIAL_PROMPT',
      label: 'Prompt requesting credentials, OTP, PIN, or sensitive document upload',
    });
  }
  return { hasRisk: findings.length > 0, findings };
}

/**
 * Redacts PII, financial identifiers, secrets, and labeled personal/medical
 * case details before saving notes or generating local exports.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .replace(/\b[A-Za-z0-9._-]{2,}@(ybl|ibl|okaxis|okhdfcbank|okicici|oksbi|upi|paytm)\b/gi, '[REDACTED_UPI]')
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]')
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]')
    .replace(/\b(sk|pk|api|tok)_[A-Za-z0-9_-]{8,}\b/gi, '[REDACTED_SECRET]')
    .replace(/\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g, '[REDACTED_COORDS]')
    .replace(/\b(account\s+no|a\/c\s*no|bank\s+account)\s*[:#=-]?\s*\d{9,18}\b/gi, '$1: [REDACTED_ACCOUNT]')
    .replace(
      /\b(senior\s+name|beneficiary\s+name|applicant\s+name|patient\s+name|parent\s+name|elder\s+name)\s*[:=-]\s*[A-Za-z][A-Za-z\s.'-]{1,40}/gi,
      '$1: [REDACTED_NAME]',
    )
    .replace(
      /\b(case\s+no|tribunal\s+case|fir\s+no|mrn|uhid|patient\s+id|pension\s+id|ppo\s+no)\s*[:#=-]?\s*[A-Z0-9/-]{4,}/gi,
      '$1: [REDACTED_CASE_REF]',
    )
    .replace(
      /\b(diagnosis|prescription|medication|disease|blood\s+group|sugar\s+level|bp\s+reading)\s*[:=-]\s*[^\n.;]{3,}/gi,
      '$1: [REDACTED_MEDICAL]',
    )
    .replace(
      /\b(home\s+address|residential\s+address|flat\s+no|house\s+no)\s*[:=-]\s*[^\n;]{5,}/gi,
      '$1: [REDACTED_ADDRESS]',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidMaskedHandle(handle) {
  if (typeof handle !== 'string') return false;
  return /^SC-[A-Z0-9]{2,6}-\d{2,4}$/.test(handle.trim());
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely quotes CSV cells.
 */
export function neutralizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(raw);
  const safe = formulaRisk ? `'${raw}` : raw;
  const escaped = safe.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function validateIntakePrivacy(fields = {}) {
  const errors = [];
  const warnings = [];
  const combined = [
    fields.title,
    fields.summary,
    fields.officialAuthority,
    fields.offlineFallback,
    fields.informationalDisclaimer,
    fields.escalationNotes,
    fields.sourceTitle,
  ]
    .filter(Boolean)
    .join('\n');

  if (containsCredentialRequestPrompt(combined)) {
    errors.push(
      'Privacy block: remove any prompt asking senior citizens or caregivers to enter passwords, OTPs, PINs, or upload ID/medical documents.',
    );
  }

  const sensitivity = detectSensitiveCaseDetails(combined);
  if (sensitivity.hasRisk) {
    sensitivity.findings.forEach((finding) => {
      if (finding.code === 'CREDENTIAL_PROMPT') return;
      errors.push(`Privacy block (${finding.code}): ${finding.label}.`);
    });
  }

  if (fields.sourceUrl !== undefined && fields.sourceUrl !== '') {
    const urlCheck = validateOfficialSourceUrl(fields.sourceUrl);
    if (!urlCheck.valid) {
      errors.push(`Source URL rejected: ${urlCheck.reason}`);
    }
  }

  if (typeof fields.offlineFallback === 'string' && fields.offlineFallback.trim().length < 10) {
    warnings.push(
      'Add a phone, walk-in counter, or paper-form fallback so senior citizens without smartphones can use this pathway.',
    );
  }

  return {
    allowed: errors.length === 0,
    errors,
    warnings,
    sanitizedPreview: redactSensitiveText(fields.summary || ''),
  };
}

export const SESSION_STORAGE_POLICY = Object.freeze({
  persistedToServer: false,
  usesLocalStorage: false,
  usesSessionStorage: false,
  usesCookies: false,
  hasPublicSubmissionFeed: false,
  retention: 'current-page-memory-only',
});

export const PUBLIC_SAFE_FIELDS = Object.freeze([
  'originStateId',
  'destinationStateId',
  'schoolSystem',
  'localBodyType',
  'classBand',
  'transferMode',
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
    // 12 digits grouped 4-4-4 or contiguous (word boundary, avoiding long hashes)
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
    type: 'apaar_id',
    label: 'APAAR ID value',
    token: '[REDACTED-APAAR-ID]',
    pattern: /\b(apaar(?:\s*id)?\s*[:#=-]?\s*)\d[\d\s-]{9,15}\d\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'student_pen',
    label: 'UDISE+ PEN / Student ID value',
    token: '[REDACTED-STUDENT-ID]',
    pattern: /\b((?:pen|udise\s*pen|student\s*id|student\s*code)\s*[:#=-]?\s*)[A-Z0-9-]{8,16}\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'roll_admission',
    label: 'Roll or admission number',
    token: '[REDACTED-RECORD-ID]',
    pattern: /\b((?:roll|admission|gr|sr|enrollment|enrolment)\s*(?:no\.?|number|#)?\s*[:#=-]?\s*)[A-Z0-9/-]{3,20}\b/gi,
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
    pattern: /\b((?:dob|date\s+of\s+birth|born\s+on)\s*[:#=-]?\s*)\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/gi,
    preserveGroup: 1,
  },
  {
    type: 'student_name',
    label: 'Student / minor name marker',
    token: '[REDACTED-NAME]',
    pattern:
      /\b((?:student(?:\s+name)?|child(?:\s+name)?|minor|pupil|ward|s\/o|d\/o|son\s+of|daughter\s+of)\s*[:#=-]\s*)([A-Za-z][A-Za-z.'\s-]{1,40}?)(?=\s*[,;.\n]|$)/gi,
    preserveGroup: 1,
  },
];

export function sanitizeOfficialUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function detectSensitivePatterns(input) {
  if (!input || typeof input !== 'string') return [];
  const findings = [];
  for (const rule of SENSITIVE_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (regex.test(input)) {
      findings.push({ type: rule.type, label: rule.label });
    }
  }
  return findings;
}

export function redactSensitiveText(input) {
  if (input === null || input === undefined) return '';
  let result = String(input);
  for (const rule of SENSITIVE_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    result = result.replace(regex, (...args) => {
      if (rule.preserveGroup && typeof args[rule.preserveGroup] === 'string') {
        return `${args[rule.preserveGroup]}${rule.token}`;
      }
      return rule.token;
    });
  }
  return result;
}

export function assessPrivacyRisk(values = {}) {
  const findings = [];
  Object.entries(values).forEach(([field, value]) => {
    if (typeof value !== 'string' || !value.trim()) return;
    detectSensitivePatterns(value).forEach((match) => {
      findings.push({
        field,
        type: match.type,
        label: match.label,
      });
    });
  });

  const uniqueTypes = [...new Set(findings.map((item) => item.label))];
  const warnings = uniqueTypes.length
    ? [
        `Potential personal or sensitive data detected (${uniqueTypes.join(', ')}). Values stay in memory only and are automatically redacted before export or copy.`,
      ]
    : [];

  return {
    hasSensitiveData: findings.length > 0,
    findings,
    warnings,
  };
}

export function stripToPublicSummary(caseState = {}) {
  const safe = {};
  for (const key of PUBLIC_SAFE_FIELDS) {
    const value = caseState[key];
    if (value === undefined || value === null || value === '') continue;
    safe[key] = redactSensitiveText(String(value).trim().slice(0, 120));
  }
  return safe;
}

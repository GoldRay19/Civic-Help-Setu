const PII_PATTERNS = [
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    type: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    type: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    type: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    type: 'upi',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl|axl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    type: 'student_id',
    label: 'Student/staff ID pattern',
    regex: /\b(?:PEN|APAAR|SRN|SAMAGRA|EMP|ROLL)(?:[\s:#-]+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,}|\d[A-Z0-9-]{3,})\b/gi,
    replacement: '[REDACTED_PERSONAL_ID]',
  },
  {
    type: 'bank_account',
    label: 'Bank account-like reference',
    regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?[\s:.-]*\d{9,18}\b/gi,
    replacement: '[REDACTED_BANK_ACCOUNT]',
  },
];

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'studentName',
  'studentNames',
  'staffName',
  'teacherName',
  'headmasterName',
  'principalName',
  'aadhaar',
  'pan',
  'phone',
  'mobile',
  'email',
  'bankAccount',
  'ifsc',
  'upi',
  'rollNumber',
  'apaarId',
  'penId',
  'srn',
  'samagraId',
  'dob',
  'dateOfBirth',
  'addressPersonal',
]);

/**
 * Redacts potential personal or confidential identifiers from user-provided text.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return { sanitizedText: '', findings: [], wasRedacted: false };
  }

  let sanitizedText = input;
  const findings = [];

  for (const pattern of PII_PATTERNS) {
    const matches = sanitizedText.match(pattern.regex);
    if (matches && matches.length > 0) {
      findings.push({
        type: pattern.type,
        label: pattern.label,
        count: matches.length,
      });
      sanitizedText = sanitizedText.replace(pattern.regex, pattern.replacement);
    }
  }

  return {
    sanitizedText,
    findings,
    wasRedacted: findings.length > 0,
  };
}

/**
 * Checks whether arbitrary text appears to contain personal identifiers.
 */
export function hasSensitiveContent(input) {
  return redactSensitiveText(input).wasRedacted;
}

/**
 * Allows only valid HTTPS URLs to prevent javascript:, data:, or insecure http: links.
 */
export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Returns the sanitized HTTPS URL or null when invalid or non-HTTPS.
 */
export function sanitizeOfficialUrl(value) {
  return isSafeHttpsUrl(value) ? value.trim() : null;
}

/**
 * Escapes CSV cell values and defends against spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replaceAll('"', '""');
  return `"${escaped}"`;
}

/**
 * Recursively checks a public record object for forbidden personal-data keys
 * or PII-like values inside string fields (skipping 11-digit UDISE+ school codes).
 */
export function auditRecordForPrivacy(record, pathPrefix = '') {
  const violations = [];

  function walk(node, path) {
    if (node === null || node === undefined) {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, val] of Object.entries(node)) {
        const nextPath = path ? `${path}.${key}` : key;
        if (FORBIDDEN_PUBLIC_KEYS.has(key)) {
          violations.push({ path: nextPath, reason: `Forbidden personal-data key "${key}"` });
        }
        walk(val, nextPath);
      }
      return;
    }
    if (typeof node === 'string') {
      // Skip HTTPS URLs and official school code fields (UDISE+ codes are 11 digits, public).
      if (path.endsWith('Url') || path.endsWith('schoolCode') || isSafeHttpsUrl(node)) {
        return;
      }
      const scan = redactSensitiveText(node);
      if (scan.wasRedacted) {
        violations.push({
          path,
          reason: `Potential personal identifier detected (${scan.findings.map((f) => f.label).join(', ')})`,
        });
      }
    }
  }

  walk(record, pathPrefix);
  return violations;
}

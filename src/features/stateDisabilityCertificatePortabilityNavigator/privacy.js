/**
 * privacy.js
 *
 * Privacy-first guards preventing storage or export of personal identifiers
 * and sensitive medical records. Detects and redacts Aadhaar, PAN, full UDID
 * card numbers, phone numbers, emails, bank accounts, UPI IDs, OTPs/passwords,
 * and common clinical/diagnosis indicators (ICD codes, prescriptions, scans).
 */

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in', '.org.in'];

const SENSITIVE_PATTERNS = [
  {
    code: 'bank_card',
    label: 'Long bank/card account number',
    regex: /\b(?:\d[\s-]?){13,19}\b/g,
  },
  {
    code: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    code: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    code: 'full_udid',
    label: 'Full UDID-like 18-character card number',
    regex: /\b[A-Z]{2}\d{14,16}[A-Z0-9]?\b/gi,
  },
  {
    code: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    code: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
  },
  {
    code: 'ifsc',
    label: 'Bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
  },
  {
    code: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{3,}@(?:upi|ybl|ibl|okaxis|okhdfcbank|okicici|oksbi|paytm|axl)\b/gi,
  },
  {
    code: 'secret_credential',
    label: 'Password, OTP, or PIN reference',
    regex: /\b(?:otp|password|passcode|pin)\s*[:=-]?\s*[A-Za-z0-9@#$%!._-]{3,}/gi,
  },
  {
    code: 'icd_code',
    label: 'Clinical ICD diagnosis code',
    regex: /\b[A-TV-Z]\d{2}(?:\.\d{1,2})\b/g,
  },
  {
    code: 'medical_record',
    label: 'Sensitive medical/clinical keyword',
    regex:
      /\b(?:diagnosed with|diagnosis\s*:|prescription\s*:|mri report|ct scan|biopsy|x-?ray result|blood test result|psychiatric report|iq score\s*[:=]?\s*\d+|audiogram\s*[:=]|disability percentage\s*[:=]?\s*\d+\s*%|\d{1,3}\s*%\s*(?:locomotor|visual|hearing|mental|intellectual|autism|cerebral palsy))\b/gi,
  },
];

export function detectSensitiveContent(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, findings: [] };
  }
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return { hasSensitive: findings.length > 0, findings };
}

export function redactSensitiveContent(text) {
  if (typeof text !== 'string' || !text) {
    return { sanitized: '', redacted: false, findings: [] };
  }
  let sanitized = text;
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(sanitized)) {
      findings.push({ code: rule.code, label: rule.label });
      rule.regex.lastIndex = 0;
      sanitized = sanitized.replace(rule.regex, `[REDACTED:${rule.code}]`);
    }
  }
  return {
    sanitized,
    redacted: findings.length > 0,
    findings,
  };
}

export function maskReferenceAlias(rawValue) {
  if (typeof rawValue !== 'string') return '';
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  if (/^local-ref:[a-zA-Z0-9._-]{1,40}$/.test(trimmed)) return trimmed;
  if (/^SAMPLE-[A-Z0-9-]{3,40}$/.test(trimmed)) return trimmed;
  const { sanitized, redacted } = redactSensitiveContent(trimmed);
  if (redacted) {
    const tail = trimmed.replace(/\s+/g, '').slice(-4);
    return /^[A-Za-z0-9]{4}$/.test(tail) ? `****${tail}` : sanitized;
  }
  return trimmed.slice(0, 64);
}

export function isSafeMaskedReference(value) {
  if (typeof value !== 'string' || !value.trim()) return true;
  const detection = detectSensitiveContent(value);
  return !detection.hasSensitive && value.trim().length <= 64;
}

export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { safe: false, official: false, href: null, reason: 'Missing URL.' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return {
        safe: false,
        official: false,
        href: null,
        reason: `Blocked non-HTTPS protocol (${parsed.protocol}).`,
      };
    }
    const hostname = parsed.hostname.toLowerCase();
    const isOfficial = OFFICIAL_DOMAIN_SUFFIXES.some(
      (suffix) => hostname.endsWith(suffix) || hostname === suffix.slice(1),
    );
    return {
      safe: true,
      official: isOfficial,
      href: parsed.toString(),
      hostname,
      reason: isOfficial ? 'Official government/civic domain.' : 'External HTTPS domain — verify authority.',
    };
  } catch {
    return { safe: false, official: false, href: null, reason: 'Malformed URL.' };
  }
}

export function sanitizeCsvCell(value) {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${trimmedStart}` : trimmedStart;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function redactDraftForPersistence(draft) {
  const redactions = [];
  const cleanField = (value, fieldName) => {
    const result = redactSensitiveContent(value || '');
    if (result.redacted) {
      redactions.push({ field: fieldName, labels: result.findings.map((f) => f.label) });
    }
    return result.sanitized;
  };

  const sanitizedEntries = (Array.isArray(draft.diaryEntries) ? draft.diaryEntries : []).map(
    (entry, idx) => ({
      ...entry,
      referenceAlias: maskReferenceAlias(entry.referenceAlias || ''),
      note: cleanField(entry.note, `diaryEntries[${idx}].note`),
    }),
  );

  // Also note if referenceAlias had sensitive input redacted
  (Array.isArray(draft.diaryEntries) ? draft.diaryEntries : []).forEach((entry, idx) => {
    const check = detectSensitiveContent(entry.referenceAlias || '');
    if (check.hasSensitive) {
      redactions.push({
        field: `diaryEntries[${idx}].referenceAlias`,
        labels: check.findings.map((f) => f.label),
      });
    }
  });

  const cleanAlias = maskReferenceAlias(draft.caseAlias || '');
  const aliasCheck = detectSensitiveContent(draft.caseAlias || '');
  if (aliasCheck.hasSensitive) {
    redactions.push({
      field: 'caseAlias',
      labels: aliasCheck.findings.map((f) => f.label),
    });
  }

  return {
    sanitizedDraft: {
      ...draft,
      caseAlias: cleanAlias,
      districtName: cleanField(draft.districtName, 'districtName'),
      destinationDistrictName: cleanField(draft.destinationDistrictName, 'destinationDistrictName'),
      diaryEntries: sanitizedEntries,
    },
    redactions,
  };
}

export function redactForLogs(payload) {
  if (typeof payload === 'string') return redactSensitiveContent(payload).sanitized;
  if (!payload || typeof payload !== 'object') return payload;
  if (Array.isArray(payload)) return payload.map((item) => redactForLogs(item));
  const out = {};
  for (const [key, value] of Object.entries(payload)) {
    if (/(aadhaar|pan|password|otp|token|secret|medical|diagnosis|prescription)/i.test(key)) {
      out[key] = '[REDACTED]';
    } else {
      out[key] = redactForLogs(value);
    }
  }
  return out;
}

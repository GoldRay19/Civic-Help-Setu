/**
 * @file privacy.js
 * @description Official-URL allowlisting, PII detection & redaction, reference masking,
 * CSV formula-injection neutralization (CWE-1236), and public-view isolation helpers
 * for the Land Record Mutation, Inheritance and Appeal Workflow Navigator (#6873).
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'dolr.gov.in',
  'dilrmp.gov.in',
  'igod.gov.in',
  'pgportal.gov.in',
  'ecourts.gov.in',
  'nalsa.gov.in',
  'www.india.gov.in',
  'www.indiacode.nic.in',
  'bhulekh.mahabhumi.gov.in',
  'eferfar.maharashtra.gov.in',
  'mahabhumi.gov.in',
  'upbhulekh.gov.in',
  'vaad.up.nic.in',
  'biharbhumi.bihar.gov.in',
  'landrecords.karnataka.gov.in',
  'eswathu.karnataka.gov.in',
  'eservices.tn.gov.in',
  'banglarbhumi.gov.in',
  'anyror.gujarat.gov.in',
  'apnakhata.rajasthan.gov.in',
  'apnakhata.raj.nic.in',
  'entebhoomi.kerala.gov.in',
  'erekha.kerala.gov.in',
  'webgis2.mpbhulekh.gov.in',
  'landrecords.mp.gov.in',
  'bhubharati.telangana.gov.in',
  'dlrc.delhi.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

/**
 * Strips ASCII control characters (except newlines/tabs when allowed) to avoid log/export issues.
 */
export function stripControlChars(value, { preserveNewlines = false } = {}) {
  const str = String(value ?? '');
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    const isLineBreak = code === 9 || code === 10 || code === 13;
    const isControl = code < 32 || code === 127;
    if (isControl) {
      if (preserveNewlines && isLineBreak) {
        out += str[i];
      } else if (!preserveNewlines) {
        out += ' ';
      }
    } else {
      out += str[i];
    }
  }
  return preserveNewlines ? out : out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Validates that an external source URL is strictly HTTPS, credential-free,
 * and hosted on an explicitly allowlisted official Indian government domain.
 */
export function isOfficialHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (!host.endsWith('.gov.in') && !host.endsWith('.nic.in')) return false;
  return ALLOWED_HOST_SET.has(host);
}

/**
 * Returns the validated URL string if safe and allowlisted, otherwise null.
 */
export function sanitizeOfficialUrl(rawUrl) {
  return isOfficialHttpsUrl(rawUrl) ? rawUrl.trim() : null;
}

const PII_PATTERNS = Object.freeze([
  {
    key: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,256}@(?:upi|okhdfcbank|okicici|okaxis|oksbi|ybl|ibl|axl|paytm|apl|fbl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    key: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    key: 'credential',
    label: 'OTP / PIN / password',
    regex: /\b(?:otp|pin|password|passcode|mpin|cvv)\s*[:=#-]?\s*[A-Za-z0-9@#$%^&*!._-]{3,24}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    key: 'aadhaar',
    label: '12-digit Aadhaar-like number',
    regex: /\b(?:\d{4}[\s-]?){2}\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    key: 'bank_account',
    label: 'bank account / long ID number',
    regex: /\b(?:a\/c|acct|account)\s*(?:no|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    key: 'long_digits',
    label: 'long numeric ID (11+ digits)',
    regex: /\b\d{11,18}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    key: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
]);

/**
 * Detects potential sensitive personal data without modifying text.
 */
export function detectSensitiveData(text) {
  const value = stripControlChars(text, { preserveNewlines: true });
  if (!value) {
    return { hasSensitiveData: false, findings: [] };
  }
  const findings = [];
  for (const pattern of PII_PATTERNS) {
    const matcher = new RegExp(pattern.regex.source, pattern.regex.flags);
    if (matcher.test(value)) {
      findings.push({ key: pattern.key, label: pattern.label });
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Redacts detected sensitive personal data and strips unsafe control characters.
 */
export function redactSensitiveText(text, { maxLength = 2000, preserveNewlines = true } = {}) {
  let clean = stripControlChars(text, { preserveNewlines });
  const redactedLabels = [];

  for (const pattern of PII_PATTERNS) {
    const matcher = new RegExp(pattern.regex.source, pattern.regex.flags);
    if (matcher.test(clean)) {
      redactedLabels.push(pattern.label);
      clean = clean.replace(new RegExp(pattern.regex.source, pattern.regex.flags), pattern.replacement);
    }
  }

  const trimmed = clean.slice(0, maxLength);
  return {
    sanitized: trimmed,
    wasRedacted: redactedLabels.length > 0,
    redactedLabels,
  };
}

/**
 * Masks an official case, mutation, or acknowledgement reference to the last 4 alphanumeric characters.
 * Never persists or returns the raw full reference string.
 */
export function maskReferenceId(rawValue) {
  const cleaned = stripControlChars(rawValue).replace(/[^A-Za-z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) {
    return '****';
  }
  return `****${cleaned.slice(-4).toUpperCase()}`;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and wraps CSV cells safely.
 */
export function escapeCsvCell(rawValue) {
  const normalized = stripControlChars(rawValue, { preserveNewlines: false });
  const neutralized = /^[\s]*[=+\-@\t\r]/.test(normalized)
    ? `'${normalized}`
    : normalized;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a private workflow draft object and stamps explicit non-public flags.
 */
export function sanitizePrivateDraft(rawDraft) {
  const source = rawDraft && typeof rawDraft === 'object' ? rawDraft : {};
  const labelResult = redactSensitiveText(source.caseLabel || '', {
    maxLength: 80,
    preserveNewlines: false,
  });
  const notesResult = redactSensitiveText(source.notes || '', {
    maxLength: 1500,
    preserveNewlines: true,
  });
  const maskedReference = source.maskedReference
    ? String(source.maskedReference).startsWith('****') && String(source.maskedReference).length <= 8
      ? String(source.maskedReference)
      : maskReferenceId(source.maskedReference)
    : '';

  return {
    draft: {
      caseLabel: labelResult.sanitized.trim(),
      maskedReference,
      notes: notesResult.sanitized,
      lastUpdatedAt:
        typeof source.lastUpdatedAt === 'string' && source.lastUpdatedAt.trim()
          ? stripControlChars(source.lastUpdatedAt).slice(0, 40)
          : null,
      isPublicView: false,
      officiallyConfirmed: false,
      submittedToGovernment: false,
    },
    wasRedacted: labelResult.wasRedacted || notesResult.wasRedacted,
    redactedLabels: Array.from(
      new Set([...labelResult.redactedLabels, ...notesResult.redactedLabels])
    ),
  };
}

/**
 * Sanitizes a local incorrect-information report draft. Always stays local and non-public.
 */
export function sanitizeCorrectionDraft(rawDraft) {
  const source = rawDraft && typeof rawDraft === 'object' ? rawDraft : {};
  const descriptionResult = redactSensitiveText(source.description || '', {
    maxLength: 1000,
    preserveNewlines: true,
  });
  const suggestedUrlRaw = stripControlChars(source.suggestedOfficialUrl || '').slice(0, 300);
  const validSuggestedUrl = suggestedUrlRaw ? sanitizeOfficialUrl(suggestedUrlRaw) : null;

  return {
    report: {
      id: stripControlChars(source.id || 'draft').slice(0, 48),
      sourceId: stripControlChars(source.sourceId || '').slice(0, 80),
      issueType: stripControlChars(source.issueType || '').slice(0, 60),
      description: descriptionResult.sanitized,
      suggestedOfficialUrl: validSuggestedUrl,
      rejectedUrlWarning: Boolean(suggestedUrlRaw && !validSuggestedUrl),
      createdAt:
        typeof source.createdAt === 'string' && source.createdAt.trim()
          ? stripControlChars(source.createdAt).slice(0, 40)
          : null,
      isPublicView: false,
      submittedToServer: false,
      officiallyVerified: false,
    },
    wasRedacted: descriptionResult.wasRedacted,
    redactedLabels: descriptionResult.redactedLabels,
  };
}

/**
 * Public-view isolation gate.
 * Structurally rejects any private draft, user-submitted note, or object flagged as non-public
 * so sensitive submissions can NEVER leak into public source catalogs or shared views.
 */
export function projectPublicSourceRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (
    record.isPublicView === false ||
    record.isPrivateDraft === true ||
    record.submittedToGovernment === false ||
    record.submittedToServer === false ||
    record.recordLayer === 'private_draft' ||
    record.recordLayer === 'public_submission'
  ) {
    return null;
  }
  const safeUrl = record.url ? sanitizeOfficialUrl(record.url) : null;
  return Object.freeze({
    id: String(record.id || ''),
    title: String(record.title || ''),
    authorityName: String(record.authorityName || ''),
    authorityLevel: String(record.authorityLevel || ''),
    applicableGeography: String(record.applicableGeography || ''),
    stateCodes: Object.freeze(Array.isArray(record.stateCodes) ? [...record.stateCodes] : []),
    category: String(record.category || ''),
    url: safeUrl,
    urlIsHttpsAllowed: Boolean(safeUrl),
    ruleOrNoticeVersion: String(record.ruleOrNoticeVersion || ''),
    publicationDate: record.publicationDate || null,
    lastVerifiedDate: record.lastVerifiedDate || null,
    verificationStatus: String(record.verificationStatus || 'unavailable'),
    conflictOrGapNote: record.conflictOrGapNote ? String(record.conflictOrGapNote) : null,
    relatedSourceId: record.relatedSourceId ? String(record.relatedSourceId) : null,
    notes: record.notes ? String(record.notes) : null,
  });
}

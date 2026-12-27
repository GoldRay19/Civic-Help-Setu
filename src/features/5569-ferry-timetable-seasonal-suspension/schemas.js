import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { minimizeForExternal } from '../../utils/dataMinimization.js';

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_META = Object.freeze({
  national: {
    id: 'national',
    label: 'National',
    scopeNote: 'Statutory frameworks and national waterway standards applicable across India.',
  },
  state: {
    id: 'state',
    label: 'State / UT',
    scopeNote: 'State maritime boards and water transport department rules, licensing, and seasonal calendars.',
  },
  district: {
    id: 'district',
    label: 'District',
    scopeNote: 'District collectorate and disaster-management closure orders for weather, flood, or safety triggers.',
  },
  municipal: {
    id: 'municipal',
    label: 'Municipal / Local Body',
    scopeNote: 'Jetty approach roads, streetlighting, accessible footpaths, shelters, and feeder links.',
  },
  agency: {
    id: 'agency',
    label: 'Operator / Agency',
    scopeNote: 'Route-specific timetables, boarding queues, ramp procedures, luggage rules, and terminal notices.',
  },
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'superseded',
  'incomplete',
  'unavailable',
  'unverified',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
  'user_note',
]);

export const SEASON_TYPES = Object.freeze([
  'all_season',
  'fair_weather',
  'monsoon_suspended',
  'tidal_window',
  'special_festival',
]);

export const NOTICE_SEVERITIES = Object.freeze([
  'info',
  'advisory',
  'restriction',
  'suspension',
  'safety_alert',
]);

export const FRESHNESS_THRESHOLDS = Object.freeze({
  routeDays: 90,
  noticeDays: 30,
  authorityDays: 180,
});

export const USER_ROLES = Object.freeze(['citizen', 'reviewer']);

const ROLE_PERMISSIONS = Object.freeze({
  citizen: Object.freeze([
    'view_public_records',
    'manage_local_draft',
    'add_user_note',
    'export_summary',
  ]),
  reviewer: Object.freeze([
    'view_public_records',
    'manage_local_draft',
    'add_user_note',
    'export_summary',
    'add_reviewer_note',
    'add_public_record',
    'flag_record',
    'view_audit_history',
  ]),
});

export function hasRolePermission(role, action) {
  const perms = ROLE_PERMISSIONS[role];
  return Array.isArray(perms) && perms.includes(action);
}

const EXTRA_SENSITIVE_PATTERNS = [
  [/\b(?:otp|one[\s-]?time[\s-]?password|pin|mpin|cvv)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  [/\b(?:ifsc)\s*[:=-]?\s*[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_BANK]'],
  [/\b(?:a\/c|acct|account\s*(?:no|number)?)\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_BANK]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
];

const SENSITIVE_DETECT_RULES = [
  { key: 'email', label: 'email address', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i },
  { key: 'phone', label: 'phone number', re: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { key: 'aadhaar', label: '12-digit ID number', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { key: 'pan', label: 'PAN-like ID', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { key: 'otp_password', label: 'OTP, PIN, or password value', re: /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|mpin|cvv)\s*[:=-]?\s*\S+/i },
  { key: 'bank', label: 'bank account or IFSC detail', re: /\b(?:ifsc|a\/c|acct|account\s*(?:no|number)?)\s*[:=-]?\s*[A-Z0-9]{6,18}\b/i },
  { key: 'token', label: 'credential or token', re: /\b(?:bearer\s+\S+|sk_[A-Za-z0-9_]+|AIza[0-9A-Za-z_-]{10,}|eyJ[A-Za-z0-9_-]{6,})/i },
];

export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  return SENSITIVE_DETECT_RULES
    .filter((rule) => rule.re.test(text))
    .map((rule) => ({ key: rule.key, label: rule.label }));
}

export function redactUserText(text, max = 1200) {
  if (text === null || text === undefined) return '';
  let cleaned = sanitizePlainText(String(text), { max });
  cleaned = minimizeForExternal(cleaned);
  for (const [re, label] of EXTRA_SENSITIVE_PATTERNS) {
    cleaned = cleaned.replace(re, label);
  }
  return cleaned;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const datePart = trimmed.slice(0, 10);
  if (!ISO_DATE_RE.test(datePart)) return false;
  const parsed = new Date(`${datePart}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === datePart;
}

export function safeSourceUrl(url) {
  return safeHttpUrl(url);
}

/**
 * Validates a public ferry route, timetable, safety notice, or authority record.
 * Never silently repairs broken provenance; reports errors and warnings explicitly.
 */
export function validateSourceRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return {
      valid: false,
      isIncomplete: true,
      errors: ['Record must be an object.'],
      warnings: [],
    };
  }

  const requiredStringFields = [
    ['id', 'Record ID'],
    ['title', 'Title'],
    ['issuingAuthority', 'Issuing authority'],
  ];

  for (const [field, label] of requiredStringFields) {
    if (!sanitizePlainText(record[field] ?? '', { multiline: false })) {
      errors.push(`${label} is required.`);
    }
  }

  if (!JURISDICTION_LEVELS.includes(record.jurisdiction)) {
    errors.push(`Jurisdiction must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
  }

  if (!DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Data kind must be one of: ${DATA_KINDS.join(', ')}.`);
  }

  if (record.dataKind === 'user_note') {
    errors.push('User-entered notes cannot be stored as verified public records.');
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Verification status must be one of: ${VERIFICATION_STATUSES.join(', ')}.`);
  }

  const rawUrl = typeof record.sourceUrl === 'string' ? record.sourceUrl.trim() : '';
  if (!rawUrl) {
    if (record.verificationStatus === 'unavailable') {
      warnings.push('Source URL is currently unavailable; direct jetty verification required.');
    } else {
      errors.push('Authoritative source URL is required.');
    }
  } else if (!safeSourceUrl(rawUrl)) {
    errors.push('Source URL must be a valid http:// or https:// URL without embedded credentials.');
  }

  if (!record.publicationDate) {
    if (record.verificationStatus === 'unavailable' || record.verificationStatus === 'incomplete') {
      warnings.push('Publication date is missing.');
    } else {
      errors.push('Publication date is required.');
    }
  } else if (!isValidIsoDate(record.publicationDate)) {
    errors.push('Publication date must be a valid YYYY-MM-DD date.');
  }

  if (!record.effectiveDate) {
    if (record.verificationStatus === 'unavailable' || record.verificationStatus === 'incomplete') {
      warnings.push('Effective date is missing.');
    } else {
      warnings.push('Effective date is not specified.');
    }
  } else if (!isValidIsoDate(record.effectiveDate)) {
    errors.push('Effective date must be a valid YYYY-MM-DD date.');
  } else if (isValidIsoDate(record.publicationDate) && record.effectiveDate < record.publicationDate) {
    warnings.push('Effective date is earlier than the publication date — confirm retrospective applicability.');
  }

  if (!record.lastVerifiedAt) {
    if (record.verificationStatus === 'verified') {
      errors.push('Verified records must include a last-verified timestamp.');
    } else {
      warnings.push('Last-verified timestamp is missing.');
    }
  } else if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('Last-verified timestamp must be a valid YYYY-MM-DD date (or ISO timestamp).');
  }

  const textToScan = [
    record.title,
    record.summary,
    record.notes,
    record.scheduleSummary,
    record.issuingAuthority,
  ]
    .filter(Boolean)
    .join(' ');
  const sensitiveHits = detectSensitiveData(textToScan);
  if (sensitiveHits.length > 0) {
    errors.push(
      `Possible sensitive personal data detected (${sensitiveHits.map((h) => h.label).join(', ')}). Redact before saving.`,
    );
  }

  const isIncomplete =
    record.verificationStatus === 'incomplete' ||
    !rawUrl ||
    !record.publicationDate ||
    !record.effectiveDate ||
    !record.lastVerifiedAt;

  return {
    valid: errors.length === 0,
    isIncomplete,
    errors,
    warnings,
  };
}

/**
 * Validates citizen-entered observation/note drafts.
 * Always forces dataKind = 'user_note' and prevents impersonating official status.
 */
export function validateCitizenSubmission(entry) {
  const errors = [];
  const warnings = [];
  const note = sanitizePlainText(entry?.note ?? '', { max: 900 });
  const routeLabel = sanitizePlainText(entry?.routeLabel ?? '', { max: 160, multiline: false });

  if (!routeLabel) {
    errors.push('Please enter the ferry route or terminal pair for your personal note.');
  }
  if (!note) {
    errors.push('Please describe what you checked or want to verify.');
  }

  if (entry?.dataKind === 'official_reference' || entry?.verificationStatus === 'verified') {
    errors.push('User-entered notes cannot be marked as official or verified status.');
  }

  const sensitiveHits = detectSensitiveData(`${routeLabel} ${note}`);
  if (sensitiveHits.length > 0) {
    warnings.push(
      `Sensitive data detected and will be redacted (${sensitiveHits.map((h) => h.label).join(', ')}).`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sanitized: {
      routeLabel: redactUserText(routeLabel, 160),
      note: redactUserText(note, 900),
      dataKind: 'user_note',
      verificationStatus: 'unverified',
    },
  };
}

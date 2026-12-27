/**
 * Data model, provenance validation, duplicate detection, freshness checks,
 * privacy redaction, jurisdiction separation, version/amendment history, and
 * least-privilege editorial role helpers for the University Migration
 * Certificate Inter-State Recognition Checklist (#6097).
 *
 * Non-authority guarantee:
 * Civic Help Setu is an independent civic-information platform. Records here
 * represent published process references and never constitute official status,
 * eligibility rulings, legal advice, or admission guarantees.
 */

export const CHECKLIST_SCHEMA_VERSION = '1.0.0';
export const STALE_AFTER_DAYS = 180;
export const MAX_NOTE_LENGTH = 400;
export const MAX_AUTHORITY_LENGTH = 180;

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency_specific',
]);

export const JURISDICTION_LABELS = Object.freeze({
  national: 'National',
  state: 'State / UT',
  district: 'District',
  municipal: 'Municipal / Local Body',
  agency_specific: 'University / Agency-Specific',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified published reference',
  unverified: 'Unverified — confirm directly',
  stale: 'Stale — re-verify current notice',
  conflicting: 'Conflicting rules flagged',
  incomplete: 'Incomplete provenance',
  unavailable: 'Source unavailable',
  superseded: 'Superseded by newer version',
});

export const EVIDENCE_REQUIREMENTS = Object.freeze([
  'required',
  'conditional',
  'optional',
]);

export const SOURCE_TIERS = Object.freeze([
  'verified_official',
  'general_guidance',
]);

export const RECORD_LAYERS = Object.freeze({
  OFFICIAL: 'official_published',
  CITIZEN: 'citizen_entered',
});

export const TRANSITION_TYPES = Object.freeze([
  'inter_state_university',
  'intra_state_university',
  'board_to_university',
  'equivalence_review',
  'duplicate_lost_certificate',
]);

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
});

export const PERMISSIONS = Object.freeze({
  VIEW_PUBLIC: 'view_public',
  ADD_LOCAL_NOTE: 'add_local_note',
  SUBMIT_REVIEW_FLAG: 'submit_review_flag',
  VIEW_AUDIT_HISTORY: 'view_audit_history',
  ADD_REVIEWER_NOTE: 'add_reviewer_note',
  AMEND_PUBLIC_RECORD: 'amend_public_record',
  SUPERSEDE_RECORD: 'supersede_record',
});

export const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC,
    PERMISSIONS.ADD_LOCAL_NOTE,
    PERMISSIONS.SUBMIT_REVIEW_FLAG,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC,
    PERMISSIONS.ADD_LOCAL_NOTE,
    PERMISSIONS.SUBMIT_REVIEW_FLAG,
    PERMISSIONS.VIEW_AUDIT_HISTORY,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC,
    PERMISSIONS.ADD_LOCAL_NOTE,
    PERMISSIONS.SUBMIT_REVIEW_FLAG,
    PERMISSIONS.VIEW_AUDIT_HISTORY,
    PERMISSIONS.ADD_REVIEWER_NOTE,
  ]),
  [ROLES.EDITOR]: Object.freeze(Object.values(PERMISSIONS)),
});

/**
 * Least-privilege role resolution: missing or unknown roles fail closed to public_viewer.
 */
export function resolveRole(role) {
  if (typeof role === 'string' && Object.prototype.hasOwnProperty.call(ROLE_PERMISSION_MATRIX, role)) {
    return role;
  }
  return ROLES.PUBLIC_VIEWER;
}

export function hasPermission(role, permission) {
  const resolved = resolveRole(role);
  return ROLE_PERMISSION_MATRIX[resolved].includes(permission);
}

/**
 * Patterns for personal/secret values that must never be stored or logged.
 */
export const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'aadhaar', label: 'possible Aadhaar/12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan', label: 'possible PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { id: 'ifsc', label: 'possible bank IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi },
  { id: 'bank_account', label: 'possible bank account number', regex: /\b(?:acct?|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi },
  { id: 'otp_password', label: 'possible OTP or password', regex: /\b(?:otp|passcode|password|pin)\s*(?:is|=|:|-)?\s*[A-Za-z0-9@#$%^&*!?]{4,}\b/gi },
  { id: 'passport', label: 'possible passport number', regex: /\bpassport\s*(?:no\.?|number|#|:)?\s*[A-Z]\d{7}\b/gi },
  { id: 'phone', label: 'possible phone number', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { id: 'email', label: 'possible email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
]);

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'otp',
  'password',
  'passcode',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'cardNumber',
  'cvv',
  'passportNumber',
  'fullMobile',
  'phone',
  'email',
]);

export function detectSensitiveContent(value) {
  const text = String(value ?? '');
  if (!text) return [];
  const findings = [];
  for (const pattern of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(pattern.regex.source, pattern.regex.flags);
    if (matcher.test(text)) {
      findings.push(pattern.id);
    }
  }
  return findings;
}

export function redactSensitiveText(value) {
  let text = String(value ?? '');
  const flags = [];
  for (const pattern of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(pattern.regex.source, pattern.regex.flags);
    if (matcher.test(text)) {
      flags.push(pattern.id);
      const replacer = new RegExp(pattern.regex.source, pattern.regex.flags);
      text = text.replace(replacer, `[REDACTED:${pattern.id.toUpperCase()}]`);
    }
  }
  return { text, redacted: flags.length > 0, flags };
}

export function sanitizeLogPayload(payload) {
  if (payload == null) return payload;
  if (typeof payload === 'string') return redactSensitiveText(payload).text;
  if (Array.isArray(payload)) return payload.map((item) => sanitizeLogPayload(item));
  if (typeof payload !== 'object') return payload;

  const clean = {};
  for (const [key, value] of Object.entries(payload)) {
    if (FORBIDDEN_PII_KEYS.some((forbidden) => forbidden.toLowerCase() === key.toLowerCase())) {
      clean[key] = '[REDACTED_KEY]';
    } else {
      clean[key] = sanitizeLogPayload(value);
    }
  }
  return clean;
}

export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isValidOfficialUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function computeDaysSinceVerified(lastVerifiedAt, now = new Date()) {
  if (!isValidIsoDate(lastVerifiedAt)) return null;
  const verifiedMs = new Date(`${lastVerifiedAt}T00:00:00Z`).getTime();
  const nowDate = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(nowDate.getTime())) return null;
  const todayUtc = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
  return Math.floor((todayUtc - verifiedMs) / 86400000);
}

/**
 * Validates a public migration recognition rule record against required provenance fields.
 */
export function validateRuleRecord(record, options = {}) {
  const errors = [];
  const warnings = [];
  const requireAllDates = options.requireAllDates !== false;

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [] };
  }

  if (!String(record.id ?? '').trim()) errors.push('Missing record id.');
  if (!String(record.title ?? '').trim()) errors.push('Missing plain-language title.');
  if (!String(record.issuingAuthority ?? '').trim()) errors.push('Missing issuing authority.');
  if (String(record.issuingAuthority ?? '').length > MAX_AUTHORITY_LENGTH) {
    errors.push(`Issuing authority exceeds ${MAX_AUTHORITY_LENGTH} characters.`);
  }

  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push('Invalid or missing jurisdiction level.');
  }
  if (!String(record.jurisdictionName ?? '').trim()) {
    errors.push('Missing jurisdiction name.');
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push('Invalid or missing verification status.');
  }
  if (!SOURCE_TIERS.includes(record.sourceTier)) {
    errors.push('Invalid or missing source tier.');
  }

  if (!String(record.sourceUrl ?? '').trim()) {
    if (record.verificationStatus === 'unavailable' || record.verificationStatus === 'incomplete') {
      warnings.push('Official source URL is not currently available.');
    } else {
      errors.push('Missing official source URL.');
    }
  } else if (!isValidOfficialUrl(record.sourceUrl)) {
    errors.push('Source URL must be a valid https:// address.');
  }

  if (requireAllDates) {
    if (!record.effectiveDate) {
      if (record.verificationStatus === 'incomplete' || record.verificationStatus === 'unavailable') {
        warnings.push('Publication/effective date is missing.');
      } else {
        errors.push('Missing publication or effective date (YYYY-MM-DD).');
      }
    } else if (!isValidIsoDate(record.effectiveDate)) {
      errors.push('Invalid publication or effective date format (expected YYYY-MM-DD).');
    }

    if (!record.lastVerifiedAt) {
      if (record.verificationStatus === 'incomplete' || record.verificationStatus === 'unavailable') {
        warnings.push('Last-verified timestamp is missing.');
      } else {
        errors.push('Missing last-verified date (YYYY-MM-DD).');
      }
    } else if (!isValidIsoDate(record.lastVerifiedAt)) {
      errors.push('Invalid last-verified date format (expected YYYY-MM-DD).');
    }
  }

  if (
    isValidIsoDate(record.effectiveDate) &&
    isValidIsoDate(record.lastVerifiedAt) &&
    record.lastVerifiedAt < record.effectiveDate
  ) {
    errors.push('Last-verified date cannot precede publication/effective date.');
  }

  const piiFindings = [
    ...detectSensitiveContent(record.title),
    ...detectSensitiveContent(record.summary),
    ...detectSensitiveContent(record.issuingAuthority),
    ...detectSensitiveContent(record.notes),
  ];
  if (piiFindings.length > 0) {
    errors.push(`Possible personal/sensitive content detected: ${Array.from(new Set(piiFindings)).join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Evaluates record freshness, completeness, conflict, unavailability, and supersession flags.
 */
export function evaluateRecordHealth(record, now = new Date(), staleAfterDays = STALE_AFTER_DAYS) {
  const flags = [];
  const validation = validateRuleRecord(record);
  const daysSinceVerified = computeDaysSinceVerified(record?.lastVerifiedAt, now);

  if (record?.verificationStatus === 'superseded' || record?.supersededById) {
    flags.push('superseded');
  }
  if (record?.verificationStatus === 'conflicting' || (Array.isArray(record?.conflictsWithIds) && record.conflictsWithIds.length > 0)) {
    flags.push('conflicting');
  }
  if (record?.verificationStatus === 'unavailable') {
    flags.push('unavailable');
  }
  if (
    record?.verificationStatus === 'incomplete' ||
    !record?.sourceUrl ||
    !record?.effectiveDate ||
    !record?.lastVerifiedAt
  ) {
    flags.push('incomplete');
  }
  if (record?.verificationStatus === 'unverified') {
    flags.push('unverified');
  }
  if (
    record?.verificationStatus === 'stale' ||
    (daysSinceVerified !== null && daysSinceVerified > staleAfterDays)
  ) {
    flags.push('stale');
  }

  const uniqueFlags = Array.from(new Set(flags));
  let effectiveStatus = 'verified';
  if (uniqueFlags.includes('superseded')) effectiveStatus = 'superseded';
  else if (uniqueFlags.includes('conflicting')) effectiveStatus = 'conflicting';
  else if (uniqueFlags.includes('unavailable')) effectiveStatus = 'unavailable';
  else if (uniqueFlags.includes('incomplete')) effectiveStatus = 'incomplete';
  else if (uniqueFlags.includes('stale')) effectiveStatus = 'stale';
  else if (uniqueFlags.includes('unverified')) effectiveStatus = 'unverified';

  return {
    effectiveStatus,
    flags: uniqueFlags,
    daysSinceVerified,
    isStale: uniqueFlags.includes('stale'),
    needsReview: uniqueFlags.length > 0 || !validation.valid,
    validation,
  };
}

/**
 * Computes a normalized fingerprint for duplicate rule detection.
 */
export function buildDuplicateKey(record) {
  return [
    normalizeText(record?.issuingAuthority),
    normalizeText(record?.jurisdictionLevel),
    normalizeText(record?.jurisdictionName),
    normalizeText(record?.certificateType),
    normalizeText(record?.programmeScope || 'all'),
  ].join('|');
}

function tokenOverlapRatio(a, b) {
  const tokensA = new Set(normalizeText(a).split(' ').filter((w) => w.length > 2));
  const tokensB = new Set(normalizeText(b).split(' ').filter((w) => w.length > 2));
  if (!tokensA.size || !tokensB.size) return 0;
  let shared = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) shared += 1;
  }
  return shared / Math.min(tokensA.size, tokensB.size);
}

/**
 * Finds exact or near-duplicate public rule records.
 */
export function findDuplicateRecords(candidate, existingRecords = []) {
  const matches = [];
  const candidateKey = buildDuplicateKey(candidate);
  const candidateUrl = normalizeText(candidate?.sourceUrl);

  for (const record of existingRecords) {
    if (!record || record.id === candidate?.id) continue;
    const reasons = [];
    if (buildDuplicateKey(record) === candidateKey && candidateKey !== '||||') {
      reasons.push('Same issuing authority, jurisdiction, certificate type, and scope');
    }
    if (
      candidateUrl &&
      candidateUrl === normalizeText(record.sourceUrl) &&
      normalizeText(candidate?.jurisdictionName) === normalizeText(record.jurisdictionName) &&
      tokenOverlapRatio(candidate?.title, record.title) >= 0.7
    ) {
      reasons.push('Same source URL and closely matching title within jurisdiction');
    }
    if (reasons.length > 0) {
      matches.push({ recordId: record.id, title: record.title, reasons });
    }
  }
  return matches;
}

/**
 * Checks that rules across different jurisdiction tiers or states are kept separate.
 */
export function checkJurisdictionSeparation(records = []) {
  const buckets = {
    national: [],
    state: [],
    district: [],
    municipal: [],
    agency_specific: [],
  };
  const crossStateAlerts = [];
  const stateKeys = new Set();

  for (const record of records) {
    const tier = JURISDICTION_LEVELS.includes(record?.jurisdictionLevel)
      ? record.jurisdictionLevel
      : 'agency_specific';
    buckets[tier].push(record);
    if (record?.jurisdictionLevel === 'state' && record?.jurisdictionName) {
      stateKeys.add(record.jurisdictionName);
    }
  }

  if (stateKeys.size > 1) {
    crossStateAlerts.push(
      `Rules from multiple State/UT jurisdictions (${Array.from(stateKeys).join(', ')}) are shown separately; do not assume one state's rule applies in another.`
    );
  }

  return {
    buckets,
    stateCount: stateKeys.size,
    crossStateAlerts,
  };
}

/**
 * Validates a citizen-entered evidence chronology note.
 */
export function validateEvidenceEntry(entry) {
  const errors = [];
  const rawText = String(entry?.summary ?? '').trim();
  if (!rawText) errors.push('Enter a short summary of the step or reply.');
  if (rawText.length > MAX_NOTE_LENGTH) {
    errors.push(`Keep each entry under ${MAX_NOTE_LENGTH} characters.`);
  }
  if (entry?.date && !isValidIsoDate(entry.date)) {
    errors.push('Enter a valid calendar date (YYYY-MM-DD).');
  }
  const redacted = redactSensitiveText(rawText);
  return {
    valid: errors.length === 0,
    errors,
    sanitizedSummary: redacted.text,
    wasRedacted: redacted.redacted,
    redactionFlags: redacted.flags,
  };
}

/**
 * Creates a reviewer note strictly separated from official published rule text.
 */
export function createReviewerNote({ role, authorLabel, note, statusFlag = 'review_requested', now = new Date() }) {
  const resolvedRole = resolveRole(role);
  if (!hasPermission(resolvedRole, PERMISSIONS.SUBMIT_REVIEW_FLAG)) {
    return { ok: false, error: 'Role does not have permission to submit review notes.' };
  }
  const redacted = redactSensitiveText(String(note ?? '').trim());
  if (!redacted.text) {
    return { ok: false, error: 'Review note text is required.' };
  }
  const timestamp = now instanceof Date ? now.toISOString() : String(now);
  return {
    ok: true,
    note: {
      id: `rn-${timestamp.slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`,
      actorRole: resolvedRole,
      authorLabel: redactSensitiveText(authorLabel || resolvedRole).text.slice(0, 60),
      statusFlag,
      text: redacted.text.slice(0, MAX_NOTE_LENGTH),
      wasRedacted: redacted.redacted,
      createdAt: timestamp,
      layer: RECORD_LAYERS.CITIZEN,
    },
  };
}

/**
 * Creates an append-only audit entry for public-record changes or review flags.
 */
export function appendAuditEntry(history = [], entry = {}, now = new Date()) {
  const timestamp = now instanceof Date ? now.toISOString() : String(now);
  const auditItem = {
    id: `aud-${timestamp.slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp,
    actorRole: resolveRole(entry.actorRole),
    action: String(entry.action || 'updated'),
    recordId: String(entry.recordId || 'unknown'),
    summary: redactSensitiveText(entry.summary || '').text.slice(0, 240),
    before: sanitizeLogPayload(entry.before ?? null),
    after: sanitizeLogPayload(entry.after ?? null),
  };
  return [auditItem, ...history];
}

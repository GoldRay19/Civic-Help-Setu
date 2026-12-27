// Data schema, validation, privacy redaction, freshness evaluation,
// duplicate detection, amendment history, and permission checks for the
// Public Examination Result Revaluation and Answer Script Request Planner (#6096).

export const JURISDICTION_TIERS = Object.freeze([
  { id: 'national', label: 'National Board / Central Authority' },
  { id: 'state', label: 'State Examination Board' },
  { id: 'agency_specific', label: 'University / Autonomous Examining Agency' },
  { id: 'district', label: 'District / Regional Office Boundary' },
  { id: 'institutional', label: 'School / College Exam Cell' },
]);

export const JURISDICTION_TIER_IDS = Object.freeze(
  JURISDICTION_TIERS.map((tier) => tier.id)
);

export const PROCESS_TYPES = Object.freeze([
  {
    id: 'scrutiny',
    label: 'Scrutiny / Re-totaling / Verification',
    shortLabel: 'Scrutiny / Re-totaling',
    summary:
      'Checks arithmetic totals, un-evaluated answers, or mark-transfer errors without re-marking your answers. Exact terminology varies by board.',
  },
  {
    id: 'photocopy',
    label: 'Answer Script Photocopy / Digital Copy',
    shortLabel: 'Photocopy',
    summary:
      'Provides a copy of the evaluated answer book where the authority permits it. Several boards require this step before revaluation.',
  },
  {
    id: 'inspection',
    label: 'In-Person Answer Script Inspection',
    shortLabel: 'Inspection',
    summary:
      'Lets a candidate view the evaluated script at a designated office under authority rules when photocopies are not issued or as an alternative.',
  },
  {
    id: 'revaluation',
    label: 'Revaluation / Re-evaluation',
    shortLabel: 'Revaluation',
    summary:
      'Re-assesses eligible answers under the board or university marking scheme. Marks can increase, stay unchanged, or decrease per the notice.',
  },
  {
    id: 'appeal',
    label: 'Challenge / Second Review / Grievance Appeal',
    shortLabel: 'Appeal / Review',
    summary:
      'Formal escalation, ombudsperson review, or statutory information route if a published procedure was not followed or a prior step yielded an unresolved discrepancy.',
  },
]);

export const PROCESS_TYPE_IDS = Object.freeze(PROCESS_TYPES.map((p) => p.id));

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'superseded',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const CONTENT_ORIGINS = Object.freeze([
  'official_source',
  'general_guidance',
  'user_entered',
]);

export const EVIDENCE_TIERS = Object.freeze([
  'required',
  'conditional',
  'optional',
]);

export const USER_ROLES = Object.freeze({
  VIEWER: 'viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
});

export const ROLE_PERMISSIONS = Object.freeze({
  [USER_ROLES.VIEWER]: Object.freeze({
    canCreateRecord: false,
    canAmendRecord: false,
    canChangeVerificationStatus: false,
    canAddReviewerNote: false,
  }),
  [USER_ROLES.CONTRIBUTOR]: Object.freeze({
    canCreateRecord: true,
    canAmendRecord: true,
    canChangeVerificationStatus: false,
    canAddReviewerNote: false,
  }),
  [USER_ROLES.REVIEWER]: Object.freeze({
    canCreateRecord: true,
    canAmendRecord: true,
    canChangeVerificationStatus: true,
    canAddReviewerNote: true,
  }),
});

export const DEFAULT_STALE_THRESHOLD_DAYS = 180;
export const DEFAULT_EXPIRING_SOON_DAYS = 30;

export function hasPermission(role, permissionKey) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return Boolean(perms[permissionKey]);
}

const PII_PATTERNS = [
  {
    kind: 'aadhaar_like',
    label: '12-digit identity-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    kind: 'pan_like',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
  },
  {
    kind: 'otp_or_pin',
    label: 'OTP / PIN / password statement',
    regex: /\b(?:otp|pin|password|passwd|cvv|mpin)\s*[:=\-#]?\s*[A-Za-z0-9!@#$%^&*_.-]{3,}/gi,
  },
  {
    kind: 'bank_or_account',
    label: 'Bank account / card-like number',
    regex: /\b(?:\d[\s-]?){13,19}\b/g,
  },
  {
    kind: 'upi_like',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:oksbi|okaxis|okicici|okhdfcbank|ybl|ibl|paytm|upi|axl|apl)\b/gi,
  },
  {
    kind: 'ifsc_like',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    kind: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    kind: 'phone',
    label: 'Phone number',
    regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
  },
];

/**
 * Detects potential sensitive personal information or credentials in free text.
 * Returns unique detected pattern descriptors without echoing raw secret values.
 */
export function detectSensitiveData(input) {
  if (typeof input !== 'string' || !input) return [];
  const findings = [];
  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(input)) {
      findings.push({ kind: pattern.kind, label: pattern.label });
    }
  }
  return findings;
}

/**
 * Redacts sensitive personal data and credential patterns before storing,
 * displaying in audit logs, or exporting summaries.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  let result = input;
  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    result = result.replace(pattern.regex, `[REDACTED:${pattern.kind}]`);
  }
  return result;
}

export function isValidHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function isValidIsoDate(rawDate) {
  if (typeof rawDate !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(rawDate.trim())) {
    return false;
  }
  const timestamp = Date.parse(rawDate.trim());
  return Number.isFinite(timestamp);
}

export function daysBetween(olderDateStr, newerDateInput = new Date()) {
  if (!isValidIsoDate(olderDateStr)) return null;
  const older = new Date(olderDateStr).getTime();
  const newer = newerDateInput instanceof Date
    ? newerDateInput.getTime()
    : Date.parse(String(newerDateInput));
  if (!Number.isFinite(older) || !Number.isFinite(newer)) return null;
  return Math.floor((newer - older) / (1000 * 60 * 60 * 24));
}

export function normalizeUrlForComparison(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

/**
 * Evaluates record freshness, completeness, conflict, and review flags
 * without silently overwriting the stored verificationStatus.
 */
export function evaluateRecordHealth(record, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const staleThresholdDays = options.staleThresholdDays ?? DEFAULT_STALE_THRESHOLD_DAYS;
  const expiringSoonDays = options.expiringSoonDays ?? DEFAULT_EXPIRING_SOON_DAYS;
  const flags = [];

  if (!record || typeof record !== 'object') {
    return { effectiveStatus: 'incomplete', flags: ['invalid_record'], daysSinceVerified: null };
  }

  const storedStatus = VERIFICATION_STATUSES.includes(record.verificationStatus)
    ? record.verificationStatus
    : 'unverified';

  const daysSinceVerified = daysBetween(record.lastVerifiedAt, now);

  if (storedStatus === 'superseded') flags.push('superseded');
  if (storedStatus === 'conflicting') flags.push('conflicting');
  if (storedStatus === 'unavailable') flags.push('unavailable');
  if (storedStatus === 'incomplete') flags.push('incomplete');
  if (storedStatus === 'unverified') flags.push('unverified');

  const missingCore =
    !record.issuingAuthority ||
    !record.jurisdictionCode ||
    !isValidHttpsUrl(record.sourceUrl) ||
    !record.publicationDate;

  if (missingCore && !flags.includes('incomplete')) {
    flags.push('incomplete');
  }

  if (record.sourceExpiresAt && isValidIsoDate(record.sourceExpiresAt)) {
    const daysPastExpiry = daysBetween(record.sourceExpiresAt, now);
    if (daysPastExpiry !== null && daysPastExpiry > 0) {
      flags.push('expired');
    } else if (daysPastExpiry !== null && daysPastExpiry >= -expiringSoonDays) {
      flags.push('expiring_soon');
    }
  }

  if (
    storedStatus === 'verified' &&
    daysSinceVerified !== null &&
    daysSinceVerified > staleThresholdDays
  ) {
    flags.push('stale');
  } else if (storedStatus === 'stale' && !flags.includes('stale')) {
    flags.push('stale');
  }

  if (daysSinceVerified === null && storedStatus !== 'unavailable' && !flags.includes('unverified_date')) {
    flags.push('unverified_date');
  }

  let effectiveStatus = storedStatus;
  if (storedStatus === 'verified') {
    if (flags.includes('expired') || flags.includes('stale')) {
      effectiveStatus = 'stale';
    } else if (flags.includes('incomplete')) {
      effectiveStatus = 'incomplete';
    }
  }

  const needsReview = flags.some((flag) =>
    ['stale', 'expired', 'conflicting', 'incomplete', 'unavailable', 'unverified', 'superseded'].includes(flag)
  );

  return {
    effectiveStatus,
    storedStatus,
    flags,
    daysSinceVerified,
    needsReview,
  };
}

/**
 * Validates a public reference record submission or amendment.
 * Rejects missing required provenance fields, non-HTTPS URLs, invalid tiers,
 * or sensitive personal data.
 */
export function validateAuthorityRecord(candidate) {
  const errors = [];
  const warnings = [];

  if (!candidate || typeof candidate !== 'object') {
    return { valid: false, errors: ['Record payload is required.'], warnings };
  }

  const title = typeof candidate.title === 'string' ? candidate.title.trim() : '';
  const authority = typeof candidate.issuingAuthority === 'string' ? candidate.issuingAuthority.trim() : '';
  const jurisdictionCode = typeof candidate.jurisdictionCode === 'string' ? candidate.jurisdictionCode.trim() : '';
  const summary = typeof candidate.summary === 'string' ? candidate.summary.trim() : '';

  if (title.length < 5) {
    errors.push('Title must be at least 5 characters describing the official notice or process.');
  }
  if (authority.length < 3) {
    errors.push('Issuing authority name is required.');
  }
  if (!JURISDICTION_TIER_IDS.includes(candidate.jurisdictionTier)) {
    errors.push('Select a valid jurisdiction tier (national, state, agency_specific, district, or institutional).');
  }
  if (!jurisdictionCode) {
    errors.push('Jurisdiction boundary code or region label is required (for example IN-CENTRAL, IN-MH, or UNIV-DU).');
  }
  if (!isValidHttpsUrl(candidate.sourceUrl)) {
    errors.push('Provide a valid HTTPS URL pointing to the official authority notice or portal.');
  }
  if (!isValidIsoDate(candidate.publicationDate)) {
    errors.push('Publication or notice date is required in YYYY-MM-DD format.');
  }
  if (candidate.effectiveDate && !isValidIsoDate(candidate.effectiveDate)) {
    errors.push('Effective date must be in YYYY-MM-DD format.');
  }
  if (candidate.lastVerifiedAt && !isValidIsoDate(candidate.lastVerifiedAt)) {
    errors.push('Last-verified date must be in YYYY-MM-DD format.');
  }
  if (candidate.sourceExpiresAt && !isValidIsoDate(candidate.sourceExpiresAt)) {
    errors.push('Source review/expiry date must be in YYYY-MM-DD format.');
  }
  if (
    candidate.publicationDate &&
    candidate.effectiveDate &&
    isValidIsoDate(candidate.publicationDate) &&
    isValidIsoDate(candidate.effectiveDate) &&
    Date.parse(candidate.effectiveDate) < Date.parse(candidate.publicationDate)
  ) {
    warnings.push('Effective date precedes publication date; verify whether this is a retrospective circular.');
  }
  if (!VERIFICATION_STATUSES.includes(candidate.verificationStatus)) {
    errors.push('Select a valid verification status.');
  }
  if (!Array.isArray(candidate.processTypes) || candidate.processTypes.length === 0) {
    errors.push('Select at least one applicable review process type.');
  } else if (candidate.processTypes.some((type) => !PROCESS_TYPE_IDS.includes(type))) {
    errors.push('Record contains an unknown process type.');
  }
  if (summary.length < 15) {
    errors.push('Plain-language summary must be at least 15 characters.');
  }

  const textToScan = [title, authority, summary, candidate.reviewerNotes || '', candidate.deadlinePolicyNote || '', candidate.feePolicyNote || ''].join(' ');
  const sensitiveFindings = detectSensitiveData(textToScan);
  if (sensitiveFindings.length > 0) {
    errors.push(
      `Remove potential sensitive information before saving (${sensitiveFindings.map((f) => f.label).join(', ')}).`
    );
  }

  if (candidate.verificationStatus === 'verified' && !candidate.lastVerifiedAt) {
    warnings.push('Verified records should include a last-verified date so staleness can be tracked.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Checks for likely duplicate records by matching:
 *  - same normalized HTTPS source URL + same authority + same process scope, OR
 *  - same authority + same jurisdictionCode + very similar normalized title.
 */
export function findDuplicateRecords(candidate, existingRecords = []) {
  if (!candidate || !Array.isArray(existingRecords)) return [];
  const candidateUrl = normalizeUrlForComparison(candidate.sourceUrl);
  const candidateTitle = String(candidate.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const candidateAuthority = String(candidate.issuingAuthority || '').trim().toLowerCase();
  const candidateJurisdiction = String(candidate.jurisdictionCode || '').trim().toLowerCase();

  return existingRecords.filter((existing) => {
    if (!existing || existing.id === candidate.id) return false;
    const existingUrl = normalizeUrlForComparison(existing.sourceUrl);
    const existingTitle = String(existing.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const existingAuthority = String(existing.issuingAuthority || '').trim().toLowerCase();
    const existingJurisdiction = String(existing.jurisdictionCode || '').trim().toLowerCase();

    const sameUrlAndAuthority =
      candidateUrl &&
      existingUrl === candidateUrl &&
      candidateAuthority &&
      existingAuthority === candidateAuthority &&
      candidateJurisdiction === existingJurisdiction;

    const sameTitleAndJurisdiction =
      candidateTitle &&
      existingTitle === candidateTitle &&
      candidateJurisdiction === existingJurisdiction &&
      candidateAuthority === existingAuthority;

    return Boolean(sameUrlAndAuthority || sameTitleAndJurisdiction);
  });
}

/**
 * Creates a non-destructive amendment of an existing record, preserving the
 * previous snapshot inside `amendmentHistory` instead of silently overwriting it.
 */
export function createAmendedRecord(previousRecord, updates, actor = {}) {
  const timestamp = actor.timestamp || new Date().toISOString();
  const actorRole = actor.role || USER_ROLES.CONTRIBUTOR;
  const previousSnapshot = {
    version: previousRecord.version || 1,
    title: previousRecord.title,
    sourceUrl: previousRecord.sourceUrl,
    publicationDate: previousRecord.publicationDate,
    effectiveDate: previousRecord.effectiveDate,
    lastVerifiedAt: previousRecord.lastVerifiedAt,
    verificationStatus: previousRecord.verificationStatus,
    summary: previousRecord.summary,
    archivedAt: timestamp,
    changeReason: redactSensitiveText(actor.reason || 'Record updated'),
    changedByRole: actorRole,
  };

  const nextVersion = (previousRecord.version || 1) + 1;
  const nextHistory = [
    ...(Array.isArray(previousRecord.amendmentHistory) ? previousRecord.amendmentHistory : []),
    previousSnapshot,
  ];

  const reviewerNotes = updates.reviewerNotes !== undefined
    ? redactSensitiveText(String(updates.reviewerNotes))
    : previousRecord.reviewerNotes || '';

  return {
    ...previousRecord,
    ...updates,
    title: updates.title !== undefined ? redactSensitiveText(String(updates.title).trim()) : previousRecord.title,
    summary: updates.summary !== undefined ? redactSensitiveText(String(updates.summary).trim()) : previousRecord.summary,
    reviewerNotes,
    version: nextVersion,
    updatedAt: timestamp,
    amendmentHistory: nextHistory,
  };
}

/**
 * Builds an append-only audit entry with sensitive text redacted.
 */
export function createAuditEntry({
  action,
  recordId,
  actorRole = USER_ROLES.CONTRIBUTOR,
  summary,
  timestamp = new Date().toISOString(),
  previousStatus = null,
  nextStatus = null,
}) {
  return Object.freeze({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp,
    action: String(action || 'unknown'),
    recordId: String(recordId || 'global'),
    actorRole: String(actorRole),
    previousStatus,
    nextStatus,
    summary: redactSensitiveText(String(summary || '')),
  });
}

/**
 * Verifies that a list of records never mixes distinct jurisdiction codes when
 * strict single-authority scoping is requested.
 */
export function assertSingleJurisdictionScope(records = []) {
  const uniqueCodes = new Set(
    records
      .map((item) => item && item.jurisdictionCode)
      .filter(Boolean)
  );
  return {
    isSingleBoundary: uniqueCodes.size <= 1,
    jurisdictionCodes: Array.from(uniqueCodes),
  };
}

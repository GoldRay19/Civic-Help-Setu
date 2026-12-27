/**
 * Data schema, validation, date boundary evaluation, jurisdiction rules,
 * and heritage-security / privacy guards for the Public Archaeological
 * Monument Conservation Work Notice and Visitor Impact Tracker (#6212).
 *
 * Non-inference guarantee:
 * - Missing official dates, tender URLs, contacts, or reopening schedules
 *   stay null and must be surfaced explicitly as unavailable/unpublished.
 * - Source records (official notice metadata) are strictly separated from
 *   editorial explanations (plain-language summaries).
 * - Details that could facilitate damage, vandalism, or theft of protected
 *   heritage assets are rejected before display or local storage.
 */

export const SCHEMA_VERSION = '1.0.0';

/** Days since lastVerifiedDate after which a notice is flagged stale. */
export const DEFAULT_STALE_AFTER_DAYS = 90;

/** Days after which an emergency advisory requires urgent re-verification. */
export const EMERGENCY_STALE_AFTER_DAYS = 30;

export const JURISDICTIONS = Object.freeze({
  ASI_CENTRAL: 'asi_central',
  STATE_ARCHAEOLOGY: 'state_archaeology',
  MUNICIPAL_HERITAGE: 'municipal_heritage',
  MULTI_AGENCY: 'multi_agency',
});

export const JURISDICTION_RULES = Object.freeze({
  [JURISDICTIONS.ASI_CENTRAL]: {
    id: JURISDICTIONS.ASI_CENTRAL,
    label: 'Central (ASI)',
    shortLabel: 'ASI',
    statuteLabel: 'Ancient Monuments and Archaeological Sites and Remains (AMASR) Act framework',
    requiredNoticeFields: ['documentRef', 'sourceUrl', 'effectiveDate', 'publicationDate', 'lastVerifiedDate'],
    requiresCircleCode: true,
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    allowedDomains: ['.gov.in', '.nic.in'],
    guidance:
      'Notices for centrally protected monuments are typically issued by the relevant Archaeological Survey of India (ASI) Circle office. Verify any entry closure or diversion against the Circle notice board or official ASI portal.',
  },
  [JURISDICTIONS.STATE_ARCHAEOLOGY]: {
    id: JURISDICTIONS.STATE_ARCHAEOLOGY,
    label: 'State Archaeology Department',
    shortLabel: 'State',
    statuteLabel: 'State Protected Monuments & Archaeological Sites Act framework',
    requiredNoticeFields: ['documentRef', 'sourceUrl', 'effectiveDate', 'publicationDate', 'lastVerifiedDate'],
    requiresCircleCode: false,
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    allowedDomains: ['.gov.in', '.nic.in'],
    guidance:
      'State-protected monument notices are governed by the respective State Directorate or Department of Archaeology. Local conservation schedules and ticket rules may differ from ASI monuments.',
  },
  [JURISDICTIONS.MUNICIPAL_HERITAGE]: {
    id: JURISDICTIONS.MUNICIPAL_HERITAGE,
    label: 'Municipal / Urban Heritage Body',
    shortLabel: 'Municipal',
    statuteLabel: 'Municipal Heritage Precinct & Conservation Regulations',
    requiredNoticeFields: ['documentRef', 'sourceUrl', 'effectiveDate', 'publicationDate', 'lastVerifiedDate'],
    requiresCircleCode: false,
    staleAfterDays: 60,
    allowedDomains: ['.gov.in', '.nic.in'],
    guidance:
      'Listed precinct structures and municipal heritage gates follow civic body conservation orders. Check both the Heritage Conservation Committee notice and ward-level access diversions.',
  },
  [JURISDICTIONS.MULTI_AGENCY]: {
    id: JURISDICTIONS.MULTI_AGENCY,
    label: 'Multi-Agency Co-Managed Site',
    shortLabel: 'Multi-Agency',
    statuteLabel: 'Joint Custody (ASI / State / Forest / Municipal / Trust arrangements)',
    requiredNoticeFields: ['documentRef', 'sourceUrl', 'effectiveDate', 'publicationDate', 'lastVerifiedDate'],
    requiresCircleCode: false,
    staleAfterDays: 60,
    allowedDomains: ['.gov.in', '.nic.in'],
    guidance:
      'Multi-agency sites have overlapping custodians for core structures, approach roads, buffer zones, or visitor facilities. Confirm which authority controls the specific affected zone before reporting signage issues or planning group visits.',
  },
});

export const WORK_CATEGORIES = Object.freeze({
  ROUTINE_CONSERVATION: 'routine_conservation',
  EMERGENCY_STRUCTURAL_ADVISORY: 'emergency_structural_advisory',
});

export const ACCESS_STATUSES = Object.freeze({
  OPEN: 'open',
  PARTIAL_RESTRICTION: 'partial_restriction',
  TEMPORARY_DIVERSION: 'temporary_diversion',
  CLOSED: 'closed',
  REOPENED: 'reopened',
  WITHDRAWN: 'withdrawn',
  SUPERSEDED: 'superseded',
  UNCONFIRMED: 'unconfirmed',
});

export const SOURCE_STATUSES = Object.freeze({
  AVAILABLE: 'available',
  STALE: 'stale',
  UNAVAILABLE: 'unavailable',
  MISSING_LINK: 'missing_link',
});

export const REPORT_CATEGORIES = Object.freeze({
  DAMAGED_SIGNAGE: 'damaged_signage',
  MISSING_DIVERSION_SIGN: 'missing_diversion_sign',
  INACCESSIBLE_ROUTE: 'inaccessible_route',
  OUTDATED_CLOSURE_BOARD: 'outdated_closure_board',
  MISSING_MULTILINGUAL_INFO: 'missing_multilingual_info',
  MISSING_TENDER_REFERENCE: 'missing_tender_reference',
});

export const REPORT_CATEGORY_LABELS = Object.freeze({
  [REPORT_CATEGORIES.DAMAGED_SIGNAGE]: 'Damaged or unreadable conservation / directional signage',
  [REPORT_CATEGORIES.MISSING_DIVERSION_SIGN]: 'Missing or unclear temporary diversion signage',
  [REPORT_CATEGORIES.INACCESSIBLE_ROUTE]: 'Inaccessible step-free route, ramp, or facility information',
  [REPORT_CATEGORIES.OUTDATED_CLOSURE_BOARD]: 'Outdated on-site closure or reopening notice board',
  [REPORT_CATEGORIES.MISSING_MULTILINGUAL_INFO]: 'Missing multilingual heritage or safety signage',
  [REPORT_CATEGORIES.MISSING_TENDER_REFERENCE]: 'Missing or unreadable public work-order / notice reference board',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL_RECORD: 'official_record',
  EDITORIAL_EXPLANATION: 'editorial_explanation',
  VISITOR_REPORT: 'visitor_report',
});

/**
 * Patterns detecting sensitive security information that could facilitate
 * theft, vandalism, trespassing, or structural damage at heritage sites.
 */
const SENSITIVE_SECURITY_PATTERNS = [
  {
    code: 'cctv_or_surveillance',
    regex: /\b(cctv\s*blind\s*spot|camera\s*blind|dead\s*angle|surveillance\s*gap|unmonitored\s*corner|camera\s*offline)\b/i,
    reason: 'Surveillance gaps or camera blind spots cannot be published because they heighten theft and vandalism risk.',
  },
  {
    code: 'alarm_or_lock',
    regex: /\b(alarm\s*code|lock\s*combination|padlock\s*code|key\s*location|master\s*key|bypass\s*alarm|disable\s*sensor|pin\s*code)\b/i,
    reason: 'Alarm codes, lock details, or key locations cannot be published for monument security.',
  },
  {
    code: 'guard_schedule',
    regex: /\b(guard\s*(shift|patrol|schedule|roster|changeover)|security\s*patrol\s*time|unguarded\s*between|no\s*watchman|empty\s*at\s*night)\b/i,
    reason: 'Guard patrol timings or staffing gaps cannot be published because they could facilitate unauthorized entry or theft.',
  },
  {
    code: 'vault_or_artifact_storage',
    regex: /\b(strong\s*room|artifact\s*vault|relic\s*storage|reserve\s*collection\s*door|antiquit(?:y|ies)\s*safe|storage\s*inventory|gold\s*idol\s*location)\b/i,
    reason: 'Artifact storage room, vault, or reserve-collection locations cannot be published.',
  },
  {
    code: 'breach_or_vandalism_weakness',
    regex: /\b(broken\s*perimeter\s*gap|fence\s*hole|climb\s*over\s*wall|loose\s*relic|detachable\s*carving|exposed\s*keystone|crawl\s*under\s*gate|easy\s*entry\s*at\s*night)\b/i,
    reason: 'Details of perimeter breaches, detachable carvings, or exploitable structural weak points cannot be published.',
  },
  {
    code: 'exact_gps',
    regex: /\b\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b/,
    reason: 'Precise GPS coordinates of sensitive zones or exposed features cannot be published; use public gate or landmark names instead.',
  },
];

const PII_PATTERNS = {
  aadhaar: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  pan: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
  email: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  phone: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
  houseNumber: /\b(flat|apt|house|plot|door)\s*(?:no\.?|#)?\s*[a-z0-9/-]+\b/gi,
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Parse a YYYY-MM-DD calendar date into UTC midnight ms without local-timezone drift.
 * Returns null for invalid dates (e.g., 2026-02-30).
 * @param {string|null|undefined} value
 * @returns {number|null}
 */
export function parseIsoDateMs(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [year, month, day] = trimmed.split('-').map(Number);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/**
 * Whole UTC calendar days from `fromDate` to `toDate` (to - from).
 * Returns null if either input is not a valid YYYY-MM-DD string.
 */
export function diffCalendarDays(fromDate, toDate) {
  const fromMs = parseIsoDateMs(fromDate);
  const toMs = parseIsoDateMs(toDate);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Format an ISO date string for display, or explicit unpublished text when missing.
 */
export function formatNoticeDate(value, fallback = 'Not officially published') {
  if (parseIsoDateMs(value) === null) return fallback;
  const [year, month, day] = value.trim().split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Validate HTTPS source URL. Rejects javascript:, http:, relative URLs, and malformed strings.
 * Optionally enforces official Indian government domains (.gov.in / .nic.in).
 */
export function validateSourceUrl(url, { requireOfficialDomain = false } = {}) {
  if (!url || typeof url !== 'string') {
    return { valid: false, reason: 'Source URL is not published.' };
  }
  const trimmed = url.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Source URL is malformed.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS source URLs are accepted.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (requireOfficialDomain && !host.endsWith('.gov.in') && !host.endsWith('.nic.in')) {
    return {
      valid: false,
      reason: 'Source URL is outside standard official government domains (.gov.in / .nic.in).',
    };
  }
  return { valid: true, normalizedUrl: parsed.href, hostname: host };
}

/**
 * Check free text for sensitive monument-security information that could facilitate
 * theft, vandalism, or structural harm.
 */
export function detectSensitiveSecurityDetails(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { blocked: false, matches: [] };
  }
  const matches = [];
  for (const rule of SENSITIVE_SECURITY_PATTERNS) {
    if (rule.regex.test(text)) {
      matches.push({ code: rule.code, reason: rule.reason });
    }
  }
  return { blocked: matches.length > 0, matches };
}

/**
 * Redact personal identifiers (Aadhaar, PAN, email, phone, residential door numbers)
 * from user-submitted report text before storing or exporting.
 */
export function redactPersonalInfo(text) {
  if (typeof text !== 'string') return { sanitized: '', redactions: [] };
  const redactions = [];
  let sanitized = text;

  for (const [label, regex] of Object.entries(PII_PATTERNS)) {
    const cloned = new RegExp(regex.source, regex.flags);
    if (cloned.test(sanitized)) {
      redactions.push(label);
      sanitized = sanitized.replace(regex, `[REDACTED_${label.toUpperCase()}]`);
    }
  }

  return { sanitized: sanitized.trim(), redactions };
}

/**
 * Evaluate notice schedule boundaries (future / active / expired / unconfirmed)
 * against an explicit ISO reference date (YYYY-MM-DD).
 */
export function evaluateEffectiveWindow(notice, referenceDate) {
  const refMs = parseIsoDateMs(referenceDate);
  const startMs = parseIsoDateMs(notice?.effectiveDate);
  const endMs = notice?.expectedReopeningDate ? parseIsoDateMs(notice.expectedReopeningDate) : null;

  if (refMs === null) {
    return { state: 'unknown_reference_date', daysUntilEffective: null, daysRemaining: null };
  }
  if (notice?.accessStatus === ACCESS_STATUSES.WITHDRAWN) {
    return { state: 'withdrawn', daysUntilEffective: null, daysRemaining: null };
  }
  if (notice?.accessStatus === ACCESS_STATUSES.SUPERSEDED) {
    return { state: 'superseded', daysUntilEffective: null, daysRemaining: null };
  }
  if (startMs === null) {
    return { state: 'unconfirmed_dates', daysUntilEffective: null, daysRemaining: null };
  }
  if (startMs > refMs) {
    return {
      state: 'upcoming',
      daysUntilEffective: Math.round((startMs - refMs) / MS_PER_DAY),
      daysRemaining: endMs !== null ? Math.round((endMs - startMs) / MS_PER_DAY) : null,
    };
  }
  if (endMs !== null && endMs < refMs) {
    return {
      state: 'past_expected_date',
      daysUntilEffective: 0,
      daysRemaining: Math.round((endMs - refMs) / MS_PER_DAY),
    };
  }
  return {
    state: 'active',
    daysUntilEffective: 0,
    daysRemaining: endMs !== null ? Math.round((endMs - refMs) / MS_PER_DAY) : null,
  };
}

/**
 * Evaluate whether a notice's verification date is fresh, stale, never verified,
 * or unavailable based on jurisdiction and work-category thresholds.
 */
export function evaluateFreshness(notice, referenceDate) {
  if (!notice || notice.sourceStatus === SOURCE_STATUSES.UNAVAILABLE) {
    return { status: SOURCE_STATUSES.UNAVAILABLE, ageDays: null, thresholdDays: null, isStale: true, reason: 'Official source could not be retrieved.' };
  }
  const jurisdictionRule = JURISDICTION_RULES[notice.jurisdiction];
  const baseThreshold = jurisdictionRule ? jurisdictionRule.staleAfterDays : DEFAULT_STALE_AFTER_DAYS;
  const thresholdDays =
    notice.workCategory === WORK_CATEGORIES.EMERGENCY_STRUCTURAL_ADVISORY
      ? Math.min(baseThreshold, EMERGENCY_STALE_AFTER_DAYS)
      : baseThreshold;

  const ageDays = diffCalendarDays(notice.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: SOURCE_STATUSES.MISSING_LINK,
      ageDays: null,
      thresholdDays,
      isStale: true,
      reason: 'Last verification date is missing or invalid.',
    };
  }
  if (ageDays < 0) {
    return {
      status: SOURCE_STATUSES.STALE,
      ageDays,
      thresholdDays,
      isStale: true,
      reason: 'Verification date is ahead of the reference date; manual review required.',
    };
  }
  if (ageDays > thresholdDays) {
    return {
      status: SOURCE_STATUSES.STALE,
      ageDays,
      thresholdDays,
      isStale: true,
      reason: `Last verified ${ageDays} days ago (threshold: ${thresholdDays} days). Confirm with the issuing authority.`,
    };
  }
  return {
    status: SOURCE_STATUSES.AVAILABLE,
    ageDays,
    thresholdDays,
    isStale: false,
    reason: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

/**
 * Validate a single conservation notice against explicit required fields,
 * jurisdiction rules, date ordering, URL safety, and security-sensitive content.
 */
export function validateConservationNotice(notice, { referenceDate } = {}) {
  const errors = [];
  const warnings = [];
  const missingFields = [];

  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'], warnings, missingFields };
  }

  const rule = JURISDICTION_RULES[notice.jurisdiction];
  if (!rule) {
    errors.push(`Unknown or unsupported jurisdiction: "${notice.jurisdiction || ''}".`);
  }

  const explicitFields = [
    'id',
    'monumentId',
    'jurisdiction',
    'authorityId',
    'documentRef',
    'workCategory',
    'accessStatus',
    'sourceUrl',
    'effectiveDate',
    'publicationDate',
    'lastVerifiedDate',
  ];
  for (const field of explicitFields) {
    const val = notice[field];
    if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
      missingFields.push(field);
    }
  }

  if (!Object.values(WORK_CATEGORIES).includes(notice.workCategory)) {
    errors.push(`Invalid workCategory: "${notice.workCategory || ''}".`);
  }
  if (!Object.values(ACCESS_STATUSES).includes(notice.accessStatus)) {
    errors.push(`Invalid accessStatus: "${notice.accessStatus || ''}".`);
  }

  if (notice.sourceUrl) {
    const urlCheck = validateSourceUrl(notice.sourceUrl, { requireOfficialDomain: true });
    if (!urlCheck.valid) {
      warnings.push(urlCheck.reason);
      if (urlCheck.reason.includes('HTTPS') || urlCheck.reason.includes('malformed')) {
        errors.push(urlCheck.reason);
      }
    }
  } else {
    warnings.push('Official source URL is not published.');
  }

  if (notice.tenderUrl) {
    const tenderCheck = validateSourceUrl(notice.tenderUrl, { requireOfficialDomain: false });
    if (!tenderCheck.valid) {
      errors.push(`Invalid tender/work-order URL: ${tenderCheck.reason}`);
    }
  }

  if (notice.publicationDate && parseIsoDateMs(notice.publicationDate) === null) {
    errors.push(`Invalid publicationDate: "${notice.publicationDate}". Expected YYYY-MM-DD.`);
  }
  if (notice.effectiveDate && parseIsoDateMs(notice.effectiveDate) === null) {
    errors.push(`Invalid effectiveDate: "${notice.effectiveDate}". Expected YYYY-MM-DD.`);
  }
  if (notice.lastVerifiedDate && parseIsoDateMs(notice.lastVerifiedDate) === null) {
    errors.push(`Invalid lastVerifiedDate: "${notice.lastVerifiedDate}". Expected YYYY-MM-DD.`);
  }
  if (notice.expectedReopeningDate && parseIsoDateMs(notice.expectedReopeningDate) === null) {
    errors.push(`Invalid expectedReopeningDate: "${notice.expectedReopeningDate}". Expected YYYY-MM-DD.`);
  }

  if (
    notice.effectiveDate &&
    notice.expectedReopeningDate &&
    parseIsoDateMs(notice.effectiveDate) !== null &&
    parseIsoDateMs(notice.expectedReopeningDate) !== null &&
    parseIsoDateMs(notice.expectedReopeningDate) < parseIsoDateMs(notice.effectiveDate)
  ) {
    errors.push('expectedReopeningDate cannot precede effectiveDate.');
  }

  if (rule?.requiresCircleCode && !notice.circleCode) {
    warnings.push('ASI central notices should include the issuing Circle code.');
  }

  const securityText = [
    notice.title,
    notice.officialSummary,
    notice.editorialExplanation,
    notice.diversionNotes,
  ]
    .filter(Boolean)
    .join(' ');
  const secCheck = detectSensitiveSecurityDetails(securityText);
  if (secCheck.blocked) {
    errors.push(...secCheck.matches.map((m) => `Security guard (${m.code}): ${m.reason}`));
  }

  if (referenceDate) {
    const freshness = evaluateFreshness(notice, referenceDate);
    if (freshness.isStale) {
      warnings.push(freshness.reason);
    }
  }

  if (missingFields.length > 0) {
    warnings.push(`Missing explicit fields: ${missingFields.join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields,
  };
}

/**
 * Parse and normalize an incoming notice record so downstream UI and tests
 * always see explicit keys, null for unpublished values, and separated source vs
 * editorial layers.
 */
export function parseNoticeRecord(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('Notice record must be a non-null object.');
  }

  const cleanStr = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

  return Object.freeze({
    id: cleanStr(raw.id),
    monumentId: cleanStr(raw.monumentId),
    jurisdiction: cleanStr(raw.jurisdiction) || JURISDICTIONS.ASI_CENTRAL,
    authorityId: cleanStr(raw.authorityId),
    circleCode: cleanStr(raw.circleCode),
    documentRef: cleanStr(raw.documentRef),
    phaseLabel: cleanStr(raw.phaseLabel),
    workCategory: Object.values(WORK_CATEGORIES).includes(raw.workCategory)
      ? raw.workCategory
      : WORK_CATEGORIES.ROUTINE_CONSERVATION,
    accessStatus: Object.values(ACCESS_STATUSES).includes(raw.accessStatus)
      ? raw.accessStatus
      : ACCESS_STATUSES.UNCONFIRMED,
    sourceStatus: Object.values(SOURCE_STATUSES).includes(raw.sourceStatus)
      ? raw.sourceStatus
      : SOURCE_STATUSES.AVAILABLE,
    title: cleanStr(raw.title) || 'Untitled conservation notice',
    // Official source layer (mirrors published notice text/metadata)
    officialRecord: Object.freeze({
      layer: DATA_LAYERS.OFFICIAL_RECORD,
      summary: cleanStr(raw.officialSummary),
      sourceUrl: cleanStr(raw.sourceUrl),
      sourceLabel: cleanStr(raw.sourceLabel),
      tenderRef: cleanStr(raw.tenderRef),
      tenderUrl: cleanStr(raw.tenderUrl),
      publicationDate: cleanStr(raw.publicationDate),
      effectiveDate: cleanStr(raw.effectiveDate),
      expectedReopeningDate: cleanStr(raw.expectedReopeningDate),
      lastVerifiedDate: cleanStr(raw.lastVerifiedDate),
      sourceLanguage: cleanStr(raw.sourceLanguage) || 'en',
      affectedZone: cleanStr(raw.affectedZone) || 'Not specified in notice',
      isReferenceFixture: raw.isReferenceFixture !== false,
    }),
    // Editorial plain-language layer (strictly separate from source text)
    editorialExplanation: Object.freeze({
      layer: DATA_LAYERS.EDITORIAL_EXPLANATION,
      plainSummary: cleanStr(raw.editorialExplanation),
      diversionNotes: cleanStr(raw.diversionNotes),
      reviewNote: cleanStr(raw.reviewNote),
    }),
    sourceUrl: cleanStr(raw.sourceUrl),
    tenderRef: cleanStr(raw.tenderRef),
    tenderUrl: cleanStr(raw.tenderUrl),
    publicationDate: cleanStr(raw.publicationDate),
    effectiveDate: cleanStr(raw.effectiveDate),
    expectedReopeningDate: cleanStr(raw.expectedReopeningDate),
    lastVerifiedDate: cleanStr(raw.lastVerifiedDate),
    affectedZone: cleanStr(raw.affectedZone) || 'Not specified in notice',
    supersedesNoticeId: cleanStr(raw.supersedesNoticeId),
    supersededByNoticeId: cleanStr(raw.supersededByNoticeId),
    amendsNoticeId: cleanStr(raw.amendsNoticeId),
    conflictsWithNoticeId: cleanStr(raw.conflictsWithNoticeId),
    withdrawalReason: cleanStr(raw.withdrawalReason),
    accessibleRoutes: Object.freeze(Array.isArray(raw.accessibleRoutes) ? raw.accessibleRoutes : []),
    facilitiesAffected: Object.freeze(Array.isArray(raw.facilitiesAffected) ? raw.facilitiesAffected : []),
  });
}

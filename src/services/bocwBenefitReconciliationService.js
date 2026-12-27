/**
 * Building and Other Construction Workers (BOCW) Welfare Board Benefit Reconciliation Service (#3781, extended for #3801)
 *
 * Implements:
 * - State-aware mapping of BOCW registration, renewal, and contribution rules
 * - Benefit catalogue across education, maternity, accident, housing, and pension with
 *   explicit state, sourceUrl, effectiveDate, and verificationStatus
 * - Worker registration/renewal date & 90-day work-history reconciliation against published rules
 * - Explicit detection of expired registration, grace period, waiting-period shortfall,
 *   incomplete work-history evidence, and unmapped state data
 * - Overlapping and superseded circular detection
 * - Grievance evidence log with strict zero-credential / zero-sensitive-PII enforcement
 * - Chronological printable summary and Markdown / JSON exporters
 * - Strict guardrail: NO automatic approval predictions or legal guarantees
 */

import {
  BOCW_BENEFIT_RULES,
  BOCW_CHECKLISTS,
  CESS_NAVIGATION_GUIDE,
  CHECKLIST_KINDS,
  CIRCULAR_RECORDS,
  CIRCULAR_STATUS,
  CONTENT_KIND,
  EVIDENCE_LOG_TYPES,
  JURISDICTION_LEVELS,
  NO_GUARANTEE_NOTICE,
  NO_SENSITIVE_UPLOAD_NOTICE,
  OFFICIAL_GRIEVANCE_ROUTES,
  RULE_AMENDMENT_HISTORY,
  SCHEMA_VERSION,
  SOURCE_CORRECTION_TYPES,
  STALE_VERIFICATION_DAYS,
  STATE_BOARD_PROFILES,
  VERIFICATION_STATUS,
  WORK_HISTORY_ISSUERS,
} from '../data/bocwBenefitReconciliationData.js';

export { SCHEMA_VERSION };

const DEFAULT_REFERENCE_DATE = new Date().toISOString().slice(0, 10);
const EXPIRING_SOON_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PROHIBITED_PII_PATTERNS = [
  { code: 'OTP_OR_PIN', regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|pin[\s_-]*code)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/i },
  { code: 'PASSWORD_OR_SECRET', regex: /\b(?:password|passcode|secret[\s_-]*key|portal[\s_-]*pin)\b(?:\s*(?:is|:|=|-))\s*\S+/i },
  { code: 'JWT_OR_BEARER', regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/i },
  { code: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { code: 'PASSPORT', regex: /\b[A-PR-WYa-pr-wy][1-9]\d{6}\b/ },
  { code: 'VOTER_ID', regex: /\b[A-Z]{3}\d{7}\b/ },
  { code: 'PHONE_NUMBER', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/ },
  { code: 'EMAIL_ADDRESS', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { code: 'IFSC_OR_BANK', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
];

const PROHIBITED_FIELD_NAMES = new Set([
  'otp',
  'password',
  'passcode',
  'pin',
  'aadhaar',
  'aadhar',
  'pan',
  'phone',
  'mobile',
  'email',
  'ifsc',
  'bankaccount',
  'token',
  'filebytes',
  'base64',
]);

export function safeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getSourceFreshnessStatus(lastVerifiedAt, referenceDate = DEFAULT_REFERENCE_DATE) {
  const reference = parseIsoDateUtc(referenceDate) || parseIsoDateUtc(DEFAULT_REFERENCE_DATE);
  const verified = parseIsoDateUtc(lastVerifiedAt);
  if (!verified) return { status: 'UNKNOWN', ageDays: null, needsHumanReview: true };
  const ageDays = diffDaysUtc(reference, verified);
  if (ageDays < 0) return { status: 'FUTURE_DATED', ageDays, needsHumanReview: true };
  if (ageDays > STALE_VERIFICATION_DAYS) return { status: 'STALE', ageDays, needsHumanReview: true };
  return { status: 'CURRENT', ageDays, needsHumanReview: false };
}

function collectStringsAndKeys(value, outStrings, outKeys, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (value.trim()) outStrings.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectStringsAndKeys(item, outStrings, outKeys, depth + 1);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      const normalizedKey = String(key).toLowerCase().replace(/[^a-z]/g, '');
      if (
        PROHIBITED_FIELD_NAMES.has(normalizedKey) &&
        val !== null &&
        val !== undefined &&
        String(val).trim() !== ''
      ) {
        outKeys.push(key);
      }
      collectStringsAndKeys(val, outStrings, outKeys, depth + 1);
    }
  }
}

export function validateNoCredentialsOrSensitivePII(payload) {
  const strings = [];
  const forbiddenKeys = [];
  collectStringsAndKeys(payload, strings, forbiddenKeys);

  const violations = [];
  for (const key of forbiddenKeys) {
    violations.push(`FORBIDDEN_FIELD:${key}`);
  }
  for (const text of strings) {
    for (const { code, regex } of PROHIBITED_PII_PATTERNS) {
      if (regex.test(text)) {
        violations.push(code);
      }
    }
  }

  return {
    safe: violations.length === 0,
    violations: [...new Set(violations)],
  };
}

/**
 * Redacts potential sensitive personal identifiers or credentials from diagnostic/log strings.
 */
export function redactSensitiveValues(input) {
  if (input === null || input === undefined) return '';
  let text = typeof input === 'string' ? input : JSON.stringify(input);
  for (const { code, regex } of PROHIBITED_PII_PATTERNS) {
    const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
    text = text.replace(new RegExp(regex.source, flags), `[REDACTED:${code}]`);
  }
  return text;
}

function parseIsoDateUtc(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) return null;
  return parsed;
}

function formatIsoDateUtc(date) {
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function addMonthsUtc(date, months) {
  const next = new Date(date.getTime());
  const day = next.getUTCDate();
  next.setUTCMonth(next.getUTCMonth() + months);
  if (next.getUTCDate() < day) {
    next.setUTCDate(0);
  }
  return next;
}

function addDaysUtc(date, days) {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function diffDaysUtc(laterDate, earlierDate) {
  return Math.floor((laterDate.getTime() - earlierDate.getTime()) / MS_PER_DAY);
}

function diffMonthsUtc(laterDate, earlierDate) {
  const years = laterDate.getUTCFullYear() - earlierDate.getUTCFullYear();
  const months = laterDate.getUTCMonth() - earlierDate.getUTCMonth();
  const dayAdjust = laterDate.getUTCDate() < earlierDate.getUTCDate() ? -1 : 0;
  return Math.max(0, years * 12 + months + dayAdjust);
}

export function getStateBoardProfile(state, referenceDate = DEFAULT_REFERENCE_DATE) {
  const profile = state ? STATE_BOARD_PROFILES[state] : null;
  if (!profile) {
    return {
      state: state || 'UNKNOWN',
      isMappedState: false,
      boardName: 'Unmapped State / UT BOCW Welfare Board',
      shortCode: 'UNMAPPED',
      sourceUrl: null,
      effectiveDate: null,
      lastVerifiedAt: null,
      verificationStatus: VERIFICATION_STATUS.UNVERIFIED,
      sourceFreshness: { status: 'UNKNOWN', ageDays: null, needsHumanReview: true },
      registration: {
        minAgeYears: 18,
        maxAgeYears: 60,
        minWorkDaysLast12Months: 90,
        registrationFeeSummary: 'UNAVAILABLE — verify fee on official State Labour / BOCW Welfare Board portal.',
        acceptedIssuers: ['EMPLOYER_CONTRACTOR', 'TRADE_UNION', 'LOCAL_AUTHORITY', 'LABOUR_INSPECTOR'],
        portalLabel: 'Check official State Labour Department portal',
      },
      renewalAndContribution: {
        renewalCycleMonths: null,
        gracePeriodDays: null,
        annualContributionSummary: 'UNAVAILABLE — state-specific renewal cycle and contribution fee are not verified in local fixtures.',
        revivalNote: 'Verify renewal cycle and revival rules directly with the State BOCW Welfare Board.',
        sourceUrl: null,
        effectiveDate: null,
        verificationStatus: VERIFICATION_STATUS.UNVERIFIED,
      },
      appellateHierarchy: {
        firstOfficer: 'District Labour / Registering Officer',
        appellateOfficer: 'State BOCW Board Secretary / Labour Commissioner',
        statutoryBasis: 'BOCW (RE&CS) Act, 1996 and applicable State Rules',
      },
    };
  }

  const registrationFreshness = getSourceFreshnessStatus(
    profile.registration.lastVerifiedAt || profile.lastVerifiedAt,
    referenceDate
  );
  const renewalFreshness = getSourceFreshnessStatus(
    profile.renewalAndContribution.lastVerifiedAt || profile.lastVerifiedAt,
    referenceDate
  );
  const rootFreshness = getSourceFreshnessStatus(profile.lastVerifiedAt, referenceDate);

  return {
    ...profile,
    isMappedState: true,
    safeSourceUrl: safeHttpUrl(profile.sourceUrl),
    registration: {
      ...profile.registration,
      issuingAuthority: profile.boardName,
      sourceUrl: profile.registration.sourceUrl || profile.sourceUrl,
      effectiveDate: profile.registration.effectiveDate || profile.effectiveDate,
      lastVerifiedAt: profile.registration.lastVerifiedAt || profile.lastVerifiedAt,
      verificationStatus: profile.registration.verificationStatus || profile.verificationStatus,
    },
    renewalAndContribution: {
      ...profile.renewalAndContribution,
      issuingAuthority: profile.renewalAndContribution.issuingAuthority || profile.boardName,
      sourceUrl: profile.renewalAndContribution.sourceUrl || profile.sourceUrl,
      effectiveDate: profile.renewalAndContribution.effectiveDate || profile.effectiveDate,
      lastVerifiedAt: profile.renewalAndContribution.lastVerifiedAt || profile.lastVerifiedAt,
      verificationStatus:
        profile.renewalAndContribution.verificationStatus || profile.verificationStatus,
    },
    sourceFreshness: [registrationFreshness, renewalFreshness, rootFreshness].find(
      (freshness) => freshness.needsHumanReview
    ) || rootFreshness,
    registrationSourceFreshness: registrationFreshness,
    renewalSourceFreshness: renewalFreshness,
  };
}

/**
 * Keep central, state-board, and district context separate. A user-entered district is
 * retained only as context because this fixture does not verify district-specific routes.
 */
export function getBocwJurisdictionScope(state, district = '', referenceDate = DEFAULT_REFERENCE_DATE) {
  const board = getStateBoardProfile(state, referenceDate);
  const cleanDistrict = String(district || '').trim();
  const centralFramework = {
    level: 'national',
    authority: 'Ministry of Labour & Employment',
    sourceUrl: 'https://apps.labour.gov.in/bocw/',
    scope: 'Central framework reference; state benefits and local steps remain separate.',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
  };
  const stateBoard = board.isMappedState
    ? {
        level: 'state',
        authority: board.boardName,
        sourceUrl: board.sourceUrl,
        effectiveDate: board.effectiveDate,
        lastVerifiedAt: board.lastVerifiedAt,
        verificationStatus: board.verificationStatus,
        scope: 'State board registration, renewal, and benefit information.',
      }
    : null;
  const districtOffice = {
    level: 'district',
    district: cleanDistrict || null,
    status: 'NEEDS_OFFICIAL_CONFIRMATION',
    authorityHint: board.isMappedState ? board.appellateHierarchy.firstOfficer : null,
    note: cleanDistrict
      ? 'District is user-provided context. Confirm the responsible local office with the state board; no district-specific route is verified here.'
      : 'No district was provided. Confirm the responsible local office with the state board.',
  };
  const municipalAuthority = {
    level: 'municipal',
    authority: 'Municipal Corporation / Municipality / Local Building-Approval Authority',
    status: 'NEEDS_OFFICIAL_CONFIRMATION',
    sourceUrl: 'https://indiacode.gov.in/',
    note: 'Local approving authorities may collect employer welfare cess in advance under section 100 of the Code on Social Security, 2020. Confirm the specific municipal desk locally.',
  };
  const facilitatingAgency = {
    level: 'agency',
    authority: 'CSC / State DBT Portal / Trade Union / Contractor',
    status: 'SEPARATE_FROM_STATUTORY_BOARD',
    sourceUrl: 'https://www.labour.gov.in/',
    note: 'e-Shram UAN, CSCs, employers, and unions are separate from the State BOCW Welfare Board. Verify official fees before paying any facilitation charge.',
  };

  return {
    country: 'India',
    state: state || null,
    district: cleanDistrict || null,
    levels: JURISDICTION_LEVELS,
    national: centralFramework,
    centralFramework,
    stateBoard,
    districtOffice,
    municipal: municipalAuthority,
    agency: facilitatingAgency,
  };
}

export function evaluateBenefitRuleRecord(rule, referenceDate = DEFAULT_REFERENCE_DATE) {
  const verifiedDate = parseIsoDateUtc(rule?.lastVerifiedAt);
  const effectiveDate = parseIsoDateUtc(rule?.effectiveDate);
  const freshness = getSourceFreshnessStatus(rule?.lastVerifiedAt, referenceDate);
  const verificationAgeDays = freshness.ageDays;
  const isStaleVerification = freshness.status === 'STALE';
  const isFutureDatedVerification = freshness.status === 'FUTURE_DATED';
  const isVerificationUnknown = freshness.status === 'UNKNOWN';
  const freshnessStatus = freshness.status;

  const hasValidMetadata = Boolean(
    rule?.state &&
      safeHttpUrl(rule?.sourceUrl) &&
      effectiveDate &&
      verifiedDate &&
      !isFutureDatedVerification &&
      rule?.verificationStatus
  );

  const circularStatus = rule?.circularStatus || CIRCULAR_STATUS.CURRENT;
  const isSuperseded = circularStatus === CIRCULAR_STATUS.SUPERSEDED;
  const isOverlapping =
    circularStatus === CIRCULAR_STATUS.OVERLAPPING ||
    (Array.isArray(rule?.overlapsWith) && rule.overlapsWith.length > 0);
  const isConflicting =
    circularStatus === CIRCULAR_STATUS.CONFLICTING ||
    rule?.verificationStatus === VERIFICATION_STATUS.CONFLICTING;
  const isUnavailable = rule?.verificationStatus === VERIFICATION_STATUS.UNAVAILABLE || !safeHttpUrl(rule?.sourceUrl);
  const isIncomplete = !hasValidMetadata || rule?.verificationStatus === VERIFICATION_STATUS.INCOMPLETE;

  const recordReviewFlags = [];
  if (isSuperseded) recordReviewFlags.push('SUPERSEDED');
  if (isConflicting) recordReviewFlags.push('CONFLICTING');
  if (isOverlapping) recordReviewFlags.push('OVERLAPPING');
  if (isUnavailable) recordReviewFlags.push('UNAVAILABLE');
  if (isIncomplete) recordReviewFlags.push('INCOMPLETE');
  if (isStaleVerification) recordReviewFlags.push('STALE');
  if (isFutureDatedVerification) recordReviewFlags.push('FUTURE_DATED');
  if (isVerificationUnknown) recordReviewFlags.push('UNKNOWN_VERIFICATION');

  const amendmentHistory = Array.isArray(rule?.amendmentHistory)
    ? rule.amendmentHistory
    : RULE_AMENDMENT_HISTORY[rule?.id] || [
        {
          version: rule?.version || '1.0',
          effectiveDate: rule?.effectiveDate || null,
          status: circularStatus,
          note: rule?.circularReference || 'Initial recorded version.',
          sourceUrl: safeHttpUrl(rule?.sourceUrl),
        },
      ];

  return {
    ...rule,
    publicationDate: rule?.publicationDate || null,
    version: rule?.version || amendmentHistory[amendmentHistory.length - 1]?.version || '1.0',
    amendmentHistory,
    jurisdictionLevel: rule?.jurisdictionLevel || 'state',
    contentKind:
      rule?.contentKind ||
      (rule?.verificationStatus === VERIFICATION_STATUS.VERIFIED && safeHttpUrl(rule?.sourceUrl)
        ? CONTENT_KIND.VERIFIED_SOURCE
        : CONTENT_KIND.GENERAL_GUIDANCE),
    safeSourceUrl: safeHttpUrl(rule?.sourceUrl),
    hasRequiredRuleMetadata: hasValidMetadata,
    verificationAgeDays,
    isStaleVerification,
    isFutureDatedVerification,
    isVerificationUnknown,
    freshnessStatus,
    isSuperseded,
    isOverlapping,
    isConflicting,
    isUnavailable,
    isIncomplete,
    recordReviewFlags,
    requiresHumanVerification:
      !hasValidMetadata ||
      isStaleVerification ||
      isSuperseded ||
      isConflicting ||
      isUnavailable ||
      rule?.verificationStatus !== VERIFICATION_STATUS.VERIFIED,
  };
}

/**
 * Validates a public BOCW record against required provenance, jurisdiction, date,
 * URL safety, and PII-minimization rules.
 */
export function validateBocwPublicRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const issues = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, issues: ['RECORD_NOT_OBJECT'], flags: ['INCOMPLETE'] };
  }
  const piiCheck = validateNoCredentialsOrSensitivePII(record);
  if (!piiCheck.safe) {
    issues.push(...piiCheck.violations.map((v) => `PII_DETECTED:${v}`));
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    issues.push('MISSING_ID');
  }
  if (!record.title || typeof record.title !== 'string' || !record.title.trim()) {
    issues.push('MISSING_TITLE');
  }
  if (!record.state && record.jurisdictionLevel !== 'national') {
    issues.push('MISSING_JURISDICTION_STATE');
  }
  if (record.jurisdictionLevel && !JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    issues.push('INVALID_JURISDICTION_LEVEL');
  }
  if (!record.issuingAuthority || !String(record.issuingAuthority).trim()) {
    issues.push('MISSING_ISSUING_AUTHORITY');
  }
  if (!safeHttpUrl(record.sourceUrl)) {
    issues.push('INVALID_OR_MISSING_SOURCE_URL');
  }
  if (!parseIsoDateUtc(record.effectiveDate)) {
    issues.push('INVALID_OR_MISSING_EFFECTIVE_DATE');
  }
  if (record.publicationDate && !parseIsoDateUtc(record.publicationDate)) {
    issues.push('INVALID_PUBLICATION_DATE');
  }
  const freshness = getSourceFreshnessStatus(record.lastVerifiedAt, referenceDate);
  if (freshness.status === 'UNKNOWN') issues.push('MISSING_OR_INVALID_LAST_VERIFIED');
  if (freshness.status === 'FUTURE_DATED') issues.push('FUTURE_DATED_LAST_VERIFIED');
  if (!Object.values(VERIFICATION_STATUS).includes(record.verificationStatus)) {
    issues.push('INVALID_VERIFICATION_STATUS');
  }

  const flags = [];
  if (freshness.status === 'STALE') flags.push('STALE');
  if (record.circularStatus === CIRCULAR_STATUS.SUPERSEDED) flags.push('SUPERSEDED');
  if (record.circularStatus === CIRCULAR_STATUS.CONFLICTING || record.verificationStatus === VERIFICATION_STATUS.CONFLICTING) {
    flags.push('CONFLICTING');
  }
  if (record.verificationStatus === VERIFICATION_STATUS.UNAVAILABLE) flags.push('UNAVAILABLE');
  if (issues.length > 0) flags.push('INCOMPLETE');

  return {
    valid: issues.length === 0,
    issues,
    flags: [...new Set(flags)],
    freshnessStatus: freshness.status,
  };
}

/**
 * Detects exact duplicate IDs and semantic duplicates (same state, category, title, circularReference).
 */
export function detectDuplicateBocwRecords(records = []) {
  const seenIds = new Set();
  const seenKeys = new Map();
  const duplicateIds = [];
  const semanticDuplicates = [];

  for (const record of Array.isArray(records) ? records : []) {
    if (!record || typeof record !== 'object') continue;
    const id = String(record.id || '').trim();
    if (id) {
      if (seenIds.has(id)) duplicateIds.push(id);
      else seenIds.add(id);
    }
    const key = [
      String(record.state || '').trim().toLowerCase(),
      String(record.category || '').trim().toLowerCase(),
      String(record.title || '').trim().toLowerCase().replace(/\s+/g, ' '),
      String(record.circularReference || '').trim().toLowerCase().replace(/\s+/g, ' '),
    ].join('|');
    if (key !== '|||') {
      if (seenKeys.has(key)) {
        semanticDuplicates.push({ firstId: seenKeys.get(key), duplicateId: id || null, key });
      } else {
        seenKeys.set(key, id || null);
      }
    }
  }

  return {
    hasDuplicates: duplicateIds.length > 0 || semanticDuplicates.length > 0,
    duplicateIds: [...new Set(duplicateIds)],
    semanticDuplicates,
  };
}

export function getCessNavigationInfo(referenceDate = DEFAULT_REFERENCE_DATE) {
  return {
    ...CESS_NAVIGATION_GUIDE,
    safeSourceUrl: safeHttpUrl(CESS_NAVIGATION_GUIDE.sourceUrl),
    freshness: getSourceFreshnessStatus(CESS_NAVIGATION_GUIDE.lastVerifiedAt, referenceDate),
    jurisdictionBreakdown: CESS_NAVIGATION_GUIDE.jurisdictionBreakdown.map((item) => ({
      ...item,
      safeSourceUrl: safeHttpUrl(item.sourceUrl),
      freshness: getSourceFreshnessStatus(item.lastVerifiedAt, referenceDate),
    })),
    grievanceRoutes: OFFICIAL_GRIEVANCE_ROUTES.map((route) => ({
      ...route,
      safeSourceUrl: safeHttpUrl(route.sourceUrl),
      freshness: getSourceFreshnessStatus(route.lastVerifiedAt, referenceDate),
    })),
  };
}

export function listBenefitRules({
  state = null,
  category = null,
  includeSuperseded = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return BOCW_BENEFIT_RULES.filter((rule) => {
    if (state && rule.state !== state) return false;
    if (category && category !== 'ALL' && rule.category !== category) return false;
    if (!includeSuperseded && rule.circularStatus === CIRCULAR_STATUS.SUPERSEDED) return false;
    return true;
  }).map((rule) => {
    const evaluated = evaluateBenefitRuleRecord(rule, referenceDate);
    const board = getStateBoardProfile(rule.state, referenceDate);
    return {
      ...evaluated,
      issuingAuthority: board.isMappedState ? board.boardName : 'Unverified state board authority',
      jurisdictionScope: {
        country: 'India',
        level: 'state',
        state: rule.state,
        district: null,
      },
    };
  });
}

export function detectCircularAlerts({ state = null, category = null, referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const centralOrStateCirculars = CIRCULAR_RECORDS.filter((circ) => {
    const isAllState = String(circ.state).startsWith('All States');
    if (!state) return true;
    return isAllState || circ.state === state;
  }).map((circ) => ({
    ...circ,
    safeSourceUrl: safeHttpUrl(circ.sourceUrl),
    ...getSourceFreshnessStatus(circ.lastVerifiedAt, referenceDate),
    alertKind: 'CIRCULAR_RECORD',
  }));

  const ruleAlerts = BOCW_BENEFIT_RULES.filter((rule) => {
    if (state && rule.state !== state) return false;
    if (category && category !== 'ALL' && rule.category !== category) return false;
    return (
      rule.circularStatus === CIRCULAR_STATUS.SUPERSEDED ||
      rule.circularStatus === CIRCULAR_STATUS.OVERLAPPING ||
      rule.circularStatus === CIRCULAR_STATUS.CONFLICTING ||
      (Array.isArray(rule.overlapsWith) && rule.overlapsWith.length > 0)
    );
  }).map((rule) => ({
    id: `alert-${rule.id}`,
    state: rule.state,
    category: rule.category,
    title: rule.title,
    circularStatus: rule.circularStatus,
    effectiveDate: rule.effectiveDate,
    lastVerifiedAt: rule.lastVerifiedAt,
    verificationStatus: rule.verificationStatus,
    ...getSourceFreshnessStatus(rule.lastVerifiedAt, referenceDate),
    sourceUrl: rule.sourceUrl,
    safeSourceUrl: safeHttpUrl(rule.sourceUrl),
    supersededBy: rule.supersededBy || null,
    overlapsWith: rule.overlapsWith || [],
    summary: rule.overlapNote || rule.ruleSummary,
    alertKind: 'BENEFIT_RULE_CIRCULAR',
  }));

  return [...ruleAlerts, ...centralOrStateCirculars];
}

export function evaluateRegistrationDates({
  state,
  registrationDate,
  lastRenewalDate,
  contributionPaidUntil,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const board = getStateBoardProfile(state);
  const refDate = parseIsoDateUtc(referenceDate) || parseIsoDateUtc(DEFAULT_REFERENCE_DATE);
  const regDate = parseIsoDateUtc(registrationDate);
  const renDate = parseIsoDateUtc(lastRenewalDate);
  const paidUntilDate = parseIsoDateUtc(contributionPaidUntil);

  if (!regDate) {
    return {
      status: 'MISSING_REGISTRATION_DATE',
      isExpired: false,
      isInGracePeriod: false,
      isExpiringSoon: false,
      isActive: false,
      registrationDate: null,
      lastRenewalDate: formatIsoDateUtc(renDate),
      computedExpiryDate: null,
      graceDeadlineDate: null,
      membershipMonths: 0,
      daysPastExpiry: null,
      daysUntilExpiry: null,
      reason: 'Enter your State BOCW card registration date to compare against published board conditions.',
    };
  }

  if (regDate.getTime() > refDate.getTime()) {
    return {
      status: 'INVALID_FUTURE_DATE',
      isExpired: false,
      isInGracePeriod: false,
      isExpiringSoon: false,
      isActive: false,
      registrationDate: formatIsoDateUtc(regDate),
      lastRenewalDate: formatIsoDateUtc(renDate),
      computedExpiryDate: null,
      graceDeadlineDate: null,
      membershipMonths: 0,
      daysPastExpiry: null,
      daysUntilExpiry: null,
      reason: 'Registration date cannot be later than the evaluation reference date.',
    };
  }

  if (renDate && renDate.getTime() < regDate.getTime()) {
    return {
      status: 'INVALID_RENEWAL_BEFORE_REGISTRATION',
      isExpired: false,
      isInGracePeriod: false,
      isExpiringSoon: false,
      isActive: false,
      registrationDate: formatIsoDateUtc(regDate),
      lastRenewalDate: formatIsoDateUtc(renDate),
      computedExpiryDate: null,
      graceDeadlineDate: null,
      membershipMonths: diffMonthsUtc(refDate, regDate),
      daysPastExpiry: null,
      daysUntilExpiry: null,
      reason: 'Last renewal date cannot precede the original registration date.',
    };
  }

  const membershipMonths = diffMonthsUtc(refDate, regDate);
  const cycleMonths = board.renewalAndContribution?.renewalCycleMonths;
  const graceDays = board.renewalAndContribution?.gracePeriodDays;

  let expiryDate = paidUntilDate;
  if (!expiryDate && cycleMonths) {
    const anchorDate = renDate || regDate;
    expiryDate = addMonthsUtc(anchorDate, cycleMonths);
  }

  if (!expiryDate) {
    return {
      status: 'UNVERIFIED_STATE_RENEWAL_CYCLE',
      isExpired: false,
      isInGracePeriod: false,
      isExpiringSoon: false,
      isActive: false,
      registrationDate: formatIsoDateUtc(regDate),
      lastRenewalDate: formatIsoDateUtc(renDate),
      computedExpiryDate: null,
      graceDeadlineDate: null,
      membershipMonths,
      daysPastExpiry: null,
      daysUntilExpiry: null,
      reason: `Published renewal cycle for ${board.state} is not verified; enter a contribution paid-through date or verify directly with the State BOCW Board.`,
    };
  }

  const graceDeadlineDate =
    typeof graceDays === 'number' && graceDays > 0 ? addDaysUtc(expiryDate, graceDays) : null;
  const daysUntilExpiry = diffDaysUtc(expiryDate, refDate);
  const daysPastExpiry = daysUntilExpiry < 0 ? Math.abs(daysUntilExpiry) : 0;

  if (daysUntilExpiry < 0) {
    if (graceDeadlineDate && refDate.getTime() <= graceDeadlineDate.getTime()) {
      return {
        status: 'IN_GRACE_PERIOD',
        isExpired: false,
        isInGracePeriod: true,
        isExpiringSoon: false,
        isActive: false,
        registrationDate: formatIsoDateUtc(regDate),
        lastRenewalDate: formatIsoDateUtc(renDate || regDate),
        computedExpiryDate: formatIsoDateUtc(expiryDate),
        graceDeadlineDate: formatIsoDateUtc(graceDeadlineDate),
        membershipMonths,
        daysPastExpiry,
        daysUntilExpiry,
        reason: `Registration/contribution expired on ${formatIsoDateUtc(expiryDate)} (${daysPastExpiry} days ago), within the documented ${graceDays}-day state grace window ending ${formatIsoDateUtc(graceDeadlineDate)}. Renew immediately before filing a benefit claim.`,
      };
    }

    return {
      status: 'EXPIRED_REGISTRATION',
      isExpired: true,
      isInGracePeriod: false,
      isExpiringSoon: false,
      isActive: false,
      registrationDate: formatIsoDateUtc(regDate),
      lastRenewalDate: formatIsoDateUtc(renDate || regDate),
      computedExpiryDate: formatIsoDateUtc(expiryDate),
      graceDeadlineDate: formatIsoDateUtc(graceDeadlineDate),
      membershipMonths,
      daysPastExpiry,
      daysUntilExpiry,
      reason: `Registration/contribution expired on ${formatIsoDateUtc(expiryDate)} (${daysPastExpiry} days past expiry${graceDeadlineDate ? ` and past grace deadline ${formatIsoDateUtc(graceDeadlineDate)}` : ''}). Card revival / renewal is required.`,
    };
  }

  if (daysUntilExpiry <= EXPIRING_SOON_DAYS) {
    return {
      status: 'EXPIRING_SOON',
      isExpired: false,
      isInGracePeriod: false,
      isExpiringSoon: true,
      isActive: true,
      registrationDate: formatIsoDateUtc(regDate),
      lastRenewalDate: formatIsoDateUtc(renDate || regDate),
      computedExpiryDate: formatIsoDateUtc(expiryDate),
      graceDeadlineDate: formatIsoDateUtc(graceDeadlineDate),
      membershipMonths,
      daysPastExpiry: 0,
      daysUntilExpiry,
      reason: `Registration is currently active until ${formatIsoDateUtc(expiryDate)} (${daysUntilExpiry} days remaining). Plan renewal now to avoid lapse.`,
    };
  }

  return {
    status: 'ACTIVE',
    isExpired: false,
    isInGracePeriod: false,
    isExpiringSoon: false,
    isActive: true,
    registrationDate: formatIsoDateUtc(regDate),
    lastRenewalDate: formatIsoDateUtc(renDate || regDate),
    computedExpiryDate: formatIsoDateUtc(expiryDate),
    graceDeadlineDate: formatIsoDateUtc(graceDeadlineDate),
    membershipMonths,
    daysPastExpiry: 0,
    daysUntilExpiry,
    reason: `Registration dates align with an active window through ${formatIsoDateUtc(expiryDate)} (${membershipMonths} months since initial registration).`,
  };
}

export function evaluateWorkHistoryEvidence({
  state,
  daysWorkedLast12Months,
  workHistoryIssuer = 'NONE',
  hasContributionReceipt = false,
} = {}) {
  const board = getStateBoardProfile(state);
  const minDays = board.registration?.minWorkDaysLast12Months || 90;
  const parsedDays =
    daysWorkedLast12Months === '' ||
    daysWorkedLast12Months === null ||
    daysWorkedLast12Months === undefined
      ? NaN
      : Number(daysWorkedLast12Months);

  const missingItems = [];
  if (Number.isNaN(parsedDays) || parsedDays < 0) {
    missingItems.push('Enter the number of construction work days completed in the preceding 12 months.');
  } else if (parsedDays < minDays) {
    missingItems.push(
      `Statutory ${minDays}-day work threshold not met (recorded: ${parsedDays} days in the preceding 12 months).`
    );
  }

  const validIssuer = WORK_HISTORY_ISSUERS.some((i) => i.id === workHistoryIssuer && i.id !== 'NONE');
  if (!validIssuer) {
    missingItems.push(
      'No 90-day construction work certificate issuer selected (e.g., employer/contractor, trade union, local authority, or Labour Inspector).'
    );
  } else if (
    board.isMappedState &&
    Array.isArray(board.registration?.acceptedIssuers) &&
    !board.registration.acceptedIssuers.includes(workHistoryIssuer)
  ) {
    missingItems.push(
      `Selected work-certificate issuer (${workHistoryIssuer}) may not be listed among ${board.shortCode}'s standard accepted issuers—verify with District Labour Office.`
    );
  }

  const warnings = [];
  if (!hasContributionReceipt) {
    warnings.push('Contribution / renewal receipt reference is not marked as available; keep masked challan reference ready.');
  }

  return {
    status: missingItems.length === 0 ? 'WORK_HISTORY_EVIDENCE_READY' : 'INCOMPLETE_WORK_HISTORY_EVIDENCE',
    isComplete: missingItems.length === 0,
    daysWorkedLast12Months: Number.isNaN(parsedDays) ? null : parsedDays,
    requiredDays: minDays,
    workHistoryIssuer,
    hasContributionReceipt: Boolean(hasContributionReceipt),
    missingItems,
    warnings,
  };
}

export function reconcileWorkerRegistrationAndBenefits(
  workerInput = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const piiCheck = validateNoCredentialsOrSensitivePII(workerInput);
  if (!piiCheck.safe) {
    throw new Error(
      `Sensitive identity or credential data is not permitted (${piiCheck.violations.join(', ')}).`
    );
  }

  const state = workerInput.state || 'Uttar Pradesh';
  const district = String(workerInput.district || '').trim();
  if (district.length > 80) throw new Error('District context must be 80 characters or fewer.');
  const targetCategory = workerInput.targetBenefitCategory || 'ALL';
  const workerAge =
    workerInput.workerAge === '' || workerInput.workerAge === null || workerInput.workerAge === undefined
      ? null
      : Number(workerInput.workerAge);

  const board = getStateBoardProfile(state, referenceDate);
  const jurisdictionScope = getBocwJurisdictionScope(state, district, referenceDate);
  const dateEvaluation = evaluateRegistrationDates({
    state,
    registrationDate: workerInput.registrationDate,
    lastRenewalDate: workerInput.lastRenewalDate,
    contributionPaidUntil: workerInput.contributionPaidUntil,
    referenceDate,
  });
  const workHistoryEvaluation = evaluateWorkHistoryEvidence({
    state,
    daysWorkedLast12Months: workerInput.daysWorkedLast12Months,
    workHistoryIssuer: workerInput.workHistoryIssuer || 'NONE',
    hasContributionReceipt: workerInput.hasContributionReceipt,
  });

  const circularAlerts = detectCircularAlerts({
    state: board.isMappedState ? state : null,
    category: targetCategory,
    referenceDate,
  });

  const rules = listBenefitRules({
    state,
    category: targetCategory,
    includeSuperseded: true,
    referenceDate,
  });

  const benefitEvaluations = rules.map((rule) => {
    const blockers = [];
    const cautions = [];
    const minMonths = rule.conditions?.minActiveMembershipMonths;
    const minAge = rule.conditions?.minAgeYears ?? 18;
    const maxAge = rule.conditions?.maxAgeYears ?? 60;

    if (rule.isSuperseded) {
      blockers.push(
        `SUPERSEDED_CIRCULAR: Replaced by ${rule.supersededBy || 'a newer state circular'}. Use the active circular instead.`
      );
    }
    if (rule.isConflicting || rule.verificationStatus === VERIFICATION_STATUS.CONFLICTING) {
      blockers.push(
        'CONFLICTING_CIRCULAR: Published board documents disagree; human verification at the District Labour Office is required.'
      );
    }
    if (rule.isStaleVerification) {
      cautions.push(
        `STALE_VERIFICATION: Source last checked ${rule.verificationAgeDays} days ago—confirm current scheme schedule on official portal.`
      );
    }
    if (rule.isVerificationUnknown) {
      cautions.push('SOURCE_VERIFICATION_UNKNOWN: Verification date is missing or invalid; human review is required.');
    }
    if (rule.isFutureDatedVerification) {
      cautions.push('SOURCE_VERIFICATION_FUTURE_DATED: Verification date is in the future; human review is required.');
    }
    if (rule.isOverlapping && rule.overlapNote) {
      cautions.push(`OVERLAPPING_SCHEME: ${rule.overlapNote}`);
    }

    if (dateEvaluation.status === 'EXPIRED_REGISTRATION') {
      blockers.push(`EXPIRED_REGISTRATION: ${dateEvaluation.reason}`);
    } else if (dateEvaluation.status === 'IN_GRACE_PERIOD') {
      blockers.push(`GRACE_PERIOD_RENEWAL_NEEDED: ${dateEvaluation.reason}`);
    } else if (
      dateEvaluation.status === 'MISSING_REGISTRATION_DATE' ||
      dateEvaluation.status === 'INVALID_FUTURE_DATE' ||
      dateEvaluation.status === 'INVALID_RENEWAL_BEFORE_REGISTRATION' ||
      dateEvaluation.status === 'UNVERIFIED_STATE_RENEWAL_CYCLE'
    ) {
      blockers.push(`${dateEvaluation.status}: ${dateEvaluation.reason}`);
    }

    if (rule.conditions?.requires90DayWorkEvidence && !workHistoryEvaluation.isComplete) {
      blockers.push(
        `INCOMPLETE_WORK_HISTORY_EVIDENCE: ${workHistoryEvaluation.missingItems.join(' ')}`
      );
    }

    if (workerAge === null || Number.isNaN(workerAge)) {
      blockers.push('MISSING_AGE: Enter worker age (years) to compare against statutory age limits.');
    } else if (workerAge < minAge || workerAge > maxAge) {
      blockers.push(
        `AGE_OUTSIDE_PUBLISHED_RANGE: Published rule covers ages ${minAge}–${maxAge} (entered: ${workerAge}).`
      );
    }

    if (
      typeof minMonths === 'number' &&
      dateEvaluation.status !== 'MISSING_REGISTRATION_DATE' &&
      dateEvaluation.membershipMonths < minMonths
    ) {
      blockers.push(
        `WAITING_PERIOD_NOT_MET: Rule requires ${minMonths} months of membership (entered registration tenure: ${dateEvaluation.membershipMonths} months).`
      );
    }

    let matchStatus = 'PUBLISHED_CONDITIONS_MATCHED_FOR_REVIEW';
    if (rule.isSuperseded || rule.isConflicting) {
      matchStatus = 'CIRCULAR_VERIFICATION_REQUIRED';
    } else if (dateEvaluation.status === 'EXPIRED_REGISTRATION') {
      matchStatus = 'EXPIRED_REGISTRATION';
    } else if (!workHistoryEvaluation.isComplete) {
      matchStatus = 'INCOMPLETE_WORK_HISTORY_EVIDENCE';
    } else if (blockers.length > 0) {
      matchStatus = 'CONDITIONS_NOT_MET_OR_INCOMPLETE';
    }

    return {
      ruleId: rule.id,
      state: rule.state,
      category: rule.category,
      title: rule.title,
      issuingAuthority: rule.issuingAuthority,
      jurisdictionScope: rule.jurisdictionScope,
      circularStatus: rule.circularStatus,
      verificationStatus: rule.verificationStatus,
      freshnessStatus: rule.freshnessStatus,
      effectiveDate: rule.effectiveDate,
      lastVerifiedAt: rule.lastVerifiedAt,
      sourceUrl: rule.sourceUrl,
      safeSourceUrl: rule.safeSourceUrl,
      documentedAssistanceSummary: rule.conditions?.documentedAssistanceSummary || 'UNAVAILABLE',
      matchStatus,
      blockers,
      cautions,
      approvalPrediction: 'NOT_PERMITTED',
      legalGuarantee: false,
    };
  });

  let overallStatus = 'CONDITIONS_ALIGNED_FOR_BOARD_REVIEW';
  if (!board.isMappedState) {
    overallStatus = 'INSUFFICIENT_VERIFIED_STATE_DATA';
  } else if (dateEvaluation.status === 'EXPIRED_REGISTRATION') {
    overallStatus = 'EXPIRED_REGISTRATION';
  } else if (dateEvaluation.status === 'IN_GRACE_PERIOD') {
    overallStatus = 'RENEWAL_GRACE_WINDOW';
  } else if (
    dateEvaluation.status === 'MISSING_REGISTRATION_DATE' ||
    dateEvaluation.status === 'INVALID_FUTURE_DATE' ||
    dateEvaluation.status === 'INVALID_RENEWAL_BEFORE_REGISTRATION' ||
    dateEvaluation.status === 'UNVERIFIED_STATE_RENEWAL_CYCLE'
  ) {
    overallStatus = dateEvaluation.status;
  } else if (!workHistoryEvaluation.isComplete) {
    overallStatus = 'INCOMPLETE_WORK_HISTORY_EVIDENCE';
  } else if (
    benefitEvaluations.length > 0 &&
    benefitEvaluations.every((b) => b.matchStatus !== 'PUBLISHED_CONDITIONS_MATCHED_FOR_REVIEW')
  ) {
    overallStatus = 'NO_MATCHING_ACTIVE_BENEFIT_CONDITIONS';
  }

  const recommendedChecklistKinds = [];
  if (
    dateEvaluation.status === 'EXPIRED_REGISTRATION' ||
    dateEvaluation.status === 'IN_GRACE_PERIOD' ||
    dateEvaluation.status === 'EXPIRING_SOON'
  ) {
    recommendedChecklistKinds.push('renewal');
  }
  recommendedChecklistKinds.push('application');
  if (!workHistoryEvaluation.isComplete || dateEvaluation.isExpired) {
    recommendedChecklistKinds.push('rejection', 'appeal');
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    evaluatedAt: referenceDate,
    state,
    district: district || null,
    jurisdictionScope,
    board,
    workerSummary: {
      workerAge,
      registrationDate: dateEvaluation.registrationDate,
      lastRenewalDate: dateEvaluation.lastRenewalDate,
      contributionPaidUntil: workerInput.contributionPaidUntil || null,
      daysWorkedLast12Months: workHistoryEvaluation.daysWorkedLast12Months,
      workHistoryIssuer: workHistoryEvaluation.workHistoryIssuer,
      targetCategory,
    },
    overallStatus,
    dateEvaluation,
    workHistoryEvaluation,
    benefitEvaluations,
    circularAlerts,
    recommendedChecklistKinds: [...new Set(recommendedChecklistKinds)],
    guardrails: {
      approvalPrediction: 'NOT_PERMITTED',
      legalGuarantee: false,
      noSensitiveUploadRequired: true,
      informationalNotice: NO_GUARANTEE_NOTICE,
      privacyNotice: NO_SENSITIVE_UPLOAD_NOTICE,
    },
  };
}

export class BocwEvidenceLogStore {
  constructor(initialEntries = []) {
    this.entries = [];
    for (const item of initialEntries) {
      this.addEntry(item);
    }
  }

  addEntry(entry) {
    if (!entry || typeof entry !== 'object') {
      throw new Error('Evidence log entry must be an object.');
    }
    const piiCheck = validateNoCredentialsOrSensitivePII(entry);
    if (!piiCheck.safe) {
      throw new Error(
        `Evidence log entry blocked due to sensitive PII/credential pattern (${piiCheck.violations.join(', ')}).`
      );
    }
    const eventType = EVIDENCE_LOG_TYPES.includes(entry.eventType)
      ? entry.eventType
      : 'BENEFIT_APPLICATION';
    const eventDate = parseIsoDateUtc(entry.eventDate)
      ? entry.eventDate.trim()
      : DEFAULT_REFERENCE_DATE;
    const title = String(entry.title || '').trim();
    if (!title) {
      throw new Error('Evidence log entry requires a non-empty summary title.');
    }

    const record = {
      id: entry.id || `ev-${this.entries.length + 1}-${eventDate}`,
      eventType,
      eventDate,
      title,
      authorityOrOffice: String(entry.authorityOrOffice || 'District BOCW Office').trim(),
      maskedReference: String(entry.maskedReference || '').trim(),
      notes: String(entry.notes || '').trim(),
      evidenceVerifiedByWorker: Boolean(entry.evidenceVerifiedByWorker),
      provenance: CONTENT_KIND.USER_ENTERED,
      createdAt: entry.createdAt || new Date().toISOString(),
    };

    const normalizeKey = (item) =>
      [
        item.eventType,
        item.eventDate,
        String(item.title || '').trim().toLowerCase().replace(/\s+/g, ' '),
        String(item.maskedReference || '').trim().toLowerCase(),
      ].join('|');
    const entryKey = normalizeKey(record);
    if (this.entries.some((existing) => normalizeKey(existing) === entryKey)) {
      throw new Error('Duplicate evidence log entry detected for the same event, date, title, and reference.');
    }

    this.entries.push(record);
    return record;
  }

  removeEntry(entryId) {
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== entryId);
    return this.entries.length !== before;
  }

  listEntries() {
    return [...this.entries].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }

  clear() {
    this.entries = [];
  }
}

/**
 * Private, local-only source correction worklist. Entries are drafts until users export
 * and share them; this class never submits a report or changes an official rule.
 */
export class BocwSourceCorrectionQueue {
  constructor(initialReports = []) {
    this.reports = [];
    if (!Array.isArray(initialReports)) return;
    for (const report of initialReports) {
      try {
        this.addReport(report);
      } catch {
        // Ignore malformed persisted drafts instead of preventing the workspace from opening.
      }
    }
  }

  addReport(input = {}) {
    if (!input || typeof input !== 'object') {
      throw new Error('Source review note must be an object.');
    }
    const piiCheck = validateNoCredentialsOrSensitivePII(input);
    if (!piiCheck.safe) {
      throw new Error(`Source review note contains prohibited sensitive data (${piiCheck.violations.join(', ')}).`);
    }
    const state = String(input.state || '').trim();
    const ruleId = String(input.ruleId || '').trim();
    const issueType = String(input.issueType || '').trim();
    const notes = String(input.notes || '').trim();
    const sourceUrl = String(input.sourceUrl || '').trim();
    const district = String(input.district || '').trim();

    if (!state || state.length > 80) throw new Error('A valid state or Union Territory is required.');
    if (
      !ruleId ||
      ruleId.length > 120 ||
      (ruleId !== 'board-profile' && !BOCW_BENEFIT_RULES.some((rule) => rule.id === ruleId))
    ) {
      throw new Error('Select a benefit or board source record.');
    }
    const selectedRule = BOCW_BENEFIT_RULES.find((rule) => rule.id === ruleId);
    if (selectedRule && selectedRule.state !== state) {
      throw new Error('The selected benefit record does not belong to the selected state.');
    }
    if (!SOURCE_CORRECTION_TYPES.includes(issueType)) throw new Error('Select a valid source issue type.');
    if (notes.length < 8 || notes.length > 600) {
      throw new Error('Review notes must be between 8 and 600 characters.');
    }
    if (district.length > 80) throw new Error('District context must be 80 characters or fewer.');
    if (sourceUrl && !safeHttpUrl(sourceUrl)) throw new Error('Additional source must be a valid HTTP or HTTPS URL.');

    const duplicate = this.reports.find(
      (report) =>
        report.state === state &&
        report.district === (district || null) &&
        report.ruleId === ruleId &&
        report.issueType === issueType &&
        report.sourceUrl === (safeHttpUrl(sourceUrl) || '')
    );
    if (duplicate) throw new Error('A matching local source review note already exists.');

    const createdAt = input.createdAt || new Date().toISOString();
    const reviewerNotes = Array.isArray(input.reviewerNotes)
      ? input.reviewerNotes.filter((n) => n && typeof n === 'object' && typeof n.note === 'string')
      : [];
    const changeHistory = Array.isArray(input.changeHistory) && input.changeHistory.length > 0
      ? input.changeHistory.filter((h) => h && typeof h === 'object' && typeof h.action === 'string')
      : [
          {
            action: 'DRAFT_CREATED',
            at: createdAt,
            actorScope: 'local-user',
            reason: `Created local review draft for ${issueType}`,
            status: 'LOCAL_DRAFT_NOT_SUBMITTED',
          },
        ];

    const report = {
      id: input.id || `bocw-review-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      state,
      district: district || null,
      ruleId,
      issueType,
      sourceUrl: safeHttpUrl(sourceUrl) || '',
      notes,
      status: 'LOCAL_DRAFT_NOT_SUBMITTED',
      reviewerNotes,
      changeHistory,
      createdAt,
    };
    this.reports.push(report);
    return report;
  }

  addReviewerNote(reportId, { note, actorScope = 'local-reviewer', action = 'REVIEWER_NOTE_ADDED' } = {}) {
    const cleanNote = String(note || '').trim();
    if (cleanNote.length < 4 || cleanNote.length > 400) {
      throw new Error('Reviewer note must be between 4 and 400 characters.');
    }
    const piiCheck = validateNoCredentialsOrSensitivePII({ note: cleanNote });
    if (!piiCheck.safe) {
      throw new Error(`Reviewer note contains prohibited sensitive data (${piiCheck.violations.join(', ')}).`);
    }
    const target = this.reports.find((report) => report.id === reportId);
    if (!target) {
      throw new Error('Source review draft not found.');
    }
    const at = new Date().toISOString();
    const noteEntry = {
      id: `note-${Date.now()}-${target.reviewerNotes.length + 1}`,
      note: cleanNote,
      actorScope: String(actorScope || 'local-reviewer').slice(0, 60),
      at,
      officialDecision: false,
    };
    target.reviewerNotes = [...(target.reviewerNotes || []), noteEntry];
    target.changeHistory = [
      ...(target.changeHistory || []),
      {
        action: String(action || 'REVIEWER_NOTE_ADDED').slice(0, 40),
        at,
        actorScope: noteEntry.actorScope,
        reason: redactSensitiveValues(cleanNote).slice(0, 120),
        status: target.status,
      },
    ];
    return target;
  }

  removeReport(reportId) {
    const before = this.reports.length;
    this.reports = this.reports.filter((report) => report.id !== reportId);
    return this.reports.length !== before;
  }

  listReports() {
    return [...this.reports].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}

export function exportSourceCorrectionDrafts(reports = []) {
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      exportType: 'PRIVATE_BOCW_SOURCE_REVIEW_DRAFTS',
      submissionStatus: 'NOT_SUBMITTED',
      reports: Array.isArray(reports) ? reports : [],
    },
    null,
    2
  );
}

export function buildPrintableChronology({
  reconciliation,
  evidenceLog = [],
  checklistProgress = {},
} = {}) {
  const events = [];

  if (reconciliation?.dateEvaluation?.registrationDate) {
    events.push({
      date: reconciliation.dateEvaluation.registrationDate,
      kind: 'WORKER_REGISTRATION',
      title: `Initial State BOCW Registration (${reconciliation.board?.shortCode || reconciliation.state})`,
      detail: `Membership tenure: ${reconciliation.dateEvaluation.membershipMonths} months as of ${reconciliation.evaluatedAt}`,
      source: reconciliation.board?.portalLabel || 'State BOCW Portal',
    });
  }

  if (reconciliation?.dateEvaluation?.lastRenewalDate) {
    events.push({
      date: reconciliation.dateEvaluation.lastRenewalDate,
      kind: 'RENEWAL_RECORDED',
      title: 'Recorded Renewal / Contribution Anchor Date',
      detail: reconciliation.dateEvaluation.reason,
      source: 'Worker-entered renewal date',
    });
  }

  if (reconciliation?.dateEvaluation?.computedExpiryDate) {
    events.push({
      date: reconciliation.dateEvaluation.computedExpiryDate,
      kind: reconciliation.dateEvaluation.isExpired ? 'REGISTRATION_EXPIRED' : 'SCHEDULED_EXPIRY',
      title: reconciliation.dateEvaluation.isExpired
        ? 'Computed Registration / Contribution Expiry'
        : 'Projected Registration Renewal Due Date',
      detail: reconciliation.dateEvaluation.reason,
      source: reconciliation.board?.sourceUrl || 'Published state renewal cycle',
    });
  }

  for (const entry of evidenceLog) {
    events.push({
      date: entry.eventDate,
      kind: entry.eventType,
      title: entry.title,
      provenance: CONTENT_KIND.USER_ENTERED,
      detail: [
        entry.authorityOrOffice ? `Office: ${entry.authorityOrOffice}` : null,
        entry.maskedReference ? `Ref: ${entry.maskedReference}` : null,
        entry.notes || null,
      ]
        .filter(Boolean)
        .join(' | '),
      source: entry.evidenceVerifiedByWorker
        ? 'User-entered (evidence marked available by worker; not officially confirmed)'
        : 'User-entered manual note (not officially confirmed)',
    });
  }

  events.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const checklistSummary = CHECKLIST_KINDS.map((kind) => {
    const def = BOCW_CHECKLISTS[kind];
    const doneIds = Array.isArray(checklistProgress?.[kind]) ? checklistProgress[kind] : [];
    const completedCount = def.items.filter((item) => doneIds.includes(item.id)).length;
    const requiredItems = def.items.filter((item) => item.requiredForEvidence);
    const optionalItems = def.items.filter((item) => !item.requiredForEvidence);
    return {
      kind,
      title: def.title,
      completedCount,
      totalCount: def.items.length,
      requiredCompletedCount: requiredItems.filter((item) => doneIds.includes(item.id)).length,
      requiredTotalCount: requiredItems.length,
      optionalCompletedCount: optionalItems.filter((item) => doneIds.includes(item.id)).length,
      optionalTotalCount: optionalItems.length,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    state: reconciliation?.state || 'UNKNOWN',
    district: reconciliation?.district || null,
    jurisdictionScope: reconciliation?.jurisdictionScope || null,
    boardName: reconciliation?.board?.boardName || 'UNKNOWN',
    overallStatus: reconciliation?.overallStatus || 'UNAVAILABLE',
    workHistoryStatus: reconciliation?.workHistoryEvaluation?.status || 'UNAVAILABLE',
    chronologyEvents: events,
    circularAlerts: reconciliation?.circularAlerts || [],
    checklistSummary,
    guardrailNotice: NO_GUARANTEE_NOTICE,
    privacyNotice: NO_SENSITIVE_UPLOAD_NOTICE,
  };
}

export function exportChronologyMarkdown(chronology) {
  const lines = [
    '# BOCW Welfare Board Benefit Reconciliation & Grievance Chronology',
    '',
    `> **Disclaimer:** ${chronology.guardrailNotice}`,
    `> **Privacy:** ${chronology.privacyNotice}`,
    '',
    `- **State / UT:** ${chronology.state}`,
    `- **District context:** ${chronology.district || 'Not provided; district route not mapped'}`,
    `- **Board:** ${chronology.boardName}`,
    `- **Central framework source:** ${chronology.jurisdictionScope?.centralFramework?.sourceUrl || 'Unavailable'}`,
    `- **State board source:** ${chronology.jurisdictionScope?.stateBoard?.sourceUrl || 'Unavailable / unverified'}`,
    `- **Municipal / local cess authority:** ${chronology.jurisdictionScope?.municipal?.status || 'NEEDS_OFFICIAL_CONFIRMATION'}`,
    `- **Facilitating agency scope:** ${chronology.jurisdictionScope?.agency?.status || 'SEPARATE_FROM_STATUTORY_BOARD'}`,
    `- **Overall Reconciliation Status:** ${chronology.overallStatus}`,
    `- **90-Day Work-History Evidence Status:** ${chronology.workHistoryStatus}`,
    '',
    '## Chronological Events & Evidence Log (User-entered notes are not official status)',
    '',
  ];

  if (!chronology.chronologyEvents.length) {
    lines.push('- No dated registration or evidence events recorded yet.');
  } else {
    for (const ev of chronology.chronologyEvents) {
      lines.push(`- **${ev.date}** [${ev.kind}]${ev.provenance ? ` (${ev.provenance})` : ''} — ${ev.title}`);
      if (ev.detail) lines.push(`  - Details: ${ev.detail}`);
      if (ev.source) lines.push(`  - Basis: ${ev.source}`);
    }
  }

  lines.push('', '## Overlapping & Superseded Circular Flags', '');
  if (!chronology.circularAlerts.length) {
    lines.push('- No overlapping or superseded circulars flagged for the current selection.');
  } else {
    for (const alert of chronology.circularAlerts) {
      lines.push(
        `- **${alert.title}** (${alert.circularStatus}, effective ${alert.effectiveDate}, status: ${alert.verificationStatus})`
      );
      lines.push(`  - ${alert.summary}`);
      if (alert.safeSourceUrl) lines.push(`  - Source: ${alert.safeSourceUrl}`);
    }
  }

  lines.push('', '## 4-Stage Checklist Progress', '');
  for (const ck of chronology.checklistSummary) {
    lines.push(`- **${ck.title}:** ${ck.completedCount} / ${ck.totalCount} completed`);
  }

  return lines.join('\n');
}

export function exportChronologyJson(chronology) {
  return JSON.stringify(chronology, null, 2);
}

export const bocwEvidenceLogStore = new BocwEvidenceLogStore();

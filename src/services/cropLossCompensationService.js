/**
 * Agricultural Crop-Loss Compensation Evidence & Multi-Agency Claim Tracker Service (#3805)
 *
 * Implements:
 * - Strict separation of Crop Insurance (PMFBY/RWBCIS), Disaster Relief (SDRF/NDRF),
 *   State-Funded Crop Relief Schemes (e.g., JRFRY), and Multi-Agency Appeal/Grievance routes
 * - Strict 3-tier rule separation: Central rules, State rules, and Local District/Tehsil procedures
 * - Source-season versioning & amendment comparison (binds rules to season/edition and detects
 *   superseded circulars or season mismatches)
 * - Non-inference & dated official-source guardrails (no eligibility, deadline, fee, or benefit
 *   amount is exposed without a dated, verified, non-conflicting official source)
 * - Source-expiry warnings, changed/superseded rule alerts, stale/broken link detection,
 *   unavailable PDF/feed handling, conflict detection, and missing-state-rule handling
 * - Crop-loss inventory, document checklist builder, Private Evidence Ledger, and unified
 *   inspection/notification/appeal Chronology
 * - Manual tracking of application references, notices, responses, and appeal milestones
 * - Printable / downloadable Markdown & JSON case summaries (private notes excluded by default)
 * - Human correction/review queue with duplicate detection, role gating, and audit history
 * - Strict zero-credential & zero-sensitive-PII enforcement
 */

import { safeHttpUrl as rawSafeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import {
  AUTHORITATIVE_GUARDRAIL_NOTICE,
  CLAIM_CLASSIFICATION,
  CLAIM_PATHWAYS,
  COMPENSATION_CHANNELS,
  CROP_INVENTORY_STATUS,
  CROP_SEASONS,
  CROP_STAGES,
  EFFECTIVE_LIFECYCLE_STATUS,
  EVIDENCE_CATEGORIES,
  EVIDENCE_STATUS,
  EXPIRING_SOON_DAYS,
  JURISDICTION_LAYER,
  JURISDICTION_LAYER_LABELS,
  LINK_HEALTH_STATUS,
  MILESTONE_TYPES,
  PATHWAY_CHECKLISTS,
  PERIL_TYPES,
  PRIVACY_GUARDRAIL_NOTICE,
  REVIEW_QUEUE_FIXTURES,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  RULE_FIXTURES,
  RULE_SCOPE_TIER,
  SCHEMA_VERSION,
  SOURCE_GUIDANCE_TYPE,
  STALE_VERIFICATION_DAYS,
  USER_ENTRY_LABEL,
  VERIFICATION_STATUS,
} from '../data/cropLossCompensationData.js';

export { SCHEMA_VERSION };

export const ALLOWED_REVIEWER_ROLES = Object.freeze([
  'reviewer',
  'moderator',
  'archivist',
  'admin',
]);

export const DEFAULT_REFERENCE_DATE = new Date().toISOString().slice(0, 10);

const PROHIBITED_PII_PATTERNS = [
  {
    code: 'OTP_OR_PIN',
    regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|pin[\s_-]*code|upi[\s_-]*pin)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/i,
  },
  {
    code: 'PASSWORD_OR_SECRET',
    regex: /\b(?:password|passcode|secret[\s_-]*key|portal[\s_-]*pin)\b(?:\s*(?:is|:|=|-))\s*\S+/i,
  },
  {
    code: 'JWT_OR_BEARER',
    regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/i,
  },
  { code: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { code: 'PASSPORT', regex: /\b[A-PR-WYa-pr-wy][1-9]\d{6}\b/ },
  { code: 'VOTER_ID', regex: /\b[A-Z]{3}\d{7}\b/ },
  { code: 'PHONE_NUMBER', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/ },
  { code: 'EMAIL_ADDRESS', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { code: 'IFSC_OR_BANK', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  {
    code: 'BANK_ACCOUNT_NUMBER',
    regex: /\b(?:a\/c|acct|account(?:\s*no|\s*number)?|bank\s*account|kcc(?:\s*no|\s*number)?|loan\s*(?:a\/c|account))\s*(?:is|:|=|-|#)?\s*\d{9,18}\b/i,
  },
  {
    code: 'EXACT_GPS_COORDINATES',
    regex: /\b\d{1,2}\.\d{4,}\s*[,°]\s*\d{1,3}\.\d{4,}\b/,
  },
  {
    code: 'RAW_DOCUMENT_BASE64',
    regex: /data:(?:application|image)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{80,}/i,
  },
];

const PROHIBITED_FIELD_NAMES = new Set([
  'otp',
  'password',
  'passcode',
  'pin',
  'upipin',
  'aadhaar',
  'aadhar',
  'pan',
  'phone',
  'mobile',
  'email',
  'ifsc',
  'bankaccount',
  'accountnumber',
  'kcc',
  'kccnumber',
  'loanaccount',
  'token',
  'gps',
  'coordinates',
]);

export function safeHttpUrl(rawUrl) {
  const safe = rawSafeHttpUrl(rawUrl);
  return safe || null;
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
    violations.push(`PROHIBITED_FIELD:${key}`);
  }
  for (const text of strings) {
    for (const pattern of PROHIBITED_PII_PATTERNS) {
      if (pattern.regex.test(text) && !violations.includes(pattern.code)) {
        violations.push(pattern.code);
      }
    }
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

export function redactSensitiveText(input) {
  if (typeof input !== 'string' || !input) return '';
  let redacted = input;
  for (const pattern of PROHIBITED_PII_PATTERNS) {
    const flags = pattern.regex.flags.includes('g')
      ? pattern.regex.flags
      : `${pattern.regex.flags}g`;
    redacted = redacted.replace(
      new RegExp(pattern.regex.source, flags),
      `[REDACTED:${pattern.code}]`
    );
  }
  return redacted;
}

export function deriveJurisdictionLayer(rule) {
  if (rule?.jurisdictionLayer && JURISDICTION_LAYER[rule.jurisdictionLayer]) {
    return rule.jurisdictionLayer;
  }
  const level = String(rule?.geography?.jurisdictionLevel || '').toLowerCase();
  if (level === 'municipal' || level === 'local_body' || level === 'block') {
    return JURISDICTION_LAYER.MUNICIPAL;
  }
  if (level === 'agency') return JURISDICTION_LAYER.AGENCY;
  if (level === 'district') return JURISDICTION_LAYER.DISTRICT;
  if (level === 'state' || rule?.scopeTier === RULE_SCOPE_TIER.STATE) return JURISDICTION_LAYER.STATE;
  if (level === 'national' || rule?.scopeTier === RULE_SCOPE_TIER.CENTRAL) {
    return JURISDICTION_LAYER.NATIONAL;
  }
  return JURISDICTION_LAYER.DISTRICT;
}

export function getJurisdictionBreakdown(rules = []) {
  const breakdown = {
    national: [],
    state: [],
    district: [],
    municipal: [],
    agency: [],
  };
  for (const rule of rules) {
    const layer = deriveJurisdictionLayer(rule);
    if (layer === JURISDICTION_LAYER.NATIONAL) breakdown.national.push(rule);
    else if (layer === JURISDICTION_LAYER.STATE) breakdown.state.push(rule);
    else if (layer === JURISDICTION_LAYER.DISTRICT) breakdown.district.push(rule);
    else if (layer === JURISDICTION_LAYER.MUNICIPAL) breakdown.municipal.push(rule);
    else if (layer === JURISDICTION_LAYER.AGENCY) breakdown.agency.push(rule);

    if (rule?.geography?.localBody && layer !== JURISDICTION_LAYER.MUNICIPAL) {
      breakdown.municipal.push(rule);
    }
  }
  return breakdown;
}

export function getChecklistProgress(checklist = [], progressMap = {}) {
  const items = Array.isArray(checklist) ? checklist : [];
  const requiredItems = items.filter((item) => Boolean(item.required));
  const optionalItems = items.filter((item) => !item.required);
  const completed = items.filter((item) => Boolean(progressMap?.[item.id])).length;
  const requiredCompleted = requiredItems.filter((item) => Boolean(progressMap?.[item.id])).length;
  const optionalCompleted = optionalItems.filter((item) => Boolean(progressMap?.[item.id])).length;
  const total = items.length;
  return {
    total,
    completed,
    requiredTotal: requiredItems.length,
    requiredCompleted,
    optionalTotal: optionalItems.length,
    optionalCompleted,
    percentComplete: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

export function detectDuplicateEvidenceItem(candidate, existingItems = []) {
  const titleNorm = String(candidate?.title || '').trim().toLowerCase();
  const category = String(candidate?.category || '').trim();
  const eventDate = String(candidate?.eventDate || '').trim();
  const refNorm = String(candidate?.referenceCode || '').trim().toLowerCase();
  if (!titleNorm) return null;

  return (
    (existingItems || []).find((item) => {
      const sameTitleAndCategory =
        String(item.title || '').trim().toLowerCase() === titleNorm &&
        String(item.category || '').trim() === category &&
        String(item.eventDate || '').trim() === eventDate;
      const sameRef =
        Boolean(refNorm) &&
        String(item.referenceCode || '').trim().toLowerCase() === refNorm;
      return sameTitleAndCategory || sameRef;
    }) || null
  );
}

export function detectDuplicateCropLossItem(candidate, existingItems = []) {
  const cropNorm = String(candidate?.cropName || '').trim().toLowerCase();
  const parcelNorm = String(candidate?.parcelLabel || '').trim().toLowerCase();
  const season = String(candidate?.season || '').trim();
  const seasonYear = String(candidate?.seasonYear || '').trim();
  const lossDate = String(candidate?.lossDate || '').trim();
  if (!cropNorm) return null;

  return (
    (existingItems || []).find(
      (item) =>
        String(item.cropName || '').trim().toLowerCase() === cropNorm &&
        String(item.parcelLabel || '').trim().toLowerCase() === parcelNorm &&
        String(item.season || '').trim() === season &&
        String(item.seasonYear || '').trim() === seasonYear &&
        String(item.lossDate || '').trim() === lossDate
    ) || null
  );
}

export function parseDateToUtcMs(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed;
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

export function getVerificationAgeDays(lastVerifiedAt, referenceDate = DEFAULT_REFERENCE_DATE) {
  const verifiedMs = parseDateToUtcMs(lastVerifiedAt);
  const refMs = parseDateToUtcMs(referenceDate);
  if (verifiedMs === null || refMs === null) return null;
  return Math.floor((refMs - verifiedMs) / (24 * 60 * 60 * 1000));
}

export function detectRuleConflicts(rules = RULE_FIXTURES) {
  const conflictMap = new Map();
  for (const rule of rules) {
    const ids = new Set(Array.isArray(rule.conflictsWith) ? rule.conflictsWith : []);
    if (ids.size > 0 || rule.verificationStatus === VERIFICATION_STATUS.CONFLICTING) {
      conflictMap.set(rule.id, Array.from(ids));
    }
  }
  return conflictMap;
}

/**
 * Compares two season-versioned rules (e.g. v1 vs v2) and returns explicit field diffs.
 */
export function compareSeasonRuleVersions(previousRule, nextRule) {
  if (!previousRule || !nextRule) return [];
  const fields = [
    ['version', 'Edition Version'],
    ['effectivePeriod.effectiveDate', 'Effective Date'],
    ['effectivePeriod.expiresAt', 'Valid Until'],
    ['seasonScope.seasonYear', 'Season Year'],
    ['deadlineInfo', 'Deadline Guidance'],
    ['officialSource.citation', 'Official Citation'],
  ];
  const readPath = (obj, path) =>
    path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), obj);
  const diffs = [];
  for (const [path, label] of fields) {
    const oldVal = readPath(previousRule, path);
    const newVal = readPath(nextRule, path);
    if (String(oldVal ?? '') !== String(newVal ?? '')) {
      diffs.push({
        field: label,
        previous: oldVal || 'Not stated',
        current: newVal || 'Not stated',
      });
    }
  }
  return diffs;
}

/**
 * Evaluates whether a rule has a valid, dated, current, non-conflicting official source
 * matching the requested crop season and year where applicable.
 */
export function evaluateRuleAuthoritativeStatus(
  rule,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    allRules = RULE_FIXTURES,
    targetSeason = '',
    targetSeasonYear = '',
  } = {}
) {
  if (!rule || typeof rule !== 'object') {
    return {
      ruleId: null,
      authoritativeStatus: VERIFICATION_STATUS.INCOMPLETE,
      lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.UNKNOWN,
      canExposeMetrics: false,
      humanVerificationRequired: true,
      sourceExpiryWarning: 'MISSING_RULE',
      warningReasons: ['Missing rule record'],
      safeSourceUrl: null,
      verificationAgeDays: null,
      supersededByRule: null,
      seasonMismatch: false,
    };
  }

  const warningReasons = [];
  const safeSourceUrl = safeHttpUrl(rule.officialSource?.url);
  const effectiveDate = rule.effectivePeriod?.effectiveDate || null;
  const publicationDate = rule.officialSource?.publicationDate || null;
  const lastVerifiedAt = rule.effectivePeriod?.lastVerifiedAt || null;
  const expiresAt = rule.effectivePeriod?.expiresAt || null;
  const linkHealth = rule.officialSource?.linkHealth || LINK_HEALTH_STATUS.UNKNOWN;
  const verificationAgeDays = getVerificationAgeDays(lastVerifiedAt, referenceDate);

  const refMs = parseDateToUtcMs(referenceDate);
  const expiresMs = parseDateToUtcMs(expiresAt);
  const effectiveMs = parseDateToUtcMs(effectiveDate);
  const publicationMs = publicationDate ? parseDateToUtcMs(publicationDate) : null;
  const hasInvalidPublicationDate = Boolean(publicationDate) && publicationMs === null;

  const isExplicitUnavailable =
    rule.verificationStatus === VERIFICATION_STATUS.UNAVAILABLE ||
    linkHealth === LINK_HEALTH_STATUS.UNREACHABLE;

  const isExpired = expiresMs !== null && refMs !== null && refMs > expiresMs;
  const isFutureEffective = effectiveMs !== null && refMs !== null && effectiveMs > refMs;
  const isStaleVerification =
    verificationAgeDays === null || verificationAgeDays > STALE_VERIFICATION_DAYS;
  const isFutureVerification = verificationAgeDays !== null && verificationAgeDays < 0;
  const hasInvalidPeriod = effectiveMs === null || (Boolean(expiresAt) && expiresMs === null);
  const isExpiringSoon =
    !isStaleVerification &&
    verificationAgeDays !== null &&
    verificationAgeDays >= EXPIRING_SOON_DAYS;
  const isStaleOrBrokenLink =
    !safeSourceUrl ||
    linkHealth === LINK_HEALTH_STATUS.STALE_LINK ||
    linkHealth === LINK_HEALTH_STATUS.UNREACHABLE ||
    linkHealth === LINK_HEALTH_STATUS.UNKNOWN;

  const isChangedSuperseded =
    rule.lifecycleStatus === EFFECTIVE_LIFECYCLE_STATUS.CHANGED_SUPERSEDED ||
    Boolean(rule.effectivePeriod?.supersededBy);

  const conflictMap = detectRuleConflicts(allRules);
  const hasConflict =
    rule.verificationStatus === VERIFICATION_STATUS.CONFLICTING ||
    (conflictMap.get(rule.id)?.length || 0) > 0;

  let seasonMismatch = false;
  if (
    targetSeason &&
    targetSeason !== 'UNKNOWN' &&
    Array.isArray(rule.seasonScope?.seasons) &&
    rule.seasonScope.seasons.length > 0 &&
    !rule.seasonScope.seasons.includes(targetSeason)
  ) {
    seasonMismatch = true;
    warningReasons.push(
      `Source covers ${rule.seasonScope.seasons.join('/')} rather than selected ${targetSeason} season`
    );
  }
  if (
    targetSeasonYear &&
    rule.seasonScope?.seasonYear &&
    rule.seasonScope.seasonYear !== targetSeasonYear &&
    rule.scopeTier !== RULE_SCOPE_TIER.CENTRAL
  ) {
    seasonMismatch = true;
    warningReasons.push(
      `Source edition is scoped to ${rule.seasonScope.seasonYear}, not selected ${targetSeasonYear}`
    );
  }

  if (!safeSourceUrl) warningReasons.push('Missing or invalid official source URL');
  if (!effectiveDate) warningReasons.push('Missing effective date');
  else if (hasInvalidPeriod) warningReasons.push('Invalid source validity dates');
  if (hasInvalidPublicationDate) warningReasons.push('Invalid official publication date');
  if (isExplicitUnavailable) warningReasons.push('Official source PDF or portal is currently unavailable');
  if (!lastVerifiedAt) warningReasons.push('Missing last-verified date');
  if (isFutureVerification) warningReasons.push('Verification date is in the future');
  if (linkHealth === LINK_HEALTH_STATUS.STALE_LINK || linkHealth === LINK_HEALTH_STATUS.UNREACHABLE) {
    warningReasons.push(`Official source link status is ${linkHealth}`);
  }
  if (isExpired) warningReasons.push(`Source validity expired on ${expiresAt}`);
  if (isStaleVerification && lastVerifiedAt) {
    warningReasons.push(
      `Verification age (${verificationAgeDays} days) exceeds ${STALE_VERIFICATION_DAYS}-day freshness window`
    );
  }
  if (isExpiringSoon) {
    warningReasons.push(
      `Source approaching ${STALE_VERIFICATION_DAYS}-day re-verification deadline (${verificationAgeDays} days old)`
    );
  }
  if (isChangedSuperseded) {
    warningReasons.push(
      rule.effectivePeriod?.supersededBy
        ? `Rule changed/superseded by ${rule.effectivePeriod.supersededBy}`
        : 'Rule marked as changed/superseded'
    );
  }
  if (hasConflict) warningReasons.push('Conflicting official or local rule citations detected');
  if (rule.verificationStatus === VERIFICATION_STATUS.INCOMPLETE) {
    warningReasons.push('Incomplete official citation, deadline, or relief slab metadata');
  }
  if (rule.verificationStatus === VERIFICATION_STATUS.UNVERIFIED) {
    warningReasons.push('Rule has not yet passed human verification');
  }
  if (isFutureEffective) {
    warningReasons.push(`Rule is future-effective starting ${effectiveDate}`);
  }

  let authoritativeStatus = rule.verificationStatus || VERIFICATION_STATUS.UNVERIFIED;
  if (hasConflict) {
    authoritativeStatus = VERIFICATION_STATUS.CONFLICTING;
  } else if (isExplicitUnavailable) {
    authoritativeStatus = VERIFICATION_STATUS.UNAVAILABLE;
  } else if (isFutureVerification) {
    authoritativeStatus = VERIFICATION_STATUS.UNVERIFIED;
  } else if (
    !safeSourceUrl ||
    hasInvalidPeriod ||
    hasInvalidPublicationDate ||
    !lastVerifiedAt ||
    rule.verificationStatus === VERIFICATION_STATUS.INCOMPLETE
  ) {
    authoritativeStatus = VERIFICATION_STATUS.INCOMPLETE;
  } else if (
    isStaleVerification ||
    isExpired ||
    isStaleOrBrokenLink ||
    rule.verificationStatus === VERIFICATION_STATUS.STALE
  ) {
    authoritativeStatus = VERIFICATION_STATUS.STALE;
  }

  let sourceExpiryWarning = 'NONE';
  if (hasConflict) sourceExpiryWarning = 'CONFLICT';
  else if (isExplicitUnavailable) sourceExpiryWarning = 'UNAVAILABLE';
  else if (isFutureVerification) sourceExpiryWarning = 'INCOMPLETE';
  else if (isChangedSuperseded) sourceExpiryWarning = 'CHANGED_RULE';
  else if (
    linkHealth === LINK_HEALTH_STATUS.STALE_LINK ||
    linkHealth === LINK_HEALTH_STATUS.UNREACHABLE ||
    !safeSourceUrl
  ) {
    sourceExpiryWarning = 'STALE_LINK';
  } else if (isExpired) sourceExpiryWarning = 'EXPIRED';
  else if (isStaleVerification || rule.verificationStatus === VERIFICATION_STATUS.STALE) {
    sourceExpiryWarning = 'STALE';
  } else if (authoritativeStatus === VERIFICATION_STATUS.INCOMPLETE) {
    sourceExpiryWarning = 'INCOMPLETE';
  } else if (seasonMismatch) sourceExpiryWarning = 'SEASON_MISMATCH';
  else if (isExpiringSoon) sourceExpiryWarning = 'EXPIRING_SOON';

  const canExposeMetrics =
    authoritativeStatus === VERIFICATION_STATUS.VERIFIED &&
    (rule.lifecycleStatus || EFFECTIVE_LIFECYCLE_STATUS.CURRENT) ===
      EFFECTIVE_LIFECYCLE_STATUS.CURRENT &&
    !isExpired &&
    !isFutureEffective &&
    !isStaleVerification &&
    !isFutureVerification &&
    !hasInvalidPeriod &&
    !hasInvalidPublicationDate &&
    !isStaleOrBrokenLink &&
    !isExplicitUnavailable &&
    !isChangedSuperseded &&
    !hasConflict &&
    !seasonMismatch;

  const supersededByRule = rule.effectivePeriod?.supersededBy
    ? allRules.find((item) => item.id === rule.effectivePeriod.supersededBy) || null
    : null;
  const supersedesRule = rule.effectivePeriod?.supersedes
    ? allRules.find((item) => item.id === rule.effectivePeriod.supersedes) || null
    : null;

  return {
    ruleId: rule.id,
    authoritativeStatus,
    lifecycleStatus: rule.lifecycleStatus || EFFECTIVE_LIFECYCLE_STATUS.UNKNOWN,
    canExposeMetrics,
    humanVerificationRequired: !canExposeMetrics || isExpiringSoon,
    sourceExpiryWarning,
    warningReasons,
    safeSourceUrl,
    verificationAgeDays,
    seasonMismatch,
    supersededByRule: supersededByRule
      ? { id: supersededByRule.id, title: supersededByRule.title }
      : null,
    supersedesRule: supersedesRule
      ? { id: supersedesRule.id, title: supersedesRule.title }
      : null,
  };
}

/**
 * Projects a rule safely: suppresses unverified eligibility, deadlines, fees,
 * and benefit amounts whenever the official source is missing, stale, broken,
 * unavailable, changed, season-mismatched, or conflicting.
 */
export function projectSafeRuleView(
  rule,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    allRules = RULE_FIXTURES,
    targetSeason = '',
    targetSeasonYear = '',
  } = {}
) {
  const status = evaluateRuleAuthoritativeStatus(rule, {
    referenceDate,
    allRules,
    targetSeason,
    targetSeasonYear,
  });
  const jurisdictionLayer = deriveJurisdictionLayer(rule);
  const supersededPrev = rule?.effectivePeriod?.supersedes
    ? allRules.find((item) => item.id === rule.effectivePeriod.supersedes) || null
    : null;

  return {
    ...rule,
    jurisdictionLayer,
    jurisdictionLayerLabel: JURISDICTION_LAYER_LABELS[jurisdictionLayer] || 'District',
    municipalBody: rule.geography?.localBody || null,
    guidanceType: rule.guidanceType || SOURCE_GUIDANCE_TYPE.VERIFIED_OFFICIAL_SOURCE,
    channelLabel: COMPENSATION_CHANNELS[rule.channel]?.label || rule.channel || 'Agency Rule',
    version: rule.version || '1.0',
    publicationDate: rule.officialSource?.publicationDate || null,
    amendmentHistory: Array.isArray(rule.amendmentHistory) ? rule.amendmentHistory : [],
    versionDiffs: supersededPrev ? compareSeasonRuleVersions(supersededPrev, rule) : [],
    ruleSummary: status.canExposeMetrics
      ? rule.ruleSummary
      : 'Source details require human verification before relying on timelines, eligibility, fees, or payout amounts.',
    plainSummary: status.canExposeMetrics
      ? rule.plainSummary
      : 'Check the current season notification directly with the Agriculture or Revenue office.',
    evaluation: status,
    displayedEligibilityCriteria: status.canExposeMetrics
      ? rule.eligibilityCriteria
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedDeadlineInfo: status.canExposeMetrics
      ? rule.deadlineInfo
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedIntimationWindowHours: status.canExposeMetrics
      ? rule.intimationWindowHours ?? null
      : null,
    displayedPostHarvestWindowDays: status.canExposeMetrics
      ? rule.postHarvestWindowDays ?? null
      : null,
    displayedSurveyWindowDays: status.canExposeMetrics
      ? rule.surveyWindowDays ?? null
      : null,
    displayedAppealWindowDays: status.canExposeMetrics
      ? rule.appealWindowDays ?? null
      : null,
    displayedFeeInfo: status.canExposeMetrics
      ? rule.feeInfo
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedBenefitAmountInfo: status.canExposeMetrics
      ? rule.benefitAmountInfo
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedNoticesSequence: status.canExposeMetrics
      ? rule.noticesSequence || []
      : ['Unverified procedural sequence hidden — verify at official Agriculture, Relief, or PMFBY portal.'],
  };
}

/**
 * Classifies the crop-loss claim pathway while strictly separating Crop Insurance
 * from Disaster Relief (SDRF/NDRF) and State Crop Relief schemes.
 */
export function classifyCropLossClaim({
  hasCropInsuranceEnrolment = true,
  isNotifiedDisasterOrRevenueSurvey = false,
  hasStateCropReliefScheme = false,
  involvesRejectionOrOverdueSurvey = false,
  cropStage = 'STANDING',
  perilType = 'HAILSTORM',
  pathwayHint = 'LOCALISED_INDIVIDUAL_LOSS',
} = {}) {
  const stageMeta = CROP_STAGES[cropStage] || CROP_STAGES.UNKNOWN;
  const perilMeta = PERIL_TYPES[perilType] || PERIL_TYPES.OTHER_UNKNOWN;

  if (involvesRejectionOrOverdueSurvey || pathwayHint === 'CLAIM_REJECTION_OR_APPEAL') {
    const meta = CLAIM_CLASSIFICATION.APPEAL_AND_GRIEVANCE_ESCALATION;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway: 'CLAIM_REJECTION_OR_APPEAL',
      dualTrackRequired: Boolean(hasCropInsuranceEnrolment && isNotifiedDisasterOrRevenueSurvey),
      guidanceNote:
        'Keep written rejection reasons, survey dates, and payment calculations per agency. Under PMFBY Para 30, escalate Insurer/Officer (7d) -> DGRC (15d) -> SGRC (15d); for disaster relief, escalate Tehsildar -> SDO -> District Collector; or use CPGRAMS / DLSA (15100).',
    };
  }

  if (hasCropInsuranceEnrolment && (isNotifiedDisasterOrRevenueSurvey || hasStateCropReliefScheme)) {
    const meta = CLAIM_CLASSIFICATION.DUAL_TRACK_MULTI_AGENCY;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway:
        CLAIM_PATHWAYS[pathwayHint] ? pathwayHint : 'LOCALISED_INDIVIDUAL_LOSS',
      dualTrackRequired: true,
      guidanceNote: `Dual-track alert (${stageMeta.label}; ${perilMeta.label}): Crop Insurance (PMFBY) and Disaster/State Relief (SDRF/NDRF/State scheme) are handled by separate agencies with separate rules and notifications. Track dockets, surveys, and notices separately in the Chronology.`,
    };
  }

  if (hasStateCropReliefScheme || pathwayHint === 'STATE_CROP_RELIEF_SCHEME') {
    const meta = CLAIM_CLASSIFICATION.SEPARATE_STATE_CROP_RELIEF;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway: 'STATE_CROP_RELIEF_SCHEME',
      dualTrackRequired: false,
      guidanceNote:
        'State-funded crop relief schemes (such as Jharkhand JRFRY) operate under state seasonal notifications rather than commercial PMFBY rules. Confirm active season registration and block verification locally.',
    };
  }

  if (isNotifiedDisasterOrRevenueSurvey || pathwayHint === 'DISASTER_INPUT_SUBSIDY') {
    const meta = CLAIM_CLASSIFICATION.SEPARATE_DISASTER_RELIEF_REVENUE;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway: 'DISASTER_INPUT_SUBSIDY',
      dualTrackRequired: false,
      guidanceNote:
        'SDRF/NDRF disaster input subsidy depends on State/District calamity notification and joint Revenue-Agriculture panchnama/girdawari — it is NOT a commercial insurance claim.',
    };
  }

  const isLocalisedOrPostHarvest =
    (cropStage === 'CUT_DRYING_POST_HARVEST' && perilMeta.postHarvestCandidate) ||
    (cropStage === 'STANDING' && perilMeta.localisedCandidate) ||
    pathwayHint === 'LOCALISED_INDIVIDUAL_LOSS';

  if (isLocalisedOrPostHarvest && pathwayHint !== 'AREA_APPROACH_CCE_CLAIM') {
    const meta = CLAIM_CLASSIFICATION.SEPARATE_INSURANCE_LOCALISED_OR_POST_HARVEST;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway: 'LOCALISED_INDIVIDUAL_LOSS',
      dualTrackRequired: false,
      guidanceNote: `For ${stageMeta.label} affected by ${perilMeta.label}, check whether the State notified localised or 14-day post-harvest cover for your crop/unit, intimate within 72 hours, and preserve your docket number.`,
    };
  }

  const meta = CLAIM_CLASSIFICATION.SEPARATE_INSURANCE_AREA_APPROACH;
  return {
    classificationId: meta.id,
    label: meta.label,
    plainLabel: meta.plainLabel,
    competentForum: meta.competentForum,
    recommendedPathway: 'AREA_APPROACH_CCE_CLAIM',
    dualTrackRequired: false,
    guidanceNote: `Widespread or non-localised perils (${perilMeta.label}) are generally assessed under PMFBY's area approach via Crop Cutting Experiments (CCE) across the notified Insurance Unit rather than individual farm inspection.`,
  };
}

/**
 * Separates Central rules, State rules, and Local procedures AND keeps
 * Crop Insurance, Disaster Relief, State Relief, and Escalation channels distinct.
 */
export function buildLayeredCropLossPlan({
  state = '',
  district = '',
  season = 'KHARIF',
  seasonYear = '2026-27',
  pathway = 'LOCALISED_INDIVIDUAL_LOSS',
  cropStage = 'STANDING',
  perilType = 'HAILSTORM',
  triageInput = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
  includeSuperseded = false,
  rules = RULE_FIXTURES,
} = {}) {
  const effectivePathway = CLAIM_PATHWAYS[pathway] ? pathway : 'LOCALISED_INDIVIDUAL_LOSS';
  const effectiveSeason = CROP_SEASONS[season] ? season : 'KHARIF';
  const effectiveSeasonYear = String(seasonYear || '2026-27').trim() || '2026-27';

  const matchesPathway = (rule) =>
    rule.pathway === 'ALL' || rule.pathway === effectivePathway;

  const projected = rules
    .filter((rule) => {
      if (
        !includeSuperseded &&
        rule.lifecycleStatus === EFFECTIVE_LIFECYCLE_STATUS.CHANGED_SUPERSEDED
      ) {
        return false;
      }
      if (rule.scopeTier === RULE_SCOPE_TIER.CENTRAL) {
        return matchesPathway(rule);
      }
      if (rule.scopeTier === RULE_SCOPE_TIER.STATE) {
        return rule.geography?.state === state && matchesPathway(rule);
      }
      if (rule.scopeTier === RULE_SCOPE_TIER.LOCAL) {
        if (rule.geography?.state !== state) return false;
        if (!district || !matchesPathway(rule)) return false;
        return (
          !rule.geography?.district ||
          rule.geography.district.toLowerCase() === district.trim().toLowerCase()
        );
      }
      return false;
    })
    .map((rule) =>
      projectSafeRuleView(rule, {
        referenceDate,
        allRules: rules,
        targetSeason: effectiveSeason,
        targetSeasonYear: effectiveSeasonYear,
      })
    );

  const changedRuleAlerts = rules
    .filter((rule) => {
      if (rule.lifecycleStatus !== EFFECTIVE_LIFECYCLE_STATUS.CHANGED_SUPERSEDED) return false;
      if (rule.scopeTier === RULE_SCOPE_TIER.CENTRAL) return matchesPathway(rule);
      if (rule.scopeTier === RULE_SCOPE_TIER.STATE) return rule.geography?.state === state;
      return false;
    })
    .map((rule) =>
      projectSafeRuleView(rule, {
        referenceDate,
        allRules: rules,
        targetSeason: effectiveSeason,
        targetSeasonYear: effectiveSeasonYear,
      })
    );

  const centralRules = projected.filter((r) => r.scopeTier === RULE_SCOPE_TIER.CENTRAL);
  const stateRules = projected.filter((r) => r.scopeTier === RULE_SCOPE_TIER.STATE);
  const localProcedures = projected.filter((r) => r.scopeTier === RULE_SCOPE_TIER.LOCAL);

  const agencySeparation = {
    cropInsuranceRules: projected.filter((r) => r.channel === 'CROP_INSURANCE_PMFBY'),
    disasterReliefRules: projected.filter((r) => r.channel === 'DISASTER_RELIEF_SDRF_NDRF'),
    stateReliefRules: projected.filter((r) => r.channel === 'STATE_CROP_RELIEF'),
    escalationRules: projected.filter((r) => r.channel === 'GRIEVANCE_AND_LEGAL_AID'),
  };

  const missingDataFlags = [];
  if (stateRules.length === 0) {
    missingDataFlags.push({
      scope: RULE_SCOPE_TIER.STATE,
      code: 'MISSING_STATE_RULE',
      message: `No verified state-specific crop-insurance notification or crop-relief circular fixture is loaded for ${state || 'the selected state'}. State eligibility, deadlines, fees, and relief slabs are marked UNAVAILABLE for human verification.`,
    });
  }
  if (localProcedures.length === 0) {
    missingDataFlags.push({
      scope: RULE_SCOPE_TIER.LOCAL,
      code: 'MISSING_LOCAL_PROCEDURE',
      message: district
        ? `No verified district Agriculture/Revenue desk fixture is loaded for ${district}, ${state}. Confirm panchnama & DGRC schedules directly at your District Collectorate or Block Agriculture Office.`
        : `No district selected or no district-level procedure verified for ${state}.`,
    });
  }

  const allEvaluated = [...centralRules, ...stateRules, ...localProcedures];
  const sourceExpiryWarnings = allEvaluated.filter(
    (r) =>
      r.evaluation.sourceExpiryWarning !== 'NONE' &&
      r.evaluation.sourceExpiryWarning !== 'CHANGED_RULE'
  );
  const staleLinkAlerts = allEvaluated.filter(
    (r) => r.evaluation.sourceExpiryWarning === 'STALE_LINK'
  );
  const unavailableAlerts = allEvaluated.filter(
    (r) => r.evaluation.authoritativeStatus === VERIFICATION_STATUS.UNAVAILABLE
  );
  const conflicts = allEvaluated.filter(
    (r) => r.evaluation.authoritativeStatus === VERIFICATION_STATUS.CONFLICTING
  );
  const seasonVersionWarnings = allEvaluated.filter((r) => r.evaluation.seasonMismatch);
  const jurisdictionBreakdown = getJurisdictionBreakdown(allEvaluated);

  const verifiedCentralPmfby =
    centralRules.find((r) => r.id === 'central-pmfby-og-2020' && r.evaluation.canExposeMetrics) ||
    null;
  const verifiedCentralSdrf =
    centralRules.find((r) => r.id === 'central-mha-sdrf-ndrf-norms' && r.evaluation.canExposeMetrics) ||
    null;
  const verifiedCentralEscalation =
    centralRules.find(
      (r) => r.id === 'central-nalsa-cpgrams-escalation' && r.evaluation.canExposeMetrics
    ) || null;

  const verifiedStateInsurance =
    stateRules.find(
      (r) => r.channel === 'CROP_INSURANCE_PMFBY' && r.evaluation.canExposeMetrics
    ) || null;
  const verifiedStateDisaster =
    stateRules.find(
      (r) => r.channel === 'DISASTER_RELIEF_SDRF_NDRF' && r.evaluation.canExposeMetrics
    ) || null;
  const verifiedStateScheme =
    stateRules.find(
      (r) => r.channel === 'STATE_CROP_RELIEF' && r.evaluation.canExposeMetrics
    ) || null;
  const verifiedLocalRule =
    localProcedures.find((r) => r.evaluation.canExposeMetrics) || null;

  const classification = classifyCropLossClaim({
    ...triageInput,
    cropStage,
    perilType,
    pathwayHint: effectivePathway,
  });

  const cropInsuranceRoute = {
    channelLabel: COMPENSATION_CHANNELS.CROP_INSURANCE_PMFBY.label,
    primaryAuthority:
      verifiedStateInsurance?.authority?.name ||
      verifiedCentralPmfby?.authority?.name ||
      'UNKNOWN — verify State Agriculture Department & Notified Insurer',
    portalName:
      verifiedStateInsurance?.authority?.portalName ||
      verifiedCentralPmfby?.authority?.portalName ||
      'UNAVAILABLE',
    portalUrl:
      verifiedStateInsurance?.evaluation?.safeSourceUrl ||
      verifiedCentralPmfby?.evaluation?.safeSourceUrl ||
      null,
    helpline:
      verifiedStateInsurance?.authority?.helpline ||
      verifiedCentralPmfby?.authority?.helpline ||
      'UNAVAILABLE',
    intimationWindowHours: verifiedCentralPmfby?.displayedIntimationWindowHours ?? null,
    postHarvestWindowDays: verifiedCentralPmfby?.displayedPostHarvestWindowDays ?? null,
    appealWindowDays: verifiedCentralPmfby?.displayedAppealWindowDays ?? null,
    deadlineSummary: verifiedStateInsurance
      ? verifiedStateInsurance.displayedDeadlineInfo
      : 'UNAVAILABLE (verify seasonal cut-off & covers in State PMFBY notification)',
    appealForum:
      verifiedStateInsurance?.appealForum ||
      verifiedCentralPmfby?.appealForum ||
      'Grievance Officer -> DGRC -> SGRC',
    routingStatus: verifiedStateInsurance ? 'VERIFIED_FROM_STATE_SOURCE' : 'CENTRAL_BASELINE_ONLY',
  };

  const disasterReliefRoute = {
    channelLabel: COMPENSATION_CHANNELS.DISASTER_RELIEF_SDRF_NDRF.label,
    primaryAuthority:
      verifiedLocalRule?.authority?.name ||
      verifiedStateDisaster?.authority?.name ||
      verifiedCentralSdrf?.authority?.name ||
      'UNKNOWN — verify District Collector (DDMA) / Tehsildar',
    portalName:
      verifiedStateDisaster?.authority?.portalName ||
      verifiedCentralSdrf?.authority?.portalName ||
      'UNAVAILABLE',
    portalUrl:
      verifiedStateDisaster?.evaluation?.safeSourceUrl ||
      verifiedCentralSdrf?.evaluation?.safeSourceUrl ||
      null,
    helpline:
      verifiedStateDisaster?.authority?.helpline ||
      verifiedCentralSdrf?.authority?.helpline ||
      '1070 / 112 (Emergency / State Relief Control Room)',
    benefitGuidance: verifiedStateDisaster
      ? verifiedStateDisaster.displayedBenefitAmountInfo
      : 'UNAVAILABLE (requires verified active State calamity order / GR)',
    deadlineSummary: verifiedStateDisaster
      ? verifiedStateDisaster.displayedDeadlineInfo
      : 'UNAVAILABLE (confirm Tehsil panchnama & relief dates locally)',
    routingStatus: verifiedStateDisaster ? 'VERIFIED_FROM_STATE_SOURCE' : 'HUMAN_VERIFICATION_REQUIRED',
  };

  const stateReliefRoute = {
    channelLabel: COMPENSATION_CHANNELS.STATE_CROP_RELIEF.label,
    hasVerifiedStateScheme: Boolean(verifiedStateScheme),
    primaryAuthority:
      verifiedStateScheme?.authority?.name ||
      `UNKNOWN — no verified standalone State crop relief circular loaded for ${state || 'this state'}`,
    portalName: verifiedStateScheme?.authority?.portalName || 'UNAVAILABLE',
    portalUrl: verifiedStateScheme?.evaluation?.safeSourceUrl || null,
    deadlineSummary: verifiedStateScheme
      ? verifiedStateScheme.displayedDeadlineInfo
      : 'UNAVAILABLE (requires verified dated State circular)',
    benefitGuidance: verifiedStateScheme
      ? verifiedStateScheme.displayedBenefitAmountInfo
      : 'UNAVAILABLE (requires verified dated State circular)',
  };

  const escalationRoute = {
    channelLabel: COMPENSATION_CHANNELS.GRIEVANCE_AND_LEGAL_AID.label,
    cpgramsAndLegalAidPortal: verifiedCentralEscalation?.evaluation?.safeSourceUrl || null,
    helpline: verifiedCentralEscalation?.authority?.helpline || '15100 / 1800-180-1551',
    eligibilitySummary: verifiedCentralEscalation
      ? verifiedCentralEscalation.displayedEligibilityCriteria
      : 'UNAVAILABLE (requires verified NALSA/CPGRAMS source)',
  };

  const rawChecklist =
    PATHWAY_CHECKLISTS[effectivePathway] || PATHWAY_CHECKLISTS.LOCALISED_INDIVIDUAL_LOSS;
  const ruleById = new Map(rules.map((r) => [r.id, r]));
  const documentChecklist = rawChecklist.map((item) => {
    const linkedRule = ruleById.get(item.sourceRuleId) || null;
    const evalStatus = linkedRule
      ? evaluateRuleAuthoritativeStatus(linkedRule, {
          referenceDate,
          allRules: rules,
          targetSeason: effectiveSeason,
          targetSeasonYear: effectiveSeasonYear,
        })
      : null;
    return {
      ...item,
      sourceCitation: linkedRule?.officialSource?.citation || 'UNVERIFIED',
      sourceLastVerifiedAt: linkedRule?.effectivePeriod?.lastVerifiedAt || null,
      sourceStatus: evalStatus?.authoritativeStatus || VERIFICATION_STATUS.UNVERIFIED,
    };
  });

  const hasVerifiedActiveStateRule = stateRules.some((r) => r.evaluation.canExposeMetrics);
  const humanVerificationRequired =
    missingDataFlags.some((f) => f.code === 'MISSING_STATE_RULE') ||
    sourceExpiryWarnings.length > 0 ||
    staleLinkAlerts.length > 0 ||
    unavailableAlerts.length > 0 ||
    conflicts.length > 0 ||
    seasonVersionWarnings.length > 0 ||
    !hasVerifiedActiveStateRule;

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAtReference: referenceDate,
    state,
    district: district || '',
    season: effectiveSeason,
    seasonLabel: CROP_SEASONS[effectiveSeason]?.label || effectiveSeason,
    seasonYear: effectiveSeasonYear,
    pathway: effectivePathway,
    pathwayLabel: CLAIM_PATHWAYS[effectivePathway]?.label || effectivePathway,
    cropStage,
    perilType,
    classification,
    guardrails: {
      informationalOnlyNotice: AUTHORITATIVE_GUARDRAIL_NOTICE,
      privacyNotice: PRIVACY_GUARDRAIL_NOTICE,
    },
    layeredRules: {
      centralRules,
      stateRules,
      localProcedures,
    },
    agencySeparation,
    jurisdictionBreakdown,
    cropInsuranceRoute,
    disasterReliefRoute,
    stateReliefRoute,
    escalationRoute,
    documentChecklist,
    warnings: {
      humanVerificationRequired,
      sourceExpiryWarnings,
      changedRuleAlerts,
      staleLinkAlerts,
      unavailableAlerts,
      conflicts,
      seasonVersionWarnings,
      missingDataFlags,
    },
  };
}

export function buildPrintableCaseSummary({
  claimPlan,
  trackerState = {},
  caseTitle = 'Agricultural Crop-Loss Compensation Evidence & Chronology Summary',
  plainLanguage = false,
  includePrivateNotes = false,
} = {}) {
  const cropLossInventory = Array.isArray(trackerState.cropLossInventory)
    ? trackerState.cropLossInventory
    : [];
  const evidenceLedger = Array.isArray(trackerState.evidenceLedger)
    ? trackerState.evidenceLedger
    : [];
  const applicationRefs = Array.isArray(trackerState.applicationRefs)
    ? trackerState.applicationRefs
    : [];
  const milestones = Array.isArray(trackerState.milestones) ? trackerState.milestones : [];
  const checklistProgress =
    trackerState.checklistProgress && typeof trackerState.checklistProgress === 'object'
      ? trackerState.checklistProgress
      : {};
  const privateNotes =
    includePrivateNotes && Array.isArray(trackerState.privateNotes)
      ? trackerState.privateNotes
      : [];

  const sanitizedEvidence = evidenceLedger.map((item) => ({
    ...item,
    privateNote: includePrivateNotes ? item.privateNote : '',
  }));

  const chronology = [
    ...cropLossInventory
      .filter((item) => item.lossDate)
      .map((item) => ({
        id: item.id,
        date: item.lossDate,
        kind: 'CROP_LOSS_EVENT',
        channel: item.channel,
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        label: `[${COMPENSATION_CHANNELS[item.channel]?.label || item.channel}] ${item.cropName} (${item.affectedArea || '?'} ${item.areaUnit || 'ha'})`,
        detail: `${item.parcelLabel ? `${item.parcelLabel} • ` : ''}${CROP_STAGES[item.cropStage]?.label || item.cropStage} • ${PERIL_TYPES[item.perilType]?.label || item.perilType} • Status: ${item.status}`,
        dueDate: '',
      })),
    ...sanitizedEvidence
      .filter((e) => e.eventDate)
      .map((e) => ({
        id: e.id,
        date: e.eventDate,
        kind: 'EVIDENCE',
        channel: e.channel || '',
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        label: `[${e.category}] ${e.title} (${e.status})`,
        detail: e.referenceCode || '',
        dueDate: '',
      })),
    ...applicationRefs
      .filter((r) => r.filedDate)
      .map((r) => ({
        id: r.id,
        date: r.filedDate,
        kind: 'APPLICATION_REF',
        channel: r.channel || '',
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        label: `${r.refNumber} — ${r.authorityOrPortal}`,
        detail: `${COMPENSATION_CHANNELS[r.channel]?.label || r.channel || ''} | ${r.status || ''}`.trim(),
        dueDate: '',
      })),
    ...milestones.map((m) => ({
      id: m.id,
      date: m.date || '',
      kind: m.type,
      channel: m.channel || '',
      origin: 'USER_ENTERED',
      originLabel: USER_ENTRY_LABEL,
      label: m.title,
      detail: `${m.channel ? `[${COMPENSATION_CHANNELS[m.channel]?.label || m.channel}] ` : ''}${m.summary || ''}`.trim(),
      dueDate: m.dueDate || '',
    })),
  ].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  return {
    schemaVersion: SCHEMA_VERSION,
    caseTitle:
      sanitizePlainText(caseTitle, { max: 180, multiline: false }) ||
      'Agricultural Crop-Loss Compensation Case Summary',
    plainLanguage,
    disclaimer: AUTHORITATIVE_GUARDRAIL_NOTICE,
    privacyReminder: PRIVACY_GUARDRAIL_NOTICE,
    jurisdiction: {
      state: claimPlan?.state || 'Unknown',
      district: claimPlan?.district || 'Not specified',
      season: claimPlan?.seasonLabel || claimPlan?.season || 'Unknown',
      seasonYear: claimPlan?.seasonYear || 'Unknown',
    },
    classification: claimPlan?.classification || null,
    pathway: claimPlan?.pathwayLabel || claimPlan?.pathway || 'Unknown',
    cropInsuranceRoute: claimPlan?.cropInsuranceRoute || null,
    disasterReliefRoute: claimPlan?.disasterReliefRoute || null,
    stateReliefRoute: claimPlan?.stateReliefRoute || null,
    escalationRoute: claimPlan?.escalationRoute || null,
    checklist: (claimPlan?.documentChecklist || []).map((item) => ({
      ...item,
      checked: Boolean(checklistProgress[item.id]),
    })),
    cropLossInventory,
    evidenceLedger: sanitizedEvidence,
    documentIndex: sanitizedEvidence
      .map(({ id, category, title, eventDate, status, channel }) => ({
        id,
        category,
        channel: channel || '',
        title,
        date: eventDate || '',
        status,
      }))
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')),
    applicationRefs,
    milestones: [...milestones].sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    ),
    chronology,
    privateNotes,
    warningsSummary: {
      humanVerificationRequired: Boolean(claimPlan?.warnings?.humanVerificationRequired),
      missingDataCount: claimPlan?.warnings?.missingDataFlags?.length || 0,
      staleOrExpiryCount: claimPlan?.warnings?.sourceExpiryWarnings?.length || 0,
      conflictCount: claimPlan?.warnings?.conflicts?.length || 0,
      seasonVersionMismatchCount: claimPlan?.warnings?.seasonVersionWarnings?.length || 0,
    },
  };
}

export function exportCaseSummaryMarkdown(summary) {
  const lines = [
    `# ${summary.caseTitle || 'Agricultural Crop-Loss Compensation Case Summary'}`,
    '',
    `> **Informational Guidance Only (Not Official Submission / Not Legal Advice):** ${summary.disclaimer}`,
    '',
    `- **State:** ${summary.jurisdiction?.state || 'Unknown'}`,
    `- **District:** ${summary.jurisdiction?.district || 'Not specified'}`,
    `- **Season & Year:** ${summary.jurisdiction?.season || 'Unknown'} (${summary.jurisdiction?.seasonYear || 'Unknown'})`,
    `- **Pathway Classification:** ${summary.classification?.label || 'Unknown'}`,
    `- **Human Verification Needed:** ${summary.warningsSummary?.humanVerificationRequired ? 'YES — check missing/stale/season-version/conflicting rules' : 'No'}`,
    '',
    '## Separated Multi-Agency Compensation Routes',
    '### Track A: Crop Insurance (PMFBY / RWBCIS)',
    `- **Primary Authority:** ${summary.cropInsuranceRoute?.primaryAuthority || 'UNKNOWN'}`,
    `- **Portal / Helpline:** ${summary.cropInsuranceRoute?.portalName || 'UNAVAILABLE'} (${summary.cropInsuranceRoute?.helpline || 'N/A'})`,
    `- **Deadlines & Seasonal Notice:** ${summary.cropInsuranceRoute?.deadlineSummary || 'UNAVAILABLE'}`,
    `- **Appeal Ladder:** ${summary.cropInsuranceRoute?.appealForum || 'UNKNOWN'}`,
    '',
    '### Track B: Disaster Relief Input Subsidy (SDRF / NDRF)',
    `- **Primary Authority:** ${summary.disasterReliefRoute?.primaryAuthority || 'UNKNOWN'}`,
    `- **Portal / Helpline:** ${summary.disasterReliefRoute?.portalName || 'UNAVAILABLE'} (${summary.disasterReliefRoute?.helpline || '1070 / 112'})`,
    `- **Deadlines & Norms:** ${summary.disasterReliefRoute?.deadlineSummary || 'UNAVAILABLE'}`,
    `- **Benefit Norm Guidance:** ${summary.disasterReliefRoute?.benefitGuidance || 'UNAVAILABLE'}`,
    '',
    '### Track C: State-Funded Crop Relief Scheme & Escalation',
    `- **State Crop Relief Authority:** ${summary.stateReliefRoute?.primaryAuthority || 'UNKNOWN'}`,
    `- **Escalation / Legal Aid:** ${summary.escalationRoute?.helpline || '15100 / 1800-180-1551'}`,
    '',
    '## Crop-Loss Inventory (User-Entered — Not Officially Confirmed)',
  ];

  if (!summary.cropLossInventory?.length) {
    lines.push('- No crop-loss plots logged');
  } else {
    for (const item of summary.cropLossInventory) {
      lines.push(
        `- **${item.lossDate || 'Undated'}** [${COMPENSATION_CHANNELS[item.channel]?.label || item.channel}] ${item.cropName} (${item.affectedArea || '?'} ${item.areaUnit || 'ha'}) — ${item.parcelLabel || 'Parcel label omitted'} | Stage: ${item.cropStage} | Peril: ${item.perilType} | Status: ${item.status}`
      );
    }
  }

  lines.push('', '## Document & Evidence Checklist');
  for (const item of summary.checklist || []) {
    lines.push(
      `- [${item.checked ? 'x' : ' '}] ${item.title} (${item.scopeTier}; source status: ${item.sourceStatus})`
    );
  }

  lines.push('', '## Private Evidence Ledger (User-Entered — Not Officially Confirmed)');
  if (!summary.evidenceLedger?.length) {
    lines.push('- No evidence records logged');
  } else {
    for (const ev of summary.evidenceLedger) {
      lines.push(
        `- **${ev.eventDate || 'Undated'}** [${ev.category}] ${ev.title} — Status: ${ev.status}${ev.referenceCode ? ` (Ref: ${ev.referenceCode})` : ''}${ev.privateNote ? ` | Note: ${ev.privateNote}` : ''}`
      );
    }
  }

  lines.push('', '## Application References (User-Entered — Not Officially Confirmed)');
  if (!summary.applicationRefs?.length) {
    lines.push('- None logged');
  } else {
    for (const ref of summary.applicationRefs) {
      lines.push(
        `- **${ref.refNumber}** [${COMPENSATION_CHANNELS[ref.channel]?.label || ref.channel || 'General'}] | Authority/Portal: ${ref.authorityOrPortal} | Filed: ${ref.filedDate || 'N/A'} | Status: ${ref.status || 'Logged'}`
      );
    }
  }

  lines.push('', '## Inspection, Notification & Appeal Chronology (User-Entered — Not Officially Confirmed)');
  if (!summary.chronology?.length) {
    lines.push('- No dated events logged');
  } else {
    for (const entry of summary.chronology) {
      lines.push(
        `- **${entry.date || 'Undated'}** [${entry.kind}] ${entry.label}${entry.dueDate ? ` (Due: ${entry.dueDate})` : ''}${entry.detail ? ` — ${entry.detail}` : ''}`
      );
    }
  }

  if (summary.privateNotes?.length) {
    lines.push('', '## Private Local Notes (User Included)');
    for (const note of summary.privateNotes) {
      lines.push(`- (${note.createdAt}) ${note.text}`);
    }
  }

  return lines.join('\n');
}

export function exportCaseSummaryJson(summary) {
  return JSON.stringify(summary, null, 2);
}

export function detectDuplicateReviewItem(candidate, existingItems = []) {
  const targetId = String(candidate?.targetRuleId || '').trim().toLowerCase();
  const state = String(candidate?.state || '').trim().toLowerCase();
  const type = String(candidate?.type || '').trim();
  const summaryNorm = String(candidate?.summary || '').trim().toLowerCase();

  return (
    existingItems.find(
      (item) =>
        (item.status === REVIEW_QUEUE_STATUS.PENDING_REVIEW ||
          item.status === REVIEW_QUEUE_STATUS.UNDER_REVIEW) &&
        String(item.type) === type &&
        String(item.targetRuleId || '').trim().toLowerCase() === targetId &&
        String(item.state || '').trim().toLowerCase() === state &&
        String(item.summary || '').trim().toLowerCase() === summaryNorm
    ) || null
  );
}

const VALID_EVIDENCE_CATEGORY_IDS = new Set(EVIDENCE_CATEGORIES.map((c) => c.id));
const VALID_EVIDENCE_STATUSES = new Set(Object.values(EVIDENCE_STATUS));
const VALID_INVENTORY_STATUSES = new Set(Object.values(CROP_INVENTORY_STATUS));
const VALID_CHANNEL_IDS = new Set(Object.keys(COMPENSATION_CHANNELS));

export class CropLossCompensationStore {
  constructor({
    initialRules = RULE_FIXTURES,
    initialReviewQueue = REVIEW_QUEUE_FIXTURES,
  } = {}) {
    this.rules = initialRules.map((r) => ({ ...r }));
    this.reviewQueue = initialReviewQueue.map((q) => ({
      ...q,
      reviewerNotes: Array.isArray(q.reviewerNotes) ? [...q.reviewerNotes] : [],
      auditHistory: Array.isArray(q.auditHistory) ? [...q.auditHistory] : [],
    }));
    this.cropLossInventory = [];
    this.evidenceLedger = [];
    this.applicationRefs = [];
    this.milestones = [];
    this.privateNotes = [];
    this.checklistProgress = {};
  }

  resetUserWorkspace() {
    this.cropLossInventory = [];
    this.evidenceLedger = [];
    this.applicationRefs = [];
    this.milestones = [];
    this.privateNotes = [];
    this.checklistProgress = {};
  }

  hydrateWorkspace(saved = {}) {
    if (!saved || typeof saved !== 'object') return;
    const piiCheck = validateNoCredentialsOrSensitivePII(saved);
    if (!piiCheck.safe) {
      throw new Error(`Rejected sensitive PII or credentials: ${piiCheck.violations.join(', ')}`);
    }
    this.cropLossInventory = Array.isArray(saved.cropLossInventory)
      ? [...saved.cropLossInventory]
      : [];
    this.evidenceLedger = Array.isArray(saved.evidenceLedger) ? [...saved.evidenceLedger] : [];
    this.applicationRefs = Array.isArray(saved.applicationRefs) ? [...saved.applicationRefs] : [];
    this.milestones = Array.isArray(saved.milestones) ? [...saved.milestones] : [];
    this.privateNotes = Array.isArray(saved.privateNotes) ? [...saved.privateNotes] : [];
    this.checklistProgress =
      saved.checklistProgress && typeof saved.checklistProgress === 'object'
        ? { ...saved.checklistProgress }
        : {};
  }

  exportWorkspaceState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      cropLossInventory: [...this.cropLossInventory],
      evidenceLedger: [...this.evidenceLedger],
      applicationRefs: [...this.applicationRefs],
      milestones: [...this.milestones],
      privateNotes: [...this.privateNotes],
      checklistProgress: { ...this.checklistProgress },
    };
  }

  toggleChecklistItem(itemId, checked) {
    if (!itemId) throw new Error('Checklist item id is required.');
    this.checklistProgress = {
      ...this.checklistProgress,
      [itemId]: Boolean(checked),
    };
    return this.checklistProgress;
  }

  addCropLossEntry({
    cropName,
    parcelLabel = '',
    season = 'KHARIF',
    seasonYear = '2026-27',
    cropStage = 'STANDING',
    perilType = 'HAILSTORM',
    lossDate = '',
    affectedArea = '',
    areaUnit = 'hectare',
    channel = 'CROP_INSURANCE_PMFBY',
    status = CROP_INVENTORY_STATUS.RECORDED_LOCALLY,
  }) {
    const cleanCrop = sanitizePlainText(cropName, { max: 80, multiline: false });
    if (!cleanCrop) {
      throw new Error('Crop name is required for the crop-loss inventory.');
    }
    if (!CROP_SEASONS[season]) throw new Error(`Invalid crop season: ${season}`);
    if (!CROP_STAGES[cropStage]) throw new Error(`Invalid crop stage: ${cropStage}`);
    if (!PERIL_TYPES[perilType]) throw new Error(`Invalid peril type: ${perilType}`);
    if (!VALID_CHANNEL_IDS.has(channel)) throw new Error(`Invalid compensation channel: ${channel}`);
    if (!VALID_INVENTORY_STATUSES.has(status)) {
      throw new Error(`Invalid inventory status: ${status}`);
    }
    if (!['hectare', 'acre'].includes(areaUnit)) {
      throw new Error(`Invalid area unit: ${areaUnit}`);
    }

    const cleanParcel = sanitizePlainText(parcelLabel, { max: 120, multiline: false });
    const cleanSeasonYear = sanitizePlainText(seasonYear, { max: 20, multiline: false });
    const cleanLossDate = String(lossDate || '').trim();
    if (cleanLossDate && parseDateToUtcMs(cleanLossDate) === null) {
      throw new Error('Crop loss date must be a valid date.');
    }
    const cleanArea = String(affectedArea || '').trim();
    if (cleanArea && (!/^\d+(\.\d+)?$/.test(cleanArea) || Number(cleanArea) <= 0)) {
      throw new Error('Affected area must be a positive number.');
    }

    const check = validateNoCredentialsOrSensitivePII({
      cropName: cleanCrop,
      parcelLabel: cleanParcel,
      seasonYear: cleanSeasonYear,
      lossDate: cleanLossDate,
      affectedArea: cleanArea,
    });
    if (!check.safe) {
      throw new Error(`Sensitive data or credentials rejected (${check.violations.join(', ')}).`);
    }

    const duplicate = detectDuplicateCropLossItem(
      {
        cropName: cleanCrop,
        parcelLabel: cleanParcel,
        season,
        seasonYear: cleanSeasonYear,
        lossDate: cleanLossDate,
      },
      this.cropLossInventory
    );

    const record = {
      id: `inv-${Date.now()}-${this.cropLossInventory.length + 1}`,
      cropName: cleanCrop,
      parcelLabel: cleanParcel,
      season,
      seasonYear: cleanSeasonYear,
      cropStage,
      perilType,
      lossDate: cleanLossDate,
      affectedArea: cleanArea,
      areaUnit,
      channel,
      status,
      duplicateWarningId: duplicate ? duplicate.id : null,
      origin: 'USER_ENTERED',
      visibility: 'LOCAL_PRIVATE',
      createdAt: new Date().toISOString(),
    };
    this.cropLossInventory = [record, ...this.cropLossInventory];
    return record;
  }

  updateCropLossInventoryStatus(entryId, status) {
    if (!VALID_INVENTORY_STATUSES.has(status)) {
      throw new Error(`Invalid inventory status: ${status}`);
    }
    const idx = this.cropLossInventory.findIndex((item) => item.id === entryId);
    if (idx === -1) throw new Error(`Crop-loss inventory entry not found: ${entryId}`);
    const updated = { ...this.cropLossInventory[idx], status };
    this.cropLossInventory = [
      ...this.cropLossInventory.slice(0, idx),
      updated,
      ...this.cropLossInventory.slice(idx + 1),
    ];
    return updated;
  }

  addEvidenceItem({
    category = 'INTIMATION_DOCKET_OR_ACK',
    channel = 'CROP_INSURANCE_PMFBY',
    title,
    eventDate = '',
    status = EVIDENCE_STATUS.COLLECTED,
    referenceCode = '',
    privateNote = '',
  }) {
    if (!VALID_EVIDENCE_CATEGORY_IDS.has(category)) {
      throw new Error(`Invalid evidence category: ${category}`);
    }
    if (!VALID_EVIDENCE_STATUSES.has(status)) {
      throw new Error(`Invalid evidence status: ${status}`);
    }
    if (!VALID_CHANNEL_IDS.has(channel)) {
      throw new Error(`Invalid compensation channel: ${channel}`);
    }
    const cleanTitle = sanitizePlainText(title, { max: 200, multiline: false });
    if (!cleanTitle) {
      throw new Error('Evidence title is required.');
    }
    const cleanRef = sanitizePlainText(referenceCode, { max: 120, multiline: false });
    const cleanNote = sanitizePlainText(privateNote, { max: 600, multiline: true });

    const check = validateNoCredentialsOrSensitivePII({
      category,
      channel,
      title: cleanTitle,
      eventDate,
      referenceCode: cleanRef,
      privateNote: cleanNote,
    });
    if (!check.safe) {
      throw new Error(`Sensitive data or credentials rejected (${check.violations.join(', ')}).`);
    }

    const record = {
      id: `ev-${Date.now()}-${this.evidenceLedger.length + 1}`,
      category,
      channel,
      title: cleanTitle,
      eventDate: String(eventDate || '').trim(),
      status,
      referenceCode: cleanRef,
      privateNote: cleanNote,
      visibility: 'LOCAL_PRIVATE',
      createdAt: new Date().toISOString(),
    };
    this.evidenceLedger = [record, ...this.evidenceLedger];
    return record;
  }

  updateEvidenceStatus(evidenceId, status) {
    if (!VALID_EVIDENCE_STATUSES.has(status)) {
      throw new Error(`Invalid evidence status: ${status}`);
    }
    const idx = this.evidenceLedger.findIndex((item) => item.id === evidenceId);
    if (idx === -1) throw new Error(`Evidence item not found: ${evidenceId}`);
    const updated = { ...this.evidenceLedger[idx], status };
    this.evidenceLedger = [
      ...this.evidenceLedger.slice(0, idx),
      updated,
      ...this.evidenceLedger.slice(idx + 1),
    ];
    return updated;
  }

  addApplicationRef({
    refNumber,
    authorityOrPortal,
    channel = 'CROP_INSURANCE_PMFBY',
    filedDate = '',
    status = 'Logged / Pending Inspection or Response',
  }) {
    if (!VALID_CHANNEL_IDS.has(channel)) {
      throw new Error(`Invalid compensation channel: ${channel}`);
    }
    const cleanRef = sanitizePlainText(refNumber, { max: 120, multiline: false });
    const cleanAuthority = sanitizePlainText(authorityOrPortal, { max: 160, multiline: false });
    if (!cleanRef || !cleanAuthority) {
      throw new Error('Application reference number and authority/portal name are required.');
    }
    const check = validateNoCredentialsOrSensitivePII({
      refNumber: cleanRef,
      authorityOrPortal: cleanAuthority,
      channel,
      filedDate,
      status,
    });
    if (!check.safe) {
      throw new Error(`Sensitive data or credentials rejected (${check.violations.join(', ')}).`);
    }
    const record = {
      id: `app-${Date.now()}-${this.applicationRefs.length + 1}`,
      refNumber: cleanRef,
      authorityOrPortal: cleanAuthority,
      channel,
      filedDate: String(filedDate || '').trim(),
      status: sanitizePlainText(status || 'Logged', { max: 100, multiline: false }),
      visibility: 'LOCAL_PRIVATE',
      createdAt: new Date().toISOString(),
    };
    this.applicationRefs = [record, ...this.applicationRefs];
    return record;
  }

  addMilestone({
    type,
    channel = 'CROP_INSURANCE_PMFBY',
    title,
    date = '',
    dueDate = '',
    summary = '',
    refNumber = '',
  }) {
    if (!MILESTONE_TYPES.includes(type)) {
      throw new Error(`Invalid milestone type: ${type}`);
    }
    if (!VALID_CHANNEL_IDS.has(channel)) {
      throw new Error(`Invalid compensation channel: ${channel}`);
    }
    const cleanTitle = sanitizePlainText(title, { max: 200, multiline: false });
    if (!cleanTitle) {
      throw new Error('Milestone title is required.');
    }
    const cleanSummary = sanitizePlainText(summary, { max: 600, multiline: true });
    const cleanRef = sanitizePlainText(refNumber, { max: 120, multiline: false });
    const cleanDate = String(date || '').trim();
    const cleanDueDate = String(dueDate || '').trim();

    if (cleanDate && parseDateToUtcMs(cleanDate) === null) {
      throw new Error('Milestone event date must be a valid date.');
    }
    if (cleanDueDate && parseDateToUtcMs(cleanDueDate) === null) {
      throw new Error('Response or appeal due date must be a valid date.');
    }
    if (cleanDate && cleanDueDate && parseDateToUtcMs(cleanDueDate) < parseDateToUtcMs(cleanDate)) {
      throw new Error('Response or appeal due date cannot be earlier than the event date.');
    }

    const check = validateNoCredentialsOrSensitivePII({
      type,
      channel,
      title: cleanTitle,
      date: cleanDate,
      dueDate: cleanDueDate,
      summary: cleanSummary,
      refNumber: cleanRef,
    });
    if (!check.safe) {
      throw new Error(`Sensitive data or credentials rejected (${check.violations.join(', ')}).`);
    }
    const milestone = {
      id: `ms-${Date.now()}-${this.milestones.length + 1}`,
      type,
      channel,
      title: cleanTitle,
      date: cleanDate,
      dueDate: cleanDueDate,
      summary: cleanSummary,
      refNumber: cleanRef,
      origin: 'USER_ENTERED',
      visibility: 'LOCAL_PRIVATE',
      createdAt: new Date().toISOString(),
    };
    this.milestones = [...this.milestones, milestone];
    return milestone;
  }

  addPrivateNote(text) {
    const cleanText = sanitizePlainText(text, { max: 1000, multiline: true });
    if (!cleanText) {
      throw new Error('Private note cannot be empty.');
    }
    const check = validateNoCredentialsOrSensitivePII({ text: cleanText });
    if (!check.safe) {
      throw new Error(`Sensitive data or credentials rejected (${check.violations.join(', ')}).`);
    }
    const note = {
      id: `note-${Date.now()}-${this.privateNotes.length + 1}`,
      text: cleanText,
      visibility: 'LOCAL_PRIVATE',
      createdAt: new Date().toISOString(),
    };
    this.privateNotes = [note, ...this.privateNotes];
    return note;
  }

  getChronology() {
    const entries = [
      ...this.cropLossInventory
        .filter((item) => item.lossDate)
        .map((item) => ({
          id: item.id,
          date: item.lossDate,
          kind: 'CROP_LOSS_EVENT',
          channel: item.channel,
          origin: 'USER_ENTERED',
          originLabel: USER_ENTRY_LABEL,
          title: `${item.cropName} (${item.affectedArea || '?'} ${item.areaUnit || 'ha'})`,
          detail: `${COMPENSATION_CHANNELS[item.channel]?.label || item.channel} • ${PERIL_TYPES[item.perilType]?.label || item.perilType} • ${item.status}`,
          dueDate: '',
        })),
      ...this.evidenceLedger
        .filter((e) => e.eventDate)
        .map((e) => ({
          id: e.id,
          date: e.eventDate,
          kind: 'EVIDENCE',
          channel: e.channel || '',
          origin: 'USER_ENTERED',
          originLabel: USER_ENTRY_LABEL,
          title: e.title,
          detail: `${e.category} (${e.status})${e.referenceCode ? ` • ${e.referenceCode}` : ''}`,
          dueDate: '',
        })),
      ...this.applicationRefs
        .filter((r) => r.filedDate)
        .map((r) => ({
          id: r.id,
          date: r.filedDate,
          kind: 'APPLICATION_REF',
          channel: r.channel || '',
          origin: 'USER_ENTERED',
          originLabel: USER_ENTRY_LABEL,
          title: `${r.refNumber} — ${r.authorityOrPortal}`,
          detail: `${COMPENSATION_CHANNELS[r.channel]?.label || r.channel} • ${r.status}`,
          dueDate: '',
        })),
      ...this.milestones.map((m) => ({
        id: m.id,
        date: m.date || '',
        kind: m.type,
        channel: m.channel || '',
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        title: m.title,
        detail: `${COMPENSATION_CHANNELS[m.channel]?.label || m.channel}${m.summary ? ` • ${m.summary}` : ''}`,
        dueDate: m.dueDate || '',
      })),
    ];
    return entries.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }

  submitReviewItem({
    type = REVIEW_QUEUE_TYPE.CORRECTION,
    targetRuleId = '',
    state = '',
    district = '',
    summary = '',
    proposedSourceUrl = '',
    actorRole = 'citizen',
  }) {
    if (!Object.values(REVIEW_QUEUE_TYPE).includes(type)) {
      throw new Error(`Unsupported review queue type: ${type}`);
    }
    const cleanSummary = sanitizePlainText(summary, { max: 500, multiline: true });
    if (!cleanSummary) {
      throw new Error('Review summary is required.');
    }
    if (proposedSourceUrl && !safeHttpUrl(proposedSourceUrl)) {
      throw new Error(
        'Proposed official source URL must be a valid http(s) URL without embedded credentials.'
      );
    }
    const check = validateNoCredentialsOrSensitivePII({
      targetRuleId,
      state,
      district,
      summary: cleanSummary,
      proposedSourceUrl,
    });
    if (!check.safe) {
      throw new Error(`Sensitive data or credentials rejected (${check.violations.join(', ')}).`);
    }

    const duplicate = detectDuplicateReviewItem(
      { type, targetRuleId, state, summary: cleanSummary },
      this.reviewQueue
    );
    if (duplicate) {
      return { created: false, duplicateOf: duplicate.id, item: duplicate };
    }

    const now = new Date().toISOString();
    const item = {
      id: `rev-${Date.now()}-${this.reviewQueue.length + 1}`,
      type,
      status: REVIEW_QUEUE_STATUS.PENDING_REVIEW,
      targetRuleId: sanitizePlainText(targetRuleId, { max: 120, multiline: false }),
      state: sanitizePlainText(state, { max: 80, multiline: false }),
      district: sanitizePlainText(district, { max: 80, multiline: false }),
      summary: cleanSummary,
      proposedSourceUrl: proposedSourceUrl ? safeHttpUrl(proposedSourceUrl) : '',
      submittedByRole: actorRole,
      submittedAt: now,
      reviewerNotes: [],
      auditHistory: [
        {
          at: now,
          actorRole,
          action: 'SUBMITTED_FOR_REVIEW',
          rationale: cleanSummary,
        },
      ],
    };
    this.reviewQueue = [item, ...this.reviewQueue];
    return { created: true, duplicateOf: null, item };
  }

  addReviewerNote({ itemId, note, actorRole = 'citizen' }) {
    if (!ALLOWED_REVIEWER_ROLES.includes(actorRole)) {
      throw new Error(`Actor role '${actorRole}' is not authorized to add reviewer notes.`);
    }
    const cleanNote = sanitizePlainText(note, { max: 500, multiline: true });
    if (!cleanNote) {
      throw new Error('Reviewer note cannot be empty.');
    }
    const piiCheck = validateNoCredentialsOrSensitivePII({ note: cleanNote });
    if (!piiCheck.safe) {
      throw new Error(
        `Sensitive data or credentials rejected (${piiCheck.violations.join(', ')}).`
      );
    }
    const idx = this.reviewQueue.findIndex((item) => item.id === itemId);
    if (idx === -1) {
      throw new Error(`Review queue item not found: ${itemId}`);
    }
    const now = new Date().toISOString();
    const target = this.reviewQueue[idx];
    const entry = { at: now, actorRole, note: cleanNote };
    const updated = {
      ...target,
      reviewerNotes: [...(Array.isArray(target.reviewerNotes) ? target.reviewerNotes : []), entry],
      auditHistory: [
        ...target.auditHistory,
        {
          at: now,
          actorRole,
          action: 'REVIEWER_NOTE_ADDED',
          rationale: cleanNote,
        },
      ],
    };
    this.reviewQueue = [
      ...this.reviewQueue.slice(0, idx),
      updated,
      ...this.reviewQueue.slice(idx + 1),
    ];
    return updated;
  }

  resolveReviewItem({
    itemId,
    decision,
    rationale,
    actorRole = 'citizen',
    markTargetVerified = false,
    verifiedDate = DEFAULT_REFERENCE_DATE,
  }) {
    if (!ALLOWED_REVIEWER_ROLES.includes(actorRole)) {
      throw new Error(`Actor role '${actorRole}' is not authorized to resolve review queue items.`);
    }
    if (
      decision !== REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED &&
      decision !== REVIEW_QUEUE_STATUS.RESOLVED_REJECTED
    ) {
      throw new Error(`Invalid review decision: ${decision}`);
    }
    const cleanRationale = sanitizePlainText(rationale, { max: 500, multiline: true });
    if (!cleanRationale) {
      throw new Error('Written rationale is mandatory to resolve a human review item.');
    }
    const piiCheck = validateNoCredentialsOrSensitivePII({ rationale: cleanRationale });
    if (!piiCheck.safe) {
      throw new Error(
        `Sensitive data or credentials rejected (${piiCheck.violations.join(', ')}).`
      );
    }

    const idx = this.reviewQueue.findIndex((item) => item.id === itemId);
    if (idx === -1) {
      throw new Error(`Review queue item not found: ${itemId}`);
    }

    const now = new Date().toISOString();
    const target = this.reviewQueue[idx];
    const updated = {
      ...target,
      status: decision,
      resolvedAt: now,
      resolvedByRole: actorRole,
      resolutionRationale: cleanRationale,
      auditHistory: [
        ...target.auditHistory,
        {
          at: now,
          actorRole,
          action: decision,
          rationale: cleanRationale,
        },
      ],
    };
    this.reviewQueue = [
      ...this.reviewQueue.slice(0, idx),
      updated,
      ...this.reviewQueue.slice(idx + 1),
    ];

    if (
      decision === REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED &&
      markTargetVerified &&
      updated.targetRuleId
    ) {
      this.rules = this.rules.map((rule) =>
        rule.id === updated.targetRuleId
          ? {
              ...rule,
              verificationStatus: VERIFICATION_STATUS.VERIFIED,
              effectivePeriod: {
                ...rule.effectivePeriod,
                lastVerifiedAt: verifiedDate,
              },
              officialSource: {
                ...rule.officialSource,
                linkHealth: LINK_HEALTH_STATUS.ACTIVE,
                lastCheckedAt: verifiedDate,
              },
            }
          : rule
      );
    }

    return updated;
  }
}

export const cropLossCompensationStore = new CropLossCompensationStore();

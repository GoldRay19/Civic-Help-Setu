/**
 * Fisherfolk Seasonal Closure Relief & Marine Accident Support Navigator Service (#3806)
 *
 * Implements:
 * - Pathway & urgency classification (Immediate Sea Emergency vs Seasonal Closure/Relief
 *   vs Fisher/Vessel Registration vs Post-Incident Accident/Vessel Loss)
 * - Strict 3-tier separation: Central rules (EEZ >12 NM & PMMSY/SAR), State rules
 *   (0–12 NM territorial waters & welfare circulars), and Local procedures (District/Harbour)
 * - Non-inference & dated official-source guardrails (no closure window, eligibility,
 *   deadline, fee, or benefit amount is surfaced without a dated, verified official source)
 * - Source-expiry warnings, changed/superseded rule alerts, stale/broken link detection,
 *   unavailable PDF/feed handling, conflict detection, and missing-state-rule handling
 * - Official State Fisheries / Harbour & Maritime Emergency route resolver
 * - Document checklist builder, Private Evidence Ledger, and unified Event Chronology
 * - Manual tracking of application references, closure/office notices, responses, and appeals
 * - Printable / downloadable Markdown & JSON case summaries
 * - Human correction/review queue with duplicate detection, role gating, and audit history
 * - Strict zero-credential & zero-sensitive-PII enforcement
 */

import { safeHttpUrl as rawSafeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import {
  AUTHORITATIVE_GUARDRAIL_NOTICE,
  EFFECTIVE_LIFECYCLE_STATUS,
  EMERGENCY_SEA_SAFETY_NOTICE,
  EVIDENCE_CATEGORIES,
  EVIDENCE_STATUS,
  EXPIRING_SOON_DAYS,
  FISHERFOLK_PATHWAYS,
  JURISDICTION_LAYER,
  JURISDICTION_LAYER_LABELS,
  LINK_HEALTH_STATUS,
  MILESTONE_TYPES,
  PATHWAY_CHECKLISTS,
  PRIVACY_GUARDRAIL_NOTICE,
  REVIEW_QUEUE_FIXTURES,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  RULE_FIXTURES,
  RULE_SCOPE_TIER,
  SCHEMA_VERSION,
  SOURCE_GUIDANCE_TYPE,
  STALE_VERIFICATION_DAYS,
  SUPPORT_CLASSIFICATION,
  USER_ENTRY_LABEL,
  VERIFICATION_STATUS,
  VESSEL_CRAFT_TYPES,
} from '../data/fisherfolkSupportNavigatorData.js';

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
    regex: /\b(?:a\/c|acct|account(?:\s*no|\s*number)?|bank\s*account)\s*(?:is|:|=|-|#)?\s*\d{9,18}\b/i,
  },
  {
    code: 'VESSEL_REGISTRATION_ID',
    regex: /\bIND-[A-Z]{2}-\d{2}-[A-Z]{2}-\d{3,6}\b/i,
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
  'token',
  'vesselregistration',
  'vesselregno',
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
  if (level === 'municipal' || level === 'local_body') return JURISDICTION_LAYER.MUNICIPAL;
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
 * Evaluates whether a rule has a valid, dated, current, non-conflicting official source.
 * Enforces Acceptance Criteria 1 & 2:
 * - No closure window, eligibility, deadline, fee, or benefit amount is shown without a dated official source.
 * - Unknown, incomplete, stale, changed, unavailable, or conflicting rules are flagged for human verification.
 */
export function evaluateRuleAuthoritativeStatus(
  rule,
  { referenceDate = DEFAULT_REFERENCE_DATE, allRules = RULE_FIXTURES } = {}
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

  if (!safeSourceUrl) warningReasons.push('Missing or invalid official source URL');
  if (!effectiveDate) warningReasons.push('Missing effective date');
  else if (hasInvalidPeriod) warningReasons.push('Invalid source validity dates');
  if (hasInvalidPublicationDate) warningReasons.push('Invalid official publication date');
  if (isExplicitUnavailable) warningReasons.push('Official source or linked PDF is unavailable/unreachable');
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
    warningReasons.push('Incomplete official citation, deadline, fee, or relief metadata');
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
  } else if (isExpiringSoon) sourceExpiryWarning = 'EXPIRING_SOON';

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
    !hasConflict;

  const supersededByRule = rule.effectivePeriod?.supersededBy
    ? allRules.find((item) => item.id === rule.effectivePeriod.supersededBy) || null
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
    supersededByRule: supersededByRule
      ? { id: supersededByRule.id, title: supersededByRule.title }
      : null,
  };
}

/**
 * Masks unverified closure windows, eligibility criteria, deadlines, fees, or benefit amounts
 * when a rule's official source is incomplete, stale, broken, unavailable, changed, or conflicting.
 */
export function projectSafeRuleView(
  rule,
  { referenceDate = DEFAULT_REFERENCE_DATE, allRules = RULE_FIXTURES } = {}
) {
  const status = evaluateRuleAuthoritativeStatus(rule, { referenceDate, allRules });
  const jurisdictionLayer = deriveJurisdictionLayer(rule);
  return {
    ...rule,
    jurisdictionLayer,
    jurisdictionLayerLabel: JURISDICTION_LAYER_LABELS[jurisdictionLayer] || 'District',
    harbourOrLocalBody: rule.geography?.localBody || null,
    guidanceType: rule.guidanceType || SOURCE_GUIDANCE_TYPE.VERIFIED_OFFICIAL_SOURCE,
    version: rule.version || '1.0',
    publicationDate: rule.officialSource?.publicationDate || null,
    amendmentHistory: Array.isArray(rule.amendmentHistory) ? rule.amendmentHistory : [],
    ruleSummary: status.canExposeMetrics
      ? rule.ruleSummary
      : 'Source details require human verification before relying on this rule.',
    plainSummary: status.canExposeMetrics
      ? rule.plainSummary
      : 'Check the current official circular directly with the State Fisheries office.',
    evaluation: status,
    displayedClosureWindowInfo: status.canExposeMetrics
      ? rule.closureWindowInfo || 'Confirm active closure dates on official State/Central order.'
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedEligibilityCriteria: status.canExposeMetrics
      ? rule.eligibilityCriteria || 'Confirm eligibility criteria in current circular.'
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedDeadlineInfo: status.canExposeMetrics
      ? rule.deadlineInfo || 'Confirm filing/renewal deadline in current circular.'
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedClaimWindowDays: status.canExposeMetrics ? rule.claimWindowDays ?? null : null,
    displayedAppealWindowDays: status.canExposeMetrics ? rule.appealWindowDays ?? null : null,
    displayedFeeInfo: status.canExposeMetrics
      ? rule.feeInfo || 'Confirm applicable fee with the Fisheries office.'
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedBenefitAmountInfo: status.canExposeMetrics
      ? rule.benefitAmountInfo || 'Confirm current-season relief amount in active circular.'
      : 'UNAVAILABLE (requires verified dated official source)',
    displayedNoticesSequence: status.canExposeMetrics
      ? rule.noticesSequence || []
      : ['Unverified procedural sequence hidden — verify directly with your State Fisheries Department.'],
  };
}

/**
 * Classifies the fisherfolk support request into Emergency SAR, Seasonal Closure & Relief,
 * Fisher/Vessel Registration, or Marine Accident / Vessel Loss support.
 */
export function classifyFisherfolkCase({
  isImmediateSeaDangerOrInjury = false,
  fishesBeyondTerritorialWaters = false,
  hasClosureNoticeOnly = false,
  involvesAccidentOrVesselLoss = false,
  vesselCraftType = 'UNKNOWN',
  pathwayHint = 'SEASONAL_CLOSURE_NOTICE',
} = {}) {
  const craftLabel = VESSEL_CRAFT_TYPES[vesselCraftType]?.plainLabel || VESSEL_CRAFT_TYPES.UNKNOWN.plainLabel;

  if (isImmediateSeaDangerOrInjury) {
    const meta = SUPPORT_CLASSIFICATION.IMMEDIATE_SEA_EMERGENCY;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway: 'MARINE_ACCIDENT_INJURY',
      urgentEmergencyAlert: true,
      guidanceNote:
        'Contact Indian Coast Guard Maritime SAR (1554), National Emergency (112), or VHF Ch 16 immediately for danger at sea, and seek urgent local medical care for injury. Keep incident references privately afterward for fisheries/insurance follow-up.',
    };
  }

  if (
    involvesAccidentOrVesselLoss ||
    pathwayHint === 'MARINE_ACCIDENT_INJURY' ||
    pathwayHint === 'VESSEL_GEAR_LOSS'
  ) {
    const meta = SUPPORT_CLASSIFICATION.MARINE_ACCIDENT_AND_LOSS_RELIEF;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway:
        pathwayHint === 'VESSEL_GEAR_LOSS' ? 'VESSEL_GEAR_LOSS' : 'MARINE_ACCIDENT_INJURY',
      urgentEmergencyAlert: false,
      guidanceNote: `For post-incident injury or loss (${craftLabel}), record the SAR/Marine Police diary reference, request joint damage survey/panchnama from the Fisheries office, and confirm active accident/loss relief circulars separately.`,
    };
  }

  if (pathwayHint === 'FISHER_VESSEL_REGISTRATION') {
    const meta = SUPPORT_CLASSIFICATION.FISHER_OR_VESSEL_REGISTRATION;
    return {
      classificationId: meta.id,
      label: meta.label,
      plainLabel: meta.plainLabel,
      competentForum: meta.competentForum,
      recommendedPathway: 'FISHER_VESSEL_REGISTRATION',
      urgentEmergencyAlert: false,
      guidanceNote: `Separate fisher identity registration, boat registration, and annual fishing licence renewal (${craftLabel}). Download forms only from verified .gov.in portals.`,
    };
  }

  const meta = SUPPORT_CLASSIFICATION.SEASONAL_CLOSURE_AND_RELIEF;
  const eezNote = fishesBeyondTerritorialWaters
    ? ' Because the vessel operates beyond 12 NM, check BOTH State territorial-water orders and Central DoF EEZ ban notifications.'
    : ' Check State territorial-water orders (0–12 NM) and craft/gear exemptions.';
  const reliefNote = hasClosureNoticeOnly
    ? ' A seasonal closure notice does NOT automatically create relief eligibility — ask for the separate current-season relief circular.'
    : '';

  return {
    classificationId: meta.id,
    label: meta.label,
    plainLabel: meta.plainLabel,
    competentForum: meta.competentForum,
    recommendedPathway:
      pathwayHint === 'LIVELIHOOD_RELIEF' ? 'LIVELIHOOD_RELIEF' : 'SEASONAL_CLOSURE_NOTICE',
    urgentEmergencyAlert: false,
    guidanceNote: `Informational routing for ${craftLabel}.${eezNote}${reliefNote} Never treat expired weather alerts as permission to fish.`,
  };
}

/**
 * Separates Central rules, State rules, and Local procedures and computes official
 * Fisheries Department, Harbour, and Emergency routes strictly from dated, verified sources.
 */
export function buildLayeredFisherfolkPlan({
  state = '',
  district = '',
  pathway = 'SEASONAL_CLOSURE_NOTICE',
  vesselCraftType = 'UNKNOWN',
  triageInput = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
  includeSuperseded = false,
  rules = RULE_FIXTURES,
} = {}) {
  const effectivePathway = FISHERFOLK_PATHWAYS[pathway] ? pathway : 'SEASONAL_CLOSURE_NOTICE';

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
    .map((rule) => projectSafeRuleView(rule, { referenceDate, allRules: rules }));

  const changedRuleAlerts = rules
    .filter((rule) => {
      if (rule.lifecycleStatus !== EFFECTIVE_LIFECYCLE_STATUS.CHANGED_SUPERSEDED) return false;
      if (rule.scopeTier === RULE_SCOPE_TIER.CENTRAL) return matchesPathway(rule);
      if (rule.scopeTier === RULE_SCOPE_TIER.STATE) return rule.geography?.state === state;
      return false;
    })
    .map((rule) => projectSafeRuleView(rule, { referenceDate, allRules: rules }));

  const centralRules = projected.filter((r) => r.scopeTier === RULE_SCOPE_TIER.CENTRAL);
  const stateRules = projected.filter((r) => r.scopeTier === RULE_SCOPE_TIER.STATE);
  const localProcedures = projected.filter((r) => r.scopeTier === RULE_SCOPE_TIER.LOCAL);

  const missingDataFlags = [];
  if (stateRules.length === 0) {
    missingDataFlags.push({
      scope: RULE_SCOPE_TIER.STATE,
      code: 'MISSING_STATE_RULE',
      message: `No verified state-specific fisheries closure, registration, or relief fixture is currently loaded for ${state || 'the selected State/UT'}. Closure dates, eligibility criteria, deadlines, fees, and relief amounts are marked UNKNOWN for human verification.`,
    });
  }
  if (localProcedures.length === 0) {
    missingDataFlags.push({
      scope: RULE_SCOPE_TIER.LOCAL,
      code: 'MISSING_LOCAL_PROCEDURE',
      message: district
        ? `No verified district fisheries office or harbour procedure fixture is loaded for ${district}, ${state}. Confirm counter schedules directly with the District Fisheries Officer or local Harbour Master.`
        : `No district/harbour selected or no local fisheries office fixture verified for ${state || 'this jurisdiction'}.`,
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
  const conflicts = allEvaluated.filter(
    (r) => r.evaluation.authoritativeStatus === VERIFICATION_STATUS.CONFLICTING
  );
  const unavailableAlerts = allEvaluated.filter(
    (r) => r.evaluation.authoritativeStatus === VERIFICATION_STATUS.UNAVAILABLE
  );
  const jurisdictionBreakdown = getJurisdictionBreakdown(allEvaluated);

  const verifiedStateRule = stateRules.find((r) => r.evaluation.canExposeMetrics) || null;
  const verifiedLocalRule = localProcedures.find((r) => r.evaluation.canExposeMetrics) || null;
  const verifiedCentralSarRule =
    centralRules.find((r) => r.id === 'central-icg-sar-1554' && r.evaluation.canExposeMetrics) ||
    rules
      .filter((r) => r.id === 'central-icg-sar-1554')
      .map((r) => projectSafeRuleView(r, { referenceDate, allRules: rules }))
      .find((r) => r.evaluation.canExposeMetrics) ||
    null;

  const classification = classifyFisherfolkCase({
    ...triageInput,
    vesselCraftType,
    pathwayHint: effectivePathway,
  });

  const authorityRoute = {
    state: state || 'Not specified',
    district: district || 'Not specified',
    classificationForum: classification.competentForum,
    primaryAuthority:
      verifiedLocalRule?.authority?.officeRole ||
      verifiedStateRule?.authority?.officeRole ||
      'UNKNOWN — verify State/District Fisheries Office for your coast',
    portalName:
      verifiedStateRule?.authority?.portalName ||
      'UNAVAILABLE — no verified state fisheries portal fixture',
    portalUrl: verifiedStateRule?.evaluation?.safeSourceUrl || null,
    closureGuidance: verifiedStateRule
      ? verifiedStateRule.displayedClosureWindowInfo
      : 'UNAVAILABLE (requires verified dated official state rule)',
    eligibilityGuidance: verifiedStateRule
      ? verifiedStateRule.displayedEligibilityCriteria
      : 'UNAVAILABLE (requires verified dated official state rule)',
    deadlineGuidance: verifiedStateRule
      ? verifiedStateRule.displayedDeadlineInfo
      : 'UNAVAILABLE (requires verified dated official state rule)',
    feeGuidance: verifiedStateRule
      ? verifiedStateRule.displayedFeeInfo
      : 'UNAVAILABLE (requires verified dated official source)',
    benefitAmountGuidance: verifiedStateRule
      ? verifiedStateRule.displayedBenefitAmountInfo
      : 'UNAVAILABLE (requires verified dated official source)',
    appealForum:
      verifiedStateRule?.appealForum ||
      'UNKNOWN — verify State Fisheries Directorate / Appellate Authority',
    appealWindowDays: verifiedStateRule?.displayedAppealWindowDays ?? null,
    sourceCitation: verifiedStateRule?.officialSource?.citation || null,
    lastVerifiedAt: verifiedStateRule?.effectivePeriod?.lastVerifiedAt || null,
    routingStatus: verifiedStateRule ? 'VERIFIED_FROM_SOURCE' : 'HUMAN_VERIFICATION_REQUIRED',
  };

  const emergencyAndWeatherRoute = {
    maritimeSarHelpline: verifiedCentralSarRule?.authority?.helpline || '1554 / 112',
    stateControlRoom:
      verifiedLocalRule?.authority?.helpline ||
      verifiedStateRule?.authority?.helpline ||
      'Confirm live state control room contact on verified .gov.in portal',
    weatherPortals: [
      { label: 'INCOIS Ocean Alerts', url: 'https://incois.gov.in/' },
      { label: 'IMD Mausam Warnings', url: 'https://mausam.imd.gov.in/' },
      { label: 'NDMA SACHET CAP Alerts', url: 'https://sachet.ndma.gov.in/' },
    ],
    safetyNote: EMERGENCY_SEA_SAFETY_NOTICE,
  };

  const rawChecklist =
    PATHWAY_CHECKLISTS[effectivePathway] || PATHWAY_CHECKLISTS.SEASONAL_CLOSURE_NOTICE;
  const ruleById = new Map(rules.map((r) => [r.id, r]));
  const documentChecklist = rawChecklist.map((item) => {
    const linkedRule = ruleById.get(item.sourceRuleId) || null;
    const evalStatus = linkedRule
      ? evaluateRuleAuthoritativeStatus(linkedRule, { referenceDate, allRules: rules })
      : null;
    return {
      ...item,
      sourceCitation: linkedRule?.officialSource?.citation || 'UNVERIFIED',
      sourceLastVerifiedAt: linkedRule?.effectivePeriod?.lastVerifiedAt || null,
      sourceStatus: evalStatus?.authoritativeStatus || VERIFICATION_STATUS.UNVERIFIED,
    };
  });

  const timelineAndNotices = {
    deadlineGuidance: authorityRoute.deadlineGuidance,
    feeGuidance: authorityRoute.feeGuidance,
    benefitAmountGuidance: authorityRoute.benefitAmountGuidance,
    appealWindowDays: authorityRoute.appealWindowDays,
    appealForum: authorityRoute.appealForum,
    noticesSequence: verifiedStateRule
      ? verifiedStateRule.displayedNoticesSequence
      : ['Procedural notice sequence unavailable without a verified dated state circular.'],
    isVerified: Boolean(verifiedStateRule),
  };

  const humanVerificationRequired =
    missingDataFlags.some((f) => f.code === 'MISSING_STATE_RULE') ||
    sourceExpiryWarnings.length > 0 ||
    staleLinkAlerts.length > 0 ||
    conflicts.length > 0 ||
    unavailableAlerts.length > 0 ||
    !verifiedStateRule;

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAtReference: referenceDate,
    state,
    district: district || '',
    vesselCraftType,
    pathway: effectivePathway,
    pathwayLabel: FISHERFOLK_PATHWAYS[effectivePathway]?.label || effectivePathway,
    classification,
    guardrails: {
      informationalOnlyNotice: AUTHORITATIVE_GUARDRAIL_NOTICE,
      emergencyNotice: EMERGENCY_SEA_SAFETY_NOTICE,
      privacyNotice: PRIVACY_GUARDRAIL_NOTICE,
    },
    layeredRules: {
      centralRules,
      stateRules,
      localProcedures,
    },
    jurisdictionBreakdown,
    authorityRoute,
    emergencyAndWeatherRoute,
    documentChecklist,
    timelineAndNotices,
    warnings: {
      humanVerificationRequired,
      sourceExpiryWarnings,
      changedRuleAlerts,
      staleLinkAlerts,
      unavailableAlerts,
      conflicts,
      missingDataFlags,
    },
  };
}

export function buildPrintableCaseSummary({
  plan,
  trackerState = {},
  caseTitle = 'Fisherfolk Closure Relief & Marine Support Case Summary',
  plainLanguage = false,
  includePrivateNotes = false,
} = {}) {
  const milestones = Array.isArray(trackerState.milestones) ? trackerState.milestones : [];
  const applicationRefs = Array.isArray(trackerState.applicationRefs)
    ? trackerState.applicationRefs
    : [];
  const evidenceLedger = Array.isArray(trackerState.evidenceLedger)
    ? trackerState.evidenceLedger
    : [];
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
    ...sanitizedEvidence
      .filter((e) => e.eventDate)
      .map((e) => ({
        id: e.id,
        date: e.eventDate,
        kind: 'EVIDENCE',
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        label: `[${e.category}] ${e.title} (${e.status})`,
        detail: e.referenceCode || '',
      })),
    ...applicationRefs
      .filter((r) => r.filedDate)
      .map((r) => ({
        id: r.id,
        date: r.filedDate,
        kind: 'APPLICATION_REF',
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        label: `${r.refNumber} — ${r.authorityOrPortal}`,
        detail: r.status || '',
      })),
    ...milestones.map((m) => ({
      id: m.id,
      date: m.date || '',
      kind: m.type,
      origin: 'USER_ENTERED',
      originLabel: USER_ENTRY_LABEL,
      label: m.title,
      detail: m.summary || '',
      dueDate: m.dueDate || '',
    })),
  ].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  return {
    schemaVersion: SCHEMA_VERSION,
    caseTitle:
      sanitizePlainText(caseTitle, { max: 180, multiline: false }) ||
      'Fisherfolk Support Case Summary',
    plainLanguage,
    disclaimer: AUTHORITATIVE_GUARDRAIL_NOTICE,
    emergencyNotice: EMERGENCY_SEA_SAFETY_NOTICE,
    privacyReminder: PRIVACY_GUARDRAIL_NOTICE,
    jurisdiction: {
      state: plan?.state || 'Unknown',
      district: plan?.district || 'Not specified',
      vesselCraftType:
        VESSEL_CRAFT_TYPES[plan?.vesselCraftType]?.label ||
        VESSEL_CRAFT_TYPES.UNKNOWN.label,
    },
    classification: plan?.classification || null,
    pathway: plan?.pathwayLabel || plan?.pathway || 'Unknown',
    authorityRoute: plan?.authorityRoute || null,
    emergencyAndWeatherRoute: plan?.emergencyAndWeatherRoute || null,
    timelineAndNotices: plan?.timelineAndNotices || null,
    checklist: (plan?.documentChecklist || []).map((item) => ({
      ...item,
      checked: Boolean(checklistProgress[item.id]),
    })),
    evidenceLedger: sanitizedEvidence,
    documentIndex: sanitizedEvidence
      .map(({ id, category, title, eventDate, status }) => ({
        id,
        category,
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
      humanVerificationRequired: Boolean(plan?.warnings?.humanVerificationRequired),
      missingDataCount: plan?.warnings?.missingDataFlags?.length || 0,
      staleOrExpiryCount: plan?.warnings?.sourceExpiryWarnings?.length || 0,
      conflictCount: plan?.warnings?.conflicts?.length || 0,
      unavailableCount: plan?.warnings?.unavailableAlerts?.length || 0,
    },
  };
}

export function exportCaseSummaryMarkdown(summary) {
  const lines = [
    `# ${summary.caseTitle || 'Fisherfolk Support Case Summary'}`,
    '',
    `> **Informational Guidance Only (Not Official Submission / Not Legal Advice):** ${summary.disclaimer}`,
    '',
    `> **Sea & Medical Emergency Boundary:** ${summary.emergencyNotice}`,
    '',
    `- **Coastal State / UT:** ${summary.jurisdiction?.state || 'Unknown'}`,
    `- **District / Harbour:** ${summary.jurisdiction?.district || 'Not specified'}`,
    `- **Vessel / Craft Scope:** ${summary.jurisdiction?.vesselCraftType || 'Unknown'}`,
    `- **Support Pathway:** ${summary.pathway || 'Unknown'}`,
    `- **Route Classification:** ${summary.classification?.label || 'Unknown'}`,
    `- **Human Verification Needed:** ${summary.warningsSummary?.humanVerificationRequired ? 'YES — check missing/stale/unavailable/conflicting rules' : 'No'}`,
    '',
    '## Official Fisheries Authority & Emergency Routing',
    `- **Primary Fisheries Desk:** ${summary.authorityRoute?.primaryAuthority || 'UNKNOWN'}`,
    `- **Official State Portal:** ${summary.authorityRoute?.portalName || 'UNAVAILABLE'}${summary.authorityRoute?.portalUrl ? ` (${summary.authorityRoute.portalUrl})` : ''}`,
    `- **Closure Window Guidance:** ${summary.authorityRoute?.closureGuidance || 'UNAVAILABLE'}`,
    `- **Relief / Benefit Guidance:** ${summary.authorityRoute?.benefitAmountGuidance || 'UNAVAILABLE'}`,
    `- **Maritime SAR & Emergency:** ${summary.emergencyAndWeatherRoute?.maritimeSarHelpline || '1554 / 112'}`,
    `- **Appeal Forum:** ${summary.authorityRoute?.appealForum || 'UNKNOWN'}`,
    '',
    '## Document & Evidence Checklist',
  ];

  for (const item of summary.checklist || []) {
    lines.push(
      `- [${item.checked ? 'x' : ' '}] ${item.title} (${item.scopeTier}; source status: ${item.sourceStatus})`
    );
  }

  lines.push('', '## Document Index');
  if (!summary.documentIndex?.length) lines.push('- No documents indexed');
  else {
    for (const item of summary.documentIndex) {
      lines.push(`- ${item.date || 'Undated'} | ${item.category} | ${item.title} | ${item.status}`);
    }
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
        `- **${ref.refNumber}** | Authority/Portal: ${ref.authorityOrPortal} | Filed: ${ref.filedDate || 'N/A'} | Status (user-entered): ${ref.status || 'Logged'}`
      );
    }
  }

  lines.push('', '## Event Chronology, Notices, Responses & Appeals (User-Entered — Not Officially Confirmed)');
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

export class FisherfolkSupportNavigatorStore {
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
    this.evidenceLedger = [];
    this.applicationRefs = [];
    this.milestones = [];
    this.privateNotes = [];
    this.checklistProgress = {};
  }

  resetUserWorkspace() {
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

  addEvidenceItem({
    category = 'CLOSURE_NOTICE_COPY',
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
    const cleanTitle = sanitizePlainText(title, { max: 200, multiline: false });
    if (!cleanTitle) {
      throw new Error('Evidence title is required.');
    }
    const cleanRef = sanitizePlainText(referenceCode, { max: 120, multiline: false });
    const cleanNote = sanitizePlainText(privateNote, { max: 600, multiline: true });

    const check = validateNoCredentialsOrSensitivePII({
      category,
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
    filedDate = '',
    status = 'Submitted / Pending Fisheries Review',
  }) {
    const cleanRef = sanitizePlainText(refNumber, { max: 120, multiline: false });
    const cleanAuthority = sanitizePlainText(authorityOrPortal, { max: 160, multiline: false });
    if (!cleanRef || !cleanAuthority) {
      throw new Error('Application reference number and authority/office name are required.');
    }
    const check = validateNoCredentialsOrSensitivePII({
      refNumber: cleanRef,
      authorityOrPortal: cleanAuthority,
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
      filedDate: String(filedDate || '').trim(),
      status: sanitizePlainText(status || 'Submitted', { max: 100, multiline: false }),
      visibility: 'LOCAL_PRIVATE',
      createdAt: new Date().toISOString(),
    };
    this.applicationRefs = [record, ...this.applicationRefs];
    return record;
  }

  addMilestone({ type, title, date = '', dueDate = '', summary = '', refNumber = '' }) {
    if (!MILESTONE_TYPES.includes(type)) {
      throw new Error(`Invalid milestone type: ${type}`);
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
      ...this.evidenceLedger
        .filter((e) => e.eventDate)
        .map((e) => ({
          id: e.id,
          date: e.eventDate,
          kind: 'EVIDENCE',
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
          origin: 'USER_ENTERED',
          originLabel: USER_ENTRY_LABEL,
          title: `${r.refNumber} — ${r.authorityOrPortal}`,
          detail: r.status,
          dueDate: '',
        })),
      ...this.milestones.map((m) => ({
        id: m.id,
        date: m.date || '',
        kind: m.type,
        origin: 'USER_ENTERED',
        originLabel: USER_ENTRY_LABEL,
        title: m.title,
        detail: m.summary || '',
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

export const fisherfolkSupportNavigatorStore = new FisherfolkSupportNavigatorStore();

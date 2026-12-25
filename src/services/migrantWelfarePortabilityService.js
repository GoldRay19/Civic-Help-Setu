/**
 * @file migrantWelfarePortabilityService.js
 * @description Domain service for Migrant Worker Welfare Entitlement Portability & Interstate Case Handover (#3779).
 *
 * Enforces:
 * - Separate modeling of Central, Origin-State, and Destination-State entitlements.
 * - Verified-source-only portability rules for ration, social security, and worker boards.
 * - Explicit human-verification flagging for unknown, conflicting, missing, or expired sources (> 90 days).
 * - Clear explanation of where re-registration is mandatory rather than implying automatic transfer.
 * - Multilingual document checklist & printable/downloadable case summary generation.
 * - Interstate case handover tracker for pending applications & grievances.
 * - Strict official portal allowlist & zero Aadhaar / zero bank credential guardrails.
 */

import {
  BENEFIT_CATEGORY_IDS,
  CENTRAL_PORTABILITY_RULES,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  ENTITLEMENT_LAYERS,
  HANDOVER_ITEM_TYPES,
  HANDOVER_STATUSES,
  MIGRANT_PORTABILITY_TRANSLATIONS,
  MIGRANT_STATE_PROFILES,
  MULTILINGUAL_DOCUMENT_CHECKLIST,
  NO_AUTO_TRANSFER_NOTICE,
  NO_CREDENTIALS_NOTICE,
  RULE_VERIFICATION_STATUS,
  SCHEMA_VERSION,
  SOURCE_REVIEW_DRAFT_STATUS,
  SOURCE_REVIEW_ISSUE_TYPES,
  SOURCE_REVIEW_PENDING_STATUS,
  STALE_VERIFICATION_DAYS,
  STATE_PORTABILITY_RULES,
  TRANSFER_MODES,
  UPDATE_CHECKLIST_ITEMS,
} from '../data/migrantWelfarePortabilityData.js';

export { SCHEMA_VERSION };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const OFFICIAL_STATUTORY_HOSTS = new Set([
  'upbocw.in',
  'mahabocw.in',
  'foododisha.in',
]);

const VALID_HANDOVER_TYPES = new Set(HANDOVER_ITEM_TYPES.map((t) => t.id));
const VALID_HANDOVER_STATUSES = new Set(HANDOVER_STATUSES.map((s) => s.id));
const VALID_SOURCE_REVIEW_ISSUES = new Set(Object.values(SOURCE_REVIEW_ISSUE_TYPES));

const PROHIBITED_PII_PATTERNS = [
  { code: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'BANK_ACCOUNT_NUMBER', regex: /\b(?:bank|account|acct|a\/c)\b[^0-9]{0,20}\d{9,18}\b/i },
  { code: 'IFSC_CODE', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  { code: 'UPI_ID', regex: /\b[a-z0-9._-]{3,}@(?:oksbi|okaxis|okicici|okhdfcbank|ybl|ibl|axl|paytm|upi)\b/i },
  { code: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { code: 'OTP_OR_PIN', regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|pin[\s_-]*code)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/i },
  { code: 'PASSWORD_OR_SECRET', regex: /\b(?:password|passcode|secret[\s_-]*key|portal[\s_-]*pin)\b(?:\s*(?:is|:|=|-))\s*\S+/i },
  { code: 'JWT_OR_BEARER', regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/i },
  { code: 'PHONE_NUMBER', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/ },
  { code: 'EMAIL_ADDRESS', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { code: 'RAW_BASE64_FILE', regex: /data:application\/(?:pdf|octet-stream);base64,[A-Za-z0-9+/=]{40,}/i },
];

const PROHIBITED_FIELD_NAMES = new Set([
  'aadhaar',
  'aadhar',
  'aadhaarnumber',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'ifsccode',
  'upi',
  'upiid',
  'otp',
  'password',
  'passcode',
  'pin',
  'pan',
  'phone',
  'mobile',
  'email',
  'token',
  'filebytes',
  'base64',
]);

/**
 * Validates that a URL uses HTTPS and points only to an official government/statutory portal.
 * Rejects javascript:, data:, embedded credentials, or arbitrary third-party domains.
 */
export function safeOfficialPortalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    const isGovSuffix = host.endsWith('.gov.in') || host.endsWith('.nic.in');
    const isStatutoryHost = OFFICIAL_STATUTORY_HOSTS.has(host);
    if (!isGovSuffix && !isStatutoryHost) return null;
    return parsed.toString();
  } catch {
    return null;
  }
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
      if (PROHIBITED_FIELD_NAMES.has(normalizedKey) && val !== undefined && val !== null && val !== '') {
        outKeys.push(key);
      }
      collectStringsAndKeys(val, outStrings, outKeys, depth + 1);
    }
  }
}

/**
 * Ensures no Aadhaar numbers, bank accounts, IFSC codes, OTPs, passwords, or sensitive PII
 * are accepted in handover entries, notes, or persisted state.
 */
export function validateNoCredentialsOrSensitivePII(payload) {
  const strings = [];
  const badKeys = [];
  collectStringsAndKeys(payload, strings, badKeys);

  const violations = new Set();
  for (const k of badKeys) {
    violations.add(`PROHIBITED_FIELD:${k}`);
  }
  for (const text of strings) {
    for (const pattern of PROHIBITED_PII_PATTERNS) {
      if (pattern.regex.test(text)) {
        violations.add(pattern.code);
      }
    }
  }

  return {
    safe: violations.size === 0,
    violations: Array.from(violations),
  };
}

function parseIsoDateUtc(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Evaluates a single portability rule for verified official source, freshness (<= 90 days),
 * caveats, and conflicting/unknown status.
 */
export function evaluatePortabilityRule(rule, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  if (!rule || typeof rule !== 'object') {
    return {
      id: 'invalid_rule',
      layer: ENTITLEMENT_LAYERS.CENTRAL,
      category: 'social_security',
      title: 'Unverified Rule Record',
      transferMode: TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION,
      requiresReRegistration: true,
      reRegistrationExplanation: 'Rule record missing; confirm directly with official office.',
      sourceName: '',
      sourceUrl: null,
      lastVerifiedAt: null,
      caveats: ['Missing rule metadata; human verification required.'],
      evaluatedStatus: RULE_VERIFICATION_STATUS.MISSING_SOURCE,
      isVerified: false,
      requiresHumanVerification: true,
      flagReasons: ['MISSING_RULE_RECORD'],
    };
  }

  const verifiedUrl = safeOfficialPortalUrl(rule.sourceUrl);
  const verifiedDate = parseIsoDateUtc(rule.lastVerifiedAt);
  const refDate = parseIsoDateUtc(referenceDate) || parseIsoDateUtc(DEFAULT_REFERENCE_DATE);
  const hasCaveats = Array.isArray(rule.caveats) && rule.caveats.length > 0;
  const hasSourceName = typeof rule.sourceName === 'string' && rule.sourceName.trim().length > 0;

  const ageDays =
    verifiedDate && refDate ? Math.floor((refDate.getTime() - verifiedDate.getTime()) / MS_PER_DAY) : null;

  const flagReasons = [];
  if (!hasSourceName) flagReasons.push('MISSING_SOURCE_NAME');
  if (!verifiedUrl) flagReasons.push('INVALID_OR_NON_OFFICIAL_URL');
  if (!verifiedDate) flagReasons.push('MISSING_OR_INVALID_VERIFIED_DATE');
  if (!hasCaveats) flagReasons.push('MISSING_CAVEATS');

  let evaluatedStatus = RULE_VERIFICATION_STATUS.VERIFIED;

  if (rule.verificationStatus === RULE_VERIFICATION_STATUS.CONFLICTING) {
    evaluatedStatus = RULE_VERIFICATION_STATUS.CONFLICTING;
    flagReasons.push('CONFLICTING_OFFICIAL_RULES');
  } else if (rule.verificationStatus === RULE_VERIFICATION_STATUS.UNKNOWN) {
    evaluatedStatus = RULE_VERIFICATION_STATUS.UNKNOWN;
    flagReasons.push('UNKNOWN_RULE_STATUS');
  } else if (!hasSourceName || !verifiedUrl || !verifiedDate || !hasCaveats) {
    evaluatedStatus = RULE_VERIFICATION_STATUS.MISSING_SOURCE;
  } else if (
    rule.verificationStatus === RULE_VERIFICATION_STATUS.EXPIRED_SOURCE ||
    (ageDays !== null && ageDays > STALE_VERIFICATION_DAYS)
  ) {
    evaluatedStatus = RULE_VERIFICATION_STATUS.EXPIRED_SOURCE;
    flagReasons.push('EXPIRED_SOURCE_OVER_90_DAYS');
  } else if (rule.verificationStatus !== RULE_VERIFICATION_STATUS.VERIFIED) {
    evaluatedStatus = RULE_VERIFICATION_STATUS.UNKNOWN;
    flagReasons.push('UNVERIFIED_STATUS');
  }

  const requiresHumanVerification = evaluatedStatus !== RULE_VERIFICATION_STATUS.VERIFIED;

  return {
    ...rule,
    sourceUrl: verifiedUrl,
    ageDays,
    evaluatedStatus,
    isVerified: !requiresHumanVerification,
    requiresHumanVerification,
    flagReasons,
    caveats: hasCaveats
      ? rule.caveats
      : ['Official caveats not published in local snapshot; confirm with designated office.'],
  };
}

function getValidatedStatePortals(stateName) {
  const profile = MIGRANT_STATE_PROFILES[stateName];
  if (!profile) return null;
  const validatedPortals = {};
  for (const [cat, info] of Object.entries(profile.portals || {})) {
    validatedPortals[cat] = {
      ...info,
      portalUrl: safeOfficialPortalUrl(info.portalUrl),
    };
  }
  return {
    ...profile,
    portals: validatedPortals,
  };
}

/**
 * Compares Origin-State, Destination-State, and Central entitlements for a relocation corridor.
 * Explicitly flags missing data, unmapped states, expired sources, and conflicting/unknown rules.
 */
export function compareStatePortability({
  originState = '',
  originDistrict = '',
  destinationState = '',
  destinationDistrict = '',
  benefitCategory = 'ALL',
  referenceDate = DEFAULT_REFERENCE_DATE,
  customRules = null,
} = {}) {
  const cleanOrigin = typeof originState === 'string' ? originState.trim() : '';
  const cleanDest = typeof destinationState === 'string' ? destinationState.trim() : '';
  const cleanOriginDistrict = cleanDistrictContext(originDistrict);
  const cleanDestinationDistrict = cleanDistrictContext(destinationDistrict);
  const categoryFilter = BENEFIT_CATEGORY_IDS.includes(benefitCategory) ? benefitCategory : 'ALL';

  const originProfile = cleanOrigin ? getValidatedStatePortals(cleanOrigin) : null;
  const destinationProfile = cleanDest ? getValidatedStatePortals(cleanDest) : null;

  const missingDataWarnings = [];
  if (!cleanOrigin) {
    missingDataWarnings.push({
      code: 'MISSING_ORIGIN_STATE',
      message: 'Origin state is missing. Select your home state to inspect origin-state entitlements.',
    });
  } else if (!originProfile) {
    missingDataWarnings.push({
      code: 'UNMAPPED_ORIGIN_STATE',
      message: `Origin state "${cleanOrigin}" has no verified state-board rule snapshot in the offline catalog. Human verification with the origin Labour/Food office is required.`,
    });
  }

  if (!cleanDest) {
    missingDataWarnings.push({
      code: 'MISSING_DESTINATION_STATE',
      message: 'Destination state is missing. Select the state you relocated to.',
    });
  } else if (!destinationProfile) {
    missingDataWarnings.push({
      code: 'UNMAPPED_DESTINATION_STATE',
      message: `Destination state "${cleanDest}" has no verified state-board rule snapshot in the offline catalog. Human verification with the destination Labour/Food office is required.`,
    });
  }

  const isSameState = Boolean(cleanOrigin && cleanDest && cleanOrigin === cleanDest);

  const sourceCentralRules = Array.isArray(customRules?.central)
    ? customRules.central
    : CENTRAL_PORTABILITY_RULES;
  const sourceStateRules = Array.isArray(customRules?.state)
    ? customRules.state
    : STATE_PORTABILITY_RULES;

  const matchesCategory = (rule) => categoryFilter === 'ALL' || rule.category === categoryFilter;

  const centralRules = sourceCentralRules
    .filter(matchesCategory)
    .map((rule) => evaluatePortabilityRule(rule, { referenceDate }));

  const originRules = cleanOrigin
    ? sourceStateRules
        .filter(
          (r) =>
            r.layer === ENTITLEMENT_LAYERS.ORIGIN_STATE &&
            Array.isArray(r.states) &&
            r.states.includes(cleanOrigin) &&
            matchesCategory(r)
        )
        .map((rule) => evaluatePortabilityRule(rule, { referenceDate }))
    : [];

  const destinationRules = cleanDest
    ? sourceStateRules
        .filter(
          (r) =>
            r.layer === ENTITLEMENT_LAYERS.DESTINATION_STATE &&
            Array.isArray(r.states) &&
            r.states.includes(cleanDest) &&
            matchesCategory(r)
        )
        .map((rule) => evaluatePortabilityRule(rule, { referenceDate }))
    : [];

  // If origin or destination is selected but lacks rules for a requested category, surface an explicit UNKNOWN/MISSING placeholder for human verification.
  const categoriesToCheck = categoryFilter === 'ALL' ? BENEFIT_CATEGORY_IDS : [categoryFilter];
  if (cleanOrigin) {
    for (const cat of categoriesToCheck) {
      if (!originRules.some((r) => r.category === cat)) {
        originRules.push(
          evaluatePortabilityRule(
            {
              id: `origin_unknown_${cleanOrigin}_${cat}`,
              layer: ENTITLEMENT_LAYERS.ORIGIN_STATE,
              states: [cleanOrigin],
              category: cat,
              title: `${cleanOrigin} — ${cat.replace('_', ' ')} origin-state rule not verified`,
              transferMode: TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION,
              requiresReRegistration: true,
              reRegistrationExplanation:
                'No verified offline snapshot exists for this origin state and category. Confirm directly with the origin district office before closing or transferring claims.',
              summary: 'Rule missing from verified catalog; flagged for human verification.',
              sourceName: originProfile?.portals?.[cat]?.officeName || `${cleanOrigin} State Department`,
              sourceUrl: originProfile?.portals?.[cat]?.portalUrl || null,
              lastVerifiedAt: null,
              verificationStatus: RULE_VERIFICATION_STATUS.UNKNOWN,
              caveats: ['Missing verified state rule; do not assume automatic portability.'],
            },
            { referenceDate }
          )
        );
      }
    }
  }

  if (cleanDest) {
    for (const cat of categoriesToCheck) {
      if (!destinationRules.some((r) => r.category === cat)) {
        destinationRules.push(
          evaluatePortabilityRule(
            {
              id: `dest_unknown_${cleanDest}_${cat}`,
              layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
              states: [cleanDest],
              category: cat,
              title: `${cleanDest} — ${cat.replace('_', ' ')} destination-state rule not verified`,
              transferMode: TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION,
              requiresReRegistration: true,
              reRegistrationExplanation:
                'No verified offline snapshot exists for this destination state and category. Assume fresh state registration or office confirmation is required.',
              summary: 'Rule missing from verified catalog; flagged for human verification.',
              sourceName:
                destinationProfile?.portals?.[cat]?.officeName || `${cleanDest} State Department`,
              sourceUrl: destinationProfile?.portals?.[cat]?.portalUrl || null,
              lastVerifiedAt: null,
              verificationStatus: RULE_VERIFICATION_STATUS.UNKNOWN,
              caveats: ['Missing verified state rule; human verification required at destination office.'],
            },
            { referenceDate }
          )
        );
      }
    }
  }

  const allEvaluatedRules = [...centralRules, ...originRules, ...destinationRules];
  const humanVerificationRules = allEvaluatedRules.filter((r) => r.requiresHumanVerification);
  const reRegistrationRules = allEvaluatedRules.filter((r) => r.requiresReRegistration);
  const authorityScope = {
    central: {
      level: 'CENTRAL',
      authoritySourceRecords: authorityRecords(centralRules),
    },
    originState: {
      level: 'STATE',
      state: cleanOrigin,
      authoritySourceRecords: authorityRecords(originRules),
    },
    destinationState: {
      level: 'STATE',
      state: cleanDest,
      authoritySourceRecords: authorityRecords(destinationRules),
    },
    originDistrict: districtAuthorityScope(cleanOrigin, cleanOriginDistrict),
    destinationDistrict: districtAuthorityScope(cleanDest, cleanDestinationDistrict),
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    originState: cleanOrigin,
    originDistrict: cleanOriginDistrict,
    destinationState: cleanDest,
    destinationDistrict: cleanDestinationDistrict,
    benefitCategory: categoryFilter,
    isSameState,
    hasMissingData: missingDataWarnings.length > 0,
    missingDataWarnings,
    originProfile,
    destinationProfile,
    authorityScope,
    centralRules,
    originRules,
    destinationRules,
    requiresHumanVerification:
      missingDataWarnings.length > 0 || humanVerificationRules.length > 0,
    notices: {
      noCredentials: NO_CREDENTIALS_NOTICE,
      noAutoTransfer: NO_AUTO_TRANSFER_NOTICE,
    },
    stats: {
      totalRules: allEvaluatedRules.length,
      verifiedCount: allEvaluatedRules.filter((r) => r.isVerified).length,
      humanVerificationCount: humanVerificationRules.length,
      reRegistrationRequiredCount: reRegistrationRules.length,
      expiredSourceCount: allEvaluatedRules.filter(
        (r) => r.evaluatedStatus === RULE_VERIFICATION_STATUS.EXPIRED_SOURCE
      ).length,
      conflictingCount: allEvaluatedRules.filter(
        (r) => r.evaluatedStatus === RULE_VERIFICATION_STATUS.CONFLICTING
      ).length,
      missingOrUnknownCount: allEvaluatedRules.filter(
        (r) =>
          r.evaluatedStatus === RULE_VERIFICATION_STATUS.UNKNOWN ||
          r.evaluatedStatus === RULE_VERIFICATION_STATUS.MISSING_SOURCE
      ).length,
    },
  };
}

function cleanDistrictContext(value) {
  if (typeof value !== 'string') return '';
  const district = value.trim().slice(0, 80);
  return validateNoCredentialsOrSensitivePII({ district }).safe ? district : '';
}

function authorityRecords(rules) {
  return rules.map((rule) => ({
    name: rule.sourceName || '',
    sourceUrl: rule.sourceUrl || null,
    status: rule.evaluatedStatus,
  }));
}

function districtAuthorityScope(state, district) {
  return {
    level: 'DISTRICT',
    state: state || null,
    district: district || null,
    authorityName: null,
    status: district ? 'DISTRICT_ROUTE_NOT_VERIFIED' : 'DISTRICT_NOT_SELECTED',
    message: district
      ? `District "${district}" is recorded as user context only. No district-specific portability rule or receiving office is verified here.`
      : 'No district-specific portability rule or receiving office is verified here.',
  };
}

/**
 * Prepares a private source correction/review note. It is not submitted to an authority
 * or a reviewer and must never be presented as a confirmed moderation report.
 */
export function createSourceReviewDraft(input = {}, existingDrafts = []) {
  const payload = input && typeof input === 'object' ? input : {};
  const ruleId = typeof payload.ruleId === 'string' ? payload.ruleId.trim().slice(0, 140) : '';
  const issueType = payload.issueType;
  const sourceUrlText = typeof payload.sourceUrl === 'string' ? payload.sourceUrl.trim() : '';
  const sourceUrl = sourceUrlText ? safeOfficialPortalUrl(sourceUrlText) : null;
  const note = typeof payload.note === 'string' ? payload.note.trim().slice(0, 800) : '';
  const corridor = {
    originState: typeof payload.originState === 'string' ? payload.originState.trim().slice(0, 80) : '',
    originDistrict: cleanDistrictContext(payload.originDistrict),
    destinationState: typeof payload.destinationState === 'string' ? payload.destinationState.trim().slice(0, 80) : '',
    destinationDistrict: cleanDistrictContext(payload.destinationDistrict),
  };

  if (!ruleId) return { ok: false, error: 'Select a rule or source record for the review draft.' };
  if (!VALID_SOURCE_REVIEW_ISSUES.has(issueType)) {
    return { ok: false, error: 'Choose a listed source review issue type.' };
  }
  if (sourceUrlText && !sourceUrl) {
    return { ok: false, error: 'Use an HTTPS government or statutory source URL without embedded credentials.' };
  }
  const safeInput = validateNoCredentialsOrSensitivePII({ ruleId, issueType, sourceUrl, note, corridor });
  if (!safeInput.safe) {
    return { ok: false, error: 'Sensitive personal or credential data is not allowed in source review drafts.' };
  }

  const dedupeKey = [ruleId, issueType, corridor.originState, corridor.originDistrict,
    corridor.destinationState, corridor.destinationDistrict, sourceUrl || '']
    .map((value) => String(value).trim().toLowerCase()).join('|');
  const drafts = Array.isArray(existingDrafts) ? existingDrafts : [];
  const duplicate = drafts.find((draft) => draft && [
    draft.ruleId, draft.issueType, draft.corridor?.originState, draft.corridor?.originDistrict,
    draft.corridor?.destinationState, draft.corridor?.destinationDistrict, draft.sourceUrl || '',
  ].map((value) => String(value || '').trim().toLowerCase()).join('|') === dedupeKey);
  if (duplicate) return { ok: true, duplicate: true, entry: duplicate };

  const id = payload.id || `migrant-source-review-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = payload.createdAt || new Date().toISOString();
  if (!validateNoCredentialsOrSensitivePII({ id, createdAt }).safe) {
    return { ok: false, error: 'Draft metadata contains a value that cannot be saved safely.' };
  }

  return {
    ok: true,
    duplicate: false,
    entry: {
      id,
      ruleId,
      issueType,
      corridor,
      sourceUrl,
      note,
      status: SOURCE_REVIEW_DRAFT_STATUS,
      createdAt,
      submitted: false,
    },
  };
}

export function exportSourceReviewDraftsJson(drafts = []) {
  const safeDrafts = Array.isArray(drafts) ? drafts : [];
  return JSON.stringify({
    exportType: 'LOCAL_MIGRANT_PORTABILITY_SOURCE_REVIEW_DRAFTS',
    containsSubmittedReports: safeDrafts.some((draft) => Boolean(draft?.submitted)),
    notice: 'Submitted reports were sent only to the Civic Help Setu human review queue. No report was submitted to an authority and no guidance was automatically changed.',
    drafts: safeDrafts.map((draft) => ({
      ...draft,
      status: draft?.submitted ? SOURCE_REVIEW_PENDING_STATUS : SOURCE_REVIEW_DRAFT_STATUS,
      submitted: Boolean(draft?.submitted),
    })),
  }, null, 2);
}

/**
 * Builds grouped address, registration, and identity update checklists with completion counts.
 */
export function buildUpdateChecklist({ benefitCategory = 'ALL', checklistProgress = {} } = {}) {
  const safeProgress =
    checklistProgress && typeof checklistProgress === 'object' ? checklistProgress : {};

  const groups = CHECKLIST_GROUPS.map((group) => {
    const items = UPDATE_CHECKLIST_ITEMS.filter((item) => {
      if (item.group !== group.id) return false;
      if (benefitCategory === 'ALL') return true;
      return item.requiredFor.includes(benefitCategory) || item.requiredFor.includes('identity');
    }).map((item) => ({
      ...item,
      officialPortalUrl: safeOfficialPortalUrl(item.officialPortalUrl),
      completed: Boolean(safeProgress[item.id]),
    }));

    return {
      ...group,
      items,
      completedCount: items.filter((i) => i.completed).length,
      totalCount: items.length,
    };
  });

  const totalCount = groups.reduce((sum, g) => sum + g.totalCount, 0);
  const completedCount = groups.reduce((sum, g) => sum + g.completedCount, 0);

  return {
    groups,
    completedCount,
    totalCount,
  };
}

/**
 * Generates a multilingual document readiness checklist (en, hi, bn, ta).
 */
export function buildMultilingualDocumentChecklist({
  language = 'en',
  benefitCategory = 'ALL',
  documentProgress = {},
} = {}) {
  const langCode = ['en', 'hi', 'bn', 'ta'].includes(language) ? language : 'en';
  const safeProgress =
    documentProgress && typeof documentProgress === 'object' ? documentProgress : {};

  const items = MULTILINGUAL_DOCUMENT_CHECKLIST.filter(
    (doc) => benefitCategory === 'ALL' || doc.category === benefitCategory
  ).map((doc) => {
    const copy = doc.translations[langCode] || doc.translations.en;
    return {
      id: doc.id,
      category: doc.category,
      requiresReRegistration: doc.requiresReRegistration,
      officialPortalUrl: safeOfficialPortalUrl(doc.officialPortalUrl),
      title: copy.title,
      note: copy.note,
      ready: Boolean(safeProgress[doc.id]),
    };
  });

  return {
    language: langCode,
    items,
    readyCount: items.filter((i) => i.ready).length,
    totalCount: items.length,
  };
}

/**
 * Validates and creates a new handover tracker entry for a pending application or grievance.
 */
export function createHandoverEntry(input, existingEntries = []) {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid handover entry payload.' };
  }

  const piiCheck = validateNoCredentialsOrSensitivePII(input);
  if (!piiCheck.safe) {
    return {
      ok: false,
      error: `Blocked sensitive data (${piiCheck.violations.join(', ')}). Never enter Aadhaar, bank account numbers, IFSC codes, OTPs, or passwords.`,
    };
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) {
    return { ok: false, error: 'Case or application title is required.' };
  }

  const type = VALID_HANDOVER_TYPES.has(input.type) ? input.type : 'pending_application';
  const status = VALID_HANDOVER_STATUSES.has(input.status) ? input.status : 'pending_origin';
  const category = BENEFIT_CATEGORY_IDS.includes(input.category) ? input.category : 'worker_board';
  const maskedReferenceId =
    typeof input.maskedReferenceId === 'string' && input.maskedReferenceId.trim()
      ? input.maskedReferenceId.trim().slice(0, 48)
      : 'MASKED-REF-PENDING';

  const entry = {
    id:
      typeof input.id === 'string' && input.id.trim()
        ? input.id.trim()
        : `ho_${Date.now()}_${existingEntries.length + 1}`,
    type,
    category,
    title: title.slice(0, 140),
    maskedReferenceId,
    originOffice:
      typeof input.originOffice === 'string' && input.originOffice.trim()
        ? input.originOffice.trim().slice(0, 140)
        : 'Origin District Office (To Confirm)',
    destinationOffice:
      typeof input.destinationOffice === 'string' && input.destinationOffice.trim()
        ? input.destinationOffice.trim().slice(0, 140)
        : 'Destination District Office (To Confirm)',
    status,
    filedDate: parseIsoDateUtc(input.filedDate) ? input.filedDate : DEFAULT_REFERENCE_DATE,
    nextAction:
      typeof input.nextAction === 'string' ? input.nextAction.trim().slice(0, 240) : '',
  };

  return {
    ok: true,
    entry,
    entries: [entry, ...(Array.isArray(existingEntries) ? existingEntries : [])],
  };
}

export function updateHandoverEntryStatus(entries, entryId, nextStatus, nextAction = undefined) {
  if (!Array.isArray(entries)) return [];
  const safeStatus = VALID_HANDOVER_STATUSES.has(nextStatus) ? nextStatus : null;
  if (!safeStatus) return entries;

  if (nextAction !== undefined) {
    const piiCheck = validateNoCredentialsOrSensitivePII({ nextAction });
    if (!piiCheck.safe) return entries;
  }

  return entries.map((item) => {
    if (item.id !== entryId) return item;
    return {
      ...item,
      status: safeStatus,
      nextAction:
        nextAction !== undefined && typeof nextAction === 'string'
          ? nextAction.trim().slice(0, 240)
          : item.nextAction,
    };
  });
}

export function summarizeHandoverTracker(entries = []) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  return {
    total: safeEntries.length,
    pendingOriginCount: safeEntries.filter((e) => e.status === 'pending_origin').length,
    grievanceCount: safeEntries.filter(
      (e) => e.type === 'active_grievance' || e.status === 'grievance_filed' || e.status === 'escalated'
    ).length,
    blockedCount: safeEntries.filter((e) => e.status === 'blocked_needs_verification').length,
    resolvedCount: safeEntries.filter((e) => e.status === 'resolved').length,
  };
}

/**
 * Builds a structured printable case summary combining corridor comparison, checklist progress,
 * multilingual documents, and pending handover cases.
 */
export function buildPrintableCaseSummary({
  comparison,
  checklist,
  documents,
  handoverItems = [],
  language = 'en',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const langCode = MIGRANT_PORTABILITY_TRANSLATIONS[language] ? language : 'en';
  const copy = MIGRANT_PORTABILITY_TRANSLATIONS[langCode];
  const safeHandover = Array.isArray(handoverItems) ? handoverItems : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedOn: referenceDate,
    language: langCode,
    heading: copy.title,
    corridor: {
      originState: comparison?.originState || 'Not selected',
      originDistrict: comparison?.originDistrict || '',
      destinationState: comparison?.destinationState || 'Not selected',
      destinationDistrict: comparison?.destinationDistrict || '',
      requiresHumanVerification: Boolean(comparison?.requiresHumanVerification),
    },
    authorityScope: comparison?.authorityScope || {},
    guardrails: [NO_CREDENTIALS_NOTICE, NO_AUTO_TRANSFER_NOTICE],
    rulesSummary: {
      central: comparison?.centralRules || [],
      origin: comparison?.originRules || [],
      destination: comparison?.destinationRules || [],
    },
    checklistSummary: {
      completedCount: checklist?.completedCount || 0,
      totalCount: checklist?.totalCount || 0,
      groups: checklist?.groups || [],
    },
    documentsSummary: {
      readyCount: documents?.readyCount || 0,
      totalCount: documents?.totalCount || 0,
      items: documents?.items || [],
    },
    handoverSummary: {
      ...summarizeHandoverTracker(safeHandover),
      items: safeHandover,
    },
  };
}

export function exportCaseSummaryMarkdown(summary) {
  if (!summary) return '';
  const lines = [
    `# ${summary.heading}`,
    '',
    `- **Corridor**: ${summary.corridor.originState} -> ${summary.corridor.destinationState}`,
    `- **District Context**: ${summary.corridor.originDistrict || 'Origin not provided'} -> ${summary.corridor.destinationDistrict || 'Destination not provided'} (district-specific rules and offices are not verified here)`,
    `- **Generated On**: ${summary.generatedOn}`,
    `- **Language**: ${summary.language}`,
    `- **Human Verification Required**: ${summary.corridor.requiresHumanVerification ? 'YES' : 'NO'}`,
    '',
    `> ${NO_CREDENTIALS_NOTICE}`,
    '',
    `> ${NO_AUTO_TRANSFER_NOTICE}`,
    '',
    '## Central Entitlements',
  ];

  for (const r of summary.rulesSummary.central) {
    lines.push(
      `- **${r.title}** [${r.transferMode}] (${r.evaluatedStatus}, verified ${r.lastVerifiedAt || 'N/A'}) — ${r.sourceUrl || 'Missing Official URL'}`
    );
    lines.push(`  - Re-registration: ${r.requiresReRegistration ? 'Required' : 'Not required'} — ${r.reRegistrationExplanation}`);
  }

  lines.push('', '## Origin-State Entitlements');
  for (const r of summary.rulesSummary.origin) {
    lines.push(
      `- **${r.title}** [${r.transferMode}] (${r.evaluatedStatus}, verified ${r.lastVerifiedAt || 'N/A'})`
    );
    lines.push(`  - ${r.reRegistrationExplanation}`);
  }

  lines.push('', '## Destination-State Entitlements');
  for (const r of summary.rulesSummary.destination) {
    lines.push(
      `- **${r.title}** [${r.transferMode}] (${r.evaluatedStatus}, verified ${r.lastVerifiedAt || 'N/A'})`
    );
    lines.push(`  - ${r.reRegistrationExplanation}`);
  }

  lines.push(
    '',
    `## Update Checklist (${summary.checklistSummary.completedCount}/${summary.checklistSummary.totalCount})`
  );
  for (const g of summary.checklistSummary.groups) {
    lines.push(`### ${g.label} (${g.completedCount}/${g.totalCount})`);
    for (const item of g.items) {
      lines.push(`- [${item.completed ? 'x' : ' '}] ${item.title}`);
    }
  }

  lines.push(
    '',
    `## Multilingual Document Checklist (${summary.documentsSummary.readyCount}/${summary.documentsSummary.totalCount})`
  );
  for (const doc of summary.documentsSummary.items) {
    lines.push(`- [${doc.ready ? 'x' : ' '}] ${doc.title} — ${doc.note}`);
  }

  lines.push('', `## Interstate Case Handover Tracker (${summary.handoverSummary.total} items)`);
  for (const item of summary.handoverSummary.items) {
    lines.push(
      `- **${item.title}** (${item.maskedReferenceId}) | Status: ${item.status} | Origin: ${item.originOffice} -> Dest: ${item.destinationOffice}`
    );
  }

  return lines.join('\n');
}

export function exportCaseSummaryJson(summary) {
  return JSON.stringify(summary, null, 2);
}

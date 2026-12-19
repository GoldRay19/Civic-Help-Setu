/**
 * International Services Multilingual Plain-Language & Low-Bandwidth Access Service (#3963)
 *
 * Implements:
 * - Typed runtime-validated models: Country, Language, Authority, Source, Consent,
 *   UserControlledData, and WorkflowState.
 * - Strict 3-layer separation: Indian rules, Destination-country rules, Third-party provider policies.
 * - Jurisdiction- and language-aware routing with explicit UNKNOWN, UNSUPPORTED_COUNTRY,
 *   UNSUPPORTED_LANGUAGE, CONFLICTING_SOURCES, STALE_CONTENT, OFFLINE_CACHED, EMPTY, and ERROR states.
 * - Source freshness monitoring, version history, reviewer notes, and stale-content warnings.
 * - Reviewed translations, machine-translated human-review flags, transliteration, glossary,
 *   audio-friendly plain-language scripts, and legal-meaning preservation.
 * - Local zero-credential/zero-PII/zero-scan validation, data minimisation, opt-in sharing,
 *   retention controls, access expiry, immediate revocation, and sanitized URL/log builders.
 */

import {
  ALLOWED_RETENTION_DAYS,
  AUTHORITATIVE_BOUNDARY_NOTICE,
  AUTHORITY_MODELS,
  CHECKLIST_TEMPLATES,
  CONSENT_STATUS,
  COUNTRY_MODELS,
  COUNTRY_SUPPORT_STATUS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_RETENTION_DAYS,
  DEFAULT_STALE_AFTER_DAYS,
  EXPIRING_SOON_DAYS,
  FRESHNESS_STATUS,
  INITIAL_REVIEW_QUEUE_FIXTURES,
  INTERNATIONAL_GLOSSARY,
  INTERNATIONAL_RULE_ITEMS,
  LANGUAGE_MODELS,
  LANGUAGE_SUPPORT_STATUS,
  LINK_HEALTH_STATUS,
  PRIVACY_MINIMISATION_NOTICE,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPES,
  RULE_LAYERS,
  SAFETY_WARNINGS_DATA,
  SCHEMA_VERSION,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  SHARE_GRANT_STATUS,
  SHARE_SCOPES,
  SOURCE_MODELS,
  TRANSLATION_PROVENANCE_STATUS,
  UI_COPY,
  WORKFLOW_STATES,
} from '../data/internationalServicesAccessData.js';

export { SCHEMA_VERSION };

export const ALLOWED_REVIEWER_ROLES = Object.freeze([
  'reviewer',
  'translation_reviewer',
  'consular_reviewer',
  'moderator',
  'admin',
]);

const SAFE_URL_QUERY_KEYS = new Set(['country', 'lang', 'cat', 'lowBw', 'plain']);

const PROHIBITED_DATA_PATTERNS = [
  { code: 'OTP_OR_PIN', regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|pin[\s_-]*code)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/i },
  { code: 'PASSWORD_OR_SECRET', regex: /\b(?:password|passcode|secret[\s_-]*key|portal[\s_-]*pin|login[\s_-]*pwd)\b(?:\s*(?:is|:|=|-))\s*\S+/i },
  { code: 'JWT_OR_BEARER', regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/i },
  { code: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { code: 'PASSPORT_NUMBER', regex: /\b[A-PR-WYa-pr-wy][1-9]\d{6}\b/ },
  { code: 'VOTER_ID', regex: /\b[A-Z]{3}\d{7}\b/ },
  { code: 'PHONE_NUMBER', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/ },
  { code: 'EMAIL_ADDRESS', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { code: 'IFSC_OR_BANK', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  { code: 'DOCUMENT_SCAN_BASE64', regex: /data:(?:image|application)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{24,}/i },
];

const PROHIBITED_FIELD_NAMES = new Set([
  'otp',
  'password',
  'passcode',
  'pin',
  'aadhaar',
  'aadhar',
  'pan',
  'passport',
  'passportnumber',
  'visanumber',
  'filenumber',
  'phone',
  'mobile',
  'email',
  'ifsc',
  'bankaccount',
  'token',
  'documentscan',
  'idscan',
  'passportscan',
  'aadhaarfile',
  'biometric',
  'filedata',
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

function collectStringsAndKeys(value, outStrings, outKeys, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (value.trim()) outStrings.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStringsAndKeys(item, outStrings, outKeys, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      const normalized = String(key).toLowerCase().replace(/[^a-z]/g, '');
      if (
        PROHIBITED_FIELD_NAMES.has(normalized) &&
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

export function validateNoCredentialsOrSensitiveData(payload) {
  const strings = [];
  const forbiddenKeys = [];
  collectStringsAndKeys(payload, strings, forbiddenKeys);

  const violations = [];
  for (const key of forbiddenKeys) {
    violations.push(`PROHIBITED_FIELD:${key}`);
  }
  for (const text of strings) {
    for (const pattern of PROHIBITED_DATA_PATTERNS) {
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

export function sanitizePublicUrlParams(rawParams = {}) {
  const clean = {};
  if (!rawParams || typeof rawParams !== 'object') return clean;

  if (typeof rawParams.country === 'string') {
    const code = rawParams.country.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(code)) clean.country = code;
  }
  if (typeof rawParams.lang === 'string') {
    const lang = rawParams.lang.trim().toLowerCase();
    if (/^[a-z]{2,5}$/.test(lang)) clean.lang = lang;
  }
  if (typeof rawParams.cat === 'string' && Object.values(SERVICE_CATEGORIES).includes(rawParams.cat)) {
    clean.cat = rawParams.cat;
  }
  if (rawParams.lowBw === true || rawParams.lowBw === '1' || rawParams.lowBw === 'true') {
    clean.lowBw = '1';
  }
  if (rawParams.plain === true || rawParams.plain === '1' || rawParams.plain === 'true') {
    clean.plain = '1';
  }

  return clean;
}

export function buildPublicShareUrlQueryString(rawParams = {}) {
  const clean = sanitizePublicUrlParams(rawParams);
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(clean)) {
    if (SAFE_URL_QUERY_KEYS.has(key)) search.set(key, val);
  }
  return search.toString();
}

export function buildSafeAuditMetadata(event = {}) {
  const clean = {
    action: typeof event.action === 'string' ? event.action.slice(0, 64) : 'UNKNOWN',
    countryCode:
      typeof event.countryCode === 'string' && /^[A-Z]{2}$/.test(event.countryCode)
        ? event.countryCode
        : 'UNKNOWN',
    languageCode:
      typeof event.languageCode === 'string' && /^[a-z]{2,5}$/.test(event.languageCode)
        ? event.languageCode
        : 'en',
    workflowState: Object.values(WORKFLOW_STATES).includes(event.workflowState)
      ? event.workflowState
      : WORKFLOW_STATES.READY,
    lowBandwidthMode: Boolean(event.lowBandwidthMode),
    plainLanguage: Boolean(event.plainLanguage),
  };
  return clean;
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

/* -------------------------------------------------------------------------- */
/* Typed Model Validators & Constructors                                      */
/* -------------------------------------------------------------------------- */

export function validateCountryModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') return { valid: false, errors: ['Missing country model'] };
  if (typeof model.countryCode !== 'string' || !/^[A-Z]{2}$/.test(model.countryCode)) {
    errors.push('Invalid ISO countryCode');
  }
  if (typeof model.name !== 'string' || !model.name.trim()) errors.push('Missing country name');
  if (!Object.values(COUNTRY_SUPPORT_STATUS).includes(model.supportStatus)) {
    errors.push('Invalid country supportStatus');
  }
  if (!Array.isArray(model.supportedCategories)) errors.push('Missing supportedCategories array');
  if (typeof model.portalDisclaimer !== 'string' || !model.portalDisclaimer.trim()) {
    errors.push('Missing portalDisclaimer');
  }
  return { valid: errors.length === 0, errors };
}

export function validateLanguageModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') return { valid: false, errors: ['Missing language model'] };
  if (typeof model.code !== 'string' || !/^[a-z]{2,5}$/.test(model.code)) errors.push('Invalid language code');
  if (typeof model.name !== 'string' || !model.name.trim()) errors.push('Missing language name');
  if (typeof model.nativeName !== 'string' || !model.nativeName.trim()) errors.push('Missing nativeName');
  if (!Object.values(LANGUAGE_SUPPORT_STATUS).includes(model.supportStatus)) {
    errors.push('Invalid language supportStatus');
  }
  if (!Object.values(TRANSLATION_PROVENANCE_STATUS).includes(model.defaultTranslationStatus)) {
    errors.push('Invalid defaultTranslationStatus');
  }
  if (!Array.isArray(model.fallbackChain) || model.fallbackChain.length === 0) {
    errors.push('Invalid fallbackChain');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAuthorityModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') return { valid: false, errors: ['Missing authority model'] };
  if (typeof model.authorityId !== 'string' || !model.authorityId.trim()) errors.push('Missing authorityId');
  if (typeof model.name !== 'string' || !model.name.trim()) errors.push('Missing authority name');
  if (!Object.values(RULE_LAYERS).includes(model.jurisdictionScope)) {
    errors.push('Invalid jurisdictionScope');
  }
  if (!safeHttpUrl(model.portalUrl)) errors.push('Invalid or unsafe canonical portalUrl');
  if (typeof model.disclaimer !== 'string' || !model.disclaimer.trim()) errors.push('Missing authority disclaimer');
  return { valid: errors.length === 0, errors };
}

export function validateSourceModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') return { valid: false, errors: ['Missing source model'] };
  if (typeof model.sourceId !== 'string' || !model.sourceId.trim()) errors.push('Missing sourceId');
  if (typeof model.title !== 'string' || !model.title.trim()) errors.push('Missing source title');
  if (typeof model.issuingAuthority !== 'string' || !model.issuingAuthority.trim()) {
    errors.push('Missing issuingAuthority');
  }
  if (!Object.values(RULE_LAYERS).includes(model.jurisdictionScope)) errors.push('Invalid jurisdictionScope');
  if (!parseDateToUtcMs(model.effectiveDate)) errors.push('Invalid effectiveDate');
  if (!parseDateToUtcMs(model.lastVerifiedAt)) errors.push('Invalid lastVerifiedAt');
  if (!safeHttpUrl(model.canonicalUrl)) errors.push('Invalid canonicalUrl');
  if (!Array.isArray(model.versionHistory)) errors.push('Missing versionHistory');
  if (!Array.isArray(model.reviewerNotes)) errors.push('Missing reviewerNotes');
  return { valid: errors.length === 0, errors };
}

export function createDefaultConsentModel(actorScope = 'guest') {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentId: null,
    actorScope: String(actorScope || 'guest'),
    storageConsentGranted: false,
    shareOptIn: false,
    retentionDays: DEFAULT_RETENTION_DAYS,
    grantedAt: null,
    expiresAt: null,
    revokedAt: null,
    status: CONSENT_STATUS.NOT_GRANTED,
  };
}

export function evaluateConsentStatus(consent, referenceIso = new Date().toISOString()) {
  if (!consent || typeof consent !== 'object') {
    return {
      status: CONSENT_STATUS.NOT_GRANTED,
      isStorageActive: false,
      isSharingAllowed: false,
      isExpired: false,
    };
  }
  if (consent.revokedAt || consent.status === CONSENT_STATUS.REVOKED) {
    return {
      status: CONSENT_STATUS.REVOKED,
      isStorageActive: false,
      isSharingAllowed: false,
      isExpired: false,
    };
  }
  if (!consent.storageConsentGranted) {
    return {
      status: CONSENT_STATUS.NOT_GRANTED,
      isStorageActive: false,
      isSharingAllowed: false,
      isExpired: false,
    };
  }
  const refMs = parseDateToUtcMs(referenceIso);
  const expMs = parseDateToUtcMs(consent.expiresAt);
  if (expMs !== null && refMs !== null && refMs > expMs) {
    return {
      status: CONSENT_STATUS.EXPIRED,
      isStorageActive: false,
      isSharingAllowed: false,
      isExpired: true,
    };
  }
  return {
    status: CONSENT_STATUS.ACTIVE,
    isStorageActive: true,
    isSharingAllowed: Boolean(consent.shareOptIn),
    isExpired: false,
  };
}

export function validateConsentModel(model, referenceIso = new Date().toISOString()) {
  const errors = [];
  if (!model || typeof model !== 'object') return { valid: false, errors: ['Missing consent model'] };
  if (typeof model.actorScope !== 'string' || !model.actorScope.trim()) errors.push('Missing actorScope');
  if (typeof model.storageConsentGranted !== 'boolean') errors.push('storageConsentGranted must be boolean');
  if (typeof model.shareOptIn !== 'boolean') errors.push('shareOptIn must be boolean');
  if (!ALLOWED_RETENTION_DAYS.includes(Number(model.retentionDays))) errors.push('Invalid retentionDays');
  if (!Object.values(CONSENT_STATUS).includes(model.status)) errors.push('Invalid consent status');
  const pii = validateNoCredentialsOrSensitiveData(model);
  if (!pii.safe) errors.push(`Sensitive data in consent model: ${pii.violations.join(',')}`);
  const evaluated = evaluateConsentStatus(model, referenceIso);
  if (model.shareOptIn && !model.storageConsentGranted) {
    errors.push('Sharing cannot be opted in without storage consent');
  }
  return { valid: errors.length === 0, errors, evaluated };
}

export function createUserControlledDataModel({
  actorScope = 'guest',
  countryCode = 'AE',
  languageCode = 'en',
  serviceCategory = SERVICE_CATEGORIES.WORK_MIGRATION,
  checklistProgress = {},
  prepNotes = [],
  shareGrants = [],
  retentionDays = DEFAULT_RETENTION_DAYS,
  now = new Date().toISOString(),
} = {}) {
  const validRetention = ALLOWED_RETENTION_DAYS.includes(Number(retentionDays))
    ? Number(retentionDays)
    : DEFAULT_RETENTION_DAYS;
  const nowMs = parseDateToUtcMs(now) ?? Date.now();
  const expiresAt = new Date(nowMs + validRetention * 24 * 60 * 60 * 1000).toISOString();

  return {
    schemaVersion: SCHEMA_VERSION,
    recordId: `ucd-${Math.abs(nowMs).toString(36)}`,
    actorScope: String(actorScope || 'guest'),
    countryCode: String(countryCode || 'AE').toUpperCase(),
    languageCode: String(languageCode || 'en').toLowerCase(),
    serviceCategory: Object.values(SERVICE_CATEGORIES).includes(serviceCategory)
      ? serviceCategory
      : SERVICE_CATEGORIES.WORK_MIGRATION,
    checklistProgress:
      checklistProgress && typeof checklistProgress === 'object' ? { ...checklistProgress } : {},
    prepNotes: Array.isArray(prepNotes) ? prepNotes.slice(0, 5) : [],
    shareGrants: Array.isArray(shareGrants) ? [...shareGrants] : [],
    retentionDays: validRetention,
    createdAt: new Date(nowMs).toISOString(),
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt,
  };
}

export function validateUserControlledDataModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['Missing user-controlled data model'] };
  }
  if (typeof model.countryCode !== 'string' || !/^[A-Z]{2}$/.test(model.countryCode)) {
    errors.push('Invalid countryCode');
  }
  if (typeof model.languageCode !== 'string' || !/^[a-z]{2,5}$/.test(model.languageCode)) {
    errors.push('Invalid languageCode');
  }
  if (!Object.values(SERVICE_CATEGORIES).includes(model.serviceCategory)) {
    errors.push('Invalid serviceCategory');
  }
  if (!ALLOWED_RETENTION_DAYS.includes(Number(model.retentionDays))) {
    errors.push('Invalid retentionDays');
  }
  if (!parseDateToUtcMs(model.expiresAt)) {
    errors.push('Invalid expiresAt');
  }
  const pii = validateNoCredentialsOrSensitiveData(model);
  if (!pii.safe) {
    errors.push(`Prohibited sensitive data detected: ${pii.violations.join(',')}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkflowStateModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') return { valid: false, errors: ['Missing workflow state model'] };
  if (!Object.values(WORKFLOW_STATES).includes(model.state)) errors.push('Invalid workflow state');
  if (typeof model.selectedCountry !== 'string') errors.push('Missing selectedCountry');
  if (typeof model.selectedLanguage !== 'string') errors.push('Missing selectedLanguage');
  if (!Object.values(SERVICE_CATEGORIES).includes(model.selectedServiceCategory)) {
    errors.push('Invalid selectedServiceCategory');
  }
  if (typeof model.lowBandwidthMode !== 'boolean') errors.push('lowBandwidthMode must be boolean');
  if (typeof model.plainLanguageMode !== 'boolean') errors.push('plainLanguageMode must be boolean');
  if (!Array.isArray(model.warnings)) errors.push('warnings must be an array');
  return { valid: errors.length === 0, errors };
}

/* -------------------------------------------------------------------------- */
/* Source Freshness Monitoring, Version History & Conflict Detection           */
/* -------------------------------------------------------------------------- */

export function detectSourceConflicts(sourcesMap = SOURCE_MODELS) {
  const conflicts = new Map();
  const list = Array.isArray(sourcesMap) ? sourcesMap : Object.values(sourcesMap || {});
  for (const src of list) {
    const ids = new Set(Array.isArray(src.conflictsWith) ? src.conflictsWith : []);
    if (ids.size > 0 || src.verificationStatus === 'CONFLICTING') {
      conflicts.set(src.sourceId, Array.from(ids));
    }
  }
  return conflicts;
}

export function evaluateSourceFreshness(
  source,
  { referenceDate = DEFAULT_REFERENCE_DATE, allSources = SOURCE_MODELS } = {}
) {
  if (!source || typeof source !== 'object') {
    return {
      sourceId: null,
      freshnessStatus: FRESHNESS_STATUS.UNKNOWN,
      canExposeActionableNumbers: false,
      humanVerificationRequired: true,
      hasConflict: false,
      isStale: true,
      isExpired: false,
      isStaleLink: true,
      verificationAgeDays: null,
      safeUrl: null,
      warningReasons: ['Source record is missing'],
      version: null,
      versionHistory: [],
      reviewerNotes: [],
    };
  }

  const warningReasons = [];
  const safeUrl = safeHttpUrl(source.canonicalUrl);
  const staleThreshold = Number(source.staleAfterDays) || DEFAULT_STALE_AFTER_DAYS;
  const verificationAgeDays = getVerificationAgeDays(source.lastVerifiedAt, referenceDate);
  const refMs = parseDateToUtcMs(referenceDate);
  const expiresMs = parseDateToUtcMs(source.expiresAt);
  const effectiveMs = parseDateToUtcMs(source.effectiveDate);

  const isExpired = expiresMs !== null && refMs !== null && refMs > expiresMs;
  const isFutureEffective = effectiveMs !== null && refMs !== null && effectiveMs > refMs;
  const isStale =
    source.verificationStatus === 'STALE' ||
    verificationAgeDays === null ||
    verificationAgeDays > staleThreshold;
  const isExpiringSoon =
    !isStale &&
    !isExpired &&
    verificationAgeDays !== null &&
    verificationAgeDays >= Math.min(EXPIRING_SOON_DAYS, staleThreshold - 15);
  const isStaleLink =
    !safeUrl ||
    source.linkHealth === LINK_HEALTH_STATUS.STALE_LINK ||
    source.linkHealth === LINK_HEALTH_STATUS.UNREACHABLE ||
    source.linkHealth === LINK_HEALTH_STATUS.UNKNOWN;

  const conflictMap = detectSourceConflicts(allSources);
  const conflictingIds = conflictMap.get(source.sourceId) || [];
  const hasConflict =
    source.verificationStatus === 'CONFLICTING' || conflictingIds.length > 0;

  if (!safeUrl) warningReasons.push('Missing or invalid canonical official URL');
  if (!source.effectiveDate) warningReasons.push('Missing effective date');
  if (!source.lastVerifiedAt) warningReasons.push('Missing last-verified date');
  if (isFutureEffective) warningReasons.push(`Rule is not yet effective until ${source.effectiveDate}`);
  if (isExpired) warningReasons.push(`Source verification window expired on ${source.expiresAt}`);
  if (isStale && source.lastVerifiedAt) {
    warningReasons.push(
      `Verification age (${verificationAgeDays} days) exceeds ${staleThreshold}-day freshness window`
    );
  }
  if (isExpiringSoon) {
    warningReasons.push(
      `Approaching ${staleThreshold}-day review threshold (${verificationAgeDays} days since last verification)`
    );
  }
  if (isStaleLink) {
    warningReasons.push(`Official link health is ${source.linkHealth || LINK_HEALTH_STATUS.UNKNOWN}`);
  }
  if (hasConflict) {
    warningReasons.push(
      conflictingIds.length > 0
        ? `Conflicting source citations detected (${conflictingIds.join(', ')})`
        : 'Conflicting source citations detected'
    );
  }

  let freshnessStatus = FRESHNESS_STATUS.FRESH;
  if (isExpired) freshnessStatus = FRESHNESS_STATUS.EXPIRED;
  else if (isStale) freshnessStatus = FRESHNESS_STATUS.STALE;
  else if (isExpiringSoon) freshnessStatus = FRESHNESS_STATUS.EXPIRING_SOON;

  const humanVerificationRequired =
    isExpired || isStale || isStaleLink || hasConflict || isFutureEffective || !safeUrl;

  const canExposeActionableNumbers = !humanVerificationRequired;

  return {
    sourceId: source.sourceId,
    freshnessStatus,
    canExposeActionableNumbers,
    humanVerificationRequired,
    hasConflict,
    conflictingSourceIds: conflictingIds,
    isStale,
    isExpired,
    isStaleLink,
    verificationAgeDays,
    safeUrl,
    warningReasons,
    version: source.version || '1.0',
    versionHistory: Array.isArray(source.versionHistory) ? source.versionHistory : [],
    reviewerNotes: Array.isArray(source.reviewerNotes) ? source.reviewerNotes : [],
  };
}

export function getSourceVersionHistory(sourceId, sourcesMap = SOURCE_MODELS) {
  const source = sourcesMap?.[sourceId];
  if (!source) return null;
  return {
    sourceId: source.sourceId,
    title: source.title,
    currentVersion: source.version,
    lastVerifiedAt: source.lastVerifiedAt,
    versionHistory: Array.isArray(source.versionHistory) ? [...source.versionHistory] : [],
    reviewerNotes: Array.isArray(source.reviewerNotes) ? [...source.reviewerNotes] : [],
  };
}

/* -------------------------------------------------------------------------- */
/* Translation Resolution, Transliteration, Audio Script & Legal Preservation */
/* -------------------------------------------------------------------------- */

export function resolveTranslation(
  translationsMap,
  requestedLang = 'en',
  { approvedOverlays = {} } = {}
) {
  const langCode = String(requestedLang || 'en').trim().toLowerCase();
  const langModel = LANGUAGE_MODELS[langCode];
  const isLanguageSupported =
    Boolean(langModel) && langModel.supportStatus !== LANGUAGE_SUPPORT_STATUS.UNSUPPORTED;

  if (!translationsMap || typeof translationsMap !== 'object') {
    return {
      requestedLanguage: langCode,
      resolvedLanguage: 'en',
      translationStatus: TRANSLATION_PROVENANCE_STATUS.MISSING,
      fallbackUsed: true,
      humanReviewRequired: true,
      disclosure: 'Translation record missing.',
      entry: null,
      canonicalEnglish: null,
    };
  }

  const canonicalEnglish = translationsMap.en || null;
  const overlayEntry = approvedOverlays?.[langCode];
  const candidate = overlayEntry || (isLanguageSupported ? translationsMap[langCode] : null);

  if (candidate) {
    const status =
      overlayEntry?.translationStatus ||
      candidate.translationStatus ||
      TRANSLATION_PROVENANCE_STATUS.REVIEWED;
    const needsReview = status === TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW;
    return {
      requestedLanguage: langCode,
      resolvedLanguage: langCode,
      translationStatus: status,
      fallbackUsed: false,
      humanReviewRequired: needsReview,
      disclosure: needsReview
        ? `Machine-translated draft (${langModel?.name || langCode}) — marked for human review; verify canonical English legal meaning below.`
        : null,
      entry: candidate,
      canonicalEnglish,
    };
  }

  return {
    requestedLanguage: langCode,
    resolvedLanguage: 'en',
    translationStatus: canonicalEnglish
      ? TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK
      : TRANSLATION_PROVENANCE_STATUS.MISSING,
    fallbackUsed: true,
    humanReviewRequired: true,
    disclosure: isLanguageSupported
      ? `No reviewed translation available yet in ${langModel?.name || langCode}; showing verified English source text.`
      : `Language "${langCode}" is not currently supported; falling back safely to verified English source text.`,
    entry: canonicalEnglish,
    canonicalEnglish,
  };
}

export function buildAudioSummaryScript({
  country,
  languageCode,
  rulesByLayer,
  safetyWarnings,
  lowBandwidthMode = false,
}) {
  const segments = [];
  segments.push(
    `Disclaimer: Informational guidance only for ${country?.name || 'overseas services'}. This tool never submits applications or replaces official government portals.`
  );

  const orderedLayers = [
    ...(rulesByLayer?.[RULE_LAYERS.INDIAN_AUTHORITY] || []),
    ...(rulesByLayer?.[RULE_LAYERS.DESTINATION_GOVERNMENT] || []),
    ...(rulesByLayer?.[RULE_LAYERS.THIRD_PARTY_PROVIDER] || []),
  ];

  const maxRules = lowBandwidthMode ? 3 : orderedLayers.length;
  for (const rule of orderedLayers.slice(0, maxRules)) {
    if (rule.audioScript) segments.push(rule.audioScript);
    else if (rule.plainText) segments.push(`${rule.title}. ${rule.plainText}`);
  }

  for (const warn of (safetyWarnings || []).slice(0, lowBandwidthMode ? 1 : 2)) {
    if (warn.audioScript) segments.push(warn.audioScript);
  }

  const fullScript = segments.join(' ');
  const wordCount = fullScript.trim() ? fullScript.trim().split(/\s+/).length : 0;
  const estimatedReadSeconds = Math.max(5, Math.round((wordCount / 130) * 60));

  return {
    languageCode,
    segments,
    fullScript,
    wordCount,
    estimatedReadSeconds,
    speechApiSupported:
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof window.SpeechSynthesisUtterance !== 'undefined',
  };
}

/* -------------------------------------------------------------------------- */
/* Jurisdiction- & Language-Aware 3-Layer Routing Engine                      */
/* -------------------------------------------------------------------------- */

function projectRuleForAccess({
  rule,
  languageCode,
  plainLanguage,
  lowBandwidthMode,
  referenceDate,
  approvedOverlays,
}) {
  const source = SOURCE_MODELS[rule.sourceId] || null;
  const authority = AUTHORITY_MODELS[rule.authorityId] || null;
  const freshness = evaluateSourceFreshness(source, { referenceDate });
  const ruleOverlays = approvedOverlays?.[rule.ruleId] || {};
  const localized = resolveTranslation(rule.translations, languageCode, {
    approvedOverlays: ruleOverlays,
  });

  const entry = localized.entry || {};
  const displaySummary = plainLanguage
    ? entry.plainText || entry.title || ''
    : entry.plainText || entry.title || '';

  return {
    ruleId: rule.ruleId,
    layer: rule.layer,
    highImpact: Boolean(rule.highImpact),
    title: entry.title || 'Unavailable',
    plainText: displaySummary,
    transliteration: lowBandwidthMode ? entry.transliteration || '' : entry.transliteration || '',
    audioScript: entry.audioScript || '',
    legalTermPreserved: rule.legalTermPreserved,
    canonicalEnglishSummary: localized.canonicalEnglish?.plainText || '',
    translationProvenance: {
      requestedLanguage: localized.requestedLanguage,
      resolvedLanguage: localized.resolvedLanguage,
      status: localized.translationStatus,
      fallbackUsed: localized.fallbackUsed,
      humanReviewRequired: localized.humanReviewRequired,
      disclosure: localized.disclosure,
    },
    authority: authority
      ? {
          authorityId: authority.authorityId,
          name: authority.name,
          jurisdictionScope: authority.jurisdictionScope,
          officialRole: authority.officialRole,
          portalUrl: safeHttpUrl(authority.portalUrl),
          disclaimer: authority.disclaimer,
        }
      : {
          authorityId: null,
          name: 'UNKNOWN AUTHORITY',
          jurisdictionScope: rule.layer,
          officialRole: 'UNKNOWN',
          portalUrl: null,
          disclaimer: 'Verify directly on official government portal.',
        },
    source: source
      ? {
          sourceId: source.sourceId,
          title: source.title,
          issuingAuthority: source.issuingAuthority,
          effectiveDate: source.effectiveDate,
          lastVerifiedAt: source.lastVerifiedAt,
          expiresAt: source.expiresAt,
          canonicalUrl: freshness.safeUrl,
          linkHealth: source.linkHealth,
          version: freshness.version,
          versionHistory: lowBandwidthMode ? freshness.versionHistory.slice(0, 1) : freshness.versionHistory,
          reviewerNotes: lowBandwidthMode ? freshness.reviewerNotes.slice(0, 1) : freshness.reviewerNotes,
        }
      : null,
    freshness,
  };
}

export function routeInternationalService({
  countryCode = 'AE',
  languageCode = 'en',
  serviceCategory = SERVICE_CATEGORIES.WORK_MIGRATION,
  plainLanguage = true,
  lowBandwidthMode = false,
  isOnline = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
  searchQuery = '',
  store = null,
} = {}) {
  const normalizedCountry = String(countryCode || '').trim().toUpperCase();
  const normalizedLang = String(languageCode || 'en').trim().toLowerCase();
  const normalizedCat = Object.values(SERVICE_CATEGORIES).includes(serviceCategory)
    ? serviceCategory
    : SERVICE_CATEGORIES.WORK_MIGRATION;
  const query = String(searchQuery || '').trim().toLowerCase();

  const countryModel = COUNTRY_MODELS[normalizedCountry] || {
    countryCode: normalizedCountry || 'ZZ',
    name: normalizedCountry ? `Unknown Destination (${normalizedCountry})` : 'Unknown Destination',
    regionGroup: 'Unmapped Corridor',
    supportStatus: COUNTRY_SUPPORT_STATUS.UNKNOWN,
    ecrApplicable: false,
    supportedCategories: [],
    portalDisclaimer:
      'Country corridor is unrecognized or unverified. Only general Indian MEA baseline guidance is displayed; do not infer destination visa rules.',
  };

  const langModel = LANGUAGE_MODELS[normalizedLang] || {
    code: normalizedLang || 'unknown',
    name: normalizedLang ? `Unsupported (${normalizedLang})` : 'Unknown Language',
    nativeName: normalizedLang || 'Unknown',
    script: 'Unknown',
    direction: 'ltr',
    transliterationSupport: false,
    supportStatus: LANGUAGE_SUPPORT_STATUS.UNSUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK,
    fallbackChain: ['en'],
    reviewSummary: 'Unsupported language; falling back safely to English.',
  };

  const isCountryUnsupportedOrUnknown =
    countryModel.supportStatus === COUNTRY_SUPPORT_STATUS.UNSUPPORTED ||
    countryModel.supportStatus === COUNTRY_SUPPORT_STATUS.UNKNOWN;
  const isLanguageUnsupported = langModel.supportStatus === LANGUAGE_SUPPORT_STATUS.UNSUPPORTED;
  const isLanguageReviewPending =
    langModel.supportStatus === LANGUAGE_SUPPORT_STATUS.LIMITED_REVIEW_PENDING;

  const approvedOverlays = store ? store.getApprovedTranslationOverlays() : {};

  // Select matching rules by country + category
  const matchedRawRules = INTERNATIONAL_RULE_ITEMS.filter((item) => {
    const categoryMatch = item.categories.includes(normalizedCat);
    if (!categoryMatch) return false;
    if (isCountryUnsupportedOrUnknown) {
      // STRICT NON-INFERENCE: Only Indian baseline rules are returned for unsupported/unknown countries
      return item.layer === RULE_LAYERS.INDIAN_AUTHORITY;
    }
    return item.countryCodes.includes(normalizedCountry);
  });

  const projectedRules = matchedRawRules.map((rule) =>
    projectRuleForAccess({
      rule,
      languageCode: normalizedLang,
      plainLanguage,
      lowBandwidthMode,
      referenceDate,
      approvedOverlays,
    })
  );

  const filteredRules = query
    ? projectedRules.filter((r) => {
        const hay = `${r.title} ${r.plainText} ${r.transliteration} ${r.legalTermPreserved}`.toLowerCase();
        return hay.includes(query);
      })
    : projectedRules;

  const rulesByLayer = {
    [RULE_LAYERS.INDIAN_AUTHORITY]: filteredRules.filter(
      (r) => r.layer === RULE_LAYERS.INDIAN_AUTHORITY
    ),
    [RULE_LAYERS.DESTINATION_GOVERNMENT]: filteredRules.filter(
      (r) => r.layer === RULE_LAYERS.DESTINATION_GOVERNMENT
    ),
    [RULE_LAYERS.THIRD_PARTY_PROVIDER]: filteredRules.filter(
      (r) => r.layer === RULE_LAYERS.THIRD_PARTY_PROVIDER
    ),
  };

  const hasConflictingSources = filteredRules.some((r) => r.freshness.hasConflict);
  const hasStaleContent = filteredRules.some(
    (r) => r.freshness.isStale || r.freshness.isExpired || r.freshness.isStaleLink
  );
  const hasMachineTranslatedPending =
    isLanguageReviewPending ||
    filteredRules.some((r) => r.translationProvenance.humanReviewRequired);

  const warnings = [];
  if (!isOnline) {
    warnings.push({
      code: 'OFFLINE_MODE',
      severity: 'INFO',
      message: 'Offline mode active: using embedded verified guidance and local consent-gated storage.',
    });
  }
  if (isCountryUnsupportedOrUnknown) {
    warnings.push({
      code: 'UNSUPPORTED_COUNTRY',
      severity: 'WARNING',
      message: `Destination rules for "${countryModel.name}" are UNSUPPORTED or UNKNOWN. Only Indian MEA baseline guidance is displayed; verify foreign entry rules on the destination embassy portal.`,
    });
  }
  if (isLanguageUnsupported) {
    warnings.push({
      code: 'UNSUPPORTED_LANGUAGE',
      severity: 'WARNING',
      message: `Language "${normalizedLang}" is not supported; displaying verified English text instead of unverified machine output.`,
    });
  } else if (hasMachineTranslatedPending) {
    warnings.push({
      code: 'MACHINE_TRANSLATED_NEEDS_REVIEW',
      severity: 'WARNING',
      message:
        'Some translated text in this view is machine-translated and marked for human review. Canonical English legal terms are shown alongside to preserve legal meaning.',
    });
  }
  if (hasConflictingSources) {
    warnings.push({
      code: 'CONFLICTING_SOURCES',
      severity: 'ERROR',
      message:
        'Conflicting official or procedural sources detected for this corridor. Actionable fee and deadline inferences are withheld pending human review.',
    });
  }
  if (hasStaleContent) {
    warnings.push({
      code: 'STALE_CONTENT',
      severity: 'WARNING',
      message:
        'One or more cited sources have exceeded the 90-day verification window or show stale links. Verify latest requirements on the official portal.',
    });
  }

  let workflowState = WORKFLOW_STATES.READY;
  if (filteredRules.length === 0) workflowState = WORKFLOW_STATES.EMPTY;
  else if (hasConflictingSources) workflowState = WORKFLOW_STATES.CONFLICTING_SOURCES;
  else if (isCountryUnsupportedOrUnknown) workflowState = WORKFLOW_STATES.UNSUPPORTED_COUNTRY;
  else if (isLanguageUnsupported) workflowState = WORKFLOW_STATES.UNSUPPORTED_LANGUAGE;
  else if (hasStaleContent) workflowState = WORKFLOW_STATES.STALE_CONTENT;
  else if (!isOnline) workflowState = WORKFLOW_STATES.OFFLINE_CACHED;

  const safetyWarnings = SAFETY_WARNINGS_DATA.map((item) => {
    const localized = resolveTranslation(item.translations, normalizedLang);
    return {
      id: item.id,
      severity: item.severity,
      legalTermPreserved: item.legalTermPreserved,
      title: localized.entry?.title || '',
      message: localized.entry?.message || '',
      transliteration: localized.entry?.transliteration || '',
      audioScript: localized.entry?.audioScript || '',
      translationProvenance: {
        status: localized.translationStatus,
        fallbackUsed: localized.fallbackUsed,
        humanReviewRequired: localized.humanReviewRequired,
        disclosure: localized.disclosure,
      },
    };
  });

  const glossaryItems = INTERNATIONAL_GLOSSARY.map((item) => {
    const localized = resolveTranslation(item.translations, normalizedLang);
    const source = SOURCE_MODELS[item.sourceId] || null;
    const freshness = evaluateSourceFreshness(source, { referenceDate });
    return {
      termId: item.termId,
      legalTermPreserved: item.legalTermPreserved,
      term: localized.entry?.term || '',
      plainExplanation: localized.entry?.plainExplanation || '',
      transliteration: localized.entry?.transliteration || '',
      canonicalEnglishTerm: localized.canonicalEnglish?.term || '',
      translationProvenance: {
        status: localized.translationStatus,
        fallbackUsed: localized.fallbackUsed,
        humanReviewRequired: localized.humanReviewRequired,
        disclosure: localized.disclosure,
      },
      source: source
        ? {
            sourceId: source.sourceId,
            issuingAuthority: source.issuingAuthority,
            lastVerifiedAt: source.lastVerifiedAt,
            canonicalUrl: freshness.safeUrl,
          }
        : null,
    };
  }).filter((item) => {
    if (!query) return true;
    return `${item.term} ${item.plainExplanation} ${item.transliteration} ${item.legalTermPreserved}`
      .toLowerCase()
      .includes(query);
  });

  const checklistItems = (CHECKLIST_TEMPLATES[normalizedCat] || []).map((item) => {
    const localized = resolveTranslation(item.translations, normalizedLang);
    return {
      itemId: item.itemId,
      category: item.category,
      layer: item.layer,
      legalTermPreserved: item.legalTermPreserved,
      label: localized.entry?.label || '',
      transliteration: localized.entry?.transliteration || '',
      translationProvenance: {
        status: localized.translationStatus,
        fallbackUsed: localized.fallbackUsed,
        humanReviewRequired: localized.humanReviewRequired,
      },
    };
  });

  const categoryTranslations = SERVICE_CATEGORY_LABELS[normalizedCat] || {};
  const categoryLocalized = resolveTranslation(categoryTranslations, normalizedLang);

  const audioSummary = buildAudioSummaryScript({
    country: countryModel,
    languageCode: normalizedLang,
    rulesByLayer,
    safetyWarnings,
    lowBandwidthMode,
  });

  const uiLangKey = UI_COPY[normalizedLang] ? normalizedLang : 'en';
  const uiCopy = UI_COPY[uiLangKey];

  const serializedPreview = JSON.stringify({
    rulesByLayer,
    checklistItems,
    safetyWarnings,
    glossaryItems: lowBandwidthMode ? glossaryItems.slice(0, 2) : glossaryItems,
  });
  const estimatedPayloadKb = Number((serializedPreview.length / 1024).toFixed(2));

  const workflowModel = {
    state: workflowState,
    selectedCountry: countryModel.countryCode,
    selectedLanguage: langModel.code,
    selectedServiceCategory: normalizedCat,
    activeViewMode: lowBandwidthMode ? 'LOW_BANDWIDTH_TEXT_FIRST' : 'STANDARD',
    lowBandwidthMode: Boolean(lowBandwidthMode),
    plainLanguageMode: Boolean(plainLanguage),
    humanReviewRequired:
      hasConflictingSources || hasStaleContent || hasMachineTranslatedPending || isCountryUnsupportedOrUnknown,
    warnings,
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    authoritativeBoundaryNotice: AUTHORITATIVE_BOUNDARY_NOTICE,
    privacyMinimisationNotice: PRIVACY_MINIMISATION_NOTICE,
    referenceDate,
    isOnline: Boolean(isOnline),
    country: countryModel,
    language: langModel,
    serviceCategory: {
      code: normalizedCat,
      title: categoryLocalized.entry?.title || normalizedCat,
      plain: categoryLocalized.entry?.plain || '',
      transliteration: categoryLocalized.entry?.transliteration || '',
      translationStatus: categoryLocalized.translationStatus,
    },
    uiCopy,
    workflow: workflowModel,
    layers: rulesByLayer,
    allMatchedRules: filteredRules,
    safetyWarnings,
    glossaryItems,
    checklistItems,
    audioSummary,
    hasConflictingSources,
    hasStaleContent,
    hasMachineTranslatedPending,
    estimatedPayloadKb,
    publicUrlQuery: buildPublicShareUrlQueryString({
      country: countryModel.countryCode,
      lang: langModel.code,
      cat: normalizedCat,
      lowBw: lowBandwidthMode,
      plain: plainLanguage,
    }),
  };
}

export function safeRouteInternationalService(options = {}) {
  try {
    return routeInternationalService(options);
  } catch {
    return {
      schemaVersion: SCHEMA_VERSION,
      authoritativeBoundaryNotice: AUTHORITATIVE_BOUNDARY_NOTICE,
      privacyMinimisationNotice: PRIVACY_MINIMISATION_NOTICE,
      workflow: {
        state: WORKFLOW_STATES.ERROR,
        selectedCountry: 'UNKNOWN',
        selectedLanguage: 'en',
        selectedServiceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
        lowBandwidthMode: true,
        plainLanguageMode: true,
        humanReviewRequired: true,
        warnings: [
          {
            code: 'ROUTING_ERROR',
            severity: 'ERROR',
            message: 'Unable to resolve guidance for the requested parameters. Reset to defaults to recover safely.',
          },
        ],
      },
      layers: {
        [RULE_LAYERS.INDIAN_AUTHORITY]: [],
        [RULE_LAYERS.DESTINATION_GOVERNMENT]: [],
        [RULE_LAYERS.THIRD_PARTY_PROVIDER]: [],
      },
      allMatchedRules: [],
      safetyWarnings: [],
      glossaryItems: [],
      checklistItems: [],
      audioSummary: { segments: [], fullScript: '', wordCount: 0, estimatedReadSeconds: 0, speechApiSupported: false },
      uiCopy: UI_COPY.en,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Opt-in Sharing, Access Expiry, Revocation, Print & Minimised Export        */
/* -------------------------------------------------------------------------- */

function generateRandomToken(prefix = 'shr') {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(8);
    globalThis.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${hex}`;
  }
  const fallback = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${fallback}`;
}

export function createShareGrant({
  consent,
  userData,
  label = 'Trusted family helper checklist',
  scope = SHARE_SCOPES.CHECKLIST_ONLY,
  ttlHours = 24,
  now = new Date().toISOString(),
} = {}) {
  const consentEval = evaluateConsentStatus(consent, now);
  if (!consentEval.isStorageActive || !consentEval.isSharingAllowed) {
    return {
      created: false,
      reason: 'share_opt_in_and_storage_consent_required',
      grant: null,
    };
  }

  const piiCheck = validateNoCredentialsOrSensitiveData({ label });
  if (!piiCheck.safe) {
    return {
      created: false,
      reason: `prohibited_sensitive_data:${piiCheck.violations.join(',')}`,
      grant: null,
    };
  }

  const validScope = Object.values(SHARE_SCOPES).includes(scope)
    ? scope
    : SHARE_SCOPES.CHECKLIST_ONLY;
  const boundedHours = Math.min(Math.max(Number(ttlHours) || 24, 1), 168);
  const nowMs = parseDateToUtcMs(now) ?? Date.now();
  const expiresAt = new Date(nowMs + boundedHours * 60 * 60 * 1000).toISOString();

  // Minimised share projection: NEVER includes private prepNotes or actorScope.
  const minimisedSnapshot = {
    countryCode: userData?.countryCode || 'AE',
    languageCode: userData?.languageCode || 'en',
    serviceCategory: userData?.serviceCategory || SERVICE_CATEGORIES.WORK_MIGRATION,
    completedItemIds: Object.entries(userData?.checklistProgress || {})
      .filter(([, checked]) => Boolean(checked))
      .map(([itemId]) => itemId),
  };

  const grant = {
    grantId: generateRandomToken('grant'),
    shareToken: generateRandomToken('chs_share'),
    label: String(label || 'Shared checklist').trim().slice(0, 80),
    scope: validScope,
    status: SHARE_GRANT_STATUS.ACTIVE,
    createdAt: new Date(nowMs).toISOString(),
    expiresAt,
    revokedAt: null,
    minimisedSnapshot,
  };

  return {
    created: true,
    reason: null,
    grant,
  };
}

export function evaluateShareGrantAccess(grant, now = new Date().toISOString()) {
  if (!grant || typeof grant !== 'object') {
    return { active: false, status: SHARE_GRANT_STATUS.REVOKED, reason: 'missing_grant' };
  }
  if (grant.revokedAt || grant.status === SHARE_GRANT_STATUS.REVOKED) {
    return { active: false, status: SHARE_GRANT_STATUS.REVOKED, reason: 'revoked_by_user' };
  }
  const nowMs = parseDateToUtcMs(now);
  const expMs = parseDateToUtcMs(grant.expiresAt);
  if (expMs !== null && nowMs !== null && nowMs > expMs) {
    return { active: false, status: SHARE_GRANT_STATUS.EXPIRED, reason: 'access_expired' };
  }
  return { active: true, status: SHARE_GRANT_STATUS.ACTIVE, reason: null };
}

export function revokeShareGrant(grants = [], grantId, now = new Date().toISOString()) {
  const revokedAt = parseDateToUtcMs(now) ? new Date(parseDateToUtcMs(now)).toISOString() : new Date().toISOString();
  let revokedCount = 0;
  const nextGrants = (Array.isArray(grants) ? grants : []).map((grant) => {
    if (grant.grantId === grantId && !grant.revokedAt) {
      revokedCount += 1;
      return {
        ...grant,
        status: SHARE_GRANT_STATUS.REVOKED,
        revokedAt,
      };
    }
    return grant;
  });
  return { nextGrants, revokedCount };
}

export function buildPrintableChecklistSummary({
  routedGuidance,
  checklistProgress = {},
  prepNotes = [],
  includeNotes = false,
  now = new Date().toISOString(),
}) {
  const piiCheck = validateNoCredentialsOrSensitiveData(prepNotes);
  const safeNotes = piiCheck.safe && includeNotes ? prepNotes : [];
  const checklistRows = (routedGuidance?.checklistItems || []).map((item) => ({
    itemId: item.itemId,
    layer: item.layer,
    label: item.label,
    transliteration: item.transliteration,
    legalTermPreserved: item.legalTermPreserved,
    completed: Boolean(checklistProgress?.[item.itemId]),
  }));

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: now,
    boundaryNotice: AUTHORITATIVE_BOUNDARY_NOTICE,
    country: routedGuidance?.country?.name || 'UNKNOWN',
    countryCode: routedGuidance?.country?.countryCode || 'UNKNOWN',
    language: routedGuidance?.language?.name || 'English',
    languageCode: routedGuidance?.language?.code || 'en',
    serviceCategory: routedGuidance?.serviceCategory?.title || '',
    workflowState: routedGuidance?.workflow?.state || WORKFLOW_STATES.READY,
    checklistRows,
    completedCount: checklistRows.filter((r) => r.completed).length,
    totalCount: checklistRows.length,
    officialCitations: (routedGuidance?.allMatchedRules || []).map((rule) => ({
      ruleId: rule.ruleId,
      layer: rule.layer,
      title: rule.title,
      authority: rule.authority?.name,
      effectiveDate: rule.source?.effectiveDate,
      lastVerifiedAt: rule.source?.lastVerifiedAt,
      canonicalUrl: rule.source?.canonicalUrl,
      freshnessStatus: rule.freshness?.freshnessStatus,
    })),
    safetyWarnings: (routedGuidance?.safetyWarnings || []).map((w) => ({
      id: w.id,
      title: w.title,
      message: w.message,
    })),
    minimisedPrepNotes: safeNotes.map((n) => ({
      id: n.id,
      text: n.text,
      createdAt: n.createdAt,
    })),
    excludedFromExport: includeNotes
      ? ['credentials', 'otps', 'idScans', 'actorId', 'shareTokens']
      : ['privateNotes', 'credentials', 'otps', 'idScans', 'actorId', 'shareTokens'],
  };
}

export function exportChecklistMarkdown(summary) {
  const lines = [
    `# International Services Checklist — ${summary.country} (${summary.language})`,
    '',
    `> ${summary.boundaryNotice}`,
    '',
    `- **Generated:** ${summary.generatedAt}`,
    `- **Service Category:** ${summary.serviceCategory}`,
    `- **Workflow State:** ${summary.workflowState}`,
    `- **Progress:** ${summary.completedCount}/${summary.totalCount} items completed`,
    '',
    '## Checklist Items',
    ...summary.checklistRows.map(
      (row) =>
        `- [${row.completed ? 'x' : ' '}] **${row.label}** (${row.layer}) — _${row.legalTermPreserved}_`
    ),
    '',
    '## Official Sources & Verification Dates',
    ...summary.officialCitations.map(
      (c) =>
        `- **${c.title}** | ${c.authority} | Effective: ${c.effectiveDate || 'UNKNOWN'} | Verified: ${c.lastVerifiedAt || 'UNKNOWN'} | Status: ${c.freshnessStatus} | URL: ${c.canonicalUrl || 'UNAVAILABLE'}`
    ),
    '',
    '## Safety Warnings',
    ...summary.safetyWarnings.map((w) => `- **${w.title}**: ${w.message}`),
  ];

  if (summary.minimisedPrepNotes.length > 0) {
    lines.push('', '## Non-Sensitive Preparation Notes');
    for (const note of summary.minimisedPrepNotes) {
      lines.push(`- ${note.text}`);
    }
  }

  return lines.join('\n');
}

export function exportChecklistJson(summary) {
  return JSON.stringify(summary, null, 2);
}

/* -------------------------------------------------------------------------- */
/* Human Translation & Source Freshness Review Queue Store                    */
/* -------------------------------------------------------------------------- */

export class InternationalServicesReviewStore {
  constructor(initialQueue = INITIAL_REVIEW_QUEUE_FIXTURES) {
    this.queue = initialQueue.map((item) => ({ ...item }));
    this.approvedTranslationOverlays = {};
    this.auditHistory = [];
  }

  listQueue({ status = null, itemType = null } = {}) {
    return this.queue
      .filter((item) => (!status || item.status === status) && (!itemType || item.itemType === itemType))
      .map((item) => ({ ...item }));
  }

  getApprovedTranslationOverlays() {
    return { ...this.approvedTranslationOverlays };
  }

  getAuditHistory() {
    return this.auditHistory.map((entry) => ({ ...entry }));
  }

  submitFlag({
    itemType = REVIEW_QUEUE_TYPES.TERMINOLOGY_ACCURACY,
    targetId,
    languageCode = 'en',
    countryCode = 'AE',
    summary,
    submittedByRole = 'citizen',
    now = new Date().toISOString(),
  }) {
    if (!targetId || !summary || !String(summary).trim()) {
      return { submitted: false, reason: 'missing_target_or_summary', item: null };
    }
    const pii = validateNoCredentialsOrSensitiveData({ summary });
    if (!pii.safe) {
      return { submitted: false, reason: `prohibited_sensitive_data:${pii.violations.join(',')}`, item: null };
    }

    const duplicate = this.queue.find(
      (q) =>
        q.status === REVIEW_QUEUE_STATUS.PENDING &&
        q.targetId === targetId &&
        q.languageCode === languageCode &&
        q.itemType === itemType
    );
    if (duplicate) {
      return { submitted: false, reason: 'duplicate_pending_review_item', item: { ...duplicate } };
    }

    const newItem = {
      reviewId: `rev-${this.queue.length + 1}-${Date.now().toString(36)}`,
      itemType: Object.values(REVIEW_QUEUE_TYPES).includes(itemType)
        ? itemType
        : REVIEW_QUEUE_TYPES.TERMINOLOGY_ACCURACY,
      targetId: String(targetId).trim(),
      languageCode: String(languageCode || 'en').toLowerCase(),
      countryCode: String(countryCode || 'AE').toUpperCase(),
      status: REVIEW_QUEUE_STATUS.PENDING,
      submittedByRole: String(submittedByRole || 'citizen'),
      submittedAt: now,
      summary: String(summary).trim(),
      reviewerNote: '',
      reviewedByRole: null,
      reviewedAt: null,
    };
    this.queue.unshift(newItem);
    this.auditHistory.unshift({
      auditId: `aud-${this.auditHistory.length + 1}`,
      action: 'REVIEW_FLAG_SUBMITTED',
      reviewId: newItem.reviewId,
      actorRole: newItem.submittedByRole,
      at: now,
    });
    return { submitted: true, reason: null, item: { ...newItem } };
  }

  resolveReviewItem({
    reviewId,
    decision = REVIEW_QUEUE_STATUS.APPROVED,
    reviewerRole = 'reviewer',
    reviewerNote,
    reviewedTranslation = null,
    now = new Date().toISOString(),
  }) {
    if (!ALLOWED_REVIEWER_ROLES.includes(String(reviewerRole || '').toLowerCase())) {
      return { resolved: false, reason: 'unauthorized_reviewer_role', item: null };
    }
    if (!reviewerNote || !String(reviewerNote).trim()) {
      return { resolved: false, reason: 'mandatory_reviewer_note_required', item: null };
    }
    const pii = validateNoCredentialsOrSensitiveData({ reviewerNote, reviewedTranslation });
    if (!pii.safe) {
      return {
        resolved: false,
        reason: `prohibited_sensitive_data:${pii.violations.join(',')}`,
        item: null,
      };
    }

    const idx = this.queue.findIndex((q) => q.reviewId === reviewId);
    if (idx === -1) return { resolved: false, reason: 'review_item_not_found', item: null };

    const validDecision = Object.values(REVIEW_QUEUE_STATUS).includes(decision)
      ? decision
      : REVIEW_QUEUE_STATUS.APPROVED;

    const updated = {
      ...this.queue[idx],
      status: validDecision,
      reviewerNote: String(reviewerNote).trim(),
      reviewedByRole: reviewerRole,
      reviewedAt: now,
    };
    this.queue[idx] = updated;

    if (
      validDecision === REVIEW_QUEUE_STATUS.APPROVED &&
      updated.itemType === REVIEW_QUEUE_TYPES.MACHINE_TRANSLATION_REVIEW &&
      reviewedTranslation &&
      typeof reviewedTranslation === 'object'
    ) {
      if (!this.approvedTranslationOverlays[updated.targetId]) {
        this.approvedTranslationOverlays[updated.targetId] = {};
      }
      this.approvedTranslationOverlays[updated.targetId][updated.languageCode] = {
        ...reviewedTranslation,
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
        reviewedByRole: reviewerRole,
        reviewedAt: now,
      };
    }

    this.auditHistory.unshift({
      auditId: `aud-${this.auditHistory.length + 1}`,
      action: `REVIEW_${validDecision}`,
      reviewId: updated.reviewId,
      actorRole: reviewerRole,
      at: now,
    });

    return { resolved: true, reason: null, item: { ...updated } };
  }
}

export const internationalServicesReviewStore = new InternationalServicesReviewStore();

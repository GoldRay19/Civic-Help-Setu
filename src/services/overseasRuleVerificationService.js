/**
 * Country-Specific Overseas Indian Service Rule Change and Source Verification Engine (#3962)
 *
 * Implements:
 * - Runtime-validated typed models: Country, Language, Authority, Source, Consent,
 *   UserControlledData, and WorkflowState.
 * - Strict 3-layer separation: Indian authority rules, destination-country rules,
 *   and third-party commercial provider policies.
 * - Deterministic rule version diff engine (ADDED/REMOVED/MODIFIED/UNCHANGED),
 *   saved-checklist impact mapping, and append-only historical version preservation.
 * - Source freshness monitoring, conflict detection, and stale-content suppression.
 * - Mandatory human review gate for high-impact rule changes + role-checked audit queue.
 * - Multilingual translation resolution with explicit machine-review and fallback notices.
 * - Zero-credential/zero-ID-scan validation, opt-in revocable sharing, sanitized URLs/logs,
 *   and printable/exportable summaries.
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
  EXPIRING_SOON_WINDOW_DAYS,
  FRESHNESS_STATUS,
  GLOSSARY_ITEMS,
  IMPACT_LEVELS,
  INITIAL_REVIEW_QUEUE_FIXTURES,
  LANGUAGE_MODELS,
  LANGUAGE_SUPPORT_STATUS,
  LINK_HEALTH_STATUS,
  MAX_NOTE_LENGTH,
  OVERSEAS_RULE_ITEMS,
  PRIVACY_MINIMISATION_NOTICE,
  RETROACTIVE_SAFEGUARD_NOTICE,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPES,
  REVIEWER_STATUSES,
  RULE_CHANGE_TYPES,
  RULE_LAYERS,
  SCHEMA_VERSION,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  SHARE_GRANT_STATUS,
  SHARE_SCOPES,
  SOURCE_REGISTRY,
  TRANSLATION_PROVENANCE_STATUS,
  UI_COPY,
  WORKFLOW_STATES,
} from '../data/overseasRuleVerificationData.js';

export { SCHEMA_VERSION };

export const ALLOWED_REVIEWER_ROLES = Object.freeze([
  'reviewer',
  'consular_reviewer',
  'policy_moderator',
  'admin',
]);

export const ALLOWED_SUBMITTER_ROLES = Object.freeze([
  'citizen',
  'reviewer',
  'consular_reviewer',
  'policy_moderator',
  'admin',
]);

const SAFE_URL_QUERY_KEYS = new Set(['country', 'lang', 'cat', 'lowBw', 'plain', 'tab']);

const PROHIBITED_DATA_PATTERNS = [
  { code: 'OTP_OR_PIN', regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|pin[\s_-]*code)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/i },
  { code: 'PASSWORD_OR_SECRET', regex: /\b(?:password|passcode|secret[\s_-]*key|portal[\s_-]*pin|login[\s_-]*pwd)\b(?:\s*(?:is|:|=|-))\s*\S+/i },
  { code: 'JWT_OR_BEARER', regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/i },
  { code: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { code: 'PASSPORT_NUMBER', regex: /(?:\b[A-Z][1-9]\d{6}\b|\b(?:passport|visa)\s*(?:no|number|#|is|:|=)?\s*(?:[A-Z]{1,2}\d{6,9}|\d{7,10})\b)/i },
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

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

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
    outStrings.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) collectStringsAndKeys(entry, outStrings, outKeys, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      outKeys.push(k);
      collectStringsAndKeys(v, outStrings, outKeys, depth + 1);
    }
  }
}

export function validateNoCredentialsOrSensitiveData(payload) {
  const strings = [];
  const keys = [];
  collectStringsAndKeys(payload, strings, keys);

  const violations = [];
  for (const key of keys) {
    const normalized = String(key).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (PROHIBITED_FIELD_NAMES.has(normalized)) {
      violations.push(`PROHIBITED_FIELD:${key}`);
    }
  }
  for (const str of strings) {
    for (const pattern of PROHIBITED_DATA_PATTERNS) {
      if (pattern.regex.test(str)) {
        violations.push(pattern.code);
      }
    }
  }
  const uniqueViolations = [...new Set(violations)];
  return {
    valid: uniqueViolations.length === 0,
    violations: uniqueViolations,
  };
}

export function sanitizePublicUrlParams(rawParams = {}) {
  const safe = {};
  if (!rawParams || typeof rawParams !== 'object') return safe;
  for (const [key, value] of Object.entries(rawParams)) {
    if (!SAFE_URL_QUERY_KEYS.has(key)) continue;
    const str = String(value ?? '').trim();
    if (!str) continue;
    if (key === 'country' && /^[A-Z]{2}$/.test(str)) safe.country = str;
    else if (key === 'lang' && /^[a-z]{2,5}$/.test(str)) safe.lang = str;
    else if (key === 'cat' && Object.values(SERVICE_CATEGORIES).includes(str)) safe.cat = str;
    else if (key === 'lowBw' && (str === '1' || str === 'true')) safe.lowBw = '1';
    else if (key === 'plain' && (str === '0' || str === '1' || str === 'true' || str === 'false')) {
      safe.plain = str === '0' || str === 'false' ? '0' : '1';
    } else if (key === 'tab' && ['registry', 'diffs', 'checklist', 'privacy', 'review'].includes(str)) {
      safe.tab = str;
    }
  }
  return safe;
}

export function buildPublicShareUrlQueryString(rawParams = {}) {
  const safe = sanitizePublicUrlParams(rawParams);
  const search = new URLSearchParams(safe);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function buildSafeAuditMetadata(event = {}) {
  return {
    action: String(event.action || 'VIEW').slice(0, 64),
    countryCode: /^[A-Z]{2}$/.test(String(event.countryCode || '')) ? String(event.countryCode) : 'UNKNOWN',
    languageCode: /^[a-z]{2,5}$/.test(String(event.languageCode || '')) ? String(event.languageCode) : 'en',
    serviceCategory: Object.values(SERVICE_CATEGORIES).includes(event.serviceCategory)
      ? event.serviceCategory
      : SERVICE_CATEGORIES.WORK_MIGRATION,
    workflowState: Object.values(WORKFLOW_STATES).includes(event.workflowState)
      ? event.workflowState
      : WORKFLOW_STATES.READY,
    itemCount: Number.isFinite(Number(event.itemCount)) ? Math.max(0, Number(event.itemCount)) : 0,
    timestamp: event.timestamp || new Date().toISOString(),
  };
}

export function parseDateToUtcMs(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00.000Z`);
    return Number.isNaN(ms) ? null : ms;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

export function calculateAgeDays(dateIso, referenceDate = DEFAULT_REFERENCE_DATE) {
  const targetMs = parseDateToUtcMs(dateIso);
  const refMs = parseDateToUtcMs(referenceDate);
  if (targetMs === null || refMs === null) return null;
  return Math.floor((refMs - targetMs) / (24 * 60 * 60 * 1000));
}

export function incrementSemver(version = '1.0.0', bump = 'minor') {
  const clean = String(version).replace(/-pending.*$/, '');
  const parts = clean.split('.').map((p) => parseInt(p, 10) || 0);
  while (parts.length < 3) parts.push(0);
  if (bump === 'major') return `${parts[0] + 1}.0.0`;
  if (bump === 'patch') return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  return `${parts[0]}.${parts[1] + 1}.0`;
}

export function validateCountryModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['CountryModel must be an object'] };
  }
  if (!/^[A-Z]{2}$/.test(String(model.code || ''))) errors.push('Invalid ISO-3166 alpha-2 code');
  if (!model.name || typeof model.name !== 'string') errors.push('Missing country name');
  if (!Object.values(COUNTRY_SUPPORT_STATUS).includes(model.supportStatus)) {
    errors.push('Invalid country supportStatus');
  }
  if (!Array.isArray(model.supportedCategories)) errors.push('supportedCategories must be an array');
  if (typeof model.ecrRequiredCountry !== 'boolean') errors.push('ecrRequiredCountry must be boolean');
  if (!model.portalDisclaimer || typeof model.portalDisclaimer !== 'string') {
    errors.push('portalDisclaimer is required');
  }
  return { valid: errors.length === 0, errors };
}

export function validateLanguageModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['LanguageModel must be an object'] };
  }
  if (!/^[a-z]{2,5}$/.test(String(model.code || ''))) errors.push('Invalid language code');
  if (!model.name || !model.nativeName) errors.push('Language name and nativeName are required');
  if (model.direction !== 'ltr' && model.direction !== 'rtl') errors.push('Invalid text direction');
  if (!Object.values(LANGUAGE_SUPPORT_STATUS).includes(model.supportStatus)) {
    errors.push('Invalid language supportStatus');
  }
  if (!Object.values(TRANSLATION_PROVENANCE_STATUS).includes(model.defaultTranslationStatus)) {
    errors.push('Invalid defaultTranslationStatus');
  }
  if (!Array.isArray(model.fallbackChain)) errors.push('fallbackChain must be an array');
  return { valid: errors.length === 0, errors };
}

export function validateAuthorityModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['AuthorityModel must be an object'] };
  }
  if (!model.id || !model.name) errors.push('Authority id and name are required');
  if (!Object.values(RULE_LAYERS).includes(model.layer)) errors.push('Invalid authority layer');
  if (!safeHttpUrl(model.canonicalUrl)) errors.push('Authority canonicalUrl must be valid HTTP(S)');
  if (!model.boundaryNotice) errors.push('Authority boundaryNotice is required');
  return { valid: errors.length === 0, errors };
}

export function validateSourceModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['SourceModel must be an object'] };
  }
  if (!model.id || !model.title) errors.push('Source id and title are required');
  if (!Object.values(RULE_LAYERS).includes(model.layer)) errors.push('Invalid source layer');
  if (!model.issuingAuthorityId) errors.push('issuingAuthorityId is required');
  if (!Object.values(IMPACT_LEVELS).includes(model.impactLevel)) errors.push('Invalid impactLevel');
  if (!Object.values(REVIEWER_STATUSES).includes(model.reviewerStatus)) errors.push('Invalid reviewerStatus');
  if (!safeHttpUrl(model.canonicalUrl)) errors.push('Source canonicalUrl must be valid HTTP(S)');
  if (parseDateToUtcMs(model.effectiveDate) === null) errors.push('Invalid effectiveDate');
  if (parseDateToUtcMs(model.lastCheckedAt) === null) errors.push('Invalid lastCheckedAt');
  if (parseDateToUtcMs(model.lastVerifiedAt) === null) errors.push('Invalid lastVerifiedAt');
  if (!Object.values(LINK_HEALTH_STATUS).includes(model.linkHealth)) errors.push('Invalid linkHealth');
  if (!model.version || typeof model.version !== 'string') errors.push('Version string is required');
  if (!Array.isArray(model.versionHistory) || model.versionHistory.length === 0) {
    errors.push('versionHistory must contain at least one historical snapshot');
  }
  if (!Array.isArray(model.reviewerNotes)) errors.push('reviewerNotes must be an array');
  if (!Array.isArray(model.conflictsWith)) errors.push('conflictsWith must be an array');
  return { valid: errors.length === 0, errors };
}

export function createDefaultConsentModel(actorScope = 'guest') {
  return {
    schemaVersion: SCHEMA_VERSION,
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
    return { status: CONSENT_STATUS.NOT_GRANTED, isActive: false, isExpired: false, isRevoked: false };
  }
  if (consent.status === CONSENT_STATUS.REVOKED || consent.revokedAt) {
    return { status: CONSENT_STATUS.REVOKED, isActive: false, isExpired: false, isRevoked: true };
  }
  if (!consent.storageConsentGranted) {
    return { status: CONSENT_STATUS.NOT_GRANTED, isActive: false, isExpired: false, isRevoked: false };
  }
  const refMs = parseDateToUtcMs(referenceIso) ?? Date.now();
  const expMs = parseDateToUtcMs(consent.expiresAt);
  if (expMs !== null && refMs >= expMs) {
    return { status: CONSENT_STATUS.EXPIRED, isActive: false, isExpired: true, isRevoked: false };
  }
  return { status: CONSENT_STATUS.ACTIVE, isActive: true, isExpired: false, isRevoked: false };
}

export function validateConsentModel(model, referenceIso = new Date().toISOString()) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['ConsentModel must be an object'], evaluatedStatus: CONSENT_STATUS.NOT_GRANTED };
  }
  if (typeof model.storageConsentGranted !== 'boolean') errors.push('storageConsentGranted must be boolean');
  if (typeof model.shareOptIn !== 'boolean') errors.push('shareOptIn must be boolean');
  if (!ALLOWED_RETENTION_DAYS.includes(Number(model.retentionDays))) {
    errors.push(`retentionDays must be one of ${ALLOWED_RETENTION_DAYS.join(', ')}`);
  }
  if (model.storageConsentGranted && !model.grantedAt) {
    errors.push('grantedAt required when storageConsentGranted is true');
  }
  if (model.storageConsentGranted && parseDateToUtcMs(model.expiresAt) === null) {
    errors.push('Valid expiresAt required when storageConsentGranted is true');
  }
  const evaluated = evaluateConsentStatus(model, referenceIso);
  return { valid: errors.length === 0, errors, evaluatedStatus: evaluated.status };
}

export function createUserControlledDataModel({
  countryCode = 'AE',
  languageCode = 'en',
  serviceCategory = SERVICE_CATEGORIES.WORK_MIGRATION,
  checklistProgress = {},
  acknowledgedDiffIds = [],
  watchedSourceIds = [],
  prepNotes = '',
  shareGrants = [],
  updatedAt = new Date().toISOString(),
  expiresAt = null,
} = {}) {
  const sanitizedChecklist = {};
  if (checklistProgress && typeof checklistProgress === 'object') {
    for (const [k, v] of Object.entries(checklistProgress)) {
      if (typeof v === 'boolean') sanitizedChecklist[String(k).slice(0, 64)] = v;
    }
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    countryCode: COUNTRY_MODELS[countryCode] ? countryCode : 'AE',
    languageCode: LANGUAGE_MODELS[languageCode] ? languageCode : 'en',
    serviceCategory: Object.values(SERVICE_CATEGORIES).includes(serviceCategory)
      ? serviceCategory
      : SERVICE_CATEGORIES.WORK_MIGRATION,
    checklistProgress: sanitizedChecklist,
    acknowledgedDiffIds: Array.isArray(acknowledgedDiffIds)
      ? [...new Set(acknowledgedDiffIds.map((id) => String(id).slice(0, 80)))]
      : [],
    watchedSourceIds: Array.isArray(watchedSourceIds)
      ? [...new Set(watchedSourceIds.map((id) => String(id).slice(0, 80)))]
      : [],
    prepNotes: String(prepNotes || '').slice(0, MAX_NOTE_LENGTH),
    shareGrants: Array.isArray(shareGrants) ? shareGrants : [],
    updatedAt,
    expiresAt,
  };
}

export function validateUserControlledDataModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['UserControlledDataModel must be an object'] };
  }
  if (!/^[A-Z]{2}$/.test(String(model.countryCode || ''))) errors.push('Invalid countryCode');
  if (!/^[a-z]{2,5}$/.test(String(model.languageCode || ''))) errors.push('Invalid languageCode');
  if (!Object.values(SERVICE_CATEGORIES).includes(model.serviceCategory)) errors.push('Invalid serviceCategory');
  if (String(model.prepNotes || '').length > MAX_NOTE_LENGTH) {
    errors.push(`prepNotes exceeds ${MAX_NOTE_LENGTH} characters`);
  }
  const safety = validateNoCredentialsOrSensitiveData(model);
  if (!safety.valid) {
    errors.push(`Prohibited sensitive data detected: ${safety.violations.join(', ')}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkflowStateModel(model) {
  const errors = [];
  if (!model || typeof model !== 'object') {
    return { valid: false, errors: ['WorkflowStateModel must be an object'] };
  }
  if (!Object.values(WORKFLOW_STATES).includes(model.state)) errors.push('Invalid workflow state');
  if (typeof model.isOnline !== 'boolean') errors.push('isOnline must be boolean');
  if (!model.statusBanner || typeof model.statusBanner !== 'string') {
    errors.push('statusBanner is required');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Computes deterministic structured diff between two rule snapshots.
 */
export function computeRuleSnapshotDiff(previousSnapshot = {}, currentSnapshot = {}) {
  const prev = previousSnapshot && typeof previousSnapshot === 'object' ? previousSnapshot : {};
  const curr = currentSnapshot && typeof currentSnapshot === 'object' ? currentSnapshot : {};
  const allKeys = [...new Set([...Object.keys(prev), ...Object.keys(curr)])].sort();

  const added = [];
  const removed = [];
  const modified = [];
  const unchanged = [];

  for (const key of allKeys) {
    const inPrev = Object.prototype.hasOwnProperty.call(prev, key);
    const inCurr = Object.prototype.hasOwnProperty.call(curr, key);
    if (!inPrev && inCurr) {
      added.push({ field: key, changeType: RULE_CHANGE_TYPES.ADDED, previousValue: null, currentValue: curr[key] });
    } else if (inPrev && !inCurr) {
      removed.push({ field: key, changeType: RULE_CHANGE_TYPES.REMOVED, previousValue: prev[key], currentValue: null });
    } else if (JSON.stringify(prev[key]) !== JSON.stringify(curr[key])) {
      modified.push({
        field: key,
        changeType: RULE_CHANGE_TYPES.MODIFIED,
        previousValue: prev[key],
        currentValue: curr[key],
      });
    } else {
      unchanged.push({ field: key, changeType: RULE_CHANGE_TYPES.UNCHANGED, value: curr[key] });
    }
  }

  return {
    added,
    removed,
    modified,
    unchanged,
    hasChanges: added.length > 0 || removed.length > 0 || modified.length > 0,
    summary: {
      addedCount: added.length,
      removedCount: removed.length,
      modifiedCount: modified.length,
      unchangedCount: unchanged.length,
    },
  };
}

/**
 * Returns immutable historical timeline + latest computed rule change diff for a source.
 */
export function getSourceVersionTimeline(sourceId, sourcesMap = SOURCE_REGISTRY) {
  const source = sourcesMap?.[sourceId];
  if (!source) return null;

  const history = (source.versionHistory || []).map((entry) => deepClone(entry));
  let latestDiff = null;
  let comparisonLabel = null;

  if (source.proposedChange && history.length > 0) {
    const baseline = history[history.length - 1];
    latestDiff = computeRuleSnapshotDiff(baseline.ruleSnapshot, source.proposedChange.proposedSnapshot);
    comparisonLabel = `${baseline.version} -> ${source.proposedChange.proposedVersion} (Pending Human Review)`;
  } else if (history.length >= 2) {
    const prev = history[history.length - 2];
    const curr = history[history.length - 1];
    latestDiff = computeRuleSnapshotDiff(prev.ruleSnapshot, curr.ruleSnapshot);
    comparisonLabel = `${prev.version} -> ${curr.version}`;
  } else if (history.length === 1) {
    latestDiff = computeRuleSnapshotDiff({}, history[0].ruleSnapshot);
    comparisonLabel = `Baseline ${history[0].version}`;
  }

  return {
    sourceId: source.id,
    currentVersion: source.version,
    reviewerStatus: source.reviewerStatus,
    impactLevel: source.impactLevel,
    comparisonLabel,
    latestDiff,
    versionHistory: history,
    reviewerNotes: deepClone(source.reviewerNotes || []),
    proposedChange: source.proposedChange ? deepClone(source.proposedChange) : null,
  };
}

export function detectSourceConflicts(sourcesMap = SOURCE_REGISTRY) {
  const conflicts = [];
  const entries = Object.values(sourcesMap || {});
  const byId = new Map(entries.map((s) => [s.id, s]));

  for (const src of entries) {
    for (const conflictId of src.conflictsWith || []) {
      const peer = byId.get(conflictId);
      conflicts.push({
        sourceId: src.id,
        conflictsWithId: conflictId,
        peerExists: Boolean(peer),
        jurisdictionCode: src.jurisdictionCode,
        summary: peer
          ? `${src.title} conflicts with ${peer.title}`
          : `${src.title} conflicts with ${conflictId}`,
      });
    }
  }
  return conflicts;
}

export function evaluateSourceVerification(
  source,
  { referenceDate = DEFAULT_REFERENCE_DATE, allSources = SOURCE_REGISTRY } = {}
) {
  if (!source) {
    return {
      freshnessStatus: FRESHNESS_STATUS.UNKNOWN,
      suppressed: true,
      suppressionReasons: ['MISSING_SOURCE'],
      canExposeActionableGuidance: false,
      humanVerificationRequired: true,
      checkedAgeDays: null,
      verifiedAgeDays: null,
      isExpired: false,
      hasConflict: false,
      isPendingHumanReview: false,
      canonicalUrlSafe: null,
    };
  }

  const canonicalUrlSafe = safeHttpUrl(source.canonicalUrl);
  const checkedAgeDays = calculateAgeDays(source.lastCheckedAt, referenceDate);
  const verifiedAgeDays = calculateAgeDays(source.lastVerifiedAt, referenceDate);
  const staleAfterDays = Number(source.staleAfterDays) || DEFAULT_STALE_AFTER_DAYS;

  const expMs = parseDateToUtcMs(source.expiresAt);
  const refMs = parseDateToUtcMs(referenceDate);
  const isExpired = expMs !== null && refMs !== null && refMs >= expMs;

  let freshnessStatus = FRESHNESS_STATUS.FRESH;
  if (checkedAgeDays === null || verifiedAgeDays === null) {
    freshnessStatus = FRESHNESS_STATUS.UNKNOWN;
  } else if (isExpired) {
    freshnessStatus = FRESHNESS_STATUS.EXPIRED;
  } else if (verifiedAgeDays > staleAfterDays || checkedAgeDays > staleAfterDays) {
    freshnessStatus = FRESHNESS_STATUS.STALE;
  } else if (
    verifiedAgeDays >= Math.max(1, staleAfterDays - EXPIRING_SOON_WINDOW_DAYS) ||
    checkedAgeDays >= Math.max(1, staleAfterDays - EXPIRING_SOON_WINDOW_DAYS)
  ) {
    freshnessStatus = FRESHNESS_STATUS.EXPIRING_SOON;
  }

  const peerConflict = Object.values(allSources || {}).some(
    (other) => other.id !== source.id && Array.isArray(other.conflictsWith) && other.conflictsWith.includes(source.id)
  );
  const hasConflict = (Array.isArray(source.conflictsWith) && source.conflictsWith.length > 0) || peerConflict;
  const isPendingHumanReview = source.reviewerStatus === REVIEWER_STATUSES.PENDING_HUMAN_REVIEW;
  const isUnreviewed = [
    REVIEWER_STATUSES.DRAFT,
    REVIEWER_STATUSES.CHANGES_REQUESTED,
    REVIEWER_STATUSES.REJECTED,
  ].includes(source.reviewerStatus);
  const brokenLink =
    source.linkHealth === LINK_HEALTH_STATUS.STALE_LINK ||
    source.linkHealth === LINK_HEALTH_STATUS.UNREACHABLE;

  const suppressionReasons = [];
  if (!canonicalUrlSafe) suppressionReasons.push('INVALID_CANONICAL_URL');
  if (isExpired) suppressionReasons.push('EXPIRED');
  if (freshnessStatus === FRESHNESS_STATUS.STALE || freshnessStatus === FRESHNESS_STATUS.UNKNOWN) {
    suppressionReasons.push('STALE_VERIFICATION');
  }
  if (brokenLink) suppressionReasons.push('STALE_OR_BROKEN_LINK');
  if (hasConflict) suppressionReasons.push('CONFLICTING_SOURCES');
  if (isPendingHumanReview) suppressionReasons.push('PENDING_HIGH_IMPACT_REVIEW');
  if (isUnreviewed) suppressionReasons.push('UNREVIEWED_STATUS');

  const suppressed = suppressionReasons.length > 0;
  return {
    freshnessStatus,
    suppressed,
    suppressionReasons,
    canExposeActionableGuidance: !suppressed,
    humanVerificationRequired: suppressed || freshnessStatus === FRESHNESS_STATUS.EXPIRING_SOON,
    checkedAgeDays,
    verifiedAgeDays,
    staleAfterDays,
    isExpired,
    hasConflict,
    isPendingHumanReview,
    canonicalUrlSafe,
  };
}

export function resolveTranslation(
  translationsByLang = {},
  requestedLang = 'en',
  languageModels = LANGUAGE_MODELS
) {
  const langMeta = languageModels[requestedLang];
  if (langMeta && langMeta.supportStatus !== LANGUAGE_SUPPORT_STATUS.UNSUPPORTED) {
    const direct = translationsByLang[requestedLang];
    if (direct) {
      return {
        ...direct,
        requestedLanguage: requestedLang,
        resolvedLanguage: requestedLang,
        isFallback: false,
        translationStatus: direct.status || langMeta.defaultTranslationStatus,
        disclosureNeeded:
          (direct.status || langMeta.defaultTranslationStatus) !== TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      };
    }
  }

  const chain = langMeta?.fallbackChain?.length ? langMeta.fallbackChain : ['en'];
  for (const fallbackCode of chain) {
    const candidate = translationsByLang[fallbackCode];
    if (candidate) {
      return {
        ...candidate,
        requestedLanguage: requestedLang,
        resolvedLanguage: fallbackCode,
        isFallback: true,
        translationStatus: TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK,
        disclosureNeeded: true,
      };
    }
  }

  return {
    title: 'Translation unavailable',
    plainLanguage: '',
    requestedLanguage: requestedLang,
    resolvedLanguage: 'en',
    isFallback: true,
    translationStatus: TRANSLATION_PROVENANCE_STATUS.MISSING,
    disclosureNeeded: true,
  };
}

/**
 * Evaluates how source changes affect a user's saved checklist items.
 */
export function mapRuleDiffToSavedChecklist(
  checklistItems = [],
  sourcesMap = SOURCE_REGISTRY,
  { referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  return (checklistItems || []).map((item) => {
    const source = sourcesMap?.[item.sourceId];
    const timeline = source ? getSourceVersionTimeline(source.id, sourcesMap) : null;
    const verification = evaluateSourceVerification(source, { referenceDate, allSources: sourcesMap });

    if (!source || !timeline) {
      return {
        ...item,
        impactBadge: 'SOURCE_UNAVAILABLE',
        impactDescription: 'Source record unavailable; verify directly on official portal.',
        circularRef: null,
        requiresReconfirmation: true,
      };
    }

    if (verification.isPendingHumanReview && timeline.latestDiff?.hasChanges) {
      return {
        ...item,
        impactBadge: 'PENDING_HIGH_IMPACT_REVIEW',
        impactDescription: `Proposed rule update (${timeline.comparisonLabel}) is awaiting human review (${source.proposedChange?.circularRef || 'pending circular'}).`,
        circularRef: source.proposedChange?.circularRef || null,
        requiresReconfirmation: true,
        safeguardNotice: RETROACTIVE_SAFEGUARD_NOTICE,
      };
    }

    if (verification.suppressed) {
      return {
        ...item,
        impactBadge: 'VERIFICATION_SUPPRESSED',
        impactDescription: `Source requires live verification (${verification.suppressionReasons.join(', ')}).`,
        circularRef: timeline.versionHistory[timeline.versionHistory.length - 1]?.circularRef || null,
        requiresReconfirmation: true,
      };
    }

    if (timeline.versionHistory.length >= 2 && timeline.latestDiff?.hasChanges) {
      const latestSnap = timeline.versionHistory[timeline.versionHistory.length - 1];
      return {
        ...item,
        impactBadge: 'REQUIREMENT_MODIFIED',
        impactDescription: `Amended in ${latestSnap.version} (${latestSnap.circularRef}): ${latestSnap.changeSummary}`,
        circularRef: latestSnap.circularRef,
        requiresReconfirmation: true,
        safeguardNotice: RETROACTIVE_SAFEGUARD_NOTICE,
      };
    }

    return {
      ...item,
      impactBadge: 'NO_CHANGE',
      impactDescription: 'Baseline requirement remains active under latest verified snapshot.',
      circularRef: timeline.versionHistory[0]?.circularRef || null,
      requiresReconfirmation: false,
    };
  });
}

function projectRuleCard(rule, { languageCode, sourcesMap, referenceDate, plainLanguage }) {
  const source = sourcesMap[rule.sourceId];
  const authority = source ? AUTHORITY_MODELS[source.issuingAuthorityId] : null;
  const verification = evaluateSourceVerification(source, { referenceDate, allSources: sourcesMap });
  const timeline = getSourceVersionTimeline(rule.sourceId, sourcesMap);
  const translated = resolveTranslation(rule.translations, languageCode, LANGUAGE_MODELS);

  const actionableNotice = verification.canExposeActionableGuidance
    ? rule.actionableGuidance?.ruleWindow || null
    : `SUPPRESSED (${verification.suppressionReasons.join(', ')}): Verify current rule directly on ${authority?.canonicalUrl || 'official portal'}.`;

  return {
    id: rule.id,
    sourceId: rule.sourceId,
    layer: rule.layer,
    jurisdictionCode: rule.jurisdictionCode,
    serviceCategory: rule.serviceCategory,
    impactLevel: rule.impactLevel,
    legalTermPreserved: rule.legalTermPreserved,
    title: translated.title,
    explanation: plainLanguage ? translated.plainLanguage : `${translated.plainLanguage} [${rule.legalTermPreserved}]`,
    translationStatus: translated.translationStatus,
    resolvedLanguage: translated.resolvedLanguage,
    isTranslationFallback: translated.isFallback,
    translationDisclosureNeeded: translated.disclosureNeeded,
    issuingAuthority: authority
      ? {
          id: authority.id,
          name: authority.name,
          layer: authority.layer,
          canonicalUrl: authority.canonicalUrl,
          boundaryNotice: authority.boundaryNotice,
        }
      : null,
    sourceCitation: source
      ? {
          id: source.id,
          title: source.title,
          canonicalUrl: verification.canonicalUrlSafe,
          effectiveDate: source.effectiveDate,
          lastCheckedAt: source.lastCheckedAt,
          lastVerifiedAt: source.lastVerifiedAt,
          expiresAt: source.expiresAt,
          version: source.version,
          reviewerStatus: source.reviewerStatus,
          linkHealth: source.linkHealth,
          conflictsWith: source.conflictsWith,
        }
      : null,
    verification,
    actionableNotice,
    timeline,
  };
}

/**
 * Main jurisdiction- and language-aware rule routing and source verification function.
 */
export function routeOverseasRuleVerification({
  countryCode = 'AE',
  languageCode = 'en',
  serviceCategory = SERVICE_CATEGORIES.WORK_MIGRATION,
  searchQuery = '',
  isOnline = true,
  lowBandwidthMode = false,
  plainLanguage = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
  store = null,
} = {}) {
  const sourcesMap = store ? store.getSourcesMap() : SOURCE_REGISTRY;
  const country = COUNTRY_MODELS[countryCode] || {
    code: String(countryCode || 'UNKNOWN'),
    name: 'Unknown / Unlisted Country',
    nativeNames: { en: 'Unknown / Unlisted Country' },
    regionGroup: 'Unknown',
    ecrRequiredCountry: false,
    supportStatus: COUNTRY_SUPPORT_STATUS.UNKNOWN,
    supportedCategories: [],
    portalDisclaimer:
      'Selected country is unknown or unsupported. Only general Indian MEA baseline rules are shown.',
  };

  const language = LANGUAGE_MODELS[languageCode] || {
    code: String(languageCode || 'en'),
    name: String(languageCode || 'Unknown'),
    nativeName: String(languageCode || 'Unknown'),
    script: 'Latin',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.UNSUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK,
    fallbackChain: ['en'],
    reviewNote: 'Unsupported language; falling back to reviewed English.',
  };

  const effectiveUiLanguage =
    language.supportStatus === LANGUAGE_SUPPORT_STATUS.UNSUPPORTED || !UI_COPY[language.code]
      ? 'en'
      : language.code;
  const uiCopy = UI_COPY[effectiveUiLanguage] || UI_COPY.en;

  const isUnsupportedCountry =
    country.supportStatus === COUNTRY_SUPPORT_STATUS.UNSUPPORTED ||
    country.supportStatus === COUNTRY_SUPPORT_STATUS.UNKNOWN;
  const isUnsupportedLanguage = language.supportStatus === LANGUAGE_SUPPORT_STATUS.UNSUPPORTED;
  const isMachineReviewPendingLanguage =
    language.supportStatus === LANGUAGE_SUPPORT_STATUS.LIMITED_REVIEW_PENDING;

  const q = String(searchQuery || '').trim().toLowerCase();

  const matchesSearch = (card) => {
    if (!q) return true;
    const haystack = [
      card.title,
      card.explanation,
      card.legalTermPreserved,
      card.issuingAuthority?.name,
      card.sourceCitation?.title,
      card.sourceId,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  };

  const categoryMatch = (rule) => {
    if (!serviceCategory) return true;
    if (Array.isArray(rule.applicableCategories)) {
      return rule.applicableCategories.includes(serviceCategory);
    }
    return rule.serviceCategory === serviceCategory;
  };

  const indianRules = OVERSEAS_RULE_ITEMS.filter(
    (r) => r.layer === RULE_LAYERS.INDIAN_AUTHORITY && (isUnsupportedCountry || categoryMatch(r))
  )
    .map((r) => projectRuleCard(r, { languageCode, sourcesMap, referenceDate, plainLanguage }))
    .filter(matchesSearch);

  const destinationRules = isUnsupportedCountry
    ? []
    : OVERSEAS_RULE_ITEMS.filter(
        (r) =>
          r.layer === RULE_LAYERS.DESTINATION_GOVERNMENT &&
          r.jurisdictionCode === country.code &&
          categoryMatch(r)
      )
        .map((r) => projectRuleCard(r, { languageCode, sourcesMap, referenceDate, plainLanguage }))
        .filter(matchesSearch);

  const thirdPartyPolicies = OVERSEAS_RULE_ITEMS.filter(
    (r) => r.layer === RULE_LAYERS.THIRD_PARTY_PROVIDER && (isUnsupportedCountry || categoryMatch(r))
  )
    .map((r) => projectRuleCard(r, { languageCode, sourcesMap, referenceDate, plainLanguage }))
    .filter(matchesSearch);

  const visibleRules = [...indianRules, ...destinationRules, ...thirdPartyPolicies];

  const hasConflict = visibleRules.some((r) => r.verification.hasConflict);
  const hasStaleOrExpired = visibleRules.some((r) =>
    r.verification.suppressionReasons.some((reason) =>
      ['EXPIRED', 'STALE_VERIFICATION', 'STALE_OR_BROKEN_LINK'].includes(reason)
    )
  );
  const hasPendingHighImpact = visibleRules.some((r) => r.verification.isPendingHumanReview);

  let workflowState = WORKFLOW_STATES.READY;
  if (!isOnline) workflowState = WORKFLOW_STATES.OFFLINE_CACHED;
  else if (isUnsupportedCountry) workflowState = WORKFLOW_STATES.UNSUPPORTED_COUNTRY;
  else if (isUnsupportedLanguage) workflowState = WORKFLOW_STATES.UNSUPPORTED_LANGUAGE;
  else if (hasConflict) workflowState = WORKFLOW_STATES.CONFLICTING_SOURCES;
  else if (hasPendingHighImpact) workflowState = WORKFLOW_STATES.PENDING_HIGH_IMPACT_REVIEW;
  else if (hasStaleOrExpired) workflowState = WORKFLOW_STATES.STALE_CONTENT;
  else if (visibleRules.length === 0) workflowState = WORKFLOW_STATES.EMPTY;

  const statusBanners = [];
  if (!isOnline) {
    statusBanners.push({
      severity: 'warning',
      code: WORKFLOW_STATES.OFFLINE_CACHED,
      message: `Offline Mode: Showing locally bundled verified snapshot (${referenceDate}). Live government circulars cannot be checked while offline.`,
    });
  }
  if (isUnsupportedCountry) {
    statusBanners.push({
      severity: 'warning',
      code: WORKFLOW_STATES.UNSUPPORTED_COUNTRY,
      message: `Unsupported or unmapped country (${country.code}): Foreign entry/visa rules are NOT fabricated. Showing Indian MEA baseline guidance only.`,
    });
  }
  if (isUnsupportedLanguage) {
    statusBanners.push({
      severity: 'warning',
      code: WORKFLOW_STATES.UNSUPPORTED_LANGUAGE,
      message: `Language "${language.name}" is unsupported. Deterministically displaying reviewed English fallback.`,
    });
  } else if (isMachineReviewPendingLanguage) {
    statusBanners.push({
      severity: 'info',
      code: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      message: `Translation Notice (${language.nativeName}): Marked "Machine-translated — needs human review". Cross-check high-impact legal clauses in English.`,
    });
  }
  if (hasConflict) {
    statusBanners.push({
      severity: 'error',
      code: WORKFLOW_STATES.CONFLICTING_SOURCES,
      message: 'Conflicting official sources detected: Conflicting actionable timelines/fees are suppressed until human reconciliation finishes.',
    });
  }
  if (hasPendingHighImpact) {
    statusBanners.push({
      severity: 'warning',
      code: WORKFLOW_STATES.PENDING_HIGH_IMPACT_REVIEW,
      message: 'High-impact rule change awaiting human review: Unreviewed changes are withheld while historical verified snapshots remain preserved.',
    });
  }
  if (hasStaleOrExpired) {
    statusBanners.push({
      severity: 'warning',
      code: WORKFLOW_STATES.STALE_CONTENT,
      message: 'Stale or expired source detected: Stale-content suppression is active for affected rules. Verify directly at canonical official URLs.',
    });
  }

  const applicableChecklistBase = CHECKLIST_TEMPLATES.filter((item) => {
    if (isUnsupportedCountry && item.layer === RULE_LAYERS.DESTINATION_GOVERNMENT) return false;
    return !serviceCategory || item.categories.includes(serviceCategory);
  }).map((item) => {
    const labelRes = resolveTranslation(
      Object.fromEntries(
        Object.entries(item.labels).map(([k, v]) => [
          k,
          { title: v, plainLanguage: v, status: LANGUAGE_MODELS[k]?.defaultTranslationStatus },
        ])
      ),
      languageCode,
      LANGUAGE_MODELS
    );
    return {
      id: item.id,
      ruleId: item.ruleId,
      sourceId: item.sourceId,
      layer: item.layer,
      label: labelRes.title,
      translationStatus: labelRes.translationStatus,
    };
  });

  const checklist = mapRuleDiffToSavedChecklist(applicableChecklistBase, sourcesMap, { referenceDate });

  const glossary = GLOSSARY_ITEMS.map((g) => {
    const resolved = resolveTranslation(
      Object.fromEntries(
        Object.entries(g.labels).map(([k, v]) => [
          k,
          { title: g.term, plainLanguage: v, status: LANGUAGE_MODELS[k]?.defaultTranslationStatus },
        ])
      ),
      languageCode,
      LANGUAGE_MODELS
    );
    return {
      id: g.id,
      term: g.term,
      definition: resolved.plainLanguage,
      translationStatus: resolved.translationStatus,
    };
  });

  const categoryLabelRes = resolveTranslation(
    Object.fromEntries(
      Object.entries(SERVICE_CATEGORY_LABELS[serviceCategory] || {}).map(([k, v]) => [
        k,
        { title: v, plainLanguage: v, status: LANGUAGE_MODELS[k]?.defaultTranslationStatus },
      ])
    ),
    languageCode,
    LANGUAGE_MODELS
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    isOnline,
    lowBandwidthMode: Boolean(lowBandwidthMode),
    plainLanguage: Boolean(plainLanguage),
    country,
    language,
    effectiveUiLanguage,
    uiCopy,
    serviceCategory,
    serviceCategoryLabel: categoryLabelRes.title,
    workflowState,
    statusBanners,
    authoritativeBoundaryNotice: AUTHORITATIVE_BOUNDARY_NOTICE,
    privacyMinimisationNotice: PRIVACY_MINIMISATION_NOTICE,
    retroactiveSafeguardNotice: RETROACTIVE_SAFEGUARD_NOTICE,
    layers: {
      indianRules,
      destinationRules,
      thirdPartyPolicies,
    },
    checklist,
    glossary,
    sourceConflicts: detectSourceConflicts(sourcesMap),
  };
}

export function safeRouteOverseasRuleVerification(options = {}) {
  try {
    return routeOverseasRuleVerification(options);
  } catch {
    return {
      schemaVersion: SCHEMA_VERSION,
      referenceDate: options.referenceDate || DEFAULT_REFERENCE_DATE,
      isOnline: Boolean(options.isOnline ?? true),
      lowBandwidthMode: Boolean(options.lowBandwidthMode),
      plainLanguage: Boolean(options.plainLanguage ?? true),
      country: COUNTRY_MODELS.XX,
      language: LANGUAGE_MODELS.en,
      effectiveUiLanguage: 'en',
      uiCopy: UI_COPY.en,
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
      serviceCategoryLabel: SERVICE_CATEGORY_LABELS[SERVICE_CATEGORIES.WORK_MIGRATION].en,
      workflowState: WORKFLOW_STATES.ERROR,
      statusBanners: [
        {
          severity: 'error',
          code: WORKFLOW_STATES.ERROR,
          message: 'Unable to evaluate rule registry safely. Showing fallback notices without exposing unverified guidance.',
        },
      ],
      authoritativeBoundaryNotice: AUTHORITATIVE_BOUNDARY_NOTICE,
      privacyMinimisationNotice: PRIVACY_MINIMISATION_NOTICE,
      retroactiveSafeguardNotice: RETROACTIVE_SAFEGUARD_NOTICE,
      layers: { indianRules: [], destinationRules: [], thirdPartyPolicies: [] },
      checklist: [],
      glossary: [],
      sourceConflicts: [],
    };
  }
}

export function createShareGrant({
  scope = SHARE_SCOPES.CHECKLIST_ONLY,
  ttlHours = 24,
  now = new Date().toISOString(),
  grantId = null,
} = {}) {
  const safeScope = Object.values(SHARE_SCOPES).includes(scope) ? scope : SHARE_SCOPES.CHECKLIST_ONLY;
  const boundedTtl = Math.min(168, Math.max(1, Number(ttlHours) || 24));
  const nowMs = parseDateToUtcMs(now) ?? Date.now();
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + boundedTtl * 60 * 60 * 1000).toISOString();
  return {
    id: grantId || `shr_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    scope: safeScope,
    ttlHours: boundedTtl,
    createdAt,
    expiresAt,
    revokedAt: null,
    status: SHARE_GRANT_STATUS.ACTIVE,
  };
}

export function evaluateShareGrantAccess(grant, now = new Date().toISOString()) {
  if (!grant || typeof grant !== 'object') {
    return { allowed: false, status: SHARE_GRANT_STATUS.REVOKED };
  }
  if (grant.revokedAt || grant.status === SHARE_GRANT_STATUS.REVOKED) {
    return { allowed: false, status: SHARE_GRANT_STATUS.REVOKED };
  }
  const nowMs = parseDateToUtcMs(now) ?? Date.now();
  const expMs = parseDateToUtcMs(grant.expiresAt);
  if (expMs !== null && nowMs >= expMs) {
    return { allowed: false, status: SHARE_GRANT_STATUS.EXPIRED };
  }
  return { allowed: true, status: SHARE_GRANT_STATUS.ACTIVE };
}

export function revokeShareGrant(grants = [], grantId, now = new Date().toISOString()) {
  return (grants || []).map((g) =>
    g.id === grantId
      ? {
          ...g,
          status: SHARE_GRANT_STATUS.REVOKED,
          revokedAt: now,
        }
      : g
  );
}

export function buildPrintableVerificationSummary({
  routedResult,
  checklistProgress = {},
  prepNotes = '',
} = {}) {
  const safety = validateNoCredentialsOrSensitiveData({ prepNotes });
  if (!safety.valid) {
    throw new Error(`Export blocked due to prohibited sensitive data: ${safety.violations.join(', ')}`);
  }
  const result = routedResult || routeOverseasRuleVerification();
  const allRules = [
    ...(result.layers?.indianRules || []),
    ...(result.layers?.destinationRules || []),
    ...(result.layers?.thirdPartyPolicies || []),
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: result.referenceDate || DEFAULT_REFERENCE_DATE,
    countryCode: result.country?.code,
    countryName: result.country?.name,
    languageCode: result.language?.code,
    serviceCategory: result.serviceCategoryLabel,
    workflowState: result.workflowState,
    authoritativeBoundaryNotice: AUTHORITATIVE_BOUNDARY_NOTICE,
    retroactiveSafeguardNotice: RETROACTIVE_SAFEGUARD_NOTICE,
    sourcesCited: allRules.map((r) => ({
      ruleId: r.id,
      layer: r.layer,
      title: r.title,
      issuingAuthority: r.issuingAuthority?.name || 'Unknown',
      canonicalUrl: r.sourceCitation?.canonicalUrl || null,
      effectiveDate: r.sourceCitation?.effectiveDate || null,
      lastCheckedAt: r.sourceCitation?.lastCheckedAt || null,
      lastVerifiedAt: r.sourceCitation?.lastVerifiedAt || null,
      version: r.sourceCitation?.version || null,
      reviewerStatus: r.sourceCitation?.reviewerStatus || null,
      suppressed: r.verification?.suppressed ?? true,
      suppressionReasons: r.verification?.suppressionReasons || [],
    })),
    checklist: (result.checklist || []).map((item) => ({
      id: item.id,
      label: item.label,
      completed: Boolean(checklistProgress[item.id]),
      impactBadge: item.impactBadge,
      circularRef: item.circularRef,
    })),
    prepNotes: String(prepNotes || '').slice(0, MAX_NOTE_LENGTH),
  };
}

export function exportVerificationMarkdown(summary) {
  const safety = validateNoCredentialsOrSensitiveData(summary);
  if (!safety.valid) {
    throw new Error(`Markdown export blocked: ${safety.violations.join(', ')}`);
  }
  const lines = [
    `# Overseas Indian Service Rule Verification Summary (${summary.countryCode || 'XX'})`,
    '',
    `- **Country**: ${summary.countryName || 'Unknown'}`,
    `- **Service Category**: ${summary.serviceCategory || ''}`,
    `- **Language**: ${summary.languageCode || 'en'}`,
    `- **Workflow State**: ${summary.workflowState || 'READY'}`,
    `- **Reference Date**: ${summary.generatedAt || DEFAULT_REFERENCE_DATE}`,
    '',
    `> ${summary.authoritativeBoundaryNotice || AUTHORITATIVE_BOUNDARY_NOTICE}`,
    '',
    '## Cited Primary Sources & Verification Status',
    ...(summary.sourcesCited || []).map(
      (s) =>
        `- **[${s.layer}] ${s.title}** — Authority: ${s.issuingAuthority} | Effective: ${s.effectiveDate} | Last Verified: ${s.lastVerifiedAt} | Version: ${s.version} | Status: ${s.suppressed ? `SUPPRESSED (${s.suppressionReasons.join(', ')})` : s.reviewerStatus} | URL: ${s.canonicalUrl || 'Unavailable'}`
    ),
    '',
    '## Verification Checklist',
    ...(summary.checklist || []).map(
      (c) => `- [${c.completed ? 'x' : ' '}] ${c.label} _(${c.impactBadge}${c.circularRef ? ` • ${c.circularRef}` : ''})_`
    ),
  ];
  if (summary.prepNotes) {
    lines.push('', '## Non-Sensitive Preparation Notes', summary.prepNotes);
  }
  return lines.join('\n');
}

export function exportVerificationJson(summary) {
  const safety = validateNoCredentialsOrSensitiveData(summary);
  if (!safety.valid) {
    throw new Error(`JSON export blocked: ${safety.violations.join(', ')}`);
  }
  return JSON.stringify(summary, null, 2);
}

/**
 * Stateful in-memory verification store enforcing:
 * - High-impact human review gate before active publication
 * - Immutable historical version snapshots
 * - Role-gated review queue decisions with mandatory rationale and audit log
 * - Non-destructive rollback via incremented version creation
 */
export class OverseasRuleVerificationStore {
  constructor(initialSources = SOURCE_REGISTRY, initialQueue = INITIAL_REVIEW_QUEUE_FIXTURES) {
    this._sources = deepClone(initialSources);
    this._queue = deepClone(initialQueue);
  }

  getSourcesMap() {
    return this._sources;
  }

  listSources() {
    return Object.values(this._sources).map((s) => deepClone(s));
  }

  getSource(sourceId) {
    return this._sources[sourceId] ? deepClone(this._sources[sourceId]) : null;
  }

  listReviewQueue({ status = null, jurisdictionCode = null } = {}) {
    return this._queue
      .filter((item) => (!status || item.status === status))
      .filter((item) => (!jurisdictionCode || item.jurisdictionCode === jurisdictionCode))
      .map((item) => deepClone(item));
  }

  submitRuleChangeProposal({
    sourceId,
    proposedSnapshot,
    circularRef,
    effectiveDate,
    changeSummary,
    impactLevel,
    submitterRole = 'policy_moderator',
    submittedAt = DEFAULT_REFERENCE_DATE,
  }) {
    if (!ALLOWED_SUBMITTER_ROLES.includes(submitterRole)) {
      throw new Error(`Unauthorized submitter role: ${submitterRole}`);
    }
    const source = this._sources[sourceId];
    if (!source) throw new Error(`Unknown sourceId: ${sourceId}`);
    if (!proposedSnapshot || typeof proposedSnapshot !== 'object' || Object.keys(proposedSnapshot).length === 0) {
      throw new Error('proposedSnapshot must contain at least one rule field');
    }
    if (!circularRef || String(circularRef).trim().length < 4) {
      throw new Error('Official circular reference is required');
    }
    if (parseDateToUtcMs(effectiveDate) === null) {
      throw new Error('Valid effectiveDate (YYYY-MM-DD) is required');
    }

    const safety = validateNoCredentialsOrSensitiveData({ proposedSnapshot, circularRef, changeSummary });
    if (!safety.valid) {
      throw new Error(`Prohibited sensitive data rejected: ${safety.violations.join(', ')}`);
    }

    const effectiveImpact = impactLevel || source.impactLevel || IMPACT_LEVELS.HIGH;
    const latestSnapshot = source.versionHistory[source.versionHistory.length - 1]?.ruleSnapshot || {};
    const diff = computeRuleSnapshotDiff(latestSnapshot, proposedSnapshot);
    const nextVersion = incrementSemver(source.version, effectiveImpact === IMPACT_LEVELS.HIGH ? 'major' : 'minor');

    // High-impact changes ALWAYS enter PENDING_HUMAN_REVIEW and NEVER overwrite active history.
    const requiresHumanReview = effectiveImpact === IMPACT_LEVELS.HIGH || submitterRole === 'citizen';

    if (requiresHumanReview) {
      source.reviewerStatus = REVIEWER_STATUSES.PENDING_HUMAN_REVIEW;
      source.version = `${nextVersion}-pending`;
      source.lastCheckedAt = submittedAt;
      source.proposedChange = {
        proposedVersion: nextVersion,
        circularRef: String(circularRef).trim(),
        effectiveDate,
        submittedAt,
        changeSummary: String(changeSummary || 'Proposed high-impact rule change').trim(),
        proposedSnapshot: deepClone(proposedSnapshot),
        diff,
      };
      source.reviewerNotes.push({
        authorRole: submitterRole,
        reviewedAt: submittedAt,
        decision: REVIEWER_STATUSES.PENDING_HUMAN_REVIEW,
        note: `Queued ${nextVersion} (${circularRef}) for human review: ${changeSummary}`,
      });

      const queueItem = {
        id: `rev_${sourceId}_${Date.now().toString(36)}_${this._queue.length + 1}`,
        sourceId,
        type: REVIEW_QUEUE_TYPES.HIGH_IMPACT_RULE_CHANGE,
        impactLevel: effectiveImpact,
        jurisdictionCode: source.jurisdictionCode,
        circularRef: String(circularRef).trim(),
        summary: String(changeSummary || '').trim(),
        status: REVIEW_QUEUE_STATUS.PENDING,
        submittedByRole: submitterRole,
        submittedAt,
        diff,
        auditHistory: [
          {
            action: 'SUBMITTED',
            actorRole: submitterRole,
            timestamp: `${submittedAt}T00:00:00.000Z`,
            rationale: `Submitted ${nextVersion} change proposal (${circularRef}); historical verified versions preserved.`,
          },
        ],
      };
      this._queue.unshift(queueItem);
      return {
        requiresHumanReview: true,
        source: deepClone(source),
        queueItem: deepClone(queueItem),
        diff,
      };
    }

    // Low/medium reviewed change by qualified reviewer updates snapshot while preserving history.
    const prevLatest = source.versionHistory[source.versionHistory.length - 1];
    if (prevLatest) {
      prevLatest.reviewerStatus = REVIEWER_STATUSES.SUPERSEDED;
      prevLatest.supersededBy = nextVersion;
    }
    source.versionHistory.push({
      version: nextVersion,
      effectiveDate,
      lastCheckedAt: submittedAt,
      lastVerifiedAt: submittedAt,
      reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
      reviewerRole: submitterRole,
      circularRef: String(circularRef).trim(),
      changeSummary: String(changeSummary || '').trim(),
      ruleSnapshot: deepClone(proposedSnapshot),
      supersededBy: null,
      supersedes: prevLatest?.version || null,
    });
    source.version = nextVersion;
    source.effectiveDate = effectiveDate;
    source.lastCheckedAt = submittedAt;
    source.lastVerifiedAt = submittedAt;
    source.reviewerStatus = REVIEWER_STATUSES.REVIEWED_APPROVED;
    source.proposedChange = null;
    return {
      requiresHumanReview: false,
      source: deepClone(source),
      queueItem: null,
      diff,
    };
  }

  submitVerificationIssueReport({
    sourceId,
    type = REVIEW_QUEUE_TYPES.CORRECTION_REPORT,
    summary,
    circularRef = '',
    actorRole = 'citizen',
    submittedAt = DEFAULT_REFERENCE_DATE,
  }) {
    const source = this._sources[sourceId];
    if (!source) throw new Error(`Unknown sourceId: ${sourceId}`);
    if (!Object.values(REVIEW_QUEUE_TYPES).includes(type)) {
      throw new Error(`Invalid report type: ${type}`);
    }
    const cleanSummary = String(summary || '').trim();
    if (cleanSummary.length < 10) {
      throw new Error('Report summary must be at least 10 characters');
    }

    const safety = validateNoCredentialsOrSensitiveData({ summary: cleanSummary, circularRef });
    if (!safety.valid) {
      throw new Error(`Prohibited sensitive data rejected: ${safety.violations.join(', ')}`);
    }

    const duplicate = this._queue.find(
      (item) =>
        item.sourceId === sourceId &&
        item.type === type &&
        item.status === REVIEW_QUEUE_STATUS.PENDING &&
        item.summary.toLowerCase() === cleanSummary.toLowerCase()
    );
    if (duplicate) {
      return { duplicate: true, queueItem: deepClone(duplicate), source: deepClone(source) };
    }

    if (type === REVIEW_QUEUE_TYPES.BROKEN_LINK) {
      source.linkHealth = LINK_HEALTH_STATUS.STALE_LINK;
    }

    const queueItem = {
      id: `rev_${sourceId}_${this._queue.length + 1}_${submittedAt}`,
      sourceId,
      type,
      impactLevel: source.impactLevel,
      jurisdictionCode: source.jurisdictionCode,
      circularRef: String(circularRef || 'UNSPECIFIED').trim(),
      summary: cleanSummary,
      status: REVIEW_QUEUE_STATUS.PENDING,
      submittedByRole: actorRole,
      submittedAt,
      auditHistory: [
        {
          action: 'REPORTED',
          actorRole,
          timestamp: `${submittedAt}T00:00:00.000Z`,
          rationale: cleanSummary,
        },
      ],
    };
    this._queue.unshift(queueItem);
    return { duplicate: false, queueItem: deepClone(queueItem), source: deepClone(source) };
  }

  reviewQueueDecision({
    reviewId,
    decision,
    reviewerRole,
    rationale,
    reviewedAt = DEFAULT_REFERENCE_DATE,
  }) {
    if (!ALLOWED_REVIEWER_ROLES.includes(reviewerRole)) {
      throw new Error(`Role "${reviewerRole}" is not permitted to perform human review`);
    }
    if (
      ![
        REVIEW_QUEUE_STATUS.APPROVED,
        REVIEW_QUEUE_STATUS.REJECTED,
        REVIEW_QUEUE_STATUS.CHANGES_REQUESTED,
      ].includes(decision)
    ) {
      throw new Error(`Invalid review decision: ${decision}`);
    }
    const cleanRationale = String(rationale || '').trim();
    if (cleanRationale.length < 8) {
      throw new Error('Mandatory written rationale (at least 8 characters) is required');
    }
    const safety = validateNoCredentialsOrSensitiveData({ rationale: cleanRationale });
    if (!safety.valid) {
      throw new Error(`Prohibited sensitive data in rationale: ${safety.violations.join(', ')}`);
    }

    const item = this._queue.find((q) => q.id === reviewId);
    if (!item) throw new Error(`Review queue item not found: ${reviewId}`);
    const source = this._sources[item.sourceId];
    if (!source) throw new Error(`Linked source not found: ${item.sourceId}`);

    item.status = decision;
    item.auditHistory.push({
      action: decision,
      actorRole: reviewerRole,
      timestamp: `${reviewedAt}T00:00:00.000Z`,
      rationale: cleanRationale,
    });

    if (decision === REVIEW_QUEUE_STATUS.APPROVED) {
      if (item.type === REVIEW_QUEUE_TYPES.HIGH_IMPACT_RULE_CHANGE && source.proposedChange) {
        const proposal = source.proposedChange;
        const prevLatest = source.versionHistory[source.versionHistory.length - 1];
        if (prevLatest) {
          prevLatest.reviewerStatus = REVIEWER_STATUSES.SUPERSEDED;
          prevLatest.supersededBy = proposal.proposedVersion;
        }
        source.versionHistory.push({
          version: proposal.proposedVersion,
          effectiveDate: proposal.effectiveDate,
          lastCheckedAt: reviewedAt,
          lastVerifiedAt: reviewedAt,
          reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
          reviewerRole,
          circularRef: proposal.circularRef,
          changeSummary: proposal.changeSummary,
          ruleSnapshot: deepClone(proposal.proposedSnapshot),
          supersededBy: null,
          supersedes: prevLatest?.version || null,
        });
        source.version = proposal.proposedVersion;
        source.effectiveDate = proposal.effectiveDate;
        source.proposedChange = null;
      }

      if (item.type === REVIEW_QUEUE_TYPES.CONFLICTING_SOURCE) {
        const oldPeers = [...(source.conflictsWith || [])];
        source.conflictsWith = [];
        for (const peerId of oldPeers) {
          const peer = this._sources[peerId];
          if (peer && Array.isArray(peer.conflictsWith)) {
            peer.conflictsWith = peer.conflictsWith.filter((id) => id !== source.id);
          }
        }
      }

      source.linkHealth = LINK_HEALTH_STATUS.LIVE;
      source.lastCheckedAt = reviewedAt;
      source.lastVerifiedAt = reviewedAt;
      source.reviewerStatus = REVIEWER_STATUSES.REVIEWED_APPROVED;
      if (source.expiresAt && parseDateToUtcMs(source.expiresAt) <= parseDateToUtcMs(reviewedAt)) {
        const refMs = parseDateToUtcMs(reviewedAt);
        source.expiresAt = new Date(refMs + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      }
      source.reviewerNotes.push({
        authorRole: reviewerRole,
        reviewedAt,
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: cleanRationale,
      });
    } else if (decision === REVIEW_QUEUE_STATUS.REJECTED) {
      if (item.type === REVIEW_QUEUE_TYPES.HIGH_IMPACT_RULE_CHANGE && source.proposedChange) {
        const latestApproved = source.versionHistory[source.versionHistory.length - 1];
        source.version = latestApproved?.version || source.version.replace(/-pending$/, '');
        source.reviewerStatus = REVIEWER_STATUSES.REVIEWED_APPROVED;
        source.proposedChange = null;
      }
      source.reviewerNotes.push({
        authorRole: reviewerRole,
        reviewedAt,
        decision: REVIEWER_STATUSES.REJECTED,
        note: cleanRationale,
      });
    } else {
      source.reviewerStatus = REVIEWER_STATUSES.CHANGES_REQUESTED;
      source.reviewerNotes.push({
        authorRole: reviewerRole,
        reviewedAt,
        decision: REVIEWER_STATUSES.CHANGES_REQUESTED,
        note: cleanRationale,
      });
    }

    return {
      queueItem: deepClone(item),
      source: deepClone(source),
    };
  }

  /**
   * Non-destructive rollback: NEVER deletes or mutates prior versionHistory entries.
   * Appends a new incremented version restoring the target historical snapshot.
   */
  rollbackSourceToHistoricalVersion({
    sourceId,
    targetVersion,
    reviewerRole,
    circularRef,
    rationale,
    reviewedAt = DEFAULT_REFERENCE_DATE,
  }) {
    if (!ALLOWED_REVIEWER_ROLES.includes(reviewerRole)) {
      throw new Error(`Role "${reviewerRole}" cannot perform version rollback`);
    }
    const source = this._sources[sourceId];
    if (!source) throw new Error(`Unknown sourceId: ${sourceId}`);
    const targetSnap = source.versionHistory.find((v) => v.version === targetVersion);
    if (!targetSnap) throw new Error(`Historical version "${targetVersion}" not found for ${sourceId}`);
    if (!circularRef || String(circularRef).trim().length < 4) {
      throw new Error('Superseding/cancellation circular reference is required for rollback');
    }
    const cleanRationale = String(rationale || '').trim();
    if (cleanRationale.length < 8) {
      throw new Error('Rollback rationale (at least 8 characters) is required');
    }

    const prevLatest = source.versionHistory[source.versionHistory.length - 1];
    const nextVersion = incrementSemver(source.version, 'minor');
    if (prevLatest) {
      prevLatest.reviewerStatus = REVIEWER_STATUSES.SUPERSEDED;
      prevLatest.supersededBy = nextVersion;
    }

    source.versionHistory.push({
      version: nextVersion,
      effectiveDate: reviewedAt,
      lastCheckedAt: reviewedAt,
      lastVerifiedAt: reviewedAt,
      reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
      reviewerRole,
      circularRef: String(circularRef).trim(),
      changeSummary: `Rollback restoring ${targetVersion} specification (${cleanRationale})`,
      ruleSnapshot: deepClone(targetSnap.ruleSnapshot),
      supersededBy: null,
      supersedes: prevLatest?.version || null,
    });
    source.version = nextVersion;
    source.effectiveDate = reviewedAt;
    source.lastCheckedAt = reviewedAt;
    source.lastVerifiedAt = reviewedAt;
    source.reviewerStatus = REVIEWER_STATUSES.REVIEWED_APPROVED;
    source.proposedChange = null;
    source.reviewerNotes.push({
      authorRole: reviewerRole,
      reviewedAt,
      decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
      note: `Restored ${targetVersion} as ${nextVersion} (${circularRef}): ${cleanRationale}`,
    });

    return deepClone(source);
  }
}

export const overseasRuleVerificationStore = new OverseasRuleVerificationStore();

/**
 * @file gigWorkerJourneyService.js
 * @description Domain service for Gig and Platform Worker Social Security Registration Journey (#3780).
 *
 * Enforces:
 * - Strict separation of Central framework vs State-specific implementation
 * - Non-active guardrail: NEVER claims a scheme is active in a state without a dated, fresh, healthy official source
 * - Distinct pathways for Platform, Independent, and Mixed-Work arrangements
 * - Eligibility evidence checklist without deciding legal eligibility
 * - Registration, Correction, Renewal, and Grievance stage walkthroughs
 * - Document readiness & manual status timeline operations with zero-PII / zero-credential guards
 */

import {
  CENTRAL_AND_STATE_SCHEMES,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STATE_COVERAGE_GAP,
  DOCUMENT_READINESS_STATUS,
  DOCUMENT_READINESS_TEMPLATES,
  ELIGIBILITY_EVIDENCE_ITEMS,
  FRAMEWORK_TIERS,
  GIG_JOURNEY_GLOSSARY,
  GOVERNMENT_VS_PLATFORM_COMPARISON,
  JOURNEY_STAGES,
  JOURNEY_STAGE_IDS,
  LINK_HEALTH_STATUS,
  NON_DETERMINATION_NOTICE,
  PRIVACY_GUARDRAIL_NOTICE,
  SCHEMA_VERSION,
  SCHEME_LIFECYCLE_STATUS,
  SOURCE_REVIEW_DRAFT_STATUS,
  SOURCE_REVIEW_ISSUE_TYPES,
  SOURCE_EVALUATION_STATUS,
  STALE_VERIFICATION_DAYS,
  STATE_COVERAGE_CATALOG,
  TIMELINE_STATUS_OPTIONS,
  WORK_ARRANGEMENTS,
  WORK_ARRANGEMENT_IDS,
} from '../data/gigWorkerJourneyData.js';

export { SCHEMA_VERSION };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const VALID_TIMELINE_STATUS_IDS = new Set(TIMELINE_STATUS_OPTIONS.map((o) => o.id));
const VALID_DOC_STATUSES = new Set(Object.values(DOCUMENT_READINESS_STATUS));
const VALID_ARRANGEMENTS = new Set(Object.values(WORK_ARRANGEMENT_IDS));
const VALID_SOURCE_REVIEW_ISSUES = new Set(Object.values(SOURCE_REVIEW_ISSUE_TYPES));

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
  { code: 'RAW_BASE64_FILE', regex: /data:application\/(?:pdf|octet-stream);base64,[A-Za-z0-9+/=]{40,}/i },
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
  return Math.floor((refMs - verifiedMs) / MS_PER_DAY);
}

/**
 * Evaluates a scheme's official source and freshness.
 * Strict acceptance invariant: NEVER claims a scheme is active (`isClaimedActive: true`)
 * without a valid HTTP(S) official source URL, a dated effective/version record,
 * healthy link status, non-conflicting status, and verification within STALE_VERIFICATION_DAYS.
 */
export function evaluateSchemeSourceStatus(scheme, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!scheme || typeof scheme !== 'object') {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.UNDATED_OR_MISSING_SOURCE,
      safeSourceUrl: null,
      verificationAgeDays: null,
      staleSourceWarning: 'Scheme record is missing or malformed; cannot verify active status.',
      requiresHumanVerification: true,
    };
  }

  const safeSourceUrl = safeHttpUrl(scheme.officialSource?.url);
  const effectiveMs = parseDateToUtcMs(scheme.effectiveDate || scheme.versionDate);
  const versionMs = parseDateToUtcMs(scheme.versionDate || scheme.effectiveDate);
  const verificationAgeDays = getVerificationAgeDays(scheme.lastVerifiedAt, referenceDate);
  const expiresMs = parseDateToUtcMs(scheme.expiresAt);
  const refMs = parseDateToUtcMs(referenceDate);
  const isExpired = expiresMs !== null && refMs !== null && expiresMs < refMs;
  const hasConflicts = Array.isArray(scheme.conflictsWith) && scheme.conflictsWith.length > 0;
  const linkHealth = scheme.officialSource?.linkHealth || LINK_HEALTH_STATUS.UNVERIFIED;

  if (scheme.lifecycleStatus === SCHEME_LIFECYCLE_STATUS.SUPERSEDED || isExpired) {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.SUPERSEDED,
      safeSourceUrl,
      verificationAgeDays,
      staleSourceWarning: `"${scheme.title}" is marked superseded or expired. Do not rely on it as an active scheme.`,
      requiresHumanVerification: true,
    };
  }

  if (
    scheme.lifecycleStatus === SCHEME_LIFECYCLE_STATUS.DRAFT_OR_PROPOSED ||
    scheme.lifecycleStatus === SCHEME_LIFECYCLE_STATUS.ANNOUNCED_ONLY
  ) {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.DRAFT_OR_PROPOSED,
      safeSourceUrl,
      verificationAgeDays,
      staleSourceWarning: `"${scheme.title}" is only draft, proposed, or announced — never treat it as an active notified scheme.`,
      requiresHumanVerification: true,
    };
  }

  if (hasConflicts) {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.CONFLICTING,
      safeSourceUrl,
      verificationAgeDays,
      staleSourceWarning: `"${scheme.title}" has conflicting official/circular records and cannot be claimed active until reconciled.`,
      requiresHumanVerification: true,
    };
  }

  if (!safeSourceUrl || effectiveMs === null || versionMs === null) {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.UNDATED_OR_MISSING_SOURCE,
      safeSourceUrl,
      verificationAgeDays,
      staleSourceWarning: `"${scheme.title}" lacks a dated official source URL or effective/version date and cannot be claimed active.`,
      requiresHumanVerification: true,
    };
  }

  if (linkHealth !== LINK_HEALTH_STATUS.OK) {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.STALE_LINK,
      safeSourceUrl: null,
      verificationAgeDays,
      staleSourceWarning: `"${scheme.title}" has link health "${linkHealth}". Re-verify the official portal URL before relying on it.`,
      requiresHumanVerification: true,
    };
  }

  if (
    verificationAgeDays === null ||
    verificationAgeDays > STALE_VERIFICATION_DAYS ||
    scheme.lifecycleStatus !== SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED
  ) {
    return {
      isClaimedActive: false,
      sourceStatus: SOURCE_EVALUATION_STATUS.STALE_SOURCE,
      safeSourceUrl,
      verificationAgeDays,
      staleSourceWarning:
        verificationAgeDays === null
          ? `"${scheme.title}" is missing a last-verified date and is treated as stale.`
          : `"${scheme.title}" was last verified ${verificationAgeDays} days ago (threshold: ${STALE_VERIFICATION_DAYS} days). Re-verify on the official portal.`,
      requiresHumanVerification: true,
    };
  }

  return {
    isClaimedActive: true,
    sourceStatus: SOURCE_EVALUATION_STATUS.VERIFIED_ACTIVE,
    safeSourceUrl,
    verificationAgeDays,
    staleSourceWarning: null,
    requiresHumanVerification: false,
  };
}

export function normalizeArrangementId(arrangement) {
  return VALID_ARRANGEMENTS.has(arrangement) ? arrangement : WORK_ARRANGEMENT_IDS.PLATFORM;
}

export function buildArrangementPath(arrangementId) {
  const normalized = normalizeArrangementId(arrangementId);
  const profile = WORK_ARRANGEMENTS[normalized];
  return {
    ...profile,
    applicableStages: JOURNEY_STAGES.map((stage) => ({
      ...stage,
      arrangementTip: stage.arrangementNotes[normalized] || stage.arrangementNotes.platform,
    })),
  };
}

export function buildEligibilityEvidenceChecklist(arrangementId, currentStates = {}) {
  const normalized = normalizeArrangementId(arrangementId);
  const items = ELIGIBILITY_EVIDENCE_ITEMS.filter((item) =>
    item.arrangements.includes(normalized)
  ).map((item) => ({
    ...item,
    status: currentStates[item.id] || 'pending',
  }));

  return {
    decidesLegalEligibility: false,
    legalEligibilityDecision: 'NOT_DECIDED',
    nonDeterminationNotice: NON_DETERMINATION_NOTICE,
    arrangement: normalized,
    items,
  };
}

export function buildStateJourneyView({
  state = 'Rajasthan',
  district = '',
  arrangement = WORK_ARRANGEMENT_IDS.PLATFORM,
  referenceDate = DEFAULT_REFERENCE_DATE,
  schemes = CENTRAL_AND_STATE_SCHEMES,
} = {}) {
  const normalizedArrangement = normalizeArrangementId(arrangement);
  const trimmedState = typeof state === 'string' && state.trim() ? state.trim() : 'Rajasthan';
  const rawDistrict = typeof district === 'string' ? district.trim().slice(0, 80) : '';
  const districtContainsSensitiveData = Boolean(
    rawDistrict && !validateNoCredentialsOrSensitivePII({ district: rawDistrict }).safe
  );
  const trimmedDistrict = districtContainsSensitiveData ? '' : rawDistrict;

  const evaluated = schemes.map((scheme) => ({
    ...scheme,
    appliesToSelectedArrangement:
      !Array.isArray(scheme.appliesToArrangements) ||
      scheme.appliesToArrangements.includes(normalizedArrangement),
    evaluation: evaluateSchemeSourceStatus(scheme, referenceDate),
  }));

  const centralSchemes = evaluated.filter((s) => s.tier === FRAMEWORK_TIERS.CENTRAL);
  const stateSchemes = evaluated.filter(
    (s) => s.tier === FRAMEWORK_TIERS.STATE && s.state.toLowerCase() === trimmedState.toLowerCase()
  );

  const activeStateSchemesForArrangement = stateSchemes.filter(
    (s) => s.evaluation.isClaimedActive && s.appliesToSelectedArrangement
  );
  const anyActiveStateScheme = stateSchemes.some((s) => s.evaluation.isClaimedActive);

  const catalogGap = STATE_COVERAGE_CATALOG[trimmedState] || DEFAULT_STATE_COVERAGE_GAP;

  let coverageStatus = catalogGap.coverageType;
  let gapMessage = catalogGap.summary;

  if (stateSchemes.length === 0) {
    coverageStatus = 'NO_VERIFIED_STATE_BOARD';
    gapMessage = DEFAULT_STATE_COVERAGE_GAP.summary;
  } else if (!anyActiveStateScheme) {
    coverageStatus =
      stateSchemes.some((s) => s.evaluation.sourceStatus === SOURCE_EVALUATION_STATUS.DRAFT_OR_PROPOSED)
        ? 'DRAFT_ONLY_COVERAGE_GAP'
        : 'UNVERIFIED_OR_STALE_STATE_SCHEME';
    gapMessage = `No verified active state-specific scheme with a fresh dated official source is confirmed for ${trimmedState}. Do not treat unverified, draft, or stale records as active.`;
  } else if (activeStateSchemesForArrangement.length === 0) {
    coverageStatus = 'ARRANGEMENT_NOT_COVERED_BY_STATE_BOARD';
    gapMessage = `${trimmedState} has a dated state platform-worker record, but it may not cover "${WORK_ARRANGEMENTS[normalizedArrangement].label}". Check Central e-Shram and State Unorganised Worker rules.`;
  }

  const staleSourceWarnings = [...centralSchemes, ...stateSchemes]
    .filter((s) => s.evaluation.staleSourceWarning)
    .map((s) => ({
      schemeId: s.id,
      title: s.title,
      tier: s.tier,
      sourceStatus: s.evaluation.sourceStatus,
      message: s.evaluation.staleSourceWarning,
      verificationAgeDays: s.evaluation.verificationAgeDays,
    }));

  const centralAuthorities = [...new Set(centralSchemes.map((scheme) => scheme.authority).filter(Boolean))];
  const stateAuthorities = [...new Set(stateSchemes.map((scheme) => scheme.authority).filter(Boolean))];

  const arrangementPath = buildArrangementPath(normalizedArrangement);
  const eligibilityEvidence = buildEligibilityEvidenceChecklist(normalizedArrangement);

  return {
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    state: trimmedState,
    district: trimmedDistrict,
    jurisdictionScope: {
      central: {
        level: 'CENTRAL',
        label: 'India-wide framework',
        status: 'SOURCE_EVALUATED',
        authorityNames: centralAuthorities,
      },
      state: {
        level: 'STATE',
        state: trimmedState,
        status: 'SOURCE_EVALUATED',
        authorityNames: stateAuthorities,
      },
      district: {
        level: 'DISTRICT',
        district: trimmedDistrict || null,
        authorityNames: [],
        status: districtContainsSensitiveData
          ? 'INPUT_REJECTED_FOR_PRIVACY'
          : trimmedDistrict
            ? 'CONTEXT_ONLY_UNVERIFIED'
            : 'NOT_SELECTED',
        verifiedRuleCount: 0,
        message: districtContainsSensitiveData
          ? 'District context was omitted because the value may contain personal or contact details.'
          : trimmedDistrict
            ? `District context "${trimmedDistrict}" is recorded, but no district-specific registration rule or authority route is verified in this guide.`
            : 'No district-specific registration rule or authority route is verified in this guide.',
      },
    },
    arrangement: normalizedArrangement,
    nonDeterminationNotice: NON_DETERMINATION_NOTICE,
    privacyNotice: PRIVACY_GUARDRAIL_NOTICE,
    centralSchemes,
    stateSchemes,
    hasActiveVerifiedStateScheme: anyActiveStateScheme,
    hasActiveStateSchemeForArrangement: activeStateSchemesForArrangement.length > 0,
    stateCoverageGap: {
      status: coverageStatus,
      hasActiveStateScheme: anyActiveStateScheme,
      hasActiveStateSchemeForArrangement: activeStateSchemesForArrangement.length > 0,
      gapMessage,
      labourDeptUrl: safeHttpUrl(catalogGap.labourDeptUrl) || 'https://clc.gov.in/state-labour-departments/',
    },
    staleSourceWarnings,
    arrangementPath,
    stages: arrangementPath.applicableStages,
    eligibilityEvidence,
    governmentVsPlatformComparison: GOVERNMENT_VS_PLATFORM_COMPARISON,
    glossary: GIG_JOURNEY_GLOSSARY,
  };
}

/**
 * Prepares a local source correction/review item. It does not contact a reviewer,
 * publish a report, or claim that any authority has received it.
 */
export function createSourceCorrectionDraft(input = {}, existingDrafts = []) {
  const payload = input && typeof input === 'object' ? input : {};
  const schemeId = typeof payload.schemeId === 'string' ? payload.schemeId.trim().slice(0, 120) : '';
  const state = typeof payload.state === 'string' ? payload.state.trim().slice(0, 80) : '';
  const district = typeof payload.district === 'string' ? payload.district.trim().slice(0, 80) : '';
  const issueType = payload.issueType;
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  const rawUrl = typeof payload.sourceUrl === 'string' ? payload.sourceUrl.trim() : '';

  if (!schemeId || !state) {
    return { ok: false, error: 'Choose a source record and state before adding a draft.' };
  }
  if (!VALID_SOURCE_REVIEW_ISSUES.has(issueType)) {
    return { ok: false, error: 'Choose a listed source issue type.' };
  }
  if (note.length > 600) {
    return { ok: false, error: 'Keep the source review note to 600 characters or fewer.' };
  }
  const sourceUrl = rawUrl ? safeHttpUrl(rawUrl) : null;
  if (rawUrl && !sourceUrl) {
    return { ok: false, error: 'Use a valid HTTP or HTTPS source URL without embedded credentials.' };
  }
  const safeInput = validateNoCredentialsOrSensitivePII({ schemeId, state, district, note, sourceUrl });
  if (!safeInput.safe) {
    return { ok: false, error: 'Sensitive personal or credential data is not allowed in source review drafts.' };
  }

  const normalizedKey = [schemeId, state, district, issueType, sourceUrl || '']
    .map((part) => String(part).trim().toLowerCase())
    .join('|');
  const drafts = Array.isArray(existingDrafts) ? existingDrafts : [];
  const duplicate = drafts.find((draft) => draft &&
    [draft.schemeId, draft.state, draft.district || '', draft.issueType, draft.sourceUrl || '']
      .map((part) => String(part).trim().toLowerCase())
      .join('|') === normalizedKey
  );
  if (duplicate) return { ok: true, duplicate: true, entry: duplicate };

  const id = payload.id || `source-review-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = payload.createdAt || new Date().toISOString();
  const safeMetadata = validateNoCredentialsOrSensitivePII({ id, createdAt });
  if (!safeMetadata.safe) {
    return { ok: false, error: 'Draft metadata contains a value that cannot be saved safely.' };
  }

  return {
    ok: true,
    duplicate: false,
    entry: {
      id,
      schemeId,
      state,
      district,
      issueType,
      sourceUrl,
      note,
      status: SOURCE_REVIEW_DRAFT_STATUS,
      createdAt,
      submitted: false,
    },
  };
}

export function exportSourceCorrectionDraftsJson(drafts = []) {
  return JSON.stringify({
    exportType: 'LOCAL_SOURCE_REVIEW_DRAFTS',
    submitted: false,
    notice: 'These are user-prepared drafts. No report was sent to a reviewer or authority.',
    drafts: drafts.map((draft) => ({ ...draft, status: SOURCE_REVIEW_DRAFT_STATUS, submitted: false })),
  }, null, 2);
}

export function getApplicableDocumentTemplates(arrangementId) {
  const normalized = normalizeArrangementId(arrangementId);
  return DOCUMENT_READINESS_TEMPLATES.filter((doc) => doc.arrangements.includes(normalized));
}

export function validateDocumentReadinessUpdate(update = {}) {
  const piiCheck = validateNoCredentialsOrSensitivePII(update);
  if (!piiCheck.safe) {
    return {
      ok: false,
      error: `Sensitive personal data or credentials blocked (${piiCheck.violations.join(', ')}). Keep Aadhaar, PAN, OTPs, bank accounts, and files offline.`,
    };
  }
  const status = update.status || DOCUMENT_READINESS_STATUS.MISSING;
  if (!VALID_DOC_STATUSES.has(status)) {
    return { ok: false, error: `Invalid document readiness status: ${status}` };
  }
  return {
    ok: true,
    value: {
      status,
      note: typeof update.note === 'string' ? update.note.trim().slice(0, 240) : '',
      updatedAt: new Date().toISOString(),
    },
  };
}

export function summarizeDocumentReadiness(docStates = {}, arrangementId = WORK_ARRANGEMENT_IDS.PLATFORM) {
  const templates = getApplicableDocumentTemplates(arrangementId);
  const counts = {
    total: templates.length,
    ready: 0,
    needs_correction: 0,
    missing: 0,
    not_applicable: 0,
  };
  for (const tpl of templates) {
    const status = docStates[tpl.id]?.status || DOCUMENT_READINESS_STATUS.MISSING;
    if (status === DOCUMENT_READINESS_STATUS.READY) counts.ready += 1;
    else if (status === DOCUMENT_READINESS_STATUS.NEEDS_CORRECTION) counts.needs_correction += 1;
    else if (status === DOCUMENT_READINESS_STATUS.NOT_APPLICABLE) counts.not_applicable += 1;
    else counts.missing += 1;
  }
  return counts;
}

export function createTimelineEntry(input = {}) {
  const piiCheck = validateNoCredentialsOrSensitivePII(input);
  if (!piiCheck.safe) {
    return {
      ok: false,
      error: `Sensitive personal data or credentials blocked (${piiCheck.violations.join(', ')}). Use masked references only.`,
    };
  }

  const stage = JOURNEY_STAGE_IDS.includes(input.stage) ? input.stage : 'registration';
  const status = VALID_TIMELINE_STATUS_IDS.has(input.status) ? input.status : 'drafting';
  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 120) : '';
  if (!title) {
    return { ok: false, error: 'Timeline entry title is required.' };
  }

  const date = typeof input.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.date.trim())
    ? input.date.trim()
    : DEFAULT_REFERENCE_DATE;

  const entry = {
    id: input.id || `tl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    stage,
    status,
    title,
    date,
    portalOrOffice: typeof input.portalOrOffice === 'string' ? input.portalOrOffice.trim().slice(0, 100) : '',
    maskedRef: typeof input.maskedRef === 'string' ? input.maskedRef.trim().slice(0, 60) : '',
    remarks: typeof input.remarks === 'string' ? input.remarks.trim().slice(0, 260) : '',
    updatedAt: new Date().toISOString(),
  };

  return { ok: true, entry };
}

export function updateTimelineEntry(entries = [], id, patch = {}) {
  const piiCheck = validateNoCredentialsOrSensitivePII(patch);
  if (!piiCheck.safe) {
    return {
      ok: false,
      entries,
      error: `Sensitive personal data or credentials blocked (${piiCheck.violations.join(', ')}).`,
    };
  }

  let found = false;
  const nextEntries = entries.map((item) => {
    if (item.id !== id) return item;
    found = true;
    const nextStatus =
      patch.status && VALID_TIMELINE_STATUS_IDS.has(patch.status) ? patch.status : item.status;
    const nextStage =
      patch.stage && JOURNEY_STAGE_IDS.includes(patch.stage) ? patch.stage : item.stage;
    const nextDate =
      typeof patch.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(patch.date.trim())
        ? patch.date.trim()
        : item.date;
    return {
      ...item,
      stage: nextStage,
      status: nextStatus,
      date: nextDate,
      title: typeof patch.title === 'string' && patch.title.trim() ? patch.title.trim().slice(0, 120) : item.title,
      portalOrOffice:
        typeof patch.portalOrOffice === 'string'
          ? patch.portalOrOffice.trim().slice(0, 100)
          : item.portalOrOffice,
      maskedRef:
        typeof patch.maskedRef === 'string' ? patch.maskedRef.trim().slice(0, 60) : item.maskedRef,
      remarks: typeof patch.remarks === 'string' ? patch.remarks.trim().slice(0, 260) : item.remarks,
      updatedAt: new Date().toISOString(),
    };
  });

  if (!found) {
    return { ok: false, entries, error: `Timeline entry "${id}" not found.` };
  }
  return { ok: true, entries: nextEntries };
}

export function sortTimelineEntries(entries = []) {
  return [...entries].sort((a, b) => {
    const aDate = a.date || '';
    const bDate = b.date || '';
    if (aDate !== bDate) return aDate < bDate ? -1 : 1;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

export function buildPrintableJourneySummary({
  state = 'Rajasthan',
  district = '',
  arrangement = WORK_ARRANGEMENT_IDS.PLATFORM,
  docStates = {},
  evidenceStates = {},
  timelineEntries = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const journey = buildStateJourneyView({ state, district, arrangement, referenceDate });
  const readinessSummary = summarizeDocumentReadiness(docStates, arrangement);
  const evidence = buildEligibilityEvidenceChecklist(arrangement, evidenceStates);
  const sortedTimeline = sortTimelineEntries(timelineEntries);

  return {
    generatedAt: new Date().toISOString(),
    referenceDate,
    state: journey.state,
    district: journey.district,
    jurisdictionScope: journey.jurisdictionScope,
    arrangement: journey.arrangement,
    arrangementLabel: journey.arrangementPath.label,
    nonDeterminationNotice: NON_DETERMINATION_NOTICE,
    privacyNotice: PRIVACY_GUARDRAIL_NOTICE,
    stateCoverageGap: journey.stateCoverageGap,
    centralSchemes: journey.centralSchemes.map((s) => ({
      id: s.id,
      title: s.title,
      sourceStatus: s.evaluation.sourceStatus,
      isClaimedActive: s.evaluation.isClaimedActive,
      versionDate: s.versionDate,
      lastVerifiedAt: s.lastVerifiedAt,
      url: s.evaluation.safeSourceUrl,
    })),
    stateSchemes: journey.stateSchemes.map((s) => ({
      id: s.id,
      title: s.title,
      sourceStatus: s.evaluation.sourceStatus,
      isClaimedActive: s.evaluation.isClaimedActive,
      versionDate: s.versionDate,
      lastVerifiedAt: s.lastVerifiedAt,
      url: s.evaluation.safeSourceUrl,
    })),
    staleSourceWarnings: journey.staleSourceWarnings,
    evidenceChecklist: evidence.items,
    documentReadiness: {
      summary: readinessSummary,
      items: getApplicableDocumentTemplates(arrangement).map((tpl) => ({
        id: tpl.id,
        label: tpl.label,
        stage: tpl.stage,
        status: docStates[tpl.id]?.status || DOCUMENT_READINESS_STATUS.MISSING,
        note: docStates[tpl.id]?.note || '',
      })),
    },
    timeline: sortedTimeline,
  };
}

export function exportJourneySummaryMarkdown(summary) {
  const lines = [
    '# Gig & Platform Worker Social Security Registration Journey Summary',
    '',
    `- **Generated At**: ${summary.generatedAt}`,
    `- **State / UT**: ${summary.state}`,
    `- **District context**: ${summary.district || 'Not provided'} (district-specific rules are not verified by this guide)`,
    `- **Work Arrangement**: ${summary.arrangementLabel}`,
    `- **State Coverage Status**: ${summary.stateCoverageGap.status}`,
    '',
    `> ${summary.nonDeterminationNotice}`,
    '',
    '## State Coverage & Gap Assessment',
    summary.stateCoverageGap.gapMessage,
    '',
    '## Central Framework Sources',
    ...summary.centralSchemes.map(
      (s) => `- ${s.title} [${s.sourceStatus}] (Version: ${s.versionDate || 'MISSING'}, Verified: ${s.lastVerifiedAt || 'MISSING'}) — ${s.url || 'URL unavailable'}`
    ),
    '',
    '## State-Specific Implementation',
    ...(summary.stateSchemes.length > 0
      ? summary.stateSchemes.map(
          (s) => `- ${s.title} [${s.sourceStatus}] (Active Claim: ${s.isClaimedActive ? 'YES' : 'NO'}, Version: ${s.versionDate || 'MISSING'}, Verified: ${s.lastVerifiedAt || 'MISSING'}) — ${s.url || 'URL unavailable'}`
        )
      : ['- No verified state-specific gig welfare board recorded for this state.']),
    '',
    '## Stale-Source & Unverified Warnings',
    ...(summary.staleSourceWarnings.length > 0
      ? summary.staleSourceWarnings.map((w) => `- [${w.sourceStatus}] ${w.message}`)
      : ['- None']),
    '',
    '## Eligibility Evidence Checklist (Preparation Only)',
    ...summary.evidenceChecklist.map((e) => `- [${e.status}] ${e.title}`),
    '',
    '## Document Readiness Workspace',
    `Ready: ${summary.documentReadiness.summary.ready}/${summary.documentReadiness.summary.total}`,
    ...summary.documentReadiness.items.map(
      (d) => `- [${d.status}] ${d.label}${d.note ? ` — Note: ${d.note}` : ''}`
    ),
    '',
    '## Manual Status Timeline',
    ...(summary.timeline.length > 0
      ? summary.timeline.map(
          (t) => `- ${t.date} | ${t.stage} | ${t.status} | ${t.title}${t.maskedRef ? ` (Ref: ${t.maskedRef})` : ''}`
        )
      : ['- No timeline entries recorded.']),
    '',
  ];
  return lines.join('\n');
}

export function exportJourneySummaryJson(summary) {
  return JSON.stringify(summary, null, 2);
}

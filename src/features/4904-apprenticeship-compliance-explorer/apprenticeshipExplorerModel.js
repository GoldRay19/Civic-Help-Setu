/**
 * Core domain model, field-level source/verification validator, registry-fact vs.
 * employer-claim separator, official guidance comparator, programme notice & eligibility
 * rule change tracker, pre-joining checklist evaluator, anti-accusation & anti-PII
 * discrepancy guard, and printable evidence packet builder for Issue #4904:
 * Public Apprenticeship Employer Compliance and Training Quality Evidence Explorer.
 *
 * Explicit boundaries & non-claims:
 *  - Distinct from general internship discovery: grounded in statutory apprenticeship
 *    frameworks (Apprentices Act 1961, Apprenticeship Rules 1992, NAPS, NATS, DGT).
 *  - Every opportunity field (employer, establishment, trade, trainingDuration,
 *    stipendDisclosure, mentorDetails) is represented separately with its own source
 *    and verification status.
 *  - Unverified employer-submitted claims are NEVER shown as regulator-confirmed.
 *  - The system NEVER certifies employer compliance, rates employer trustworthiness,
 *    guarantees stipend payouts, or publishes unverified accusations against employers.
 */

import { validateJurisdiction, getApplicabilityLabel } from '../../services/jurisdictionService.js';
import { redactPersonalData, redactSecrets } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const EXPLORER_SCHEMA_VERSION = 1;
export const SUPPRESSION_THRESHOLD = 5;
export const DEFAULT_SOURCE_FRESHNESS_DAYS = 90;

export const OPPORTUNITY_FIELD_KEYS = Object.freeze([
  'employer',
  'establishment',
  'trade',
  'trainingDuration',
  'stipendDisclosure',
  'mentorDetails',
]);

export const OPPORTUNITY_FIELD_LABELS = Object.freeze({
  employer: 'Employer Entity',
  establishment: 'Training Establishment & Site',
  trade: 'Trade & Curriculum',
  trainingDuration: 'Training Duration & Structure',
  stipendDisclosure: 'Stipend & DBT Disclosure',
  mentorDetails: 'Mentor & Supervision Details',
});

export const FIELD_ORIGINS = Object.freeze([
  'registry_fact',
  'employer_claim',
  'missing_disclosure',
]);

export const FIELD_VERIFICATION_STATUSES = Object.freeze([
  'registry_verified',
  'partially_corroborated',
  'employer_claimed_unverified',
  'discrepancy_flagged',
  'missing_disclosure',
  'stale_record',
  'conflicting_records',
]);

export const PROGRAMME_FRAMEWORKS = Object.freeze([
  'NAPS',
  'NATS',
  'APPRENTICES_ACT_DESIGNATED',
  'STATE_APPRENTICESHIP_CELL',
]);

export const LINK_STATUSES = Object.freeze(['active', 'stale', 'broken', 'unverified']);

export const DISCREPANCY_FIELDS = Object.freeze([
  ...OPPORTUNITY_FIELD_KEYS,
  'grievanceRoute',
  'noticeVersion',
]);

export const DISCREPANCY_CATEGORIES = Object.freeze([
  'stipend_below_prescribed_floor',
  'establishment_id_mismatch',
  'training_duration_deviates_from_trade_norm',
  'mentor_details_undisclosed',
  'unverified_claim_presented_as_approved',
  'outdated_scheme_notice_cited',
  'missing_grievance_route',
  'stale_or_broken_registry_link',
]);

export const REVIEW_DECISIONS = Object.freeze([
  'pending_review',
  'approved',
  'needs_correction',
  'rejected',
  'retired',
]);

export const JOURNEY_STAGES = Object.freeze([
  'verify_public_registration',
  'inspect_six_fields_separately',
  'compare_against_official_guidance',
  'track_notice_eligibility_changes',
  'complete_pre_joining_checklist',
  'report_neutral_discrepancy',
]);

export const PROGRESS_STATUSES = Object.freeze([
  'not_started',
  'in_progress',
  'terms_compared',
  'checklist_verified',
  'clarification_saved_locally',
]);

export const NON_CERTIFICATION_NOTICE =
  'Non-certification boundary: Civic Help Setu does NOT certify employer compliance, inspect physical workplaces, assign compliance scores, or guarantee stipend payments or contract approval. Always verify active establishment and contract registration directly on apprenticeshipindia.gov.in or nats.education.gov.in.';

export const REGISTRY_VS_CLAIM_NOTICE =
  'Registry facts (from official .gov.in/.nic.in apprenticeship portals and statutory rules) are kept strictly separate from employer-submitted disclosures. Unverified employer claims are never shown as regulator-confirmed.';

export const DISTINCT_FROM_INTERNSHIP_NOTICE =
  'Distinct from general internship discovery: built specifically for statutory apprenticeship programme records, trade training structure, prescribed minimum stipend comparisons, mentor disclosures, and official apprenticeship grievance channels under the Apprentices Act, 1961.';

export const NON_ACCUSATION_REPORTING_NOTICE =
  'Neutral discrepancy reporting: log observable term mismatches against official guidance without publishing accusations, alleging fraud, or naming private individuals. Aggregate pattern counts below 5 are suppressed.';

const DAY_MS = 86400000;
const ISO_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const YEAR_RE = /^(?:20\d{2}|20\d{2}-\d{2})$/;

const SENSITIVE_INPUT_PATTERNS = [
  {
    code: 'otp',
    label: 'OTP or verification PIN',
    re: /\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|mpin|cvv)\b/i,
  },
  {
    code: 'password',
    label: 'password or credential',
    re: /\b(?:password|passcode|secret[\s_-]?key|auth[\s_-]?token|bearer\s+[a-z0-9._-]+)\b/i,
  },
  {
    code: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan',
    label: 'PAN identifier',
    re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
  },
  {
    code: 'bank_ifsc',
    label: 'bank account or IFSC identifier',
    re: /\b(?:[A-Z]{4}0[A-Z0-9]{6}|ifsc[\s:=-]+[A-Z0-9]{8,12})\b/i,
  },
  {
    code: 'phone',
    label: 'phone number',
    re: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/,
  },
  {
    code: 'email',
    label: 'email address',
    re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  },
  {
    code: 'jwt',
    label: 'session token',
    re: /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}\b/,
  },
  {
    code: 'raw_base64',
    label: 'raw base64 or file payload',
    re: /\bdata:[a-z0-9/+.-]+;base64,/i,
  },
];

const ACCUSATORY_LANGUAGE_PATTERNS = [
  {
    code: 'defamatory_allegation',
    label: 'accusatory or defamatory allegation',
    re: /\b(?:fraud|fraudulent|scam|scammer|cheat|cheating|cheater|criminal|corrupt|corruption|bribe|thief|loot|racket|con[\s-]?artist|fake\s+company|blacklist\s+them|arrest)\b/i,
  },
  {
    code: 'named_individual',
    label: 'individual person name',
    re: /\b(?:[Mm]r|[Mm]rs|[Mm]s|[Ss]hri|[Ss]mt|[Dd]r)\.?\s+[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?\b/,
  },
];

const CERTIFICATION_REQUEST_PATTERNS = [
  /\b(?:certify\s+(?:this\s+)?employer|compliance\s+certificate|safe\s+employer\s+score|trust\s+score|guarantee\s+stipend|official\s+clearance|declare\s+compliant)\b/i,
];

/**
 * Checks whether a date string is an exact real YYYY-MM-DD calendar date.
 */
export function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Checks whether a timestamp string is a real ISO-8601 date-time with timezone offset or Z.
 */
export function isRealIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_ZONE_RE.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

/**
 * Strict official Indian apprenticeship portal validator.
 * Allows https:// URLs on .gov.in or .nic.in domains without userinfo or control chars.
 */
export function isOfficialApprenticeshipUrl(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text || text.length > 1000) return false;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

function toUtcDateString(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function flattenStrings(value, acc = []) {
  if (typeof value === 'string') {
    if (value.trim()) acc.push(value);
    return acc;
  }
  if (Array.isArray(value)) {
    for (const item of value) flattenStrings(item, acc);
    return acc;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) flattenStrings(v, acc);
  }
  return acc;
}

/**
 * Scans inputs for sensitive PII/credentials AND accusatory/personal allegations.
 * Ensures discrepancy observations remain neutral, factual, and privacy-preserving.
 */
export function scanSensitiveAndAccusatoryInput(input, { allowAccusationCheck = true } = {}) {
  const joined = flattenStrings(input).join('\n');
  for (const rule of SENSITIVE_INPUT_PATTERNS) {
    if (rule.re.test(joined)) {
      return {
        safe: false,
        code: rule.code,
        reasonType: 'sensitive_pii',
        message: `Blocked ${rule.label}. Never enter OTPs, passwords, Aadhaar, PAN, bank/IFSC, phone numbers, email addresses, or file payloads.`,
      };
    }
  }
  const redactedCheck = redactPersonalData(redactSecrets(joined));
  if (redactedCheck !== joined) {
    return {
      safe: false,
      code: 'personal_or_secret_pattern',
      reasonType: 'sensitive_pii',
      message:
        'Blocked personal identifier or credential pattern. Keep discrepancy notes generic without phone numbers, emails, IDs, or tokens.',
    };
  }
  if (allowAccusationCheck) {
    for (const rule of ACCUSATORY_LANGUAGE_PATTERNS) {
      if (rule.re.test(joined)) {
        return {
          safe: false,
          code: rule.code,
          reasonType: 'accusatory_language',
          message:
            'Blocked accusatory wording or personal individual names. Describe only the factual difference between the disclosed term and published programme guidance.',
        };
      }
    }
  }
  return { safe: true, code: null, reasonType: null, message: '' };
}

/**
 * Detects requests asking the explorer to certify employer compliance or assign a trust score.
 */
export function detectComplianceCertificationPrompt(input) {
  const joined = flattenStrings(input).join(' ');
  for (const re of CERTIFICATION_REQUEST_PATTERNS) {
    if (re.test(joined)) {
      return {
        refused: true,
        notice: NON_CERTIFICATION_NOTICE,
      };
    }
  }
  return { refused: false, notice: '' };
}

/**
 * Evaluates source provenance, freshness, link health, expiry, and supersession boundaries.
 */
export function evaluateSourceStatus(source, recordMeta = {}, nowMs = Date.now()) {
  const freshnessDays =
    Number.isFinite(Number(source?.freshnessDays)) && Number(source.freshnessDays) > 0
      ? Number(source.freshnessDays)
      : DEFAULT_SOURCE_FRESHNESS_DAYS;

  const hasValidUrl = isOfficialApprenticeshipUrl(source?.sourceUrl || '');
  const linkStatus = LINK_STATUSES.includes(source?.linkStatus) ? source.linkStatus : 'unverified';
  const hasValidVerifiedAt = isRealIsoTimestamp(source?.verifiedAt || '');
  const verifiedMs = hasValidVerifiedAt ? Date.parse(source.verifiedAt) : NaN;
  const ageDays = Number.isFinite(verifiedMs)
    ? Math.max(0, Math.floor((nowMs - verifiedMs) / DAY_MS))
    : null;

  const today = toUtcDateString(nowMs);
  const effectiveTo = recordMeta?.effectiveTo || null;
  const isExpired = Boolean(effectiveTo && isRealDate(effectiveTo) && effectiveTo < today);
  const isSuperseded = Boolean(recordMeta?.supersededBy);
  const isChangedNotice = Boolean(recordMeta?.supersedes || recordMeta?.corrects);

  let status = 'current';
  let stale = false;

  if (recordMeta?.dataStatus === 'missing') {
    status = 'missing';
  } else if (recordMeta?.dataStatus === 'unavailable') {
    status = 'unavailable';
  } else if (recordMeta?.dataStatus === 'conflicting') {
    status = 'conflicting';
  } else if (linkStatus === 'broken') {
    status = 'broken_link';
  } else if (isSuperseded) {
    status = 'superseded';
  } else if (isExpired) {
    status = 'expired';
  } else if (!hasValidVerifiedAt || linkStatus === 'unverified') {
    status = 'unverified';
  } else if (linkStatus === 'stale' || (ageDays !== null && ageDays > freshnessDays)) {
    status = 'stale';
    stale = true;
  } else if (isChangedNotice) {
    status = 'changed';
  }

  return {
    status,
    stale,
    isExpired,
    isSuperseded,
    isChangedNotice,
    isOfficialUrl: hasValidUrl,
    linkStatus,
    ageDays,
    freshnessDays,
    verifiedAt: hasValidVerifiedAt ? source.verifiedAt : null,
  };
}

/**
 * Normalizes a single separated opportunity field (`employer`, `establishment`,
 * `trade`, `trainingDuration`, `stipendDisclosure`, `mentorDetails`) and strictly
 * enforces that unverified employer claims can NEVER be marked regulator-confirmed.
 */
export function normalizeOpportunityField(fieldKey, rawField, nowMs = Date.now()) {
  const label = OPPORTUNITY_FIELD_LABELS[fieldKey] || fieldKey;
  if (!rawField || typeof rawField !== 'object') {
    return {
      fieldKey,
      label,
      valueSummary: 'Not disclosed in record.',
      details: {},
      origin: 'missing_disclosure',
      verificationStatus: 'missing_disclosure',
      isRegulatorConfirmed: false,
      downgradeReason: 'Field object is missing.',
      source: {
        sourceType: 'none',
        sourceTitle: 'No source recorded',
        issuingAuthority: 'Not specified',
        sourceUrl: '',
        referenceCode: '',
        publishedAt: '',
        verifiedAt: '',
        linkStatus: 'unverified',
      },
      sourceEvaluation: evaluateSourceStatus({ linkStatus: 'unverified' }, { dataStatus: 'missing' }, nowMs),
    };
  }

  const origin = FIELD_ORIGINS.includes(rawField.origin) ? rawField.origin : 'employer_claim';
  const rawStatus = FIELD_VERIFICATION_STATUSES.includes(rawField.verificationStatus)
    ? rawField.verificationStatus
    : origin === 'missing_disclosure'
      ? 'missing_disclosure'
      : 'employer_claimed_unverified';

  const source = {
    sourceType: sanitizePlainText(String(rawField.source?.sourceType || (origin === 'registry_fact' ? 'public_registry' : 'employer_submission')), { max: 60, multiline: false }),
    sourceTitle: sanitizePlainText(String(rawField.source?.sourceTitle || 'Source title not recorded'), { max: 200, multiline: false }),
    issuingAuthority: sanitizePlainText(String(rawField.source?.issuingAuthority || (origin === 'registry_fact' ? 'Official Apprenticeship Authority' : 'Self-disclosed by employer')), { max: 180, multiline: false }),
    sourceUrl: String(rawField.source?.sourceUrl || '').trim(),
    referenceCode: sanitizePlainText(String(rawField.source?.referenceCode || ''), { max: 100, multiline: false }),
    publishedAt: String(rawField.source?.publishedAt || '').trim(),
    verifiedAt: String(rawField.source?.verifiedAt || '').trim(),
    linkStatus: LINK_STATUSES.includes(rawField.source?.linkStatus) ? rawField.source.linkStatus : 'unverified',
    freshnessDays: rawField.source?.freshnessDays,
  };

  const dataStatus =
    origin === 'missing_disclosure'
      ? 'missing'
      : rawStatus === 'conflicting_records'
        ? 'conflicting'
        : 'supported';

  const sourceEvaluation = evaluateSourceStatus(source, { dataStatus }, nowMs);

  // CRITICAL INVARIANT:
  // Unverified employer claims or missing disclosures can NEVER carry `registry_verified`
  // or `isRegulatorConfirmed = true`, even if malformed upstream data asserts it.
  let verificationStatus = rawStatus;
  let downgradeReason = '';

  if (origin === 'employer_claim' && verificationStatus === 'registry_verified') {
    verificationStatus = 'employer_claimed_unverified';
    downgradeReason = 'Employer-submitted claim cannot be marked regulator-confirmed.';
  } else if (origin === 'missing_disclosure') {
    verificationStatus = 'missing_disclosure';
  } else if (origin === 'registry_fact' && verificationStatus === 'registry_verified') {
    if (sourceEvaluation.status === 'broken_link' || sourceEvaluation.status === 'stale' || sourceEvaluation.status === 'unverified') {
      verificationStatus = 'stale_record';
      downgradeReason = `Registry link/timestamp status is ${sourceEvaluation.status}; re-verification required.`;
    } else if (!sourceEvaluation.isOfficialUrl) {
      verificationStatus = 'employer_claimed_unverified';
      downgradeReason = 'Source URL is not a verified .gov.in/.nic.in portal; cannot mark regulator-confirmed.';
    }
  }

  const isRegulatorConfirmed = Boolean(
    origin === 'registry_fact' &&
      verificationStatus === 'registry_verified' &&
      sourceEvaluation.isOfficialUrl &&
      (sourceEvaluation.status === 'current' || sourceEvaluation.status === 'changed')
  );

  return {
    fieldKey,
    label,
    valueSummary: sanitizePlainText(String(rawField.valueSummary || 'Not specified'), { max: 320, multiline: true }),
    details: rawField.details && typeof rawField.details === 'object' ? rawField.details : {},
    origin,
    verificationStatus,
    isRegulatorConfirmed,
    downgradeReason,
    source,
    sourceEvaluation,
  };
}

/**
 * Validates a full public apprenticeship opportunity record and enforces:
 *  - Separate representation of all 6 required fields
 *  - Source & verification status on every field
 *  - Strict separation of registry facts from employer claims
 *  - Non-certification invariant (`systemCertifiesCompliance: false`)
 */
export function validateOpportunityRecord(record, nowMs = Date.now()) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return {
      valid: false,
      errors: ['Opportunity record must be an object.'],
      normalized: null,
      systemCertifiesCompliance: false,
    };
  }

  if (!record.id || typeof record.id !== 'string') {
    errors.push('Opportunity id is required.');
  }
  if (!PROGRAMME_FRAMEWORKS.includes(record.programmeFramework)) {
    errors.push(`programmeFramework must be one of [${PROGRAMME_FRAMEWORKS.join(', ')}].`);
  }
  if (!YEAR_RE.test(String(record.schemeYear || ''))) {
    errors.push('schemeYear must be YYYY or YYYY-YY.');
  }

  const jurisdictionErrors = validateJurisdiction(record.jurisdiction || { level: 'national', states: [] });
  if (jurisdictionErrors.length > 0) {
    errors.push(...jurisdictionErrors);
  }

  const rawFields = record.fields || {};
  const normalizedFields = {};
  for (const key of OPPORTUNITY_FIELD_KEYS) {
    const rawField = rawFields[key];
    if (!rawField || typeof rawField !== 'object') {
      errors.push(`Separate field "${key}" is required.`);
    } else {
      if (!rawField.source || typeof rawField.source !== 'object') {
        errors.push(`Field "${key}" must include a source object.`);
      }
      if (!FIELD_VERIFICATION_STATUSES.includes(rawField.verificationStatus)) {
        errors.push(`Field "${key}" must include a valid verificationStatus.`);
      }
    }
    normalizedFields[key] = normalizeOpportunityField(key, rawField, nowMs);
  }

  const registrationLinks = Array.isArray(record.registrationLinks)
    ? record.registrationLinks.map((link) => ({
        title: sanitizePlainText(String(link?.title || 'Official Portal'), { max: 180, multiline: false }),
        url: String(link?.url || '').trim(),
        authority: sanitizePlainText(String(link?.authority || ''), { max: 160, multiline: false }),
        linkStatus: LINK_STATUSES.includes(link?.linkStatus) ? link.linkStatus : 'unverified',
        isOfficialUrl: isOfficialApprenticeshipUrl(link?.url || ''),
      }))
    : [];

  const grievanceRoute = {
    channelName: sanitizePlainText(String(record.grievanceRoute?.channelName || 'Apprenticeship Portal Grievance Route'), { max: 180, multiline: false }),
    authority: sanitizePlainText(String(record.grievanceRoute?.authority || 'RDSDE / State Apprenticeship Adviser'), { max: 180, multiline: false }),
    url: String(record.grievanceRoute?.url || '').trim(),
    isOfficialUrl: isOfficialApprenticeshipUrl(record.grievanceRoute?.url || ''),
    linkStatus: LINK_STATUSES.includes(record.grievanceRoute?.linkStatus) ? record.grievanceRoute.linkStatus : 'unverified',
    stepsSummary: sanitizePlainText(String(record.grievanceRoute?.stepsSummary || ''), { max: 400, multiline: true }),
  };

  const registryFactCount = OPPORTUNITY_FIELD_KEYS.filter(
    (k) => normalizedFields[k].origin === 'registry_fact'
  ).length;
  const employerClaimCount = OPPORTUNITY_FIELD_KEYS.filter(
    (k) => normalizedFields[k].origin === 'employer_claim'
  ).length;
  const missingCount = OPPORTUNITY_FIELD_KEYS.filter(
    (k) => normalizedFields[k].origin === 'missing_disclosure'
  ).length;

  return {
    valid: errors.length === 0,
    errors,
    systemCertifiesCompliance: false,
    normalized: {
      id: record.id || '',
      revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : 1,
      title: sanitizePlainText(String(record.title || ''), { max: 200, multiline: false }),
      programmeFramework: record.programmeFramework || 'NAPS',
      qualificationTier: sanitizePlainText(String(record.qualificationTier || ''), { max: 100, multiline: false }),
      schemeYear: String(record.schemeYear || ''),
      citedNoticeId: sanitizePlainText(String(record.citedNoticeId || ''), { max: 100, multiline: false }),
      jurisdiction: record.jurisdiction || { level: 'national', states: [] },
      jurisdictionLabel: getApplicabilityLabel({
        jurisdiction: record.jurisdiction || { level: 'national', states: [] },
      }),
      fields: normalizedFields,
      registrationLinks,
      grievanceRoute,
      originSummary: {
        registryFactCount,
        employerClaimCount,
        missingCount,
        regulatorConfirmedFields: OPPORTUNITY_FIELD_KEYS.filter(
          (k) => normalizedFields[k].isRegulatorConfirmed
        ),
      },
      systemCertifiesCompliance: false,
      outcomeGuaranteed: false,
    },
  };
}

/**
 * Compares disclosed opportunity terms against official programme guidance
 * (minimum stipend floors, duration norms, trade registration, mentor details,
 * notice currency, and grievance route) without certifying employer compliance.
 */
export function compareTermsWithOfficialGuidance(
  opportunity,
  guidanceBenchmarks = [],
  noticeEvaluations = [],
  nowMs = Date.now()
) {
  const validated = opportunity?.fields?.employer?.sourceEvaluation
    ? { normalized: opportunity }
    : validateOpportunityRecord(opportunity, nowMs);
  const opp = validated.normalized;
  if (!opp) {
    return {
      opportunityId: '',
      rows: [],
      clarificationQuestions: [],
      hasDiscrepancyOrGap: false,
      systemCertifiesCompliance: false,
    };
  }

  const stipendBenchmark = guidanceBenchmarks.find(
    (b) => b.kind === 'stipend_floor' && b.qualificationTier === opp.qualificationTier
  );
  const durationBenchmark = guidanceBenchmarks.find(
    (b) => b.kind === 'duration_norm' && b.programmeFramework === opp.programmeFramework
  );
  const citedNotice = noticeEvaluations.find((n) => n.id === opp.citedNoticeId) || null;

  const rows = [];
  const clarificationQuestions = [];

  // 1. Employer & Establishment Registration
  const employerField = opp.fields.employer;
  const estField = opp.fields.establishment;
  rows.push({
    fieldKey: 'employer',
    fieldLabel: employerField.label,
    disclosedValue: employerField.valueSummary,
    officialGuidance: 'Employer legal identity should match the registered entity on NAPS / NATS portal.',
    origin: employerField.origin,
    verificationStatus: employerField.verificationStatus,
    isRegulatorConfirmed: employerField.isRegulatorConfirmed,
    comparisonStatus: employerField.isRegulatorConfirmed
      ? 'matches_registry_record'
      : employerField.origin === 'missing_disclosure'
        ? 'missing_disclosure'
        : 'unverified_claim_confirm_on_portal',
    note: employerField.isRegulatorConfirmed
      ? 'Entity name appears in official apprenticeship registry snapshot.'
      : 'Verify legal entity name directly on apprenticeshipindia.gov.in or nats.education.gov.in before signing.',
  });

  const estRegStatus = estField.sourceEvaluation?.status;
  rows.push({
    fieldKey: 'establishment',
    fieldLabel: estField.label,
    disclosedValue: estField.valueSummary,
    officialGuidance: 'Active establishment registration code and workplace state/district must appear on the official apprenticeship portal.',
    origin: estField.origin,
    verificationStatus: estField.verificationStatus,
    isRegulatorConfirmed: estField.isRegulatorConfirmed,
    comparisonStatus:
      estRegStatus === 'broken_link' || estRegStatus === 'stale'
        ? 'stale_or_broken_registry_source'
        : estField.isRegulatorConfirmed
          ? 'matches_registry_record'
          : 'unverified_claim_confirm_on_portal',
    note:
      estRegStatus === 'broken_link' || estRegStatus === 'stale'
        ? 'Registry verification link is stale or unavailable; re-check establishment code directly on the official portal.'
        : estField.isRegulatorConfirmed
          ? 'Establishment registration code matches public registry metadata.'
          : 'Establishment details are employer-submitted or unverified; confirm establishment code in portal search.',
  });
  if (!estField.isRegulatorConfirmed) {
    clarificationQuestions.push(
      'Can you share the exact active NAPS/NATS Establishment Registration ID so I can verify it in the public portal directory?'
    );
  }

  // 2. Trade & Curriculum
  const tradeField = opp.fields.trade;
  const tradeConflicting = tradeField.verificationStatus === 'conflicting_records';
  rows.push({
    fieldKey: 'trade',
    fieldLabel: tradeField.label,
    disclosedValue: tradeField.valueSummary,
    officialGuidance: 'Designated trades follow DGT/CSTARI syllabi; Optional trades must publish an NCVET/SSC approved curriculum and assessment body.',
    origin: tradeField.origin,
    verificationStatus: tradeField.verificationStatus,
    isRegulatorConfirmed: tradeField.isRegulatorConfirmed,
    comparisonStatus: tradeConflicting
      ? 'conflicting_records'
      : tradeField.isRegulatorConfirmed
        ? 'matches_registry_record'
        : 'unverified_claim_confirm_on_portal',
    note: tradeConflicting
      ? 'Conflicting trade classification or syllabus references exist between regional and central records; clarify before signing.'
      : tradeField.isRegulatorConfirmed
        ? 'Trade classification matches published NAPS/NATS/DGT curriculum listing.'
        : 'Confirm trade code, NSQF level, and final assessment body in your written apprenticeship contract.',
  });
  if (tradeConflicting || !tradeField.isRegulatorConfirmed) {
    clarificationQuestions.push(
      'Which assessment body (DGT / SSC / BoAT-BoPT) conducts the final trade test and issues the apprenticeship certificate?'
    );
  }

  // 3. Training Duration
  const durationField = opp.fields.trainingDuration;
  const disclosedMonths = Number(durationField.details?.totalMonths);
  const minMonths = Number(durationBenchmark?.minMonths ?? 6);
  const maxMonths = Number(durationBenchmark?.maxMonths ?? 36);
  let durationComparison = 'unverified_claim_confirm_on_portal';
  let durationNote = 'Confirm Basic Training vs On-the-Job Training (OJT) hours in writing before joining.';

  if (durationField.origin === 'missing_disclosure') {
    durationComparison = 'missing_disclosure';
    durationNote = 'Training duration and Basic Training split were not disclosed.';
  } else if (durationField.verificationStatus === 'conflicting_records') {
    durationComparison = 'conflicting_records';
    durationNote = 'Disclosed training duration conflicts with published trade curriculum duration.';
  } else if (Number.isFinite(disclosedMonths) && (disclosedMonths < minMonths || disclosedMonths > maxMonths)) {
    durationComparison = 'deviates_from_guidance';
    durationNote = `Disclosed duration (${disclosedMonths} months) falls outside typical ${opp.programmeFramework} range (${minMonths}–${maxMonths} months).`;
  } else if (durationField.isRegulatorConfirmed) {
    durationComparison = 'matches_guidance';
    durationNote = `Disclosed duration aligns with ${opp.programmeFramework} range (${minMonths}–${maxMonths} months).`;
  } else if (Number.isFinite(disclosedMonths)) {
    durationComparison = 'within_guidance_unverified_claim';
    durationNote = `Claimed ${disclosedMonths} months sits within ${minMonths}–${maxMonths} months guidance, but remains employer-claimed until contract approval on portal.`;
  }

  rows.push({
    fieldKey: 'trainingDuration',
    fieldLabel: durationField.label,
    disclosedValue: durationField.valueSummary,
    officialGuidance: durationBenchmark
      ? `${durationBenchmark.summary} (${minMonths}–${maxMonths} months; Basic Training required unless exempted).`
      : 'Confirm total contract duration, Basic Training hours, and OJT hours under Apprenticeship Rules, 1992.',
    origin: durationField.origin,
    verificationStatus: durationField.verificationStatus,
    isRegulatorConfirmed: durationField.isRegulatorConfirmed,
    comparisonStatus: durationComparison,
    note: durationNote,
  });
  if (durationComparison !== 'matches_guidance') {
    clarificationQuestions.push(
      'What are the separate Basic Training and On-the-Job Training (OJT) hours, and is Basic Training exempted based on prior ITI/diploma qualification?'
    );
  }

  // 4. Stipend Disclosure
  const stipendField = opp.fields.stipendDisclosure;
  const disclosedStipend = Number(stipendField.details?.totalMonthlyInr);
  const floorInr = Number(stipendBenchmark?.prescribedMinMonthlyInr ?? 0);
  let stipendComparison = 'unverified_claim_confirm_on_portal';
  let stipendNote = 'Stipend claim is not regulator-confirmed until reflected in the approved portal contract.';

  if (stipendField.origin === 'missing_disclosure') {
    stipendComparison = 'missing_disclosure';
    stipendNote = 'Monthly stipend amount and payment schedule were not disclosed.';
  } else if (Number.isFinite(disclosedStipend) && floorInr > 0 && disclosedStipend < floorInr) {
    stipendComparison = 'below_prescribed_floor';
    stipendNote = `Disclosed stipend (Rs. ${disclosedStipend}/mo) is below the published statutory floor (Rs. ${floorInr}/mo) for "${opp.qualificationTier}".`;
  } else if (Number.isFinite(disclosedStipend) && floorInr > 0 && disclosedStipend >= floorInr) {
    stipendComparison = stipendField.isRegulatorConfirmed
      ? 'matches_guidance'
      : 'meets_floor_unverified_claim';
    stipendNote = stipendField.isRegulatorConfirmed
      ? `Meets published minimum stipend floor (Rs. ${floorInr}/mo).`
      : `Disclosed stipend (Rs. ${disclosedStipend}/mo) meets or exceeds Rs. ${floorInr}/mo guidance, but remains an employer-submitted claim until contract approval.`;
  }

  rows.push({
    fieldKey: 'stipendDisclosure',
    fieldLabel: stipendField.label,
    disclosedValue: stipendField.valueSummary,
    officialGuidance: stipendBenchmark
      ? `Published statutory minimum for ${opp.qualificationTier}: Rs. ${floorInr}/month (${stipendBenchmark.source?.sourceTitle || 'Apprenticeship Rules'}).`
      : 'Check prescribed minimum stipend under Apprenticeship Rules and NAPS-2 DBT split.',
    origin: stipendField.origin,
    verificationStatus: stipendField.verificationStatus,
    isRegulatorConfirmed: stipendField.isRegulatorConfirmed,
    comparisonStatus: stipendComparison,
    note: stipendNote,
  });
  if (stipendComparison === 'below_prescribed_floor' || stipendComparison === 'missing_disclosure' || !stipendField.details?.paymentDay) {
    clarificationQuestions.push(
      'What is the exact employer share vs. NAPS DBT government share, monthly payout date, and are any deductions or training-cost recoveries proposed?'
    );
  }

  // 5. Mentor Details
  const mentorField = opp.fields.mentorDetails;
  let mentorComparison = 'unverified_claim_confirm_on_portal';
  let mentorNote = 'Mentor details are self-reported by the employer; confirm assigned supervisor before joining.';
  if (mentorField.origin === 'missing_disclosure') {
    mentorComparison = 'missing_disclosure';
    mentorNote = 'Mentor qualification, role, and supervision schedule are missing from this disclosure.';
  } else if (mentorField.isRegulatorConfirmed) {
    mentorComparison = 'matches_registry_record';
    mentorNote = 'Mentor designation verified in public training record.';
  }

  rows.push({
    fieldKey: 'mentorDetails',
    fieldLabel: mentorField.label,
    disclosedValue: mentorField.valueSummary,
    officialGuidance: 'Employers must arrange qualified instructional supervision and structured on-the-job training oversight.',
    origin: mentorField.origin,
    verificationStatus: mentorField.verificationStatus,
    isRegulatorConfirmed: mentorField.isRegulatorConfirmed,
    comparisonStatus: mentorComparison,
    note: mentorNote,
  });
  if (!mentorField.isRegulatorConfirmed) {
    clarificationQuestions.push(
      'Who is the assigned qualified trade mentor/supervisor at the training site, and what is the weekly supervision schedule?'
    );
  }

  // 6. Programme Notice Currency & Grievance Route
  if (citedNotice && (citedNotice.evaluation.status === 'superseded' || citedNotice.evaluation.status === 'expired')) {
    rows.push({
      fieldKey: 'noticeVersion',
      fieldLabel: 'Cited Programme Notice Currency',
      disclosedValue: `${citedNotice.title} (${citedNotice.schemeYear})`,
      officialGuidance: 'Disclosures should align with active programme circulars and current eligibility/stipend notices.',
      origin: 'registry_fact',
      verificationStatus: 'discrepancy_flagged',
      isRegulatorConfirmed: false,
      comparisonStatus: 'cites_superseded_notice',
      note: `This opportunity references a ${citedNotice.evaluation.status} circular. Check the Notices & Eligibility Changes tab for current rules.`,
    });
    clarificationQuestions.push(
      `Notice "${citedNotice.title}" has been ${citedNotice.evaluation.status}. Which current scheme circular governs this contract?`
    );
  }

  const hasDiscrepancyOrGap = rows.some((r) =>
    [
      'below_prescribed_floor',
      'deviates_from_guidance',
      'missing_disclosure',
      'conflicting_records',
      'cites_superseded_notice',
      'stale_or_broken_registry_source',
    ].includes(r.comparisonStatus)
  );

  return {
    opportunityId: opp.id,
    opportunityTitle: opp.title,
    programmeFramework: opp.programmeFramework,
    rows,
    clarificationQuestions,
    hasDiscrepancyOrGap,
    systemCertifiesCompliance: false,
    nonCertificationNotice: NON_CERTIFICATION_NOTICE,
  };
}

/**
 * Evaluates public apprenticeship programme notices and eligibility rule revisions,
 * tracking superseded/changed/expired/stale/conflicting notices with diffs.
 */
export function evaluateNoticeAndRuleChanges(notices = [], nowMs = Date.now()) {
  const byId = new Map();
  for (const notice of notices) {
    if (notice?.id) byId.set(notice.id, notice);
  }

  return notices.map((notice) => {
    const supersededByRecord = notices.find(
      (candidate) => candidate.supersedes === notice.id || candidate.corrects === notice.id
    );
    const meta = {
      effectiveTo: notice.effectiveTo || null,
      supersededBy: notice.supersededBy || supersededByRecord?.id || null,
      supersedes: notice.supersedes || null,
      corrects: notice.corrects || null,
      dataStatus: notice.dataStatus || 'supported',
    };
    const evaluation = evaluateSourceStatus(notice.source, meta, nowMs);
    const priorNotice = notice.supersedes ? byId.get(notice.supersedes) : notice.corrects ? byId.get(notice.corrects) : null;

    return {
      ...notice,
      supersededBy: meta.supersededBy,
      priorNoticeTitle: priorNotice?.title || '',
      evaluation,
    };
  });
}

/**
 * Filters opportunities and notices into a complete explorer snapshot.
 */
export function buildExplorerSnapshot({
  opportunities = [],
  notices = [],
  programmes = [],
  guidanceBenchmarks = [],
  filters = {},
  nowMs = Date.now(),
} = {}) {
  const evaluatedNotices = evaluateNoticeAndRuleChanges(notices, nowMs);
  const validatedOpportunities = opportunities
    .map((opp) => validateOpportunityRecord(opp, nowMs).normalized)
    .filter(Boolean);

  const searchQuery = sanitizePlainText(String(filters.search || ''), { max: 120, multiline: false }).toLowerCase();
  const programmeFilter = filters.programme || 'all';
  const stateFilter = filters.state || 'all';
  const statusFilter = filters.status || 'all';

  const enriched = validatedOpportunities.map((opp) => {
    const comparison = compareTermsWithOfficialGuidance(opp, guidanceBenchmarks, evaluatedNotices, nowMs);
    const hasUnverifiedClaims = opp.originSummary.employerClaimCount > 0;
    const hasStaleOrBroken = OPPORTUNITY_FIELD_KEYS.some((k) => {
      const st = opp.fields[k].sourceEvaluation?.status;
      return st === 'stale' || st === 'broken_link' || st === 'unverified';
    });
    const hasConflicting = OPPORTUNITY_FIELD_KEYS.some(
      (k) => opp.fields[k].verificationStatus === 'conflicting_records'
    );
    return {
      ...opp,
      comparison,
      hasUnverifiedClaims,
      hasStaleOrBroken,
      hasConflicting,
    };
  });

  const filteredOpportunities = enriched.filter((opp) => {
    if (programmeFilter !== 'all' && opp.programmeFramework !== programmeFilter) return false;
    if (stateFilter !== 'all') {
      const states = opp.jurisdiction?.states || [];
      if (opp.jurisdiction?.level !== 'national' && !states.includes(stateFilter)) return false;
    }
    if (statusFilter === 'unverified_claims' && !opp.hasUnverifiedClaims) return false;
    if (statusFilter === 'guidance_mismatch' && !opp.comparison.hasDiscrepancyOrGap) return false;
    if (statusFilter === 'stale_or_broken' && !opp.hasStaleOrBroken) return false;
    if (statusFilter === 'conflicting' && !opp.hasConflicting) return false;
    if (searchQuery) {
      const haystack = [
        opp.title,
        opp.programmeFramework,
        opp.jurisdictionLabel,
        ...OPPORTUNITY_FIELD_KEYS.map((k) => opp.fields[k].valueSummary),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchQuery)) return false;
    }
    return true;
  });

  const filteredNotices = evaluatedNotices.filter((notice) => {
    if (programmeFilter !== 'all' && notice.programmeFramework !== programmeFilter) return false;
    if (searchQuery) {
      const haystack = `${notice.title} ${notice.summary} ${notice.eligibilityRuleDelta || ''}`.toLowerCase();
      if (!haystack.includes(searchQuery)) return false;
    }
    return true;
  });

  return {
    opportunities: filteredOpportunities,
    allOpportunityCount: validatedOpportunities.length,
    notices: filteredNotices,
    programmes,
    systemCertifiesCompliance: false,
    outcomeGuaranteed: false,
    distinctFromGeneralInternshipDiscovery: true,
    noticesSummary: {
      total: evaluatedNotices.length,
      changedCount: evaluatedNotices.filter((n) => n.evaluation.status === 'changed').length,
      supersededCount: evaluatedNotices.filter((n) => n.evaluation.status === 'superseded').length,
      staleOrBrokenCount: evaluatedNotices.filter((n) => ['stale', 'broken_link'].includes(n.evaluation.status)).length,
    },
  };
}

/**
 * Produces anonymized aggregate discrepancy statistics without publishing
 * free-text accusations or exposing named-employer allegations.
 * Suppresses counts below `SUPPRESSION_THRESHOLD` (5).
 */
export function buildDiscrepancySummary(reports = [], { suppressBelow = SUPPRESSION_THRESHOLD } = {}) {
  const counts = new Map();
  let totalAccepted = 0;

  for (const report of reports) {
    if (!report || report.status === 'rejected') continue;
    totalAccepted += 1;
    const key = `${report.programmeFramework || 'UNKNOWN'}|${report.fieldKey || 'other'}|${report.category || 'other'}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const buckets = [];
  for (const [key, rawCount] of counts.entries()) {
    const [programmeFramework, fieldKey, category] = key.split('|');
    const suppressed = rawCount < suppressBelow;
    buckets.push({
      programmeFramework,
      fieldKey,
      category,
      count: suppressed ? null : rawCount,
      displayCount: suppressed ? `< ${suppressBelow} (suppressed)` : String(rawCount),
      suppressed,
    });
  }

  return {
    suppressionThreshold: suppressBelow,
    totalReportsObserved: totalAccepted < suppressBelow && totalAccepted > 0 ? null : totalAccepted,
    displayTotal:
      totalAccepted === 0
        ? '0'
        : totalAccepted < suppressBelow
          ? `< ${suppressBelow} (suppressed)`
          : String(totalAccepted),
    buckets,
    nonCertificationNotice: NON_CERTIFICATION_NOTICE,
    nonAccusationNotice: NON_ACCUSATION_REPORTING_NOTICE,
  };
}

/**
 * Generates a plain-text, printable/downloadable offline evidence packet with
 * separated registry facts, employer claims, source provenance, verification statuses,
 * guidance comparison, checklist progress, and `[FILL OFFLINE]` placeholders.
 */
export function buildPrintableEvidencePacket({
  opportunity,
  comparison,
  progress,
  checklistItems = [],
}) {
  const completedIds = new Set(progress?.completedChecklistIds || []);
  const lines = [
    'CIVIC HELP SETU — APPRENTICESHIP COMPLIANCE & TRAINING QUALITY EVIDENCE PACKET',
    '================================================================================',
    `Opportunity: ${opportunity?.title || '[FILL OFFLINE: Opportunity title]'}`,
    `Programme: ${opportunity?.programmeFramework || '[FILL OFFLINE: NAPS / NATS / Designated]'} | Scheme Year: ${opportunity?.schemeYear || '[FILL OFFLINE]'}`,
    `Jurisdiction: ${opportunity?.jurisdictionLabel || '[FILL OFFLINE]'}`,
    `Record Revision: v${opportunity?.revision || 1}`,
    '',
    'IMPORTANT BOUNDARIES',
    `- ${NON_CERTIFICATION_NOTICE}`,
    `- ${REGISTRY_VS_CLAIM_NOTICE}`,
    '',
    '1. SEPARATED OPPORTUNITY FIELDS (SOURCE & VERIFICATION STATUS)',
    '-------------------------------------------------------------',
  ];

  for (const key of OPPORTUNITY_FIELD_KEYS) {
    const field = opportunity?.fields?.[key];
    if (!field) continue;
    lines.push(
      `[${field.label}]`,
      `  Value: ${field.valueSummary}`,
      `  Origin: ${field.origin} | Verification Status: ${field.verificationStatus} | Regulator-Confirmed: ${field.isRegulatorConfirmed ? 'Yes' : 'No'}`,
      `  Source: ${field.source?.sourceTitle || 'None'} (${field.source?.issuingAuthority || 'Not specified'})`,
      `  URL: ${field.source?.sourceUrl || '[UNAVAILABLE]'} | Verified At: ${field.source?.verifiedAt || 'Unverified'}`
    );
  }

  lines.push('', '2. COMPARISON AGAINST OFFICIAL GUIDANCE', '---------------------------------------');
  for (const row of comparison?.rows || []) {
    lines.push(
      `- ${row.fieldLabel}: ${row.comparisonStatus}`,
      `  Disclosed: ${row.disclosedValue}`,
      `  Official Guidance: ${row.officialGuidance}`,
      `  Note: ${row.note}`
    );
  }

  lines.push('', '3. PRE-JOINING VERIFICATION CHECKLIST', '-------------------------------------');
  for (const item of checklistItems) {
    const mark = completedIds.has(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${item.title} (${item.fieldKey})`);
  }

  lines.push('', '4. QUESTIONS TO ASK BEFORE SIGNING CONTRACT', '-------------------------------------------');
  if (comparison?.clarificationQuestions?.length) {
    comparison.clarificationQuestions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));
  } else {
    lines.push('1. Confirm portal contract reference number and active grievance desk contact.');
  }

  lines.push(
    '',
    '5. OFFLINE CONTRACT & GRIEVANCE PLACEHOLDERS',
    '--------------------------------------------',
    'NAPS / NATS Portal Contract Ref: [FILL OFFLINE]',
    'Establishment Code Checked On Portal: [FILL OFFLINE]',
    `Official Grievance Route: ${opportunity?.grievanceRoute?.channelName || 'Apprenticeship Portal Grievance Desk'} (${opportunity?.grievanceRoute?.url || 'https://apprenticeshipindia.gov.in/'})`,
    'Personal Notes (keep non-sensitive): ' + (progress?.notes?.trim() || '[FILL OFFLINE]'),
    '',
    'Generated locally. Civic Help Setu does not certify employer compliance.'
  );

  return lines.join('\n');
}

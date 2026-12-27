/**
 * Pure, Node-ESM-safe domain engine for the School Midday Meal Quality and
 * Delivery Oversight Portal (#4289, extending #4309 and reusing `dayOutcome`
 * from #3172 `school-meal-service-record`).
 *
 * Shared between the React portal and the Vercel serverless API handler.
 * All relative imports carry explicit `.js` extensions for Node ESM safety.
 */

import { dayOutcome } from '../data/recordWorkspaces/school-meal-service-record.js';
import {
  APPEAL_TARGETS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CALENDAR_DAY_LABELS,
  CALENDAR_DAY_OPTIONS,
  CORRECTION_REASONS,
  CORRECTION_RESOLUTIONS,
  EVIDENCE_POLICY,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  HYGIENE_STORAGE_LABELS,
  HYGIENE_STORAGE_OPTIONS,
  HYGIENE_UTENSILS_LABELS,
  HYGIENE_UTENSILS_OPTIONS,
  HYGIENE_WASHING_LABELS,
  HYGIENE_WASHING_OPTIONS,
  MEAL_OBSERVATION_LABELS,
  MEAL_OBSERVATION_OPTIONS,
  MENU_ITEM_LABELS,
  MENU_ITEM_OPTIONS,
  MENU_SOURCE_LABELS,
  MENU_SOURCE_OPTIONS,
  OBSERVATION_SOURCE_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  PROCESS_ACTORS,
  PROCESS_ACTOR_LABELS,
  PROCESS_EVENT_LIMITS,
  PROCESS_STAGES,
  PROCESS_STAGE_LABELS,
  RECORD_CATEGORIES,
  REVIEW_ACTIONS,
  SCHOOL_ACCOUNT_LABELS,
  SCHOOL_MEAL_ISSUE_LABELS,
  SCHOOL_MEAL_ISSUE_TYPES,
  SCHOOL_MEAL_SCHEMA_VERSION,
  SCHOOL_PROGRAMME_LABELS,
  SCHOOL_PROGRAMME_TYPES,
  SORT_OPTIONS,
  SUBMISSION_KINDS,
  SUBSTITUTION_LABELS,
  SUBSTITUTION_OPTIONS,
  VERIFICATION_STATUSES,
} from '../constants/schoolMealOversight.js';
import { SCHOOL_MEAL_SOURCE_CATALOG } from '../data/schoolMealCatalog.js';
import { sanitizePlainText, safeHttpUrl } from '../utils/safeContent.js';

const RECORD_ID_REGEX = /^MDM-[A-Z0-9]{2,6}-[A-Z0-9]{2,12}-\d{3}$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const AUTHORITY_ORDER = Object.freeze({
  central: 0,
  state: 1,
  district: 2,
  municipal: 3,
  institutional: 4,
});

const SENSITIVE_PATTERNS = Object.freeze([
  {
    type: 'aadhaar',
    label: '12-digit number (possible Aadhaar / personal ID)',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    type: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    type: 'phone',
    label: 'Indian mobile number',
    regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
  },
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    type: 'bank_account',
    label: 'Long numeric sequence (possible bank/account ID)',
    regex: /\b\d{9,18}\b/g,
  },
  {
    type: 'upi',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,}@(ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|ibl|axl|synthupi)\b/gi,
  },
  {
    type: 'otp_or_password',
    label: 'OTP / password / PIN mention with value',
    regex: /\b(?:otp|password|pin|cvv)\b(?:\s*(?:is|:|=|-)\s*\S{3,}|\s+\d{3,})/gi,
  },
  {
    type: 'student_identity_or_medical',
    label: 'Student roll/class identifier or named clinical detail',
    regex: /\b(?:roll\s*(?:no\.?|number|#)\s*\d+|class\s+\d+[-\s]?[a-z]|student\s+id\s*[:#-]?\s*[a-z0-9]+|admission\s*(?:no\.?|number|#)\s*[a-z0-9]+)\b/gi,
  },
]);

const SEARCH_SYNONYMS = Object.freeze({
  mdm: ['pm poshan', 'midday meal', 'school meal'],
  poshan: ['pm poshan', 'midday meal', 'nutrition'],
  menu: ['substitution', 'notice board', 'serving', 'rice', 'roti', 'dal'],
  hygiene: ['fssai', 'soap', 'utensils', 'water', 'sanitation', 'kitchen', 'uncovered'],
  spoilage: ['fssai', 'foscos', 'contamination', 'food safety'],
  missed: ['not served', 'holiday', 'closure', 'shortage'],
  smc: ['school management committee', 'headmaster', 'parent', 'tasting'],
  district: ['beo', 'deo', 'block', 'bsa', 'dde', 'fso'],
  rti: ['register', 'stock', 'inspection', 'pio'],
  grievance: ['complaint', 'portal', 'jansunwai', 'pgms', 'cpgrams', 'aaple sarkar', 'cmcell'],
});

export function parseIsoDateStrict(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_REGEX.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function isValidHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  const cleaned = safeHttpUrl(url.trim());
  if (!cleaned) return false;
  try {
    return new URL(cleaned).protocol === 'https:';
  } catch {
    return false;
  }
}

export function scanForSensitiveInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitiveData: false, findings: [] };
  }
  const findings = [];
  for (const pattern of SENSITIVE_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      findings.push({ type: pattern.type, label: pattern.label });
    }
  }
  return { hasSensitiveData: findings.length > 0, findings };
}

/**
 * Evaluates configurable source freshness by information volatility tier.
 * Flags missing, invalid, future-dated, and stale records visibly and blocks
 * them from being presented as current verified facts.
 */
export function evaluateSchoolMealFreshness(
  record,
  referenceDate = new Date(),
  freshnessPolicy = FRESHNESS_MAX_AGE_DAYS
) {
  const tier = record?.freshnessTier;
  const maxAgeDays = freshnessPolicy?.[tier] ?? null;
  const status = record?.verificationStatus;
  const lastVerifiedRaw = record?.source?.lastVerifiedDate;

  if (!Number.isInteger(maxAgeDays) || maxAgeDays < 1) {
    return {
      freshnessState: 'unknown_tier',
      ageDays: null,
      maxAgeDays: null,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Freshness tier is missing or unsupported.',
    };
  }

  if (lastVerifiedRaw === null || lastVerifiedRaw === undefined || lastVerifiedRaw === '') {
    return {
      freshnessState: 'missing',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is missing.',
    };
  }

  const verifiedDate = parseIsoDateStrict(lastVerifiedRaw);
  if (!verifiedDate) {
    return {
      freshnessState: 'invalid_date',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is invalid.',
    };
  }

  const refDate = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (!Number.isFinite(refDate.getTime())) {
    return {
      freshnessState: 'invalid_reference',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Reference date is invalid.',
    };
  }

  const refMidnightUtc = Date.UTC(
    refDate.getUTCFullYear(),
    refDate.getUTCMonth(),
    refDate.getUTCDate()
  );
  const ageDays = Math.floor((refMidnightUtc - verifiedDate.getTime()) / MS_PER_DAY);

  if (ageDays < 0) {
    return {
      freshnessState: 'future_dated',
      ageDays,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is in the future and cannot be trusted.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      freshnessState: 'stale',
      ageDays,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: `Last checked ${ageDays} day(s) ago (exceeds ${maxAgeDays}-day review interval for ${tier}).`,
    };
  }

  const isStatusVerified = status === 'verified';
  return {
    freshnessState: isStatusVerified ? 'fresh' : 'unverified_status',
    ageDays,
    maxAgeDays,
    isStale: false,
    canPresentAsCurrentVerified: isStatusVerified,
    reason: isStatusVerified
      ? `Verified within ${maxAgeDays}-day review interval (${ageDays} day(s) old).`
      : `Source status is "${status}" — confirm directly with the authority before relying on it.`,
  };
}

/**
 * Validates an individual catalog source record at ingestion time.
 */
export function validateSchoolMealRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  if (!record.id || typeof record.id !== 'string' || !RECORD_ID_REGEX.test(record.id.trim())) {
    errors.push('id must match pattern MDM-<SCOPE>-<CODE>-<NNN>.');
  }
  if (record.schemaVersion !== SCHOOL_MEAL_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be "${SCHOOL_MEAL_SCHEMA_VERSION}".`);
  }
  if (!Number.isInteger(record.recordVersion) || record.recordVersion < 1) {
    errors.push('recordVersion must be an integer >= 1.');
  }
  if (!record.title || typeof record.title !== 'string' || !record.title.trim()) {
    errors.push('title is required.');
  }
  if (!AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`authorityLevel must be one of: ${AUTHORITY_LEVELS.join(', ')}.`);
  }
  if (!RECORD_CATEGORIES.includes(record.category)) {
    errors.push(`category must be one of: ${RECORD_CATEGORIES.join(', ')}.`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`verificationStatus must be one of: ${VERIFICATION_STATUSES.join(', ')}.`);
  }
  if (!FRESHNESS_TIERS.includes(record.freshnessTier)) {
    errors.push(`freshnessTier must be one of: ${FRESHNESS_TIERS.join(', ')}.`);
  }

  const jur = record.jurisdiction;
  if (
    !jur ||
    typeof jur !== 'object' ||
    !AUTHORITY_LEVELS.includes(jur.scope) ||
    !jur.state ||
    typeof jur.state !== 'string'
  ) {
    errors.push('jurisdiction.scope and jurisdiction.state are required.');
  } else if (jur.scope !== record.authorityLevel) {
    errors.push('jurisdiction.scope must match authorityLevel.');
  }

  const src = record.source;
  if (!src || typeof src !== 'object') {
    errors.push('source object is required.');
  } else {
    if (!src.title || typeof src.title !== 'string' || !src.title.trim()) {
      errors.push('source.title is required.');
    }
    if (!src.issuingAuthority || typeof src.issuingAuthority !== 'string' || !src.issuingAuthority.trim()) {
      errors.push('source.issuingAuthority is required.');
    }
    if (!src.jurisdiction || typeof src.jurisdiction !== 'string' || !src.jurisdiction.trim()) {
      errors.push('source.jurisdiction is required.');
    }
    if (!isValidHttpsUrl(src.url)) {
      errors.push('source.url must be a valid HTTPS URL without embedded credentials.');
    }
    if (
      src.publicationDate !== null &&
      src.publicationDate !== undefined &&
      !parseIsoDateStrict(src.publicationDate)
    ) {
      errors.push('source.publicationDate must be null or a valid YYYY-MM-DD calendar date.');
    }
    if (
      src.effectiveDate !== null &&
      src.effectiveDate !== undefined &&
      !parseIsoDateStrict(src.effectiveDate)
    ) {
      errors.push('source.effectiveDate must be null or a valid YYYY-MM-DD calendar date.');
    }
    const verifiedDate = parseIsoDateStrict(src.lastVerifiedDate);
    if (!verifiedDate) {
      errors.push('source.lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
    } else if (src.publicationDate) {
      const pubDate = parseIsoDateStrict(src.publicationDate);
      if (pubDate && pubDate.getTime() > verifiedDate.getTime()) {
        errors.push('source.publicationDate cannot be later than source.lastVerifiedDate.');
      }
    }
  }

  if (!Array.isArray(record.supportedIssueTypes) || record.supportedIssueTypes.length === 0) {
    errors.push('supportedIssueTypes must be a non-empty array.');
  } else {
    for (const issue of record.supportedIssueTypes) {
      if (!SCHOOL_MEAL_ISSUE_TYPES.includes(issue) || issue === 'not_selected') {
        errors.push(`Invalid supportedIssueTypes entry: ${issue}`);
      }
    }
  }

  for (const field of ['officialRequirement', 'explanatoryTip', 'maintainerNote', 'limitationNotice']) {
    if (!record[field] || typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`${field} is required.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function stableNormalize(value) {
  if (Array.isArray(value)) return value.map(stableNormalize);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = stableNormalize(value[key]);
    }
    return out;
  }
  return value;
}

/**
 * Validates and deduplicates an import/refresh batch while failing on conflicting IDs.
 */
export function importSchoolMealSourceBatch(batch = [], existingRecords = []) {
  if (!Array.isArray(batch)) {
    return {
      ok: false,
      accepted: [],
      identicalSkipped: [],
      conflictingIds: [],
      validationErrors: [{ index: -1, id: null, errors: ['Batch must be an array.'] }],
    };
  }

  const byId = new Map();
  for (const item of existingRecords) {
    if (item?.id) byId.set(item.id, item);
  }

  const accepted = [];
  const identicalSkipped = [];
  const conflictingIds = [];
  const validationErrors = [];

  batch.forEach((rawRecord, index) => {
    const check = validateSchoolMealRecord(rawRecord);
    if (!check.valid) {
      validationErrors.push({ index, id: rawRecord?.id || null, errors: check.errors });
      return;
    }

    const prior = byId.get(rawRecord.id);
    if (prior) {
      const same = JSON.stringify(stableNormalize(prior)) === JSON.stringify(stableNormalize(rawRecord));
      if (same) {
        identicalSkipped.push(rawRecord.id);
      } else {
        conflictingIds.push(rawRecord.id);
      }
      return;
    }

    byId.set(rawRecord.id, rawRecord);
    accepted.push(rawRecord);
  });

  return {
    ok: conflictingIds.length === 0 && validationErrors.length === 0,
    accepted,
    identicalSkipped,
    conflictingIds,
    validationErrors,
    totalUnique: byId.size,
  };
}

/**
 * Builds the catalog enriched with freshness evaluations and any live maintainer
 * review overlay records (retirements, URL corrections, status overrides).
 */
export function getSchoolMealCatalog({
  records = SCHOOL_MEAL_SOURCE_CATALOG,
  reviewOverlays = {},
  referenceDate = new Date(),
  freshnessPolicy = FRESHNESS_MAX_AGE_DAYS,
  includeRetired = false,
} = {}) {
  const enriched = [];

  for (const baseRecord of records) {
    const overlay = reviewOverlays?.[baseRecord.id] || null;
    const mergedSource = {
      ...baseRecord.source,
      ...(overlay?.correctedUrl && isValidHttpsUrl(overlay.correctedUrl)
        ? { url: overlay.correctedUrl }
        : {}),
      ...(overlay?.correctedLastVerifiedDate && parseIsoDateStrict(overlay.correctedLastVerifiedDate)
        ? { lastVerifiedDate: overlay.correctedLastVerifiedDate }
        : {}),
    };

    const effectiveStatus =
      overlay?.statusOverride && VERIFICATION_STATUSES.includes(overlay.statusOverride)
        ? overlay.statusOverride
        : baseRecord.verificationStatus;

    const effectiveRecord = {
      ...baseRecord,
      source: mergedSource,
      verificationStatus: effectiveStatus,
      officialRequirement: overlay?.correctedRequirement || baseRecord.officialRequirement,
      recordVersion: Number.isInteger(overlay?.recordVersion)
        ? overlay.recordVersion
        : baseRecord.recordVersion,
      reviewMeta: overlay
        ? {
            revision: Number.isInteger(overlay.revision) ? overlay.revision : 0,
            lastAction: overlay.lastAction || null,
            lastReviewedAt: overlay.lastReviewedAt || null,
            lastReviewedBy: overlay.lastReviewedBy || null,
            lastReason: overlay.lastReason || null,
            pendingFlag: Boolean(overlay.pendingFlag),
          }
        : {
            revision: 0,
            lastAction: null,
            lastReviewedAt: null,
            lastReviewedBy: null,
            lastReason: null,
            pendingFlag: false,
          },
    };

    const freshness = evaluateSchoolMealFreshness(
      effectiveRecord,
      referenceDate,
      freshnessPolicy
    );

    if (!includeRetired && effectiveRecord.verificationStatus === 'retired') continue;

    enriched.push({
      ...effectiveRecord,
      freshness,
    });
  }

  return enriched;
}

function expandSearchTokens(query) {
  const rawTokens = sanitizePlainText(query || '', { max: 120, multiline: false })
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  return rawTokens.map((token) => {
    const extras = SEARCH_SYNONYMS[token] || [];
    return [token, ...extras];
  });
}

function computeFieldScore(record, tokenGroups) {
  if (!tokenGroups.length) {
    return {
      matched: true,
      score: record.freshness?.canPresentAsCurrentVerified ? 2 : 0,
      matchedFields: [],
    };
  }

  const fields = [
    { name: 'id', weight: 15, text: record.id.toLowerCase() },
    { name: 'title', weight: 10, text: record.title.toLowerCase() },
    { name: 'authority', weight: 8, text: record.source.issuingAuthority.toLowerCase() },
    {
      name: 'jurisdiction',
      weight: 7,
      text: [
        record.jurisdiction?.state,
        record.jurisdiction?.district,
        record.jurisdiction?.municipality,
        record.source.jurisdiction,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    },
    { name: 'category', weight: 6, text: record.category.replace(/_/g, ' ').toLowerCase() },
    { name: 'officialRequirement', weight: 5, text: record.officialRequirement.toLowerCase() },
    { name: 'explanatoryTip', weight: 3, text: record.explanatoryTip.toLowerCase() },
  ];

  let score = 0;
  const matchedFields = new Set();

  for (const group of tokenGroups) {
    let groupMatched = false;
    for (const field of fields) {
      if (group.some((variant) => field.text.includes(variant))) {
        groupMatched = true;
        score += field.weight;
        matchedFields.add(field.name);
      }
    }
    if (!groupMatched) {
      return { matched: false, score: 0, matchedFields: [] };
    }
  }

  if (record.freshness?.canPresentAsCurrentVerified) score += 2;
  return { matched: true, score, matchedFields: [...matchedFields] };
}

/**
 * Deterministic multi-filter search with explicit ranking explanation.
 */
export function searchSchoolMealRecords(
  records = [],
  {
    query = '',
    authorityLevel = '',
    state = '',
    category = '',
    recordId = '',
    verificationStatus = '',
    freshnessState = '',
    sortBy = 'relevance',
  } = {}
) {
  const activeSort = SORT_OPTIONS.includes(sortBy) ? sortBy : 'relevance';
  const tokenGroups = expandSearchTokens(query);
  const cleanRecordId = sanitizePlainText(recordId || '', { max: 40, multiline: false })
    .trim()
    .toLowerCase();
  const cleanState = sanitizePlainText(state || '', { max: 80, multiline: false })
    .trim()
    .toLowerCase();

  const filtered = [];
  for (const record of records) {
    if (authorityLevel && record.authorityLevel !== authorityLevel) continue;
    if (category && record.category !== category) continue;
    if (verificationStatus && record.verificationStatus !== verificationStatus) continue;
    if (freshnessState === 'stale' && !record.freshness?.isStale) continue;
    if (freshnessState === 'fresh' && record.freshness?.isStale) continue;
    if (cleanRecordId && !record.id.toLowerCase().includes(cleanRecordId)) continue;

    if (cleanState) {
      const jurText = [
        record.jurisdiction?.state,
        record.jurisdiction?.district,
        record.jurisdiction?.municipality,
        record.source?.jurisdiction,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const matchesAllIndia =
        record.jurisdiction?.state === 'All-India / Central' && cleanState === 'all-india / central';
      if (!jurText.includes(cleanState) && !matchesAllIndia) continue;
    }

    const match = computeFieldScore(record, tokenGroups);
    if (!match.matched) continue;

    filtered.push({
      ...record,
      matchScore: match.score,
      matchedFields: match.matchedFields,
    });
  }

  filtered.sort((a, b) => {
    switch (activeSort) {
      case 'authority_tier':
        return (
          (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9) ||
          a.id.localeCompare(b.id, 'en')
        );
      case 'last_verified_desc':
        return (
          String(b.source?.lastVerifiedDate || '').localeCompare(
            String(a.source?.lastVerifiedDate || ''),
            'en'
          ) || a.id.localeCompare(b.id, 'en')
        );
      case 'title_asc':
        return a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id, 'en');
      case 'id_asc':
        return a.id.localeCompare(b.id, 'en');
      case 'relevance':
      default:
        return (
          b.matchScore - a.matchScore ||
          (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9) ||
          a.id.localeCompare(b.id, 'en')
        );
    }
  });

  return {
    items: filtered,
    totalCount: filtered.length,
    sortBy: activeSort,
    activeFilters: {
      query: query.trim(),
      authorityLevel,
      state,
      category,
      recordId: cleanRecordId,
      verificationStatus,
      freshnessState,
    },
    rankingDescription:
      'Ranked deterministically by weighted field matches (id: 15, title: 10, authority: 8, jurisdiction: 7, category: 6, official text: 5, tip: 3) + verified freshness (+2), tied cleanly by authority tier and record ID.',
  };
}

/**
 * Maps user journey steps to Central, State, District, Municipal, and Institutional
 * responsibilities without inventing missing local contacts or unsupported state portals.
 */
export function mapSchoolMealToAuthorities({
  issueType = 'meal_not_served',
  state = 'Uttar Pradesh',
  schoolType = 'govt_school',
  records = [],
  referenceDate = new Date(),
} = {}) {
  const catalog =
    records.length > 0 && records[0]?.freshness
      ? records
      : getSchoolMealCatalog({
          records: records.length > 0 ? records : SCHOOL_MEAL_SOURCE_CATALOG,
          referenceDate,
        });

  const findById = (id) => catalog.find((r) => r.id === id) || null;
  const stateRecords =
    state && state !== 'All-India / Central'
      ? catalog.filter(
          (r) =>
            r.authorityLevel === 'state' &&
            r.jurisdiction?.state === state &&
            (r.category === 'state_grievance_portal' || r.category === 'helpline_directory')
        )
      : [];

  const primaryStatePortal =
    stateRecords.find((r) => r.id.includes('JANSUN') || r.id.includes('PORTAL') || r.id.includes('PGMS') || r.id.includes('AAPLE') || r.id.includes('CMCELL')) ||
    stateRecords[0] ||
    null;
  const stateDeptPortal = stateRecords.find((r) => r !== primaryStatePortal) || null;

  const isPrivateSchool = schoolType === 'private_unaided';
  const isFoodSafety =
    issueType === 'hygiene_or_water_utensils' || issueType === 'food_quality_or_spoilage';
  const isRtiOrAudit = issueType === 'social_audit_or_smc_record';

  const steps = [];

  if (isPrivateSchool) {
    steps.push({
      step: 1,
      stage: 'Check private school arrangement & campus food safety rules',
      authorityLevel: 'institutional',
      status: 'unsupported',
      note: 'PM POSHAN covers government and government-aided schools. Private unaided school meals are managed by the school; food hygiene concerns can still go to FSSAI.',
      record: findById('MDM-IN-FSSAI-004'),
    });
    if (isFoodSafety) {
      steps.push({
        step: 2,
        stage: 'Report unsafe campus food handling or spoilage via FSSAI Food Safety Connect',
        authorityLevel: 'central',
        status: 'available',
        note: 'FSSAI 2020 school food safety rules apply across government and private school kitchens/canteens.',
        record: findById('MDM-IN-FOSCOS-005'),
      });
    }
    return {
      issueType,
      state,
      schoolType,
      hasStateSpecificPortal: Boolean(primaryStatePortal),
      unavailableNotice:
        'Private unaided schools are usually outside PM POSHAN; confirm local coverage with the District Education Office if the school claims scheme coverage.',
      steps,
    };
  }

  if (isRtiOrAudit) {
    steps.push({
      step: 1,
      stage: 'Inspect school notice-board menu & School Management Committee (SMC) tasting log',
      authorityLevel: 'institutional',
      status: 'partial',
      note: 'Request to view the posted weekly menu, holiday list, and SMC review records at the school.',
      record: findById('MDM-IN-SMC-002'),
    });
    steps.push({
      step: 2,
      stage: 'Locate Block/District Education PIO under State RTI rules (do not use Central RTI)',
      authorityLevel: 'district',
      status: 'missing',
      note: 'School meal registers, food-grain stock logs, and block inspection notes are held by State/District PIOs; local PIO addresses are missing here.',
      record: findById('MDM-IN-DIST-011'),
    });
    steps.push({
      step: 3,
      stage: 'Central RTI Online (strictly for Central Ministry of Education policy/aggregate data)',
      authorityLevel: 'central',
      status: 'available',
      note: 'Use rtionline.gov.in only for Central ministry records, not local school registers.',
      record: findById('MDM-IN-RTI-007'),
    });
    return {
      issueType,
      state,
      schoolType,
      hasStateSpecificPortal: Boolean(primaryStatePortal),
      unavailableNotice: primaryStatePortal
        ? null
        : `No verified state-specific portal record exists in this catalog for "${state || 'selected state'}". Confirm the State Education / RTI directory via Ministry of Education.`,
      steps,
    };
  }

  // 1. Institutional tier
  steps.push({
    step: 1,
    stage: 'Verify dated menu, holiday calendar, and school account with Headmaster & SMC',
    authorityLevel: 'institutional',
    status: 'partial',
    note: 'Compare one serving day and one menu item at a time. Check whether a documented local substitution applied before escalating.',
    record: findById('MDM-IN-INST-009'),
  });

  // 2. Municipal / Gram Panchayat tier (water, sanitation, local kitchen infrastructure)
  steps.push({
    step: 2,
    stage: 'Notify Gram Panchayat / Municipal Ward office on water or sanitation gaps',
    authorityLevel: 'municipal',
    status: 'missing',
    note: 'Gram Panchayat and Municipal Ward sanitation/water rosters are not stored centrally and are marked missing; confirm the local ward office without naming students.',
    record: findById('MDM-IN-MUN-010'),
  });

  // 3. District / Block tier
  steps.push({
    step: 3,
    stage: isFoodSafety
      ? 'Escalate to Block Education Officer (BEO), DEO & District Food Safety Officer'
      : 'Escalate unresolved school concerns to Block (BEO) or District Education Officer (DEO)',
    authorityLevel: 'district',
    status: 'missing',
    note: 'Block and District Education/Food Safety Officer phone directories vary across districts and are marked missing; verify designations via your State portal.',
    record: findById('MDM-IN-DIST-011'),
  });

  if (isFoodSafety) {
    steps.push({
      step: 4,
      stage: 'Submit food-hygiene or spoilage complaint via FSSAI Food Safety Connect',
      authorityLevel: 'central',
      status: 'available',
      note: 'In acute foodborne illness emergencies, seek immediate medical care (112 / 108) first.',
      record: findById('MDM-IN-FOSCOS-005'),
    });
  }

  // 4. State / UT tier
  if (stateDeptPortal) {
    steps.push({
      step: steps.length + 1,
      stage: `Check ${state} School Education department notices & district directory`,
      authorityLevel: 'state',
      status: stateDeptPortal.verificationStatus === 'partial' ? 'partial' : 'available',
      note: `Verify state circulars and district office listings on ${stateDeptPortal.source.title}.`,
      record: stateDeptPortal,
    });
  }

  steps.push({
    step: steps.length + 1,
    stage: primaryStatePortal
      ? `Submit or track administrative concern on ${state} official portal`
      : 'State/UT school-meal portal unavailable in catalog — verify via Ministry of Education',
    authorityLevel: primaryStatePortal ? 'state' : 'central',
    status: primaryStatePortal
      ? primaryStatePortal.verificationStatus === 'partial'
        ? 'partial'
        : 'available'
      : 'unavailable_state_specific',
    note: primaryStatePortal
      ? `Official state channel mapped for ${state}. Confirm school education routing before external submission; do not assume automatic intake.`
      : `No verified state-specific portal exists yet for "${state || 'selected state'}". Confirm your State Education Department portal via PM POSHAN instead of using another state’s channel.`,
    record: primaryStatePortal || findById('MDM-IN-PMPO-001'),
  });

  // 5. Central tier (PM POSHAN framework + CPGRAMS + NCPCR boundary)
  steps.push({
    step: steps.length + 1,
    stage: 'Central escalation for unresolved administrative grievances (CPGRAMS)',
    authorityLevel: 'central',
    status: 'available',
    note: 'Use CPGRAMS only after logging school/district/state reference dates; attach non-identifying receipt details.',
    record: findById('MDM-IN-CPGR-006'),
  });

  if (issueType === 'follow_up_or_unresolved_reply') {
    steps.push({
      step: steps.length + 1,
      stage: 'Child-Rights Escalation Boundary Check (NCPCR e-Baal Nidan)',
      authorityLevel: 'central',
      status: 'unsupported',
      note: 'Use e-Baal Nidan only for serious entitlement denial, discrimination, or child safety neglect — not routine menu enquiries.',
      record: findById('MDM-IN-NCPCR-008'),
    });
  }

  return {
    issueType,
    state,
    schoolType,
    hasStateSpecificPortal: Boolean(primaryStatePortal),
    unavailableNotice: primaryStatePortal
      ? null
      : `No verified state-specific portal record exists yet for "${state}". Falling back to Central PM POSHAN guidance without inventing a state URL.`,
    steps,
  };
}

/**
 * Evaluates a user-entered meal availability, menu, hygiene, and follow-up
 * observation using `dayOutcome()` from #3172 `school-meal-service-record.js`.
 * Always keeps language neutral and marks observations as unverified.
 */
export function evaluateSchoolMealObservation(input = {}, referenceToday = new Date().toISOString().slice(0, 10)) {
  const issueType = SCHOOL_MEAL_ISSUE_TYPES.includes(input.issueType)
    ? input.issueType
    : 'not_selected';
  const schoolType = SCHOOL_PROGRAMME_TYPES.includes(input.schoolType) ? input.schoolType : 'unsure';
  const observedStatus = MEAL_OBSERVATION_OPTIONS.includes(input.observedStatus)
    ? input.observedStatus
    : 'unknown';
  const schoolAccount = MEAL_OBSERVATION_OPTIONS.includes(input.schoolAccount)
    ? input.schoolAccount
    : 'unknown';
  const calendarDay = CALENDAR_DAY_OPTIONS.includes(input.calendarDay)
    ? input.calendarDay
    : 'not_confirmed';
  const menuSource = MENU_SOURCE_OPTIONS.includes(input.menuSource)
    ? input.menuSource
    : 'not_checked';
  const expectedItem = MENU_ITEM_OPTIONS.includes(input.expectedItem)
    ? input.expectedItem
    : 'unknown';
  const servedItem = MENU_ITEM_OPTIONS.includes(input.servedItem) ? input.servedItem : 'unknown';
  const substitution = SUBSTITUTION_OPTIONS.includes(input.substitution)
    ? input.substitution
    : 'not_checked';
  const washing = HYGIENE_WASHING_OPTIONS.includes(input.washing)
    ? input.washing
    : 'not_observed';
  const storage = HYGIENE_STORAGE_OPTIONS.includes(input.storage)
    ? input.storage
    : 'not_observed';
  const utensils = HYGIENE_UTENSILS_OPTIONS.includes(input.utensils)
    ? input.utensils
    : 'not_observed';

  const accounts = [
    observedStatus === 'unknown' ? null : { values: { served: { state: 'value', value: observedStatus } } },
    schoolAccount === 'unknown' ? null : { values: { served: { state: 'value', value: schoolAccount } } },
  ].filter(Boolean);
  const outcome = dayOutcome(accounts).outcome;

  const warnings = [];
  const nextSteps = [];

  for (const [field, label] of [
    ['observationDate', 'Meal observation date'],
    ['menuEffectiveDate', 'Menu effective date'],
    ['followUpDate', 'Follow-up date'],
    ['replyDate', 'Authority reply date'],
  ]) {
    const val = input[field];
    if (val) {
      const parsed = parseIsoDateStrict(val);
      if (!parsed) warnings.push(`${label} must be a valid YYYY-MM-DD calendar date.`);
      else if (val > referenceToday) warnings.push(`${label} cannot be in the future.`);
    }
  }

  if (input.observationDate && input.menuEffectiveDate && input.menuEffectiveDate > input.observationDate) {
    warnings.push('Menu effective date is later than the meal date — verify which dated menu applied.');
  }
  if (input.observationDate && input.followUpDate && input.followUpDate < input.observationDate) {
    warnings.push('Follow-up date cannot be earlier than the meal observation date.');
  }
  if (input.followUpDate && input.replyDate && input.replyDate < input.followUpDate) {
    warnings.push('Reply date cannot be earlier than the contact date.');
  }

  if (schoolType === 'private_unaided') {
    nextSteps.push(
      'Private unaided schools usually manage meals outside PM POSHAN; verify campus food safety under FSSAI rules.'
    );
  } else if (schoolType === 'unsure') {
    nextSteps.push(
      'Confirm whether the school is Government or Government-aided under PM POSHAN before relying on scheme norms.'
    );
  }

  if (!input.observationDate || calendarDay === 'not_confirmed') {
    nextSteps.push('Confirm the meal date and whether it was a scheduled serving day before treating a meal as missed.');
  } else if (calendarDay === 'holiday_or_closure') {
    nextSteps.push('Do not count a school holiday or declared closure as a missed meal.');
  } else if (outcome === 'conflict') {
    nextSteps.push(
      'Community observation and school account differ. Keep both recorded neutrally as unresolved and ask the Headmaster/SMC to check the serving register.'
    );
  } else if (outcome === 'none') {
    nextSteps.push('No meal availability observation entered yet.');
  } else if (outcome !== 'served') {
    nextSteps.push(
      'Ask the school and SMC to clarify why the meal was not served or partly served on this scheduled day.'
    );
  }

  if (menuSource === 'conflicting_menus') {
    nextSteps.push('School and department menus conflict; confirm which dated notice applied.');
  } else if (
    !input.menuEffectiveDate ||
    !input.observationDate ||
    menuSource === 'not_checked' ||
    expectedItem === 'unknown' ||
    servedItem === 'unknown'
  ) {
    nextSteps.push('Menu comparison is incomplete; check the dated notice-board menu and compare one item.');
  } else if (outcome === 'conflict' || !['served', 'partial'].includes(observedStatus) || calendarDay !== 'scheduled_meal_day') {
    nextSteps.push('Confirm scheduled meal service before comparing menu items.');
  } else if (expectedItem === servedItem) {
    nextSteps.push('The selected menu item matches what was observed; this does not verify the full meal.');
  } else {
    nextSteps.push(
      substitution === 'school_confirmed_substitution'
        ? 'Observed item differs with a school-noted substitution; verify the substitution notice.'
        : 'Observed item differs from the posted menu; ask the Headmaster or SMC whether an authorized substitution applied.'
    );
  }

  if (
    washing === 'soap_or_water_not_seen' ||
    storage === 'food_appeared_uncovered' ||
    utensils === 'visible_residue'
  ) {
    nextSteps.push(
      'Share specific hygiene observations privately with the Headmaster or SMC without assigning blame; an observation is not an inspection finding.'
    );
  }

  const observationStatusLabel =
    outcome === 'conflict'
      ? 'Conflicting accounts (unresolved — user observation vs school account)'
      : 'Unverified user-reported observation (not an independently verified finding)';

  return {
    issueType,
    issueLabel: SCHOOL_MEAL_ISSUE_LABELS[issueType] || SCHOOL_MEAL_ISSUE_LABELS.not_selected,
    schoolType,
    schoolTypeLabel: SCHOOL_PROGRAMME_LABELS[schoolType],
    dayOutcome: outcome,
    observationStatusLabel,
    neutralSummary:
      issueType === 'not_selected'
        ? 'Select a concern category, school type, and meal date to organize a neutral, non-identifying record.'
        : `Unverified observation logged for "${SCHOOL_MEAL_ISSUE_LABELS[issueType]}". Status: ${observationStatusLabel}.`,
    warnings,
    nextSteps,
  };
}

export function sortSchoolMealProcessEvents(events = []) {
  return (Array.isArray(events) ? events : []).slice().sort(
    (a, b) =>
      String(a?.date || '').localeCompare(String(b?.date || '')) ||
      String(a?.id || '').localeCompare(String(b?.id || ''))
  );
}

export function addSchoolMealProcessEvent(
  events = [],
  input,
  { referenceToday = new Date().toISOString().slice(0, 10) } = {}
) {
  const prior = Array.isArray(events) ? events : [];
  if (prior.length >= PROCESS_EVENT_LIMITS.maxEntries) {
    return {
      valid: false,
      duplicate: false,
      events: prior,
      errors: [`Timeline is limited to ${PROCESS_EVENT_LIMITS.maxEntries} entries.`],
    };
  }

  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, duplicate: false, events: prior, errors: ['Timeline entry must be an object.'] };
  }

  const date = sanitizePlainText(input.date || '', { max: 20, multiline: false }).trim();
  const stage = PROCESS_STAGES.includes(input.stage) ? input.stage : '';
  const actor = PROCESS_ACTORS.includes(input.actor) ? input.actor : '';
  const note = sanitizePlainText(input.note || '', {
    max: PROCESS_EVENT_LIMITS.maxNoteLength,
    multiline: true,
  });

  if (!parseIsoDateStrict(date)) errors.push('Valid YYYY-MM-DD date is required.');
  else if (date > referenceToday) errors.push('Timeline date cannot be in the future.');
  if (!stage) errors.push('Select a valid follow-up stage.');
  if (!actor) errors.push('Select a valid source/actor.');
  if (note.length < 5) errors.push('Timeline note must be at least 5 characters.');
  if (scanForSensitiveInput(note).hasSensitiveData) {
    errors.push('Remove phone numbers, Aadhaar, emails, or student roll identifiers from timeline notes.');
  }

  if (errors.length) {
    return { valid: false, duplicate: false, events: prior, errors };
  }

  const duplicate = prior.some(
    (e) =>
      e.date === date &&
      e.stage === stage &&
      e.actor === actor &&
      String(e.note || '').trim().toLowerCase() === note.toLowerCase()
  );
  if (duplicate) {
    return {
      valid: false,
      duplicate: true,
      events: sortSchoolMealProcessEvents(prior),
      errors: ['This timeline entry already exists.'],
    };
  }

  const event = {
    id: `evt-${date}-${prior.length + 1}-${Math.abs(
      [...note].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
    ).toString(16)}`,
    date,
    stage,
    actor,
    note,
  };

  return {
    valid: true,
    duplicate: false,
    event,
    errors: [],
    events: sortSchoolMealProcessEvents([...prior, event]),
  };
}

/**
 * Generates an editable plain-text structured summary preserving source context,
 * dates, evidence inventory, and explicit non-submission caveats.
 */
export function generateSchoolMealSummary({
  caseForm = {},
  observation = null,
  authorityMap = null,
  checklistItems = [],
  checkedIds = {},
  evidenceItems = [],
  referenceToday = new Date().toISOString().slice(0, 10),
} = {}) {
  const obs = observation || evaluateSchoolMealObservation(caseForm, referenceToday);
  const auth =
    authorityMap ||
    mapSchoolMealToAuthorities({
      issueType: caseForm.issueType,
      state: caseForm.state,
      schoolType: caseForm.schoolType,
    });

  const cleanBlock = sanitizePlainText(caseForm.blockOrWard || '', { max: 100, multiline: false });
  const cleanNote = sanitizePlainText(caseForm.userNotes || '', { max: 600, multiline: true });
  const events = sortSchoolMealProcessEvents(caseForm.processEvents || []);

  const lines = [
    'SCHOOL MIDDAY MEAL OVERSIGHT SUMMARY (UNVERIFIED OBSERVATION — REVIEW BEFORE USE)',
    `Generated: ${referenceToday}`,
    `Issue Category: ${obs.issueLabel}`,
    `School Type: ${obs.schoolTypeLabel}`,
    `State / UT: ${caseForm.state || 'Not selected'}${cleanBlock ? ` · Block/Ward: ${cleanBlock}` : ''}`,
    `Meal Observation Date: ${caseForm.observationDate || 'Not entered'} (${CALENDAR_DAY_LABELS[caseForm.calendarDay] || 'Not confirmed'})`,
    `Observer Account: ${MEAL_OBSERVATION_LABELS[caseForm.observedStatus] || 'Unknown'}`,
    `School Account: ${SCHOOL_ACCOUNT_LABELS[caseForm.schoolAccount] || 'Unknown'}`,
    `Day Comparison Outcome: ${obs.observationStatusLabel}`,
    `Menu Source & Effective Date: ${MENU_SOURCE_LABELS[caseForm.menuSource] || 'Not checked'} · ${caseForm.menuEffectiveDate || 'Not entered'}`,
    `Menu Comparison (1 item): Expected ${MENU_ITEM_LABELS[caseForm.expectedItem] || 'Unknown'} vs Observed ${MENU_ITEM_LABELS[caseForm.servedItem] || 'Unknown'} (${SUBSTITUTION_LABELS[caseForm.substitution] || 'Not checked'})`,
    `Hygiene Observations: Handwashing=${HYGIENE_WASHING_LABELS[caseForm.washing] || 'Not observed'}; Food covering=${HYGIENE_STORAGE_LABELS[caseForm.storage] || 'Not observed'}; Utensils=${HYGIENE_UTENSILS_LABELS[caseForm.utensils] || 'Not observed'}`,
  ];

  if (cleanNote) {
    lines.push(`Private Observation Note (User-Entered): ${cleanNote}`);
  }

  lines.push('', 'PREPARATION & NEXT-STEP GUIDANCE (NON-ADJUDICATIVE)');
  for (const step of obs.nextSteps) {
    lines.push(`- ${step}`);
  }

  lines.push('', 'CHECKLIST PROGRESS');
  for (const item of checklistItems) {
    lines.push(`${checkedIds?.[item.id] ? '[x]' : '[ ]'} ${item.title} (${AUTHORITY_LEVEL_LABELS[item.tier] || item.tier})`);
  }

  lines.push('', 'PRIVATE EVIDENCE INVENTORY (HELD LOCALLY — NEVER UPLOADED)');
  if (!evidenceItems.length) {
    lines.push('- No local evidence files attached.');
  } else {
    for (const ev of evidenceItems) {
      lines.push(
        `- ${ev.name} (${ev.mimeType}, ${ev.sizeLabel}, metadataStripped=${Boolean(ev.metadataStripped)}) — ${ev.exposureWarning}`
      );
    }
  }

  if (events.length) {
    lines.push('', 'FOLLOW-UP CHRONOLOGY');
    for (const evt of events) {
      lines.push(
        `- ${evt.date} · ${PROCESS_STAGE_LABELS[evt.stage] || evt.stage} (${PROCESS_ACTOR_LABELS[evt.actor] || evt.actor}): ${evt.note}`
      );
    }
  }

  lines.push('', 'AUTHORITY PATHWAY & OFFICIAL SOURCES (PRESERVE CONTEXT ON SHARE)');
  if (auth.unavailableNotice) {
    lines.push(`- Coverage notice: ${auth.unavailableNotice}`);
  }
  const seenRefs = new Set();
  for (const step of auth.steps || []) {
    lines.push(
      `${step.step}. [${AUTHORITY_LEVEL_LABELS[step.authorityLevel] || step.authorityLevel}] ${step.stage} — ${step.note}`
    );
    const rec = step.record;
    if (rec && !seenRefs.has(rec.id)) {
      seenRefs.add(rec.id);
      const freshnessLabel = rec.freshness?.isStale
        ? `STALE (${rec.freshness.reason})`
        : rec.freshness?.canPresentAsCurrentVerified
          ? 'Verified within review window'
          : rec.verificationStatus;
      lines.push(
        `   Source: ${rec.id} | ${rec.source.title} | Authority: ${rec.source.issuingAuthority} | Jurisdiction: ${rec.source.jurisdiction} | URL: ${rec.source.url} | Published: ${rec.source.publicationDate || 'unavailable'} | Checked: ${rec.source.lastVerifiedDate} | Status: ${freshnessLabel}`
      );
    }
  }

  lines.push(
    '',
    `NOTICE: ${PRIVACY_AND_BOUNDARY_NOTICES.unverifiedObservationNotice}`,
    `DISCLAIMER: ${PRIVACY_AND_BOUNDARY_NOTICES.noAutoFiling}`
  );

  return lines.join('\n');
}

export function validateEvidenceMetadata(fileInfo = {}) {
  const errors = [];
  const name = sanitizePlainText(fileInfo.name || '', { max: 180, multiline: false });
  const type = String(fileInfo.type || '').toLowerCase().trim();
  const size = Number(fileInfo.size);

  if (!name) errors.push('File name is missing.');
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase() : '';
  if (!EVIDENCE_POLICY.allowedExtensions.includes(ext)) {
    errors.push(
      `Unsupported file extension "${ext || 'none'}". Allowed: ${EVIDENCE_POLICY.allowedExtensions.join(', ')}.`
    );
  }
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(type)) {
    errors.push(`Unsupported MIME type "${type || 'unknown'}". Allowed: JPEG, PNG, WebP, or PDF.`);
  }
  if (!Number.isFinite(size) || size <= 0) {
    errors.push('File appears empty or has an invalid size.');
  } else if (size > EVIDENCE_POLICY.maxFileBytes) {
    errors.push(
      `File exceeds the ${Math.round(EVIDENCE_POLICY.maxFileBytes / (1024 * 1024))} MB safety limit.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitizedName: name,
    extension: ext,
    mimeType: type,
  };
}

/**
 * Zero-PII validation for public source corrections AND automated classification appeals.
 */
export function validateCorrectionPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }

  const submissionKind = payload.submissionKind
    ? sanitizePlainText(payload.submissionKind, { max: 40, multiline: false })
    : 'source_correction';
  const appealTarget = payload.appealTarget
    ? sanitizePlainText(payload.appealTarget, { max: 60, multiline: false })
    : null;

  const isAppeal = submissionKind === 'classification_appeal';
  const rawRecordId = sanitizePlainText(payload.recordId || '', { max: 40, multiline: false });
  const recordId = isAppeal && !rawRecordId ? 'CASE-CLASSIFICATION' : rawRecordId;
  const reason = sanitizePlainText(payload.reason || '', { max: 60, multiline: false });
  const note = sanitizePlainText(payload.note || '', { max: 400, multiline: true });
  const suggestedUrl = sanitizePlainText(payload.suggestedUrl || '', { max: 300, multiline: false });

  if (!SUBMISSION_KINDS.includes(submissionKind)) {
    errors.push(`submissionKind must be one of: ${SUBMISSION_KINDS.join(', ')}.`);
  }
  if (isAppeal) {
    if (appealTarget && !APPEAL_TARGETS.includes(appealTarget)) {
      errors.push(`appealTarget must be one of: ${APPEAL_TARGETS.join(', ')}.`);
    }
    if (recordId !== 'CASE-CLASSIFICATION' && !RECORD_ID_REGEX.test(recordId)) {
      errors.push('recordId for an appeal must be CASE-CLASSIFICATION or a valid catalog ID.');
    }
  } else if (!RECORD_ID_REGEX.test(recordId)) {
    errors.push('Valid recordId is required (e.g., MDM-IN-PMPO-001).');
  }

  if (!CORRECTION_REASONS.includes(reason)) {
    errors.push(`reason must be one of: ${CORRECTION_REASONS.join(', ')}.`);
  }
  if (note.length < 10) {
    errors.push('note must explain the issue or appeal in at least 10 characters.');
  }
  if (suggestedUrl && !isValidHttpsUrl(suggestedUrl)) {
    errors.push('suggestedUrl must be a valid HTTPS URL.');
  }
  if (scanForSensitiveInput(`${note}\n${suggestedUrl}`).hasSensitiveData) {
    errors.push('Personal identifiers, student roll numbers, phones, or emails are prohibited.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      submissionKind,
      appealTarget: isAppeal ? appealTarget || 'authority_mapping' : null,
      recordId,
      reason,
      note,
      suggestedUrl: suggestedUrl || null,
    },
  };
}

export function computeRecordDiff(beforeOverlay = {}, afterOverlay = {}) {
  const fields = [
    'statusOverride',
    'correctedUrl',
    'correctedRequirement',
    'correctedLastVerifiedDate',
    'pendingFlag',
    'revision',
  ];
  const changes = [];
  for (const field of fields) {
    const prev = beforeOverlay?.[field] ?? null;
    const next = afterOverlay?.[field] ?? null;
    if (prev !== next) {
      changes.push({ field, from: prev, to: next });
    }
  }
  return changes;
}

export function validateReviewTransition(payload, currentOverlay = null, referenceToday = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }

  const recordId = sanitizePlainText(payload.recordId || '', { max: 40, multiline: false });
  const action = sanitizePlainText(payload.action || '', { max: 40, multiline: false });
  const reason = sanitizePlainText(payload.reason || '', { max: 240, multiline: true });
  const correctedUrl = sanitizePlainText(payload.correctedUrl || '', { max: 300, multiline: false });
  const correctedRequirement = sanitizePlainText(payload.correctedRequirement || '', {
    max: 500,
    multiline: true,
  });
  const correctedLastVerifiedDate = sanitizePlainText(payload.correctedLastVerifiedDate || '', {
    max: 20,
    multiline: false,
  });
  const expectedRevision = payload.expectedRevision;

  if (!RECORD_ID_REGEX.test(recordId)) errors.push('Valid recordId is required.');
  if (!REVIEW_ACTIONS.includes(action)) {
    errors.push(`action must be one of: ${REVIEW_ACTIONS.join(', ')}.`);
  }
  if (reason.length < 5) {
    errors.push('Review reason must be at least 5 characters for audit logging.');
  }
  if (scanForSensitiveInput(`${reason}\n${correctedRequirement}`).hasSensitiveData) {
    errors.push('Maintainer decision reasons and requirement notes must not contain PII.');
  }
  if (correctedUrl && !isValidHttpsUrl(correctedUrl)) {
    errors.push('correctedUrl must be a valid HTTPS URL.');
  }
  if (correctedLastVerifiedDate) {
    if (!parseIsoDateStrict(correctedLastVerifiedDate)) {
      errors.push('correctedLastVerifiedDate must be a valid YYYY-MM-DD date.');
    } else if (correctedLastVerifiedDate > referenceToday) {
      errors.push('correctedLastVerifiedDate cannot be in the future.');
    }
  }
  if (
    expectedRevision !== undefined &&
    (!Number.isInteger(expectedRevision) || expectedRevision < 0)
  ) {
    errors.push('expectedRevision must be a non-negative integer.');
  }

  const currentStatus = currentOverlay?.statusOverride || null;
  if (currentStatus === 'retired' && action !== 'reopen') {
    errors.push('Retired source records cannot transition unless explicitly reopened.');
  }

  const statusByAction = {
    approve: 'verified',
    correct: 'verified',
    needs_correction: 'unverified',
    retire: 'retired',
    reopen: 'unverified',
  };

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      recordId,
      action,
      reason,
      nextStatus: statusByAction[action] || 'unverified',
      correctedUrl: correctedUrl || null,
      correctedRequirement: correctedRequirement || null,
      correctedLastVerifiedDate: correctedLastVerifiedDate || null,
      linkedReceiptCode: sanitizePlainText(payload.linkedReceiptCode || '', {
        max: 40,
        multiline: false,
      }) || null,
      expectedRevision: expectedRevision ?? 0,
    },
  };
}

export function validateCorrectionResolution(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }
  const receiptCode = sanitizePlainText(payload.receiptCode || '', { max: 40, multiline: false });
  const resolution = sanitizePlainText(payload.resolution || '', { max: 40, multiline: false });
  const reason = sanitizePlainText(payload.reason || '', { max: 240, multiline: true });

  if (!/^MDM-COR-[A-F0-9]{4}-[A-F0-9]{4}$/i.test(receiptCode)) {
    errors.push('Valid receiptCode (MDM-COR-XXXX-XXXX) is required.');
  }
  if (!CORRECTION_RESOLUTIONS.includes(resolution)) {
    errors.push(`resolution must be one of: ${CORRECTION_RESOLUTIONS.join(', ')}.`);
  }
  if (reason.length < 5) {
    errors.push('Resolution reason must be at least 5 characters.');
  }
  if (scanForSensitiveInput(reason).hasSensitiveData) {
    errors.push('Resolution reasons must not contain PII.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      receiptCode: receiptCode.toUpperCase(),
      resolution,
      reason,
    },
  };
}

export { OBSERVATION_SOURCE_LABELS };

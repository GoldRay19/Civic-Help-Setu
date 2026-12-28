/**
 * Pure domain engine for the Government Hospital Queue Transparency and
 * Appointment Access Navigator (#4301).
 *
 * Shared symmetrically by React UI and the Vercel serverless API handler.
 * All relative imports carry explicit `.js` extensions for Node ESM compatibility.
 */

import {
  ACCESSIBILITY_CHECKS,
  ACCESSIBILITY_NEED_LABELS,
  ACCESSIBILITY_NEED_OPTIONS,
  APPEAL_TARGETS,
  APPOINTMENT_CHANNEL_LABELS,
  APPOINTMENT_CHANNEL_OPTIONS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CHECKPOINT_STATUSES,
  CORRECTION_REASONS,
  CORRECTION_RESOLUTIONS,
  DEPARTMENT_SCOPE_LABELS,
  DEPARTMENT_SCOPE_OPTIONS,
  EVIDENCE_CHECKLIST_TAGS,
  FACILITY_CUSTODIAN_LABELS,
  FACILITY_CUSTODIAN_OPTIONS,
  FOLLOWUP_LIMITS,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  HOSPITAL_QUEUE_SCHEMA_VERSION,
  OPD_CHECKPOINTS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  QUEUE_ISSUE_LABELS,
  QUEUE_ISSUE_CATEGORIES,
  RECORD_CATEGORIES,
  REVIEW_ACTIONS,
  SORT_OPTIONS,
  SUBMISSION_KINDS,
  VERIFICATION_STATUSES,
  WORK_PROGRESS_STAGES,
} from '../constants/hospitalQueueNavigator.js';
import { HOSPITAL_QUEUE_SOURCE_CATALOG } from '../data/hospitalQueueNavigatorCatalog.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import { inspectStringForPII } from './piiLeakageGuardService.js';

const RECORD_ID_REGEX = /^HQN-[A-Z0-9]{2,6}-[A-Z0-9]{2,12}-\d{3}$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const AUTHORITY_ORDER = Object.freeze({
  institutional: 0,
  municipal: 1,
  district: 2,
  state: 3,
  central: 4,
});

const SENSITIVE_PATTERNS = Object.freeze([
  {
    type: 'abha',
    label: '14-digit ABHA / Health ID pattern',
    regex: /\b(?:\d{2}-\d{4}-\d{4}-\d{4}|\d{14})\b/g,
  },
  {
    type: 'aadhaar',
    label: '12-digit number (possible Aadhaar or personal ID)',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    type: 'patient_record_id',
    label: 'Hospital MRN / UHID / Patient ID reference',
    regex: /\b(?:uhid|mrn|ipd\s*no|opd\s*reg(?:istration)?\s*no|patient\s*(?:id|no|number))\b\s*(?::|=|#|-)\s*[A-Z0-9-]{4,}/gi,
  },
  {
    type: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    type: 'phone',
    label: 'Mobile / telephone number',
    regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
  },
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    type: 'bank_or_account',
    label: 'Long numeric sequence (possible account or payment reference)',
    regex: /\b\d{9,18}\b/g,
  },
  {
    type: 'upi',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,}@(ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|ibl|axl|synthupi)\b/gi,
  },
  {
    type: 'credential',
    label: 'Password, OTP, PIN, or CVV mention',
    regex: /\b(?:otp|password|passcode|pin|cvv)\b(?:\s*(?:is|:|=|-)\s*\S{2,}|\s+\d{3,})/gi,
  },
]);

const SEARCH_SYNONYMS = Object.freeze({
  ors: ['appointment', 'booking', 'registration', 'online', 'portal'],
  token: ['queue', 'slip', 'cutoff', 'counter', 'abdm', 'scan'],
  queue: ['token', 'waiting', 'counter', 'cutoff', 'callout', 'opd'],
  opd: ['department', 'schedule', 'clinic', 'specialist', 'registration', 'outpatient'],
  wheelchair: ['ramp', 'lift', 'accessibility', 'rpwd', 'mobility', 'priority'],
  senior: ['priority', 'elderly', 'counter', 'wheelchair', 'accessibility'],
  grievance: ['complaint', 'charter', 'superintendent', 'cpgrams', 'officer', 'feedback'],
  telemedicine: ['esanjeevani', 'teleconsultation', 'online', 'mohfw'],
  mumbai: ['bmc', 'mcgm', 'maharashtra', 'aaple'],
  chennai: ['gcc', 'tamil nadu', 'cmcell', 'tnhealth'],
  bengaluru: ['bbmp', 'karnataka', 'ipgrs', 'karunadu'],
  delhi: ['mcd', 'pgms', 'gnctd', 'aiims'],
  lucknow: ['dgmhup', 'jansunwai', 'uttar pradesh'],
  kolkata: ['wbhealth', 'west bengal', 'kmc'],
  district: ['cmo', 'civil surgeon', 'rogi kalyan samiti', 'rks'],
});

export function parseStrictIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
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

export function isValidIsoDate(value) {
  return parseStrictIsoDate(value) !== null;
}

function toDayUtc(referenceDate) {
  if (referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())) {
    return new Date(
      Date.UTC(
        referenceDate.getUTCFullYear(),
        referenceDate.getUTCMonth(),
        referenceDate.getUTCDate()
      )
    );
  }
  if (typeof referenceDate === 'string') {
    const parsed = parseStrictIsoDate(referenceDate.slice(0, 10));
    if (parsed) return parsed;
  }
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function normalizeUrlOrNull(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') return { ok: true, url: null };
  if (typeof rawUrl !== 'string') return { ok: false, url: null };
  const safe = safeHttpUrl(rawUrl);
  if (!safe || !safe.startsWith('https://')) return { ok: false, url: null };
  try {
    const parsed = new URL(safe);
    if (parsed.username || parsed.password) return { ok: false, url: null };
    return { ok: true, url: safe };
  } catch {
    return { ok: false, url: null };
  }
}

export function scanForSensitiveInput(text) {
  const clean = typeof text === 'string' ? text : '';
  const hits = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    if (regex.test(clean)) {
      hits.push({ type: rule.type, label: rule.label });
    }
  }
  const guardText = clean.replace(/https:\/\/[^\s]+/gi, (url) =>
    /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/i.test(url) ? url : 'https://official-url'
  );
  const guardResult = inspectStringForPII(guardText);
  if (!guardResult.clean) {
    for (const violation of guardResult.violations || []) {
      const mappedType = String(violation.type || 'pii').toLowerCase();
      if (!hits.some((h) => h.type === mappedType || h.label.includes(violation.type))) {
        hits.push({
          type: mappedType,
          label: `Sensitive identifier pattern (${violation.type})`,
        });
      }
    }
  }
  return {
    hasSensitive: hits.length > 0,
    hits,
  };
}

/**
 * Validates one source catalog record at ingestion time.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  if (record.schemaVersion !== HOSPITAL_QUEUE_SCHEMA_VERSION) {
    errors.push(
      `Unsupported schemaVersion "${record.schemaVersion}"; expected "${HOSPITAL_QUEUE_SCHEMA_VERSION}".`
    );
  }
  if (typeof record.id !== 'string' || !RECORD_ID_REGEX.test(record.id)) {
    errors.push(`Invalid stable record id "${record.id}".`);
  }
  if (!Number.isInteger(record.recordVersion) || record.recordVersion < 1) {
    errors.push('recordVersion must be an integer >= 1.');
  }
  if (typeof record.title !== 'string' || !record.title.trim()) {
    errors.push('title is required.');
  }
  if (!AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`Invalid authorityLevel "${record.authorityLevel}".`);
  }
  if (!RECORD_CATEGORIES.includes(record.category)) {
    errors.push(`Invalid category "${record.category}".`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus "${record.verificationStatus}".`);
  }
  if (!FRESHNESS_TIERS.includes(record.freshnessTier)) {
    errors.push(`Invalid freshnessTier "${record.freshnessTier}".`);
  }
  if (
    record.reviewIntervalDays !== undefined &&
    (!Number.isInteger(record.reviewIntervalDays) || record.reviewIntervalDays < 1)
  ) {
    errors.push('reviewIntervalDays must be a positive integer when provided.');
  }

  const j = record.jurisdiction;
  if (!j || typeof j !== 'object' || !AUTHORITY_LEVELS.includes(j.scope) || !String(j.state || '').trim()) {
    errors.push('jurisdiction.scope and jurisdiction.state are required.');
  } else if (j.scope !== record.authorityLevel) {
    errors.push('jurisdiction.scope must match authorityLevel.');
  }

  const src = record.source;
  if (!src || typeof src !== 'object') {
    errors.push('source object is required.');
  } else {
    for (const key of ['title', 'issuingAuthority', 'jurisdiction']) {
      if (typeof src[key] !== 'string' || !src[key].trim()) {
        errors.push(`source.${key} is required.`);
      }
    }
    const urlCheck = normalizeUrlOrNull(src.url);
    if (!urlCheck.ok) {
      errors.push('source.url must be a valid HTTPS URL without embedded credentials (or null when unavailable).');
    } else if (!urlCheck.url && record.verificationStatus === 'verified') {
      errors.push('Verified records must include an HTTPS source.url.');
    }

    if (src.publicationDate !== null && src.publicationDate !== undefined && !isValidIsoDate(src.publicationDate)) {
      errors.push(`Invalid source.publicationDate "${src.publicationDate}".`);
    }
    if (src.effectiveDate !== null && src.effectiveDate !== undefined && !isValidIsoDate(src.effectiveDate)) {
      errors.push(`Invalid source.effectiveDate "${src.effectiveDate}".`);
    }
    if (!isValidIsoDate(src.lastVerifiedDate)) {
      errors.push(`Invalid source.lastVerifiedDate "${src.lastVerifiedDate}".`);
    } else if (src.publicationDate && isValidIsoDate(src.publicationDate) && src.publicationDate > src.lastVerifiedDate) {
      errors.push('source.publicationDate cannot be later than source.lastVerifiedDate.');
    }
  }

  for (const field of [
    'officialRequirement',
    'explanatoryTip',
    'communityObservationBoundary',
    'maintainerNote',
    'limitationNotice',
  ]) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`${field} is required.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Ingests source records with deduplication and deterministic ordering.
 * Exact duplicates collapse cleanly; conflicting duplicates sharing an ID throw.
 */
export function ingestHospitalQueueCatalog(records = HOSPITAL_QUEUE_SOURCE_CATALOG) {
  if (!Array.isArray(records)) {
    throw new Error('Catalog records must be an array.');
  }
  const map = new Map();
  for (const row of records) {
    const validation = validateSourceRecord(row);
    if (!validation.valid) {
      throw new Error(`Invalid record "${row?.id || 'unknown'}": ${validation.errors.join(' ')}`);
    }
    const serialized = JSON.stringify(row);
    if (map.has(row.id)) {
      if (JSON.stringify(map.get(row.id)) !== serialized) {
        throw new Error(`Conflicting duplicate record "${row.id}" detected during ingestion.`);
      }
      continue;
    }
    map.set(row.id, structuredClone(row));
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

/**
 * Evaluates source freshness against configurable review intervals and blocks
 * stale, future-dated, invalid-dated, missing, conflicting, or unverified records
 * from appearing as current verified facts.
 */
export function evaluateRecordFreshness(
  record,
  { referenceDate = new Date(), freshnessMaxAgeDays = FRESHNESS_MAX_AGE_DAYS } = {}
) {
  const refDay = toDayUtc(referenceDate);
  const maxAgeDays =
    Number.isInteger(record?.reviewIntervalDays) && record.reviewIntervalDays > 0
      ? record.reviewIntervalDays
      : freshnessMaxAgeDays[record?.freshnessTier] ?? FRESHNESS_MAX_AGE_DAYS.appointment_channel_helpline;

  const verifiedDt = parseStrictIsoDate(record?.source?.lastVerifiedDate);
  if (!verifiedDt) {
    return {
      ageDays: null,
      maxAgeDays,
      isStale: true,
      isFutureDated: false,
      state: 'invalid_date',
      label: 'Invalid verification date — cannot rely on as current verified fact',
      canPresentAsCurrentVerified: false,
    };
  }

  const ageDays = Math.floor((refDay.getTime() - verifiedDt.getTime()) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      ageDays,
      maxAgeDays,
      isStale: true,
      isFutureDated: true,
      state: 'future_dated',
      label: 'Future-dated verification timestamp — unverified',
      canPresentAsCurrentVerified: false,
    };
  }

  const isStale = ageDays >= maxAgeDays;
  if (isStale) {
    return {
      ageDays,
      maxAgeDays,
      isStale: true,
      isFutureDated: false,
      state: 'stale',
      label: `Stale (${ageDays}d old; review interval ${maxAgeDays}d) — confirm directly with hospital/authority`,
      canPresentAsCurrentVerified: false,
    };
  }

  const statusAllowsVerified = record?.verificationStatus === 'verified';
  return {
    ageDays,
    maxAgeDays,
    isStale: false,
    isFutureDated: false,
    state: statusAllowsVerified ? 'current' : 'non_verified_status',
    label: statusAllowsVerified
      ? `Current (${ageDays}d / ${maxAgeDays}d review cycle)`
      : 'Not independently verified as complete — review scope caveats below',
    canPresentAsCurrentVerified: statusAllowsVerified,
  };
}

/**
 * Combines bundled validated records with optional server review overlays.
 */
export function getHospitalQueueCatalog({
  records = HOSPITAL_QUEUE_SOURCE_CATALOG,
  reviewOverlays = {},
  referenceDate = new Date(),
  freshnessMaxAgeDays = FRESHNESS_MAX_AGE_DAYS,
  includeRetired = false,
} = {}) {
  const base = ingestHospitalQueueCatalog(records);
  const enriched = [];

  for (const row of base) {
    const overlay = reviewOverlays && typeof reviewOverlays === 'object' ? reviewOverlays[row.id] : null;
    const effective = structuredClone(row);
    let revision = 0;

    if (overlay && typeof overlay === 'object') {
      if (VERIFICATION_STATUSES.includes(overlay.statusOverride)) {
        effective.verificationStatus = overlay.statusOverride;
      }
      if (overlay.correctedUrl !== undefined) {
        const urlRes = normalizeUrlOrNull(overlay.correctedUrl);
        if (urlRes.ok) effective.source.url = urlRes.url;
      }
      if (typeof overlay.correctedRequirement === 'string' && overlay.correctedRequirement.trim()) {
        effective.officialRequirement = sanitizePlainText(overlay.correctedRequirement, { max: 800 });
      }
      if (overlay.correctedLastVerifiedDate && isValidIsoDate(overlay.correctedLastVerifiedDate)) {
        effective.source.lastVerifiedDate = overlay.correctedLastVerifiedDate;
      }
      if (Number.isInteger(overlay.recordVersion) && overlay.recordVersion >= effective.recordVersion) {
        effective.recordVersion = overlay.recordVersion;
      }
      if (Number.isInteger(overlay.revision) && overlay.revision >= 0) {
        revision = overlay.revision;
      }
    }

    if (!includeRetired && effective.verificationStatus === 'retired') {
      continue;
    }

    const freshness = evaluateRecordFreshness(effective, { referenceDate, freshnessMaxAgeDays });
    enriched.push({
      ...effective,
      freshness,
      reviewMeta: {
        revision,
        lastAction: overlay?.lastAction || null,
        lastReviewedAt: overlay?.lastReviewedAt || null,
        lastReviewedBy: overlay?.lastReviewedBy || null,
        lastReason: overlay?.lastReason || null,
        pendingFlag: Boolean(overlay?.pendingFlag),
      },
    });
  }

  return enriched;
}

/**
 * Deterministic search and filtering across plain-language phrase, authority,
 * location/state, category, record ID, verification status, and freshness state.
 */
export function searchHospitalQueueRecords(
  catalog = [],
  {
    query = '',
    state = '',
    authorityLevel = '',
    category = '',
    recordId = '',
    verificationStatus = '',
    freshnessState = '',
    sortBy = 'relevance',
  } = {}
) {
  const safeSort = SORT_OPTIONS.includes(sortBy) ? sortBy : 'relevance';
  const rawQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const tokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];
  const exactRecordIdFilter = typeof recordId === 'string' ? recordId.trim().toUpperCase() : '';

  const scored = [];
  for (const rec of catalog) {
    if (state && rec.jurisdiction?.state !== state) continue;
    if (authorityLevel && rec.authorityLevel !== authorityLevel) continue;
    if (category && rec.category !== category) continue;
    if (exactRecordIdFilter && !rec.id.toUpperCase().includes(exactRecordIdFilter)) continue;
    if (verificationStatus && rec.verificationStatus !== verificationStatus) continue;
    if (freshnessState === 'fresh_only' && rec.freshness?.isStale) continue;
    if (freshnessState === 'stale_only' && !rec.freshness?.isStale) continue;
    if (
      freshnessState === 'review_queue' &&
      !rec.reviewMeta?.pendingFlag &&
      rec.verificationStatus === 'verified'
    ) {
      continue;
    }

    const haystack = [
      rec.id,
      rec.title,
      rec.authorityLevel,
      AUTHORITY_LEVEL_LABELS[rec.authorityLevel],
      rec.category,
      rec.jurisdiction?.state,
      rec.jurisdiction?.district,
      rec.jurisdiction?.municipality,
      rec.source?.title,
      rec.source?.issuingAuthority,
      rec.source?.jurisdiction,
      rec.source?.url || '',
      rec.officialRequirement,
      rec.explanatoryTip,
      ...(rec.supportedIssueCategories || []),
      'hospital opd queue token appointment registration schedule accessibility grievance',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    let matchScore = 0;
    if (tokens.length > 0) {
      let allMatched = true;
      for (const token of tokens) {
        const variants = [token, ...(SEARCH_SYNONYMS[token] || [])];
        const matchedVariant = variants.find((v) => haystack.includes(v));
        if (!matchedVariant) {
          allMatched = false;
          break;
        }
        if (rec.id.toLowerCase() === token) matchScore += 100;
        else if (rec.id.toLowerCase().includes(token)) matchScore += 45;
        else if (rec.title.toLowerCase().includes(token)) matchScore += 25;
        else if (rec.source?.issuingAuthority?.toLowerCase().includes(token)) matchScore += 20;
        else if (matchedVariant === token) matchScore += 10;
        else matchScore += 5;
      }
      if (!allMatched) continue;
    }

    scored.push({ rec, matchScore });
  }

  scored.sort((a, b) => {
    if (safeSort === 'last_verified_desc') {
      const cmp = (b.rec.source?.lastVerifiedDate || '').localeCompare(
        a.rec.source?.lastVerifiedDate || '',
        'en'
      );
      if (cmp !== 0) return cmp;
    } else if (safeSort === 'authority_tier') {
      const tierCmp =
        (AUTHORITY_ORDER[a.rec.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.rec.authorityLevel] ?? 9);
      if (tierCmp !== 0) return tierCmp;
    } else if (safeSort === 'relevance') {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      const verA = a.rec.freshness?.canPresentAsCurrentVerified ? 0 : 1;
      const verB = b.rec.freshness?.canPresentAsCurrentVerified ? 0 : 1;
      if (verA !== verB) return verA - verB;
      const tierCmp =
        (AUTHORITY_ORDER[a.rec.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.rec.authorityLevel] ?? 9);
      if (tierCmp !== 0) return tierCmp;
    }
    return a.rec.id.localeCompare(b.rec.id, 'en');
  });

  const rankingExplanation =
    safeSort === 'relevance'
      ? 'Ordered deterministically by: query match score (exact ID > title/authority > phrase/synonym), then current verified status, then authority tier (Institutional → Central), then Record ID.'
      : safeSort === 'authority_tier'
        ? 'Ordered deterministically by: authority tier (Institutional → Municipal → District → State → Central), then Record ID.'
        : safeSort === 'last_verified_desc'
          ? 'Ordered deterministically by: newest lastVerifiedDate descending, then Record ID.'
          : 'Ordered deterministically by: Record ID ascending (A–Z).';

  return {
    items: scored.map((entry) => entry.rec),
    totalCount: scored.length,
    rankingExplanation,
  };
}

/**
 * Separates Central, State, District, Municipal, and Institutional responsibilities
 * without collapsing hospital ownership or assuming central portals run local counters.
 */
export function mapHospitalAccessToAuthorities(caseForm = {}, catalog = []) {
  const state =
    typeof caseForm.state === 'string' && caseForm.state.trim()
      ? caseForm.state.trim()
      : 'Maharashtra';
  const facilityCustodian = FACILITY_CUSTODIAN_OPTIONS.includes(caseForm.facilityCustodian)
    ? caseForm.facilityCustodian
    : 'unknown';
  const issueCategory = QUEUE_ISSUE_CATEGORIES.includes(caseForm.issueCategory)
    ? caseForm.issueCategory
    : 'not_selected';
  const appointmentChannel = APPOINTMENT_CHANNEL_OPTIONS.includes(caseForm.appointmentChannel)
    ? caseForm.appointmentChannel
    : 'not_selected';
  const isKnownState = HOSPITAL_QUEUE_SOURCE_CATALOG.some((r) => r.jurisdiction?.state === state);

  const findPreferred = (level, preferredState = state) => {
    const candidates = catalog.filter(
      (r) =>
        r.authorityLevel === level &&
        (level === 'central' || level === 'district' || level === 'institutional'
          ? true
          : r.jurisdiction?.state === preferredState)
    );
    return (
      candidates.find((r) => r.freshness?.canPresentAsCurrentVerified) ||
      candidates.find((r) => r.verificationStatus === 'partial') ||
      candidates[0] ||
      null
    );
  };

  const institutionalRec =
    state === 'Delhi' && facilityCustodian === 'central_autonomous_institute'
      ? catalog.find((r) => r.id === 'HQN-IN-AIIM-009') || findPreferred('institutional')
      : catalog.find((r) => r.id === 'HQN-IN-INST-025') || findPreferred('institutional');
  const municipalRec = findPreferred('municipal');
  const districtRec = findPreferred('district');
  const stateRec = findPreferred('state');
  const centralRec =
    appointmentChannel === 'online_ors_portal'
      ? catalog.find((r) => r.id === 'HQN-IN-ORSP-001') || findPreferred('central')
      : appointmentChannel === 'esanjeevani_teleconsultation'
        ? catalog.find((r) => r.id === 'HQN-IN-ESNJ-004') || findPreferred('central')
        : issueCategory === 'grievance_redressal_delay'
          ? catalog.find((r) => r.id === 'HQN-IN-CPGR-007') || findPreferred('central')
          : catalog.find((r) => r.id === 'HQN-IN-CHRT-003') || findPreferred('central');

  const tiers = [
    {
      level: 'institutional',
      title: 'Institutional Hospital Administration & OPD Counter',
      appliesNow:
        facilityCustodian === 'central_autonomous_institute' ||
        facilityCustodian === 'state_medical_college' ||
        facilityCustodian === 'unknown',
      availability: institutionalRec?.verificationStatus || 'partial',
      responsibility:
        'Same-day registration cutoffs, specialty OPD rooms, wheelchair/priority counters, token screens, and the hospital Grievance Officer / Medical Superintendent.',
      note:
        institutionalRec?.officialRequirement ||
        'Confirm daily counter timings and priority desks directly with the hospital patient facilitation desk.',
      linkedRecord: institutionalRec,
    },
    {
      level: 'municipal',
      title: 'Municipal Corporation / ULB Public Health Hospitals',
      appliesNow: facilityCustodian === 'municipal_hospital',
      availability: municipalRec
        ? municipalRec.freshness?.isStale
          ? 'stale_review_needed'
          : municipalRec.verificationStatus
        : isKnownState
          ? 'unavailable'
          : 'unlisted_state',
      responsibility:
        'Governs municipal corporation hospitals, maternity homes, and urban dispensaries, including civic grievance portals and hospital oversight.',
      note: municipalRec
        ? municipalRec.officialRequirement
        : `No verified municipal hospital portal is bundled for "${state}". Confirm your city municipal health portal directly.`,
      linkedRecord: municipalRec,
    },
    {
      level: 'district',
      title: 'District Civil Surgeon / CMO & Rogi Kalyan Samiti',
      appliesNow:
        facilityCustodian === 'district_hospital' ||
        facilityCustodian === 'community_primary_centre',
      availability: districtRec?.verificationStatus || 'missing',
      responsibility:
        'District CMO / Civil Surgeon and hospital Rogi Kalyan Samiti oversee District Hospitals, Sub-District Hospitals, CHCs, and PHCs.',
      note:
        districtRec?.limitationNotice ||
        'District-by-district CMO contact directories are unavailable locally; verify on your official State Health portal or hospital board.',
      linkedRecord: districtRec,
    },
    {
      level: 'state',
      title: 'State / UT Department of Health & State Grievance Portal',
      appliesNow:
        facilityCustodian === 'state_medical_college' ||
        facilityCustodian === 'district_hospital' ||
        facilityCustodian === 'community_primary_centre',
      availability: stateRec
        ? stateRec.freshness?.isStale
          ? 'stale_review_needed'
          : stateRec.verificationStatus
        : 'unavailable',
      responsibility:
        'State Health Department and State Medical Education Directorate publish state hospital rules, referral circulars, and state-wide escalation portals.',
      note: stateRec
        ? stateRec.officialRequirement
        : `No verified State Health portal is bundled for "${state}". Confirm your State Government health portal directly.`,
      linkedRecord: stateRec,
    },
    {
      level: 'central',
      title: 'Central Ministry & National Digital Portals (MoHFW / ORS / eSanjeevani / DEPwD / CPGRAMS)',
      appliesNow:
        facilityCustodian === 'central_autonomous_institute' ||
        appointmentChannel === 'online_ors_portal' ||
        appointmentChannel === 'esanjeevani_teleconsultation',
      availability: centralRec?.verificationStatus || 'verified',
      responsibility:
        'Operates national portals (ORS, eSanjeevani, ABDM standards, CPGRAMS) and publishes national Patient Rights & RPwD accessibility frameworks.',
      note:
        facilityCustodian === 'central_autonomous_institute'
          ? 'Central institutes report to central ministries alongside their institutional Medical Superintendent.'
          : 'National frameworks do not override local hospital registration cutoffs or issue municipal/state OPD tokens.',
      linkedRecord: centralRec,
    },
  ];

  const primaryGuidance =
    facilityCustodian === 'unknown'
      ? 'Hospital governing authority is marked Unknown. Confirm on the hospital board or State portal whether it is an Autonomous Central Institute, State Medical College, District Hospital, Municipal Hospital, or CHC/PHC.'
      : facilityCustodian === 'municipal_hospital' && !municipalRec
        ? `Municipal hospital portal for "${state}" is unavailable in this directory. Confirm your city ULB health portal directly rather than filing under another city.`
        : `Primary governing scope: ${FACILITY_CUSTODIAN_LABELS[facilityCustodian]} · Issue: ${QUEUE_ISSUE_LABELS[issueCategory] || issueCategory}.`;

  return {
    state,
    isKnownState,
    facilityCustodian,
    issueCategory,
    appointmentChannel,
    primaryGuidance,
    tiers,
  };
}

/**
 * Evaluates visit preparation completeness, queue/token transparency checkpoints,
 * accessibility checks, date chronology, and PII safety without claiming live wait data.
 */
export function evaluateHospitalAccessPlan(draft = {}, { referenceDate = new Date() } = {}) {
  const refDayStr = toDayUtc(referenceDate).toISOString().slice(0, 10);
  const validationErrors = [];
  const findings = [];

  if (draft.facilityCustodian && !FACILITY_CUSTODIAN_OPTIONS.includes(draft.facilityCustodian)) {
    validationErrors.push('Select a valid hospital governing category.');
  }
  if (draft.appointmentChannel && !APPOINTMENT_CHANNEL_OPTIONS.includes(draft.appointmentChannel)) {
    validationErrors.push('Select a valid appointment channel.');
  }
  if (draft.issueCategory && !QUEUE_ISSUE_CATEGORIES.includes(draft.issueCategory)) {
    validationErrors.push('Select a valid queue or access concern category.');
  }
  if (draft.accessibilityNeed && !ACCESSIBILITY_NEED_OPTIONS.includes(draft.accessibilityNeed)) {
    validationErrors.push('Select a valid accessibility focus option.');
  }
  if (draft.departmentScope && !DEPARTMENT_SCOPE_OPTIONS.includes(draft.departmentScope)) {
    validationErrors.push('Select a valid OPD department scope.');
  }
  if (draft.progress && !WORK_PROGRESS_STAGES.includes(draft.progress)) {
    validationErrors.push('Select a valid follow-up progress stage.');
  }

  for (const cp of OPD_CHECKPOINTS) {
    const val = draft[cp.key] || 'Unchecked';
    if (!CHECKPOINT_STATUSES.includes(val)) {
      validationErrors.push(`Invalid checkpoint status for ${cp.label}.`);
    }
  }

  const accessChecks = Array.isArray(draft.accessibilityChecks) ? draft.accessibilityChecks : [];
  if (accessChecks.some((c) => !ACCESSIBILITY_CHECKS.includes(c))) {
    validationErrors.push('Unknown accessibility check item.');
  }

  const dateFields = [
    ['observationDate', 'Observation / visit date'],
    ['reportedDate', 'Helpdesk / grievance date'],
    ['recheckedDate', 'Follow-up revisit date'],
  ];
  for (const [key, label] of dateFields) {
    const val = draft[key];
    if (val) {
      if (!isValidIsoDate(val)) {
        validationErrors.push(`${label} must be a valid calendar date (YYYY-MM-DD).`);
      } else if (val > refDayStr) {
        validationErrors.push(`${label} cannot be in the future (${val} > ${refDayStr}).`);
      }
    }
  }

  if (
    draft.observationDate &&
    draft.reportedDate &&
    isValidIsoDate(draft.observationDate) &&
    isValidIsoDate(draft.reportedDate) &&
    draft.reportedDate < draft.observationDate
  ) {
    findings.push('Helpdesk/grievance date precedes initial observation date. Recheck your sequence.');
  }
  if (
    draft.reportedDate &&
    draft.recheckedDate &&
    isValidIsoDate(draft.reportedDate) &&
    isValidIsoDate(draft.recheckedDate) &&
    draft.recheckedDate < draft.reportedDate
  ) {
    findings.push('Revisit date precedes grievance date. Check your follow-up chronology.');
  }
  if (
    draft.observationDate &&
    draft.recheckedDate &&
    isValidIsoDate(draft.observationDate) &&
    isValidIsoDate(draft.recheckedDate) &&
    draft.recheckedDate < draft.observationDate
  ) {
    findings.push('Revisit date precedes initial visit date. Verify entered dates.');
  }

  const sensitiveNotesCheck = scanForSensitiveInput(
    `${draft.facilityLabel || ''}\n${draft.userNotes || ''}`
  );
  if (sensitiveNotesCheck.hasSensitive) {
    validationErrors.push(
      `Remove patient or personal identifiers (${sensitiveNotesCheck.hits.map((h) => h.label).join(', ')}) from facility label or notes.`
    );
  }

  const unclearPoints = OPD_CHECKPOINTS.filter((cp) => {
    const val = draft[cp.key] || 'Unchecked';
    return ['Unclear / unposted', 'Counter closed / paused', 'Token quota exhausted'].includes(val);
  }).map((cp) => `${cp.label} (${draft[cp.key]})`);

  const observedCount = OPD_CHECKPOINTS.filter(
    (cp) => (draft[cp.key] || 'Unchecked') !== 'Unchecked'
  ).length;

  if (unclearPoints.length > 0) {
    findings.push(`Reported access/transparency gaps: ${unclearPoints.join('; ')}.`);
  }
  if (observedCount < OPD_CHECKPOINTS.length) {
    findings.push(
      `${OPD_CHECKPOINTS.length - observedCount} of ${OPD_CHECKPOINTS.length} OPD access checkpoints remain unchecked.`
    );
  }

  if (draft.appointmentChannel === 'online_ors_portal') {
    findings.push(
      'ORS pre-booking selected: confirm on https://ors.gov.in/ whether the specific hospital department accepts ORS slots and whether counter validation is required before the cut-off time.'
    );
  } else if (draft.appointmentChannel === 'esanjeevani_teleconsultation') {
    findings.push(
      'eSanjeevani teleconsultation selected: confirm state operating hours on https://esanjeevani.mohfw.gov.in/; never use teleconsultation for emergency symptoms.'
    );
  } else if (draft.appointmentChannel === 'walk_in_counter_token') {
    findings.push(
      'Walk-in counter token selected: published counter opening times, daily token caps, and fee exemptions vary by hospital and must be confirmed directly at the registration hall.'
    );
  } else if (draft.appointmentChannel === 'not_selected') {
    findings.push(
      'Select an appointment or registration channel to tailor pre-visit verification prompts.'
    );
  }

  if (draft.accessibilityNeed === 'wheelchair_or_mobility_aid') {
    findings.push(
      'Mobility-aid focus: verify step-free entrance ramps, working lifts to upper OPD floors, and wheelchair desk location directly with the hospital enquiry desk.'
    );
  } else if (draft.accessibilityNeed === 'senior_citizen_priority') {
    findings.push(
      'Senior-citizen focus: confirm whether a dedicated registration counter, priority seating, or volunteer escort is published at the facility.'
    );
  } else if (draft.accessibilityNeed === 'low_vision_or_hearing_support') {
    findings.push(
      'Sensory accessibility focus: check both visual token screens and audible callouts so patients are not missed in crowded waiting halls.'
    );
  }

  if (accessChecks.length < ACCESSIBILITY_CHECKS.length) {
    findings.push(
      `${accessChecks.length}/${ACCESSIBILITY_CHECKS.length} physical and communication accessibility checks marked confirmed.`
    );
  } else {
    findings.push('All 4 physical & communication accessibility checks marked confirmed by visitor.');
  }

  if (draft.progress && draft.progress !== 'Preparing visit' && !draft.observationDate) {
    findings.push('Add your observation/visit date for the selected progress stage.');
  }
  if (draft.progress === 'Barrier persisted on revisit') {
    findings.push(
      'Barrier persisted on revisit: escalate from the hospital Grievance Officer / Medical Superintendent to the governing Municipal, District, or State portal with masked receipt dates.'
    );
  }

  return {
    valid: validationErrors.length === 0,
    validationErrors,
    findings,
    checkpointsReviewed: observedCount,
    totalCheckpoints: OPD_CHECKPOINTS.length,
    accessibilityConfirmed: accessChecks.length,
    isUnverifiedObservation: true,
    liveAvailabilityDisclaimer:
      'No live queue wait times, token balances, bed vacancies, or clinician rosters are fetched or guaranteed here.',
  };
}

/**
 * Generates an editable, privacy-safe summary preserving category, dates,
 * checkpoints, evidence inventory, and current verified official sources.
 */
export function generateHospitalAccessSummary({
  caseForm = {},
  evaluation = null,
  authorityMap = null,
  evidenceItems = [],
  checkedItems = {},
  checklistItems = [],
  catalog = [],
  generatedDate = new Date().toISOString().slice(0, 10),
} = {}) {
  const effectiveEval =
    evaluation || evaluateHospitalAccessPlan(caseForm, { referenceDate: generatedDate });

  const preferredCentralId =
    authorityMap?.tiers?.find((t) => t.level === 'central')?.linkedRecord?.id || 'HQN-IN-ORSP-001';

  const relevantVerifiedSources = (catalog || [])
    .filter((rec) => {
      if (rec.freshness?.isStale || !rec.freshness?.canPresentAsCurrentVerified) return false;
      if (rec.authorityLevel === 'central') return true;
      return rec.jurisdiction?.state === caseForm.state;
    })
    .sort((a, b) => {
      const aStateMatch = a.jurisdiction?.state === caseForm.state ? 0 : 1;
      const bStateMatch = b.jurisdiction?.state === caseForm.state ? 0 : 1;
      if (aStateMatch !== bStateMatch) return aStateMatch - bStateMatch;
      const aPref = a.id === preferredCentralId ? 0 : 1;
      const bPref = b.id === preferredCentralId ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
      return a.id.localeCompare(b.id, 'en');
    })
    .slice(0, 6);

  const excludedCount = (catalog || []).filter(
    (rec) =>
      (rec.jurisdiction?.state === caseForm.state || rec.authorityLevel === 'central') &&
      (rec.freshness?.isStale || !rec.freshness?.canPresentAsCurrentVerified)
  ).length;

  const doneCount = checklistItems.filter((item) => Boolean(checkedItems[item.id])).length;
  const accessChecks = Array.isArray(caseForm.accessibilityChecks) ? caseForm.accessibilityChecks : [];
  const evidenceTags = Array.isArray(caseForm.evidenceTags) ? caseForm.evidenceTags : [];

  const lines = [
    'GOVERNMENT HOSPITAL QUEUE & APPOINTMENT ACCESS OBSERVATION SUMMARY (VISITOR REPORT — UNVERIFIED)',
    `Generated: ${generatedDate}`,
    `State / UT: ${caseForm.state || 'Not specified'}`,
    `Public Facility Name (non-sensitive, no patient details): ${sanitizePlainText(caseForm.facilityLabel || 'Not specified', { max: 140 })}`,
    `Hospital Governing Category: ${FACILITY_CUSTODIAN_LABELS[caseForm.facilityCustodian] || 'Unknown'}`,
    `Department Scope: ${DEPARTMENT_SCOPE_LABELS[caseForm.departmentScope] || 'General Medicine OPD'}`,
    `Appointment Channel: ${APPOINTMENT_CHANNEL_LABELS[caseForm.appointmentChannel] || 'Not selected'}`,
    `Issue / Access Category: ${QUEUE_ISSUE_LABELS[caseForm.issueCategory] || 'Not selected'}`,
    `Accessibility Focus: ${ACCESSIBILITY_NEED_LABELS[caseForm.accessibilityNeed] || 'General OPD visitor'}`,
    `Follow-Up Stage: ${caseForm.progress || 'Preparing visit'}`,
    '',
    'DATES RECORDED',
    `- Observation / Visit Date: ${caseForm.observationDate || 'Not recorded'}`,
    `- Helpdesk / Grievance Date: ${caseForm.reportedDate || 'Not recorded'}`,
    `- Revisit Date: ${caseForm.recheckedDate || 'Not recorded'}`,
    '',
    'OPD QUEUE & ACCESSIBILITY CHECKPOINTS (VISITOR OBSERVATION)',
    ...OPD_CHECKPOINTS.map((cp) => `- ${cp.label}: ${caseForm[cp.key] || 'Unchecked'}`),
    ...ACCESSIBILITY_CHECKS.map(
      (chk) => `- ${accessChecks.includes(chk) ? '[x]' : '[ ]'} ${chk}`
    ),
    '',
    'NEUTRAL OBSERVATION NOTES (NO PATIENT IDENTIFIERS OR DIAGNOSES)',
    sanitizePlainText(caseForm.userNotes || 'No additional observation note entered.', { max: 600 }),
    '',
    'ACCESS & READINESS CUES (NOT AN OFFICIAL FINDING OR LIVE STATUS)',
    ...effectiveEval.findings.map((f) => `- ${f}`),
    '',
    'EVIDENCE & PREPARATION INVENTORY (LOCAL METADATA ONLY — NO RAW FILES EXPORTED)',
    `- Checklist items completed by visitor: ${doneCount}/${checklistItems.length}`,
    ...EVIDENCE_CHECKLIST_TAGS.map(
      (tag) => `- ${evidenceTags.includes(tag) ? '[x]' : '[ ]'} ${tag}`
    ),
    ...(evidenceItems.length
      ? evidenceItems.map(
          (item) =>
            `- ${item.fileName} (${item.mimeType}, ${item.sizeLabel}, metadata stripped: ${item.metadataStripped ? 'yes (canvas/binary strip)' : 'no — check manually'})`
        )
      : ['- No local evidence files attached']),
    '',
    'GOVERNING AUTHORITY SUMMARY',
    authorityMap?.primaryGuidance || 'Confirm hospital governing authority before escalating.',
    '',
    'CURRENT VERIFIED OFFICIAL REFERENCES (CONFIRM DIRECTLY WITH HOSPITAL / PORTAL)',
    ...(relevantVerifiedSources.length
      ? relevantVerifiedSources.map(
          (rec) =>
            `- [${rec.id}] ${rec.source.title} (${rec.source.issuingAuthority} | ${rec.jurisdiction.state}) — ${rec.source.url} | Published: ${rec.source.publicationDate || 'unavailable'} | Verified: ${rec.source.lastVerifiedDate}`
        )
      : ['- No current verified state/municipal link is confirmed for this selection. Check the hospital noticeboard or official State Health portal directly.']),
    ...(excludedCount > 0
      ? [
          `- Note: ${excludedCount} partial, missing, unverified, or stale reference(s) were excluded from current verified citations.`,
        ]
      : []),
    '',
    PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission,
    PRIVACY_AND_BOUNDARY_NOTICES.emergencyBoundary,
  ];

  return lines.join('\n');
}

export function validateCorrectionPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, error: 'Payload must be an object.' };
  }
  const submissionKind = SUBMISSION_KINDS.includes(payload.submissionKind)
    ? payload.submissionKind
    : 'source_correction';
  const appealTarget = APPEAL_TARGETS.includes(payload.appealTarget)
    ? payload.appealTarget
    : 'source_record';
  const recordId =
    typeof payload.recordId === 'string' && payload.recordId.trim()
      ? payload.recordId.trim().toUpperCase()
      : submissionKind === 'classification_appeal'
        ? 'CASE-CLASSIFICATION'
        : '';

  if (
    recordId !== 'CASE-CLASSIFICATION' &&
    !HOSPITAL_QUEUE_SOURCE_CATALOG.some((r) => r.id === recordId)
  ) {
    return { valid: false, error: 'Select a valid catalog record ID (or classification appeal).' };
  }

  const reason = typeof payload.reason === 'string' ? payload.reason.trim() : '';
  if (!CORRECTION_REASONS.includes(reason)) {
    return { valid: false, error: 'Select a valid structured correction or appeal reason.' };
  }

  const note = sanitizePlainText(payload.note || '', {
    max: FOLLOWUP_LIMITS.maxAppealNoteLength,
    multiline: true,
  });
  if (!note || note.length < 8) {
    return {
      valid: false,
      error: 'Provide a concise non-personal explanation (at least 8 characters).',
    };
  }

  const pii = scanForSensitiveInput(note);
  if (pii.hasSensitive) {
    return {
      valid: false,
      error: `Remove personal or patient identifiers (${pii.hits.map((h) => h.label).join(', ')}) before sending.`,
    };
  }

  let suggestedUrl = null;
  if (payload.suggestedUrl !== undefined && payload.suggestedUrl !== null && payload.suggestedUrl !== '') {
    const check = normalizeUrlOrNull(payload.suggestedUrl);
    if (!check.ok || !check.url) {
      return {
        valid: false,
        error: 'Suggested official URL must start with https:// and contain no credentials.',
      };
    }
    suggestedUrl = check.url;
  }

  return {
    valid: true,
    sanitized: {
      submissionKind,
      appealTarget,
      recordId,
      reason,
      note,
      suggestedUrl,
    },
  };
}

export function validateReviewTransition(currentOverlay, body, nowIso = new Date().toISOString()) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Invalid review decision payload.' };
  }
  const {
    recordId,
    action,
    reason,
    expectedRevision,
    correctedUrl,
    correctedRequirement,
    correctedLastVerifiedDate,
  } = body;

  const baseRecord = HOSPITAL_QUEUE_SOURCE_CATALOG.find((r) => r.id === recordId);
  if (!baseRecord) {
    return { valid: false, error: 'Unknown catalog recordId.' };
  }
  if (!REVIEW_ACTIONS.includes(action)) {
    return { valid: false, error: `Invalid review action "${action}".` };
  }
  const cleanReason = sanitizePlainText(reason || '', {
    max: FOLLOWUP_LIMITS.maxCorrectionReasonLength,
    multiline: false,
  });
  if (!cleanReason || cleanReason.length < 4) {
    return { valid: false, error: 'Provide a clear audit reason (at least 4 characters).' };
  }

  const pii = scanForSensitiveInput(cleanReason);
  if (pii.hasSensitive) {
    return { valid: false, error: 'Audit reasons must not include personal or patient identifiers.' };
  }

  const currentRev = Number.isInteger(currentOverlay?.revision) ? currentOverlay.revision : 0;
  if (
    expectedRevision !== undefined &&
    (!Number.isSafeInteger(expectedRevision) || expectedRevision !== currentRev)
  ) {
    return { valid: false, conflict: true, error: 'Revision conflict — reload latest review state.' };
  }

  const currentStatus = currentOverlay?.statusOverride || baseRecord.verificationStatus;
  if (currentStatus === 'retired' && action !== 'reopen') {
    return { valid: false, conflict: true, error: 'Retired records must be reopened before editing.' };
  }
  if (currentStatus !== 'retired' && action === 'reopen') {
    return { valid: false, conflict: true, error: 'Only retired records can be reopened.' };
  }

  let nextStatus = currentStatus;
  if (action === 'approve' || action === 'correct') nextStatus = 'verified';
  else if (action === 'needs_correction') nextStatus = 'unverified';
  else if (action === 'retire') nextStatus = 'retired';
  else if (action === 'reopen') nextStatus = 'unverified';

  let nextUrl =
    currentOverlay?.correctedUrl !== undefined ? currentOverlay.correctedUrl : baseRecord.source.url;
  if (correctedUrl !== undefined && correctedUrl !== '') {
    const check = normalizeUrlOrNull(correctedUrl);
    if (!check.ok) {
      return { valid: false, error: 'correctedUrl must be a valid HTTPS URL (or null).' };
    }
    nextUrl = check.url;
  }

  let nextRequirement = currentOverlay?.correctedRequirement || baseRecord.officialRequirement;
  if (typeof correctedRequirement === 'string' && correctedRequirement.trim()) {
    const cleanReq = sanitizePlainText(correctedRequirement, { max: 800 });
    const reqPii = scanForSensitiveInput(cleanReq);
    if (reqPii.hasSensitive) {
      return { valid: false, error: 'Corrected official requirement must not contain personal data.' };
    }
    nextRequirement = cleanReq;
  }

  let nextVerifiedDate =
    currentOverlay?.correctedLastVerifiedDate || baseRecord.source.lastVerifiedDate;
  if (correctedLastVerifiedDate !== undefined && correctedLastVerifiedDate !== '') {
    const todayIso = nowIso.slice(0, 10);
    if (!isValidIsoDate(correctedLastVerifiedDate) || correctedLastVerifiedDate > todayIso) {
      return {
        valid: false,
        error: 'correctedLastVerifiedDate must be a valid YYYY-MM-DD date up to today.',
      };
    }
    nextVerifiedDate = correctedLastVerifiedDate;
  }

  if (nextStatus === 'verified' && !nextUrl) {
    return { valid: false, error: 'Cannot approve a record as verified without an HTTPS official URL.' };
  }

  return {
    valid: true,
    nextOverlay: {
      statusOverride: nextStatus,
      revision: currentRev + 1,
      correctedUrl: nextUrl,
      correctedRequirement: nextRequirement,
      correctedLastVerifiedDate: nextVerifiedDate,
      recordVersion:
        (currentOverlay?.recordVersion || baseRecord.recordVersion || 1) +
        (action === 'correct' ? 1 : 0),
      pendingFlag: nextStatus === 'unverified',
      lastAction: action,
      lastReason: cleanReason,
      lastReviewedAt: nowIso,
    },
  };
}

export function validateCorrectionResolution(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Invalid correction resolution payload.' };
  }
  const { receiptCode, resolution } = body;
  const rawReason = body.resolutionReason ?? body.reason;
  if (
    typeof receiptCode !== 'string' ||
    !/^HQN-COR-[A-F0-9]{4}-[A-F0-9]{4}$/.test(receiptCode.trim())
  ) {
    return { valid: false, error: 'Valid correction receiptCode is required.' };
  }
  if (!CORRECTION_RESOLUTIONS.includes(resolution)) {
    return { valid: false, error: 'Invalid resolution outcome.' };
  }
  const cleanReason = sanitizePlainText(rawReason || '', {
    max: FOLLOWUP_LIMITS.maxCorrectionReasonLength,
    multiline: false,
  });
  if (!cleanReason || cleanReason.length < 4) {
    return { valid: false, error: 'Provide a resolution explanation (at least 4 characters).' };
  }
  if (scanForSensitiveInput(cleanReason).hasSensitive) {
    return { valid: false, error: 'Resolution notes must not include personal identifiers.' };
  }
  return {
    valid: true,
    sanitized: {
      receiptCode: receiptCode.trim(),
      resolution,
      resolutionReason: cleanReason,
    },
  };
}

export function computeRecordDiff(before = {}, after = {}) {
  const fields = [
    ['statusOverride', 'verificationStatus'],
    ['correctedUrl', 'source.url'],
    ['correctedRequirement', 'officialRequirement'],
    ['correctedLastVerifiedDate', 'source.lastVerifiedDate'],
    ['recordVersion', 'recordVersion'],
    ['pendingFlag', 'pendingFlag'],
  ];
  const changes = [];
  for (const [key, label] of fields) {
    const prevVal = before?.[key] ?? null;
    const nextVal = after?.[key] ?? null;
    if (prevVal !== nextVal) {
      changes.push({ field: label, before: prevVal, after: nextVal });
    }
  }
  return changes;
}

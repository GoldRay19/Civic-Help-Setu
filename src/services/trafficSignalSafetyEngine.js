/**
 * Pure domain engine for the Traffic Signal Failure and Junction Safety
 * Incident Coordination System (#4300).
 *
 * Shared symmetrically by React UI and the Vercel serverless API handler.
 * All relative imports carry explicit `.js` extensions for Node ESM compatibility.
 */

import {
  APPEAL_TARGETS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_REASONS,
  CORRECTION_RESOLUTIONS,
  CROSSING_SAFETY_CHECKS,
  EVIDENCE_CHECKLIST_TAGS,
  FOLLOWUP_LIMITS,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  INCIDENT_CATEGORIES,
  INCIDENT_CATEGORY_LABELS,
  JUNCTION_ARMS,
  OBSERVATION_TIME_WINDOWS,
  OBSERVATION_TIME_WINDOW_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  REPAIR_PROGRESS_STAGES,
  REVIEW_ACTIONS,
  ROAD_OWNER_LABELS,
  ROAD_OWNER_OPTIONS,
  SIGNAL_ARM_STATES,
  SIGNAL_SAFETY_SCHEMA_VERSION,
  SORT_OPTIONS,
  SUBMISSION_KINDS,
  TIME_BOUND_MAX_AGE_DAYS,
  VERIFICATION_STATUSES,
} from '../constants/trafficSignalSafety.js';
import { SIGNAL_SAFETY_SOURCE_CATALOG } from '../data/trafficSignalSafetyCatalog.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import { inspectStringForPII } from './piiLeakageGuardService.js';

const RECORD_ID_REGEX = /^TSJ-[A-Z0-9]{2,6}-[A-Z0-9]{2,12}-\d{3}$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const AUTHORITY_ORDER = Object.freeze({
  municipal: 0,
  district: 1,
  state: 2,
  central: 3,
  institutional: 4,
});

const SENSITIVE_PATTERNS = Object.freeze([
  {
    type: 'aadhaar',
    label: '12-digit number (possible Aadhaar or personal ID)',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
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
    type: 'vehicle_plate',
    label: 'Vehicle registration number',
    regex: /\b(?:AP|AR|AS|BR|CG|CH|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|OR|PB|PY|RJ|SK|TN|TR|TS|UK|UP|WB)[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g,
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
  blackout: ['dark', 'unlit', 'outage', 'off', 'power', 'signal'],
  signal: ['traffic', 'light', 'controller', 'lamp', 'phase', 'intersection', 'junction'],
  conflicting: ['simultaneous', 'clash', 'green', 'contradictory', 'collision', 'conflict'],
  crossing: ['pedestrian', 'zebra', 'walk', 'refuge', 'aps', 'audible', 'curb'],
  audible: ['aps', 'blind', 'low-vision', 'sound', 'push-button', 'accessibility'],
  emergency: ['112', 'erss', 'wiring', 'cable', 'fallen', 'pole', 'life-safety'],
  mumbai: ['bmc', 'mcgm', 'maharashtra', '1916'],
  chennai: ['gcc', 'tamil nadu', '1913', 'pgr'],
  bengaluru: ['bbmp', 'dult', 'karnataka', 'ipgrs'],
  delhi: ['mcd', 'pgms', 'pwd', 'ndmc'],
  lucknow: ['jansunwai', 'uttar pradesh', 'igrs'],
  highway: ['morth', 'nhai', 'central'],
  campus: ['institutional', 'estate', 'cantonment', 'metro', 'port'],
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
    const officialHost = parsed.hostname.endsWith('.gov.in') || parsed.hostname.endsWith('.nic.in');
    const sensitiveQuery = [...parsed.searchParams.keys()].some((key) =>
      /^(?:token|access_token|api[_-]?key|password|otp|session|authorization)$/i.test(key)
    );
    if (parsed.username || parsed.password || parsed.port || !officialHost || sensitiveQuery) {
      return { ok: false, url: null };
    }
    return { ok: true, url: safe };
  } catch {
    return { ok: false, url: null };
  }
}

function sameSourceHost(url, original) {
  if (!url || !original) return true;
  try {
    const host = (value) => new URL(value).hostname.replace(/^www\./, '');
    return host(url) === host(original);
  } catch {
    return false;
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

  if (record.schemaVersion !== SIGNAL_SAFETY_SCHEMA_VERSION) {
    errors.push(
      `Unsupported schemaVersion "${record.schemaVersion}"; expected "${SIGNAL_SAFETY_SCHEMA_VERSION}".`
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
 * Exact duplicates collapse cleanly; conflicting duplicates with the same ID throw.
 */
export function ingestSignalSafetyCatalog(records = SIGNAL_SAFETY_SOURCE_CATALOG) {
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
 * stale, future-dated, invalid, conflicting, or unsupported records from
 * appearing as current verified facts.
 */
export function evaluateRecordFreshness(
  record,
  { referenceDate = new Date(), freshnessMaxAgeDays = FRESHNESS_MAX_AGE_DAYS } = {}
) {
  const refDay = toDayUtc(referenceDate);
  const configuredTierAge = freshnessMaxAgeDays[record?.freshnessTier];
  const maxAgeDays =
    Number.isInteger(record?.reviewIntervalDays) && record.reviewIntervalDays > 0
      ? record.reviewIntervalDays
      : Number.isInteger(configuredTierAge) && configuredTierAge > 0
        ? configuredTierAge
        : FRESHNESS_MAX_AGE_DAYS.signal_sop_standard;

  const verifiedDt = parseStrictIsoDate(record?.source?.lastVerifiedDate);
  if (!verifiedDt) {
    return {
      ageDays: null,
      maxAgeDays,
      isStale: true,
      isFutureDated: false,
      state: 'invalid_date',
      label: 'Invalid verification date — cannot present as current verified fact',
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
      label: `Stale (${ageDays}d old; review interval ${maxAgeDays}d) — confirm directly with authority`,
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
      : 'Not independently verified as current — inspect scope caveats',
    canPresentAsCurrentVerified: statusAllowsVerified,
  };
}

/**
 * Combines bundled validated records with optional server review overlays.
 */
export function getSignalSafetyCatalog({
  records = SIGNAL_SAFETY_SOURCE_CATALOG,
  reviewOverlays = {},
  referenceDate = new Date(),
  freshnessMaxAgeDays = FRESHNESS_MAX_AGE_DAYS,
  includeRetired = false,
} = {}) {
  const base = ingestSignalSafetyCatalog(records);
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
        if (urlRes.ok && sameSourceHost(urlRes.url, row.source.url)) effective.source.url = urlRes.url;
        else effective.verificationStatus = 'unverified';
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

    if (effective.verificationStatus === 'verified' && !normalizeUrlOrNull(effective.source.url).url) {
      effective.verificationStatus = 'unverified';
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
 * Deterministic search and filtering across phrase, state, authority tier,
 * category, record ID, verification status, and freshness state.
 */
export function searchSignalSafetyRecords(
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
    if (freshnessState === 'review_queue' && !rec.reviewMeta?.pendingFlag && rec.verificationStatus === 'verified') {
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
      ...(rec.supportedIncidentCategories || []),
      'traffic signal junction safety crossing conflicting phase blackout repair',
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
      ? 'Ordered deterministically by: query match score (exact ID > title/authority > phrase/synonym), then current verified status, then authority tier (Municipal → Institutional), then Record ID.'
      : safeSort === 'authority_tier'
        ? 'Ordered deterministically by: authority tier (Municipal → District → State → Central → Institutional), then Record ID.'
        : safeSort === 'last_verified_desc'
          ? 'Ordered deterministically by: newest lastVerifiedDate descending, then Record ID.'
          : 'Ordered deterministically by: Record ID ascending (A–Z).';

  return {
    items: scored.map((entry) => entry.rec),
    totalCount: scored.length,
    rankingExplanation,
  };
}

// A state can contain many municipalities. Never infer a city from a state.
export function getSignalSafetyLocalAreas(state, catalog = SIGNAL_SAFETY_SOURCE_CATALOG, district = '') {
  const local = catalog.filter((r) => r.jurisdiction?.state === state);
  const districts = [...new Set(local.map((r) => r.jurisdiction?.district).filter(Boolean))].sort();
  const municipalities = [...new Set(local
    .filter((r) => r.authorityLevel === 'municipal' && r.jurisdiction?.district === district)
    .map((r) => r.jurisdiction?.municipality).filter(Boolean))].sort();
  return { districts, municipalities };
}

export function recordMatchesLocalArea(record, form = {}) {
  const j = record?.jurisdiction;
  if (!j) return false;
  if (record.authorityLevel === 'central') return true;
  if (j.state !== form.state) return false;
  if (record.authorityLevel === 'municipal') {
    return Boolean(form.district && form.municipality &&
      j.district === form.district && j.municipality === form.municipality);
  }
  return !j.district || j.district === form.district;
}

function hasObservedConflictingPhases(form) {
  const green = (key) => form[key] === 'Showing green simultaneously';
  return form.incidentCategory === 'conflicting_signal_phases' ||
    ((green('north') || green('south')) && (green('east') || green('west')));
}

/**
 * Separates Central, State, District, Municipal, and Institutional responsibilities
 * plus explicit escalation boundaries without assuming municipal custody on highway
 * or institutional intersections.
 */
export function mapJunctionIssueToAuthorities(caseForm = {}, catalog = []) {
  const state = typeof caseForm.state === 'string' && caseForm.state.trim() ? caseForm.state.trim() : 'Unlisted';
  const roadOwner = ROAD_OWNER_OPTIONS.includes(caseForm.roadOwner) ? caseForm.roadOwner : 'unknown';
  const incidentCategory = INCIDENT_CATEGORIES.includes(caseForm.incidentCategory)
    ? caseForm.incidentCategory
    : 'not_selected';
  const isKnownState = SIGNAL_SAFETY_SOURCE_CATALOG.some((r) => r.jurisdiction?.state === state);

  const findPreferred = (level, preferredState = state) => {
    const candidates = catalog.filter(
      (r) =>
        r.authorityLevel === level &&
        (level === 'central' ||
          (['district', 'institutional'].includes(level) && r.jurisdiction?.state === 'All-India / Central') ||
          (r.jurisdiction?.state === preferredState && recordMatchesLocalArea(r, caseForm)))
    );
    return (
      candidates.find((r) => r.freshness?.canPresentAsCurrentVerified && r.id !== 'TSJ-IN-ERSS-001') ||
      candidates.find((r) => r.freshness?.canPresentAsCurrentVerified) ||
      candidates.find((r) => r.verificationStatus === 'partial') ||
      candidates[0] ||
      null
    );
  };

  const erssRec = catalog.find((r) => r.id === 'TSJ-IN-ERSS-001') || null;
  const municipalRec = findPreferred('municipal');
  const stateRec = findPreferred('state');
  const districtRec = findPreferred('district');
  const centralRec =
    roadOwner === 'national_highway'
      ? catalog.find((r) => r.id === 'TSJ-IN-NHAI-003') || findPreferred('central')
      : catalog.find((r) => r.id === 'TSJ-IN-MRTH-002') || findPreferred('central');
  const institutionalRec = findPreferred('institutional');

  const isImmediateDanger =
    hasObservedConflictingPhases(caseForm) || incidentCategory === 'damaged_pole_or_wiring_hazard';

  const tiers = [
    {
      level: 'municipal',
      title: 'Municipal Corporation / City Traffic Control',
      appliesNow: roadOwner === 'municipal',
      availability: municipalRec
        ? municipalRec.freshness?.isStale
          ? 'stale_review_needed'
          : municipalRec.verificationStatus
        : isKnownState
          ? 'unavailable'
          : 'unlisted_state',
      responsibility:
        'Primary custodian for municipal street markings, pedestrian refuge islands, curb ramps, and civil junction works; signal timing/controllers often coordinate with City Traffic Police.',
      note: municipalRec
        ? municipalRec.officialRequirement
        : `No verified municipal junction portal is bundled for "${state}". Confirm your city Traffic Police and Municipal Corporation portals directly.`,
      linkedRecord: municipalRec,
    },
    {
      level: 'district',
      title: 'District Road Safety Committee / PWD Division',
      appliesNow: roadOwner === 'district_road',
      availability: districtRec?.verificationStatus || 'missing',
      responsibility:
        'Coordinates inter-agency junctions (e.g., where a state arterial crosses a municipal road) and District PWD intersections.',
      note:
        districtRec?.limitationNotice ||
        'District road-safety directories are unavailable locally; locate your District Collectorate or Traffic office via your State portal.',
      linkedRecord: districtRec,
    },
    {
      level: 'state',
      title: 'State / UT Public Works & State Grievance Portal',
      appliesNow: roadOwner === 'state_pwd',
      availability: stateRec
        ? stateRec.freshness?.isStale
          ? 'stale_review_needed'
          : stateRec.verificationStatus
        : 'unavailable',
      responsibility:
        'Maintains State Highways, designated arterial corridors (e.g., Delhi PWD), and state-level grievance escalations.',
      note: stateRec
        ? stateRec.officialRequirement
        : `No verified State grievance portal is bundled for "${state}". Confirm your State PWD / Police portal directly.`,
      linkedRecord: stateRec,
    },
    {
      level: 'central',
      title: 'Central Agencies & Emergency Dispatch (112 / NHAI / MoRTH / DEPwD / CPGRAMS)',
      appliesNow: roadOwner === 'national_highway' || isImmediateDanger,
      availability: (isImmediateDanger ? erssRec : centralRec)?.verificationStatus || 'unavailable',
      responsibility:
        'ERSS 112 handles immediate life-safety danger (conflicting greens, fallen poles, live cables); NHAI/MoRTH govern National Highway junctions; DEPwD sets APS/crossing accessibility policy.',
      note: isImmediateDanger
        ? 'Immediate life-safety boundary: if active conflicting greens, fallen poles, or exposed wires endanger road users, call 112 from a safe footpath rather than waiting for a municipal portal ticket.'
        : roadOwner === 'national_highway'
          ? 'National Highway corridor signals and service-road crossings belong to NHAI / MoRTH rather than municipal wards.'
          : 'Central portals handle emergencies (112) and central highway agencies (NHAI/CPGRAMS), not routine municipal lamp faults.',
      linkedRecord: isImmediateDanger && erssRec ? erssRec : centralRec,
    },
    {
      level: 'institutional',
      title: 'Institutional Campus / Cantonment / Metro Precinct / Estate',
      appliesNow: roadOwner === 'institutional',
      availability: institutionalRec?.verificationStatus || 'partial',
      responsibility:
        'Internal signals and crossings inside campuses, hospitals, ports, cantonments, industrial estates, or metro plazas sit with estate/facilities authorities.',
      note:
        institutionalRec?.officialRequirement ||
        'Confirm whether the junction lies on private/institutional grounds or a publicly maintained municipal road.',
      linkedRecord: institutionalRec,
    },
  ];

  const primaryGuidance =
    isImmediateDanger
      ? 'Immediate safety escalation boundary: conflicting simultaneous green lights or exposed electrical/pole hazards warrant urgent reporting to Emergency 112 and City Traffic Police from a safe sidewalk.'
      : roadOwner === 'unknown'
        ? 'Junction custodian is marked Unknown. Confirm whether the intersection sits on a Municipal street, State PWD arterial, National Highway, or Institutional road before filing.'
        : roadOwner === 'municipal' && !municipalRec
          ? `Select the matching district and municipality for "${state}", or confirm the local municipality and Traffic Police portal directly. No city is inferred from the state.`
          : `Primary jurisdiction selected: ${ROAD_OWNER_LABELS[roadOwner]} (${INCIDENT_CATEGORY_LABELS[incidentCategory] || incidentCategory}).`;

  return {
    state,
    isKnownState,
    roadOwner,
    incidentCategory,
    isImmediateDanger,
    primaryGuidance,
    tiers,
  };
}

/**
 * Evaluates time-bounded junction observations, conflicting traffic directions,
 * crossing safety checks, and repair status progression using strictly neutral phrasing.
 */
export function evaluateJunctionSafetyIncident(draft = {}, { referenceDate = new Date() } = {}) {
  const refDayStr = toDayUtc(referenceDate).toISOString().slice(0, 10);
  const refDayMs = toDayUtc(referenceDate).getTime();
  const validationErrors = [];
  const findings = [];

  if (draft.roadOwner && !ROAD_OWNER_OPTIONS.includes(draft.roadOwner)) {
    validationErrors.push('Select a valid junction custodian option.');
  }
  if (draft.incidentCategory && !INCIDENT_CATEGORIES.includes(draft.incidentCategory)) {
    validationErrors.push('Select a valid signal or junction incident category.');
  }
  if (draft.timeWindow && !OBSERVATION_TIME_WINDOWS.includes(draft.timeWindow)) {
    validationErrors.push('Select a valid observation time window.');
  }
  if (draft.progress && !REPAIR_PROGRESS_STAGES.includes(draft.progress)) {
    validationErrors.push('Select a valid repair status progression stage.');
  }

  for (const arm of JUNCTION_ARMS) {
    const val = draft[arm.key] || 'Unchecked';
    if (!SIGNAL_ARM_STATES.includes(val)) {
      validationErrors.push(`Invalid state for ${arm.label}.`);
    }
  }

  const safetyChecks = Array.isArray(draft.safetyChecks) ? draft.safetyChecks : [];
  if (safetyChecks.some((c) => !CROSSING_SAFETY_CHECKS.includes(c))) {
    validationErrors.push('Unknown crossing safety verification entry.');
  }

  const dateFields = [
    ['observationDate', 'Observation date'],
    ['reportedDate', 'Reported / submission date'],
    ['recheckedDate', 'Revisit / repair check date'],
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

  let isOutsideActiveTimeBound = false;
  if (draft.observationDate && isValidIsoDate(draft.observationDate) && draft.observationDate <= refDayStr) {
    const obsMs = parseStrictIsoDate(draft.observationDate).getTime();
    const ageDays = Math.floor((refDayMs - obsMs) / MS_PER_DAY);
    if (ageDays > TIME_BOUND_MAX_AGE_DAYS) {
      isOutsideActiveTimeBound = true;
      findings.push(
        `Time-bound check: observation date is ${ageDays} days old (outside the ${TIME_BOUND_MAX_AGE_DAYS}-day active incident window). Re-observe the junction from the sidewalk before citing as an active fault.`
      );
    }
  }

  if (
    draft.observationDate &&
    draft.reportedDate &&
    isValidIsoDate(draft.observationDate) &&
    isValidIsoDate(draft.reportedDate) &&
    draft.reportedDate < draft.observationDate
  ) {
    findings.push('Reported date precedes observation date. Confirm the sequence against your records.');
  }
  if (
    draft.reportedDate &&
    draft.recheckedDate &&
    isValidIsoDate(draft.reportedDate) &&
    isValidIsoDate(draft.recheckedDate) &&
    draft.recheckedDate < draft.reportedDate
  ) {
    findings.push('Revisit date precedes reported date. Check your repair follow-up chronology.');
  }
  if (
    draft.observationDate &&
    draft.recheckedDate &&
    isValidIsoDate(draft.observationDate) &&
    isValidIsoDate(draft.recheckedDate) &&
    draft.recheckedDate < draft.observationDate
  ) {
    findings.push('Revisit date precedes initial observation date. Verify entered dates.');
  }

  const sensitiveNotesCheck = scanForSensitiveInput(
    `${draft.corridorNote || ''}\n${draft.userNotes || ''}`
  );
  if (sensitiveNotesCheck.hasSensitive) {
    validationErrors.push(
      `Remove personal or vehicle identifiers (${sensitiveNotesCheck.hits.map((h) => h.label).join(', ')}) from notes or intersection label.`
    );
  }

  // Conflicting traffic directions detection
  const nsArms = ['north', 'south'].map((k) => draft[k] || 'Unchecked');
  const ewArms = ['east', 'west'].map((k) => draft[k] || 'Unchecked');
  const nsGreen = nsArms.includes('Showing green simultaneously');
  const ewGreen = ewArms.includes('Showing green simultaneously');
  const simultaneousOrthogonalGreens = nsGreen && ewGreen;
  const hasConflictingDirections = hasObservedConflictingPhases(draft);

  const faultyArms = JUNCTION_ARMS.filter(
    (a) => !['Unchecked', 'Operating normally'].includes(draft[a.key] || 'Unchecked')
  ).map((a) => `${a.label}: ${draft[a.key]}`);

  if (faultyArms.length > 0) {
    findings.push(`Reported junction arm faults: ${faultyArms.join('; ')}.`);
  }

  let escalationBoundary = 'standard_custodian_channel';
  if (
    hasConflictingDirections ||
    draft.incidentCategory === 'damaged_pole_or_wiring_hazard'
  ) {
    escalationBoundary = 'immediate_112_candidate';
    findings.push(
      'Escalation boundary: conflicting green directions or toppled/exposed wiring pose acute collision or electrical risk. Observe only from the footpath and contact Emergency 112 / Traffic Police immediately.'
    );
  } else if (draft.incidentCategory === 'signal_blackout' || faultyArms.length >= 2) {
    escalationBoundary = 'priority_traffic_police_and_ulb';
    findings.push(
      'Escalation boundary: full signal blackout or multi-arm fault typically requires Traffic Police interim junction control alongside the road-owning agency repair desk.'
    );
  } else if (draft.incidentCategory === 'unsafe_pedestrian_crossing') {
    findings.push(
      'Pedestrian safety note: specify whether walk signal lamps, push-buttons, audible units, or physical refuge barriers are affected.'
    );
  }

  if (!draft.observationDate) {
    findings.push('Observation date missing — record when you observed the junction within the 14-day window.');
  }
  if (draft.progress && !['Preparing observation'].includes(draft.progress) && !draft.reportedDate) {
    findings.push('Reported date missing for the selected repair progress stage.');
  }
  if (
    draft.progress &&
    (draft.progress.includes('revisit') || draft.progress === 'Fault persists after official repair claim') &&
    !draft.recheckedDate
  ) {
    findings.push('Revisit date missing for your repair verification check.');
  }
  if (draft.progress === 'Authority marked repaired — awaiting revisit') {
    findings.push(
      'An official closure message does not independently prove field repair — verify signal cycling safely from the footpath.'
    );
  } else if (draft.progress === 'Fault persists after official repair claim') {
    findings.push(
      'Fault persists after closure: log a fresh dated revisit observation and escalate via your State or CPGRAMS (for NHAI) channel with your earlier ticket reference kept private.'
    );
  }

  return {
    valid: validationErrors.length === 0,
    validationErrors,
    findings,
    hasConflictingDirections,
    simultaneousOrthogonalGreens,
    isOutsideActiveTimeBound,
    escalationBoundary,
    isUnverifiedObservation: true,
  };
}

/**
 * Generates an editable, neutral structured summary preserving current verified
 * official citations, time-bounded dates, junction conflict cues, and boundary notices.
 */
export function generateSignalSafetySummary({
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
    evaluation || evaluateJunctionSafetyIncident(caseForm, { referenceDate: generatedDate });

  const relevantVerifiedSources = (catalog || [])
    .filter((rec) => {
      if (rec.freshness?.isStale || !rec.freshness?.canPresentAsCurrentVerified) return false;
      return recordMatchesLocalArea(rec, caseForm);
    })
    .sort((a, b) => {
      const aState = a.jurisdiction?.state === caseForm.state ? 0 : 1;
      const bState = b.jurisdiction?.state === caseForm.state ? 0 : 1;
      if (aState !== bState) return aState - bState;
      const tierCmp =
        (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9);
      if (tierCmp !== 0) return tierCmp;
      return a.id.localeCompare(b.id, 'en');
    })
    .slice(0, 8);

  const staleOrExcludedCount = (catalog || []).filter(
    (rec) =>
      recordMatchesLocalArea(rec, caseForm) &&
      (rec.freshness?.isStale || !rec.freshness?.canPresentAsCurrentVerified)
  ).length;

  const doneCount = checklistItems.filter((item) => Boolean(checkedItems[item.id])).length;
  const safetyChecks = Array.isArray(caseForm.safetyChecks) ? caseForm.safetyChecks : [];
  const evidenceTags = Array.isArray(caseForm.evidenceTags) ? caseForm.evidenceTags : [];

  const lines = [
    'TRAFFIC SIGNAL FAILURE & JUNCTION SAFETY OBSERVATION SUMMARY (RESIDENT OBSERVATION — UNVERIFIED)',
    `Generated: ${generatedDate}`,
    `State / UT: ${caseForm.state || 'Not specified'}`,
    `District: ${caseForm.district || 'Not specified'}`,
    `Municipal authority: ${caseForm.municipality || 'Not specified'}`,
    `Public Intersection / Landmark (non-identifying): ${sanitizePlainText(caseForm.corridorNote || 'Not specified', { max: 140 })}`,
    `Junction Custodian Category: ${ROAD_OWNER_LABELS[caseForm.roadOwner] || 'Unknown'}`,
    `Incident Category: ${INCIDENT_CATEGORY_LABELS[caseForm.incidentCategory] || 'Not specified'}`,
    `Observation Time Window: ${OBSERVATION_TIME_WINDOW_LABELS[caseForm.timeWindow] || 'Not specified'}`,
    `Repair Progress Stage: ${caseForm.progress || 'Preparing observation'}`,
    `Escalation Boundary Cue: ${effectiveEval.escalationBoundary}`,
    '',
    'TIME-BOUNDED DATES RECORDED',
    `- Observation Date: ${caseForm.observationDate || 'Not recorded'}`,
    `- Reported / Submission Date: ${caseForm.reportedDate || 'Not recorded'}`,
    `- Revisit / Repair Check Date: ${caseForm.recheckedDate || 'Not recorded'}`,
    '',
    'JUNCTION ARMS & CONFLICTING DIRECTION OBSERVATIONS (SCHEMATIC)',
    ...JUNCTION_ARMS.map((arm) => `- ${arm.label}: ${caseForm[arm.key] || 'Unchecked'}`),
    ...CROSSING_SAFETY_CHECKS.map(
      (chk) => `- ${safetyChecks.includes(chk) ? '[x]' : '[ ]'} ${chk}`
    ),
    '',
    'OBSERVATION NOTES (NEUTRAL FACTS ONLY)',
    sanitizePlainText(caseForm.userNotes || 'No extra observation note entered.', { max: 600 }),
    '',
    'COORDINATION & BOUNDARY CUES (NOT AN OFFICIAL DETERMINATION)',
    ...effectiveEval.findings.map((f) => `- ${f}`),
    '',
    'EVIDENCE & PREPARATION INVENTORY (LOCAL METADATA ONLY — NO RAW FILES EXPORTED)',
    `- Preparation checklist items confirmed: ${doneCount}/${checklistItems.length}`,
    ...EVIDENCE_CHECKLIST_TAGS.map(
      (tag) => `- ${evidenceTags.includes(tag) ? '[x]' : '[ ]'} ${tag}`
    ),
    ...(evidenceItems.length
      ? evidenceItems.map(
          (item) =>
            `- ${item.fileName} (${item.mimeType}, ${item.sizeLabel}, metadata stripped: ${item.metadataStripped ? 'yes (canvas/binary)' : 'no — check manually'})`
        )
      : ['- No local evidence files attached']),
    '',
    'AUTHORITY RESPONSIBILITY SUMMARY',
    authorityMap?.primaryGuidance || 'Confirm junction custodian before filing.',
    '',
    'CURRENT VERIFIED OFFICIAL REFERENCES (CONFIRM DIRECTLY BEFORE SUBMISSION)',
    ...(relevantVerifiedSources.length
      ? relevantVerifiedSources.map(
          (rec) =>
            `- [${rec.id}] ${rec.source.title} (${rec.source.issuingAuthority} | ${rec.jurisdiction.state}) — ${rec.source.url} | Published: ${rec.source.publicationDate || 'unavailable'} | Verified: ${rec.source.lastVerifiedDate}`
        )
      : ['- No current verified municipal/state link is confirmed for this selection. Check your official State/Traffic Police portal directly.']),
    ...(staleOrExcludedCount > 0
      ? [
          `- Note: ${staleOrExcludedCount} unverified, partial, missing, conflicting, unsupported, or stale reference(s) were excluded from verified citations.`,
        ]
      : []),
    '',
    PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission,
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
    !SIGNAL_SAFETY_SOURCE_CATALOG.some((r) => r.id === recordId)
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
      error: `Remove personal or vehicle identifiers (${pii.hits.map((h) => h.label).join(', ')}) before sending.`,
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

  const baseRecord = SIGNAL_SAFETY_SOURCE_CATALOG.find((r) => r.id === recordId);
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
    return { valid: false, error: 'Audit reasons must not include personal or vehicle identifiers.' };
  }

  const currentRev = Number.isInteger(currentOverlay?.revision) ? currentOverlay.revision : 0;
  if (expectedRevision === undefined) {
    return { valid: false, error: 'expectedRevision is required. Reload the review queue.' };
  }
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
  else if (action === 'mark_conflicting') nextStatus = 'conflicting';
  else if (action === 'retire') nextStatus = 'retired';
  else if (action === 'reopen') nextStatus = 'unverified';

  let nextUrl = currentOverlay?.correctedUrl !== undefined ? currentOverlay.correctedUrl : baseRecord.source.url;
  if (correctedUrl !== undefined && correctedUrl !== '') {
    const check = normalizeUrlOrNull(correctedUrl);
    if (!check.ok) {
      return { valid: false, error: 'correctedUrl must be an official HTTPS government URL.' };
    }
    if (!sameSourceHost(check.url, baseRecord.source.url)) {
      return { valid: false, error: 'Keep the source authority host. Update the catalog after verifying a domain migration.' };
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

  let nextVerifiedDate = currentOverlay?.correctedLastVerifiedDate || baseRecord.source.lastVerifiedDate;
  if (['approve', 'correct'].includes(action) && (correctedUrl || correctedRequirement) && !correctedLastVerifiedDate) {
    return { valid: false, error: 'Record the verification date when changing source guidance.' };
  }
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
      recordVersion: (currentOverlay?.recordVersion || baseRecord.recordVersion || 1) + (action === 'correct' ? 1 : 0),
      pendingFlag: nextStatus === 'unverified' || nextStatus === 'conflicting',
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
  if (typeof receiptCode !== 'string' || !/^TSJ-COR-[A-F0-9]{4}-[A-F0-9]{4}$/.test(receiptCode.trim())) {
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

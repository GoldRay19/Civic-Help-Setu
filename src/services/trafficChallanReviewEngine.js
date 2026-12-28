/**
 * Pure domain engine for the Traffic E-Challan Evidence Review and Grievance
 * Preparation Workspace (#4299).
 *
 * Shared symmetrically by the React workspace and Vercel serverless API handler.
 * All relative imports carry explicit `.js` extensions for Node ESM compatibility.
 */

import {
  APPEAL_TARGETS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CHALLAN_ISSUE_LABELS,
  CHALLAN_ISSUE_TYPES,
  CHALLAN_ISSUER_LABELS,
  CHALLAN_ISSUER_OPTIONS,
  CHALLAN_PROGRESS_STAGES,
  CHALLAN_SCHEMA_VERSION,
  CORRECTION_REASONS,
  CORRECTION_RESOLUTIONS,
  COURT_REFERRAL_OPTIONS,
  EVIDENCE_CHECKLIST_TAGS,
  FOLLOWUP_LIMITS,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  LOCATION_COMPARISON_OPTIONS,
  OFFENCE_CATEGORIES,
  OFFENCE_CATEGORY_LABELS,
  OWNERSHIP_COMPARISON_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  REVIEW_ACTIONS,
  SIGNAGE_VISIBILITY_OPTIONS,
  SORT_OPTIONS,
  SUBMISSION_KINDS,
  VERIFICATION_STATUSES,
} from '../constants/trafficChallanReview.js';
import {
  CHALLAN_SOURCE_CATALOG,
  CHALLAN_SUPPORTED_STATES,
} from '../data/trafficChallanReviewCatalog.js';
import { sanitizePlainText, safeHttpUrl } from '../utils/safeContent.js';
import { inspectStringForPII } from './piiLeakageGuardService.js';

const RECORD_ID_REGEX = /^ECR-[A-Z0-9]{2,6}-[A-Z0-9]{2,12}-\d{3}$/;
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
    label: '12-digit number (possible Aadhaar or identity number)',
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
    type: 'bank_or_card',
    label: 'Long numeric sequence (possible bank, card, or unredacted reference)',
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
  wrong: ['mismatch', 'cloned', 'plate', 'transfer', 'sold', 'owner', 'rc'],
  vehicle: ['plate', 'registration', 'vahan', 'rto', 'transfer', 'mismatch'],
  cloned: ['mismatch', 'wrong', 'plate', 'transfer', 'rc'],
  signage: ['sign', 'board', 'markings', 'speed', 'parking', 'municipal', 'obscured'],
  sign: ['signage', 'board', 'markings', 'municipal'],
  payment: ['pending', 'transaction', 'deducted', 'duplicate', 'receipt', 'paid'],
  duplicate: ['payment', 'double', 'two', 'pending', 'repeated'],
  court: ['virtual', 'vcourts', 'contest', 'magistrate', 'lok', 'adalat', 'trial'],
  delhi: ['dl', 'delhipolice', 'gnctd', 'mcd', 'traffic'],
  maharashtra: ['mh', 'mumbai', 'bmc', 'mvd', 'nextgen'],
  mumbai: ['bmc', 'maharashtra', 'mcgm'],
  tamil: ['tn', 'chennai', 'gcc', 'cmcell', 'nextgen'],
  chennai: ['gcc', 'tamil', 'pgr'],
  karnataka: ['ka', 'bengaluru', 'bbmp', 'ipgrs', 'janaspandana'],
  bengaluru: ['bbmp', 'karnataka'],
  uttar: ['up', 'jansunwai', 'igrs'],
  rto: ['transfer', 'vahan', 'district', 'ownership'],
  toll: ['institutional', 'campus', 'cantonment', 'airport'],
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

  if (record.schemaVersion !== CHALLAN_SCHEMA_VERSION) {
    errors.push(
      `Unsupported schemaVersion "${record.schemaVersion}"; expected "${CHALLAN_SCHEMA_VERSION}".`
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
  if (
    !j ||
    typeof j !== 'object' ||
    !AUTHORITY_LEVELS.includes(j.scope) ||
    !String(j.state || '').trim()
  ) {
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
      errors.push(
        'source.url must be a valid HTTPS URL without embedded credentials (or null when unavailable).'
      );
    } else if (!urlCheck.url && record.verificationStatus === 'verified') {
      errors.push('Verified records must include an HTTPS source.url.');
    }

    if (
      src.publicationDate !== null &&
      src.publicationDate !== undefined &&
      !isValidIsoDate(src.publicationDate)
    ) {
      errors.push(`Invalid source.publicationDate "${src.publicationDate}".`);
    }
    if (
      src.effectiveDate !== null &&
      src.effectiveDate !== undefined &&
      !isValidIsoDate(src.effectiveDate)
    ) {
      errors.push(`Invalid source.effectiveDate "${src.effectiveDate}".`);
    }
    if (!isValidIsoDate(src.lastVerifiedDate)) {
      errors.push(`Invalid source.lastVerifiedDate "${src.lastVerifiedDate}".`);
    } else if (
      src.publicationDate &&
      isValidIsoDate(src.publicationDate) &&
      src.publicationDate > src.lastVerifiedDate
    ) {
      errors.push('source.publicationDate cannot be later than source.lastVerifiedDate.');
    }
  }

  for (const field of ['officialRequirement', 'explanatoryTip', 'maintainerNote', 'limitationNotice']) {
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
export function ingestChallanCatalog(records = CHALLAN_SOURCE_CATALOG) {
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
  for (const row of map.values()) {
    if (row.nextRecordId !== undefined) {
      if (row.nextRecordId === row.id || !map.has(row.nextRecordId)) {
        throw new Error(`Invalid nextRecordId "${row.nextRecordId}" on record "${row.id}".`);
      }
    }
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

/**
 * Evaluates source freshness against configurable review intervals and blocks
 * stale, future-dated, invalid-date, missing, conflicting, or unsupported
 * records from appearing as current verified facts.
 */
export function evaluateRecordFreshness(
  record,
  { referenceDate = new Date(), freshnessMaxAgeDays = FRESHNESS_MAX_AGE_DAYS } = {}
) {
  const refDay = toDayUtc(referenceDate);
  const maxAgeDays =
    Number.isInteger(record?.reviewIntervalDays) && record.reviewIntervalDays > 0
      ? record.reviewIntervalDays
      : freshnessMaxAgeDays[record?.freshnessTier] ?? FRESHNESS_MAX_AGE_DAYS.grievance_channel;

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
      : 'Not independently verified as current — check authority notice',
    canPresentAsCurrentVerified: statusAllowsVerified,
  };
}

/**
 * Combines bundled validated records with optional server review overlays.
 */
export function getChallanCatalog({
  records = CHALLAN_SOURCE_CATALOG,
  reviewOverlays = {},
  referenceDate = new Date(),
  freshnessMaxAgeDays = FRESHNESS_MAX_AGE_DAYS,
  includeRetired = false,
} = {}) {
  const base = ingestChallanCatalog(records);
  const enriched = [];

  for (const row of base) {
    const overlay =
      reviewOverlays && typeof reviewOverlays === 'object' ? reviewOverlays[row.id] : null;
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
 * Deterministic search and combined filtering across phrase, state, authority tier,
 * category, record ID, verification status, and freshness state.
 */
export function searchChallanRecords(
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
      ...(rec.supportedIssueTypes || []),
      'traffic e-challan echallan fine grievance payment court',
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
      ? 'Ordered deterministically by: query match score (exact ID > title/authority > phrase/synonym), then current verified status, then authority tier (Central -> Institutional), then Record ID.'
      : safeSort === 'authority_tier'
        ? 'Ordered deterministically by: authority tier (Central -> State -> District -> Municipal -> Institutional), then Record ID.'
        : safeSort === 'last_verified_desc'
          ? 'Ordered deterministically by: newest lastVerifiedDate descending, then Record ID.'
          : 'Ordered deterministically by: Record ID ascending (A-Z).';

  return {
    items: scored.map((entry) => entry.rec),
    totalCount: scored.length,
    rankingExplanation,
  };
}

/**
 * Separates Central, State, District, Municipal, and Institutional responsibilities
 * for e-challan review without assuming municipal powers over police fines or
 * substituting an adjacent state portal.
 */
export function mapChallanToAuthorities(caseForm = {}, catalog = []) {
  const state =
    typeof caseForm.state === 'string' && caseForm.state.trim() ? caseForm.state.trim() : 'Delhi';
  const issuerTier = CHALLAN_ISSUER_OPTIONS.includes(caseForm.issuerTier)
    ? caseForm.issuerTier
    : 'unknown';
  const issueType = caseForm.issueType || 'not_selected';
  const isKnownState = CHALLAN_SUPPORTED_STATES.includes(state);

  const findPreferred = (level, preferredState = state, preferredCategory = null) => {
    const candidates = catalog.filter(
      (r) =>
        r.authorityLevel === level &&
        (!preferredCategory || r.category === preferredCategory) &&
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

  const centralPreferredCat =
    caseForm.paymentStatus === 'Pending verification on portal' ||
    caseForm.paymentStatus === 'Deducted / duplicate debit without confirmed receipt' ||
    issueType === 'payment_pending_or_duplicate'
      ? 'payment_verification'
      : caseForm.courtReferral === 'Listed on Virtual Courts (vcourts.gov.in)' ||
          issueType === 'virtual_court_or_contest_route'
        ? 'virtual_court_contest'
        : 'grievance_redressal';

  const centralRec =
    findPreferred('central', 'All-India / Central', centralPreferredCat) ||
    findPreferred('central');
  const stateRec = findPreferred('state');
  const districtRec =
    caseForm.ownershipComparison === 'Sold / transferred prior to notice date' ||
    issueType === 'wrong_vehicle_or_cloned_plate'
      ? findPreferred('district', 'All-India / Central', 'vehicle_ownership_records') ||
        findPreferred('district')
      : findPreferred('district', 'All-India / Central', 'district_court_lok_adalat') ||
        findPreferred('district');
  const municipalRec = findPreferred('municipal');
  const institutionalRec = findPreferred('institutional');

  const tiers = [
    {
      level: 'central',
      title: 'Central Portals (MoRTH Parivahan & eCommittee Virtual Courts)',
      appliesNow:
        issuerTier === 'national_highway_nextgen' ||
        caseForm.courtReferral === 'Listed on Virtual Courts (vcourts.gov.in)' ||
        issueType === 'payment_pending_or_duplicate',
      availability: centralRec
        ? centralRec.freshness?.isStale
          ? 'stale_review_needed'
          : centralRec.verificationStatus
        : 'unavailable',
      responsibility:
        'Hosts national NextGen e-Challan grievance directory, Parivahan pending payment verification, Vahan RC transfer registry, CMVR Rule 167A standards, and Virtual Courts.',
      note: centralRec
        ? centralRec.officialRequirement
        : 'Check Parivahan or Virtual Courts directly using the challan reference on your notice.',
      linkedRecord: centralRec,
    },
    {
      level: 'state',
      title: 'State / City Traffic Police & State Transport Department',
      appliesNow: issuerTier === 'state_traffic_police',
      availability: stateRec
        ? stateRec.freshness?.isStale
          ? 'stale_review_needed'
          : stateRec.verificationStatus
        : isKnownState
          ? 'unavailable'
          : 'unlisted_state',
      responsibility:
        'Issues traffic enforcement e-challans, reviews pre-court notice/camera/wrong-vehicle grievance tickets, and manages state transport enforcement.',
      note: stateRec
        ? stateRec.officialRequirement
        : `No verified state traffic portal is bundled for "${state}". Confirm the issuing authority printed on your notice directly rather than filing under another state.`,
      linkedRecord: stateRec,
    },
    {
      level: 'district',
      title: 'District Traffic Magistrate / Lok Adalat / Registering RTO',
      appliesNow:
        issuerTier === 'virtual_or_district_court' ||
        caseForm.courtReferral === 'Summons / regular district magistrate court named' ||
        caseForm.ownershipComparison === 'Sold / transferred prior to notice date',
      availability: districtRec?.verificationStatus || 'missing',
      responsibility:
        'Handles formal judicial contests referred to district courts or Lok Adalats, and district RTO vehicle transfer / RC record updates.',
      note:
        districtRec?.officialRequirement ||
        'District traffic court and Lok Adalat registries are unavailable locally; confirm directly on your court summons or official District Court portal.',
      linkedRecord: districtRec,
    },
    {
      level: 'municipal',
      title: 'Municipal Corporation / ULB (Road Signage & Markings Context)',
      appliesNow:
        issuerTier === 'municipal_road_signage' ||
        (issueType === 'signage_or_location_context' &&
          caseForm.signageVisibility === 'Signage obscured, faded, or missing'),
      availability: municipalRec
        ? municipalRec.freshness?.isStale
          ? 'stale_review_needed'
          : municipalRec.verificationStatus
        : isKnownState
          ? 'unavailable'
          : 'unlisted_state',
      responsibility:
        'Maintains municipal street markings, local road signage, and authorised municipal parking zones — distinct from Traffic Police challan cancellation.',
      note: municipalRec
        ? municipalRec.officialRequirement
        : 'Municipal bodies cannot cancel Traffic Police e-challans; use municipal portals only to report damaged or obscured local road signage.',
      linkedRecord: municipalRec,
    },
    {
      level: 'institutional',
      title: 'Institutional Campus, Cantonment, Port, Airport or Toll Authority',
      appliesNow: issuerTier === 'institutional_campus_toll',
      availability: institutionalRec?.verificationStatus || 'conflicting',
      responsibility:
        'Administers internal campus, cantonment, airport lane, or private-premise parking/traffic slips separately from statutory MV Act e-challans.',
      note:
        institutionalRec?.officialRequirement ||
        'Confirm whether your notice carries an official Traffic Police / Parivahan challan ID or an internal estate slip before using statutory portals.',
      linkedRecord: institutionalRec,
    },
  ];

  const primaryGuidance =
    issuerTier === 'unknown'
      ? 'Issuing authority is marked Unknown. Confirm the issuing Traffic Police, Transport Dept, or Court printed on your original notice before choosing a destination.'
      : issuerTier === 'state_traffic_police' && !stateRec
        ? `Traffic portal for "${state}" is not bundled in this verified directory. Confirm the exact issuing portal printed on your notice rather than substituting another state.`
        : `Selected jurisdiction tier: ${CHALLAN_ISSUER_LABELS[issuerTier]} (${CHALLAN_ISSUE_LABELS[issueType] || issueType}).`;

  return {
    state,
    isKnownState,
    issuerTier,
    issueType,
    primaryGuidance,
    tiers,
  };
}

/**
 * Evaluates dates, payment discrepancies, signage/location context, court referral,
 * and privacy hygiene using strictly neutral non-evasion wording.
 */
export function evaluateChallanReviewPlan(draft = {}, { referenceDate = new Date() } = {}) {
  const refDayStr = toDayUtc(referenceDate).toISOString().slice(0, 10);
  const validationErrors = [];
  const findings = [];

  if (draft.issuerTier && !CHALLAN_ISSUER_OPTIONS.includes(draft.issuerTier)) {
    validationErrors.push('Select a valid issuing authority tier option.');
  }
  if (draft.issueType && !CHALLAN_ISSUE_TYPES.includes(draft.issueType)) {
    validationErrors.push('Select a valid challan issue category.');
  }
  if (draft.offenceCategory && !OFFENCE_CATEGORIES.includes(draft.offenceCategory)) {
    validationErrors.push('Select a valid offence category.');
  }
  if (
    draft.ownershipComparison &&
    !OWNERSHIP_COMPARISON_OPTIONS.includes(draft.ownershipComparison)
  ) {
    validationErrors.push('Select a valid vehicle ownership comparison option.');
  }
  if (draft.locationComparison && !LOCATION_COMPARISON_OPTIONS.includes(draft.locationComparison)) {
    validationErrors.push('Select a valid location comparison option.');
  }
  if (draft.signageVisibility && !SIGNAGE_VISIBILITY_OPTIONS.includes(draft.signageVisibility)) {
    validationErrors.push('Select a valid signage visibility option.');
  }
  if (draft.paymentStatus && !PAYMENT_STATUS_OPTIONS.includes(draft.paymentStatus)) {
    validationErrors.push('Select a valid payment status option.');
  }
  if (draft.courtReferral && !COURT_REFERRAL_OPTIONS.includes(draft.courtReferral)) {
    validationErrors.push('Select a valid court referral status.');
  }
  if (draft.progress && !CHALLAN_PROGRESS_STAGES.includes(draft.progress)) {
    validationErrors.push('Select a valid progress stage.');
  }

  const evidenceTags = Array.isArray(draft.evidenceTags) ? draft.evidenceTags : [];
  if (evidenceTags.some((t) => !EVIDENCE_CHECKLIST_TAGS.includes(t))) {
    validationErrors.push('Unknown evidence checklist tag.');
  }

  const dateFields = [
    ['incidentDate', 'Incident / camera date'],
    ['noticeDate', 'Notice / challan issue date'],
    ['paymentDate', 'Transaction / payment date'],
    ['followupDate', 'Grievance / court follow-up date'],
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
    draft.incidentDate &&
    draft.noticeDate &&
    isValidIsoDate(draft.incidentDate) &&
    isValidIsoDate(draft.noticeDate) &&
    draft.noticeDate < draft.incidentDate
  ) {
    findings.push('Notice date precedes the incident date. Verify the original notice before proceeding.');
  }
  if (
    draft.incidentDate &&
    draft.paymentDate &&
    isValidIsoDate(draft.incidentDate) &&
    isValidIsoDate(draft.paymentDate) &&
    draft.paymentDate < draft.incidentDate
  ) {
    findings.push('Transaction date precedes the incident date. Check payment records carefully.');
  }
  if (
    draft.noticeDate &&
    draft.followupDate &&
    isValidIsoDate(draft.noticeDate) &&
    isValidIsoDate(draft.followupDate) &&
    draft.followupDate < draft.noticeDate
  ) {
    findings.push('Follow-up date precedes the notice date. Verify your timeline.');
  }

  const sensitiveCheck = scanForSensitiveInput(
    `${draft.locationLandmark || ''}\n${draft.userNotes || ''}`
  );
  if (sensitiveCheck.hasSensitive) {
    validationErrors.push(
      `Remove personal or payment credentials (${sensitiveCheck.hits.map((h) => h.label).join(', ')}) from notes or location labels.`
    );
  }

  if (!draft.incidentDate || !draft.noticeDate) {
    findings.push('Incident or notice date is incomplete — confirm both from the original notice.');
  }

  if (
    draft.paymentStatus === 'Unpaid — reviewing before payment or contest' &&
    (draft.paymentDate || evidenceTags.includes('Masked payment receipt / transaction status'))
  ) {
    findings.push(
      'Payment records conflict: status is marked Unpaid while a payment date or receipt is selected.'
    );
  }

  if (
    draft.paymentStatus === 'Pending verification on portal' ||
    draft.paymentStatus === 'Deducted / duplicate debit without confirmed receipt' ||
    draft.issueType === 'payment_pending_or_duplicate'
  ) {
    findings.push(
      'Check pending transaction status on the original payment portal (Parivahan payment verification for e-Challan payments) before retrying payment.'
    );
  }

  if (draft.courtReferral === 'Listed on Virtual Courts (vcourts.gov.in)') {
    findings.push(
      'Case noted on Virtual Courts: verify the listed entry on vcourts.gov.in and keep any contest acknowledgement privately.'
    );
  } else if (draft.courtReferral === 'Summons / regular district magistrate court named') {
    findings.push(
      'Case referred to a regular District Court: follow the procedure and dates on the official court notice rather than police grievance portals.'
    );
  } else {
    findings.push(
      'Confirm whether the challan remains with Traffic Police or has moved to Virtual Courts before submitting a ticket.'
    );
  }

  if (
    draft.issueType === 'wrong_vehicle_or_cloned_plate' ||
    draft.ownershipComparison === 'Vehicle make, class, or plate image differs' ||
    draft.ownershipComparison === 'Sold / transferred prior to notice date'
  ) {
    findings.push(
      'Wrong-vehicle / post-sale check: compare captured vehicle body/plate against RC and Vahan transfer records for the incident date.'
    );
  }

  if (
    draft.issueType === 'signage_or_location_context' ||
    draft.signageVisibility === 'Signage obscured, faded, or missing' ||
    draft.signageVisibility === 'No restriction sign seen on approach' ||
    draft.signageVisibility === 'Conflicting signs or unclear markings'
  ) {
    findings.push(
      'Signage & location check: document approach direction, road markings, and visible signs safely without obstructing traffic.'
    );
  }

  if (draft.issueType === 'duplicate_challan_notice') {
    findings.push(
      'Duplicate notice check: compare timestamps, locations, and offence sections across both notices objectively.'
    );
  }

  return {
    valid: validationErrors.length === 0,
    validationErrors,
    findings,
    isUnverifiedObservation: true,
  };
}

/**
 * Generates an editable, neutral structured summary preserving issue category,
 * dates, evidence metadata inventory, 5-tier authority summary, and verified
 * official citations only.
 */
export function generateChallanSummary({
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
    evaluation || evaluateChallanReviewPlan(caseForm, { referenceDate: generatedDate });

  const relevantVerifiedSources = (catalog || [])
    .filter((rec) => {
      if (rec.freshness?.isStale || !rec.freshness?.canPresentAsCurrentVerified) return false;
      if (rec.authorityLevel === 'central') return true;
      return rec.jurisdiction?.state === caseForm.state;
    })
    .slice(0, 6);

  const staleOrExcludedCount = (catalog || []).filter(
    (rec) =>
      (rec.jurisdiction?.state === caseForm.state || rec.authorityLevel === 'central') &&
      (rec.freshness?.isStale || !rec.freshness?.canPresentAsCurrentVerified)
  ).length;

  const doneCount = checklistItems.filter((item) => Boolean(checkedItems[item.id])).length;
  const evidenceTags = Array.isArray(caseForm.evidenceTags) ? caseForm.evidenceTags : [];

  const lines = [
    'TRAFFIC E-CHALLAN EVIDENCE REVIEW & PREPARATION SUMMARY (UNVERIFIED OBSERVATIONS ONLY)',
    `Generated: ${generatedDate}`,
    `State / UT: ${caseForm.state || 'Not specified'}`,
    `Issuing Authority Tier: ${CHALLAN_ISSUER_LABELS[caseForm.issuerTier] || 'Unknown'}`,
    `Issue Category: ${CHALLAN_ISSUE_LABELS[caseForm.issueType] || 'Not specified'}`,
    `Offence Category on Notice: ${OFFENCE_CATEGORY_LABELS[caseForm.offenceCategory] || 'Not recorded'}`,
    `Public Landmark / Road Stretch (non-identifying): ${sanitizePlainText(caseForm.locationLandmark || 'Not specified', { max: 140 })}`,
    `Vehicle Ownership Comparison: ${caseForm.ownershipComparison || 'Not compared'}`,
    `Location / Direction Comparison: ${caseForm.locationComparison || 'Not compared'}`,
    `Signage Visibility Observed: ${caseForm.signageVisibility || 'Not recorded'}`,
    `Payment Status: ${caseForm.paymentStatus || 'Unknown'}`,
    `Court Referral Status: ${caseForm.courtReferral || 'Unknown'}`,
    `Preparation Stage: ${caseForm.progress || 'Preparing evidence'}`,
    '',
    'DATES RECORDED',
    `- Incident / Camera Date: ${caseForm.incidentDate || 'Not recorded'}`,
    `- Notice Date: ${caseForm.noticeDate || 'Not recorded'}`,
    `- Transaction / Payment Date: ${caseForm.paymentDate || 'Not recorded'}`,
    `- Follow-up Date: ${caseForm.followupDate || 'Not recorded'}`,
    '',
    'FACTUAL OBSERVATION NOTES (NON-IDENTIFYING)',
    sanitizePlainText(caseForm.userNotes || 'No extra observation note entered.', { max: 600 }),
    '',
    'PREPARATION & DISCREPANCY CUES (NOT A LEGAL FINDING)',
    ...effectiveEval.findings.map((f) => `- ${f}`),
    '',
    'EVIDENCE INVENTORY (PRIVATE METADATA ONLY — NO RAW FILES EXPORTED)',
    `- Checklist items confirmed by user: ${doneCount}/${checklistItems.length}`,
    ...EVIDENCE_CHECKLIST_TAGS.map(
      (tag) => `- ${evidenceTags.includes(tag) ? '[x]' : '[ ]'} ${tag}`
    ),
    ...(evidenceItems.length
      ? evidenceItems.map(
          (item) =>
            `- ${item.fileName} (${item.mimeType}, ${item.sizeLabel}, metadata stripped: ${item.metadataStripped ? `yes (${item.strippedVia})` : 'no — check manually'})`
        )
      : ['- No local evidence files attached']),
    '',
    'JURISDICTION & RESPONSIBILITY SUMMARY',
    authorityMap?.primaryGuidance || 'Confirm issuing authority printed on original notice.',
    '',
    'CURRENT VERIFIED OFFICIAL DESTINATIONS (CONFIRM DIRECTLY BEFORE ACTING)',
    ...(relevantVerifiedSources.length
      ? relevantVerifiedSources.map(
          (rec) =>
            `- [${rec.id}] ${rec.source.title} (${rec.source.issuingAuthority} | ${rec.jurisdiction.state}) — ${rec.source.url} | Published: ${rec.source.publicationDate || 'unavailable'} | Verified: ${rec.source.lastVerifiedDate}`
        )
      : ['- No current verified state portal matched for this selection. Verify directly with the issuing Traffic Police or Court on your notice.']),
    ...(staleOrExcludedCount > 0
      ? [
          `- Note: ${staleOrExcludedCount} unverified, partial, missing, conflicting, unsupported, or stale record(s) were excluded from verified citations.`,
        ]
      : []),
    '',
    PRIVACY_AND_BOUNDARY_NOTICES.nonEvasion,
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
    !CHALLAN_SOURCE_CATALOG.some((r) => r.id === recordId)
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
      error: `Remove personal or sensitive identifiers (${pii.hits.map((h) => h.label).join(', ')}) before sending.`,
    };
  }

  let suggestedUrl = null;
  if (
    payload.suggestedUrl !== undefined &&
    payload.suggestedUrl !== null &&
    payload.suggestedUrl !== ''
  ) {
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

  const baseRecord = CHALLAN_SOURCE_CATALOG.find((r) => r.id === recordId);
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
    return { valid: false, error: 'Audit reasons must not include personal identifiers.' };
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
    currentOverlay?.correctedUrl !== undefined
      ? currentOverlay.correctedUrl
      : baseRecord.source.url;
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
      return {
        valid: false,
        error: 'Corrected official requirement must not contain personal data.',
      };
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
    return {
      valid: false,
      error: 'Cannot approve a record as verified without an HTTPS official URL.',
    };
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
    !/^ECR-COR-[A-F0-9]{4}-[A-F0-9]{4}$/.test(receiptCode.trim())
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

/**
 * Pure domain engine for the Local Market Fire Safety Inspection and Corrective
 * Action Transparency Tracker (#4335).
 *
 * Shared symmetrically by the React workspace and Vercel serverless API handler.
 * All relative imports carry explicit `.js` extensions for Node ESM compatibility.
 */

import {
  APPEAL_TARGETS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTIVE_FOLLOWUP_LABELS,
  CORRECTIVE_FOLLOWUP_STATUSES,
  CORRECTION_REASONS,
  CORRECTION_RESOLUTIONS,
  EXIT_CONDITION_OPTIONS,
  EXTINGUISHER_ACCESS_OPTIONS,
  FOLLOWUP_LIMITS,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  HAZARD_CATEGORIES,
  HAZARD_CATEGORY_LABELS,
  MARKET_FIRE_SCHEMA_VERSION,
  MARKET_TYPE_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  RECORD_TIERS,
  REVIEW_ACTIONS,
  SORT_OPTIONS,
  SUBMISSION_KINDS,
  VERIFICATION_STATUSES,
  WIRING_CONDITION_OPTIONS,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LABELS,
} from '../constants/marketFireSafety.js';
import {
  MARKET_FIRE_SOURCE_CATALOG,
  MARKET_FIRE_SUPPORTED_STATES,
} from '../data/marketFireSafetyCatalog.js';
import { SYNTHETIC_MARKET_DISCLOSURES } from '../data/marketFireSafetyFixtures.js';
import { sanitizePlainText, safeHttpUrl } from '../utils/safeContent.js';
import { inspectStringForPII } from './piiLeakageGuardService.js';
import { requirePermission } from './accessControl.js';

const RECORD_ID_REGEX = /^MFS-[A-Z]{2}-[A-Z0-9]{2,8}-\d{3}$/;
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
    label: '12-digit identity number (possible Aadhaar)',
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
    label: 'Long numeric sequence (possible bank/card/private ID)',
    regex: /\b\d{9,18}\b/g,
  },
  {
    type: 'credential',
    label: 'Password, OTP, PIN, or CVV mention',
    regex: /\b(?:otp|password|passcode|pin|cvv)\b(?:\s*(?:is|:|=|-)\s*\S{2,}|\s+\d{3,})/gi,
  },
]);

const SEARCH_SYNONYMS = Object.freeze({
  exit: ['blocked_exits', 'corridor', 'staircase', 'locked', 'shutter', 'encroached', 'passage'],
  blocked: ['blocked_exits', 'obstructed', 'encroached', 'locked', 'corridor'],
  door: ['blocked_exits', 'shutter', 'exit'],
  wiring: ['unsafe_wiring', 'electrical', 'cea', 'ceig', 'discom', 'sparking', 'cable', 'meter'],
  wire: ['unsafe_wiring', 'electrical', 'cable', 'junction'],
  short: ['unsafe_wiring', 'electrical', 'overloaded'],
  electrical: ['unsafe_wiring', 'cea', 'ceig', 'discom', 'meter'],
  extinguisher: ['extinguisher_access', 'refill', 'gauge', 'hose', 'hydrant', 'abc'],
  hydrant: ['hydrant_or_alarm', 'extinguisher_access', 'pump', 'riser', 'alarm'],
  alarm: ['hydrant_or_alarm', 'smoke', 'detection'],
  followup: ['corrective_followup', 'rectification', 'reinspection', 'notice', 'overdue'],
  notice: ['corrective_followup', 'shortcoming', 'show-cause', 'rectification'],
  delhi: ['dl', 'dfs', 'mcd', 'ndmc'],
  maharashtra: ['mh', 'mfb', 'bmc', 'mumbai', 'form'],
  mumbai: ['mh', 'mfb', 'bmc', 'maharashtra'],
  karnataka: ['ka', 'ksfes', 'bbmp', 'bengaluru'],
  bengaluru: ['ka', 'ksfes', 'bbmp', 'karnataka'],
  tamil: ['tn', 'tnfrs', 'chennai', 'gcc'],
  chennai: ['tn', 'tnfrs', 'gcc', 'tamil'],
  uttar: ['up', 'upfs', 'jansunwai', 'mandi'],
  mandi: ['wholesale_mandi_yard', 'apmc', 'up', 'market'],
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

function normalizeHttpsUrlOrNull(rawUrl) {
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

function flattenStrings(value, depth = 0) {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object' || depth > 6) return [];
  if (Array.isArray(value)) return value.flatMap((v) => flattenStrings(v, depth + 1));
  return Object.values(value).flatMap((v) => flattenStrings(v, depth + 1));
}

export function scanForMarketFireSensitiveInput(textOrObject) {
  const clean =
    typeof textOrObject === 'string'
      ? textOrObject
      : flattenStrings(textOrObject).join(' ');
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
 * Validates one market fire-safety source record at ingestion or update time.
 */
export function validateMarketFireSourceRecord(record, { referenceDate = new Date() } = {}) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  if (record.schemaVersion !== MARKET_FIRE_SCHEMA_VERSION) {
    errors.push(
      `Unsupported schemaVersion "${record.schemaVersion}"; expected "${MARKET_FIRE_SCHEMA_VERSION}".`
    );
  }
  if (typeof record.id !== 'string' || !RECORD_ID_REGEX.test(record.id)) {
    errors.push(`Invalid stable record id "${record.id}". Expected MFS-<ST>-<CODE>-<NNN>.`);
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
  if (!RECORD_TIERS.includes(record.recordTier) || record.recordTier === 'community_observation') {
    errors.push(`Official catalog recordTier cannot be "${record.recordTier}".`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus "${record.verificationStatus}".`);
  }
  if (!FRESHNESS_TIERS.includes(record.freshnessTier)) {
    errors.push(`Invalid freshnessTier "${record.freshnessTier}".`);
  }
  if (
    !Array.isArray(record.workflowStages) ||
    record.workflowStages.length === 0 ||
    record.workflowStages.some((s) => !WORKFLOW_STAGES.includes(s))
  ) {
    errors.push('workflowStages must contain valid workflow stage identifiers.');
  }
  if (
    !Array.isArray(record.hazardScopes) ||
    record.hazardScopes.length === 0 ||
    record.hazardScopes.some((h) => !HAZARD_CATEGORIES.includes(h) || h === 'not_selected')
  ) {
    errors.push('hazardScopes must contain valid market fire hazard categories.');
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
    errors.push('source metadata object is required.');
  } else {
    if (!String(src.title || '').trim()) errors.push('source.title is required.');
    if (!String(src.issuingAuthority || '').trim()) errors.push('source.issuingAuthority is required.');
    if (!String(src.jurisdiction || '').trim()) errors.push('source.jurisdiction is required.');

    const urlCheck = normalizeHttpsUrlOrNull(src.url);
    if (!urlCheck.ok) {
      errors.push('source.url must be null or a valid HTTPS URL without embedded credentials.');
    }

    if (record.verificationStatus === 'verified' && !urlCheck.url) {
      errors.push('Verified records must include a valid HTTPS source.url.');
    }

    const today = toDayUtc(referenceDate);
    if (src.publicationDate !== null && src.publicationDate !== undefined) {
      const pubDt = parseStrictIsoDate(src.publicationDate);
      if (!pubDt) errors.push('source.publicationDate must be null or real YYYY-MM-DD date.');
      else if (pubDt.getTime() > today.getTime()) {
        errors.push('source.publicationDate cannot be in the future.');
      }
    }
    if (src.effectiveDate !== null && src.effectiveDate !== undefined) {
      if (!isValidIsoDate(src.effectiveDate)) {
        errors.push('source.effectiveDate must be null or real YYYY-MM-DD date.');
      }
    }
    const verDt = parseStrictIsoDate(src.lastVerifiedDate);
    if (!verDt) {
      errors.push('source.lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
    } else if (verDt.getTime() > today.getTime()) {
      errors.push('source.lastVerifiedDate cannot be in the future.');
    }
  }

  if (typeof record.statutoryRequirement !== 'string' || !record.statutoryRequirement.trim()) {
    errors.push('statutoryRequirement text is required.');
  }
  if (typeof record.officialGuidance !== 'string' || !record.officialGuidance.trim()) {
    errors.push('officialGuidance text is required.');
  }

  const piiCheck = scanForMarketFireSensitiveInput(
    `${record.title || ''} ${record.statutoryRequirement || ''} ${record.officialGuidance || ''} ${record.maintainerNote || ''}`
  );
  if (piiCheck.hasSensitive) {
    errors.push('Source records must not contain personal identifiers or credentials.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validates duplicate IDs and acyclic relationship pointers across an entire catalog.
 */
export function validateCatalogIntegrity(records = [], options = {}) {
  const errors = [];
  if (!Array.isArray(records)) {
    return { valid: false, errors: ['Catalog must be an array.'] };
  }
  const byId = new Map();
  for (const rec of records) {
    const res = validateMarketFireSourceRecord(rec, options);
    if (!res.valid) {
      for (const err of res.errors) errors.push(`${rec?.id || 'unknown'}: ${err}`);
    }
    if (rec?.id) {
      if (byId.has(rec.id)) errors.push(`Duplicate stable record id "${rec.id}".`);
      else byId.set(rec.id, rec);
    }
  }

  for (const rec of records) {
    for (const relField of ['nextRecordId', 'supersedesRecordId']) {
      const targetId = rec?.[relField];
      if (targetId) {
        if (!byId.has(targetId)) {
          errors.push(`${rec.id}: ${relField} "${targetId}" does not exist in catalog.`);
        } else if (targetId === rec.id) {
          errors.push(`${rec.id}: ${relField} cannot reference itself.`);
        }
      }
    }
    // Check cycles along nextRecordId
    const visited = new Set([rec?.id]);
    let cursor = rec?.nextRecordId;
    while (cursor && byId.has(cursor)) {
      if (visited.has(cursor)) {
        errors.push(`${rec.id}: cycle detected in nextRecordId chain at "${cursor}".`);
        break;
      }
      visited.add(cursor);
      cursor = byId.get(cursor)?.nextRecordId;
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Idempotent catalog import/update keyed by stable record ID.
 * Preserves existing records on validation failure and skips identical versioned payloads.
 */
export function upsertCatalogRecords(existingCatalog = [], incomingRecords = [], options = {}) {
  const errors = [];
  if (!Array.isArray(existingCatalog) || !Array.isArray(incomingRecords)) {
    return { ok: false, records: existingCatalog, inserted: 0, updated: 0, unchanged: 0, errors: ['Catalog inputs must be arrays.'] };
  }

  const map = new Map(existingCatalog.map((rec) => [rec.id, rec]));
  let inserted = 0;
  let updated = 0;
  let unchanged = 0;

  for (const item of incomingRecords) {
    const check = validateMarketFireSourceRecord(item, options);
    if (!check.valid) {
      errors.push(`${item?.id || 'unknown'}: ${check.errors.join(' ')}`);
      continue;
    }
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      inserted += 1;
      continue;
    }
    if (prev.recordVersion > item.recordVersion) {
      errors.push(`${item.id}: incoming recordVersion ${item.recordVersion} is older than existing ${prev.recordVersion}.`);
      continue;
    }
    if (JSON.stringify(prev) === JSON.stringify(item)) {
      unchanged += 1;
      continue;
    }
    map.set(item.id, item);
    updated += 1;
  }

  const merged = [...map.values()];
  const integrity = validateCatalogIntegrity(merged, options);
  if (!integrity.valid) {
    return {
      ok: false,
      records: [...existingCatalog],
      inserted: 0,
      updated: 0,
      unchanged: 0,
      errors: [...errors, ...integrity.errors],
    };
  }

  return {
    ok: errors.length === 0,
    records: merged,
    inserted,
    updated,
    unchanged,
    errors,
  };
}

/**
 * Evaluates source freshness against configurable per-tier review windows.
 */
export function evaluateSourceFreshness(record, referenceDate = new Date()) {
  const maxAgeDays =
    Number.isInteger(record?.reviewIntervalDays) && record.reviewIntervalDays > 0
      ? record.reviewIntervalDays
      : FRESHNESS_MAX_AGE_DAYS[record?.freshnessTier] || 90;

  const lastVerifiedDate = record?.source?.lastVerifiedDate;
  const verifiedDt = parseStrictIsoDate(lastVerifiedDate);
  const todayDt = toDayUtc(referenceDate);

  if (!verifiedDt) {
    return {
      ageDays: null,
      maxAgeDays,
      isStale: true,
      isFutureDated: false,
      state: 'missing_date',
      label: 'Verification date missing',
      canPresentAsCurrentVerified: false,
    };
  }

  const ageDays = Math.floor((todayDt.getTime() - verifiedDt.getTime()) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      ageDays,
      maxAgeDays,
      isStale: true,
      isFutureDated: true,
      state: 'future_dated',
      label: 'Verification date is in the future (blocked)',
      canPresentAsCurrentVerified: false,
    };
  }

  const isStale = ageDays > maxAgeDays;
  const status = record?.verificationStatus || 'unverified';
  const hasUrl = Boolean(safeHttpUrl(record?.source?.url || ''));
  const canPresentAsCurrentVerified =
    !isStale &&
    hasUrl &&
    (status === 'verified' || status === 'partial');

  return {
    ageDays,
    maxAgeDays,
    isStale,
    isFutureDated: false,
    state: isStale ? 'stale' : 'fresh',
    label: isStale
      ? `Stale (${ageDays}d old; review window ${maxAgeDays}d)`
      : `Fresh (${ageDays}d / ${maxAgeDays}d window)`,
    canPresentAsCurrentVerified,
  };
}

/**
 * Merges static catalog with live maintainer review overlays and attaches freshness metadata.
 */
export function getMarketFireCatalog({
  records = MARKET_FIRE_SOURCE_CATALOG,
  reviewOverlays = {},
  referenceDate = new Date(),
  includeRetired = false,
} = {}) {
  const enriched = records.map((base) => {
    const overlay = reviewOverlays?.[base.id];
    const effectiveVerificationStatus =
      overlay?.statusOverride || base.verificationStatus;

    const mergedSource = {
      ...base.source,
      ...(overlay?.correctedUrl !== undefined ? { url: overlay.correctedUrl } : {}),
      ...(overlay?.correctedLastVerifiedDate
        ? { lastVerifiedDate: overlay.correctedLastVerifiedDate }
        : {}),
    };

    const merged = {
      ...base,
      ...(overlay?.correctedRequirement
        ? { statutoryRequirement: overlay.correctedRequirement }
        : {}),
      ...(overlay?.correctedGuidance
        ? { officialGuidance: overlay.correctedGuidance }
        : {}),
      recordVersion: overlay?.recordVersion || base.recordVersion,
      source: mergedSource,
      verificationStatus: effectiveVerificationStatus,
      reviewMeta: {
        revision: overlay?.revision ?? 0,
        lastAction: overlay?.lastAction || null,
        lastReviewedAt: overlay?.lastReviewedAt || null,
        lastReviewedBy: overlay?.lastReviewedBy || null,
        lastReason: overlay?.lastReason || null,
        pendingFlag: Boolean(overlay?.pendingFlag),
      },
    };

    return {
      ...merged,
      freshness: evaluateSourceFreshness(merged, referenceDate),
    };
  });

  return includeRetired
    ? enriched
    : enriched.filter((r) => r.verificationStatus !== 'retired');
}

function expandQueryTokens(rawQuery) {
  const clean = sanitizePlainText(rawQuery || '', { max: 160, multiline: false }).toLowerCase();
  if (!clean) return { rawTokens: [], expandedTokens: [] };
  const rawTokens = [...new Set(clean.split(/[\s,;/]+/).filter((t) => t.length >= 2))];
  const expanded = new Set(rawTokens);
  for (const tok of rawTokens) {
    if (SEARCH_SYNONYMS[tok]) {
      for (const syn of SEARCH_SYNONYMS[tok]) expanded.add(syn);
    }
  }
  return { rawTokens, expandedTokens: [...expanded] };
}

/**
 * Deterministic search, composable filters, and explainable matching logic
 * without automated legal or compliance determinations.
 */
export function searchMarketFireRecords(
  records = [],
  {
    query = '',
    state = '',
    authorityLevel = '',
    category = '',
    hazardScope = '',
    workflowStage = '',
    recordTier = '',
    verificationStatus = '',
    freshnessState = '',
    sortBy = 'relevance',
  } = {}
) {
  const normalizedState = String(state || '').trim().toLowerCase();
  const { rawTokens, expandedTokens } = expandQueryTokens(query);

  const filtered = [];
  for (const rec of records) {
    if (
      normalizedState &&
      normalizedState !== 'all' &&
      String(rec.jurisdiction?.state || '').toLowerCase() !== normalizedState
    ) {
      continue;
    }
    if (authorityLevel && authorityLevel !== 'all' && rec.authorityLevel !== authorityLevel) {
      continue;
    }
    if (category && category !== 'all' && rec.category !== category) {
      continue;
    }
    if (
      hazardScope &&
      hazardScope !== 'all' &&
      !(rec.hazardScopes || []).includes(hazardScope)
    ) {
      continue;
    }
    if (
      workflowStage &&
      workflowStage !== 'all' &&
      !(rec.workflowStages || []).includes(workflowStage)
    ) {
      continue;
    }
    if (recordTier && recordTier !== 'all' && rec.recordTier !== recordTier) {
      continue;
    }
    if (
      verificationStatus &&
      verificationStatus !== 'all' &&
      rec.verificationStatus !== verificationStatus
    ) {
      continue;
    }
    if (freshnessState === 'fresh' && rec.freshness?.isStale) continue;
    if (freshnessState === 'stale' && !rec.freshness?.isStale) continue;
    if (freshnessState === 'current_verified' && !rec.freshness?.canPresentAsCurrentVerified) {
      continue;
    }

    const fieldChunks = {
      id: String(rec.id || '').toLowerCase(),
      title: String(rec.title || '').toLowerCase(),
      state: String(rec.jurisdiction?.state || '').toLowerCase(),
      municipality: String(rec.jurisdiction?.municipality || '').toLowerCase(),
      authority: String(rec.source?.issuingAuthority || '').toLowerCase(),
      hazards: (rec.hazardScopes || []).join(' ').toLowerCase(),
      requirement: String(rec.statutoryRequirement || '').toLowerCase(),
      guidance: String(rec.officialGuidance || '').toLowerCase(),
    };

    let score = 0;
    const matchedReasons = [];

    if (rawTokens.length > 0) {
      let matchedAny = false;
      for (const tok of rawTokens) {
        if (fieldChunks.id.includes(tok)) {
          score += 50;
          matchedReasons.push(`exact record ID "${tok}"`);
          matchedAny = true;
        }
        if (fieldChunks.title.includes(tok)) {
          score += 25;
          matchedReasons.push(`title "${tok}"`);
          matchedAny = true;
        }
        if (fieldChunks.state.includes(tok) || fieldChunks.municipality.includes(tok)) {
          score += 20;
          matchedReasons.push(`jurisdiction "${tok}"`);
          matchedAny = true;
        }
        if (fieldChunks.authority.includes(tok)) {
          score += 18;
          matchedReasons.push(`authority "${tok}"`);
          matchedAny = true;
        }
        if (fieldChunks.requirement.includes(tok) || fieldChunks.guidance.includes(tok)) {
          score += 12;
          matchedReasons.push(`rule text "${tok}"`);
          matchedAny = true;
        }
      }
      if (!matchedAny) {
        for (const syn of expandedTokens) {
          if (
            fieldChunks.hazards.includes(syn) ||
            fieldChunks.title.includes(syn) ||
            fieldChunks.requirement.includes(syn) ||
            fieldChunks.state.includes(syn)
          ) {
            score += 8;
            matchedReasons.push(`related term "${syn}"`);
            matchedAny = true;
          }
        }
      }
      if (!matchedAny) continue;
    } else {
      if (rec.freshness?.canPresentAsCurrentVerified) score += 10;
      matchedReasons.push('active filter match');
    }

    const matchExplanation =
      rawTokens.length > 0
        ? `Matched on ${[...new Set(matchedReasons)].slice(0, 3).join(', ')} (keyword/synonym match only; does not determine legal compliance).`
        : 'Listed deterministically by authority tier and verification status; does not determine building compliance.';

    filtered.push({
      ...rec,
      _score: score,
      matchExplanation,
    });
  }

  const effectiveSort = SORT_OPTIONS.includes(sortBy) ? sortBy : 'relevance';
  filtered.sort((a, b) => {
    if (effectiveSort === 'authority_tier') {
      const diff = (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9);
      if (diff !== 0) return diff;
    } else if (effectiveSort === 'newest_verified') {
      const da = String(a.source?.lastVerifiedDate || '');
      const db = String(b.source?.lastVerifiedDate || '');
      if (db !== da) return db.localeCompare(da);
    } else if (effectiveSort === 'title_az') {
      const cmp = String(a.title || '').localeCompare(String(b.title || ''));
      if (cmp !== 0) return cmp;
    } else {
      if (b._score !== a._score) return b._score - a._score;
      const aFresh = a.freshness?.canPresentAsCurrentVerified ? 1 : 0;
      const bFresh = b.freshness?.canPresentAsCurrentVerified ? 1 : 0;
      if (bFresh !== aFresh) return bFresh - aFresh;
      const tierDiff = (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9);
      if (tierDiff !== 0) return tierDiff;
    }
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  return {
    items: filtered.map((item) => {
      const clone = { ...item };
      delete clone._score;
      return clone;
    }),
    totalCount: records.length,
    filteredCount: filtered.length,
    sortApplied: effectiveSort,
    explanationNote:
      'Results are ranked deterministically using text/synonym matches, freshness status, and authority tier with stable ID tie-breaking. Rankings never certify safety or compliance.',
  };
}

/**
 * Maps a state, market type, and hazard focus across all 5 competent authority tiers
 * and workflow stages without inventing unverified contact details.
 */
export function mapMarketHazardToAuthorities(
  { state = 'Delhi', marketType = 'not_selected', hazardCategory = 'not_selected' } = {},
  catalog = MARKET_FIRE_SOURCE_CATALOG
) {
  const normalizedState = MARKET_FIRE_SUPPORTED_STATES.includes(state) ? state : 'All-India / Central';
  const records = getMarketFireCatalog({ records: catalog });

  const findBest = (level, predicate = () => true) =>
    records.find(
      (r) =>
        r.authorityLevel === level &&
        (r.jurisdiction?.state === normalizedState || r.jurisdiction?.state === 'All-India / Central') &&
        predicate(r)
    ) ||
    records.find((r) => r.authorityLevel === level) ||
    null;

  const stateFire = findBest('state', (r) => r.category === 'fire_inspection_disclosure');
  const municipal = findBest('municipal', (r) => r.jurisdiction?.state === normalizedState) ||
    findBest('municipal');
  const district =
    hazardCategory === 'unsafe_wiring'
      ? findBest('district', (r) => r.category === 'electrical_safety_statute')
      : findBest('district', (r) => r.category === 'district_emergency_coordination');
  const central =
    hazardCategory === 'unsafe_wiring'
      ? findBest('central', (r) => r.category === 'electrical_safety_statute')
      : findBest('central', (r) => r.id === 'MFS-IN-NBC4-001');
  const institutional = findBest('institutional');

  const isListedState = MARKET_FIRE_SUPPORTED_STATES.includes(state) && state !== 'All-India / Central';
  const stageGuidance = WORKFLOW_STAGES.map((stage) => {
    let leadTier = 'municipal';
    if (stage === 'disclosure_lookup') leadTier = isListedState ? 'state' : 'central';
    if (stage === 'hazard_observation') leadTier = 'municipal';
    if (stage === 'fire_inspection') leadTier = 'state';
    if (stage === 'electrical_audit') leadTier = 'district';
    if (stage === 'corrective_action_followup') leadTier = 'municipal';
    return {
      stage,
      stageLabel: WORKFLOW_STAGE_LABELS[stage],
      leadTier,
      leadTierLabel: AUTHORITY_LEVEL_LABELS[leadTier],
    };
  });

  const hazardNotes = [];
  if (hazardCategory === 'blocked_exits') {
    hazardNotes.push(
      'Locked or blocked market exits during occupied hours require immediate 112/101 escalation if people are at risk, followed by both Fire Service (exit compliance) and Municipal Market Wing (corridor encroachment).'
    );
  } else if (hazardCategory === 'unsafe_wiring') {
    hazardNotes.push(
      'Exposed or sparking market wiring involves both local DISCOM / market feeder custodian (immediate isolation) and the State/District Electrical Inspectorate (CEIG) for statutory electrical audit.'
    );
  } else if (hazardCategory === 'extinguisher_access') {
    hazardNotes.push(
      'Common-corridor extinguisher servicing sits with the Market Association / Custodian for routine refilling, while statutory Fire NOC / FSC inspection enforcement sits with the State/Municipal Fire Service.'
    );
  } else if (hazardCategory === 'corrective_followup') {
    hazardNotes.push(
      'Track shortcoming notices separately from municipal trade licences; a valid trade licence does not prove Fire NOC or electrical defect closure.'
    );
  }

  if (marketType === 'wholesale_mandi_yard') {
    hazardNotes.push('Wholesale mandi yards may also fall under State Agricultural Marketing Board / APMC Market Committee rules.');
  }

  return {
    stateSelected: state,
    isListedState,
    marketTypeLabel: MARKET_TYPE_LABELS[marketType] || MARKET_TYPE_LABELS.not_selected,
    hazardLabel: HAZARD_CATEGORY_LABELS[hazardCategory] || HAZARD_CATEGORY_LABELS.not_selected,
    tiers: [
      { level: 'central', label: AUTHORITY_LEVEL_LABELS.central, record: central },
      { level: 'state', label: AUTHORITY_LEVEL_LABELS.state, record: stateFire },
      { level: 'district', label: AUTHORITY_LEVEL_LABELS.district, record: district },
      { level: 'municipal', label: AUTHORITY_LEVEL_LABELS.municipal, record: municipal },
      { level: 'institutional', label: AUTHORITY_LEVEL_LABELS.institutional, record: institutional },
    ],
    stageGuidance,
    hazardNotes,
    unlistedStateWarning: !isListedState
      ? `Specific municipal market portal links for "${state || 'Unlisted State'}" are not catalogued here. Verify directly with your State Directorate of Fire Services and local ULB.`
      : null,
  };
}

/**
 * Prevents premature corrective closure without documented inspection/notice evidence.
 */
export function canTransitionCorrectiveStatus(currentStatus, nextStatus, { hasInspectionRef = false } = {}) {
  if (!CORRECTIVE_FOLLOWUP_STATUSES.includes(nextStatus)) {
    return { allowed: false, reason: 'Invalid corrective follow-up status.' };
  }
  if (currentStatus === 'observed_unverified' && nextStatus === 'rectification_recorded' && !hasInspectionRef) {
    return {
      allowed: false,
      reason:
        'Cannot mark rectification_recorded directly from observed_unverified without recording a dated official re-inspection or authority notice reference.',
    };
  }
  return { allowed: true, reason: '' };
}

/**
 * Computes zero-PII public dashboard aggregate counts across catalog and demo disclosures.
 * Explicitly excludes any personal identifiers.
 */
export function buildMarketAggregateMetrics(
  catalogRecords = [],
  demoDisclosures = SYNTHETIC_MARKET_DISCLOSURES
) {
  const byVerificationStatus = {};
  for (const s of VERIFICATION_STATUSES) byVerificationStatus[s] = 0;

  let staleCount = 0;
  let currentVerifiedCount = 0;
  for (const rec of catalogRecords) {
    const st = rec.verificationStatus || 'unverified';
    byVerificationStatus[st] = (byVerificationStatus[st] || 0) + 1;
    if (rec.freshness?.isStale) staleCount += 1;
    if (rec.freshness?.canPresentAsCurrentVerified) currentVerifiedCount += 1;
  }

  const hazardCounts = {
    blocked_exits: 0,
    unsafe_wiring: 0,
    extinguisher_access: 0,
    corrective_followup: 0,
  };
  for (const demo of demoDisclosures) {
    for (const h of demo.hazardFlags || []) {
      if (Object.hasOwn(hazardCounts, h)) hazardCounts[h] += 1;
    }
  }

  return {
    totalCatalogSources: catalogRecords.length,
    currentVerifiedCount,
    staleCount,
    byVerificationStatus,
    demoDisclosureCount: demoDisclosures.length,
    demoHazardCounts: hazardCounts,
    containsPersonalIdentifiers: false,
  };
}

/**
 * Generates an editable summary containing timeline, evidence inventory,
 * dated verified source citations (omitting stale/unavailable sources from verified citations),
 * and non-certification disclaimers.
 */
export function generateMarketFireSummary({
  form = {},
  checkedIds = {},
  checklistItems = [],
  evidenceItems = [],
  timelineEntries = [],
  catalogRecords = [],
  generatedDate = new Date().toISOString().slice(0, 10),
} = {}) {
  const cleanMarket = sanitizePlainText(form.marketLabel || 'Unspecified local market', {
    max: FOLLOWUP_LIMITS.maxMarketLabelLength,
    multiline: false,
  });
  const cleanLocality = sanitizePlainText(form.localityZone || 'Not recorded', {
    max: 120,
    multiline: false,
  });
  const cleanNotes = sanitizePlainText(form.userNotes || '', {
    max: FOLLOWUP_LIMITS.maxNotesLength,
  });

  const verifiedRefs = catalogRecords.filter(
    (r) =>
      r.freshness?.canPresentAsCurrentVerified &&
      (r.jurisdiction?.state === form.state || r.jurisdiction?.state === 'All-India / Central')
  );

  const lines = [
    'LOCAL MARKET FIRE SAFETY OBSERVATION & CORRECTIVE-ACTION SUMMARY',
    'Classification: UNVERIFIED COMMUNITY OBSERVATION (Not an official inspection finding or safety certification)',
    `Prepared Date: ${generatedDate}`,
    `Jurisdiction (State / UT): ${form.state || 'Not selected'}`,
    `Market Name / Wing (Non-Personal): ${cleanMarket || 'Not recorded'}`,
    `Locality / Ward / Sector: ${cleanLocality || 'Not recorded'}`,
    `Market Type: ${MARKET_TYPE_LABELS[form.marketType] || MARKET_TYPE_LABELS.not_selected}`,
    `Primary Hazard Category: ${HAZARD_CATEGORY_LABELS[form.hazardCategory] || HAZARD_CATEGORY_LABELS.not_selected}`,
    `Exits & Corridors: ${EXIT_CONDITION_OPTIONS.includes(form.exitCondition) ? form.exitCondition : 'Not checked'}`,
    `Electrical Wiring & Panels: ${WIRING_CONDITION_OPTIONS.includes(form.wiringCondition) ? form.wiringCondition : 'Not checked'}`,
    `Extinguisher Access: ${EXTINGUISHER_ACCESS_OPTIONS.includes(form.extinguisherAccess) ? form.extinguisherAccess : 'Not checked'}`,
    `Corrective Follow-Up Status: ${CORRECTIVE_FOLLOWUP_LABELS[form.followupStatus] || CORRECTIVE_FOLLOWUP_LABELS.observed_unverified}`,
    `Observed / Notice Date: ${form.observationDate || 'Not recorded'} | Next Follow-Up Date: ${form.followupDate || 'Not recorded'}`,
    '',
    'CHECKLIST PROGRESS:',
    ...checklistItems.map(
      (item) => `- [${checkedIds[item.id] ? 'x' : ' '}] ${item.label}`
    ),
    '',
    'CORRECTIVE-ACTION TIMELINE:',
    ...(timelineEntries.length > 0
      ? timelineEntries.map(
          (entry) =>
            `- ${entry.date || 'Undated'} | ${CORRECTIVE_FOLLOWUP_LABELS[entry.status] || entry.status}: ${sanitizePlainText(entry.note || '', { max: 240, multiline: false })}`
        )
      : ['- No timeline entries recorded yet.']),
    '',
    'LOCAL EVIDENCE INVENTORY (METADATA ONLY — FILES KEPT ON DEVICE):',
    ...(evidenceItems.length > 0
      ? evidenceItems.map(
          (ev, idx) =>
            `- ${idx + 1}. ${ev.fileName} (${ev.mimeType}, ${ev.sizeLabel}, metadataStripped=${ev.metadataStripped ? 'yes' : 'no'})`
        )
      : ['- No local files attached.']),
    '',
    'OBSERVATION NOTES (UNVERIFIED):',
    cleanNotes || '- None entered.',
    '',
    'DATED VERIFIED OFFICIAL SOURCE REFERENCES:',
    ...(verifiedRefs.length > 0
      ? verifiedRefs.map(
          (ref) =>
            `- [${ref.id}] ${ref.title} — ${ref.source.issuingAuthority} | Verified: ${ref.source.lastVerifiedDate}${ref.source.publicationDate ? ` | Published: ${ref.source.publicationDate}` : ' | Publication date: unavailable'} | ${ref.source.url}`
        )
      : ['- No currently verified fresh source matched this state; check State Fire Directorate directly.']),
    '',
    'NEXT STEPS & BOUNDARY NOTICE:',
    '- If active fire, smoke, sparking wires, or locked exits endanger people right now, call 112 or 101 immediately.',
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.nonCertification}`,
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.zeroPii}`,
  ];

  return {
    text: lines.join('\n'),
    verifiedReferenceCount: verifiedRefs.length,
    references: verifiedRefs.map((r) => ({
      id: r.id,
      title: r.title,
      url: r.source.url,
      lastVerifiedDate: r.source.lastVerifiedDate,
      publicationDate: r.source.publicationDate,
    })),
  };
}

/**
 * Validates public zero-PII source correction and classification appeal submissions.
 */
export function validateMarketCorrectionPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, error: 'Payload must be an object.' };
  }

  const submissionKind = SUBMISSION_KINDS.includes(payload.submissionKind)
    ? payload.submissionKind
    : 'source_correction';
  const appealTarget =
    submissionKind === 'classification_appeal' && APPEAL_TARGETS.includes(payload.appealTarget)
      ? payload.appealTarget
      : null;

  if (submissionKind === 'classification_appeal' && !appealTarget) {
    return { valid: false, error: 'Valid appealTarget is required for classification appeals.' };
  }

  const reason = String(payload.reason || '').trim();
  if (!CORRECTION_REASONS.includes(reason)) {
    return { valid: false, error: 'Select a valid correction or appeal reason.' };
  }

  const recordId =
    submissionKind === 'classification_appeal' && !payload.recordId
      ? 'MARKET-CLASSIFICATION'
      : String(payload.recordId || '').trim();

  if (!recordId) {
    return { valid: false, error: 'Referenced recordId is required.' };
  }

  const note = sanitizePlainText(payload.note || '', { max: 800 });
  if (note.length < 10) {
    return { valid: false, error: 'Provide a factual non-personal note of at least 10 characters.' };
  }

  const piiCheck = scanForMarketFireSensitiveInput(`${note} ${payload.suggestedUrl || ''}`);
  if (piiCheck.hasSensitive) {
    return {
      valid: false,
      error: `Personal identifiers or credentials are blocked (${piiCheck.hits.map((h) => h.label).join(', ')}).`,
    };
  }

  let suggestedUrl = null;
  if (payload.suggestedUrl) {
    const urlCheck = normalizeHttpsUrlOrNull(payload.suggestedUrl);
    if (!urlCheck.ok || !urlCheck.url) {
      return { valid: false, error: 'Suggested official URL must be a valid HTTPS link.' };
    }
    suggestedUrl = urlCheck.url;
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

/**
 * Validates maintainer review actions and enforces optimistic concurrency.
 */
export function validateMarketReviewTransition(
  currentReview,
  payload,
  timestampIso = new Date().toISOString()
) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Review payload must be an object.' };
  }

  const action = String(payload.action || '').trim();
  if (!REVIEW_ACTIONS.includes(action)) {
    return { valid: false, error: 'Unsupported review action.' };
  }

  const reason = sanitizePlainText(payload.reason || '', { max: 400 });
  if (reason.length < 5) {
    return { valid: false, error: 'Provide a review rationale (at least 5 characters).' };
  }

  const pii = scanForMarketFireSensitiveInput(reason);
  if (pii.hasSensitive) {
    return { valid: false, error: 'Review rationale must not contain personal identifiers.' };
  }

  const currentRev = Number.isInteger(currentReview?.revision) ? currentReview.revision : 0;
  if (payload.expectedRevision !== undefined && payload.expectedRevision !== currentRev) {
    return {
      valid: false,
      conflict: true,
      error: `Revision mismatch: expected ${payload.expectedRevision}, current is ${currentRev}. Refresh queue and retry.`,
    };
  }

  const statusMap = {
    approve: 'verified',
    correct: 'verified',
    flag_stale: 'unverified',
    flag_conflicting: 'conflicting',
    mark_unavailable: 'unavailable',
    retire: 'retired',
    reopen: 'partial',
  };

  let correctedUrl = currentReview?.correctedUrl;
  if (payload.correctedUrl !== undefined && payload.correctedUrl !== '') {
    const check = normalizeHttpsUrlOrNull(payload.correctedUrl);
    if (!check.ok) {
      return { valid: false, error: 'correctedUrl must be a valid HTTPS URL.' };
    }
    correctedUrl = check.url;
  }

  let correctedLastVerifiedDate = currentReview?.correctedLastVerifiedDate || null;
  if (payload.correctedLastVerifiedDate) {
    const dt = parseStrictIsoDate(payload.correctedLastVerifiedDate);
    const today = toDayUtc(timestampIso);
    if (!dt || dt.getTime() > today.getTime()) {
      return {
        valid: false,
        error: 'correctedLastVerifiedDate must be a valid non-future YYYY-MM-DD date.',
      };
    }
    correctedLastVerifiedDate = payload.correctedLastVerifiedDate;
  } else if (action === 'approve') {
    correctedLastVerifiedDate = timestampIso.slice(0, 10);
  }

  const correctedRequirement = payload.correctedRequirement
    ? sanitizePlainText(payload.correctedRequirement, { max: 800 })
    : currentReview?.correctedRequirement || null;

  const nextOverlay = {
    statusOverride: statusMap[action],
    revision: currentRev + 1,
    correctedUrl: correctedUrl !== undefined ? correctedUrl : undefined,
    correctedRequirement,
    correctedLastVerifiedDate,
    recordVersion: (currentReview?.recordVersion || 1) + (action === 'correct' ? 1 : 0),
    lastAction: action,
    lastReviewedAt: timestampIso,
    lastReason: reason,
    pendingFlag: action === 'flag_stale' || action === 'flag_conflicting',
  };

  return { valid: true, nextOverlay };
}

export function validateMarketCorrectionResolution(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Resolution payload must be an object.' };
  }
  const receiptCode = sanitizePlainText(payload.receiptCode || '', { max: 60, multiline: false });
  const resolution = String(payload.resolution || '').trim();
  const resolutionReason = sanitizePlainText(payload.resolutionReason || '', { max: 400 });

  if (!/^MFS-COR-[A-F0-9]{4}-[A-F0-9]{4}$/.test(receiptCode)) {
    return { valid: false, error: 'Invalid correction receipt code.' };
  }
  if (!CORRECTION_RESOLUTIONS.includes(resolution)) {
    return { valid: false, error: 'Invalid resolution decision.' };
  }
  if (resolutionReason.length < 5) {
    return { valid: false, error: 'Provide a brief resolution rationale.' };
  }
  const pii = scanForMarketFireSensitiveInput(resolutionReason);
  if (pii.hasSensitive) {
    return { valid: false, error: 'Resolution rationale must not include personal data.' };
  }
  return {
    valid: true,
    sanitized: { receiptCode, resolution, resolutionReason },
  };
}

export function computeMarketRecordDiff(before = {}, after = {}) {
  const fields = [
    'statusOverride',
    'correctedUrl',
    'correctedRequirement',
    'correctedLastVerifiedDate',
    'recordVersion',
    'pendingFlag',
  ];
  const changes = [];
  for (const field of fields) {
    const prevVal = before[field] ?? null;
    const nextVal = after[field] ?? null;
    if (prevVal !== nextVal) {
      changes.push({ field, before: prevVal, after: nextVal });
    }
  }
  return changes;
}

/**
 * Client-side RBAC enforcement guards wired to shared accessControl.js permissions.
 */
export function requireMarketFireReviewAccess(actor) {
  requirePermission('marketFireSafety.review', actor);
}

export function requireMarketFireAuditAccess(actor) {
  requirePermission('marketFireSafety.audit', actor);
}

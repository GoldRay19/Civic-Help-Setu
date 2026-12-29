/**
 * @file engine.js
 * @description Pure domain engine for the Public Government College Anti-Ragging
 * Complaint Process and Support Referral Navigator (#5235).
 *
 * Responsibilities:
 *  - Record validation, duplicate detection, and date-boundary freshness checks
 *  - Relationship graph & chronological version-history resolution (without erasing history)
 *  - Plain-language + official-term search, 6-facet combined filtering, deterministic sorting,
 *    result counts, and per-result match explanations
 *  - Safety-first triage & incomplete-record cross-jurisdiction fallback routing
 *  - PII / sensitive incident narrative detection and redaction
 *  - Official date vs user-entered reminder separation
 *  - Zero-PII correction submission validation and RBAC-scoped maintainer review transitions
 *  - Editable summary & formula-safe CSV export helpers
 */

import {
  ANTI_RAGGING_CATALOG_VERSION,
  FRESHNESS_THRESHOLDS_DAYS,
  NON_GOVERNMENT_PORTAL_NOTICE,
  NO_INCIDENT_PUBLISHING_NOTICE,
  RECORD_STATUSES,
  canTransitionRecordStatus,
  isValidIsoCalendarDate,
  validateAntiRaggingRecord,
} from './schema.js';
import {
  INITIAL_ANTI_RAGGING_RECORDS,
  PLAIN_LANGUAGE_SYNONYMS,
} from './catalog.js';
import { inspectStringForPII } from '../../services/piiLeakageGuardService.js';
import { getCurrentActor } from '../../services/accessControl.js';
import {
  assertAntiRaggingAuditPermission,
  assertAntiRaggingReviewPermission,
} from '../../services/governmentCollegeAntiRaggingGovernanceService.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const DAY_MS = 86_400_000;

export const CORRECTION_REASONS = Object.freeze([
  'missing_contact',
  'stale_contact',
  'broken_url',
  'conflicting_notice',
  'wrong_jurisdiction',
  'superseded_circular',
  'accessibility_issue',
]);

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'amend',
  'mark_stale',
  'flag_conflict',
  'mark_incomplete',
  'supersede',
  'mark_unavailable',
  'retire',
  'reopen',
]);

const ACTION_TO_STATUS = Object.freeze({
  approve: 'verified',
  amend: 'amended',
  mark_stale: 'stale',
  flag_conflict: 'conflicting',
  mark_incomplete: 'incomplete',
  supersede: 'superseded',
  mark_unavailable: 'unavailable',
  retire: 'retired',
  reopen: 'verified',
});

const SENSITIVE_NARRATIVE_PATTERNS = Object.freeze([
  { id: 'JWT_TOKEN', label: 'auth token', regex: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'PASSWORD_OR_OTP', label: 'password/OTP/PIN', regex: /\b(?:password|passwd|pwd|passcode|otp|mpin|pin)\s*[:=\-#]?\s*\S+/gi },
  { id: 'UPI_OR_IFSC', label: 'UPI/IFSC credential', regex: /\b(?:[A-Z]{4}0[A-Z0-9]{6}|[A-Za-z0-9._-]{2,}@(?:okicici|okhdfcbank|oksbi|ybl|paytm|upi))\b/gi },
  { id: 'BANK_ACCOUNT', label: 'bank account number', regex: /\b(?:a\/c|account(?:\s*no\.?|\s*number)?|bank|card)\s*[:=#]?\s*\d{9,18}\b/gi },
  { id: 'EMAIL_ADDRESS', label: 'personal email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { id: 'PHONE_NUMBER', label: 'mobile phone number', regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g },
  { id: 'AADHAAR_ID', label: '12-digit ID / Aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'PAN_ID', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  {
    id: 'STUDENT_ROLL_OR_ROOM',
    label: 'student roll/hostel room identifier',
    regex: /\b(?:roll\s*no\.?|enrolment\s*no\.?|registration\s*no\.?|room\s*no\.?|hostel\s*room)\s*[:=#-]?\s*[A-Za-z0-9/-]{2,}/gi,
  },
  {
    id: 'NAMED_INDIVIDUAL_ALLEGATION',
    label: 'named individual allegation',
    regex: /\b(?:accused|senior|warden|victim|student|complainant|perpetrator)\s+(?:named|is|was)?\s*[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?\b/g,
  },
]);

export function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').trim().toLowerCase();
}

export function parseUtcDate(isoDate) {
  if (!isValidIsoCalendarDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIsoDateString(input) {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return input.toISOString().slice(0, 10);
  }
  if (typeof input === 'string' && isValidIsoCalendarDate(input)) {
    return input.trim();
  }
  return null;
}

export function diffDaysUtc(fromIso, toIso) {
  const from = parseUtcDate(fromIso);
  const to = parseUtcDate(toIso);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/**
 * Scans arbitrary nested data for personal identifiers, credentials,
 * or sensitive incident details (accused names, room numbers, roll numbers).
 */
export function detectAntiRaggingPii(input) {
  const strings = [];
  const stack = [{ val: input, depth: 0 }];
  while (stack.length) {
    const { val, depth } = stack.pop();
    if (depth > 8 || val === null || val === undefined) continue;
    if (typeof val === 'string') {
      if (val.trim()) strings.push(val);
    } else if (Array.isArray(val)) {
      for (const item of val) stack.push({ val: item, depth: depth + 1 });
    } else if (typeof val === 'object') {
      for (const v of Object.values(val)) stack.push({ val: v, depth: depth + 1 });
    }
  }

  const matches = [];
  const seen = new Set();

  for (const text of strings) {
    const base = inspectStringForPII(text);
    if (!base.clean) {
      for (const v of base.violations) {
        if (!seen.has(v.type)) {
          seen.add(v.type);
          matches.push({ id: v.type, label: v.type.toLowerCase().replace(/_/g, ' ') });
        }
      }
    }

    for (const rule of SENSITIVE_NARRATIVE_PATTERNS) {
      rule.regex.lastIndex = 0;
      if (rule.regex.test(text) && !seen.has(rule.id)) {
        seen.add(rule.id);
        matches.push({ id: rule.id, label: rule.label });
      }
      rule.regex.lastIndex = 0;
    }
  }

  return {
    hasSensitiveData: matches.length > 0,
    matches,
  };
}

export function redactAntiRaggingText(input, maxLength = 800) {
  if (input === null || input === undefined) return '';
  let text = sanitizePlainText(String(input), { max: maxLength * 2 });
  for (const rule of SENSITIVE_NARRATIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    text = text.replace(rule.regex, `[REDACTED_${rule.id}]`);
    rule.regex.lastIndex = 0;
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Evaluates source freshness and verification reliability against `referenceDate`.
 */
export function evaluateRecordFreshness(record, referenceDate = new Date()) {
  const refIso = toIsoDateString(referenceDate) || new Date().toISOString().slice(0, 10);
  const maxAgeDays = FRESHNESS_THRESHOLDS_DAYS[record?.recordType] ?? 180;

  if (!record || typeof record !== 'object') {
    return {
      freshnessState: 'invalid',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Missing record object.',
    };
  }

  if (record.contentLayer === 'unverified_observation') {
    return {
      freshnessState: 'unverified',
      ageDays: null,
      maxAgeDays,
      isStale: false,
      canPresentAsCurrentVerified: false,
      reason: 'Unverified community observation separated from official verified records.',
    };
  }

  if (!record.lastVerifiedDate) {
    return {
      freshnessState: 'unverified',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is missing.',
    };
  }

  if (!isValidIsoCalendarDate(record.lastVerifiedDate)) {
    return {
      freshnessState: 'invalid',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is not a valid calendar date.',
    };
  }

  const ageDays = diffDaysUtc(record.lastVerifiedDate, refIso);
  if (ageDays === null) {
    return {
      freshnessState: 'invalid',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Unable to compute date difference.',
    };
  }

  if (ageDays < 0) {
    return {
      freshnessState: 'future_dated',
      ageDays,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is in the future relative to the reference date.',
    };
  }

  const ageExceeded = ageDays > maxAgeDays;
  const blockedStatus = ['stale', 'conflicting', 'incomplete', 'superseded', 'unavailable', 'retired'].includes(
    record.status
  );

  if (record.status === 'unavailable' || record.status === 'retired' || record.status === 'superseded') {
    return {
      freshnessState: record.status,
      ageDays,
      maxAgeDays,
      isStale: ageExceeded,
      canPresentAsCurrentVerified: false,
      reason: `Record status is "${record.status}".`,
    };
  }

  if (ageExceeded || record.status === 'stale') {
    return {
      freshnessState: 'stale',
      ageDays,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: `Verification age (${ageDays} days) exceeds ${maxAgeDays}-day review cadence.`,
    };
  }

  return {
    freshnessState: 'current',
    ageDays,
    maxAgeDays,
    isStale: false,
    canPresentAsCurrentVerified: !blockedStatus && Boolean(safeHttpUrl(record.sourceUrl)),
    reason: blockedStatus
      ? `Current check date (${ageDays}d) with "${record.status}" flag.`
      : `Verified within ${maxAgeDays}-day cadence (${ageDays} days ago).`,
  };
}

/**
 * Ingests records, validates fields/dates/relationships, detects duplicate IDs and
 * duplicate canonical source fingerprints, and attaches freshness metadata.
 */
export function ingestAntiRaggingCatalog(records = INITIAL_ANTI_RAGGING_RECORDS, referenceDate = new Date()) {
  const valid = [];
  const rejected = [];
  const duplicates = [];
  const seenIds = new Set();
  const seenFingerprints = new Set();
  const allIds = new Set(
    Array.isArray(records) ? records.filter((r) => r && typeof r.id === 'string').map((r) => r.id) : []
  );

  for (const raw of Array.isArray(records) ? records : []) {
    const check = validateAntiRaggingRecord(raw, allIds);
    if (!check.valid) {
      rejected.push({ id: raw?.id || null, errors: check.errors });
      continue;
    }

    if (seenIds.has(raw.id)) {
      duplicates.push({ id: raw.id, reason: 'Duplicate record ID' });
      continue;
    }

    const canonicalUrl = raw.sourceUrl ? normalizeText(raw.sourceUrl).replace(/\/+$/, '') : 'none';
    const fingerprint = [
      normalizeText(raw.responsibleAuthority),
      canonicalUrl,
      normalizeText(raw.jurisdiction?.stateCode),
      normalizeText(raw.recordType),
      normalizeText(raw.publicationDate || 'null'),
    ].join('|');

    if (raw.sourceUrl && seenFingerprints.has(fingerprint)) {
      duplicates.push({ id: raw.id, reason: 'Duplicate authority + sourceUrl + state + recordType' });
      continue;
    }

    seenIds.add(raw.id);
    if (raw.sourceUrl) seenFingerprints.add(fingerprint);

    const freshness = evaluateRecordFreshness(raw, referenceDate);
    const effectiveStatus =
      freshness.freshnessState === 'stale' && raw.status === 'verified' ? 'stale' : raw.status;

    valid.push({
      ...raw,
      effectiveStatus,
      freshness,
      versionHistory: Array.isArray(raw.versionHistory)
        ? [...raw.versionHistory].sort((a, b) => a.version - b.version)
        : [],
    });
  }

  return {
    catalogVersion: ANTI_RAGGING_CATALOG_VERSION,
    records: valid,
    rejected,
    duplicates,
  };
}

/**
 * Resolves typed relationships (inbound & outbound) and full chronological
 * version history without erasing superseded or historical entries.
 */
export function resolveRecordRelationships(record, catalog = []) {
  if (!record || !Array.isArray(catalog)) {
    return { outgoing: [], incoming: [], timeline: [] };
  }
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const outgoing = (record.relationships || []).map((rel) => ({
    ...rel,
    targetTitle: byId.get(rel.targetId)?.title || rel.targetId,
    targetStatus: byId.get(rel.targetId)?.effectiveStatus || byId.get(rel.targetId)?.status || 'unknown',
  }));

  const incoming = [];
  for (const other of catalog) {
    if (other.id === record.id) continue;
    for (const rel of other.relationships || []) {
      if (rel.targetId === record.id) {
        incoming.push({
          type: rel.type,
          sourceId: other.id,
          sourceTitle: other.title,
          sourceStatus: other.effectiveStatus || other.status,
          note: rel.note || '',
        });
      }
    }
  }

  const timeline = [...(record.versionHistory || [])].sort((a, b) => {
    if (a.effectiveDate !== b.effectiveDate) {
      return String(a.effectiveDate).localeCompare(String(b.effectiveDate));
    }
    return a.version - b.version;
  });

  return { outgoing, incoming, timeline };
}

function expandSearchTerms(query) {
  const normalized = normalizeText(query);
  if (!normalized) return { rawTerms: [], expandedSynonyms: [] };
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const synonymMatches = [];

  for (const [officialKey, aliases] of Object.entries(PLAIN_LANGUAGE_SYNONYMS)) {
    const keyMatches = normalized.includes(officialKey) || tokens.some((t) => officialKey.includes(t));
    const aliasHit = aliases.find((alias) => normalized.includes(alias) || tokens.includes(alias));
    if (keyMatches || aliasHit) {
      synonymMatches.push({
        matchedTerm: aliasHit || officialKey,
        expandedTo: [officialKey, ...aliases],
      });
    }
  }

  return {
    rawTerms: tokens,
    expandedSynonyms: synonymMatches,
  };
}

/**
 * Searches and filters records across plain-language & official terms, 6 facets
 * (jurisdiction/state, locality, authority, date, recordType, status), deterministic
 * sorting, result counts, and match explanations.
 */
export function searchAndFilterAntiRaggingRecords(
  records = INITIAL_ANTI_RAGGING_RECORDS,
  filters = {},
  referenceDate = new Date()
) {
  const {
    query = '',
    jurisdiction = 'ALL',
    stateCode = 'ALL',
    locality = 'ALL',
    authority = 'ALL',
    dateFrom = '',
    dateTo = '',
    recordType = 'ALL',
    status = 'ALL',
    includeUnverifiedObservations = true,
    sortBy = 'priority',
  } = filters || {};

  const ingested = ingestAntiRaggingCatalog(records, referenceDate);
  const { rawTerms, expandedSynonyms } = expandSearchTerms(query);
  const normLocality = normalizeText(locality);
  const normAuthority = normalizeText(authority);

  const matched = [];
  for (const rec of ingested.records) {
    if (!includeUnverifiedObservations && rec.contentLayer === 'unverified_observation') {
      continue;
    }

    const matchReasons = [];

    if (jurisdiction !== 'ALL' && rec.jurisdiction?.tier !== jurisdiction) continue;
    if (jurisdiction !== 'ALL') {
      matchReasons.push(`Jurisdiction tier: ${rec.jurisdiction.tier}`);
    }

    if (stateCode !== 'ALL') {
      const recState = rec.jurisdiction?.stateCode;
      if (recState !== stateCode && recState !== 'IN') continue;
      matchReasons.push(
        recState === 'IN' ? `National applicability for ${stateCode}` : `State/UT match: ${recState}`
      );
    }

    if (locality !== 'ALL' && normLocality) {
      const recLoc = normalizeText(rec.jurisdiction?.locality);
      if (!recLoc.includes(normLocality)) continue;
      matchReasons.push(`Locality match: ${rec.jurisdiction.locality}`);
    }

    if (authority !== 'ALL' && normAuthority) {
      const authType = normalizeText(rec.authorityType);
      const authName = normalizeText(rec.responsibleAuthority);
      if (authType !== normAuthority && !authName.includes(normAuthority)) continue;
      matchReasons.push(`Authority match: ${rec.responsibleAuthority}`);
    }

    const dateRef = rec.lastVerifiedDate || rec.publicationDate || '';
    if (dateFrom && isValidIsoCalendarDate(dateFrom)) {
      if (!dateRef || dateRef < dateFrom) continue;
      matchReasons.push(`Verified on/after ${dateFrom}`);
    }
    if (dateTo && isValidIsoCalendarDate(dateTo)) {
      if (!dateRef || dateRef > dateTo) continue;
      matchReasons.push(`Verified on/before ${dateTo}`);
    }

    if (recordType !== 'ALL' && rec.recordType !== recordType) continue;
    if (recordType !== 'ALL') {
      matchReasons.push(`Record type: ${recordType.replace(/_/g, ' ')}`);
    }

    const effectiveStatus = rec.effectiveStatus || rec.status;
    if (status !== 'ALL' && effectiveStatus !== status) continue;
    if (status !== 'ALL') {
      matchReasons.push(`Status: ${effectiveStatus}`);
    }

    if (rawTerms.length > 0) {
      const searchable = normalizeText(
        [
          rec.title,
          rec.summary,
          rec.responsibleAuthority,
          rec.jurisdiction?.locality,
          rec.jurisdiction?.stateCode,
          rec.plainLanguageNotes,
          ...(rec.tags || []),
        ].join(' ')
      );

      const directHits = rawTerms.filter((term) => searchable.includes(term));
      let synonymHits = [];
      for (const syn of expandedSynonyms) {
        if (syn.expandedTo.some((term) => searchable.includes(normalizeText(term)))) {
          synonymHits.push(syn.matchedTerm);
        }
      }

      if (directHits.length === 0 && synonymHits.length === 0) continue;

      if (directHits.length > 0) {
        matchReasons.push(`Direct keyword match: "${directHits.join('", "')}"`);
      }
      if (synonymHits.length > 0) {
        matchReasons.push(`Plain-language term match: "${[...new Set(synonymHits)].join('", "')}"`);
      }
    }

    if (matchReasons.length === 0) {
      matchReasons.push(
        rec.isEmergencyPriority
          ? 'Priority safety/helpline channel'
          : `Catalogued ${rec.jurisdiction.tier} record`
      );
    }

    matched.push({
      ...rec,
      matchReasons,
    });
  }

  matched.sort((a, b) => {
    if (sortBy === 'newest_verified') {
      const d = String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
      return d !== 0 ? d : a.id.localeCompare(b.id);
    }
    if (sortBy === 'oldest_verified') {
      const d = String(a.lastVerifiedDate || '').localeCompare(String(b.lastVerifiedDate || ''));
      return d !== 0 ? d : a.id.localeCompare(b.id);
    }
    if (sortBy === 'title_asc') {
      const t = a.title.localeCompare(b.title);
      return t !== 0 ? t : a.id.localeCompare(b.id);
    }
    // Deterministic 'priority' sort: emergency channels first, official verified before unverified observations, then newest verified, then id
    const emergDiff = Number(Boolean(b.isEmergencyPriority)) - Number(Boolean(a.isEmergencyPriority));
    if (emergDiff !== 0) return emergDiff;
    const layerRank = (layer) => (layer === 'official_verified' ? 0 : layer === 'explanatory_guidance' ? 1 : 2);
    const lDiff = layerRank(a.contentLayer) - layerRank(b.contentLayer);
    if (lDiff !== 0) return lDiff;
    const vDiff = String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
    return vDiff !== 0 ? vDiff : a.id.localeCompare(b.id);
  });

  const localities = [...new Set(ingested.records.map((r) => r.jurisdiction?.locality).filter(Boolean))].sort();
  const authorities = [...new Set(ingested.records.map((r) => r.authorityType).filter(Boolean))].sort();

  return {
    items: matched,
    totalCount: ingested.records.length,
    filteredCount: matched.length,
    conflictCount: ingested.records.filter((r) => (r.effectiveStatus || r.status) === 'conflicting').length,
    incompleteCount: ingested.records.filter((r) => (r.effectiveStatus || r.status) === 'incomplete' || (r.missingFields || []).length > 0).length,
    staleCount: ingested.records.filter((r) => (r.effectiveStatus || r.status) === 'stale').length,
    facets: {
      localities,
      authorities,
    },
    rejected: ingested.rejected,
    duplicates: ingested.duplicates,
  };
}

/**
 * Classifies immediate emergency safety vs institutional complaint route and
 * resolves fallback channels when an institutional record is incomplete/stale/unavailable.
 */
export function evaluateSafetyAndChannelRouting({
  immediateDanger = false,
  medicalEmergency = false,
  unlawfulConfinement = false,
  activeThreat = false,
  stateCode = 'IN',
  institutionRecord = null,
  catalog = INITIAL_ANTI_RAGGING_RECORDS,
} = {}) {
  const urgentSafetyNeeded = Boolean(
    immediateDanger || medicalEmergency || unlawfulConfinement || activeThreat
  );

  const fallbackChannels = catalog.filter((rec) => {
    if (rec.id === 'erss-112-emergency-dispatch' || rec.id === 'ugc-national-helpline-1800' || rec.id === 'ugc-esamadhaan-escalation') {
      return true;
    }
    return stateCode !== 'ALL' && stateCode !== 'IN' && rec.jurisdiction?.stateCode === stateCode && rec.jurisdiction?.tier === 'state';
  });

  const institutionNeedsFallback =
    !institutionRecord ||
    ['incomplete', 'stale', 'unavailable', 'conflicting'].includes(
      institutionRecord.effectiveStatus || institutionRecord.status
    ) ||
    (Array.isArray(institutionRecord.missingFields) && institutionRecord.missingFields.length > 0);

  return {
    urgentSafetyNeeded,
    primaryPathway: urgentSafetyNeeded ? 'immediate_emergency_safety' : 'institutional_and_helpline_process',
    headline: urgentSafetyNeeded
      ? 'Immediate Physical Safety First — Call 112 / 108 Now'
      : 'Proceed via Official Anti-Ragging Helpline & Institution Committee',
    plainLanguageAction: urgentSafetyNeeded
      ? 'Move to a safe supervised area immediately, call 112 (Police/Emergency) and 108/102 if injured, and contact a trusted family member. Do NOT wait for college committee office hours.'
      : 'Use the 24x7 National Anti-Ragging Helpline (1800-180-5522) and submit a written complaint to your Government College Anti-Ragging Committee with your chosen confidentiality preference.',
    institutionNeedsFallback,
    fallbackReason: institutionNeedsFallback
      ? 'Selected institution record has missing direct contacts, stale verification, or unavailable status — national and state fallback channels are shown.'
      : null,
    recommendedChannelIds: fallbackChannels.map((c) => c.id),
    fallbackChannels,
    isOfficialSubmission: false,
  };
}

/**
 * Creates a user-entered personal follow-up reminder, explicitly marked as
 * `user_entered_reminder` (never an official regulatory deadline).
 */
export function createUserReminder({ title, dueDate, note = '' } = {}) {
  const cleanTitle = sanitizePlainText(String(title || ''), { max: 140, multiline: false });
  const cleanNote = sanitizePlainText(String(note || ''), { max: 240, multiline: false });
  const errors = [];

  if (cleanTitle.length < 3) {
    errors.push('Reminder title must be at least 3 characters.');
  }
  if (!isValidIsoCalendarDate(dueDate)) {
    errors.push('Reminder date must be a valid YYYY-MM-DD calendar date.');
  }
  const pii = detectAntiRaggingPii([cleanTitle, cleanNote]);
  if (pii.hasSensitiveData) {
    errors.push(
      `Remove personal or sensitive details from reminders (${pii.matches.map((m) => m.label).join(', ')}).`
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    reminder: {
      id: `rem-${dueDate}-${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
      title: cleanTitle,
      dueDate: dueDate.trim(),
      note: cleanNote,
      dateOrigin: 'user_entered_reminder',
      isOfficialDate: false,
      sourceLabel: 'User-Entered Personal Reminder (Local Device Only)',
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Validates a zero-PII public correction / stale-contact / discrepancy report.
 */
export function validateCorrectionReportPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  if (body.consent !== true) {
    errors.push('Explicit zero-PII confirmation (consent: true) is required.');
  }

  const recordId = sanitizePlainText(String(body.recordId || ''), { max: 100, multiline: false });
  if (!recordId) {
    errors.push('recordId is required.');
  }

  const reason = sanitizePlainText(String(body.reason || ''), { max: 60, multiline: false });
  if (!CORRECTION_REASONS.includes(reason)) {
    errors.push(`reason must be one of: ${CORRECTION_REASONS.join(', ')}.`);
  }

  const note = sanitizePlainText(String(body.note || ''), { max: 500, multiline: true });
  if (note.length < 10) {
    errors.push('note must describe the directory discrepancy in at least 10 characters without personal data.');
  }

  let suggestedUrl = null;
  if (body.suggestedUrl !== undefined && body.suggestedUrl !== null && String(body.suggestedUrl).trim() !== '') {
    const safe = safeHttpUrl(String(body.suggestedUrl).trim());
    if (!safe || !safe.startsWith('https://')) {
      errors.push('suggestedUrl must be a valid HTTPS URL.');
    } else {
      suggestedUrl = safe;
    }
  }

  const pii = detectAntiRaggingPii([recordId, note, body.localityHint || '', body.institutionName || '']);
  if (pii.hasSensitiveData) {
    errors.push(
      `Personal or incident-identifying details rejected (${pii.matches.map((m) => m.label).join(', ')}). Never include names, Aadhaar, phone numbers, emails, room numbers, or incident narratives.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      recordId,
      reason,
      note,
      suggestedUrl,
      jurisdictionState: sanitizePlainText(String(body.jurisdictionState || 'IN'), { max: 20, multiline: false }),
    },
  };
}

/**
 * Computes field-level diff for immutable audit log entries.
 */
export function computeRecordDiff(before = {}, after = {}) {
  const fields = ['title', 'sourceUrl', 'publicationDate', 'lastVerifiedDate', 'status', 'maintainerNotes'];
  const changes = {};
  for (const field of fields) {
    if (before[field] !== after[field]) {
      changes[field] = { from: before[field] ?? null, to: after[field] ?? null };
    }
  }
  return changes;
}

/**
 * Validates maintainer review transition (optimistic concurrency + jurisdiction + RBAC).
 */
export function validateReviewTransition({
  record,
  currentReview = null,
  action,
  reason = '',
  expectedRevision,
  isJurisdictionAllowed = true,
  patch = {},
  referenceDate = new Date(),
  actor,
} = {}) {
  const resolvedActor = actor === undefined ? getCurrentActor() : actor;
  if (resolvedActor !== null) {
    assertAntiRaggingReviewPermission(resolvedActor);
  }

  if (!record) {
    return { valid: false, status: 404, errors: ['Referenced catalog record not found.'] };
  }
  if (!isJurisdictionAllowed) {
    return { valid: false, status: 403, errors: ['Jurisdiction scope does not permit modifying this record.'] };
  }
  if (!REVIEW_ACTIONS.includes(action)) {
    return { valid: false, status: 400, errors: [`action must be one of: ${REVIEW_ACTIONS.join(', ')}.`] };
  }

  const currentRevision = currentReview?.revision ?? 0;
  if (expectedRevision !== undefined && Number(expectedRevision) !== currentRevision) {
    return {
      valid: false,
      status: 409,
      errors: [`Revision conflict: expected ${expectedRevision}, current revision is ${currentRevision}.`],
    };
  }

  const cleanReason = sanitizePlainText(String(reason || ''), { max: 300, multiline: false });
  if (cleanReason.length < 6) {
    return { valid: false, status: 400, errors: ['Reviewer rationale (minimum 6 characters) is required.'] };
  }
  const pii = detectAntiRaggingPii([cleanReason, patch]);
  if (pii.hasSensitiveData) {
    return { valid: false, status: 400, errors: ['Reviewer notes must not contain personal identifiers.'] };
  }

  const prevStatus = currentReview?.status || record.status;
  const nextStatus = ACTION_TO_STATUS[action];
  if (!RECORD_STATUSES.includes(nextStatus) || !canTransitionRecordStatus(prevStatus, nextStatus)) {
    return {
      valid: false,
      status: 409,
      errors: [`Cannot transition record status from "${prevStatus}" to "${nextStatus}".`],
    };
  }

  const refIso = toIsoDateString(referenceDate) || new Date().toISOString().slice(0, 10);
  const nextUrl =
    patch.sourceUrl !== undefined
      ? patch.sourceUrl === null
        ? null
        : safeHttpUrl(patch.sourceUrl)
      : currentReview?.sourceUrl ?? record.sourceUrl;
  if (patch.sourceUrl !== undefined && patch.sourceUrl !== null && (!nextUrl || !nextUrl.startsWith('https://'))) {
    return { valid: false, status: 400, errors: ['Updated sourceUrl must be null or a valid HTTPS URL.'] };
  }

  const nextRecord = {
    ...record,
    ...(currentReview || {}),
    title: patch.title ? sanitizePlainText(patch.title, { max: 200, multiline: false }) : currentReview?.title || record.title,
    sourceUrl: nextUrl,
    publicationDate:
      patch.publicationDate !== undefined
        ? patch.publicationDate
        : currentReview?.publicationDate ?? record.publicationDate,
    lastVerifiedDate:
      action === 'approve' || action === 'amend' || action === 'reopen'
        ? patch.lastVerifiedDate || refIso
        : currentReview?.lastVerifiedDate || record.lastVerifiedDate,
    status: nextStatus,
    maintainerNotes:
      patch.maintainerNotes !== undefined
        ? sanitizePlainText(patch.maintainerNotes, { max: 400, multiline: true })
        : currentReview?.maintainerNotes || '',
  };

  const beforeState = { ...record, ...(currentReview || {}) };
  const changes = computeRecordDiff(beforeState, nextRecord);

  return {
    valid: true,
    status: 200,
    prevStatus,
    nextStatus,
    nextRevision: currentRevision + 1,
    cleanReason,
    nextRecord,
    changes,
  };
}

/**
 * Generates an editable redacted preparation summary for private local download/print.
 */
export function buildEditablePreparationSummary({
  roleLabel = 'Affected Student',
  stateCode = 'ALL',
  workflowStateLabel = 'In Preparation',
  confidentialityTitle = 'Confidential / Identity-Protected Institutional Complaint',
  selectedRecordTitle = 'National Anti-Ragging Helpline (1800-180-5522)',
  selectedRecordUrl = 'https://www.antiragging.in/',
  checkedLabels = [],
  userReminders = [],
  evidenceInventory = [],
  privateNotes = '',
} = {}) {
  const safeNotes = redactAntiRaggingText(privateNotes, 600);
  const lines = [
    'PUBLIC GOVERNMENT COLLEGE ANTI-RAGGING PREPARATION SUMMARY (PRIVATE — LOCAL ONLY)',
    `Notice: ${NON_GOVERNMENT_PORTAL_NOTICE}`,
    `Privacy Rule: ${NO_INCIDENT_PUBLISHING_NOTICE}`,
    '',
    `Intended User Role: ${sanitizePlainText(roleLabel, { max: 80, multiline: false })}`,
    `Selected State / Jurisdiction: ${sanitizePlainText(stateCode, { max: 20, multiline: false })}`,
    `Current Workflow Stage: ${sanitizePlainText(workflowStateLabel, { max: 80, multiline: false })}`,
    `Confidentiality Preference Reviewed: ${sanitizePlainText(confidentialityTitle, { max: 120, multiline: false })}`,
    `Official Channel Selected: ${sanitizePlainText(selectedRecordTitle, { max: 140, multiline: false })}`,
    `Official Source URL: ${safeHttpUrl(selectedRecordUrl) || 'Unavailable — verify on official portal'}`,
    '',
    'Checklist Steps Reviewed:',
    ...(checkedLabels.length
      ? checkedLabels.map((label, idx) => `  ${idx + 1}. [x] ${sanitizePlainText(label, { max: 160, multiline: false })}`)
      : ['  - No checklist steps marked yet.']),
    '',
    'Evidence Files Checked Locally (Metadata Only — Raw Files Not Stored):',
    ...(evidenceInventory.length
      ? evidenceInventory.map(
          (item) =>
            `  - ${sanitizePlainText(item.name, { max: 80, multiline: false })} (${item.mimeType}, ${item.sizeLabel}, sha256:${String(item.sha256 || '').slice(0, 12)})`
        )
      : ['  - No local attachments prepared.']),
    '',
    'Personal Follow-Up Reminders (User-Entered — NOT Official Deadlines):',
    ...(userReminders.length
      ? userReminders.map(
          (r) =>
            `  - ${r.dueDate}: ${sanitizePlainText(r.title, { max: 100, multiline: false })} [User-Entered Local Reminder]`
        )
      : ['  - No personal reminders set.']),
    '',
    'Redacted Private Notes (Keep Off Public Forums):',
    safeNotes || '[None entered]',
  ];

  return lines.join('\n');
}

export function csvCell(value) {
  const safe = String(value ?? '').replace(/^[=+@-]/, "'$&");
  return `"${safe.replace(/"/g, '""')}"`;
}

export function assertAuditAccess(actor = getCurrentActor()) {
  return assertAntiRaggingAuditPermission(actor);
}

export function exportRecordsCsv(records = []) {
  const headers = [
    'id',
    'title',
    'jurisdictionTier',
    'stateCode',
    'locality',
    'responsibleAuthority',
    'contentLayer',
    'status',
    'sourceUrl',
    'publicationDate',
    'lastVerifiedDate',
  ];
  const rows = records.map((r) =>
    [
      r.id,
      r.title,
      r.jurisdiction?.tier,
      r.jurisdiction?.stateCode,
      r.jurisdiction?.locality,
      r.responsibleAuthority,
      r.contentLayer,
      r.effectiveStatus || r.status,
      r.sourceUrl || '',
      r.publicationDate || 'Not stated',
      r.lastVerifiedDate || '',
    ]
      .map(csvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

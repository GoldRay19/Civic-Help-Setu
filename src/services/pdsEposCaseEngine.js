/**
 * Pure, Node-ESM-safe domain engine for the Public Distribution System (PDS)
 * ePoS Transaction Failure and Ration Denial Case Builder (#4307).
 *
 * Shared between the React workspace and the Vercel serverless API handler.
 * All relative imports carry explicit `.js` extensions for Node ESM compatibility.
 */

import {
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CASE_ISSUE_LABELS,
  CASE_ISSUE_TYPES,
  CORRECTION_REASONS,
  EVIDENCE_POLICY,
  FALLBACK_OFFERED_LABELS,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  PDS_EPOS_SCHEMA_VERSION,
  PDS_PROCESS_ACTOR_LABELS,
  PDS_PROCESS_ACTORS,
  PDS_PROCESS_EVENT_LIMITS,
  PDS_PROCESS_STAGE_LABELS,
  PDS_PROCESS_STAGES,
  PORTABILITY_SCOPE_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  REVIEW_ACTIONS,
  SORT_OPTIONS,
  VERIFICATION_STATUSES,
  AUTH_FAILURE_MODE_LABELS,
  CARD_CATEGORY_LABELS,
} from '../constants/pdsEposCase.js';
import { PDS_EPOS_SOURCE_CATALOG } from '../data/pdsEposSourceCatalog.js';
import { sanitizePlainText, safeHttpUrl } from '../utils/safeContent.js';

const RECORD_ID_REGEX = /^PDS-[A-Z0-9]{2,6}-[A-Z0-9]{2,8}-\d{3}$/;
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
  { type: 'aadhaar', label: '12-digit number (possible Aadhaar / ID)', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { type: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { type: 'phone', label: 'Indian mobile number', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { type: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi },
  { type: 'bank_account', label: 'Long numeric sequence (possible bank/card/ration ID)', regex: /\b\d{9,18}\b/g },
  { type: 'upi', label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,}@(ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|ibl|axl)\b/gi },
  { type: 'otp_or_password', label: 'OTP / password / PIN mention with value', regex: /\b(?:otp|password|pin|cvv)\b(?:\s*(?:is|:|=|-)\s*\S{3,}|\s+\d{3,})/gi },
]);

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
 * Validates a manually entered case-history event. Event chronology is user
 * reported and never treated as a confirmed authority action or filing receipt.
 */
export function validatePdsProcessEvent(input, { existingEvents = [], referenceDate = new Date() } = {}) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Timeline entry must be an object.'] };
  }
  if (!PDS_PROCESS_STAGES.includes(input.stage)) {
    errors.push('Choose a supported process stage.');
  }
  if (!PDS_PROCESS_ACTORS.includes(input.actor)) {
    errors.push('Choose a supported actor category. Do not enter a person’s name.');
  }
  const eventDate = parseIsoDateStrict(input.date);
  if (!eventDate) {
    errors.push('Enter a valid event date.');
  } else {
    const now = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
    if (!Number.isFinite(now.getTime())) {
      errors.push('Unable to validate the event date because the reference date is unavailable.');
    } else {
      const todayIndia = new Date(now.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
      if (input.date > todayIndia) errors.push('Event date cannot be in the future.');
    }
  }
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (note.length > PDS_PROCESS_EVENT_LIMITS.maxNoteCharacters) {
    errors.push(`Timeline note must be ${PDS_PROCESS_EVENT_LIMITS.maxNoteCharacters} characters or fewer.`);
  }
  if (scanForSensitiveInput(note).hasSensitiveData) {
    errors.push('Remove personal identifiers, contact details, credentials, and account numbers from the timeline note.');
  }

  const relatedEventId = typeof input.relatedEventId === 'string' ? input.relatedEventId : '';
  if (input.relatedEventId !== null && input.relatedEventId !== undefined && typeof input.relatedEventId !== 'string') {
    errors.push('Related timeline entry must use a valid local event reference.');
  }
  if (relatedEventId) {
    const related = Array.isArray(existingEvents)
      ? existingEvents.find((event) => event?.id === relatedEventId)
      : null;
    if (!related) {
      errors.push('Related timeline entry was not found.');
    } else {
      const relatedDate = parseIsoDateStrict(related.date);
      if (!relatedDate) {
        errors.push('Related timeline entry has an invalid event date.');
      } else if (eventDate && relatedDate.getTime() > eventDate.getTime()) {
        errors.push('A timeline entry can only refer to an earlier or same-day event.');
      }
    }
  }

  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    errors: [],
    event: {
      id: `pds-event-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: input.date,
      stage: input.stage,
      actor: input.actor,
      note: sanitizePlainText(note, {
        max: PDS_PROCESS_EVENT_LIMITS.maxNoteCharacters,
        multiline: false,
      }),
      relatedEventId: relatedEventId || null,
      provenance: 'user_entered_unverified',
    },
  };
}

/** Adds a valid event once and returns a deterministic date-ordered chronology. */
export function addPdsProcessEvent(events = [], input, options = {}) {
  const prior = Array.isArray(events) ? events : [];
  if (prior.length >= PDS_PROCESS_EVENT_LIMITS.maxEntries) {
    return {
      valid: false,
      duplicate: false,
      events: prior,
      errors: [`Timeline is limited to ${PDS_PROCESS_EVENT_LIMITS.maxEntries} entries.`],
    };
  }
  const result = validatePdsProcessEvent(input, { ...options, existingEvents: prior });
  if (!result.valid) return { ...result, duplicate: false, events: prior };
  const candidate = result.event;
  const duplicate = prior.some(
    (event) =>
      event?.date === candidate.date &&
      event?.stage === candidate.stage &&
      event?.actor === candidate.actor &&
      (typeof event?.note === 'string' ? event.note : '').trim().toLowerCase() ===
        candidate.note.toLowerCase() &&
      (event?.relatedEventId || null) === candidate.relatedEventId,
  );
  if (duplicate) {
    return {
      valid: false,
      duplicate: true,
      events: sortPdsProcessEvents(prior),
      errors: ['This timeline entry already exists.'],
    };
  }
  return {
    valid: true,
    duplicate: false,
    event: candidate,
    errors: [],
    events: sortPdsProcessEvents([...prior, candidate]),
  };
}

export function sortPdsProcessEvents(events = []) {
  return (Array.isArray(events) ? events : []).slice().sort((a, b) =>
    String(a?.date || '').localeCompare(String(b?.date || '')) ||
    String(a?.id || '').localeCompare(String(b?.id || '')),
  );
}

/**
 * Evaluates configurable source freshness by information volatility tier.
 * Flags stale, missing, invalid, and future-dated records and prevents them
 * from appearing as current verified facts.
 */
export function evaluateSourceFreshness(record, referenceDate = new Date()) {
  const tier = record?.freshnessTier;
  const maxAgeDays = FRESHNESS_MAX_AGE_DAYS[tier] ?? null;
  const status = record?.verificationStatus;
  const lastVerifiedRaw = record?.source?.lastVerifiedDate;

  if (!maxAgeDays) {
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

  const parsed = parseIsoDateStrict(lastVerifiedRaw);
  if (!parsed) {
    return {
      freshnessState: 'invalid_date',
      ageDays: null,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: `Invalid calendar date: "${String(lastVerifiedRaw)}".`,
    };
  }

  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const refUtc = Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
  const ageDays = Math.floor((refUtc - parsed.getTime()) / MS_PER_DAY);

  if (ageDays < 0) {
    return {
      freshnessState: 'future_date',
      ageDays,
      maxAgeDays,
      isStale: true,
      canPresentAsCurrentVerified: false,
      reason: 'Last-verified date is in the future.',
    };
  }

  const isStale = ageDays > maxAgeDays;
  const isVerifiedStatus = status === 'verified';
  const canPresentAsCurrentVerified = !isStale && isVerifiedStatus;

  let reason = `Verified ${ageDays} day(s) ago (limit: ${maxAgeDays} days).`;
  if (isStale) {
    reason = `Stale: verified ${ageDays} day(s) ago, exceeding the ${maxAgeDays}-day review cycle for ${tier}.`;
  } else if (!isVerifiedStatus) {
    reason = `Verification status is "${status}" — not presented as a current verified fact.`;
  }

  return {
    freshnessState: isStale ? 'stale' : 'fresh',
    ageDays,
    maxAgeDays,
    isStale,
    canPresentAsCurrentVerified,
    reason,
  };
}

/**
 * Validates required fields, dates, HTTPS URLs, enums, jurisdiction references,
 * and PII hygiene for a single PDS ePoS catalog record.
 */
export function validatePdsEposRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'] };
  }

  if (typeof record.id !== 'string' || !RECORD_ID_REGEX.test(record.id)) {
    errors.push('id must match PDS-<AREA>-<BODY>-<NNN> format.');
  }
  if (record.schemaVersion !== PDS_EPOS_SCHEMA_VERSION) {
    errors.push(`schemaVersion must equal "${PDS_EPOS_SCHEMA_VERSION}".`);
  }
  if (!Number.isInteger(record.recordVersion) || record.recordVersion < 1) {
    errors.push('recordVersion must be a positive integer.');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('title must be a non-empty string of at least 5 characters.');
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

  // Jurisdiction validation
  if (!record.jurisdiction || typeof record.jurisdiction !== 'object') {
    errors.push('jurisdiction object is required.');
  } else {
    if (!AUTHORITY_LEVELS.includes(record.jurisdiction.scope)) {
      errors.push('jurisdiction.scope must be a valid authority level.');
    }
    if (typeof record.jurisdiction.state !== 'string' || !record.jurisdiction.state.trim()) {
      errors.push('jurisdiction.state is required.');
    }
  }

  // Source provenance validation
  if (!record.source || typeof record.source !== 'object') {
    errors.push('source provenance object is required.');
  } else {
    if (typeof record.source.title !== 'string' || record.source.title.trim().length < 3) {
      errors.push('source.title is required.');
    }
    if (
      typeof record.source.issuingAuthority !== 'string' ||
      record.source.issuingAuthority.trim().length < 3
    ) {
      errors.push('source.issuingAuthority is required.');
    }
    if (
      typeof record.source.jurisdiction !== 'string' ||
      record.source.jurisdiction.trim().length < 2
    ) {
      errors.push('source.jurisdiction is required.');
    }
    if (!isValidHttpsUrl(record.source.url)) {
      errors.push('source.url must be a valid HTTPS URL.');
    }
    if (
      record.source.publicationDate !== null &&
      record.source.publicationDate !== undefined &&
      !parseIsoDateStrict(record.source.publicationDate)
    ) {
      errors.push('source.publicationDate must be null or a valid YYYY-MM-DD date.');
    }
    if (
      record.source.effectiveDate !== null &&
      record.source.effectiveDate !== undefined &&
      !parseIsoDateStrict(record.source.effectiveDate)
    ) {
      errors.push('source.effectiveDate must be null or a valid YYYY-MM-DD date.');
    }
    if (!parseIsoDateStrict(record.source.lastVerifiedDate)) {
      errors.push('source.lastVerifiedDate must be a valid YYYY-MM-DD date.');
    }
  }

  // Supported issue types
  if (!Array.isArray(record.supportedIssueTypes)) {
    errors.push('supportedIssueTypes must be an array.');
  } else {
    for (const issueType of record.supportedIssueTypes) {
      if (!CASE_ISSUE_TYPES.includes(issueType)) {
        errors.push(`Unsupported issue type in supportedIssueTypes: "${issueType}".`);
      }
    }
  }

  // Separated official / explanatory / maintainer notes
  for (const field of ['officialRequirement', 'explanatoryTip', 'maintainerNote', 'limitationNotice']) {
    if (typeof record[field] !== 'string' || record[field].trim().length < 3) {
      errors.push(`${field} must be a non-empty string.`);
    } else {
      const scan = scanForSensitiveInput(record[field]);
      if (scan.hasSensitiveData) {
        errors.push(`${field} appears to contain sensitive personal data (${scan.findings.map((f) => f.type).join(', ')}).`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Imports a batch of source records while preventing duplicate IDs and rejecting invalid entries
 * without mutating existing records.
 */
export function importPdsEposSourceBatch(existingRecords = [], incomingRecords = []) {
  const seenIds = new Set(existingRecords.map((r) => r.id));
  const accepted = [];
  const rejected = [];

  for (const item of incomingRecords) {
    const validation = validatePdsEposRecord(item);
    if (!validation.valid) {
      rejected.push({ id: item?.id || null, reason: 'validation_failed', errors: validation.errors });
      continue;
    }
    if (seenIds.has(item.id)) {
      rejected.push({ id: item.id, reason: 'duplicate_id', errors: [`Duplicate record ID: ${item.id}`] });
      continue;
    }
    seenIds.add(item.id);
    accepted.push(item);
  }

  return {
    records: [...existingRecords, ...accepted],
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    rejected,
  };
}

/**
 * Returns the catalog enriched with optional live review overlay and freshness metadata.
 */
export function getPdsEposCatalog({
  records = PDS_EPOS_SOURCE_CATALOG,
  overlay = {},
  referenceDate = new Date(),
  includeRetired = false,
} = {}) {
  return records
    .map((record) => {
      const live = overlay?.[record.id];
      const merged = live
        ? {
            ...record,
            verificationStatus: live.status || record.verificationStatus,
            source: {
              ...record.source,
              lastVerifiedDate: live.lastVerifiedDate || record.source.lastVerifiedDate,
            },
            reviewMeta: {
              revision: live.revision ?? 0,
              reviewer: live.reviewer || null,
              reviewedAt: live.reviewedAt || null,
              reason: live.reason || null,
              action: live.action || null,
            },
          }
        : {
            ...record,
            reviewMeta: { revision: 0, reviewer: null, reviewedAt: null, reason: null, action: null },
          };

      const freshness = evaluateSourceFreshness(merged, referenceDate);
      return {
        ...merged,
        freshness,
      };
    })
    .filter((row) => includeRetired || row.verificationStatus !== 'retired');
}

/**
 * Searches and filters records with deterministic ordering, active-filter metadata,
 * and plain-language match explanations (never implying eligibility).
 */
export function searchPdsEposRecords(records, filters = {}) {
  const query = sanitizePlainText(filters.query || '', { max: 120, multiline: false }).toLowerCase();
  const authorityLevel = filters.authorityLevel || '';
  const state = filters.state || '';
  const category = filters.category || '';
  const recordId = sanitizePlainText(filters.recordId || '', { max: 40, multiline: false }).toUpperCase();
  const verificationStatus = filters.verificationStatus || '';
  const freshnessState = filters.freshnessState || '';
  const sortBy = SORT_OPTIONS.includes(filters.sortBy) ? filters.sortBy : 'relevance';

  const activeFilters = [];
  if (query) activeFilters.push({ key: 'query', label: `Phrase: "${query}"` });
  if (authorityLevel) activeFilters.push({ key: 'authorityLevel', label: `Authority: ${AUTHORITY_LEVEL_LABELS[authorityLevel] || authorityLevel}` });
  if (state) activeFilters.push({ key: 'state', label: `Location: ${state}` });
  if (category) activeFilters.push({ key: 'category', label: `Category: ${category}` });
  if (recordId) activeFilters.push({ key: 'recordId', label: `ID: ${recordId}` });
  if (verificationStatus) activeFilters.push({ key: 'verificationStatus', label: `Status: ${verificationStatus}` });
  if (freshnessState) activeFilters.push({ key: 'freshnessState', label: `Freshness: ${freshnessState}` });

  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
  const results = [];

  for (const record of records) {
    if (authorityLevel && record.authorityLevel !== authorityLevel) continue;
    if (state) {
      const recState = record.jurisdiction?.state || '';
      const isCentral = recState === 'All-India / Central';
      if (state === 'All-India / Central' ? !isCentral : recState !== state && !isCentral) continue;
    }
    if (category && record.category !== category) continue;
    if (recordId && !record.id.toUpperCase().includes(recordId)) continue;
    if (verificationStatus && record.verificationStatus !== verificationStatus) continue;
    if (freshnessState && record.freshness?.freshnessState !== freshnessState) continue;

    let score = 0;
    const matchedFields = [];

    if (recordId) {
      score += 100;
      matchedFields.push('id');
    }
    if (authorityLevel) matchedFields.push('authorityLevel');
    if (state) matchedFields.push('jurisdiction.state');
    if (category) matchedFields.push('category');
    if (verificationStatus) matchedFields.push('verificationStatus');
    if (freshnessState) matchedFields.push('freshness.freshnessState');

    if (tokens.length > 0) {
      const fieldBuckets = [
        { name: 'id', text: record.id.toLowerCase(), weight: 20 },
        { name: 'title', text: record.title.toLowerCase(), weight: 12 },
        { name: 'issuingAuthority', text: (record.source?.issuingAuthority || '').toLowerCase(), weight: 8 },
        { name: 'jurisdiction', text: `${record.jurisdiction?.state || ''} ${record.source?.jurisdiction || ''}`.toLowerCase(), weight: 7 },
        { name: 'category', text: record.category.toLowerCase(), weight: 6 },
        { name: 'officialRequirement', text: (record.officialRequirement || '').toLowerCase(), weight: 4 },
        { name: 'explanatoryTip', text: (record.explanatoryTip || '').toLowerCase(), weight: 3 },
      ];

      let allTokensMatched = true;
      for (const token of tokens) {
        let tokenMatched = false;
        for (const bucket of fieldBuckets) {
          if (bucket.text.includes(token)) {
            score += bucket.weight;
            tokenMatched = true;
            if (!matchedFields.includes(bucket.name)) matchedFields.push(bucket.name);
          }
        }
        if (!tokenMatched) {
          allTokensMatched = false;
          break;
        }
      }
      if (!allTokensMatched) continue;
    }

    // Prefer fresh verified sources slightly on relevance ties without hiding stale/conflicting notices
    if (record.freshness?.canPresentAsCurrentVerified) score += 2;
    if (state && record.jurisdiction?.state === state) score += 10;

    const matchExplanation =
      matchedFields.length > 0
        ? `Matched on: ${matchedFields.join(', ')}. ${PRIVACY_AND_BOUNDARY_NOTICES.eligibilityBoundary}`
        : `Included in catalog baseline ordering. ${PRIVACY_AND_BOUNDARY_NOTICES.eligibilityBoundary}`;

    results.push({
      ...record,
      matchScore: score,
      matchedFields,
      matchExplanation,
    });
  }

  results.sort((a, b) => {
    switch (sortBy) {
      case 'authority_asc':
        return (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9) || a.id.localeCompare(b.id);
      case 'last_verified_desc':
        return (b.source?.lastVerifiedDate || '').localeCompare(a.source?.lastVerifiedDate || '') || a.id.localeCompare(b.id);
      case 'title_asc':
        return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
      case 'id_asc':
        return a.id.localeCompare(b.id);
      case 'relevance':
      default:
        return b.matchScore - a.matchScore || (AUTHORITY_ORDER[a.authorityLevel] ?? 9) - (AUTHORITY_ORDER[b.authorityLevel] ?? 9) || a.id.localeCompare(b.id);
    }
  });

  return {
    items: results,
    totalCount: results.length,
    activeFilters,
    sortBy,
    explanationNotice: PRIVACY_AND_BOUNDARY_NOTICES.eligibilityBoundary,
  };
}

/**
 * Maps each workflow step to the appropriate central, state, district, municipal,
 * or institutional authority with explicit handling for unavailable state portals.
 */
export function mapCaseToAuthorities({
  issueType = 'biometric_auth_failure',
  state = 'All-India / Central',
  portabilityScope = 'same_fps',
  records = [],
  referenceDate = new Date(),
} = {}) {
  const catalog = records.length > 0 && records[0]?.freshness
    ? records
    : getPdsEposCatalog({ records: records.length > 0 ? records : PDS_EPOS_SOURCE_CATALOG, referenceDate });

  const findById = (id) => catalog.find((r) => r.id === id) || null;
  const statePortal =
    state && state !== 'All-India / Central'
      ? catalog.find(
          (r) =>
            r.authorityLevel === 'state' &&
            r.jurisdiction?.state === state &&
            r.category === 'state_grievance_portal'
        ) || null
      : null;
  const stateEposPortal =
    state && state !== 'All-India / Central'
      ? catalog.find(
          (r) =>
            r.authorityLevel === 'state' &&
            r.jurisdiction?.state === state &&
            r.category === 'epos_transaction_portal'
        ) || null
      : null;

  const isPortability = portabilityScope === 'inter_state' || issueType === 'portability_onorc_failure';
  const isRti = issueType === 'request_epos_or_stock_records';
  const isFollowUp = issueType === 'grievance_acknowledgement_or_response';

  const steps = [];

  if (isRti) {
    steps.push({
      step: 1,
      stage: 'Identify custodian of the record',
      authorityLevel: 'state',
      status: statePortal ? 'available' : 'unavailable_state_specific',
      note: 'Individual FPS ePoS logs and stock registers are usually held by State/District Food & Civil Supplies PIOs, not Central RTI Online.',
      record: statePortal || findById('PDS-IN-GRIEV-006'),
    });
    steps.push({
      step: 2,
      stage: 'Central ministry RTI (if DFPD-held policy/aggregate record)',
      authorityLevel: 'central',
      status: 'available',
      note: 'Use RTI Online only for Central ministries/listed public authorities.',
      record: findById('PDS-IN-RTI-009'),
    });
    steps.push({
      step: 3,
      stage: 'Appeal / oversight if denied or delayed',
      authorityLevel: 'district',
      status: 'partial',
      note: 'Use the State Food Commission / State Information Commission per applicable state procedure.',
      record: findById('PDS-IN-SFC-012'),
    });
    return { issueType, state, portabilityScope, hasStateSpecificPortal: Boolean(statePortal), steps };
  }

  // Step 1: Institutional (FPS counter)
  steps.push({
    step: 1,
    stage: isFollowUp
      ? 'Organize the acknowledgement, notice, or response already recorded by the user'
      : 'Document counter interaction at Fair Price Shop',
    authorityLevel: isFollowUp ? (statePortal ? 'state' : 'central') : 'institutional',
    status: isFollowUp && !statePortal ? 'unavailable_state_specific' : 'available',
    note: isFollowUp
      ? 'This is a preparation step only. Keep the acknowledgement or notice private and verify the next channel against the current State/UT source.'
      : 'Record the error wording, receipt status, and whether any authorized fallback was offered. Dealers do not decide statutory entitlements.',
    record: isFollowUp ? statePortal || findById('PDS-IN-GRIEV-006') : findById('PDS-IN-FPS-014'),
  });

  // Step 2: Central ONORC / ePoS portal check (when portability or transaction issue)
  if (isPortability || issueType === 'epos_connectivity_outage' || issueType === 'missing_or_mismatched_receipt') {
    steps.push({
      step: 2,
      stage: isPortability
        ? 'Check ONORC / IM-PDS portability status & helpline 14445'
        : 'Check ePoS transaction reporting portal',
      authorityLevel: 'central',
      status: 'available',
      note: isPortability
        ? 'Confirm both home State/UT and destination State/UT status before escalating.'
        : 'Aggregate portals complement — but do not replace — your individual receipt.',
      record: findById(isPortability ? 'PDS-IN-IMPDS-004' : 'PDS-IN-ANNA-005'),
    });
  }

  // Step 3: State / UT Food & Civil Supplies portal (explicit fallback if unavailable)
  const fallbackStateRecord = findById('PDS-IN-GRIEV-006');
  const chosenStateRecord =
    (issueType === 'epos_connectivity_outage' || issueType === 'missing_or_mismatched_receipt') && stateEposPortal
      ? stateEposPortal
      : statePortal || fallbackStateRecord;

  steps.push({
    step: steps.length + 1,
    stage: statePortal
      ? isFollowUp
        ? `Check current ${state} grievance response or follow-up channel`
        : `File or check status on ${state} Food & Civil Supplies portal`
      : 'Locate your State/UT PDS grievance portal via NFSA directory',
    authorityLevel: statePortal ? 'state' : 'central',
    status: statePortal ? 'available' : 'unavailable_state_specific',
    note: statePortal
      ? `Direct state portal mapped for ${state}. Verify current URL and any transition banner before submitting.`
      : `A dedicated portal record for "${state || 'selected state'}" is not yet verified in this catalog. Use the official NFSA State Grievance Directory instead of guessing a URL.`,
    record: chosenStateRecord,
  });

  // Step 4: Helpline verification
  steps.push({
    step: steps.length + 1,
    stage: 'Log helpline reference (14445 ONORC / state toll-free directory)',
    authorityLevel: 'central',
    status: 'conflicting',
    note: '1967 availability differs by telecom operator and state. Check your state-specific 1800 number on the NFSA directory if 1967 does not connect.',
    record: findById('PDS-IN-HELP-007'),
  });

  // Step 5: Municipal / Local Vigilance Committee
  if (
    [
      'quantity_shortfall_or_weighment',
      'overcharge_above_applicable_price',
      'epos_connectivity_outage',
      'missing_or_mismatched_receipt',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
    ].includes(issueType)
  ) {
    steps.push({
      step: steps.length + 1,
      stage: 'Notify Ward / Village Vigilance Committee (anonymized pattern)',
      authorityLevel: 'municipal',
      status: 'missing',
      note: 'Local vigilance rosters are not stored centrally; enquire at your ward office or Gram Panchayat. Avoid posting personal IDs publicly.',
      record: findById('PDS-IN-VIG-013'),
    });
  }

  // Step 6: District Grievance Redressal Officer (DGRO - Sec 15)
  steps.push({
    step: steps.length + 1,
    stage: 'Escalate to District Grievance Redressal Officer (DGRO — NFSA Sec 15)',
    authorityLevel: 'district',
    status: 'missing',
    note: 'District-level DGRO office addresses vary and are marked missing in this catalog. Confirm local contact details on your State Food Department portal.',
    record: findById('PDS-IN-DGRO-011'),
  });

  // Step 7: State Food Commission Appeal (Sec 16)
  steps.push({
    step: steps.length + 1,
    stage: 'Appeal to State Food Commission (NFSA Sec 16) if unresolved',
    authorityLevel: 'district',
    status: 'partial',
    note: 'Attach prior DGRO complaint reference or proof of non-response; verify exact appeal deadline under your State rules.',
    record: findById('PDS-IN-SFC-012'),
  });

  // Step 8: Central escalation (CPGRAMS)
  if (isPortability) {
    steps.push({
      step: steps.length + 1,
      stage: 'Central escalation for systemic/inter-state issues (CPGRAMS)',
      authorityLevel: 'central',
      status: 'available',
      note: 'Include prior state/DGRO reference numbers; CPGRAMS excludes RTI and sub-judice matters.',
      record: findById('PDS-IN-CPGR-008'),
    });
  }

  return {
    issueType,
    state,
    portabilityScope,
    hasStateSpecificPortal: Boolean(statePortal),
    unavailableNotice: statePortal
      ? null
      : `No verified state-specific portal record exists yet for "${state}". Falling back to the official NFSA State Grievance Directory.`,
    steps,
  };
}

/**
 * Computes a neutral, non-adjudicative observation from user-entered transaction details.
 * Never declares a legal violation, confirmed eligibility, or guaranteed payout.
 */
export function evaluateRationDiscrepancy(input = {}) {
  const issueType = CASE_ISSUE_TYPES.includes(input.issueType)
    ? input.issueType
    : 'biometric_auth_failure';
  const cardCategory = CARD_CATEGORY_LABELS[input.cardCategory] ? input.cardCategory : 'unsure';
  const authFailureMode = AUTH_FAILURE_MODE_LABELS[input.authFailureMode]
    ? input.authFailureMode
    : 'not_applicable';
  const portabilityScope = PORTABILITY_SCOPE_LABELS[input.portabilityScope]
    ? input.portabilityScope
    : 'same_fps';
  const fallbackOffered = FALLBACK_OFFERED_LABELS[input.fallbackOffered]
    ? input.fallbackOffered
    : 'unknown';

  const observations = [];
  const caveats = [PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation];
  const flags = {
    quantityDiscrepancyObserved: false,
    priceDiscrepancyObserved: false,
    fallbackGapObserved: false,
    portabilityCheckRequired: portabilityScope !== 'same_fps',
    missingReceiptObserved: input.receiptIssued === 'no',
    entitlementNeedsOfficialConfirmation: issueType === 'entitlement_category_or_quantity_dispute',
    dealerDisplayObservation: issueType === 'stock_or_price_notice_not_displayed',
    grievanceHistoryOnly: issueType === 'grievance_acknowledgement_or_response',
  };

  const toFiniteNonNegative = (raw) => {
    if (raw === '' || raw === null || raw === undefined) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };

  const expectedKg = toFiniteNonNegative(input.expectedKg);
  const receivedKg = toFiniteNonNegative(input.receivedKg);
  const expectedAmount = toFiniteNonNegative(input.expectedAmount);
  const chargedAmount = toFiniteNonNegative(input.chargedAmount);

  let deficitKg = null;
  if (Number.isNaN(expectedKg) || Number.isNaN(receivedKg)) {
    caveats.push('Quantity comparison paused because one or more weight values were invalid.');
  } else if (expectedKg !== null && receivedKg !== null) {
    deficitKg = Math.round((expectedKg - receivedKg) * 100) / 100;
    if (deficitKg > 0) {
      flags.quantityDiscrepancyObserved = true;
      observations.push(
        `Reported observation: received ${receivedKg} kg vs expected ${expectedKg} kg (${deficitKg} kg shortfall entered by user).`
      );
      caveats.push(
        'Actual monthly household entitlement depends on State/UT records, card category, and partial/already-drawn quota.'
      );
    } else if (deficitKg < 0) {
      observations.push(
        `Reported observation: received (${receivedKg} kg) exceeds expected input (${expectedKg} kg); verify whether multiple months or extra state commodities were issued.`
      );
    } else {
      observations.push('Reported observation: received quantity matches the user-entered expected quantity.');
    }
  } else {
    caveats.push('No quantity comparison performed (enter both expected and received kg to compare).');
  }

  let priceDiff = null;
  if (Number.isNaN(expectedAmount) || Number.isNaN(chargedAmount)) {
    caveats.push('Price comparison paused because one or more rupee values were invalid.');
  } else if (expectedAmount !== null && chargedAmount !== null) {
    priceDiff = Math.round((chargedAmount - expectedAmount) * 100) / 100;
    if (priceDiff > 0) {
      flags.priceDiscrepancyObserved = true;
      observations.push(
        `Reported observation: ₹${chargedAmount.toFixed(2)} reported charged vs ₹${expectedAmount.toFixed(2)} expected baseline (₹${priceDiff.toFixed(2)} difference).`
      );
      caveats.push(
        'Verify whether any additional state non-NFSA commodity, bag fee, or separate private purchase was included.'
      );
    } else if (priceDiff === 0) {
      observations.push(`Reported observation: reported charge matches expected baseline (₹${expectedAmount.toFixed(2)}).`);
    }
  }

  if (
    [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'proxy_or_nominee_refusal',
      'dealer_refusal_or_fallback_not_recorded',
    ].includes(issueType) &&
    fallbackOffered === 'no_fallback_offered'
  ) {
    flags.fallbackGapObserved = true;
    observations.push(
      'Reported observation: user indicates no fallback method (OTP, authorized nominee, or manual register) was offered after the authentication/device issue.'
    );
    caveats.push(
      'Verify exact fallback obligations under your State/UT control order before citing a rule breach.'
    );
  } else if (fallbackOffered === 'yes_failed') {
    observations.push('Reported observation: fallback method was attempted according to user input, but also did not succeed.');
  }

  if (flags.missingReceiptObserved) {
    observations.push('Reported observation: user notes no ePoS slip or receipt was issued for this attempt.');
  }

  if (issueType === 'stock_or_price_notice_not_displayed') {
    observations.push(
      'Reported observation: user could not locate or read a stock, entitlement, or price display at the shop. This does not establish a dealer violation.',
    );
    caveats.push('Check the current State/UT control order and local notice requirements with the competent food-supply authority.');
  }

  if (issueType === 'entitlement_category_or_quantity_dispute') {
    observations.push(
      'Reported observation: the user wants the household category or quantity checked against the issuing State/UT record. No entitlement is calculated here.',
    );
  }

  if (issueType === 'grievance_acknowledgement_or_response') {
    observations.push(
      'Preparation note: record an acknowledgement, notice, or response as user-provided information; verify it with the issuing authority before relying on it.',
    );
  }

  if (flags.portabilityCheckRequired) {
    observations.push(
      `Portability context: ${PORTABILITY_SCOPE_LABELS[portabilityScope]}. Record both issuing and destination States/UTs when verifying on IM-PDS.`
    );
  }

  if (cardCategory === 'state_non_nfsa' || cardCategory === 'unsure') {
    caveats.push('Central NFSA PHH/AAY statutory notes may not apply identically to state-specific or unconfirmed card categories.');
  }

  if (observations.length === 0) {
    observations.push(
      `Case context noted for "${CASE_ISSUE_LABELS[issueType]}". Add quantity, price, or fallback details if you want structured comparison notes.`
    );
  }

  return {
    classification: 'reported_observation',
    classificationLabel: 'Reported observation (not a verified finding)',
    issueType,
    cardCategory,
    authFailureMode,
    portabilityScope,
    fallbackOffered,
    deficitKg,
    priceDiff,
    flags,
    observations,
    caveats,
  };
}

/**
 * Validates file metadata prior to client-side magic-byte inspection.
 */
export function validateEvidenceMetadata(fileInfo = {}) {
  const errors = [];
  const name = sanitizePlainText(fileInfo.name || '', { max: 180, multiline: false });
  const type = String(fileInfo.type || '').toLowerCase().trim();
  const size = Number(fileInfo.size);

  if (!name) errors.push('File name is missing.');
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase() : '';
  if (!EVIDENCE_POLICY.allowedExtensions.includes(ext)) {
    errors.push(`Unsupported file extension "${ext || 'none'}". Allowed: ${EVIDENCE_POLICY.allowedExtensions.join(', ')}.`);
  }
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(type)) {
    errors.push(`Unsupported MIME type "${type || 'unknown'}". Allowed: JPEG, PNG, WebP, or PDF.`);
  }
  if (!Number.isFinite(size) || size <= 0) {
    errors.push('File appears empty or has an invalid size.');
  } else if (size > EVIDENCE_POLICY.maxFileBytes) {
    errors.push(`File exceeds the ${Math.round(EVIDENCE_POLICY.maxFileBytes / (1024 * 1024))} MB safety limit.`);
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
 * Zero-PII validation for public source correction submissions.
 */
export function validateCorrectionPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }
  const recordId = sanitizePlainText(payload.recordId || '', { max: 40, multiline: false });
  const reason = sanitizePlainText(payload.reason || '', { max: 60, multiline: false });
  const note = sanitizePlainText(payload.note || '', { max: 400, multiline: true });
  const suggestedUrl = sanitizePlainText(payload.suggestedUrl || '', { max: 300, multiline: false });

  if (!RECORD_ID_REGEX.test(recordId)) {
    errors.push('Valid recordId is required (e.g., PDS-IN-NFSA-001).');
  }
  if (!CORRECTION_REASONS.includes(reason)) {
    errors.push(`reason must be one of: ${CORRECTION_REASONS.join(', ')}.`);
  }
  if (note.length < 10) {
    errors.push('note must explain the factual error in at least 10 characters.');
  }
  if (suggestedUrl && !isValidHttpsUrl(suggestedUrl)) {
    errors.push('suggestedUrl, when provided, must be a valid HTTPS URL.');
  }
  const piiNote = scanForSensitiveInput(note);
  if (piiNote.hasSensitiveData) {
    errors.push(`Remove personal/sensitive information before submitting (${piiNote.findings.map((f) => f.label).join('; ')}).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      recordId,
      reason,
      note,
      suggestedUrl: suggestedUrl || null,
    },
  };
}

/**
 * Server-side maintainer state transition validator with optimistic concurrency check.
 */
export function validateReviewTransition({
  record,
  currentReview = null,
  action,
  reason,
  expectedRevision,
  isJurisdictionAllowed = true,
} = {}) {
  const errors = [];
  if (!record) return { valid: false, status: 404, errors: ['Catalog record not found.'] };
  if (!isJurisdictionAllowed) {
    return { valid: false, status: 403, errors: ['Reviewer jurisdiction scope does not cover this record.'] };
  }
  if (!REVIEW_ACTIONS.includes(action)) {
    errors.push(`action must be one of: ${REVIEW_ACTIONS.join(', ')}.`);
  }
  const cleanReason = sanitizePlainText(reason || '', { max: 400, multiline: true });
  if (cleanReason.length < 5) {
    errors.push('A review reason of at least 5 characters is required for audit attribution.');
  }
  const pii = scanForSensitiveInput(cleanReason);
  if (pii.hasSensitiveData) {
    errors.push('Review reason must not include personal data.');
  }

  const currentRevision = Number.isInteger(currentReview?.revision) ? currentReview.revision : 0;
  if (expectedRevision !== undefined && expectedRevision !== null && Number(expectedRevision) !== currentRevision) {
    return {
      valid: false,
      status: 409,
      errors: [`Revision mismatch: expected ${expectedRevision}, current is ${currentRevision}. Reload and retry.`],
    };
  }

  if (errors.length > 0) {
    return { valid: false, status: 400, errors };
  }

  const statusMap = {
    approve: 'verified',
    correct: 'conflicting',
    retire: 'retired',
    reopen: 'unverified',
  };

  return {
    valid: true,
    status: 200,
    nextStatus: statusMap[action],
    nextRevision: currentRevision + 1,
    cleanReason,
  };
}

/**
 * Generates an editable, neutral plain-text case summary preserving full source
 * provenance context and explicit non-submission / privacy notices.
 */
export function generateCaseSummary({
  caseForm = {},
  observation = null,
  authorityMap = null,
  checklistItems = [],
  checkedIds = {},
  evidenceItems = [],
  processEvents = caseForm.processEvents || [],
  generatedAt = new Date().toISOString().slice(0, 10),
} = {}) {
  const clean = (v) => sanitizePlainText(v || '', { max: 500, multiline: true });
  const issueLabel = CASE_ISSUE_LABELS[caseForm.issueType] || caseForm.issueType || 'Not specified';
  const cardLabel = CARD_CATEGORY_LABELS[caseForm.cardCategory] || caseForm.cardCategory || 'Not specified';
  const authLabel = AUTH_FAILURE_MODE_LABELS[caseForm.authFailureMode] || 'Not specified';
  const portLabel = PORTABILITY_SCOPE_LABELS[caseForm.portabilityScope] || 'Not specified';

  const lines = [
    'PDS ENTITLEMENT EXCEPTION & DEALER GRIEVANCE — CASE PREPARATION SUMMARY',
    `Prepared on: ${generatedAt}`,
    'Classification: REPORTED OBSERVATION (NOT A VERIFIED FINDING)',
    '',
    'IMPORTANT BOUNDARY NOTICE',
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission}`,
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation}`,
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.noSensitiveData}`,
    '',
    '1. ISSUE & JURISDICTION DETAILS',
    `- Issue category: ${issueLabel}`,
    `- Home State / UT: ${clean(caseForm.state) || 'Not specified'}`,
    `- Destination State / UT (if portability): ${clean(caseForm.destinationState) || 'Same as home / not applicable'}`,
    `- District / Block / Circle (optional, non-identifying): ${clean(caseForm.districtOrCircle) || 'Not provided'}`,
    `- Incident date: ${clean(caseForm.incidentDate) || 'Not provided'}`,
    `- Follow-up target date: ${clean(caseForm.followUpDate) || 'Not provided'}`,
    `- Card category: ${cardLabel}`,
    `- Portability scope: ${portLabel}`,
    `- ePoS / authentication mode: ${authLabel}`,
    `- Receipt issued: ${clean(caseForm.receiptIssued) || 'Not specified'}`,
    `- Error message / observation (redact IDs): ${clean(caseForm.errorMessage) || 'None entered'}`,
  ];

  if (observation) {
    lines.push('', '2. REPORTED OBSERVATIONS & CAVEATS');
    for (const obs of observation.observations || []) lines.push(`- ${obs}`);
    for (const caveat of observation.caveats || []) lines.push(`- Note: ${caveat}`);
  }

  lines.push('', '3. USER-ENTERED PROCESS HISTORY (NOT INDEPENDENTLY VERIFIED)');
  const eventHistory = sortPdsProcessEvents(processEvents);
  if (eventHistory.length === 0) {
    lines.push('- No process events recorded.');
  } else {
    for (const event of eventHistory) {
      const stage = PDS_PROCESS_STAGE_LABELS[event?.stage] || 'Unrecognized stage';
      const actor = PDS_PROCESS_ACTOR_LABELS[event?.actor] || 'Unrecognized actor category';
      lines.push(
        `- ${clean(event?.date) || 'Date not recorded'} · ${stage} · ${actor} · User-entered, not independently verified${event?.relatedEventId ? ` · Related entry: ${clean(event.relatedEventId)}` : ''}`,
      );
      if (clean(event?.note)) lines.push(`  Note: ${clean(event.note)}`);
    }
  }

  lines.push('', '4. EVIDENCE INVENTORY (METADATA ONLY — FILES STAY IN BROWSER)');
  if (evidenceItems.length === 0) {
    lines.push('- No evidence files attached in this session.');
  } else {
    for (const item of evidenceItems) {
      const stripNote = item.metadataStripped
        ? 'EXIF stripped locally (visible pixels remain)'
        : 'Metadata NOT stripped (review manually before sharing)';
      lines.push(`- ${clean(item.name)} | ${item.mimeType} | ${item.sizeLabel || `${item.size} B`} | ${stripNote}`);
    }
  }

  lines.push('', '5. PREPARATION CHECKLIST');
  for (const item of checklistItems) {
    const mark = checkedIds[item.id] ? '[x]' : '[ ]';
    lines.push(`${mark} [${item.group}] ${item.label}`);
  }

  lines.push('', '6. OFFICIAL AUTHORITIES & SOURCE PROVENANCE (LEAVES CIVIC HELP SETU)');
  const steps = authorityMap?.steps || [];
  if (steps.length === 0) {
    lines.push('- No authority mapping generated yet.');
  } else {
    for (const step of steps) {
      const rec = step.record;
      if (!rec) continue;
      lines.push(
        `Step ${step.step}: ${step.stage} [${AUTHORITY_LEVEL_LABELS[step.authorityLevel] || step.authorityLevel}]`,
        `  Record ID: ${rec.id} | Status: ${rec.verificationStatus} | Freshness: ${rec.freshness?.freshnessState || 'unknown'}`,
        `  Source: ${rec.source?.title} — ${rec.source?.issuingAuthority}`,
        `  Jurisdiction: ${rec.source?.jurisdiction} | Published: ${rec.source?.publicationDate || 'Not stated in source record'} | Effective: ${rec.source?.effectiveDate || 'Not stated in source record'} | Last verified: ${rec.source?.lastVerifiedDate || 'Unknown'}`,
        `  Official URL (leaves Civic Help Setu): ${rec.source?.url}`,
        `  Note: ${step.note}`
      );
    }
  }

  if (clean(caseForm.userNotes)) {
    lines.push('', '7. USER NOTES (REPORTED — VERIFY REDACTION BEFORE SHARING)', clean(caseForm.userNotes));
  }

  return lines.join('\n');
}

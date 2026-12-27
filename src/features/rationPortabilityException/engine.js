/**
 * Pure domain engine for the Migrant Worker Ration Portability Exception
 * Resolution Guide (#6101).
 *
 * Responsibilities:
 * - Validate source records and detect missing/incomplete metadata.
 * - Evaluate freshness/expiry, superseded, conflicting, and unavailable flags.
 * - Detect duplicate public records (by ID and normalized authority/jurisdiction/URL/title fingerprint).
 * - Strictly separate national, state, district, municipal, and agency rules.
 * - Enforce server-style role gating (`resolveRole` from Clerk publicMetadata) for public record review.
 * - Append auditable change history & reviewer notes with optimistic revision conflict checks.
 * - Separate user-entered notes from officially verified information in printable exports.
 */

import { resolveRole } from '../../services/roleService.js';
import {
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_ITEMS,
  ESCALATION_LADDER,
  FAILURE_CATEGORIES,
  GUIDE_CATALOG_VERSION,
  JURISDICTION_LABELS,
  JURISDICTION_LEVELS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { cleanText, detectSensitiveData, redactSensitiveText, safeOfficialUrl } from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ALLOWED_JURISDICTIONS = new Set(JURISDICTION_LEVELS);
const ALLOWED_STATUSES = new Set(VERIFICATION_STATUSES);

function parseIsoDate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return null;
  const parsed = new Date(`${raw.trim()}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === raw.trim() ? parsed : null;
}

/**
 * Validates a single public source record without silently fabricating missing data.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  if (!record.id || typeof record.id !== 'string' || !/^[A-Z0-9-]+$/.test(record.id.trim())) {
    errors.push('Missing or invalid record id.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('Missing or overly short title.');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string' || record.issuingAuthority.trim().length < 3) {
    errors.push('Missing issuingAuthority.');
  }
  if (!ALLOWED_JURISDICTIONS.has(record.jurisdiction)) {
    errors.push('Invalid or missing jurisdiction level.');
  }
  if (!safeOfficialUrl(record.sourceUrl, { requireOfficialDomain: true })) {
    errors.push('sourceUrl must be an HTTPS official .gov.in or .nic.in URL.');
  }
  if (!ALLOWED_STATUSES.has(record.verificationStatus)) {
    errors.push('Invalid verificationStatus.');
  }
  if (!Number.isInteger(record.version) || record.version < 1) {
    errors.push('version must be a positive integer.');
  }
  if (!parseIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (record.publicationDate !== null && record.publicationDate !== undefined && !parseIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be null or a valid YYYY-MM-DD date.');
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !parseIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be null or a valid YYYY-MM-DD date.');
  }
  if (!record.officialStatement || typeof record.officialStatement !== 'string' || !record.officialStatement.trim()) {
    errors.push('Missing officialStatement.');
  }

  const pii = detectSensitiveData({
    title: record.title,
    officialStatement: record.officialStatement,
    generalGuidance: record.generalGuidance,
    limitations: record.limitations,
    amendmentHistory: record.amendmentHistory,
  });
  if (!pii.safe) {
    errors.push(`Contains sensitive personal or credential data: ${pii.codes.join(', ')}.`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Evaluates freshness, completeness, and review flags for a source record.
 */
export function evaluateSourceRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateSourceRecord(record);
  const ref = parseIsoDate(referenceDate) || parseIsoDate(DEFAULT_REFERENCE_DATE);
  const verified = parseIsoDate(record?.lastVerifiedAt);
  const windowDays =
    Number.isFinite(record?.freshnessWindowDays) && record.freshnessWindowDays > 0
      ? record.freshnessWindowDays
      : 90;

  let ageDays = null;
  let isExpired = false;
  let isFutureDate = false;
  if (verified && ref) {
    ageDays = Math.floor((ref.getTime() - verified.getTime()) / MS_PER_DAY);
    if (ageDays < 0) {
      isFutureDate = true;
    } else if (ageDays > windowDays) {
      isExpired = true;
    }
  } else {
    isExpired = true;
  }

  const flagReasons = [];
  if (!validation.valid) flagReasons.push('incomplete_or_invalid');
  if (isFutureDate) flagReasons.push('future_verification_date');
  if (isExpired && !isFutureDate) flagReasons.push('stale_source');
  if (record?.verificationStatus === 'superseded') flagReasons.push('superseded');
  if (record?.verificationStatus === 'conflicting') flagReasons.push('conflicting');
  if (record?.verificationStatus === 'incomplete') flagReasons.push('incomplete');
  if (record?.verificationStatus === 'unavailable') flagReasons.push('unavailable');
  if (record?.verificationStatus === 'stale') flagReasons.push('stale_source');

  let effectiveStatus = record?.verificationStatus || 'incomplete';
  if (!validation.valid) {
    effectiveStatus = 'incomplete';
  } else if (effectiveStatus === 'verified' && (isExpired || isFutureDate)) {
    effectiveStatus = 'stale';
  }

  const uniqueFlags = Array.from(new Set(flagReasons));
  const requiresReview = uniqueFlags.length > 0;
  const canPresentAsCurrentVerified =
    validation.valid && effectiveStatus === 'verified' && !requiresReview;

  return {
    ...record,
    ageDays,
    isExpired,
    isFutureDate,
    isValid: validation.valid,
    validationErrors: validation.errors,
    effectiveStatus,
    flagReasons: uniqueFlags,
    requiresReview,
    canPresentAsCurrentVerified,
    safeUrl: safeOfficialUrl(record?.sourceUrl, { requireOfficialDomain: true }),
  };
}

function normalizeFingerprintPart(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Detects duplicate records by exact ID or matching normalized metadata fingerprint.
 */
export function detectDuplicateRecords(records = []) {
  const byId = new Map();
  const byFingerprint = new Map();
  const duplicateIds = [];
  const duplicateFingerprints = [];

  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    const id = String(record.id || '').trim();
    if (id) {
      if (byId.has(id)) {
        duplicateIds.push({ id, existingIndex: byId.get(id), title: record.title || '' });
      } else {
        byId.set(id, record.title || '');
      }
    }

    const fingerprint = [
      normalizeFingerprintPart(record.issuingAuthority),
      normalizeFingerprintPart(record.jurisdiction),
      normalizeFingerprintPart(record.state),
      normalizeFingerprintPart(record.title),
      normalizeFingerprintPart(record.sourceUrl),
    ].join('|');

    if (fingerprint.replace(/\|/g, '')) {
      const priorId = byFingerprint.get(fingerprint);
      if (priorId && priorId !== id) {
        duplicateFingerprints.push({ id, matchesId: priorId, fingerprint });
      } else if (!priorId) {
        byFingerprint.set(fingerprint, id || 'unknown');
      }
    }
  }

  return {
    hasDuplicates: duplicateIds.length > 0 || duplicateFingerprints.length > 0,
    duplicateIds,
    duplicateFingerprints,
  };
}

/**
 * Validates an entire catalog of source records and evaluates every entry.
 */
export function evaluateCatalog(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const evaluated = (Array.isArray(records) ? records : []).map((record) =>
    evaluateSourceRecord(record, referenceDate)
  );
  const duplicates = detectDuplicateRecords(records);
  const flaggedCount = evaluated.filter((r) => r.requiresReview).length;
  const verifiedCount = evaluated.filter((r) => r.canPresentAsCurrentVerified).length;

  return {
    catalogVersion: GUIDE_CATALOG_VERSION,
    referenceDate,
    records: evaluated,
    duplicates,
    summary: {
      total: evaluated.length,
      verified: verifiedCount,
      flagged: flaggedCount,
      stale: evaluated.filter((r) => r.effectiveStatus === 'stale').length,
      superseded: evaluated.filter((r) => r.effectiveStatus === 'superseded').length,
      conflicting: evaluated.filter((r) => r.effectiveStatus === 'conflicting').length,
      incomplete: evaluated.filter((r) => r.effectiveStatus === 'incomplete').length,
      unavailable: evaluated.filter((r) => r.effectiveStatus === 'unavailable').length,
    },
  };
}

/**
 * Strictly separates evaluated source records by jurisdiction level.
 */
export function separateByJurisdiction(records = []) {
  const buckets = Object.fromEntries(JURISDICTION_LEVELS.map((level) => [level, []]));
  for (const record of records) {
    if (ALLOWED_JURISDICTIONS.has(record?.jurisdiction)) {
      buckets[record.jurisdiction].push(record);
    }
  }
  return buckets;
}

/**
 * Filters evaluated source records by query, jurisdiction, status, and flagged-only toggle.
 */
export function filterSourceRecords(
  records = [],
  { query = '', jurisdiction = 'all', status = 'all', onlyFlagged = false } = {}
) {
  const q = cleanText(query, { max: 120 }).toLowerCase();
  return records.filter((record) => {
    if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction) return false;
    if (status !== 'all' && record.effectiveStatus !== status) return false;
    if (onlyFlagged && !record.requiresReview) return false;
    if (!q) return true;
    const haystack = [
      record.id,
      record.title,
      record.issuingAuthority,
      record.state,
      record.jurisdiction,
      JURISDICTION_LABELS[record.jurisdiction] || '',
      record.officialStatement,
      record.generalGuidance,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Returns the escalation ladder steps ordered for a specific failure category.
 */
export function getEscalationForCategory(categoryId) {
  const category =
    FAILURE_CATEGORIES.find((item) => item.id === categoryId) || FAILURE_CATEGORIES[0];
  const stepMap = new Map(ESCALATION_LADDER.map((step) => [step.id, step]));
  const orderedSteps = category.escalationPath
    .map((id) => stepMap.get(id))
    .filter(Boolean);
  return { category, steps: orderedSteps };
}

/**
 * Splits evidence items into required vs optional for a failure category.
 */
export function splitEvidenceForCategory(categoryId) {
  const category =
    FAILURE_CATEGORIES.find((item) => item.id === categoryId) || FAILURE_CATEGORIES[0];
  const itemMap = new Map(EVIDENCE_ITEMS.map((item) => [item.id, item]));
  return {
    required: category.requiredEvidenceIds.map((id) => itemMap.get(id)).filter(Boolean),
    optional: category.optionalEvidenceIds.map((id) => itemMap.get(id)).filter(Boolean),
  };
}

/**
 * Strict reviewer permission check reusing `resolveRole` (Clerk publicMetadata ONLY).
 * Never trusts email addresses, display names, or client-supplied role booleans.
 */
export function canReviewPublicRecords(actor) {
  if (!actor || typeof actor !== 'object') return false;
  return resolveRole(actor.publicMetadata) === 'admin';
}

/**
 * Applies an auditable public-record review decision with permission checking,
 * optimistic revision lock, mandatory reviewer note, and PII redaction.
 */
export function applyReviewDecision({
  records,
  recordId,
  expectedRevision,
  decisionStatus,
  reviewerNote,
  actor,
  reviewedAt = DEFAULT_REFERENCE_DATE,
}) {
  if (!canReviewPublicRecords(actor)) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      error: 'Only authenticated administrators verified via server publicMetadata may review public source records.',
    };
  }
  if (!ALLOWED_STATUSES.has(decisionStatus)) {
    return {
      ok: false,
      code: 'INVALID_STATUS',
      error: 'Choose a valid verification status.',
    };
  }
  const cleanNoteResult = redactSensitiveText(reviewerNote, { max: 400, multiline: false });
  if (cleanNoteResult.text.length < 5) {
    return {
      ok: false,
      code: 'NOTE_REQUIRED',
      error: 'Enter a factual reviewer note of at least 5 characters.',
    };
  }

  const index = (Array.isArray(records) ? records : []).findIndex((r) => r.id === recordId);
  if (index === -1) {
    return { ok: false, code: 'NOT_FOUND', error: 'Source record not found.' };
  }

  const current = records[index];
  const currentRevision = current.revision ?? current.version ?? 1;
  if (expectedRevision !== undefined && expectedRevision !== currentRevision) {
    return {
      ok: false,
      code: 'CONFLICT',
      error: `Revision mismatch: expected ${expectedRevision}, current is ${currentRevision}. Reload before saving.`,
    };
  }

  const validDate = parseIsoDate(reviewedAt) ? reviewedAt : DEFAULT_REFERENCE_DATE;
  const nextVersion = (current.version || 1) + 1;
  const nextRevision = currentRevision + 1;
  const actorId = cleanText(actor.id || 'verified-admin', { max: 80 });

  const auditEntry = {
    version: nextVersion,
    at: validDate,
    actor: actorId,
    action: `status_changed_to_${decisionStatus}`,
    previousStatus: current.verificationStatus,
    newStatus: decisionStatus,
    note: cleanNoteResult.text,
    redactedInput: cleanNoteResult.redacted,
  };

  const updatedRecord = {
    ...current,
    version: nextVersion,
    revision: nextRevision,
    verificationStatus: decisionStatus,
    lastVerifiedAt: decisionStatus === 'verified' ? validDate : current.lastVerifiedAt,
    amendmentHistory: [...(current.amendmentHistory || []), auditEntry],
  };

  const nextRecords = [...records];
  nextRecords[index] = updatedRecord;

  return {
    ok: true,
    record: updatedRecord,
    records: nextRecords,
    auditEntry,
  };
}

/**
 * Adds a sanitized, explicitly user-entered note to the local chronology log.
 * Always tagged `origin: 'user_entered'` so it is never conflated with official status.
 */
export function createUserTimelineEntry({ text, date, existingEntries = [] }) {
  const safeDate = parseIsoDate(date) ? date : DEFAULT_REFERENCE_DATE;
  const pii = detectSensitiveData(text);
  const redacted = redactSensitiveText(text, { max: 240, multiline: false });

  if (!redacted.text) {
    return { ok: false, error: 'Write a short non-sensitive note before adding it.' };
  }

  const normalizedDuplicate = redacted.text.toLowerCase();
  const isDuplicate = existingEntries.some(
    (entry) => entry.date === safeDate && String(entry.text || '').toLowerCase() === normalizedDuplicate
  );
  if (isDuplicate) {
    return { ok: false, duplicate: true, error: 'That same dated note is already in your chronology.' };
  }

  const entry = {
    id: `user-${safeDate}-${existingEntries.length + 1}`,
    date: safeDate,
    text: redacted.text,
    origin: 'user_entered',
    label: 'User-entered note (NOT officially confirmed status)',
    redacted: redacted.redacted || !pii.safe,
    redactedCodes: redacted.redactedCodes,
  };

  return {
    ok: true,
    entry,
    entries: [entry, ...existingEntries],
  };
}

/**
 * Builds a printable plain-text summary clearly separating:
 * 1) Verified official source references
 * 2) Flagged/unverified/stale/conflicting/unavailable references
 * 3) User-entered evidence checklist & chronology (never presented as official status)
 */
export function buildPrintableExceptionSummary({
  category,
  homeState,
  destinationState,
  evidenceNotes = {},
  checkedEvidence = {},
  timeline = [],
  escalationSteps = [],
  evaluatedSources = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeHome = redactSensitiveText(homeState || 'Not provided', { max: 80, multiline: false }).text;
  const safeDest = redactSensitiveText(destinationState || 'Not provided', { max: 80, multiline: false }).text;
  const { required, optional } = splitEvidenceForCategory(category?.id);

  const verifiedSources = evaluatedSources.filter((s) => s.canPresentAsCurrentVerified);
  const flaggedSources = evaluatedSources.filter((s) => !s.canPresentAsCurrentVerified);

  const lines = [
    'Migrant Worker Ration Portability Exception Resolution Summary',
    '==============================================================',
    `Prepared on: ${referenceDate}`,
    `Catalog version: ${GUIDE_CATALOG_VERSION}`,
    '',
    'NOTICE: Independent citizen preparation summary from Civic Help Setu.',
    'This is NOT an official application, complaint receipt, eligibility decision,',
    'approval, or live government status confirmation.',
    '',
    '1. PORTABILITY CONTEXT (USER-ENTERED)',
    `Home / issuing State or UT: ${safeHome}`,
    `Destination State or UT: ${safeDest}`,
    `Failure category: ${category?.label || 'Not selected'}`,
    '',
    '2. REQUIRED EVIDENCE CHECKLIST (USER-ENTERED — NOT OFFICIAL STATUS)',
    ...required.map((item) => {
      const done = Boolean(checkedEvidence[item.id]);
      const note = redactSensitiveText(evidenceNotes[item.id] || '', { max: 180, multiline: false }).text;
      return `${done ? '[x]' : '[ ]'} [REQUIRED] ${item.label}${note ? ` — Note: ${note}` : ''}`;
    }),
    '',
    '3. OPTIONAL EVIDENCE CHECKLIST (USER-ENTERED — NOT OFFICIAL STATUS)',
    ...optional.map((item) => {
      const done = Boolean(checkedEvidence[item.id]);
      const note = redactSensitiveText(evidenceNotes[item.id] || '', { max: 180, multiline: false }).text;
      return `${done ? '[x]' : '[ ]'} [OPTIONAL] ${item.label}${note ? ` — Note: ${note}` : ''}`;
    }),
    '',
    '4. USER-ENTERED CHRONOLOGY (NOT OFFICIALLY CONFIRMED)',
    ...(timeline.length > 0
      ? timeline.map((entry) => `- ${entry.date}: ${redactSensitiveText(entry.text, { max: 240, multiline: false }).text} [User-entered]`)
      : ['- No dated entries added.']),
    '',
    '5. SUGGESTED ESCALATION ORDER (GENERAL GUIDANCE)',
    ...escalationSteps.map(
      (step, idx) => `${idx + 1}. [${JURISDICTION_LABELS[step.jurisdiction] || step.jurisdiction}] ${step.title} — ${step.action}`
    ),
    '',
    '6. VERIFIED OFFICIAL SOURCE REFERENCES',
    ...(verifiedSources.length > 0
      ? verifiedSources.map(
          (src) =>
            `- [${JURISDICTION_LABELS[src.jurisdiction]}] ${src.title} | Authority: ${src.issuingAuthority} | Verified: ${src.lastVerifiedAt} | URL: ${src.safeUrl}`
        )
      : ['- None matched currently verified status.']),
    '',
    '7. FLAGGED / STALE / CONFLICTING / UNAVAILABLE REFERENCES (VERIFY DIRECTLY)',
    ...(flaggedSources.length > 0
      ? flaggedSources.map(
          (src) =>
            `- [${src.effectiveStatus.toUpperCase()}] [${JURISDICTION_LABELS[src.jurisdiction]}] ${src.title} | Flags: ${src.flagReasons.join(', ')} | Last checked: ${src.lastVerifiedAt || 'none'} | URL: ${src.safeUrl || 'unavailable'}`
        )
      : ['- None flagged.']),
    '',
    'PRIVACY REMINDER: Never share Aadhaar numbers, OTPs, passwords, full ration card numbers, bank account numbers, or unredacted identity documents.',
  ];

  return lines.join('\n');
}

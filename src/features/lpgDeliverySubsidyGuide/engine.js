/**
 * @file engine.js
 * @description Pure domain engine for validation, source freshness/expiry evaluation,
 * duplicate detection, jurisdiction separation, permission-checked reviewer updates,
 * amendment history tracking, and citizen journey progress (#6126).
 */

import {
  DEFAULT_STALE_THRESHOLD_DAYS,
  ISSUE_CATEGORIES,
  JURISDICTIONS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { sanitizeExternalUrl, sanitizeUserInput } from './privacy.js';

const VALID_CATEGORY_IDS = new Set(ISSUE_CATEGORIES.map((c) => c.id));
const VALID_JURISDICTION_IDS = new Set(JURISDICTIONS.map((j) => j.id));
const VALID_STATUS_IDS = new Set(VERIFICATION_STATUSES.map((s) => s.id));
const REVIEWER_ROLES = new Set(['reviewer', 'maintainer']);
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const NON_OVERRIDABLE_STATUSES = new Set([
  'superseded',
  'conflicting',
  'incomplete',
  'unavailable',
  'unverified',
]);

function parseIsoDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string' || !ISO_DATE_PATTERN.test(dateStr)) {
    return null;
  }
  const timestamp = Date.parse(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(timestamp)) return null;
  const check = new Date(timestamp).toISOString().slice(0, 10);
  return check === dateStr ? new Date(timestamp) : null;
}

/**
 * Validates a public LPG source record for provenance completeness, safe URLs,
 * valid ISO dates, and non-future verification timestamps.
 */
export function validateSourceRecord(record, { asOfDate = new Date().toISOString().slice(0, 10) } = {}) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [] };
  }

  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Missing record id.');
  }
  if (!record.title || typeof record.title !== 'string' || !record.title.trim()) {
    errors.push('Missing record title.');
  }
  if (!VALID_CATEGORY_IDS.has(record.category)) {
    errors.push(`Invalid category: "${record.category || ''}".`);
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string' || !record.issuingAuthority.trim()) {
    errors.push('Missing issuing authority.');
  }
  if (!VALID_JURISDICTION_IDS.has(record.jurisdiction)) {
    errors.push(`Invalid jurisdiction: "${record.jurisdiction || ''}".`);
  }
  if (!VALID_STATUS_IDS.has(record.verificationStatus)) {
    errors.push(`Invalid verification status: "${record.verificationStatus || ''}".`);
  }

  if (record.sourceUrl) {
    const safeUrl = sanitizeExternalUrl(record.sourceUrl);
    if (!safeUrl) {
      errors.push('Source URL must be a valid https:// URL.');
    }
  } else if (record.guidanceKind === 'verified_source' && !['unavailable', 'incomplete'].includes(record.verificationStatus)) {
    warnings.push('Verified-source record is missing an official source URL and should be marked incomplete or unavailable.');
  }

  const refDate = parseIsoDate(asOfDate) || new Date();

  if (record.publicationDate !== null && record.publicationDate !== undefined && record.publicationDate !== '') {
    const pubDate = parseIsoDate(record.publicationDate);
    if (!pubDate) {
      errors.push(`Invalid publicationDate: "${record.publicationDate}". Use YYYY-MM-DD.`);
    }
  }

  if (record.effectiveDate !== null && record.effectiveDate !== undefined && record.effectiveDate !== '') {
    const effDate = parseIsoDate(record.effectiveDate);
    if (!effDate) {
      errors.push(`Invalid effectiveDate: "${record.effectiveDate}". Use YYYY-MM-DD.`);
    }
  }

  if (record.lastVerifiedAt !== null && record.lastVerifiedAt !== undefined && record.lastVerifiedAt !== '') {
    const verifiedDate = parseIsoDate(record.lastVerifiedAt);
    if (!verifiedDate) {
      errors.push(`Invalid lastVerifiedAt: "${record.lastVerifiedAt}". Use YYYY-MM-DD.`);
    } else if (verifiedDate.getTime() > refDate.getTime()) {
      errors.push('lastVerifiedAt cannot be in the future.');
    }
  } else if (record.verificationStatus === 'verified') {
    errors.push('A record marked "verified" must include a lastVerifiedAt timestamp.');
  }

  if (record.nextReviewDate !== null && record.nextReviewDate !== undefined && record.nextReviewDate !== '') {
    if (!parseIsoDate(record.nextReviewDate)) {
      errors.push(`Invalid nextReviewDate: "${record.nextReviewDate}". Use YYYY-MM-DD.`);
    }
  }

  if (!record.summary || typeof record.summary !== 'string' || !record.summary.trim()) {
    warnings.push('Record summary is empty.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Evaluates source freshness and expiry while preserving explicit review statuses
 * (`superseded`, `conflicting`, `incomplete`, `unavailable`, `unverified`).
 */
export function evaluateFreshness(
  record,
  asOfDate = new Date().toISOString().slice(0, 10),
  maxAgeDays = DEFAULT_STALE_THRESHOLD_DAYS
) {
  if (!record || typeof record !== 'object') {
    return {
      effectiveStatus: 'incomplete',
      isStale: true,
      ageDays: null,
      needsReview: true,
      reason: 'Record is missing or malformed.',
    };
  }

  const baseStatus = record.verificationStatus || 'unverified';
  const refDate = parseIsoDate(asOfDate) || new Date();
  const verifiedDate = parseIsoDate(record.lastVerifiedAt);
  const reviewDate = parseIsoDate(record.nextReviewDate);
  const ageDays = verifiedDate
    ? Math.floor((refDate.getTime() - verifiedDate.getTime()) / 86400000)
    : null;

  if (NON_OVERRIDABLE_STATUSES.has(baseStatus)) {
    const reasons = {
      superseded: 'Historical/superseded record retained for version history.',
      conflicting: record.conflictNote || 'Multiple authoritative sources disagree.',
      incomplete: 'Required provenance or jurisdiction details are incomplete.',
      unavailable: 'Official source page was unavailable or not yet read.',
      unverified: 'General guidance or unverified entry — not an official order.',
    };
    return {
      effectiveStatus: baseStatus,
      isStale: ageDays !== null && ageDays > maxAgeDays,
      ageDays,
      needsReview: baseStatus !== 'superseded',
      reason: reasons[baseStatus],
    };
  }

  if (!verifiedDate) {
    return {
      effectiveStatus: 'incomplete',
      isStale: true,
      ageDays: null,
      needsReview: true,
      reason: 'Missing last-verified timestamp.',
    };
  }

  if (reviewDate && refDate.getTime() > reviewDate.getTime()) {
    return {
      effectiveStatus: 'stale',
      isStale: true,
      ageDays,
      needsReview: true,
      reason: `Past scheduled review date (${record.nextReviewDate}).`,
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      effectiveStatus: 'stale',
      isStale: true,
      ageDays,
      needsReview: true,
      reason: `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review window).`,
    };
  }

  return {
    effectiveStatus: baseStatus,
    isStale: false,
    ageDays,
    needsReview: baseStatus === 'pending_review',
    reason:
      baseStatus === 'pending_review'
        ? `Awaiting maintainer review (checked ${ageDays} days ago).`
        : `Verified within review window (${ageDays} days ago).`,
  };
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapScore(a, b) {
  const tokensA = new Set(normalizeText(a).split(' ').filter((t) => t.length > 2));
  const tokensB = new Set(normalizeText(b).split(' ').filter((t) => t.length > 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let shared = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) shared += 1;
  }
  return shared / Math.max(tokensA.size, tokensB.size);
}

/**
 * Detects duplicate public records by ID, canonical (authority, URL, category),
 * or high title similarity within the same jurisdiction.
 */
export function detectDuplicateRecords(existingRecords = [], candidate) {
  if (!candidate || typeof candidate !== 'object') return [];
  const matches = [];
  const candidateId = normalizeText(candidate.id);
  const candidateUrl = sanitizeExternalUrl(candidate.sourceUrl).toLowerCase();
  const candidateAuthority = normalizeText(candidate.issuingAuthority);

  for (const existing of existingRecords) {
    if (!existing) continue;
    const reasons = [];

    if (candidateId && normalizeText(existing.id) === candidateId) {
      reasons.push('same_id');
    }

    const existingUrl = sanitizeExternalUrl(existing.sourceUrl).toLowerCase();
    if (
      candidateUrl &&
      existingUrl === candidateUrl &&
      normalizeText(existing.issuingAuthority) === candidateAuthority &&
      existing.category === candidate.category
    ) {
      reasons.push('same_authority_url_category');
    }

    if (
      existing.jurisdiction === candidate.jurisdiction &&
      existing.category === candidate.category &&
      tokenOverlapScore(existing.title, candidate.title) >= 0.85
    ) {
      reasons.push('similar_title_in_scope');
    }

    if (reasons.length > 0) {
      matches.push({
        existingId: existing.id,
        existingTitle: existing.title,
        reasons,
      });
    }
  }

  return matches;
}

/**
 * Filters records while keeping jurisdiction scopes and guidance kinds explicit.
 */
export function filterRecords(
  records = [],
  {
    category = 'all',
    jurisdiction = 'all',
    agency = 'all',
    status = 'all',
    guidanceKind = 'all',
    query = '',
    asOfDate = new Date().toISOString().slice(0, 10),
    maxAgeDays = DEFAULT_STALE_THRESHOLD_DAYS,
  } = {}
) {
  const normalizedQuery = normalizeText(query);

  return records
    .map((record) => ({
      ...record,
      freshness: evaluateFreshness(record, asOfDate, maxAgeDays),
    }))
    .filter((record) => {
      if (category !== 'all' && record.category !== category) return false;
      if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction) return false;
      if (agency !== 'all' && record.agencyCode !== agency) return false;
      if (guidanceKind !== 'all' && record.guidanceKind !== guidanceKind) return false;
      if (status !== 'all' && record.freshness.effectiveStatus !== status) return false;
      if (normalizedQuery) {
        const haystack = normalizeText(
          `${record.title} ${record.issuingAuthority} ${record.summary} ${record.jurisdictionLabel} ${record.reviewerNotes || ''}`
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
}

/**
 * Separates records strictly into national, state, district, municipal, and agency groups.
 */
export function groupRecordsByJurisdiction(records = []) {
  return JURISDICTIONS.map((jurisdiction) => ({
    ...jurisdiction,
    records: records.filter((record) => record.jurisdiction === jurisdiction.id),
  })).filter((group) => group.records.length > 0);
}

/**
 * Applies a permission-gated reviewer action to a public record, preserving version
 * snapshots, redacting reviewer notes, and appending an auditable change history entry.
 */
export function applyReviewerAction(
  records = [],
  { recordId, nextStatus, reviewerNote, timestamp = new Date().toISOString().slice(0, 10) } = {},
  actor = { role: 'citizen' }
) {
  if (!actor || !REVIEWER_ROLES.has(actor.role)) {
    return {
      ok: false,
      code: 'PERMISSION_DENIED',
      error: 'Only reviewers or maintainers can change public record status or add reviewer notes.',
      records,
    };
  }

  if (!VALID_STATUS_IDS.has(nextStatus)) {
    return {
      ok: false,
      code: 'INVALID_STATUS',
      error: `Invalid verification status: "${nextStatus || ''}".`,
      records,
    };
  }

  const targetIndex = records.findIndex((r) => r.id === recordId);
  if (targetIndex === -1) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: `Record "${recordId || ''}" was not found.`,
      records,
    };
  }

  const cleanNoteResult = sanitizeUserInput(reviewerNote || '');
  const trimmedNote = cleanNoteResult.sanitized.trim();
  if (!trimmedNote) {
    return {
      ok: false,
      code: 'NOTE_REQUIRED',
      error: 'A reviewer note explaining the decision is required for auditability.',
      records,
    };
  }

  const current = records[targetIndex];
  const candidate = {
    ...current,
    verificationStatus: nextStatus,
    lastVerifiedAt: nextStatus === 'verified' ? timestamp : current.lastVerifiedAt,
  };
  const validation = validateSourceRecord(candidate, { asOfDate: timestamp });
  if (!validation.valid) {
    return {
      ok: false,
      code: 'VALIDATION_FAILED',
      error: validation.errors.join(' '),
      records,
    };
  }

  const nextVersion = (current.version || 1) + 1;
  const auditEntry = {
    version: nextVersion,
    at: timestamp,
    actorRole: actor.role,
    action: 'status_reviewed',
    previousStatus: current.verificationStatus,
    nextStatus,
    note: trimmedNote,
    redactedSensitiveCount: cleanNoteResult.redactedCount,
  };

  const updatedRecord = {
    ...candidate,
    version: nextVersion,
    reviewerNotes: trimmedNote,
    amendmentHistory: [...(current.amendmentHistory || []), auditEntry],
  };

  const nextRecords = records.slice();
  nextRecords[targetIndex] = updatedRecord;

  return {
    ok: true,
    code: 'UPDATED',
    record: updatedRecord,
    auditEntry,
    redactedCount: cleanNoteResult.redactedCount,
    records: nextRecords,
  };
}

/**
 * Adds a validated, non-duplicate public record (reviewer/maintainer only).
 */
export function addReviewedPublicRecord(
  records = [],
  candidate,
  actor = { role: 'citizen' },
  { asOfDate = new Date().toISOString().slice(0, 10) } = {}
) {
  if (!actor || !REVIEWER_ROLES.has(actor.role)) {
    return {
      ok: false,
      code: 'PERMISSION_DENIED',
      error: 'Only reviewers or maintainers can add public source records.',
      records,
    };
  }

  const validation = validateSourceRecord(candidate, { asOfDate });
  if (!validation.valid) {
    return {
      ok: false,
      code: 'VALIDATION_FAILED',
      errors: validation.errors,
      error: validation.errors.join(' '),
      records,
    };
  }

  const duplicates = detectDuplicateRecords(records, candidate);
  if (duplicates.length > 0) {
    return {
      ok: false,
      code: 'DUPLICATE_DETECTED',
      duplicates,
      error: `Duplicate detected against existing record "${duplicates[0].existingId}".`,
      records,
    };
  }

  const cleanSummary = sanitizeUserInput(candidate.summary || '').sanitized.trim();
  const cleanNote = sanitizeUserInput(candidate.reviewerNotes || 'Added after review.').sanitized.trim();
  const newRecord = {
    ...candidate,
    sourceUrl: sanitizeExternalUrl(candidate.sourceUrl),
    summary: cleanSummary,
    reviewerNotes: cleanNote,
    version: 1,
    amendmentHistory: [
      {
        version: 1,
        at: asOfDate,
        actorRole: actor.role,
        action: 'record_added',
        previousStatus: null,
        nextStatus: candidate.verificationStatus,
        note: cleanNote,
      },
    ],
  };

  return {
    ok: true,
    code: 'ADDED',
    record: newRecord,
    records: [...records, newRecord],
  };
}

/**
 * Computes guided checklist & required-vs-optional evidence progress.
 */
export function computeJourneyProgress(path, completedStepIds = [], checkedEvidenceIds = []) {
  if (!path || !Array.isArray(path.steps) || !Array.isArray(path.evidence)) {
    return {
      completedSteps: 0,
      totalSteps: 0,
      stepPercent: 0,
      requiredEvidenceDone: 0,
      requiredEvidenceTotal: 0,
      optionalEvidenceDone: 0,
      optionalEvidenceTotal: 0,
      nextStep: null,
    };
  }

  const doneStepsSet = new Set(completedStepIds);
  const doneEvidenceSet = new Set(checkedEvidenceIds);

  const completedSteps = path.steps.filter((s) => doneStepsSet.has(s.id)).length;
  const totalSteps = path.steps.length;
  const requiredItems = path.evidence.filter((e) => e.required);
  const optionalItems = path.evidence.filter((e) => !e.required);
  const nextStep = path.steps.find((s) => !doneStepsSet.has(s.id)) || null;

  return {
    completedSteps,
    totalSteps,
    stepPercent: totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100),
    requiredEvidenceDone: requiredItems.filter((e) => doneEvidenceSet.has(e.id)).length,
    requiredEvidenceTotal: requiredItems.length,
    optionalEvidenceDone: optionalItems.filter((e) => doneEvidenceSet.has(e.id)).length,
    optionalEvidenceTotal: optionalItems.length,
    nextStep,
  };
}

/**
 * Creates a sanitized, explicitly user-entered chronology entry (never official case status).
 */
export function createChronologyEntry({ date = '', note = '', category = 'delivery' } = {}) {
  const cleanNote = sanitizeUserInput(note);
  const trimmedNote = cleanNote.sanitized.trim();
  if (!trimmedNote) {
    return {
      ok: false,
      error: 'Enter a short non-sensitive note before adding to your chronology.',
      redactedCount: cleanNote.redactedCount,
      detectedTypes: cleanNote.detectedTypes,
    };
  }

  const safeDate = date && parseIsoDate(date) ? date : '';
  return {
    ok: true,
    entry: {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: safeDate,
      category: VALID_CATEGORY_IDS.has(category) ? category : 'delivery',
      note: trimmedNote,
      sourceType: 'user_entered',
      officialStatus: false,
      createdAt: new Date().toISOString().slice(0, 10),
    },
    redactedCount: cleanNote.redactedCount,
    detectedTypes: cleanNote.detectedTypes,
  };
}

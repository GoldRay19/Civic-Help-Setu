/**
 * Domain engine for the E-Waste Collection Centre Authorization and Handover
 * Receipt Directory (#6112).
 *
 * Pure, testable functions covering:
 * - Strict record validation & source provenance checks
 * - Freshness, source expiry, stale, incomplete, conflicting, superseded, and unavailable states
 * - Duplicate detection across issuing authority, name, jurisdiction, and evidence ref
 * - Jurisdiction-tier separation (national / state / district / municipal / agency)
 * - Amendment & version history preservation (append-only, never drops prior versions)
 * - Reviewer notes, review flags, and RBAC-guarded auditable change history
 * - User-entered handover evidence chronology strictly separated from official status
 * - Plain-text printable summary generation
 */

import { isOfficialSource } from '../../services/correctionBannerService.js';
import { formatVerificationDate } from '../../services/sourceVerificationService.js';
import { parseStrictIsoDate } from '../../services/ewasteCollectionService.js';
import {
  PermissionDeniedError,
  getCurrentActor,
  resolveActorJurisdictions,
  roleOf,
} from '../../services/accessControl.js';
import {
  DEVICE_CATEGORIES,
  HANDLER_TYPES,
  JURISDICTION_LEVELS,
  REVIEW_FLAG_REASONS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  cleanLine,
  cleanParagraph,
  cleanUrl,
  findSensitiveDataIssues,
  hasDisallowedUpload,
  redactForLogs,
} from './privacy.js';

export const AGING_DAYS = 90;
export const STALE_DAYS = 180;

const VALID_JURISDICTIONS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const VALID_HANDLER_TYPES = new Set(HANDLER_TYPES.map((h) => h.id));
const VALID_CATEGORIES = new Set(DEVICE_CATEGORIES.map((c) => c.id));
const VALID_STATUSES = new Set(VERIFICATION_STATUSES);
const VALID_FLAG_REASONS = new Set(REVIEW_FLAG_REASONS.map((r) => r.id));

const DIRECTORY_PERMISSIONS = Object.freeze({
  'ewasteDirectory.flag': ['citizen', 'admin'],
  'ewasteDirectory.review': ['admin'],
  'ewasteDirectory.audit': ['admin'],
});

function toUtcDayMs(referenceDate = new Date()) {
  const date = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(date.getTime())) {
    return Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  }
  return Date.parse(`${date.toISOString().slice(0, 10)}T00:00:00Z`);
}

function isoDay(referenceDate = new Date()) {
  const date = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

/**
 * Deny-by-default RBAC helper reusing accessControl.js actor state.
 */
export function checkDirectoryPermission(action, actor = getCurrentActor(), jurisdictionCode = '') {
  if (!Object.prototype.hasOwnProperty.call(DIRECTORY_PERMISSIONS, action)) {
    return 'unknown-action';
  }
  if (!actor || typeof actor !== 'object') {
    return 'unauthenticated';
  }
  const role = roleOf(actor);
  if (!DIRECTORY_PERMISSIONS[action].includes(role)) {
    return 'forbidden';
  }
  // If an admin has explicit jurisdiction scoping assigned, enforce boundary.
  if (role === 'admin' && action === 'ewasteDirectory.review' && jurisdictionCode) {
    const scoped = resolveActorJurisdictions(actor);
    if (scoped.length > 0 && !scoped.includes('*') && !scoped.includes(jurisdictionCode)) {
      return 'forbidden';
    }
  }
  return 'ok';
}

export function requireDirectoryPermission(action, actor = getCurrentActor(), jurisdictionCode = '') {
  const check = checkDirectoryPermission(action, actor, jurisdictionCode);
  if (check !== 'ok') {
    throw new PermissionDeniedError(action, check);
  }
}

/**
 * Evaluates freshness of a last-verified timestamp and optional validUntil expiry date.
 */
export function evaluateRecordFreshness(record, referenceDate = new Date()) {
  const refMs = toUtcDayMs(referenceDate);
  const lastVerifiedMs = parseStrictIsoDate(record?.lastVerified);
  const validUntilMs = parseStrictIsoDate(record?.validUntil);
  const hasValidUntil = Boolean(record?.validUntil);

  let freshness = 'unknown';
  let ageDays = null;
  let invalidLastVerified = false;
  let needsRecheck = false;

  if (Number.isNaN(lastVerifiedMs)) {
    invalidLastVerified = true;
    needsRecheck = true;
  } else {
    ageDays = Math.floor((refMs - lastVerifiedMs) / 86400000);
    if (ageDays < 0) {
      freshness = 'future-dated';
      invalidLastVerified = true;
      needsRecheck = true;
    } else if (ageDays <= AGING_DAYS) {
      freshness = 'fresh';
    } else if (ageDays <= STALE_DAYS) {
      freshness = 'aging';
    } else {
      freshness = 'stale';
      needsRecheck = true;
    }
  }

  let expiryStatus = 'unspecified';
  if (hasValidUntil) {
    if (Number.isNaN(validUntilMs)) {
      expiryStatus = 'invalid';
      needsRecheck = true;
    } else if (validUntilMs < refMs) {
      expiryStatus = 'expired';
      needsRecheck = true;
    } else {
      expiryStatus = 'within-listed-period';
    }
  }

  return {
    freshness,
    ageDays,
    invalidLastVerified,
    expiryStatus,
    needsRecheck,
    formattedLastVerified: invalidLastVerified
      ? 'Date missing or invalid'
      : formatVerificationDate(record.lastVerified) || record.lastVerified,
    formattedValidUntil: hasValidUntil && !Number.isNaN(validUntilMs)
      ? formatVerificationDate(record.validUntil) || record.validUntil
      : hasValidUntil
        ? 'Invalid date'
        : 'Not published',
  };
}

/**
 * Validates an authorization directory record and computes its effective status.
 * Never marks a record `verified` without an official https .gov.in/.nic.in URL,
 * verified evidence, valid non-future lastVerified date, and non-expired validUntil.
 */
export function validateAuthorizationRecord(raw, referenceDate = new Date()) {
  if (!raw || typeof raw !== 'object') {
    return {
      ok: false,
      structuralErrors: ['Record must be an object.'],
      reviewFlags: ['invalid_record'],
      effectiveStatus: 'incomplete',
    };
  }

  if (hasDisallowedUpload(raw)) {
    return {
      ok: false,
      structuralErrors: ['Records cannot attach personal documents or uploaded files.'],
      reviewFlags: ['disallowed_upload'],
      effectiveStatus: 'incomplete',
    };
  }

  const structuralErrors = [];
  const reviewFlags = [];

  const id = cleanLine(raw.id, 80);
  const name = cleanLine(raw.name, 160);
  const issuingAuthority = cleanLine(raw.issuingAuthority, 160);
  const jurisdictionLevel = cleanLine(raw.jurisdictionLevel, 40);
  const jurisdictionCode = cleanLine(raw.jurisdictionCode, 60);
  const jurisdictionLabel = cleanLine(raw.jurisdictionLabel, 120);
  const handlerType = cleanLine(raw.handlerType, 40);

  if (!id) structuralErrors.push('Missing record id.');
  if (!name) structuralErrors.push('Missing record name.');
  if (!issuingAuthority) structuralErrors.push('Missing issuing authority.');
  if (!VALID_JURISDICTIONS.has(jurisdictionLevel)) {
    structuralErrors.push('Unsupported jurisdiction level (must be national, state, district, municipal, or agency).');
  }
  if (!jurisdictionCode || !jurisdictionLabel) {
    structuralErrors.push('Missing jurisdiction code or label.');
  }
  if (!VALID_HANDLER_TYPES.has(handlerType)) {
    structuralErrors.push('Unsupported handler type.');
  }

  // Sensitive data check across public text fields
  const publicText = [
    name,
    issuingAuthority,
    raw.accessNote,
    raw.hoursNote,
    raw.evidenceReference,
    raw.collectionPoint?.address,
    raw.collectionPoint?.locality,
  ]
    .filter((v) => typeof v === 'string')
    .join(' ');
  const sensitiveIssues = findSensitiveDataIssues(publicText);
  if (sensitiveIssues.length > 0) {
    structuralErrors.push('Public record contains potentially sensitive personal data or credentials.');
  }

  const sourceUrl = cleanUrl(raw.sourceUrl);
  const officialSource = Boolean(sourceUrl) && isOfficialSource(sourceUrl);
  const sourceName = cleanLine(raw.sourceName, 160);

  if (!sourceUrl || !sourceName) {
    reviewFlags.push('incomplete');
  } else if (!officialSource) {
    reviewFlags.push('unverified');
  }

  // Date ordering validation
  const pubMs = raw.publicationDate ? parseStrictIsoDate(raw.publicationDate) : null;
  const effMs = raw.effectiveDate ? parseStrictIsoDate(raw.effectiveDate) : null;
  const endMs = raw.validUntil ? parseStrictIsoDate(raw.validUntil) : null;

  if (raw.publicationDate && Number.isNaN(pubMs)) reviewFlags.push('incomplete');
  if (raw.effectiveDate && Number.isNaN(effMs)) reviewFlags.push('incomplete');
  if (raw.validUntil && Number.isNaN(endMs)) reviewFlags.push('incomplete');
  // Keep endMs < effMs invalid; note that a compiled directory PDF may be published
  // after an individual authorisation was originally issued (effMs < pubMs is valid).
  if (Number.isFinite(effMs) && Number.isFinite(endMs) && endMs < effMs) {
    structuralErrors.push('Valid-until date cannot be earlier than effective date.');
  }

  const freshnessInfo = evaluateRecordFreshness(raw, referenceDate);
  if (freshnessInfo.invalidLastVerified) reviewFlags.push('incomplete');
  if (freshnessInfo.freshness === 'stale') reviewFlags.push('stale');
  if (freshnessInfo.expiryStatus === 'expired') reviewFlags.push('expired');

  if (raw.availabilityState === 'unavailable') reviewFlags.push('unavailable');
  if (raw.evidenceVerified !== true || !cleanLine(raw.evidenceReference, 160)) {
    reviewFlags.push('unverified');
  }

  const requestedStatus = VALID_STATUSES.has(raw.verificationStatus) ? raw.verificationStatus : 'unverified';
  if (requestedStatus === 'superseded') reviewFlags.push('superseded');
  if (requestedStatus === 'conflicting') reviewFlags.push('conflicting');
  if (requestedStatus === 'stale') reviewFlags.push('stale');
  if (requestedStatus === 'unavailable') reviewFlags.push('unavailable');
  if (requestedStatus === 'incomplete') reviewFlags.push('incomplete');
  if (requestedStatus === 'unverified') reviewFlags.push('unverified');

  // Determine single primary status by highest caution priority.
  const priorityOrder = [
    'conflicting',
    'superseded',
    'expired',
    'unavailable',
    'unverified',
    'incomplete',
    'stale',
  ];
  let effectiveStatus = 'verified';
  for (const status of priorityOrder) {
    if (reviewFlags.includes(status)) {
      effectiveStatus = status;
      break;
    }
  }

  const uniqueFlags = Array.from(new Set(reviewFlags));
  const isVerifiedOfficial =
    structuralErrors.length === 0 &&
    effectiveStatus === 'verified' &&
    officialSource &&
    raw.evidenceVerified === true &&
    raw.contentKind !== 'general_guidance';

  return {
    ok: structuralErrors.length === 0,
    structuralErrors,
    reviewFlags: uniqueFlags,
    effectiveStatus,
    isVerifiedOfficial,
    officialSource,
    sourceUrl,
    freshnessInfo,
  };
}

/**
 * Normalizes a string key for duplicate detection.
 */
function normKey(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Detects duplicate records using:
 * 1) Same normalized authority + name + jurisdictionCode
 * 2) Same non-empty evidenceReference (excluding generic placeholders)
 * 3) Same physical collection-point address, even if a directory uses a different operator name
 */
export function detectDuplicates(records = []) {
  const groups = [];
  const byIdentity = new Map();
  const byEvidence = new Map();
  const byCollectionPoint = new Map();

  for (const record of records) {
    if (!record?.id) continue;
    const idKey = `${normKey(record.issuingAuthority)}|${normKey(record.name)}|${normKey(record.jurisdictionCode)}`;
    if (idKey !== '||') {
      if (!byIdentity.has(idKey)) byIdentity.set(idKey, []);
      byIdentity.get(idKey).push(record.id);
    }

    const evRef = normKey(record.evidenceReference);
    if (evRef && evRef.length >= 6 && !['general ulb guidance', 'conflict pending review'].includes(evRef)) {
      if (!byEvidence.has(evRef)) byEvidence.set(evRef, []);
      byEvidence.get(evRef).push(record.id);
    }

    const pointAddress = normKey(record.collectionPoint?.address);
    // Ignore short fragments such as a city or industrial-area name. A point address
    // needs enough detail to identify a premises before it can be a duplicate signal.
    if (pointAddress.length >= 16) {
      if (!byCollectionPoint.has(pointAddress)) byCollectionPoint.set(pointAddress, []);
      byCollectionPoint.get(pointAddress).push(record.id);
    }
  }

  const seenPairs = new Set();
  for (const [key, ids] of byIdentity.entries()) {
    if (ids.length > 1) {
      const pairKey = [...ids].sort().join(',');
      seenPairs.add(pairKey);
      groups.push({ reason: 'authority_name_jurisdiction', key, recordIds: [...ids] });
    }
  }
  for (const [key, ids] of byEvidence.entries()) {
    if (ids.length > 1) {
      const pairKey = [...ids].sort().join(',');
      if (!seenPairs.has(pairKey)) {
        seenPairs.add(pairKey);
        groups.push({ reason: 'evidence_reference', key, recordIds: [...ids] });
      }
    }
  }

  for (const [key, ids] of byCollectionPoint.entries()) {
    if (ids.length > 1) {
      const pairKey = [...ids].sort().join(',');
      const existing = groups.find((group) => [...group.recordIds].sort().join(',') === pairKey);
      if (existing) {
        existing.reasons = [...new Set([...(existing.reasons || [existing.reason]), 'collection_point_address'])];
      } else {
        groups.push({
          reason: 'collection_point_address',
          reasons: ['collection_point_address'],
          key,
          recordIds: [...ids],
        });
      }
    }
  }

  for (const group of groups) {
    if (!group.reasons) group.reasons = [group.reason];
  }

  const flaggedIds = new Set(groups.flatMap((g) => g.recordIds));
  return { groups, flaggedIds };
}

/**
 * Builds the validated, duplicate-checked, jurisdiction-separated directory model.
 */
export function buildAuthorizationDirectory(rawEntries = [], referenceDate = new Date()) {
  const list = Array.isArray(rawEntries) ? rawEntries : [];
  const validRecords = [];
  const rejectedRecords = [];

  for (const raw of list) {
    const check = validateAuthorizationRecord(raw, referenceDate);
    if (!check.ok) {
      rejectedRecords.push({
        id: cleanLine(raw?.id, 80) || 'unknown',
        errors: check.structuralErrors,
      });
      continue;
    }

    const acceptedCategories = Array.isArray(raw.acceptedCategories)
      ? raw.acceptedCategories.filter((c) => VALID_CATEGORIES.has(c))
      : [];

    const versionHistory = Array.isArray(raw.versionHistory)
      ? raw.versionHistory.map((v) => ({
          version: Number(v.version) || 0,
          status: cleanLine(v.status, 30) || 'superseded',
          publicationDate: v.publicationDate || null,
          effectiveDate: v.effectiveDate || null,
          recordedAt: cleanLine(v.recordedAt, 30),
          sourceUrl: cleanUrl(v.sourceUrl),
          summary: redactForLogs(v.summary || '', 260),
        }))
      : [];

    const reviewerNotes = Array.isArray(raw.reviewerNotes)
      ? raw.reviewerNotes.map((n) => ({
          id: cleanLine(n.id, 60),
          at: cleanLine(n.at, 30),
          by: redactForLogs(n.by || 'Reviewer', 80),
          note: redactForLogs(n.note || '', 300),
        }))
      : [];

    const changeHistory = Array.isArray(raw.changeHistory)
      ? raw.changeHistory.map((c) => ({
          at: cleanLine(c.at, 30),
          by: redactForLogs(c.by || 'System', 80),
          action: cleanLine(c.action, 40),
          version: Number(c.version) || 1,
          summary: redactForLogs(c.summary || '', 260),
        }))
      : [];

    validRecords.push({
      id: cleanLine(raw.id, 80),
      name: cleanLine(raw.name, 160),
      handlerType: cleanLine(raw.handlerType, 40),
      contentKind: raw.contentKind === 'official_source' && check.officialSource
        ? 'official_source'
        : 'general_guidance',
      issuingAuthority: cleanLine(raw.issuingAuthority, 160),
      jurisdictionLevel: cleanLine(raw.jurisdictionLevel, 40),
      jurisdictionCode: cleanLine(raw.jurisdictionCode, 60),
      jurisdictionLabel: cleanLine(raw.jurisdictionLabel, 120),
      sourceName: cleanLine(raw.sourceName, 160) || 'Source not specified',
      sourceUrl: check.sourceUrl,
      officialSource: check.officialSource,
      publicationDate: raw.publicationDate || null,
      effectiveDate: raw.effectiveDate || null,
      validUntil: raw.validUntil || null,
      lastVerified: raw.lastVerified || null,
      effectiveStatus: check.effectiveStatus,
      isVerifiedOfficial: check.isVerifiedOfficial,
      reviewFlags: check.reviewFlags,
      freshnessInfo: check.freshnessInfo,
      evidenceReference: cleanLine(raw.evidenceReference, 160),
      evidenceType: cleanLine(raw.evidenceType, 80),
      evidenceVerified: raw.evidenceVerified === true,
      acceptedCategories,
      collectionPoint: raw.collectionPoint && typeof raw.collectionPoint === 'object'
        ? {
            address: cleanLine(raw.collectionPoint.address, 320),
            locality: cleanLine(raw.collectionPoint.locality, 120),
          }
        : null,
      duplicateReasons: [],
      hoursNote: cleanLine(raw.hoursNote, 200),
      accessNote: cleanLine(raw.accessNote, 320),
      availabilityState: raw.availabilityState === 'unavailable' ? 'unavailable' : 'available',
      version: Number(raw.version) || 1,
      versionHistory,
      reviewerNotes,
      changeHistory,
      isDuplicate: false,
    });
  }

  const duplicates = detectDuplicates(validRecords);
  for (const rec of validRecords) {
    const recordGroups = duplicates.groups.filter((group) => group.recordIds.includes(rec.id));
    if (recordGroups.length > 0) {
      rec.isDuplicate = true;
      rec.duplicateReasons = [...new Set(recordGroups.flatMap((group) => group.reasons || [group.reason]))];
      if (!rec.reviewFlags.includes('duplicate')) {
        rec.reviewFlags.push('duplicate');
      }
    }
  }

  const byJurisdiction = {};
  for (const level of JURISDICTION_LEVELS) {
    byJurisdiction[level.id] = validRecords.filter((r) => r.jurisdictionLevel === level.id);
  }

  const counts = {
    total: validRecords.length,
    verifiedOfficial: validRecords.filter((r) => r.isVerifiedOfficial).length,
    needsReview: validRecords.filter((r) => !r.isVerifiedOfficial || r.isDuplicate).length,
    stale: validRecords.filter((r) => r.reviewFlags.includes('stale')).length,
    expired: validRecords.filter((r) => r.reviewFlags.includes('expired')).length,
    conflicting: validRecords.filter((r) => r.reviewFlags.includes('conflicting')).length,
    incomplete: validRecords.filter((r) => r.reviewFlags.includes('incomplete')).length,
    unavailable: validRecords.filter((r) => r.reviewFlags.includes('unavailable')).length,
    duplicates: duplicates.groups.length,
    rejected: rejectedRecords.length,
  };

  return {
    records: validRecords,
    byJurisdiction,
    rejected: rejectedRecords,
    duplicates,
    counts,
  };
}

/**
 * Filter directory records by jurisdiction level, query, handler type, category, and verification flag.
 */
export function filterDirectoryRecords(records = [], criteria = {}) {
  const list = Array.isArray(records) ? records : [];
  const jurisdiction = cleanLine(criteria.jurisdiction || 'all', 40);
  const handlerType = cleanLine(criteria.handlerType || 'all', 40);
  const category = cleanLine(criteria.category || 'all', 40);
  const statusFilter = cleanLine(criteria.status || 'all', 40);
  const verifiedOnly = Boolean(criteria.verifiedOnly);
  const query = cleanLine(criteria.query || '', 120).toLowerCase();

  return list.filter((rec) => {
    if (jurisdiction !== 'all' && rec.jurisdictionLevel !== jurisdiction) return false;
    if (handlerType !== 'all' && rec.handlerType !== handlerType) return false;
    if (category !== 'all' && !rec.acceptedCategories.includes(category)) return false;
    if (statusFilter !== 'all' && rec.effectiveStatus !== statusFilter && !rec.reviewFlags.includes(statusFilter)) {
      return false;
    }
    if (verifiedOnly && !rec.isVerifiedOfficial) return false;
    if (query) {
      const hay = [
        rec.name,
        rec.issuingAuthority,
        rec.jurisdictionLabel,
        rec.jurisdictionCode,
        rec.sourceName,
        rec.accessNote,
        rec.evidenceReference,
        rec.collectionPoint?.address,
        rec.collectionPoint?.locality,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Appends a new version/amendment to a record while preserving the previous version
 * as `superseded` in `versionHistory` and recording an auditable change log entry.
 * Enforces RBAC admin permission and jurisdiction scope.
 */
export function appendRecordVersion(record, amendment = {}, options = {}) {
  const actor = options.actor !== undefined ? options.actor : getCurrentActor();
  const now = isoDay(options.referenceDate);
  requireDirectoryPermission('ewasteDirectory.review', actor, record?.jurisdictionCode);

  if (!record || typeof record !== 'object') {
    throw new Error('Existing record is required.');
  }
  const summary = cleanParagraph(amendment.summary || '', 260);
  if (!summary || summary.length < 6) {
    throw new Error('Provide a brief amendment summary (at least 6 characters).');
  }
  if (findSensitiveDataIssues(summary).length > 0) {
    throw new Error('Amendment summary must not contain personal data or credentials.');
  }

  const archivedPrevious = {
    version: record.version || 1,
    status: 'superseded',
    publicationDate: record.publicationDate || null,
    effectiveDate: record.effectiveDate || null,
    recordedAt: now,
    sourceUrl: cleanUrl(record.sourceUrl),
    summary: `Version ${record.version || 1} superseded on ${now}.`,
  };

  const nextVersion = (Number(record.version) || 1) + 1;
  const reviewer = actor ? (actor.username || actor.fullName || actor.email || 'Reviewer') : 'Reviewer';
  const nextSourceUrl = amendment.sourceUrl !== undefined ? cleanUrl(amendment.sourceUrl) : record.sourceUrl;

  return {
    ...record,
    sourceUrl: nextSourceUrl,
    publicationDate: amendment.publicationDate ?? record.publicationDate,
    effectiveDate: amendment.effectiveDate ?? record.effectiveDate,
    validUntil: amendment.validUntil !== undefined ? amendment.validUntil : record.validUntil,
    lastVerified: amendment.lastVerified || now,
    verificationStatus: VALID_STATUSES.has(amendment.verificationStatus)
      ? amendment.verificationStatus
      : record.verificationStatus,
    version: nextVersion,
    versionHistory: [archivedPrevious, ...(record.versionHistory || [])],
    changeHistory: [
      {
        at: now,
        by: redactForLogs(reviewer, 80),
        action: 'amended',
        version: nextVersion,
        summary: redactForLogs(summary, 260),
      },
      ...(record.changeHistory || []),
    ],
  };
}

/**
 * Adds a reviewer note and updates verification status with an auditable change entry.
 * Enforces RBAC admin permission and jurisdiction scope.
 */
export function reviewAuthorizationRecord(record, update = {}, options = {}) {
  const actor = options.actor !== undefined ? options.actor : getCurrentActor();
  const now = isoDay(options.referenceDate);
  requireDirectoryPermission('ewasteDirectory.review', actor, record?.jurisdictionCode);

  if (!record || typeof record !== 'object') {
    throw new Error('Record is required.');
  }
  const nextStatus = cleanLine(update.verificationStatus || record.effectiveStatus, 30);
  if (!VALID_STATUSES.has(nextStatus)) {
    throw new Error('Unsupported verification status.');
  }
  const noteText = cleanParagraph(update.note || '', 300);
  if (!noteText || noteText.length < 5) {
    throw new Error('Enter a reviewer note (at least 5 characters).');
  }
  if (findSensitiveDataIssues(noteText).length > 0) {
    throw new Error('Reviewer note must not contain personal data, phone numbers, or credentials.');
  }

  const by = redactForLogs(actor ? (actor.username || actor.fullName || actor.email || 'Reviewer') : 'Reviewer', 80);
  const noteEntry = {
    id: `rn-${record.id}-${(record.reviewerNotes?.length || 0) + 1}`,
    at: now,
    by,
    note: redactForLogs(noteText, 300),
  };

  return {
    ...record,
    verificationStatus: nextStatus,
    effectiveStatus: nextStatus,
    lastVerified: update.markVerifiedToday ? now : record.lastVerified,
    reviewerNotes: [noteEntry, ...(record.reviewerNotes || [])],
    changeHistory: [
      {
        at: now,
        by,
        action: `status_${nextStatus}`,
        version: record.version || 1,
        summary: redactForLogs(noteText, 260),
      },
      ...(record.changeHistory || []),
    ],
  };
}

/**
 * Allows citizens or admins to flag a public record for staleness, conflict, expiry,
 * duplicate, or missing metadata. Never alters official status directly.
 */
export function flagRecordForReview(record, flagInput = {}, options = {}) {
  const actor = options.actor !== undefined ? options.actor : getCurrentActor();
  const now = isoDay(options.referenceDate);
  requireDirectoryPermission('ewasteDirectory.flag', actor, record?.jurisdictionCode);

  const reason = cleanLine(flagInput.reason, 40);
  if (!VALID_FLAG_REASONS.has(reason)) {
    throw new Error('Choose a valid review flag reason.');
  }
  const note = cleanParagraph(flagInput.note || '', 260);
  if (!note || note.length < 8) {
    throw new Error('Describe the issue briefly (at least 8 characters).');
  }
  const sensitiveIssues = findSensitiveDataIssues(note);
  if (sensitiveIssues.length > 0) {
    throw new Error(sensitiveIssues[0]);
  }

  return {
    id: `flag-${record.id}-${Date.now()}`,
    recordId: record.id,
    jurisdictionCode: record.jurisdictionCode,
    reason,
    note: redactForLogs(note, 260),
    origin: 'user_entered',
    status: 'pending_review',
    submittedAt: now,
    submittedByRole: roleOf(actor),
  };
}

/**
 * Validates a user-entered handover evidence chronology item.
 * Always rejects passwords, OTPs, full IDs, bank credentials, and file uploads.
 */
export function validateHandoverEvidence(input = {}, referenceDate = new Date()) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Evidence entry must be an object.'] };
  }
  if (hasDisallowedUpload(input)) {
    errors.push('Do not attach or upload documents, photos, or device contents.');
  }

  const channelName = cleanLine(input.channelName, 140);
  const jurisdictionLevel = cleanLine(input.jurisdictionLevel || 'district', 40);
  const eventDate = cleanLine(input.eventDate, 20);
  const deviceCategory = cleanLine(input.deviceCategory, 40);
  const itemCount = Number(input.itemCount);
  const referenceNote = cleanLine(input.referenceNote, 60);
  const summary = cleanParagraph(input.summary, 280);

  if (!channelName || channelName.length < 3) {
    errors.push('Enter the channel or centre name (at least 3 characters).');
  }
  if (!VALID_JURISDICTIONS.has(jurisdictionLevel)) {
    errors.push('Choose a valid jurisdiction level.');
  }
  const parsedDate = parseStrictIsoDate(eventDate);
  if (Number.isNaN(parsedDate)) {
    errors.push('Enter a valid date (YYYY-MM-DD).');
  } else if (parsedDate > toUtcDayMs(referenceDate)) {
    errors.push('Handover date cannot be in the future.');
  }
  if (!VALID_CATEGORIES.has(deviceCategory)) {
    errors.push('Choose a valid device category.');
  }
  if (!Number.isInteger(itemCount) || itemCount < 1 || itemCount > 50) {
    errors.push('Item count must be a whole number between 1 and 50.');
  }
  if (!summary || summary.length < 5) {
    errors.push('Add a short plain-language note (at least 5 characters).');
  }

  const combinedText = [channelName, referenceNote, summary].join(' ');
  const sensitiveIssues = findSensitiveDataIssues(combinedText);
  if (sensitiveIssues.length > 0) {
    errors.push(...sensitiveIssues);
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Creates a normalized user-entered evidence item.
 * Always explicitly marked `origin: 'user_entered'` and `officialStatus: 'not_officially_confirmed'`.
 */
export function buildEvidenceEntry(input = {}, referenceDate = new Date()) {
  const validation = validateHandoverEvidence(input, referenceDate);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, entry: null };
  }

  const categoryLabel =
    DEVICE_CATEGORIES.find((c) => c.id === input.deviceCategory)?.label || input.deviceCategory;

  return {
    ok: true,
    errors: [],
    entry: {
      id: `ev-${cleanLine(input.eventDate, 12)}-${Math.random().toString(36).slice(2, 8)}`,
      channelName: cleanLine(input.channelName, 140),
      jurisdictionLevel: cleanLine(input.jurisdictionLevel || 'district', 40),
      eventDate: cleanLine(input.eventDate, 20),
      deviceCategory: cleanLine(input.deviceCategory, 40),
      deviceCategoryLabel: categoryLabel,
      itemCount: Number(input.itemCount),
      referenceNote: cleanLine(input.referenceNote, 60) || 'None noted',
      wipeConfirmed: Boolean(input.wipeConfirmed),
      summary: cleanParagraph(input.summary, 280),
      origin: 'user_entered',
      officialStatus: 'not_officially_confirmed',
      recordedAt: isoDay(referenceDate),
    },
  };
}

/**
 * Returns plain-language next steps based on jurisdiction tier and verification status.
 */
export function getPlainNextStep(record) {
  if (!record) return 'Select a jurisdiction level and open the linked official portal before handover.';
  if (record.effectiveStatus === 'expired') {
    return 'This listed authorisation end date has passed. Check the State PCB portal directly for renewal before travelling.';
  }
  if (record.effectiveStatus === 'conflicting') {
    return 'Published information conflicts. Pause handover and confirm directly with CPCB or your State PCB.';
  }
  if (record.effectiveStatus === 'stale') {
    return 'This snapshot is more than 180 days old. Re-open the official link to confirm current status.';
  }
  if (record.effectiveStatus === 'unverified') {
    return 'Do not hand over electronics here without independent official CPCB/SPCB authorisation evidence.';
  }
  if (record.effectiveStatus === 'unavailable') {
    return 'Live local details are not published here. Check your municipality or SPCB notice board directly.';
  }
  if (record.effectiveStatus === 'incomplete') {
    return 'Some dates or details are missing in the published snapshot. Confirm validity directly with the issuing authority.';
  }
  if (record.effectiveStatus === 'superseded') {
    return 'This version was replaced by a newer rule or amendment. Consult the latest version.';
  }
  return 'Open the linked official source to confirm walk-in acceptance, wipe your device locally, and record an optional handover note.';
}

/**
 * Builds a clean printable / downloadable plain-text summary.
 * Strictly separates official source references from user-entered handover notes.
 */
export function buildPrintableSummary({
  selectedRecord = null,
  evidenceChronology = [],
  completedSteps = [],
  generatedOn = new Date(),
} = {}) {
  const dateLabel = isoDay(generatedOn);
  const lines = [
    'E-WASTE AUTHORIZATION & HANDOVER EVIDENCE SUMMARY',
    `Prepared on: ${dateLabel}`,
    'Platform Notice: Civic Help Setu is an independent civic-information platform.',
    'This summary is NOT a government certificate, receipt, or approval.',
    '',
    '--- GUIDED JOURNEY PROGRESS ---',
    `Steps marked complete by resident: ${completedSteps.length}`,
  ];

  if (selectedRecord) {
    lines.push(
      '',
      '--- OFFICIAL SOURCE REFERENCE (SNAPSHOT ONLY) ---',
      `Channel: ${selectedRecord.name}`,
      `Issuing Authority: ${selectedRecord.issuingAuthority}`,
      `Jurisdiction: ${selectedRecord.jurisdictionLevel.toUpperCase()} — ${selectedRecord.jurisdictionLabel}`,
      `Verification Status: ${selectedRecord.effectiveStatus}`,
      `Source URL: ${selectedRecord.sourceUrl || 'Not published'}`,
      `Last Verified: ${selectedRecord.lastVerified || 'Not recorded'}`,
      `Valid Until: ${selectedRecord.validUntil || 'Not published'}`,
      `Next Step: ${getPlainNextStep(selectedRecord)}`,
    );
  }

  lines.push('', '--- USER-ENTERED HANDOVER NOTES (UNVERIFIED PERSONAL LOG) ---');
  if (!evidenceChronology.length) {
    lines.push('No personal handover entries recorded.');
  } else {
    for (const item of evidenceChronology) {
      lines.push(
        `[${item.eventDate}] ${item.channelName} | ${item.deviceCategoryLabel} (x${item.itemCount}) | Ref: ${item.referenceNote} | Origin: USER-ENTERED (not officially confirmed)`,
        `  Note: ${redactForLogs(item.summary, 200)}`,
      );
    }
  }

  lines.push(
    '',
    'Privacy Reminder: No passwords, OTPs, full ID numbers, bank details, or device contents are included.',
  );

  return lines.join('\n');
}

/**
 * Pure domain engine for validation, duplicate detection, source freshness,
 * jurisdiction isolation, amendment/audit history, permissions, status integrity,
 * stipend ledger summary, chronology, and privacy-safe exports (#6095).
 */

import {
  DEFAULT_MAX_AGE_DAYS,
  DEFAULT_REFERENCE_DATE,
  ENGAGEMENT_TRACKS,
  EVIDENCE_CHECKLIST,
  INITIAL_SOURCE_RECORDS,
  JURISDICTIONS,
  VERIFICATION_STATUSES,
} from './catalog';
import {
  detectSensitiveData,
  escapeCsvCell,
  isAuthoritativePublicUrl,
  redactObjectForLog,
  redactSensitiveText,
} from './privacy';

export const USER_ENTRY_ORIGIN = 'user_entered';
export const OFFICIAL_RECORD_ORIGIN = 'official_source';

export const MILESTONE_STATUSES = Object.freeze([
  'expected',
  'pending',
  'partial',
  'delayed',
  'received',
  'disputed',
]);

export const EVIDENCE_CHANNELS = Object.freeze([
  'Email / written message',
  'Institution placement cell',
  'Portal ticket / docket',
  'HR / payroll meeting summary',
  'Official notice / policy copy',
  'Written letter / post receipt',
]);

export const EMPTY_TERMS = Object.freeze({
  organisationLabel: '',
  roleLabel: '',
  startDate: '',
  endDate: '',
  stipendSchedule: 'Monthly',
  agreedAmountPerPeriod: '',
  expectedPayDayNote: '',
  attendanceConditions: '',
  termsDocumentRef: '',
});

export function createInitialTrackerState() {
  return {
    schemaVersion: 1,
    jurisdiction: 'IN',
    engagementTrack: 'academic_internship',
    terms: { ...EMPTY_TERMS },
    milestones: [],
    evidence: [],
    checklist: {},
    sources: INITIAL_SOURCE_RECORDS.map((record) => ({
      ...record,
      engagementTracks: [...record.engagementTracks],
      amendmentHistory: record.amendmentHistory.map((item) => ({ ...item })),
    })),
    auditHistory: [],
    updatedAt: null,
  };
}

/**
 * Validates an ISO calendar date string (YYYY-MM-DD).
 */
export function isValidIsoDate(value) {
  if (!value || typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Calculates whole days elapsed between two ISO dates (asOf - fromDate).
 */
export function daysBetweenIso(fromDate, asOfDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(asOfDate)) return null;
  const start = new Date(`${fromDate}T00:00:00Z`).getTime();
  const end = new Date(`${asOfDate}T00:00:00Z`).getTime();
  return Math.floor((end - start) / 86400000);
}

/**
 * Role/permission check for source review controls.
 * Students/citizens cannot mark public source records as officially verified or superseded.
 */
export function canPerformReviewAction(role, action) {
  if (action === 'propose_source' || action === 'flag_issue') {
    return role === 'citizen' || role === 'reviewer';
  }
  if (
    action === 'verify_source' ||
    action === 'edit_verified_source' ||
    action === 'mark_superseded' ||
    action === 'mark_conflicting' ||
    action === 'mark_unavailable'
  ) {
    return role === 'reviewer';
  }
  return false;
}

/**
 * Evaluates source freshness and preserves explicit review flags without silently overwriting.
 */
export function evaluateSourceFreshness(record, asOfDate = DEFAULT_REFERENCE_DATE) {
  const maxAgeDays = Number(record?.maxAgeDays) > 0 ? Number(record.maxAgeDays) : DEFAULT_MAX_AGE_DAYS;
  const ageDays = daysBetweenIso(record?.lastVerifiedAt, asOfDate);
  const declaredStatus = VERIFICATION_STATUSES.includes(record?.verificationStatus)
    ? record.verificationStatus
    : 'unverified';

  const hasAuthoritativeUrl = isAuthoritativePublicUrl(record?.sourceUrl);
  const missingCoreMetadata =
    !record?.issuingAuthority?.trim() ||
    !record?.jurisdiction ||
    !record?.lastVerifiedAt ||
    !hasAuthoritativeUrl;

  const isExpired = ageDays === null ? true : ageDays > maxAgeDays;

  let effectiveStatus = declaredStatus;
  let needsReview = false;
  const reasons = [];

  if (missingCoreMetadata) {
    needsReview = true;
    reasons.push('Missing authority, jurisdiction, verification date, or valid authoritative HTTPS URL.');
    if (declaredStatus === 'verified') {
      effectiveStatus = 'incomplete';
    }
  }

  if (declaredStatus === 'superseded') {
    needsReview = true;
    reasons.push('Replaced by a newer version. Kept visible for amendment history.');
  } else if (declaredStatus === 'conflicting') {
    needsReview = true;
    reasons.push(record?.conflictNote || 'Conflicting published statements require confirmation with the issuing authority.');
  } else if (declaredStatus === 'unavailable') {
    needsReview = true;
    reasons.push('Official page or notice was marked unavailable at last check.');
  } else if (declaredStatus === 'incomplete') {
    needsReview = true;
    reasons.push('Record lacks a confirmed specific grievance link or complete details.');
  } else if (declaredStatus === 'unverified') {
    needsReview = true;
    reasons.push('Not yet verified by an independent reviewer.');
  }

  if (isExpired && declaredStatus === 'verified') {
    effectiveStatus = 'stale';
    needsReview = true;
    reasons.push(
      ageDays === null
        ? 'Verification timestamp is missing or invalid.'
        : `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review window).`,
    );
  }

  return {
    effectiveStatus,
    declaredStatus,
    ageDays,
    maxAgeDays,
    isExpired,
    needsReview,
    hasAuthoritativeUrl,
    reasons,
  };
}

/**
 * Returns source records strictly scoped to the chosen jurisdiction and engagement track.
 * National baseline records are returned separately from state-specific records so
 * rules from different authorities are never silently blended.
 */
export function getJurisdictionScopedSources(sources, jurisdiction, engagementTrack, asOfDate = DEFAULT_REFERENCE_DATE) {
  const safeJurisdiction = JURISDICTIONS[jurisdiction] ? jurisdiction : 'UNSPECIFIED';
  const safeTrack = ENGAGEMENT_TRACKS[engagementTrack] ? engagementTrack : 'academic_internship';

  const matchingTrack = (Array.isArray(sources) ? sources : []).filter(
    (record) => Array.isArray(record.engagementTracks) && record.engagementTracks.includes(safeTrack),
  );

  const enriched = matchingTrack.map((record) => ({
    ...record,
    origin: OFFICIAL_RECORD_ORIGIN,
    freshness: evaluateSourceFreshness(record, asOfDate),
  }));

  const stateRecords =
    safeJurisdiction === 'IN' || safeJurisdiction === 'UNSPECIFIED'
      ? []
      : enriched.filter((record) => record.jurisdiction === safeJurisdiction);

  const nationalBaseline = enriched.filter((record) => record.jurisdiction === 'IN');

  return {
    jurisdiction: JURISDICTIONS[safeJurisdiction],
    engagementTrack: ENGAGEMENT_TRACKS[safeTrack],
    stateRecords,
    nationalBaseline,
    mixedBoundaryWarning:
      safeJurisdiction === 'UNSPECIFIED'
        ? 'Jurisdiction is unconfirmed. Do not treat national links as a substitute for state, university, or contract-specific rules.'
        : safeJurisdiction === 'IN'
          ? 'Showing National (Central Baseline) authorities only. Select a state if a state department or regional directorate applies.'
          : `Showing ${JURISDICTIONS[safeJurisdiction].label} state-boundary sources separately from National baseline references. Never combine requirements from two authorities into one unqualified checklist.`,
  };
}

/**
 * Validates that a list of selected/exported source records does not silently mix
 * multiple state jurisdictions together.
 */
export function checkCrossJurisdictionMix(records) {
  const stateCodes = new Set(
    (Array.isArray(records) ? records : [])
      .map((r) => r?.jurisdiction)
      .filter((code) => code && code !== 'IN' && code !== 'UNSPECIFIED'),
  );
  return {
    hasMixedStates: stateCodes.size > 1,
    stateCodes: [...stateCodes],
  };
}

function normalizeKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Validates internship terms (non-sensitive fields only).
 */
export function validateTerms(terms) {
  const errors = {};
  const t = terms || {};

  if (!String(t.organisationLabel || '').trim()) {
    errors.organisationLabel = 'Enter a non-sensitive host/organisation label.';
  }
  if (t.startDate && !isValidIsoDate(t.startDate)) {
    errors.startDate = 'Enter a valid start date (YYYY-MM-DD).';
  }
  if (t.endDate && !isValidIsoDate(t.endDate)) {
    errors.endDate = 'Enter a valid end date (YYYY-MM-DD).';
  }
  if (t.startDate && t.endDate && isValidIsoDate(t.startDate) && isValidIsoDate(t.endDate) && t.endDate < t.startDate) {
    errors.endDate = 'End date cannot be earlier than start date.';
  }
  if (t.agreedAmountPerPeriod !== '' && t.agreedAmountPerPeriod !== undefined) {
    const num = Number(t.agreedAmountPerPeriod);
    if (!Number.isFinite(num) || num < 0) {
      errors.agreedAmountPerPeriod = 'Enter a valid non-negative number (or leave blank if unpaid/unclear).';
    }
  }

  for (const field of [
    'organisationLabel',
    'roleLabel',
    'expectedPayDayNote',
    'attendanceConditions',
    'termsDocumentRef',
  ]) {
    const check = detectSensitiveData(t[field]);
    if (check.hasSensitiveData) {
      errors[field] = `Remove sensitive data (${check.findings.join(', ')}).`;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a stipend milestone entry. Strictly rejects invalid amounts/dates/PII.
 */
export function validateMilestone(input) {
  const errors = {};
  const periodLabel = String(input?.periodLabel ?? '').trim();
  const dueDate = String(input?.dueDate ?? '').trim();
  const expectedAmount = input?.expectedAmount;
  const receivedAmount = input?.receivedAmount === '' || input?.receivedAmount === undefined ? 0 : input?.receivedAmount;
  const status = String(input?.status ?? '').trim();
  const note = String(input?.note ?? '').trim();

  if (!periodLabel) {
    errors.periodLabel = 'Enter the stipend period (e.g., Month 1 — Oct 2026).';
  }
  if (!isValidIsoDate(dueDate)) {
    errors.dueDate = 'Enter a valid expected payment date (YYYY-MM-DD).';
  }
  const expNum = Number(expectedAmount);
  if (expectedAmount === '' || expectedAmount === undefined || !Number.isFinite(expNum) || expNum < 0) {
    errors.expectedAmount = 'Enter a valid non-negative expected amount.';
  }
  const recNum = Number(receivedAmount);
  if (!Number.isFinite(recNum) || recNum < 0) {
    errors.receivedAmount = 'Received amount must be a non-negative number.';
  }
  if (!MILESTONE_STATUSES.includes(status)) {
    errors.status = 'Choose a valid milestone status.';
  }

  const piiPeriod = detectSensitiveData(periodLabel);
  if (piiPeriod.hasSensitiveData) {
    errors.periodLabel = `Remove sensitive data (${piiPeriod.findings.join(', ')}).`;
  }
  const piiNote = detectSensitiveData(note);
  if (piiNote.hasSensitiveData) {
    errors.note = `Remove sensitive data (${piiNote.findings.join(', ')}).`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      periodLabel: redactSensitiveText(periodLabel, { max: 100, multiline: false }),
      dueDate,
      expectedAmount: Number.isFinite(expNum) ? expNum : 0,
      receivedAmount: Number.isFinite(recNum) ? recNum : 0,
      status,
      note: redactSensitiveText(note, { max: 300 }),
      origin: USER_ENTRY_ORIGIN,
    },
  };
}

/**
 * Detects duplicate stipend milestones by normalized period + dueDate + expectedAmount.
 */
export function findDuplicateMilestone(existingMilestones, candidate) {
  const keyPeriod = normalizeKey(candidate?.periodLabel);
  const keyDate = String(candidate?.dueDate ?? '').trim();
  const keyAmount = Number(candidate?.expectedAmount);
  return (Array.isArray(existingMilestones) ? existingMilestones : []).find(
    (item) =>
      normalizeKey(item.periodLabel) === keyPeriod &&
      item.dueDate === keyDate &&
      Number(item.expectedAmount) === keyAmount,
  ) || null;
}

/**
 * Validates an acknowledgement or follow-up evidence record.
 */
export function validateEvidenceEntry(input) {
  const errors = {};
  const date = String(input?.date ?? '').trim();
  const channel = String(input?.channel ?? '').trim();
  const summary = String(input?.summary ?? '').trim();
  const referenceHint = String(input?.referenceHint ?? '').trim();

  if (!isValidIsoDate(date)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  }
  if (!EVIDENCE_CHANNELS.includes(channel)) {
    errors.channel = 'Choose an evidence channel.';
  }
  if (!summary || summary.length < 5) {
    errors.summary = 'Write a brief factual summary (at least 5 characters).';
  }
  if (referenceHint.length > 60) {
    errors.referenceHint = 'Keep optional label/hint under 60 characters.';
  }

  const piiSummary = detectSensitiveData(summary);
  if (piiSummary.hasSensitiveData) {
    errors.summary = `Remove sensitive data (${piiSummary.findings.join(', ')}).`;
  }
  const piiRef = detectSensitiveData(referenceHint);
  if (piiRef.hasSensitiveData) {
    errors.referenceHint = `Do not store sensitive IDs or credentials (${piiRef.findings.join(', ')}).`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      date,
      channel,
      summary: redactSensitiveText(summary, { max: 400 }),
      referenceHint: redactSensitiveText(referenceHint, { max: 60, multiline: false }),
      hasAcknowledgement: Boolean(input?.hasAcknowledgement),
      origin: USER_ENTRY_ORIGIN,
    },
  };
}

/**
 * Detects duplicate evidence entries by date + channel + normalized summary.
 */
export function findDuplicateEvidence(existingEntries, candidate) {
  const keyDate = String(candidate?.date ?? '').trim();
  const keyChannel = normalizeKey(candidate?.channel);
  const keySummary = normalizeKey(candidate?.summary);
  return (Array.isArray(existingEntries) ? existingEntries : []).find(
    (item) =>
      item.date === keyDate &&
      normalizeKey(item.channel) === keyChannel &&
      normalizeKey(item.summary) === keySummary,
  ) || null;
}

/**
 * Validates a new or edited public source record for review controls.
 */
export function validateSourceRecord(input) {
  const errors = {};
  const title = String(input?.title ?? '').trim();
  const issuingAuthority = String(input?.issuingAuthority ?? '').trim();
  const jurisdiction = String(input?.jurisdiction ?? '').trim();
  const engagementTracks = Array.isArray(input?.engagementTracks) ? input.engagementTracks : [];
  const sourceUrl = String(input?.sourceUrl ?? '').trim();
  const publicationDate = String(input?.publicationDate ?? '').trim();
  const effectiveDate = String(input?.effectiveDate ?? '').trim();
  const lastVerifiedAt = String(input?.lastVerifiedAt ?? '').trim();
  const verificationStatus = String(input?.verificationStatus ?? 'unverified').trim();
  const reviewerNote = String(input?.reviewerNote ?? '').trim();
  const officialSummary = String(input?.officialSummary ?? '').trim();
  const plainGuidance = String(input?.plainGuidance ?? '').trim();

  if (!title || title.length < 4) {
    errors.title = 'Enter a descriptive official record title.';
  }
  if (!issuingAuthority) {
    errors.issuingAuthority = 'Specify the issuing authority.';
  }
  if (!JURISDICTIONS[jurisdiction] || jurisdiction === 'UNSPECIFIED') {
    errors.jurisdiction = 'Choose a specific national or state jurisdiction.';
  }
  if (!engagementTracks.length || engagementTracks.some((t) => !ENGAGEMENT_TRACKS[t])) {
    errors.engagementTracks = 'Select at least one applicable engagement track.';
  }
  if (!isAuthoritativePublicUrl(sourceUrl)) {
    errors.sourceUrl = 'Use a valid HTTPS URL ending in .gov.in, .nic.in, or .ac.in (no credentials).';
  }
  if (publicationDate && !isValidIsoDate(publicationDate)) {
    errors.publicationDate = 'Publication date must be YYYY-MM-DD or blank.';
  }
  if (effectiveDate && !isValidIsoDate(effectiveDate)) {
    errors.effectiveDate = 'Effective date must be YYYY-MM-DD or blank.';
  }
  if (lastVerifiedAt && !isValidIsoDate(lastVerifiedAt)) {
    errors.lastVerifiedAt = 'Last-verified date must be YYYY-MM-DD or blank.';
  }
  if (!VERIFICATION_STATUSES.includes(verificationStatus)) {
    errors.verificationStatus = 'Invalid verification status.';
  }
  if (!officialSummary) {
    errors.officialSummary = 'Provide a concise summary of what the source publishes.';
  }

  for (const [key, value] of [
    ['title', title],
    ['issuingAuthority', issuingAuthority],
    ['officialSummary', officialSummary],
    ['plainGuidance', plainGuidance],
    ['reviewerNote', reviewerNote],
  ]) {
    const pii = detectSensitiveData(value);
    if (pii.hasSensitiveData) {
      errors[key] = `Remove sensitive data (${pii.findings.join(', ')}).`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      title: redactSensitiveText(title, { max: 140, multiline: false }),
      issuingAuthority: redactSensitiveText(issuingAuthority, { max: 140, multiline: false }),
      jurisdiction,
      boundaryLevel: JURISDICTIONS[jurisdiction]?.boundaryLevel || 'unverified',
      engagementTracks: [...new Set(engagementTracks)],
      sourceUrl,
      publicationDate: publicationDate || null,
      effectiveDate: effectiveDate || null,
      lastVerifiedAt: lastVerifiedAt || null,
      maxAgeDays: Number(input?.maxAgeDays) > 0 ? Number(input.maxAgeDays) : DEFAULT_MAX_AGE_DAYS,
      verificationStatus,
      officialSummary: redactSensitiveText(officialSummary, { max: 400 }),
      plainGuidance: redactSensitiveText(plainGuidance, { max: 400 }),
      conflictNote: redactSensitiveText(String(input?.conflictNote ?? ''), { max: 300 }),
      reviewerNote: redactSensitiveText(reviewerNote, { max: 300 }),
    },
  };
}

function normalizeUrlForDuplicate(url) {
  try {
    const parsed = new URL(String(url).trim());
    return `${parsed.hostname.toLowerCase().replace(/^www\./, '')}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return normalizeKey(url);
  }
}

/**
 * Detects duplicate public source records by jurisdiction + normalized URL or title.
 */
export function findDuplicateSource(existingSources, candidate, ignoreId = null) {
  const candidateUrl = normalizeUrlForDuplicate(candidate?.sourceUrl);
  const candidateTitle = normalizeKey(candidate?.title);
  return (Array.isArray(existingSources) ? existingSources : []).find((record) => {
    if (ignoreId && record.id === ignoreId) return false;
    if (record.jurisdiction !== candidate?.jurisdiction) return false;
    return (
      normalizeUrlForDuplicate(record.sourceUrl) === candidateUrl ||
      normalizeKey(record.title) === candidateTitle
    );
  }) || null;
}

/**
 * Applies a permission-checked source proposal or revision while preserving
 * prior version snapshots inside amendmentHistory and writing an audit log entry.
 */
export function applySourceReviewChange({
  sources,
  auditHistory,
  role,
  action,
  candidate,
  targetId = null,
  reviewerNote = '',
  timestamp = DEFAULT_REFERENCE_DATE,
}) {
  const requiredAction = targetId
    ? action === 'flag_issue'
      ? 'flag_issue'
      : 'edit_verified_source'
    : 'propose_source';

  if (!canPerformReviewAction(role, requiredAction)) {
    return {
      ok: false,
      error: 'Permission denied: Student/Citizen view cannot publish or overwrite verified official records.',
      sources,
      auditHistory,
    };
  }

  const effectiveCandidate = {
    ...candidate,
    verificationStatus:
      role === 'reviewer' ? candidate?.verificationStatus || 'unverified' : 'unverified',
    reviewerNote: reviewerNote || candidate?.reviewerNote || '',
  };

  if (action === 'flag_issue' && targetId) {
    const existing = sources.find((r) => r.id === targetId);
    if (!existing) {
      return { ok: false, error: 'Source record not found.', sources, auditHistory };
    }
    const cleanNote = redactSensitiveText(reviewerNote || 'Flagged for review by user.', { max: 300 });
    const nextStatus =
      candidate?.verificationStatus && ['stale', 'conflicting', 'unavailable', 'incomplete'].includes(candidate.verificationStatus)
        ? candidate.verificationStatus
        : 'unverified';
    const nextVersion = `${existing.version}-flag`;
    const updated = {
      ...existing,
      verificationStatus: existing.verificationStatus === 'verified' ? 'conflicting' : nextStatus,
      conflictNote: existing.conflictNote
        ? `${existing.conflictNote} | Review flag: ${cleanNote}`
        : `Review flag: ${cleanNote}`,
      amendmentHistory: [
        ...(existing.amendmentHistory || []),
        {
          version: existing.version,
          recordedAt: timestamp,
          status: existing.verificationStatus,
          summary: `Previous snapshot preserved when flagged (${cleanNote}).`,
          reviewerNote: cleanNote,
          actorRole: role,
        },
      ],
    };
    const nextAudit = [
      {
        id: `audit-${Date.now()}-${(auditHistory?.length || 0) + 1}`,
        at: timestamp,
        actorRole: role,
        action: 'flag_issue',
        recordId: existing.id,
        recordTitle: existing.title,
        previousStatus: existing.verificationStatus,
        nextStatus: updated.verificationStatus,
        note: cleanNote,
      },
      ...(auditHistory || []),
    ];
    return {
      ok: true,
      error: null,
      sources: sources.map((r) => (r.id === existing.id ? updated : r)),
      auditHistory: nextAudit.slice(0, 100),
      recordId: existing.id,
      version: nextVersion,
    };
  }

  const validation = validateSourceRecord(effectiveCandidate);
  if (!validation.valid) {
    return {
      ok: false,
      error: Object.values(validation.errors)[0] || 'Invalid source record.',
      errors: validation.errors,
      sources,
      auditHistory,
    };
  }

  const duplicate = findDuplicateSource(sources, validation.normalized, targetId);
  if (duplicate) {
    return {
      ok: false,
      error: `Duplicate source detected: "${duplicate.title}" already exists for this jurisdiction.`,
      duplicateId: duplicate.id,
      sources,
      auditHistory,
    };
  }

  if (targetId) {
    const existing = sources.find((r) => r.id === targetId);
    if (!existing) {
      return { ok: false, error: 'Source record not found.', sources, auditHistory };
    }
    const major = Number.parseInt(String(existing.version || '1.0').split('.')[0], 10) || 1;
    const minor = (Number.parseInt(String(existing.version || '1.0').split('.')[1], 10) || 0) + 1;
    const nextVersion = `${major}.${minor}`;
    const updated = {
      ...existing,
      ...validation.normalized,
      version: nextVersion,
      amendmentHistory: [
        ...(existing.amendmentHistory || []),
        {
          version: existing.version,
          recordedAt: timestamp,
          status: existing.verificationStatus === 'verified' ? 'superseded' : existing.verificationStatus,
          summary: `Previous snapshot: ${existing.officialSummary}`,
          reviewerNote: redactSensitiveText(reviewerNote || 'Superseded by reviewed edit.', { max: 300 }),
          actorRole: role,
        },
      ],
    };
    const nextAudit = [
      {
        id: `audit-${Date.now()}-${(auditHistory?.length || 0) + 1}`,
        at: timestamp,
        actorRole: role,
        action: 'revise_source',
        recordId: existing.id,
        recordTitle: updated.title,
        previousStatus: existing.verificationStatus,
        nextStatus: updated.verificationStatus,
        note: redactSensitiveText(reviewerNote || `Updated to v${nextVersion}.`, { max: 300 }),
      },
      ...(auditHistory || []),
    ];
    return {
      ok: true,
      error: null,
      sources: sources.map((r) => (r.id === existing.id ? updated : r)),
      auditHistory: nextAudit.slice(0, 100),
      recordId: updated.id,
    };
  }

  const newRecord = {
    id: `src-user-${Date.now()}-${sources.length + 1}`,
    ...validation.normalized,
    version: '1.0',
    amendmentHistory: [],
  };
  const nextAudit = [
    {
      id: `audit-${Date.now()}-${(auditHistory?.length || 0) + 1}`,
      at: timestamp,
      actorRole: role,
      action: 'propose_source',
      recordId: newRecord.id,
      recordTitle: newRecord.title,
      previousStatus: null,
      nextStatus: newRecord.verificationStatus,
      note: redactSensitiveText(reviewerNote || 'Proposed for review (unverified until checked).', { max: 300 }),
    },
    ...(auditHistory || []),
  ];

  return {
    ok: true,
    error: null,
    sources: [newRecord, ...sources],
    auditHistory: nextAudit.slice(0, 100),
    recordId: newRecord.id,
  };
}

/**
 * Summarizes user-entered stipend milestones. Never claims official entitlement.
 */
export function summarizeMilestones(milestones) {
  const list = Array.isArray(milestones) ? milestones : [];
  let expectedTotal = 0;
  let receivedTotal = 0;
  let delayedCount = 0;
  let partialCount = 0;
  let disputedCount = 0;

  for (const item of list) {
    expectedTotal += Number(item.expectedAmount) || 0;
    receivedTotal += Number(item.receivedAmount) || 0;
    if (item.status === 'delayed') delayedCount += 1;
    if (item.status === 'partial') partialCount += 1;
    if (item.status === 'disputed') disputedCount += 1;
  }

  return {
    count: list.length,
    expectedTotal: Math.round(expectedTotal * 100) / 100,
    receivedTotal: Math.round(receivedTotal * 100) / 100,
    variance: Math.round((expectedTotal - receivedTotal) * 100) / 100,
    delayedCount,
    partialCount,
    disputedCount,
    origin: USER_ENTRY_ORIGIN,
  };
}

/**
 * Builds a sorted chronology combining user-entered milestones and evidence logs,
 * clearly preserving origin labels so user notes never appear as official status.
 */
export function buildEvidenceChronology(milestones, evidence) {
  const items = [];

  for (const m of Array.isArray(milestones) ? milestones : []) {
    items.push({
      id: `chr-m-${m.id}`,
      date: m.dueDate,
      kind: 'Stipend milestone',
      origin: USER_ENTRY_ORIGIN,
      originLabel: 'User-entered — not official status',
      title: `${m.periodLabel} (${m.status})`,
      detail: `Expected: ${m.expectedAmount} · Recorded received: ${m.receivedAmount}${m.note ? ` · ${m.note}` : ''}`,
    });
  }

  for (const e of Array.isArray(evidence) ? evidence : []) {
    items.push({
      id: `chr-e-${e.id}`,
      date: e.date,
      kind: e.hasAcknowledgement ? 'Acknowledgement evidence' : 'Follow-up log',
      origin: USER_ENTRY_ORIGIN,
      originLabel: 'User-entered — not official status',
      title: `${e.channel}${e.referenceHint ? ` · ${e.referenceHint}` : ''}`,
      detail: e.summary,
    });
  }

  return items.sort(
    (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'en'),
  );
}

/**
 * Calculates guided workflow progress percentage.
 */
export function calculateWorkflowProgress(state) {
  const s = state || {};
  const requiredItems = EVIDENCE_CHECKLIST.filter((item) => item.required);
  const completedRequired = requiredItems.filter((item) => Boolean(s.checklist?.[item.id])).length;

  const checkpoints = [
    Boolean(s.jurisdiction && s.jurisdiction !== 'UNSPECIFIED' && s.engagementTrack),
    Boolean(String(s.terms?.organisationLabel || '').trim()),
    (s.milestones?.length || 0) > 0,
    (s.evidence?.length || 0) > 0,
    completedRequired === requiredItems.length,
  ];

  const completedSteps = checkpoints.filter(Boolean).length;
  return {
    completedSteps,
    totalSteps: checkpoints.length,
    requiredCompleted: completedRequired,
    requiredTotal: requiredItems.length,
    percent: Math.round((completedSteps / checkpoints.length) * 100),
  };
}

/**
 * Builds a privacy-redacted plain-text summary suitable for local download or review.
 */
export function buildRedactedTextSummary(state, asOfDate = DEFAULT_REFERENCE_DATE) {
  const scoped = getJurisdictionScopedSources(
    state.sources,
    state.jurisdiction,
    state.engagementTrack,
    asOfDate,
  );
  const ledger = summarizeMilestones(state.milestones);
  const chronology = buildEvidenceChronology(state.milestones, state.evidence);
  const sanitizedTerms = redactObjectForLog(state.terms || {});

  const lines = [
    'Student Internship Stipend Delay & Grievance Evidence Tracker',
    '=============================================================',
    `Prepared on: ${asOfDate}`,
    `Jurisdiction: ${scoped.jurisdiction.label}`,
    `Engagement track: ${scoped.engagementTrack.label}`,
    '',
    'NOTICE: Independent civic-information summary. User-entered notes are NOT official case status,',
    'legal advice, eligibility determinations, or guarantees of resolution.',
    '',
    'INTERNSHIP TERMS (USER-ENTERED)',
    `Organisation label: ${sanitizedTerms.organisationLabel || 'Not provided'}`,
    `Role label: ${sanitizedTerms.roleLabel || 'Not provided'}`,
    `Dates: ${sanitizedTerms.startDate || 'Not set'} to ${sanitizedTerms.endDate || 'Not set'}`,
    `Schedule: ${sanitizedTerms.stipendSchedule || 'Not set'}`,
    `Agreed amount per period: ${sanitizedTerms.agreedAmountPerPeriod || 'Not provided'}`,
    '',
    'STIPEND LEDGER SUMMARY (USER-ENTERED FIGURES ONLY)',
    `Milestones recorded: ${ledger.count}`,
    `Expected total: ${ledger.expectedTotal}`,
    `Recorded received: ${ledger.receivedTotal}`,
    `Difference: ${ledger.variance}`,
    '',
    'EVIDENCE CHECKLIST',
    ...EVIDENCE_CHECKLIST.map(
      (item) =>
        `${state.checklist?.[item.id] ? '[x]' : '[ ]'} (${item.required ? 'Required' : 'Optional'}) ${item.label}`,
    ),
    '',
    'CHRONOLOGY (USER-ENTERED — NOT OFFICIAL STATUS)',
    ...(chronology.length
      ? chronology.map((row) => `- ${row.date} | ${row.kind} | ${row.title} | ${row.detail}`)
      : ['- No entries recorded yet.']),
    '',
    'OFFICIAL STARTING POINTS (SEPARATED BY JURISDICTION BOUNDARY)',
    `[State-specific: ${scoped.jurisdiction.label}]`,
    ...(scoped.stateRecords.length
      ? scoped.stateRecords.map(
          (r) =>
            `- ${r.title} (${r.issuingAuthority}) | status: ${r.freshness.effectiveStatus} | checked: ${r.lastVerifiedAt || 'unknown'} | ${r.sourceUrl}`,
        )
      : ['- None listed for this state boundary.']),
    '[National baseline]',
    ...scoped.nationalBaseline.map(
      (r) =>
        `- ${r.title} (${r.issuingAuthority}) | status: ${r.freshness.effectiveStatus} | checked: ${r.lastVerifiedAt || 'unknown'} | ${r.sourceUrl}`,
    ),
  ];

  return lines.join('\n');
}

/**
 * Builds a formula-injection-safe, privacy-redacted CSV of the evidence chronology.
 */
export function buildEvidenceCsv(milestones, evidence) {
  const header = ['Date', 'Kind', 'Origin', 'Title', 'Detail'].map(escapeCsvCell).join(',');
  const rows = buildEvidenceChronology(milestones, evidence).map((row) =>
    [row.date, row.kind, row.originLabel, row.title, row.detail].map(escapeCsvCell).join(','),
  );
  return [header, ...rows].join('\n');
}

/**
 * @file trackerEngine.js
 * @description Validated data model, source-freshness evaluator, duplicate detector,
 * jurisdiction-boundary checker, permission guard, transit-rent reconciliation calculator,
 * auditable change-history writer, and redacted printable summary builder (#6132).
 */

import {
  CATALOG_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  EVIDENCE_CHECKLIST,
  EXPIRING_SOON_DAYS,
  JURISDICTION_LEVELS,
  NON_AUTHORITY_DISCLAIMER,
  RECORD_ORIGIN_META,
  VERIFICATION_STATUS_META,
} from './catalog.js';
import {
  maskNoticeReference,
  maskUnitReference,
  redactSensitiveText,
  sanitizeForLog,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

const VALID_JURISDICTIONS = new Set(JURISDICTION_LEVELS.map((item) => item.id));
const VALID_VERIFICATION_STATUSES = new Set(Object.keys(VERIFICATION_STATUS_META));
const VALID_ORIGINS = new Set(Object.keys(RECORD_ORIGIN_META));
const VALID_ROLES = new Set(['resident', 'reviewer']);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an ISO date string (YYYY-MM-DD) safely into UTC midnight ms.
 * @param {string} dateStr
 * @returns {number | null}
 */
export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_PATTERN.test(dateStr.trim())) {
    return null;
  }
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

/**
 * Computes whole-day difference between two ISO dates (referenceDate - earlierDate).
 * @param {string} earlierDate
 * @param {string} [referenceDate=CATALOG_REFERENCE_DATE]
 * @returns {number | null}
 */
export function daysSince(earlierDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const start = parseIsoDate(earlierDate);
  const end = parseIsoDate(referenceDate);
  if (start === null || end === null) return null;
  return Math.floor((end - start) / 86400000);
}

/**
 * Normalizes a notice/source record without fabricating missing dates or official status.
 * @param {object} raw
 * @returns {object}
 */
export function normalizeNoticeRecord(raw = {}) {
  const jurisdiction = VALID_JURISDICTIONS.has(raw.jurisdiction) ? raw.jurisdiction : 'agency';
  const recordOrigin = VALID_ORIGINS.has(raw.recordOrigin) ? raw.recordOrigin : 'user_entered';
  const verificationStatus = VALID_VERIFICATION_STATUSES.has(raw.verificationStatus)
    ? raw.verificationStatus
    : 'unverified';

  const sanitizedTitle = redactSensitiveText(raw.title || '').text.trim();
  const sanitizedAuthority = redactSensitiveText(raw.issuingAuthority || '').text.trim();
  const sanitizedSummary = redactSensitiveText(raw.summary || '').text.trim();
  const sanitizedNoticeRef = redactSensitiveText(raw.noticeRef || '').text.trim();
  const sanitizedProjectCode = redactSensitiveText(raw.projectCode || '').text.trim();
  const sanitizedUnitRef = redactSensitiveText(raw.unitRef || '').text.trim();
  const sanitizedGrievanceOwner = redactSensitiveText(raw.grievanceOwner || '').text.trim();
  const sanitizedConflictDetails = redactSensitiveText(raw.conflictDetails || '').text.trim();

  return {
    id: String(raw.id || `ntc-local-${Date.now()}`),
    noticeRef: sanitizedNoticeRef,
    title: sanitizedTitle,
    projectCode: sanitizedProjectCode,
    unitRef: sanitizedUnitRef,
    issuingAuthority: sanitizedAuthority,
    jurisdiction,
    recordOrigin,
    sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl.trim() : '',
    publicationDate: typeof raw.publicationDate === 'string' ? raw.publicationDate.trim() : '',
    effectiveDate: typeof raw.effectiveDate === 'string' ? raw.effectiveDate.trim() : '',
    lastVerifiedAt: typeof raw.lastVerifiedAt === 'string' ? raw.lastVerifiedAt.trim() : '',
    verificationStatus: recordOrigin === 'user_entered' && verificationStatus === 'verified'
      ? 'unverified'
      : verificationStatus,
    supersededById: raw.supersededById || null,
    conflictDetails: sanitizedConflictDetails,
    version: String(raw.version || '1.0').trim(),
    summary: sanitizedSummary,
    grievanceOwner: sanitizedGrievanceOwner,
    amendmentHistory: Array.isArray(raw.amendmentHistory) ? raw.amendmentHistory : [],
    milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
    transitRentEntries: Array.isArray(raw.transitRentEntries) ? raw.transitRentEntries : [],
    reviewerNotes: Array.isArray(raw.reviewerNotes) ? raw.reviewerNotes : [],
    changeHistory: Array.isArray(raw.changeHistory) ? raw.changeHistory : [],
  };
}

/**
 * Validates a notice record for required provenance fields, date integrity,
 * safe official URLs, jurisdiction rules, and sensitive-data minimization.
 * @param {object} rawRecord
 * @returns {{ valid: boolean, errors: string[], warnings: string[], piiCategories: string[] }}
 */
export function validateNoticeRecord(rawRecord = {}) {
  const errors = [];
  const warnings = [];
  const piiCategories = new Set();

  const textFieldsToScan = [
    rawRecord.title,
    rawRecord.noticeRef,
    rawRecord.projectCode,
    rawRecord.unitRef,
    rawRecord.issuingAuthority,
    rawRecord.summary,
    rawRecord.grievanceOwner,
  ];
  for (const field of textFieldsToScan) {
    const scan = scanSensitiveInput(field);
    if (scan.blocked) {
      scan.categories.forEach((c) => piiCategories.add(c));
    }
  }
  if (piiCategories.size > 0) {
    errors.push(
      `Sensitive personal data or credentials detected (${[...piiCategories].join(', ')}). Remove them before saving.`,
    );
  }

  if (!String(rawRecord.title || '').trim()) {
    errors.push('Notice title is required.');
  }
  if (!String(rawRecord.issuingAuthority || '').trim()) {
    errors.push('Issuing authority is required.');
  }
  if (!VALID_JURISDICTIONS.has(rawRecord.jurisdiction)) {
    errors.push('Jurisdiction must be one of: national, state, district, municipal, or agency.');
  }
  if (rawRecord.recordOrigin && !VALID_ORIGINS.has(rawRecord.recordOrigin)) {
    errors.push('Invalid record origin type.');
  }

  const pubDate = String(rawRecord.publicationDate || '').trim();
  const effDate = String(rawRecord.effectiveDate || '').trim();
  const verDate = String(rawRecord.lastVerifiedAt || '').trim();

  if (pubDate && parseIsoDate(pubDate) === null) {
    errors.push('Publication date must be a valid YYYY-MM-DD date.');
  }
  if (effDate && parseIsoDate(effDate) === null) {
    errors.push('Effective date must be a valid YYYY-MM-DD date.');
  }
  if (verDate && parseIsoDate(verDate) === null) {
    errors.push('Last verified date must be a valid YYYY-MM-DD date.');
  }
  if (pubDate && effDate && parseIsoDate(pubDate) !== null && parseIsoDate(effDate) !== null) {
    if (parseIsoDate(effDate) < parseIsoDate(pubDate)) {
      errors.push('Effective date cannot be earlier than publication date.');
    }
  }

  const urlCheck = validateOfficialUrl(rawRecord.sourceUrl);
  if (rawRecord.sourceUrl && urlCheck.status === 'insecure_http') {
    errors.push('Official source URL must use HTTPS (insecure HTTP links are rejected).');
  } else if (rawRecord.sourceUrl && urlCheck.status === 'invalid_url') {
    errors.push('Source URL is malformed or contains embedded credentials.');
  } else if (rawRecord.sourceUrl && urlCheck.status === 'non_official_domain') {
    warnings.push('Source URL is not on a .gov.in or .nic.in domain; record cannot be marked verified official source.');
  } else if (!rawRecord.sourceUrl && rawRecord.verificationStatus === 'verified') {
    errors.push('Verified official records require an HTTPS official source URL.');
  }

  if (!pubDate || !effDate) {
    warnings.push('Missing publication or effective date — record will be flagged as incomplete.');
  }
  if (rawRecord.recordOrigin === 'user_entered' && rawRecord.verificationStatus === 'verified') {
    errors.push('User-entered notes cannot be marked as verified official status.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    piiCategories: [...piiCategories],
  };
}

/**
 * Evaluates source freshness, completeness, conflict, unavailability, and superseding flags.
 * @param {object} record
 * @param {{ referenceDate?: string, staleAfterDays?: number }} [options]
 * @returns {{
 *   effectiveStatus: string,
 *   flags: string[],
 *   needsReview: boolean,
 *   ageDays: number | null,
 *   isStale: boolean,
 *   isExpiringSoon: boolean,
 *   isOfficialConfirmed: boolean
 * }}
 */
export function evaluateRecordProvenance(record = {}, options = {}) {
  const referenceDate = options.referenceDate || CATALOG_REFERENCE_DATE;
  const staleAfterDays = Number.isFinite(options.staleAfterDays)
    ? options.staleAfterDays
    : DEFAULT_STALE_AFTER_DAYS;

  const flags = [];
  const origin = record.recordOrigin || 'user_entered';
  const baseStatus = record.verificationStatus || 'unverified';
  const urlCheck = validateOfficialUrl(record.sourceUrl);

  if (baseStatus === 'superseded' || record.supersededById) {
    flags.push('superseded');
  }
  if (baseStatus === 'conflicting' || record.conflictDetails) {
    flags.push('conflicting');
  }
  if (baseStatus === 'unavailable' || !record.sourceUrl) {
    flags.push('unavailable');
  }
  if (!record.publicationDate || !record.effectiveDate || !record.issuingAuthority) {
    flags.push('incomplete');
  }
  if (record.sourceUrl && !urlCheck.isOfficialDomain) {
    flags.push('unverified_domain');
  }

  const ageDays = daysSince(record.lastVerifiedAt, referenceDate);
  const isStale = ageDays === null ? true : ageDays > staleAfterDays;
  const isExpiringSoon =
    ageDays !== null && !isStale && staleAfterDays - ageDays <= EXPIRING_SOON_DAYS;

  if (isStale && baseStatus !== 'superseded') {
    flags.push('stale');
  } else if (isExpiringSoon && baseStatus !== 'superseded') {
    flags.push('expiring_soon');
  }

  if (origin === 'user_entered') {
    flags.push('user_entered_not_official');
  }

  let effectiveStatus = baseStatus;
  if (flags.includes('superseded')) {
    effectiveStatus = 'superseded';
  } else if (flags.includes('conflicting')) {
    effectiveStatus = 'conflicting';
  } else if (baseStatus === 'unavailable') {
    effectiveStatus = 'unavailable';
  } else if (origin === 'user_entered') {
    effectiveStatus = 'unverified';
  } else if (flags.includes('stale')) {
    effectiveStatus = 'stale';
  } else if (flags.includes('incomplete')) {
    effectiveStatus = 'incomplete';
  } else if (!urlCheck.isOfficialDomain) {
    effectiveStatus = 'unverified';
  }

  const isOfficialConfirmed =
    origin === 'official_published' &&
    effectiveStatus === 'verified' &&
    urlCheck.isOfficialDomain &&
    !flags.includes('stale') &&
    !flags.includes('conflicting') &&
    !flags.includes('superseded');

  return {
    effectiveStatus,
    flags: [...new Set(flags)],
    needsReview:
      flags.some((f) =>
        ['superseded', 'conflicting', 'unavailable', 'incomplete', 'stale', 'unverified_domain'].includes(f),
      ) || effectiveStatus === 'unverified',
    ageDays,
    isStale,
    isExpiringSoon,
    isOfficialConfirmed,
  };
}

/**
 * Normalizes a string for duplicate comparison (lowercase, alphanumerics only).
 */
function normalizeKey(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Detects exact or likely duplicate notice records.
 * @param {object} candidate
 * @param {object[]} existingRecords
 * @returns {{ isDuplicate: boolean, confidence: 'none' | 'possible' | 'exact', matchedRecordId: string | null, reason: string }}
 */
export function detectDuplicateNotice(candidate = {}, existingRecords = []) {
  const candRef = normalizeKey(candidate.noticeRef);
  const candJuris = normalizeKey(candidate.jurisdiction);
  const candIssuer = normalizeKey(candidate.issuingAuthority);
  const candProject = normalizeKey(candidate.projectCode);
  const candPubDate = String(candidate.publicationDate || '').trim();
  const candTitle = normalizeKey(candidate.title);

  for (const existing of existingRecords) {
    if (candidate.id && existing.id === candidate.id) continue;

    const exRef = normalizeKey(existing.noticeRef);
    const exJuris = normalizeKey(existing.jurisdiction);
    const exIssuer = normalizeKey(existing.issuingAuthority);
    const exProject = normalizeKey(existing.projectCode);
    const exPubDate = String(existing.publicationDate || '').trim();
    const exTitle = normalizeKey(existing.title);

    if (candRef && exRef && candRef === exRef && candJuris === exJuris) {
      return {
        isDuplicate: true,
        confidence: 'exact',
        matchedRecordId: existing.id,
        reason: `Exact match on notice reference (${existing.noticeRef}) within the ${existing.jurisdiction} jurisdiction.`,
      };
    }

    if (
      candTitle &&
      exTitle &&
      candTitle === exTitle &&
      candIssuer &&
      exIssuer &&
      candIssuer === exIssuer &&
      candPubDate &&
      exPubDate &&
      candPubDate === exPubDate
    ) {
      return {
        isDuplicate: true,
        confidence: 'exact',
        matchedRecordId: existing.id,
        reason: 'Exact match on title, issuing authority, and publication date.',
      };
    }

    if (
      candProject &&
      exProject &&
      candProject === exProject &&
      candPubDate &&
      exPubDate &&
      candPubDate === exPubDate &&
      candJuris === exJuris
    ) {
      return {
        isDuplicate: true,
        confidence: 'possible',
        matchedRecordId: existing.id,
        reason: `Possible duplicate: same project code (${existing.projectCode}), jurisdiction, and publication date.`,
      };
    }
  }

  return {
    isDuplicate: false,
    confidence: 'none',
    matchedRecordId: null,
    reason: '',
  };
}

/**
 * Checks whether comparing or merging two records crosses a jurisdiction boundary.
 * @param {object} recordA
 * @param {object} recordB
 * @returns {{ sameJurisdiction: boolean, warning: string | null }}
 */
export function checkJurisdictionBoundary(recordA, recordB) {
  if (!recordA || !recordB) {
    return { sameJurisdiction: true, warning: null };
  }
  if (recordA.jurisdiction === recordB.jurisdiction) {
    return { sameJurisdiction: true, warning: null };
  }
  return {
    sameJurisdiction: false,
    warning: `Jurisdiction boundary warning: do not mix "${recordA.jurisdiction}" rules with "${recordB.jurisdiction}" orders. Each layer must be verified separately.`,
  };
}

/**
 * Permission guard distinguishing resident vs reviewer capabilities.
 * NOTE: Client-side role selection is for local demo/review ergonomics only — never server auth.
 * @param {'resident' | 'reviewer'} role
 * @param {'log_user_note' | 'log_rent_entry' | 'add_reviewer_note' | 'verify_official_source' | 'flag_conflict_or_superseded'} action
 * @returns {{ allowed: boolean, reason: string }}
 */
export function canPerformAction(role, action) {
  const safeRole = VALID_ROLES.has(role) ? role : 'resident';
  if (action === 'log_user_note' || action === 'log_rent_entry') {
    return { allowed: true, reason: 'Allowed for resident and reviewer roles as a local entry.' };
  }
  if (
    action === 'add_reviewer_note' ||
    action === 'verify_official_source' ||
    action === 'flag_conflict_or_superseded'
  ) {
    if (safeRole === 'reviewer') {
      return { allowed: true, reason: 'Permitted in reviewer mode (recorded in audit history).' };
    }
    return {
      allowed: false,
      reason: 'Only reviewers can add reviewer sign-off notes, verify official sources, or flag official conflicts.',
    };
  }
  return { allowed: false, reason: 'Unknown action.' };
}

/**
 * Appends an immutable, redacted entry to a record's auditable change history.
 * @param {object} record
 * @param {{ actorRole: 'resident' | 'reviewer', action: string, summary: string, timestamp?: string }} entry
 * @returns {object}
 */
export function appendAuditEntry(record, { actorRole, action, summary, timestamp }) {
  const safeRole = VALID_ROLES.has(actorRole) ? actorRole : 'resident';
  const safeSummary = redactSensitiveText(summary || '').text;
  const auditItem = {
    id: `chg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: timestamp || new Date().toISOString(),
    actorRole: safeRole,
    action: String(action || 'updated'),
    summary: safeSummary,
  };
  return {
    ...record,
    changeHistory: [...(record.changeHistory || []), auditItem],
  };
}

/**
 * Adds a role-gated reviewer note to a record and records it in audit history.
 * @param {object} record
 * @param {{ actorRole: 'resident' | 'reviewer', note: string, timestamp?: string }} params
 * @returns {{ ok: boolean, record: object, error: string | null }}
 */
export function addReviewerNote(record, { actorRole, note, timestamp }) {
  const perm = canPerformAction(actorRole, 'add_reviewer_note');
  if (!perm.allowed) {
    return { ok: false, record, error: perm.reason };
  }
  const trimmed = String(note || '').trim();
  if (!trimmed) {
    return { ok: false, record, error: 'Reviewer note cannot be empty.' };
  }
  const redacted = redactSensitiveText(trimmed).text;
  const noteObj = {
    id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: timestamp || new Date().toISOString(),
    actorRole: 'reviewer',
    note: redacted,
  };
  const next = appendAuditEntry(
    { ...record, reviewerNotes: [...(record.reviewerNotes || []), noteObj] },
    {
      actorRole: 'reviewer',
      action: 'reviewer_note_added',
      summary: `Reviewer note recorded: ${redacted.slice(0, 80)}`,
      timestamp: noteObj.timestamp,
    },
  );
  return { ok: true, record: next, error: null };
}

/**
 * Records a source amendment while preserving all prior version history entries.
 * @param {object} record
 * @param {{ actorRole: 'resident' | 'reviewer', newVersion: string, date: string, summary: string, sourceUrl: string }} amendment
 * @returns {{ ok: boolean, record: object, error: string | null }}
 */
export function recordSourceAmendment(record, amendment) {
  const perm = canPerformAction(amendment.actorRole, 'verify_official_source');
  if (!perm.allowed) {
    return { ok: false, record, error: perm.reason };
  }
  if (!amendment.newVersion || !amendment.summary || parseIsoDate(amendment.date) === null) {
    return { ok: false, record, error: 'Version label, valid YYYY-MM-DD date, and amendment summary are required.' };
  }
  const urlCheck = validateOfficialUrl(amendment.sourceUrl);
  if (amendment.sourceUrl && urlCheck.status === 'insecure_http') {
    return { ok: false, record, error: 'Amendment URL must use HTTPS.' };
  }

  const priorHistory = (record.amendmentHistory || []).map((item) => ({
    ...item,
    status: item.status === 'current' ? 'superseded' : item.status,
  }));
  const newEntry = {
    version: String(amendment.newVersion).trim(),
    date: amendment.date.trim(),
    status: 'current',
    summary: redactSensitiveText(amendment.summary).text,
    sourceUrl: urlCheck.normalizedUrl || '',
  };

  const next = appendAuditEntry(
    {
      ...record,
      version: newEntry.version,
      publicationDate: newEntry.date,
      sourceUrl: newEntry.sourceUrl || record.sourceUrl,
      verificationStatus: urlCheck.isOfficialDomain ? 'verified' : 'unverified',
      amendmentHistory: [...priorHistory, newEntry],
    },
    {
      actorRole: 'reviewer',
      action: 'source_amended',
      summary: `Recorded source amendment v${newEntry.version} (previous versions preserved).`,
    },
  );
  return { ok: true, record: next, error: null };
}

/**
 * Adds a transit-rent payment log entry. User-entered entries are ALWAYS marked
 * `origin: 'user_entered'` and NEVER promoted to official confirmed status.
 * @param {object} record
 * @param {{ period: string, status: string, receiptRef?: string, note?: string, loggedDate?: string, actorRole?: 'resident' | 'reviewer' }} entry
 * @returns {{ ok: boolean, record: object, error: string | null }}
 */
export function addTransitRentEntry(record, entry = {}) {
  const period = String(entry.period || '').trim();
  if (!/^\d{4}-\d{2}$/.test(period)) {
    return { ok: false, record, error: 'Payment period must use YYYY-MM format (e.g., 2026-12).' };
  }

  const scan = scanSensitiveInput(`${entry.receiptRef || ''} ${entry.note || ''} ${entry.amountNote || ''}`);
  if (scan.blocked) {
    return {
      ok: false,
      record,
      error: `Sensitive details detected (${scan.categories.join(', ')}). Never enter bank accounts, IFSC, UPI, IDs, or passwords.`,
    };
  }

  const duplicatePeriod = (record.transitRentEntries || []).find(
    (item) => item.period === period && item.origin === 'user_entered',
  );
  if (duplicatePeriod) {
    return {
      ok: false,
      record,
      error: `Duplicate user-entered log for period ${period}. Update or review the existing entry instead.`,
    };
  }

  const safeStatus = [
    'user_reported_received',
    'user_reported_delayed',
    'user_reported_partial',
    'pending_verification',
  ].includes(entry.status)
    ? entry.status
    : 'pending_verification';

  const newItem = {
    id: `rent-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    period,
    orderRef: record.noticeRef || 'UNSPECIFIED',
    amountNote: redactSensitiveText(entry.amountNote || 'Refer to applicable project order').text,
    status: safeStatus,
    // Always user_entered — never falsely promoted to official confirmation.
    origin: 'user_entered',
    receiptRef: redactSensitiveText(entry.receiptRef || '').text,
    loggedDate: entry.loggedDate || CATALOG_REFERENCE_DATE,
    note: redactSensitiveText(entry.note || '').text,
  };

  const next = appendAuditEntry(
    { ...record, transitRentEntries: [...(record.transitRentEntries || []), newItem] },
    {
      actorRole: entry.actorRole || 'resident',
      action: 'rent_entry_logged',
      summary: `User-entered transit-rent log added for ${period} (${safeStatus}; not official confirmation).`,
    },
  );
  return { ok: true, record: next, error: null };
}

/**
 * Summarizes transit-rent entries keeping official published records strictly separate
 * from user-entered notes. Never invents expected payouts or live payment statuses.
 * @param {object[]} entries
 * @returns {{ totalEntries: number, officialConfirmedCount: number, userEnteredCount: number, delayedUserReports: number, unverifiedCount: number }}
 */
export function summarizeTransitRentLedger(entries = []) {
  let officialConfirmedCount = 0;
  let userEnteredCount = 0;
  let delayedUserReports = 0;
  let unverifiedCount = 0;

  for (const item of entries) {
    if (item.origin === 'official_published' && item.status === 'official_confirmed_sample') {
      officialConfirmedCount += 1;
    } else {
      userEnteredCount += 1;
      if (item.status === 'user_reported_delayed' || item.status === 'user_reported_partial') {
        delayedUserReports += 1;
      }
      unverifiedCount += 1;
    }
  }

  return {
    totalEntries: entries.length,
    officialConfirmedCount,
    userEnteredCount,
    delayedUserReports,
    unverifiedCount,
  };
}

/**
 * Computes checklist completion progress separating required vs optional evidence.
 * @param {Record<string, boolean>} checkedIds
 * @returns {{ total: number, completed: number, percent: number, requiredTotal: number, requiredCompleted: number, optionalTotal: number, optionalCompleted: number }}
 */
export function computeChecklistProgress(checkedIds = {}) {
  const required = EVIDENCE_CHECKLIST.filter((item) => item.required);
  const optional = EVIDENCE_CHECKLIST.filter((item) => !item.required);
  const requiredCompleted = required.filter((item) => Boolean(checkedIds[item.id])).length;
  const optionalCompleted = optional.filter((item) => Boolean(checkedIds[item.id])).length;
  const total = EVIDENCE_CHECKLIST.length;
  const completed = requiredCompleted + optionalCompleted;
  return {
    total,
    completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    requiredTotal: required.length,
    requiredCompleted,
    optionalTotal: optional.length,
    optionalCompleted,
  };
}

/**
 * Generates a neutral, redacted, printable/downloadable summary packet.
 * @param {object} params
 * @returns {string}
 */
export function buildRedactedSummaryText({
  record,
  checkedIds = {},
  exposeFullRefs = false,
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const safeRecord = normalizeNoticeRecord(record);
  const provenance = evaluateRecordProvenance(safeRecord, { referenceDate });
  const rentSummary = summarizeTransitRentLedger(safeRecord.transitRentEntries);
  const checklist = computeChecklistProgress(checkedIds);

  const noticeRefDisplay = exposeFullRefs
    ? redactSensitiveText(safeRecord.noticeRef).text
    : maskNoticeReference(safeRecord.noticeRef);
  const unitRefDisplay = safeRecord.unitRef
    ? exposeFullRefs
      ? redactSensitiveText(safeRecord.unitRef).text
      : maskUnitReference(safeRecord.unitRef)
    : 'Not specified';

  const lines = [
    'SLUM REHABILITATION TRANSIT RENT & NOTICE TRACKER — REDACTED EVIDENCE SUMMARY',
    `Generated Reference Date: ${referenceDate}`,
    `Notice Reference: ${noticeRefDisplay}`,
    `Unit / Tenement Reference: ${unitRefDisplay}`,
    `Title: ${safeRecord.title || 'Unspecified'}`,
    `Issuing Authority: ${safeRecord.issuingAuthority || 'Unspecified'}`,
    `Jurisdiction Layer: ${safeRecord.jurisdiction.toUpperCase()}`,
    `Record Origin: ${RECORD_ORIGIN_META[safeRecord.recordOrigin]?.label || 'User-entered'}`,
    `Verification Status: ${VERIFICATION_STATUS_META[provenance.effectiveStatus]?.label || 'Unverified'}`,
    `Provenance Flags: ${provenance.flags.length ? provenance.flags.join(', ') : 'none'}`,
    `Official Source URL: ${safeRecord.sourceUrl || 'Not published / unavailable'}`,
    `Publication Date: ${safeRecord.publicationDate || 'Not published'}`,
    `Effective Date: ${safeRecord.effectiveDate || 'Not published'}`,
    `Last Verified: ${safeRecord.lastVerifiedAt || 'Never verified'}`,
    `Grievance Owner: ${safeRecord.grievanceOwner || 'Verify with issuing authority'}`,
    '',
    'EVIDENCE CHECKLIST PROGRESS',
    `- Required evidence ready: ${checklist.requiredCompleted} / ${checklist.requiredTotal}`,
    `- Optional evidence ready: ${checklist.optionalCompleted} / ${checklist.optionalTotal}`,
    ...EVIDENCE_CHECKLIST.map(
      (item) =>
        `[${checkedIds[item.id] ? 'x' : ' '}] (${item.required ? 'Required' : 'Optional'}) ${item.label}`,
    ),
    '',
    'TRANSIT-RENT LEDGER SUMMARY (USER-ENTERED ENTRIES ARE NOT OFFICIAL STATUS)',
    `- Total entries: ${rentSummary.totalEntries}`,
    `- Officially confirmed (sample/published): ${rentSummary.officialConfirmedCount}`,
    `- User-entered / unverified: ${rentSummary.userEnteredCount}`,
    `- User-reported delayed or partial: ${rentSummary.delayedUserReports}`,
    ...safeRecord.transitRentEntries.map(
      (e) =>
        `  * ${e.period} | ${e.origin === 'official_published' ? '[OFFICIAL SOURCE]' : '[USER-ENTERED - NOT OFFICIAL]'} | ${e.status} | Ref: ${redactSensitiveText(e.receiptRef || 'None').text}`,
    ),
    '',
    'AMENDMENT & VERSION HISTORY',
    ...(safeRecord.amendmentHistory.length
      ? safeRecord.amendmentHistory.map(
          (a) => `  * v${a.version} (${a.date}) [${a.status}]: ${redactSensitiveText(a.summary).text}`,
        )
      : ['  * No amendment history recorded.']),
    '',
    'DISCLAIMER',
    NON_AUTHORITY_DISCLAIMER,
  ];

  return redactSensitiveText(lines.join('\n')).text;
}

/**
 * Generates a sanitized JSON export object with sensitive values redacted.
 */
export function buildRedactedExportPayload({
  record,
  checkedIds = {},
  exposeFullRefs = false,
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const safeRecord = normalizeNoticeRecord(record);
  const provenance = evaluateRecordProvenance(safeRecord, { referenceDate });
  return sanitizeForLog({
    exportedAt: referenceDate,
    disclaimer: NON_AUTHORITY_DISCLAIMER,
    identityProtected: !exposeFullRefs,
    noticeRef: exposeFullRefs ? safeRecord.noticeRef : maskNoticeReference(safeRecord.noticeRef),
    unitRef: exposeFullRefs ? safeRecord.unitRef : maskUnitReference(safeRecord.unitRef),
    jurisdiction: safeRecord.jurisdiction,
    recordOrigin: safeRecord.recordOrigin,
    provenance,
    sourceUrl: safeRecord.sourceUrl,
    publicationDate: safeRecord.publicationDate,
    effectiveDate: safeRecord.effectiveDate,
    lastVerifiedAt: safeRecord.lastVerifiedAt,
    version: safeRecord.version,
    amendmentHistory: safeRecord.amendmentHistory,
    transitRentEntries: safeRecord.transitRentEntries.map((entry) => ({
      ...entry,
      isOfficialConfirmation: entry.origin === 'official_published' && entry.status === 'official_confirmed_sample',
    })),
    checklistProgress: computeChecklistProgress(checkedIds),
    reviewerNotes: safeRecord.reviewerNotes,
    changeHistory: safeRecord.changeHistory,
  });
}

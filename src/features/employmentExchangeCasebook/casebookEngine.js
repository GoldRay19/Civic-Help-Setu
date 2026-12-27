/**
 * Pure domain logic for the Employment Exchange Registration Renewal &
 * Profile Correction Casebook (#6100).
 *
 * Covers:
 * - Source freshness, staleness, expiry, conflict, superseded & incomplete flags
 * - Strict jurisdiction boundary separation & cross-jurisdiction warnings
 * - Validation for public records, citizen case form, evidence entries & reviewer notes
 * - Duplicate detection for both public records and citizen evidence entries
 * - Role/permission enforcement (citizens cannot mutate/verify public records)
 * - Auditable change history & source amendment versioning
 * - Evidence chronology separating user-entered updates from official sources
 * - Redacted export builders (.txt, .json, formula-safe .csv) & printable summary
 */

import {
  CATALOG_VERSION,
  DEFAULT_CHECKLIST_ITEMS,
  STALE_THRESHOLD_DAYS,
  VERIFICATION_STATUSES,
  WORKSPACE_FIELDS,
} from './catalog.js';
import {
  PRIVACY_NOTICE,
  detectSensitiveData,
  maskReference,
  redactCasebookText,
  redactStructuredData,
  safeCsvCell,
  sanitizePlainText,
  validateSourceUrl,
} from './privacy.js';

export const VALID_JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const VALID_VERIFICATION_STATUSES = Object.freeze(Object.keys(VERIFICATION_STATUSES));

export const ROLE_PERMISSIONS = Object.freeze({
  citizen: Object.freeze({
    label: 'Citizen (Read-only public records)',
    canEditDraft: true,
    canAddUserEvidence: true,
    canMarkOfficiallyConfirmed: false,
    canVerifyPublicRecord: false,
    canAddReviewerNote: false,
    canAmendPublicRecord: false,
  }),
  reviewer: Object.freeze({
    label: 'Reviewer (Local simulated review)',
    canEditDraft: true,
    canAddUserEvidence: true,
    canMarkOfficiallyConfirmed: false,
    canVerifyPublicRecord: true,
    canAddReviewerNote: true,
    canAmendPublicRecord: true,
  }),
});

export function canPerformAction(role, action) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return Boolean(perms[action]);
}

export function isValidIsoDate(value) {
  if (!value) return true;
  const str = String(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day
  );
}

export function createLocalDate(referenceDate) {
  if (referenceDate && isValidIsoDate(referenceDate)) return referenceDate;
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso) || !earlierIso || !laterIso) {
    return null;
  }
  const a = new Date(`${earlierIso}T00:00:00Z`).getTime();
  const b = new Date(`${laterIso}T00:00:00Z`).getTime();
  return Math.floor((b - a) / 86400000);
}

/**
 * Evaluate source freshness and surface all review flags (never hiding records
 * and never silently picking a winner among conflicting notices).
 */
export function evaluateSourceFreshness(record, referenceDate = createLocalDate()) {
  const flags = [];
  const reasons = [];
  const status = record?.verificationStatus || 'unverified';
  const ageDays = record?.lastVerifiedAt
    ? daysBetweenIso(record.lastVerifiedAt, referenceDate)
    : null;

  if (status === 'superseded' || record?.supersededBy) {
    flags.push('superseded');
    reasons.push(
      record?.supersededBy
        ? `Superseded by ${record.supersededBy}. Retained for amendment history.`
        : 'Marked superseded; check for a newer version.',
    );
  }

  if (status === 'conflicting' || (Array.isArray(record?.conflictsWith) && record.conflictsWith.length > 0)) {
    flags.push('conflicting');
    reasons.push('Conflicts with another published record; verify directly with the issuing authority.');
  }

  if (status === 'unavailable') {
    flags.push('unavailable');
    reasons.push('Source was unavailable at last check; confirm via official directory or offline office.');
  }

  if (
    status === 'incomplete' ||
    record?.completeness === 'incomplete' ||
    record?.completeness === 'partial' ||
    (Array.isArray(record?.missingDetails) && record.missingDetails.length > 0)
  ) {
    flags.push('incomplete');
    reasons.push('Some official details (window, fee, or contact route) are missing from this record.');
  }

  if (!record?.lastVerifiedAt) {
    if (!flags.includes('unavailable')) flags.push('unverified');
    reasons.push('No last-verified timestamp recorded.');
  } else if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    flags.push('stale');
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day freshness window).`);
  } else if (ageDays !== null && ageDays < 0) {
    flags.push('unverified');
    reasons.push('Last-verified date is in the future; review timestamp.');
  }

  if (status === 'unverified' && !flags.includes('unverified')) {
    flags.push('unverified');
    reasons.push('Record has not been independently verified.');
  }

  if (status === 'stale' && !flags.includes('stale')) {
    flags.push('stale');
    reasons.push('Explicitly flagged stale for reviewer re-check.');
  }

  const uniqueFlags = [...new Set(flags)];
  const needsReview = uniqueFlags.length > 0;
  const effectiveStatus = uniqueFlags.includes('superseded')
    ? 'superseded'
    : uniqueFlags.includes('conflicting')
      ? 'conflicting'
      : uniqueFlags.includes('unavailable')
        ? 'unavailable'
        : uniqueFlags.includes('stale')
          ? 'stale'
          : uniqueFlags.includes('incomplete')
            ? 'incomplete'
            : uniqueFlags.includes('unverified')
              ? 'unverified'
              : 'verified';

  return {
    effectiveStatus,
    flags: uniqueFlags,
    ageDays,
    needsReview,
    isFreshVerified: !needsReview && status === 'verified',
    reasons,
  };
}

/**
 * Filter records by jurisdiction level while keeping boundaries explicit.
 */
export function filterRecordsByJurisdiction(records = [], level = 'all') {
  if (!level || level === 'all') return [...records];
  return records.filter((record) => record.jurisdictionLevel === level);
}

/**
 * Check whether two records cross a jurisdiction boundary (e.g. applying a
 * national directory note or district notice directly as a State rule).
 */
export function validateJurisdictionBoundary(sourceRecord, targetJurisdictionLevel) {
  if (!sourceRecord || !targetJurisdictionLevel) {
    return { matches: false, warning: 'Missing jurisdiction information.' };
  }
  if (sourceRecord.jurisdictionLevel === targetJurisdictionLevel) {
    return { matches: true, warning: '' };
  }
  return {
    matches: false,
    warning: `Jurisdiction boundary: "${sourceRecord.title}" is a ${sourceRecord.jurisdictionLevel}-level record and cannot replace ${targetJurisdictionLevel}-level rules. Verify locally.`,
  };
}

/**
 * Validate a public source record before adding or amending it.
 */
export function validatePublicRecord(record = {}) {
  const errors = {};

  if (!sanitizePlainText(record.title, 200)) {
    errors.title = 'Title is required.';
  }
  if (!sanitizePlainText(record.issuingAuthority, 200)) {
    errors.issuingAuthority = 'Issuing authority is required.';
  }
  if (!VALID_JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.jurisdictionLevel = 'Jurisdiction must be national, state, district, municipal, or agency.';
  }
  if (!sanitizePlainText(record.jurisdictionName, 160)) {
    errors.jurisdictionName = 'Jurisdiction name is required.';
  }

  const urlCheck = validateSourceUrl(record.sourceUrl);
  if (!urlCheck.valid) {
    errors.sourceUrl = urlCheck.reason;
  }

  if (!record.publicationDate || !isValidIsoDate(record.publicationDate)) {
    errors.publicationDate = 'Valid publication date (YYYY-MM-DD) is required.';
  }
  if (!record.effectiveDate || !isValidIsoDate(record.effectiveDate)) {
    errors.effectiveDate = 'Valid effective date (YYYY-MM-DD) is required.';
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.lastVerifiedAt = 'Last-verified timestamp must be a valid YYYY-MM-DD date.';
  }
  if (
    record.publicationDate &&
    record.effectiveDate &&
    isValidIsoDate(record.publicationDate) &&
    isValidIsoDate(record.effectiveDate) &&
    record.effectiveDate < record.publicationDate
  ) {
    errors.effectiveDate = 'Effective date cannot be earlier than publication date.';
  }

  if (!VALID_VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.verificationStatus = 'Choose a recognized verification status.';
  }

  if (!sanitizePlainText(record.sourceVersion, 40)) {
    errors.sourceVersion = 'Source version is required (e.g., v1.0).';
  }

  const sensitiveHits = detectSensitiveData(
    [record.title, record.summary, record.renewalRule, record.feesNote, record.reviewerNote].join(' '),
  );
  if (sensitiveHits.length > 0) {
    errors.sensitiveData = `Remove sensitive values before saving: ${sensitiveHits.map((h) => h.label).join(', ')}.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    urlWarning: urlCheck.valid && !urlCheck.isOfficialDomain ? urlCheck.reason : '',
  };
}

/**
 * Validate the citizen's case details form, flagging invalid dates, overly long
 * values, and accidental personal data or credential input.
 */
export function validateCaseForm(form = {}) {
  const errors = {};
  const sensitiveWarnings = {};

  for (const fieldDef of WORKSPACE_FIELDS) {
    const raw = String(form[fieldDef.key] ?? '');
    if (raw.length > fieldDef.maxLength) {
      errors[fieldDef.key] = `Keep this entry under ${fieldDef.maxLength} characters.`;
    }
    if (fieldDef.type === 'date' && raw && !isValidIsoDate(raw)) {
      errors[fieldDef.key] = 'Enter a valid calendar date (YYYY-MM-DD).';
    }
    const sensitive = detectSensitiveData(raw);
    if (sensitive.length > 0) {
      sensitiveWarnings[fieldDef.key] =
        `Possible sensitive data detected (${sensitive.map((s) => s.label).join(', ')}). It will be redacted in saved drafts and exports.`;
    }
  }

  const ackDate = form['Last acknowledgement date'];
  const followUpDate = form['Follow-up date'];
  if (ackDate && followUpDate && isValidIsoDate(ackDate) && isValidIsoDate(followUpDate)) {
    if (followUpDate < ackDate) {
      errors['Follow-up date'] = 'Follow-up date cannot be earlier than the last acknowledgement date.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sensitiveWarnings,
    hasSensitiveWarnings: Object.keys(sensitiveWarnings).length > 0,
  };
}

/**
 * Validate a user-entered evidence/chronology entry.
 */
export function validateEvidenceEntry(entry = {}) {
  const errors = {};
  const summary = sanitizePlainText(entry.summary, 280);
  const documentType = sanitizePlainText(entry.documentType, 120);

  if (!entry.date || !isValidIsoDate(entry.date)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  }
  if (!documentType) {
    errors.documentType = 'Enter a document or update type.';
  }
  if (!summary) {
    errors.summary = 'Write a short non-sensitive summary.';
  }
  if (summary.length > 240) {
    errors.summary = 'Keep the summary under 240 characters.';
  }
  if (entry.sourceOrigin && entry.sourceOrigin !== 'user_entered') {
    errors.sourceOrigin = 'Citizen entries are always classified as user_entered (never official status).';
  }

  const sensitiveWarnings = detectSensitiveData(`${documentType} ${summary} ${entry.maskedRef || ''}`);

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sensitiveWarnings,
  };
}

/**
 * Normalize text for duplicate fingerprinting.
 */
function normalizeFingerprint(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Detect duplicate public source records (same authority + jurisdiction + title
 * or same sourceUrl + sourceVersion).
 */
export function detectDuplicateRecords(existingRecords = [], candidate = {}) {
  const candTitle = normalizeFingerprint(candidate.title);
  const candAuthority = normalizeFingerprint(candidate.issuingAuthority);
  const candJurisdiction = normalizeFingerprint(candidate.jurisdictionLevel);
  const candUrl = normalizeFingerprint(candidate.sourceUrl);
  const candVersion = normalizeFingerprint(candidate.sourceVersion);

  const duplicates = existingRecords.filter((rec) => {
    if (candidate.id && rec.id === candidate.id) return false;
    const sameTitleAndScope =
      candTitle &&
      candTitle === normalizeFingerprint(rec.title) &&
      candAuthority === normalizeFingerprint(rec.issuingAuthority) &&
      candJurisdiction === normalizeFingerprint(rec.jurisdictionLevel);
    const sameUrlAndVersion =
      candUrl &&
      candVersion &&
      candUrl === normalizeFingerprint(rec.sourceUrl) &&
      candVersion === normalizeFingerprint(rec.sourceVersion);
    return Boolean(sameTitleAndScope || sameUrlAndVersion);
  });

  return {
    isDuplicate: duplicates.length > 0,
    matches: duplicates,
  };
}

/**
 * Detect duplicate user-entered evidence entries (same date + normalized
 * summary, or same date + masked reference + document type).
 */
export function detectDuplicateEvidence(existingEntries = [], candidate = {}) {
  const candDate = String(candidate.date || '').trim();
  const candSummary = normalizeFingerprint(candidate.summary);
  const candType = normalizeFingerprint(candidate.documentType);
  const candRef = normalizeFingerprint(maskReference(candidate.maskedRef || ''));

  const matches = existingEntries.filter((item) => {
    if (candidate.id && item.id === candidate.id) return false;
    if (item.date !== candDate) return false;
    const sameSummary = candSummary && candSummary === normalizeFingerprint(item.summary);
    const sameTypeAndRef =
      candRef &&
      candRef !== 'xxxx' &&
      candType === normalizeFingerprint(item.documentType) &&
      candRef === normalizeFingerprint(maskReference(item.maskedRef || ''));
    return Boolean(sameSummary || sameTypeAndRef);
  });

  return {
    isDuplicate: matches.length > 0,
    matches,
  };
}

/**
 * Compute checklist progress broken down by overall, required, and optional items.
 */
export function computeChecklistProgress(checkedMap = {}, items = DEFAULT_CHECKLIST_ITEMS) {
  const total = items.length;
  const requiredItems = items.filter((item) => item.requirement === 'required');
  const optionalItems = items.filter((item) => item.requirement !== 'required');

  const completedTotal = items.filter((_, idx) => Boolean(checkedMap[idx])).length;
  const completedRequired = items.filter(
    (item, idx) => item.requirement === 'required' && Boolean(checkedMap[idx]),
  ).length;
  const completedOptional = items.filter(
    (item, idx) => item.requirement !== 'required' && Boolean(checkedMap[idx]),
  ).length;

  return {
    total,
    completedTotal,
    remainingTotal: total - completedTotal,
    percent: total > 0 ? Math.round((completedTotal / total) * 100) : 0,
    requiredTotal: requiredItems.length,
    completedRequired,
    optionalTotal: optionalItems.length,
    completedOptional,
  };
}

/**
 * Sort evidence entries chronologically (newest first) while enforcing
 * sourceOrigin labels that distinguish user-entered updates from official sources.
 */
export function buildEvidenceChronology(entries = []) {
  return [...entries]
    .map((entry) => ({
      ...entry,
      maskedRef: entry.maskedRef ? maskReference(entry.maskedRef) : '',
      summary: redactCasebookText(sanitizePlainText(entry.summary, 280)),
      sourceOrigin: 'user_entered',
      officialStatusLabel: 'User-entered update (not official status)',
    }))
    .sort((a, b) => {
      if (a.date === b.date) return String(b.id || '').localeCompare(String(a.id || ''));
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
}

/**
 * Create an immutable, redacted audit-log entry.
 */
export function createAuditEntry({
  actorRole = 'citizen',
  action,
  recordId,
  reviewerNote = '',
  fieldChanges = {},
  timestamp = new Date().toISOString(),
}) {
  return Object.freeze({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp,
    actorRole,
    action: sanitizePlainText(action, 80),
    recordId: sanitizePlainText(recordId, 80),
    reviewerNote: redactCasebookText(sanitizePlainText(reviewerNote, 320)),
    fieldChanges: redactStructuredData(fieldChanges),
  });
}

/**
 * Apply an amendment or reviewer note to a public source record, enforcing
 * role permissions and appending both amendment history and an audit entry.
 */
export function applyRecordAmendment({
  record,
  actorRole = 'citizen',
  reviewerNote = '',
  newStatus,
  newVersion,
  amendmentSummary = '',
  verifiedDate = createLocalDate(),
  existingRecords = [],
}) {
  if (!canPerformAction(actorRole, 'canAmendPublicRecord')) {
    return {
      ok: false,
      error: 'Permission denied: citizens cannot modify or verify public source records.',
    };
  }

  const cleanNote = sanitizePlainText(reviewerNote, 320);
  if (!cleanNote || cleanNote.length < 10) {
    return {
      ok: false,
      error: 'Reviewer note must be at least 10 characters explaining the reason for the change.',
    };
  }

  const sensitiveHits = detectSensitiveData(`${cleanNote} ${amendmentSummary}`);
  if (sensitiveHits.length > 0) {
    return {
      ok: false,
      error: `Remove sensitive data from reviewer note (${sensitiveHits.map((h) => h.label).join(', ')}).`,
    };
  }

  const nextStatus = newStatus || record.verificationStatus;
  const nextVersion = sanitizePlainText(newVersion || record.sourceVersion, 40);
  const candidate = {
    ...record,
    verificationStatus: nextStatus,
    sourceVersion: nextVersion,
    lastVerifiedAt: verifiedDate,
  };

  const validation = validatePublicRecord(candidate);
  if (!validation.valid) {
    return {
      ok: false,
      error: Object.values(validation.errors)[0] || 'Invalid record amendment.',
    };
  }

  if (nextVersion !== record.sourceVersion) {
    const dupCheck = detectDuplicateRecords(
      existingRecords.filter((r) => r.id !== record.id),
      candidate,
    );
    if (dupCheck.isDuplicate) {
      return {
        ok: false,
        error: 'Duplicate version detected: another record already matches this source URL and version.',
      };
    }
  }

  const amendment = {
    version: nextVersion,
    date: verifiedDate,
    note: redactCasebookText(sanitizePlainText(amendmentSummary || cleanNote, 240)),
  };

  const updatedRecord = {
    ...candidate,
    amendmentHistory: [...(record.amendmentHistory || []), amendment],
  };

  const auditEntry = createAuditEntry({
    actorRole,
    action: nextStatus !== record.verificationStatus ? 'status_updated' : 'reviewer_note_added',
    recordId: record.id,
    reviewerNote: cleanNote,
    fieldChanges: {
      verificationStatus: { from: record.verificationStatus, to: nextStatus },
      sourceVersion: { from: record.sourceVersion, to: nextVersion },
      lastVerifiedAt: { from: record.lastVerifiedAt, to: verifiedDate },
    },
  });

  return {
    ok: true,
    updatedRecord,
    auditEntry,
  };
}

/**
 * Build a neutral follow-up enquiry draft containing only redacted user entries.
 */
export function buildFollowUpDraft(form = {}) {
  const details = WORKSPACE_FIELDS
    .filter((f) => sanitizePlainText(form[f.key]))
    .map((f) => `${f.label}: ${redactCasebookText(form[f.key])}`);

  return [
    'Subject: Request for published procedure — Employment exchange registration renewal / correction',
    '',
    'Hello,',
    '',
    'I am seeking confirmation of the currently published procedure for the following enquiry:',
    ...(details.length ? details : ['(No case details entered yet)']),
    '',
    'Please confirm:',
    '1. Which official office/jurisdiction holds this registration.',
    '2. Required versus optional evidence and any officially published fee.',
    '3. Whether an online or offline assisted route applies, and how acknowledgement is issued.',
    '',
    'Thank you.',
    '',
    '---',
    'Draft prepared in Civic Help Setu (independent platform, not an official submission).',
  ].join('\n');
}

/**
 * Build redacted plain-text summary export.
 */
export function buildCasebookExportText({
  form = {},
  checked = {},
  evidence = [],
  notes = '',
  records = [],
  auditLog = [],
  referenceDate = createLocalDate(),
}) {
  const progress = computeChecklistProgress(checked);
  const chronology = buildEvidenceChronology(evidence);

  const lines = [
    'Employment Exchange Registration Renewal & Profile Correction Casebook',
    '=====================================================================',
    `Prepared on: ${referenceDate}`,
    `Catalog version: ${CATALOG_VERSION}`,
    'Status notice: USER-PREPARED SUMMARY — NOT AN OFFICIAL APPLICATION, APPROVAL, OR LIVE STATUS.',
    '',
    '1. CASE DETAILS (USER-ENTERED, REDACTED)',
    ...WORKSPACE_FIELDS.map(
      (f) => `- ${f.label}: ${redactCasebookText(form[f.key]) || 'Not provided'}`,
    ),
    '',
    `2. CHECKLIST PROGRESS: ${progress.completedTotal}/${progress.total} (${progress.percent}%)`,
    ...DEFAULT_CHECKLIST_ITEMS.map(
      (item, idx) =>
        `[${checked[idx] ? 'x' : ' '}] (${item.requirement.toUpperCase()}) ${item.label}`,
    ),
    '',
    '3. EVIDENCE CHRONOLOGY (USER-ENTERED — NOT OFFICIAL STATUS)',
    ...(chronology.length
      ? chronology.map(
          (entry) =>
            `- ${entry.date} | ${entry.documentType} | Ref: ${entry.maskedRef || 'N/A'} | ${entry.summary} [User-entered]`,
        )
      : ['- No user-entered evidence entries recorded yet.']),
    '',
    '4. REFERENCED AUTHORITATIVE SOURCES & FRESHNESS',
    ...records.map((rec) => {
      const evalInfo = evaluateSourceFreshness(rec, referenceDate);
      return `- [${rec.jurisdictionLevel.toUpperCase()}] ${rec.title} (${rec.sourceVersion}, ${evalInfo.effectiveStatus}) — ${rec.sourceUrl}`;
    }),
    '',
    '5. PRIVATE NOTES (USER-ENTERED, REDACTED)',
    redactCasebookText(notes) || 'None',
    '',
    `6. AUDIT LOG ENTRIES: ${auditLog.length}`,
    ...auditLog.slice(0, 20).map(
      (a) => `- ${a.timestamp} | ${a.actorRole} | ${a.action} | ${a.recordId} | ${a.reviewerNote}`,
    ),
    '',
    'DISCLAIMER',
    'This summary does not represent a government authority or guarantee employment/outcomes.',
    PRIVACY_NOTICE,
  ];

  return lines.join('\n');
}

/**
 * Build structured, redacted JSON bundle for offline storage or transfer.
 */
export function buildCasebookExportJson(payload) {
  const referenceDate = payload.referenceDate || createLocalDate();
  const progress = computeChecklistProgress(payload.checked || {});
  const chronology = buildEvidenceChronology(payload.evidence || []);

  const bundle = {
    schemaVersion: '1.0.0',
    catalogVersion: CATALOG_VERSION,
    preparedOn: referenceDate,
    isOfficialStatus: false,
    officialGuarantee: false,
    disclaimer:
      'Independent Civic Help Setu preparation bundle. User-entered notes are NOT official case status.',
    privacyNotice: PRIVACY_NOTICE,
    form: redactStructuredData(payload.form || {}),
    checklistProgress: progress,
    checked: payload.checked || {},
    userEnteredEvidenceChronology: chronology,
    notes: redactCasebookText(payload.notes || ''),
    sourcesSnapshot: (payload.records || []).map((rec) => ({
      id: rec.id,
      title: rec.title,
      jurisdictionLevel: rec.jurisdictionLevel,
      jurisdictionName: rec.jurisdictionName,
      issuingAuthority: rec.issuingAuthority,
      sourceUrl: rec.sourceUrl,
      sourceVersion: rec.sourceVersion,
      publicationDate: rec.publicationDate,
      effectiveDate: rec.effectiveDate,
      lastVerifiedAt: rec.lastVerifiedAt,
      freshness: evaluateSourceFreshness(rec, referenceDate),
    })),
    auditLog: redactStructuredData(payload.auditLog || []),
  };

  return JSON.stringify(bundle, null, 2);
}

/**
 * Build formula-safe, redacted CSV chronology export.
 */
export function buildCasebookExportCsv(evidence = []) {
  const chronology = buildEvidenceChronology(evidence);
  const header = [
    'Date',
    'Document Type',
    'Requirement',
    'Jurisdiction Level',
    'Masked Reference',
    'Summary (Redacted)',
    'Origin Label',
  ].map(safeCsvCell).join(',');

  const rows = chronology.map((entry) =>
    [
      entry.date,
      entry.documentType,
      entry.requirement || 'required',
      entry.jurisdictionLevel || 'state',
      entry.maskedRef || '',
      entry.summary,
      'User-entered (not official status)',
    ].map(safeCsvCell).join(','),
  );

  return [header, ...rows].join('\n');
}

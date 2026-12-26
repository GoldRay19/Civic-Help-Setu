/**
 * Pure domain engine for the Public Telecom Tower Permission Notice & Community Information Register.
 *
 * Guarantees:
 * - Strict record validation (authority, jurisdiction level/name, HTTPS source URL, dates, status).
 * - Separation of National / State / District / Municipal / Agency jurisdiction layers.
 * - Source freshness/expiry evaluation (fresh, aging, stale, missing).
 * - Duplicate detection across notices (normalized noticeRef, or authority + sourceUrl + publicationDate).
 * - Amendment/version preservation (prior version archived & marked superseded, never erased).
 * - Conflict detection when two active records target the same siteRef with differing claims/status.
 * - Strict separation between official/indexed records and user-entered notes (`isOfficialStatus: false`).
 * - Role-based workflow permission guards for review notes and verification-status updates.
 * - Append-only auditable change history with automatic sensitive-data redaction.
 */

import {
  ACTOR_ROLES,
  AGING_AFTER_DAYS,
  CONTENT_KINDS,
  JURISDICTION_LEVELS,
  NON_AUTHORITY_DISCLAIMER,
  REGISTER_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { sanitizeForRegisterLog, sanitizeSourceUrl, scanSensitiveText } from './privacy.js';
import { isFormDirty } from '../../utils/formDraft.js';

const VALID_JURISDICTION_IDS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value) {
  if (!value || !ISO_DATE_RE.test(value)) return false;
  const dt = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === value;
}

function diffDays(olderDate, newerDate) {
  if (!isValidIsoDate(olderDate) || !isValidIsoDate(newerDate)) return null;
  const start = Date.parse(`${olderDate}T00:00:00Z`);
  const end = Date.parse(`${newerDate}T00:00:00Z`);
  return Math.floor((end - start) / 86400000);
}

function normToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function getRolePermissions(roleId) {
  return ACTOR_ROLES.find((role) => role.id === roleId) || ACTOR_ROLES[0];
}

export function isOfficialGovDomain(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && (parsed.hostname.endsWith('.gov.in') || parsed.hostname.endsWith('.nic.in'));
  } catch {
    return false;
  }
}

export function normalizeNoticeRecord(raw = {}) {
  const jurisdictionLevel = VALID_JURISDICTION_IDS.has(raw?.jurisdiction?.level)
    ? raw.jurisdiction.level
    : 'municipal';
  const verificationStatus = VERIFICATION_STATUSES.includes(raw.verificationStatus)
    ? raw.verificationStatus
    : 'unverified';

  return {
    id: String(raw.id || `notice-${Date.now()}`),
    noticeRef: String(raw.noticeRef ?? '').trim(),
    siteRef: String(raw.siteRef ?? '').trim(),
    title: sanitizeForRegisterLog(String(raw.title ?? '').trim()),
    issuingAuthority: sanitizeForRegisterLog(String(raw.issuingAuthority ?? '').trim()),
    jurisdiction: {
      level: jurisdictionLevel,
      name: sanitizeForRegisterLog(String(raw?.jurisdiction?.name ?? '').trim()),
      code: String(raw?.jurisdiction?.code ?? '').trim().toUpperCase(),
    },
    summary: sanitizeForRegisterLog(String(raw.summary ?? '').trim()),
    sourceUrl: String(raw.sourceUrl ?? '').trim(),
    sourceVersion: String(raw.sourceVersion ?? 'v1').trim() || 'v1',
    publicationDate: String(raw.publicationDate ?? '').trim(),
    effectiveDate: String(raw.effectiveDate ?? '').trim(),
    lastVerifiedAt: String(raw.lastVerifiedAt ?? '').trim(),
    verificationStatus,
    contentKind: Object.values(CONTENT_KINDS).includes(raw.contentKind)
      ? raw.contentKind
      : CONTENT_KINDS.GENERAL_GUIDANCE,
    isSyntheticExample: Boolean(raw.isSyntheticExample),
    supersedesId: raw.supersedesId ? String(raw.supersedesId) : null,
    supersededById: raw.supersededById ? String(raw.supersededById) : null,
    versionHistory: Array.isArray(raw.versionHistory) ? raw.versionHistory.map((v) => ({ ...v })) : [],
    reviewerNotes: Array.isArray(raw.reviewerNotes) ? raw.reviewerNotes.map((n) => ({ ...n })) : [],
    changeHistory: Array.isArray(raw.changeHistory) ? raw.changeHistory.map((c) => ({ ...c })) : [],
  };
}

/**
 * Validates a candidate public notice record before inserting or updating.
 * Never allows sensitive credentials/personal IDs to pass silently without flagging.
 */
export function validateNoticeRecord(raw = {}) {
  const errors = [];
  const warnings = [];

  const title = String(raw.title ?? '').trim();
  const authority = String(raw.issuingAuthority ?? '').trim();
  const level = String(raw?.jurisdiction?.level ?? '').trim();
  const jurisdictionName = String(raw?.jurisdiction?.name ?? '').trim();
  const pubDate = String(raw.publicationDate ?? '').trim();
  const effDate = String(raw.effectiveDate ?? '').trim();
  const lastVerified = String(raw.lastVerifiedAt ?? '').trim();
  const summary = String(raw.summary ?? '').trim();

  if (title.length < 5) {
    errors.push({ field: 'title', message: 'Title must be at least 5 characters.' });
  }
  if (authority.length < 3) {
    errors.push({ field: 'issuingAuthority', message: 'Issuing authority is required.' });
  }
  if (!VALID_JURISDICTION_IDS.has(level)) {
    errors.push({
      field: 'jurisdiction.level',
      message: 'Jurisdiction level must be national, state, district, municipal, or agency.',
    });
  }
  if (jurisdictionName.length < 2) {
    errors.push({ field: 'jurisdiction.name', message: 'Jurisdiction name (e.g., State, District, or Ward) is required.' });
  }

  // Jurisdiction boundary check: prevent mislabelling local/municipal notices as national rules
  const combinedLabel = `${title} ${authority} ${jurisdictionName}`.toLowerCase();
  if (
    level === 'national' &&
    /\b(municipal|corporation|ward|panchayat|collectorate|district telecom)\b/.test(combinedLabel)
  ) {
    errors.push({
      field: 'jurisdiction.level',
      message: 'Local, ward, municipal, or district notices cannot be classified as National rules.',
    });
  }
  if (
    level === 'municipal' &&
    /\b(department of telecommunications|dot \(india\)|all states \/ uts|central rules)\b/.test(combinedLabel)
  ) {
    warnings.push({
      field: 'jurisdiction.level',
      message: 'This appears to describe a national DoT rule rather than a municipal notice — check the jurisdiction layer.',
    });
  }

  // Source URL validation
  const urlCheck = sanitizeSourceUrl(raw.sourceUrl);
  if (!urlCheck.valid) {
    if (raw.allowIncomplete) {
      warnings.push({ field: 'sourceUrl', message: `${urlCheck.reason} Record will be flagged incomplete.` });
    } else {
      errors.push({ field: 'sourceUrl', message: urlCheck.reason });
    }
  } else if (!isOfficialGovDomain(urlCheck.url)) {
    warnings.push({
      field: 'sourceUrl',
      message: 'Source URL is not a .gov.in or .nic.in domain. Mark clearly as unverified or general guidance.',
    });
  }

  // Date validation
  if (pubDate && !isValidIsoDate(pubDate)) {
    errors.push({ field: 'publicationDate', message: 'Publication date must use YYYY-MM-DD format.' });
  }
  if (effDate && !isValidIsoDate(effDate)) {
    errors.push({ field: 'effectiveDate', message: 'Effective date must use YYYY-MM-DD format.' });
  }
  if (lastVerified && !isValidIsoDate(lastVerified)) {
    errors.push({ field: 'lastVerifiedAt', message: 'Last-verified date must use YYYY-MM-DD format.' });
  }
  if (pubDate && effDate && isValidIsoDate(pubDate) && isValidIsoDate(effDate) && effDate < pubDate) {
    warnings.push({
      field: 'effectiveDate',
      message: 'Effective date is earlier than publication date. Confirm whether this is a retrospective notice.',
    });
  }
  if (!pubDate) {
    warnings.push({ field: 'publicationDate', message: 'Publication date is missing; record may be flagged incomplete.' });
  }
  if (!lastVerified) {
    warnings.push({ field: 'lastVerifiedAt', message: 'Last-verified date is missing; record cannot be treated as fresh.' });
  }

  // Privacy scan
  const sensitiveScan = scanSensitiveText(`${title} ${authority} ${jurisdictionName} ${summary} ${raw.noticeRef ?? ''}`);
  if (sensitiveScan.hasSensitiveData) {
    warnings.push({
      field: 'privacy',
      message: `Sensitive values detected (${sensitiveScan.findings.map((f) => f.label).join(', ')}) and will be redacted.`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalizedUrl: urlCheck.valid ? urlCheck.url : '',
    sensitiveFindings: sensitiveScan.findings,
  };
}

/**
 * Evaluates freshness, completeness, and review flags for a single notice record.
 */
export function evaluateRecordFreshness(record, referenceDate = REGISTER_REFERENCE_DATE) {
  const flags = [];
  const reasons = [];
  const ageDays = diffDays(record.lastVerifiedAt, referenceDate);

  let freshness = 'fresh';
  if (!record.lastVerifiedAt || !isValidIsoDate(record.lastVerifiedAt)) {
    freshness = 'unverified_date';
    flags.push('incomplete');
    reasons.push('No valid last-verified date recorded.');
  } else if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
    freshness = 'stale';
    flags.push('stale');
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day freshness threshold).`);
  } else if (ageDays !== null && ageDays > AGING_AFTER_DAYS) {
    freshness = 'aging';
    reasons.push(`Last verified ${ageDays} days ago; schedule re-verification soon.`);
  }

  const urlCheck = sanitizeSourceUrl(record.sourceUrl);
  if (!urlCheck.valid || !record.publicationDate || !record.issuingAuthority || !record.jurisdiction?.name) {
    if (!flags.includes('incomplete')) flags.push('incomplete');
    if (!urlCheck.valid) reasons.push(`Source URL missing or invalid (${urlCheck.reason}).`);
    if (!record.publicationDate) reasons.push('Publication date missing.');
  }

  if (record.verificationStatus === 'unavailable') {
    flags.push('unavailable');
    reasons.push('Official source link or document was marked unavailable.');
  }
  if (record.verificationStatus === 'superseded' || record.supersededById) {
    flags.push('superseded');
    reasons.push('Superseded by a newer notice or amendment.');
  }
  if (record.verificationStatus === 'conflicting') {
    flags.push('conflicting');
    reasons.push('Conflicting details detected against another record.');
  }
  if (record.verificationStatus === 'stale' && !flags.includes('stale')) {
    flags.push('stale');
    reasons.push('Manually flagged stale for review.');
  }
  if (record.verificationStatus === 'incomplete' && !flags.includes('incomplete')) {
    flags.push('incomplete');
    reasons.push('Marked incomplete — missing authoritative metadata.');
  }
  if (record.verificationStatus === 'unverified') {
    flags.push('unverified');
    reasons.push('Awaiting independent verification against the official portal.');
  }

  const uniqueFlags = Array.from(new Set(flags));
  const needsReview = uniqueFlags.length > 0;

  return {
    freshness,
    ageDays,
    flags: uniqueFlags,
    needsReview,
    reasons,
    isAuthoritativeVerified:
      record.verificationStatus === 'verified' &&
      !record.isSyntheticExample &&
      urlCheck.valid &&
      isOfficialGovDomain(urlCheck.url) &&
      freshness !== 'stale',
  };
}

/**
 * Detects possible duplicate notices in the register.
 * Matches by:
 * 1. Exact normalized `noticeRef` (non-empty)
 * 2. Same normalized `issuingAuthority` + normalized `sourceUrl` + `publicationDate`
 * 3. Same normalized `title` + `jurisdiction.level` + `jurisdiction.name`
 */
export function detectDuplicateNotices(candidate, existingRecords = []) {
  const candRef = normToken(candidate.noticeRef);
  const candAuthority = normToken(candidate.issuingAuthority);
  const candUrl = sanitizeSourceUrl(candidate.sourceUrl).url.toLowerCase();
  const candPubDate = normToken(candidate.publicationDate);
  const candTitle = normToken(candidate.title);
  const candLevel = normToken(candidate?.jurisdiction?.level);
  const candJurName = normToken(candidate?.jurisdiction?.name);

  const matches = [];
  for (const record of existingRecords) {
    if (candidate.id && record.id === candidate.id) continue;

    const reasons = [];
    if (candRef && normToken(record.noticeRef) === candRef) {
      reasons.push(`Matching notice reference (${record.noticeRef}).`);
    }
    const recUrl = sanitizeSourceUrl(record.sourceUrl).url.toLowerCase();
    if (
      candAuthority &&
      candUrl &&
      candPubDate &&
      normToken(record.issuingAuthority) === candAuthority &&
      recUrl === candUrl &&
      normToken(record.publicationDate) === candPubDate
    ) {
      reasons.push('Same issuing authority, source URL, and publication date.');
    }
    if (
      candTitle &&
      candTitle.length >= 10 &&
      normToken(record.title) === candTitle &&
      normToken(record?.jurisdiction?.level) === candLevel &&
      normToken(record?.jurisdiction?.name) === candJurName
    ) {
      reasons.push('Same title and jurisdiction.');
    }

    if (reasons.length > 0) {
      matches.push({ recordId: record.id, title: record.title, noticeRef: record.noticeRef, reasons });
    }
  }

  return {
    isDuplicate: matches.length > 0,
    matches,
  };
}

/**
 * Finds cross-record conflicts across non-superseded entries targeting the same `siteRef`.
 */
export function detectSiteConflicts(records = []) {
  const bySite = new Map();
  for (const rec of records) {
    if (!rec.siteRef || rec.verificationStatus === 'superseded') continue;
    const key = normToken(rec.siteRef);
    if (!bySite.has(key)) bySite.set(key, []);
    bySite.get(key).push(rec);
  }

  const conflicts = [];
  for (const [siteKey, group] of bySite.entries()) {
    if (group.length < 2) continue;
    const levels = new Set(group.map((g) => g.jurisdiction?.level));
    const statuses = new Set(group.map((g) => g.verificationStatus));
    const dates = new Set(group.map((g) => g.effectiveDate).filter(Boolean));
    if (levels.size > 1 || statuses.size > 1 || dates.size > 1) {
      conflicts.push({
        siteRef: group[0].siteRef || siteKey,
        recordIds: group.map((g) => g.id),
        summary: `${group.length} active records reference "${group[0].siteRef}" with differing jurisdiction layers, statuses, or effective dates.`,
      });
    }
  }
  return conflicts;
}

/**
 * Records a new amendment version while preserving the prior version in history
 * and flagging the previous record as superseded.
 */
export function publishAmendmentVersion({
  existingRecords,
  previousRecordId,
  amendment,
  actorRole = 'reviewer',
  timestamp = new Date().toISOString(),
}) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canUpdateStatus) {
    return { ok: false, error: 'Only reviewers can publish an amendment that supersedes an official notice record.' };
  }

  const prev = existingRecords.find((r) => r.id === previousRecordId);
  if (!prev) {
    return { ok: false, error: 'Previous notice record not found.' };
  }

  const validation = validateNoticeRecord(amendment);
  if (!validation.valid) {
    return { ok: false, error: validation.errors.map((e) => e.message).join(' '), errors: validation.errors };
  }

  const newId = amendment.id || `notice-${Date.now()}`;
  const priorHistoryEntry = {
    version: prev.sourceVersion,
    publicationDate: prev.publicationDate,
    effectiveDate: prev.effectiveDate,
    status: 'superseded',
    note: `Superseded by ${amendment.sourceVersion || 'amendment'} on ${timestamp.slice(0, 10)}.`,
  };

  const nextRecord = normalizeNoticeRecord({
    ...amendment,
    id: newId,
    siteRef: amendment.siteRef || prev.siteRef,
    sourceUrl: validation.normalizedUrl,
    sourceVersion: amendment.sourceVersion || `${prev.sourceVersion}-amended`,
    supersedesId: prev.id,
    supersededById: null,
    verificationStatus: amendment.verificationStatus || 'unverified',
    versionHistory: [priorHistoryEntry, ...(prev.versionHistory || [])],
    changeHistory: [
      {
        id: `ch-${Date.now()}`,
        at: timestamp,
        actorRole,
        action: 'amendment_published',
        summary: sanitizeForRegisterLog(`Published amendment superseding ${prev.noticeRef || prev.id} (${prev.sourceVersion}).`),
      },
    ],
  });

  const updatedRecords = existingRecords.map((rec) => {
    if (rec.id !== prev.id) return rec;
    return {
      ...rec,
      verificationStatus: 'superseded',
      supersededById: newId,
      changeHistory: [
        ...(rec.changeHistory || []),
        {
          id: `ch-sup-${Date.now()}`,
          at: timestamp,
          actorRole,
          action: 'marked_superseded',
          summary: sanitizeForRegisterLog(`Superseded by amendment ${nextRecord.noticeRef || nextRecord.id} (${nextRecord.sourceVersion}).`),
        },
      ],
    };
  });

  return {
    ok: true,
    records: [nextRecord, ...updatedRecords],
    amendmentRecord: nextRecord,
  };
}

/**
 * Adds a reviewer note and optionally transitions verification status.
 * Strictly guarded by role permissions and appends an auditable change log entry.
 */
export function applyReviewerAction({
  existingRecords,
  recordId,
  noteText,
  nextStatus,
  actorRole = 'resident',
  timestamp = new Date().toISOString(),
}) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canReviewRecords) {
    return { ok: false, error: 'Permission denied: residents cannot record official review decisions or alter verification status.' };
  }

  const target = existingRecords.find((r) => r.id === recordId);
  if (!target) {
    return { ok: false, error: 'Notice record not found.' };
  }

  const safeNote = sanitizeForRegisterLog(String(noteText ?? '').trim());
  const statusChanged = nextStatus && VERIFICATION_STATUSES.includes(nextStatus) && nextStatus !== target.verificationStatus;

  if (!safeNote && !statusChanged) {
    return { ok: false, error: 'Enter a reviewer note or select a new verification status.' };
  }

  const updated = existingRecords.map((rec) => {
    if (rec.id !== recordId) return rec;
    const nextNotes = safeNote
      ? [
          ...(rec.reviewerNotes || []),
          { id: `rn-${Date.now()}`, createdAt: timestamp, actorRole, text: safeNote },
        ]
      : rec.reviewerNotes || [];

    const summaryParts = [];
    if (statusChanged) summaryParts.push(`Status changed from ${rec.verificationStatus} to ${nextStatus}.`);
    if (safeNote) summaryParts.push(`Reviewer note added.`);

    return {
      ...rec,
      verificationStatus: statusChanged ? nextStatus : rec.verificationStatus,
      lastVerifiedAt: statusChanged && nextStatus === 'verified' ? timestamp.slice(0, 10) : rec.lastVerifiedAt,
      reviewerNotes: nextNotes,
      changeHistory: [
        ...(rec.changeHistory || []),
        {
          id: `ch-${Date.now()}`,
          at: timestamp,
          actorRole,
          action: statusChanged ? 'status_reviewed' : 'reviewer_note_added',
          summary: sanitizeForRegisterLog(summaryParts.join(' ')),
          previousStatus: statusChanged ? rec.verificationStatus : undefined,
          newStatus: statusChanged ? nextStatus : undefined,
        },
      ],
    };
  });

  return { ok: true, records: updated };
}

/**
 * Creates a user-entered community note.
 * ALWAYS tagged `sourceType: 'user_note'` and `isOfficialStatus: false`
 * so it can never be mistaken for an official government case status.
 */
export function createUserNote({ noticeId = '', text = '', noteDate = REGISTER_REFERENCE_DATE }) {
  const rawText = String(text ?? '').trim();
  if (rawText.length < 3) {
    return { ok: false, error: 'Enter at least 3 characters for a personal note.' };
  }

  const scan = scanSensitiveText(rawText);
  const redactedText = sanitizeForRegisterLog(rawText);

  return {
    ok: true,
    note: {
      id: `unote-${Date.now()}`,
      noticeId: String(noticeId ?? ''),
      noteDate: isValidIsoDate(noteDate) ? noteDate : REGISTER_REFERENCE_DATE,
      text: redactedText,
      sourceType: CONTENT_KINDS.USER_NOTE,
      isOfficialStatus: false,
      label: 'User-entered note (NOT official status)',
      redactedCount: scan.findings.length,
    },
    sensitiveFindings: scan.findings,
  };
}

/**
 * Builds a combined, clearly labeled chronology of official record dates
 * and user-entered notes for a given notice (or the whole register).
 */
export function buildEvidenceChronology(records = [], userNotes = [], selectedNoticeId = '') {
  const scopedRecords = selectedNoticeId
    ? records.filter((r) => r.id === selectedNoticeId)
    : records;
  const scopedNotes = selectedNoticeId
    ? userNotes.filter((n) => n.noticeId === selectedNoticeId)
    : userNotes;

  const events = [];
  for (const rec of scopedRecords) {
    if (rec.publicationDate) {
      events.push({
        id: `ev-pub-${rec.id}`,
        date: rec.publicationDate,
        sourceType: rec.isSyntheticExample ? CONTENT_KINDS.SYNTHETIC_EXAMPLE : CONTENT_KINDS.AUTHORITATIVE_SOURCE,
        isOfficialStatus: !rec.isSyntheticExample,
        badge: rec.isSyntheticExample ? 'Illustrative notice date' : 'Official publication date',
        title: `${rec.title} (${rec.jurisdiction.level})`,
        detail: `Authority: ${rec.issuingAuthority} | Status: ${rec.verificationStatus}`,
      });
    }
    if (rec.effectiveDate && rec.effectiveDate !== rec.publicationDate) {
      events.push({
        id: `ev-eff-${rec.id}`,
        date: rec.effectiveDate,
        sourceType: rec.isSyntheticExample ? CONTENT_KINDS.SYNTHETIC_EXAMPLE : CONTENT_KINDS.AUTHORITATIVE_SOURCE,
        isOfficialStatus: !rec.isSyntheticExample,
        badge: rec.isSyntheticExample ? 'Illustrative effective date' : 'Official effective date',
        title: `${rec.title} effective date`,
        detail: `Version: ${rec.sourceVersion}`,
      });
    }
  }

  for (const note of scopedNotes) {
    events.push({
      id: `ev-user-${note.id}`,
      date: note.noteDate,
      sourceType: CONTENT_KINDS.USER_NOTE,
      isOfficialStatus: false,
      badge: 'User-entered note (NOT official)',
      title: note.text,
      detail: 'Personal citizen observation — verify any claim against the official portal.',
    });
  }

  return events.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/**
 * Computes checklist completion progress across required and optional evidence items.
 */
export function computeChecklistProgress(steps = [], checkedIds = {}) {
  let requiredTotal = 0;
  let requiredDone = 0;
  let optionalTotal = 0;
  let optionalDone = 0;

  for (const step of steps) {
    for (const item of step.requiredEvidence || []) {
      requiredTotal += 1;
      if (checkedIds[item.id]) requiredDone += 1;
    }
    for (const item of step.optionalEvidence || []) {
      optionalTotal += 1;
      if (checkedIds[item.id]) optionalDone += 1;
    }
  }

  const percent = requiredTotal === 0 ? 0 : Math.round((requiredDone / requiredTotal) * 100);
  return { requiredTotal, requiredDone, optionalTotal, optionalDone, percent };
}

/**
 * Generates a plain-text printable/exportable summary that strictly separates
 * authoritative pointers, illustrative notices, general guidance, and user-entered notes.
 */
export function buildPrintableSummary({
  records = [],
  userNotes = [],
  journeySteps = [],
  checkedEvidence = {},
  referenceDate = REGISTER_REFERENCE_DATE,
}) {
  const progress = computeChecklistProgress(journeySteps, checkedEvidence);
  const lines = [
    'PUBLIC TELECOM TOWER PERMISSION NOTICE & COMMUNITY INFORMATION REGISTER',
    `Generated reference date: ${referenceDate}`,
    '',
    'IMPORTANT DISCLAIMER',
    NON_AUTHORITY_DISCLAIMER,
    '',
    '1. EVIDENCE CHECKLIST PROGRESS (REQUIRED VS OPTIONAL)',
    `Required evidence checked: ${progress.requiredDone}/${progress.requiredTotal} (${progress.percent}%)`,
    `Optional evidence checked: ${progress.optionalDone}/${progress.optionalTotal}`,
    '',
  ];

  for (const step of journeySteps) {
    lines.push(`- ${step.title}`);
    for (const item of step.requiredEvidence || []) {
      lines.push(`  [${checkedEvidence[item.id] ? 'x' : ' '}] (Required) ${item.label}`);
    }
    for (const item of step.optionalEvidence || []) {
      lines.push(`  [${checkedEvidence[item.id] ? 'x' : ' '}] (Optional) ${item.label}`);
    }
  }

  lines.push('', '2. INDEXED NOTICES BY JURISDICTION (NEVER ASSUME UNLISTED FEES OR DEADLINES)');
  for (const level of JURISDICTION_LEVELS) {
    const group = records.filter((r) => r.jurisdiction?.level === level.id);
    if (group.length === 0) continue;
    lines.push('', `[${level.label.toUpperCase()}]`);
    for (const rec of group) {
      const evaluation = evaluateRecordFreshness(rec, referenceDate);
      const urlText = sanitizeSourceUrl(rec.sourceUrl).url || 'Not provided / unavailable';
      lines.push(
        `* ${sanitizeForRegisterLog(rec.title)}`,
        `  Ref: ${rec.noticeRef || 'N/A'} | Authority: ${sanitizeForRegisterLog(rec.issuingAuthority)}`,
        `  Jurisdiction: ${sanitizeForRegisterLog(rec.jurisdiction.name)} | Version: ${rec.sourceVersion}`,
        `  Source URL: ${urlText}`,
        `  Published: ${rec.publicationDate || 'Unknown'} | Effective: ${rec.effectiveDate || 'Unknown'} | Last verified: ${rec.lastVerifiedAt || 'Unknown'}`,
        `  Status: ${rec.verificationStatus} | Flags: ${evaluation.flags.join(', ') || 'none'}${rec.isSyntheticExample ? ' | SYNTHETIC ILLUSTRATIVE EXAMPLE' : ''}`,
      );
    }
  }

  lines.push('', '3. USER-ENTERED NOTES (NOT OFFICIAL STATUS OR DECISIONS)');
  if (userNotes.length === 0) {
    lines.push('None recorded.');
  } else {
    for (const note of userNotes) {
      lines.push(`- [${note.noteDate}] [USER NOTE - NOT OFFICIAL] ${sanitizeForRegisterLog(note.text)}`);
    }
  }

  lines.push('', 'Note: All exported text is redacted for personal data, OTPs, bank references, and credentials.');
  return lines.join('\n');
}

export { isFormDirty };

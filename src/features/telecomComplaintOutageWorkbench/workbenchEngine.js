/**
 * Pure domain engine for the Telecom Complaint Escalation & Network Outage
 * Evidence Workbench (#6078).
 *
 * Reuses existing repository utilities:
 * - `duration`, `indiaNow` from `../telecomOutage/plan.js`
 * - `isFormDirty` from `../../utils/formDraft.js`
 * - `sanitizeForWorkbenchLog`, `sanitizeSourceUrl`, `scanSensitiveText`,
 *   `maskDocketRef`, `neutralizeCsvCell` from `./privacy.js`
 */

import { duration, indiaNow } from '../telecomOutage/plan.js';
import { isFormDirty } from '../../utils/formDraft.js';
import {
  ACTOR_ROLES,
  AGING_AFTER_DAYS,
  APPEAL_STATES,
  BILLING_DISPUTE_CATEGORIES,
  BILLING_DISPUTE_STATUSES,
  CONTENT_KINDS,
  ESCALATION_ROUTES,
  JURISDICTION_LEVELS,
  NON_AUTHORITY_DISCLAIMER,
  OUTAGE_IMPACT_TYPES,
  SERVICE_TYPES,
  STALE_AFTER_DAYS,
  TICKET_RESPONSES,
  VERIFICATION_STATUSES,
  WORKBENCH_REFERENCE_DATE,
} from './catalog.js';
import {
  maskDocketRef,
  neutralizeCsvCell,
  sanitizeForWorkbenchLog,
  sanitizeSourceUrl,
  scanSensitiveText,
} from './privacy.js';

const VALID_JURISDICTION_IDS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const VALID_BILLING_CATEGORY_IDS = new Set(BILLING_DISPUTE_CATEGORIES.map((c) => c.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IST_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const POSITIVE_AMOUNT_RE = /^\d{1,7}(?:\.\d{1,2})?$/;

function isValidIsoDate(value) {
  if (!value || typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const dt = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === value;
}

function isValidIstDateTime(value) {
  if (!value || typeof value !== 'string' || !IST_DATETIME_RE.test(value)) return false;
  const parsed = Date.parse(`${value}Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 16) === value;
}

function diffDays(olderDate, newerDate) {
  if (!isValidIsoDate(olderDate) || !isValidIsoDate(newerDate)) return null;
  return Math.floor(
    (Date.parse(`${newerDate}T00:00:00Z`) - Date.parse(`${olderDate}T00:00:00Z`)) / 86400000,
  );
}

function normToken(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getRolePermissions(roleId) {
  return ACTOR_ROLES.find((r) => r.id === roleId) || ACTOR_ROLES[0];
}

export function isOfficialGovDomain(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.gov.in') || parsed.hostname.endsWith('.nic.in'))
    );
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------------------
 * 1. Structured official source records, validation, freshness & change mgmt
 * ------------------------------------------------------------------------ */

export function normalizeSourceRecord(raw = {}) {
  const level = VALID_JURISDICTION_IDS.has(raw?.jurisdiction?.level)
    ? raw.jurisdiction.level
    : 'agency';
  const verificationStatus = VERIFICATION_STATUSES.includes(raw.verificationStatus)
    ? raw.verificationStatus
    : 'unverified';
  const contentKind = Object.values(CONTENT_KINDS).includes(raw.contentKind)
    ? raw.contentKind
    : CONTENT_KINDS.GENERAL_GUIDANCE;

  return {
    id: String(raw.id || `src-${Date.now()}`),
    sourceRef: sanitizeForWorkbenchLog(String(raw.sourceRef ?? '').trim()),
    topicKey: normToken(raw.topicKey || '').replace(/\s+/g, '-'),
    title: sanitizeForWorkbenchLog(String(raw.title ?? '').trim()),
    issuingAuthority: sanitizeForWorkbenchLog(String(raw.issuingAuthority ?? '').trim()),
    jurisdiction: {
      level,
      name: sanitizeForWorkbenchLog(String(raw?.jurisdiction?.name ?? '').trim()),
      code: String(raw?.jurisdiction?.code ?? '').trim().toUpperCase(),
    },
    recordType: sanitizeForWorkbenchLog(String(raw.recordType ?? 'Official guidance').trim()),
    sourceUrl: String(raw.sourceUrl ?? '').trim(),
    sourceVersion: sanitizeForWorkbenchLog(String(raw.sourceVersion ?? 'v1').trim() || 'v1'),
    publicationDate: String(raw.publicationDate ?? '').trim(),
    effectiveDate: String(raw.effectiveDate ?? '').trim(),
    lastVerifiedAt: String(raw.lastVerifiedAt ?? '').trim(),
    verificationStatus,
    contentKind,
    isSyntheticExample: Boolean(raw.isSyntheticExample),
    supersedesId: raw.supersedesId ? String(raw.supersedesId) : null,
    supersededById: raw.supersededById ? String(raw.supersededById) : null,
    summary: sanitizeForWorkbenchLog(String(raw.summary ?? '').trim()),
    versionHistory: Array.isArray(raw.versionHistory) ? raw.versionHistory.map((v) => ({ ...v })) : [],
    reviewerNotes: Array.isArray(raw.reviewerNotes) ? raw.reviewerNotes.map((n) => ({ ...n })) : [],
    changeHistory: Array.isArray(raw.changeHistory) ? raw.changeHistory.map((c) => ({ ...c })) : [],
  };
}

/**
 * Validates a new or amended public source record before insertion.
 * Enforces jurisdiction boundaries, HTTPS URLs, calendar dates, and PII scans.
 */
export function validateSourceRecord(raw = {}) {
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
    errors.push({
      field: 'jurisdiction.name',
      message: 'Jurisdiction name (circle, state, district, ward, or provider) is required.',
    });
  }

  // Jurisdiction boundary checks: never lump municipal/district/provider rules under national
  const combined = `${title} ${authority} ${jurisdictionName}`.toLowerCase();
  if (
    level === 'national' &&
    /\b(municipal|corporation|ward|panchayat|district consumer commission|dcdrc|private tsp|operator tariff)\b/.test(
      combined,
    )
  ) {
    errors.push({
      field: 'jurisdiction.level',
      message:
        'Municipal, ward, district commission, or single-provider tariff notices cannot be classified as National rules.',
    });
  }
  if (
    level === 'municipal' &&
    /\b(trai|telecom regulatory authority|fourth amendment|cpgrams|sanchar saathi)\b/.test(combined)
  ) {
    errors.push({
      field: 'jurisdiction.level',
      message:
        'Central TRAI/DoT rules cannot be filed under the Municipal boundary — select National instead.',
    });
  }
  if (
    level === 'agency' &&
    /\b(fourth amendment|cpgrams|national consumer helpline|e-jagriti)\b/.test(combined)
  ) {
    warnings.push({
      field: 'jurisdiction.level',
      message: 'This appears to cite a national statutory/portal source rather than a provider-specific notice.',
    });
  }

  // HTTPS source URL validation
  const urlCheck = sanitizeSourceUrl(raw.sourceUrl);
  if (!urlCheck.valid) {
    if (raw.allowIncomplete) {
      warnings.push({
        field: 'sourceUrl',
        message: `${urlCheck.reason} Record will be flagged incomplete.`,
      });
    } else {
      errors.push({ field: 'sourceUrl', message: urlCheck.reason });
    }
  } else if (!isOfficialGovDomain(urlCheck.url)) {
    warnings.push({
      field: 'sourceUrl',
      message: 'URL is outside .gov.in/.nic.in domains. Label clearly as unverified or general guidance.',
    });
  }

  if (pubDate && !isValidIsoDate(pubDate)) {
    errors.push({ field: 'publicationDate', message: 'Publication date must use valid YYYY-MM-DD.' });
  }
  if (effDate && !isValidIsoDate(effDate)) {
    errors.push({ field: 'effectiveDate', message: 'Effective date must use valid YYYY-MM-DD.' });
  }
  if (lastVerified && !isValidIsoDate(lastVerified)) {
    errors.push({ field: 'lastVerifiedAt', message: 'Last-verified date must use valid YYYY-MM-DD.' });
  }
  if (pubDate && effDate && isValidIsoDate(pubDate) && isValidIsoDate(effDate) && effDate < pubDate) {
    warnings.push({
      field: 'effectiveDate',
      message: 'Effective date is earlier than publication date. Confirm whether this is retrospective.',
    });
  }
  if (!pubDate) {
    warnings.push({ field: 'publicationDate', message: 'Publication date missing; record will show as incomplete.' });
  }
  if (!lastVerified) {
    warnings.push({ field: 'lastVerifiedAt', message: 'Last-verified date missing; record cannot be treated as fresh.' });
  }

  const sensitiveScan = scanSensitiveText(
    `${title} ${authority} ${jurisdictionName} ${summary} ${raw.sourceRef ?? ''}`,
  );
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
 * Evaluates freshness, expiry, completeness, and review flags for a source record.
 */
export function evaluateSourceHealth(record, referenceDate = WORKBENCH_REFERENCE_DATE) {
  const flags = [];
  const reasons = [];
  const ageDays = diffDays(record.lastVerifiedAt, referenceDate);

  let freshness = 'fresh';
  if (!record.lastVerifiedAt || !isValidIsoDate(record.lastVerifiedAt)) {
    freshness = 'unverified_date';
    flags.push('incomplete');
    reasons.push('No valid last-verified date recorded.');
  } else if (ageDays !== null && ageDays < 0) {
    freshness = 'future_date';
    flags.push('unverified');
    reasons.push('Last-verified date is in the future relative to the reference date.');
  } else if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
    freshness = 'stale';
    flags.push('stale');
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`);
  } else if (ageDays !== null && ageDays > AGING_AFTER_DAYS) {
    freshness = 'aging';
    reasons.push(`Last verified ${ageDays} days ago; re-verify soon.`);
  }

  const urlCheck = sanitizeSourceUrl(record.sourceUrl);
  if (!urlCheck.valid) {
    if (!flags.includes('incomplete')) flags.push('incomplete');
    reasons.push(`Source URL missing or invalid (${urlCheck.reason}).`);
  }
  if (!record.issuingAuthority || !record.jurisdiction?.name) {
    if (!flags.includes('incomplete')) flags.push('incomplete');
    reasons.push('Missing issuing authority or jurisdiction name.');
  }

  if (record.verificationStatus === 'unavailable') {
    flags.push('unavailable');
    reasons.push('Source link or notice was flagged unavailable — check the issuing authority directly.');
  }
  if (record.verificationStatus === 'superseded' || record.supersededById) {
    flags.push('superseded');
    reasons.push('Superseded by a newer amendment version.');
  }
  if (record.verificationStatus === 'conflicting') {
    flags.push('conflicting');
    reasons.push('Conflicting official guidance detected — do not rely on older text without confirming.');
  }
  if (record.verificationStatus === 'stale' && !flags.includes('stale')) {
    flags.push('stale');
    reasons.push('Manually flagged stale for review.');
  }
  if (record.verificationStatus === 'incomplete' && !flags.includes('incomplete')) {
    flags.push('incomplete');
    reasons.push('Manually flagged incomplete.');
  }
  if (record.verificationStatus === 'unverified' && !flags.includes('unverified')) {
    flags.push('unverified');
    reasons.push('Awaiting reviewer verification against the official source.');
  }

  const uniqueFlags = Array.from(new Set(flags));
  return {
    freshness,
    ageDays,
    flags: uniqueFlags,
    needsReview: uniqueFlags.length > 0,
    reasons,
    isAuthoritativeVerified:
      record.verificationStatus === 'verified' &&
      !record.isSyntheticExample &&
      urlCheck.valid &&
      isOfficialGovDomain(urlCheck.url) &&
      (freshness === 'fresh' || freshness === 'aging'),
  };
}

/**
 * Detects duplicate source entries by sourceRef, authority+URL+pubDate, or title+jurisdiction.
 */
export function detectDuplicateSources(candidate, existingRecords = []) {
  const candRef = normToken(candidate.sourceRef);
  const candAuthority = normToken(candidate.issuingAuthority);
  const candUrl = sanitizeSourceUrl(candidate.sourceUrl).url.toLowerCase();
  const candPub = normToken(candidate.publicationDate);
  const candTitle = normToken(candidate.title);
  const candLevel = normToken(candidate?.jurisdiction?.level);
  const candJur = normToken(candidate?.jurisdiction?.name);

  const matches = [];
  for (const rec of existingRecords) {
    if (candidate.id && rec.id === candidate.id) continue;
    const reasons = [];

    if (candRef && normToken(rec.sourceRef) === candRef) {
      reasons.push(`Matching source reference (${rec.sourceRef}).`);
    }
    const recUrl = sanitizeSourceUrl(rec.sourceUrl).url.toLowerCase();
    if (
      candAuthority &&
      candUrl &&
      candPub &&
      normToken(rec.issuingAuthority) === candAuthority &&
      recUrl === candUrl &&
      normToken(rec.publicationDate) === candPub
    ) {
      reasons.push('Same issuing authority, URL, and publication date.');
    }
    if (
      candTitle.length >= 10 &&
      normToken(rec.title) === candTitle &&
      normToken(rec?.jurisdiction?.level) === candLevel &&
      normToken(rec?.jurisdiction?.name) === candJur
    ) {
      reasons.push('Same title and jurisdiction.');
    }

    if (reasons.length > 0) {
      matches.push({ recordId: rec.id, title: rec.title, sourceRef: rec.sourceRef, reasons });
    }
  }

  return { isDuplicate: matches.length > 0, matches };
}

/**
 * Detects active topic conflicts across non-superseded records sharing a `topicKey`.
 */
export function detectSourceConflicts(records = []) {
  const byTopic = new Map();
  for (const rec of records) {
    if (!rec.topicKey || rec.verificationStatus === 'superseded') continue;
    if (!byTopic.has(rec.topicKey)) byTopic.set(rec.topicKey, []);
    byTopic.get(rec.topicKey).push(rec);
  }

  const conflicts = [];
  for (const [topicKey, group] of byTopic.entries()) {
    const hasExplicitConflict = group.some((r) => r.verificationStatus === 'conflicting');
    const statuses = new Set(group.map((r) => r.verificationStatus));
    const versions = new Set(group.map((r) => r.sourceVersion));
    if (group.length >= 2 && (hasExplicitConflict || (statuses.size > 1 && versions.size > 1))) {
      conflicts.push({
        topicKey,
        recordIds: group.map((g) => g.id),
        summary: `${group.length} active sources cover "${topicKey}" with differing status or guidance text. Review directly on the official portal before relying on a deadline.`,
      });
    }
  }
  return conflicts;
}

/**
 * Archives an existing source version into `versionHistory[]` and marks it superseded
 * rather than silently overwriting it. Guarded by the `reviewer` role.
 */
export function publishSourceAmendment({
  existingRecords,
  previousRecordId,
  amendment,
  actorRole = 'resident',
  timestamp = new Date().toISOString(),
}) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canPublishAmendment) {
    return {
      ok: false,
      error: 'Permission denied: only reviewers can publish amendments that supersede source records.',
    };
  }

  const prev = existingRecords.find((r) => r.id === previousRecordId);
  if (!prev) return { ok: false, error: 'Previous source record not found.' };

  const validation = validateSourceRecord(amendment);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.map((e) => e.message).join(' '),
      errors: validation.errors,
    };
  }

  const newId = amendment.id || `src-${Date.now()}`;
  const priorSnapshot = {
    version: prev.sourceVersion,
    publicationDate: prev.publicationDate,
    effectiveDate: prev.effectiveDate,
    status: 'superseded',
    note: `Superseded by ${amendment.sourceVersion || 'amendment'} on ${timestamp.slice(0, 10)}.`,
  };

  const nextRecord = normalizeSourceRecord({
    ...amendment,
    id: newId,
    topicKey: amendment.topicKey || prev.topicKey,
    sourceUrl: validation.normalizedUrl || amendment.sourceUrl,
    sourceVersion: amendment.sourceVersion || `${prev.sourceVersion}-amended`,
    supersedesId: prev.id,
    supersededById: null,
    verificationStatus: amendment.verificationStatus || 'unverified',
    versionHistory: [priorSnapshot, ...(prev.versionHistory || [])],
    changeHistory: [
      {
        id: `ch-${Date.now()}`,
        at: timestamp,
        actorRole,
        action: 'amendment_published',
        summary: sanitizeForWorkbenchLog(
          `Published amendment superseding ${prev.sourceRef || prev.id} (${prev.sourceVersion}).`,
        ),
      },
    ],
  });

  const updated = existingRecords.map((rec) => {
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
          summary: sanitizeForWorkbenchLog(
            `Superseded by ${nextRecord.sourceRef || nextRecord.id} (${nextRecord.sourceVersion}).`,
          ),
        },
      ],
    };
  });

  return { ok: true, records: [nextRecord, ...updated], amendmentRecord: nextRecord };
}

/**
 * Adds a reviewer note and/or transitions verification status.
 * Strictly guarded by role permissions; appends redacted audit trail entries.
 */
export function applySourceReview({
  existingRecords,
  recordId,
  noteText = '',
  nextStatus = '',
  actorRole = 'resident',
  timestamp = new Date().toISOString(),
}) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canReviewRecords) {
    return {
      ok: false,
      error: 'Permission denied: residents cannot record reviewer decisions or change verification status.',
    };
  }

  const target = existingRecords.find((r) => r.id === recordId);
  if (!target) return { ok: false, error: 'Source record not found.' };

  const safeNote = sanitizeForWorkbenchLog(String(noteText ?? '').trim());
  const statusChanged =
    Boolean(nextStatus) &&
    VERIFICATION_STATUSES.includes(nextStatus) &&
    nextStatus !== target.verificationStatus;

  if (!safeNote && !statusChanged) {
    return { ok: false, error: 'Enter a reviewer note or choose a different verification status.' };
  }

  const updated = existingRecords.map((rec) => {
    if (rec.id !== recordId) return rec;
    const reviewerNotes = safeNote
      ? [...(rec.reviewerNotes || []), { id: `rn-${Date.now()}`, at: timestamp, actorRole, text: safeNote }]
      : rec.reviewerNotes || [];

    const summary = [
      statusChanged ? `Status changed ${rec.verificationStatus} → ${nextStatus}.` : '',
      safeNote ? 'Reviewer note recorded.' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      ...rec,
      verificationStatus: statusChanged ? nextStatus : rec.verificationStatus,
      lastVerifiedAt:
        statusChanged && nextStatus === 'verified' ? timestamp.slice(0, 10) : rec.lastVerifiedAt,
      reviewerNotes,
      changeHistory: [
        ...(rec.changeHistory || []),
        {
          id: `ch-${Date.now()}`,
          at: timestamp,
          actorRole,
          action: statusChanged ? 'status_reviewed' : 'reviewer_note_added',
          summary: sanitizeForWorkbenchLog(summary),
          previousStatus: statusChanged ? rec.verificationStatus : undefined,
          newStatus: statusChanged ? nextStatus : undefined,
        },
      ],
    };
  });

  return { ok: true, records: updated };
}

/* ---------------------------------------------------------------------------
 * 2. Citizen case data: outages, masked dockets, billing disputes, user notes
 * ------------------------------------------------------------------------ */

export function createEmptyCase() {
  return {
    providerAlias: '',
    serviceType: SERVICE_TYPES[0],
    stateOrUt: '',
    locality: '',
    planLabel: '',
    windows: [],
    tickets: [],
    billingDisputes: [],
    checkedEvidence: {},
    userNotes: [],
  };
}

export function validateOutageWindow(raw = {}, nowIst = indiaNow()) {
  const errors = [];
  const start = String(raw.start ?? '').trim();
  const end = String(raw.end ?? '').trim();
  const impact = OUTAGE_IMPACT_TYPES.includes(raw.impact) ? raw.impact : OUTAGE_IMPACT_TYPES[0];
  const noteRaw = String(raw.note ?? '').trim();

  if (!isValidIstDateTime(start)) {
    errors.push('Outage start must use a valid IST date and time (YYYY-MM-DDTHH:MM).');
  } else if (start > nowIst) {
    errors.push('Outage start cannot be in the future.');
  }

  if (end) {
    if (!isValidIstDateTime(end)) {
      errors.push('Outage end must use a valid IST date and time (YYYY-MM-DDTHH:MM).');
    } else if (end > nowIst) {
      errors.push('Outage end cannot be in the future.');
    } else if (isValidIstDateTime(start) && end <= start) {
      errors.push('Outage end must be after outage start.');
    }
  }

  const scan = scanSensitiveText(noteRaw);
  return {
    valid: errors.length === 0,
    errors,
    sensitiveFindings: scan.findings,
    entry: {
      id: raw.id || `out-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      start,
      end,
      impact,
      note: sanitizeForWorkbenchLog(noteRaw),
      sourceType: CONTENT_KINDS.USER_NOTE,
      isOfficialStatus: false,
    },
  };
}

/**
 * Computes deduplicated unique minutes across completed outage windows
 * by reusing `duration()` from `../telecomOutage/plan.js`.
 */
export function computeOutageSummary(windows = []) {
  const { minutes, overlap } = duration(windows);
  const openCount = windows.filter((w) => w.start && !w.end).length;
  return {
    totalWindows: windows.length,
    completedWindows: windows.length - openCount,
    openCount,
    uniqueMinutes: minutes,
    overlap,
  };
}

export function validateComplaintTicket(raw = {}, existingTickets = [], nowIst = indiaNow()) {
  const errors = [];
  const warnings = [];

  const maskedRef = maskDocketRef(raw.docketRef);
  const loggedAt = String(raw.loggedAt ?? '').trim();
  const ackAt = String(raw.ackAt ?? '').trim();
  const promisedDate = String(raw.promisedDate ?? '').trim();
  const response = TICKET_RESPONSES.includes(raw.response) ? raw.response : TICKET_RESPONSES[0];
  const replyAt = String(raw.replyAt ?? '').trim();
  const appeal = APPEAL_STATES.includes(raw.appeal) ? raw.appeal : APPEAL_STATES[0];
  const appealedAt = String(raw.appealedAt ?? '').trim();
  const summaryRaw = String(raw.summary ?? '').trim();

  if (!isValidIstDateTime(loggedAt)) {
    errors.push('Complaint logged time must be a valid IST date and time.');
  } else if (loggedAt > nowIst) {
    errors.push('Complaint logged time cannot be in the future.');
  }

  if (!maskedRef) {
    warnings.push('No docket suffix recorded yet — request a docket reference from your provider.');
  } else if (existingTickets.some((t) => t.id !== raw.id && t.docketRef === maskedRef)) {
    warnings.push(
      `Duplicate docket suffix (••••${maskedRef}): verify whether these are distinct tickets and keep separate histories.`,
    );
  }

  if (ackAt) {
    if (!isValidIstDateTime(ackAt) || ackAt > nowIst) {
      errors.push('Acknowledgement time must be a valid IST timestamp up to now.');
    } else if (isValidIstDateTime(loggedAt) && ackAt < loggedAt) {
      errors.push('Acknowledgement time cannot be earlier than complaint filing time.');
    }
  }

  if (promisedDate) {
    if (!isValidIsoDate(promisedDate)) {
      errors.push('Provider target date must use YYYY-MM-DD.');
    } else if (isValidIstDateTime(loggedAt) && promisedDate < loggedAt.slice(0, 10)) {
      errors.push('Provider target date cannot be earlier than filing date.');
    }
  }

  if (response !== TICKET_RESPONSES[0] && replyAt) {
    if (!isValidIstDateTime(replyAt) || replyAt > nowIst) {
      errors.push('Provider response time must be a valid IST timestamp up to now.');
    } else if (isValidIstDateTime(loggedAt) && replyAt < loggedAt) {
      errors.push('Provider response time cannot precede complaint filing time.');
    }
  }

  if (appeal !== APPEAL_STATES[0] && appealedAt) {
    if (!isValidIstDateTime(appealedAt) || appealedAt > nowIst) {
      errors.push('Appeal filed time must be a valid IST timestamp up to now.');
    } else if (isValidIstDateTime(loggedAt) && appealedAt < loggedAt) {
      errors.push('Appeal filed time cannot precede complaint filing time.');
    }
  }

  if (response === TICKET_RESPONSES[2] && [APPEAL_STATES[1], APPEAL_STATES[2]].includes(appeal)) {
    errors.push('Conflicting statuses: a ticket cannot be both Resolved and under active/unresolved appeal.');
  }

  const scan = scanSensitiveText(`${raw.docketRef ?? ''} ${summaryRaw}`);
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitiveFindings: scan.findings,
    entry: {
      id: raw.id || `tkt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      docketRef: maskedRef,
      loggedAt,
      ackAt,
      promisedDate,
      response,
      replyAt,
      appeal,
      appealedAt,
      summary: sanitizeForWorkbenchLog(summaryRaw),
      sourceType: CONTENT_KINDS.USER_NOTE,
      isOfficialStatus: false,
    },
  };
}

export function validateBillingDispute(raw = {}, existingDisputes = [], referenceDate = WORKBENCH_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];

  const category = VALID_BILLING_CATEGORY_IDS.has(raw.category) ? raw.category : '';
  const billCycle = String(raw.billCycle ?? '').trim();
  const billDate = String(raw.billDate ?? '').trim();
  const billedStr = String(raw.billedAmountInr ?? '').trim();
  const disputedStr = String(raw.disputedAmountInr ?? '').trim();
  const status = BILLING_DISPUTE_STATUSES.includes(raw.status)
    ? raw.status
    : BILLING_DISPUTE_STATUSES[0];
  const protestRef = maskDocketRef(raw.protestRef);
  const noteRaw = String(raw.note ?? '').trim();

  if (!category) errors.push('Select a billing dispute category.');
  if (billCycle.length < 3) errors.push('Enter a short bill cycle label (e.g., Nov 2026).');
  if (billDate) {
    if (!isValidIsoDate(billDate)) errors.push('Bill date must use valid YYYY-MM-DD.');
    else if (billDate > referenceDate) errors.push('Bill date cannot be in the future.');
  }
  if (!POSITIVE_AMOUNT_RE.test(disputedStr) || Number(disputedStr) <= 0) {
    errors.push('Enter a valid positive disputed amount (INR, digits only).');
  }
  if (billedStr && (!POSITIVE_AMOUNT_RE.test(billedStr) || Number(billedStr) <= 0)) {
    errors.push('Total billed amount must be a valid positive number if provided.');
  }
  if (
    billedStr &&
    POSITIVE_AMOUNT_RE.test(billedStr) &&
    POSITIVE_AMOUNT_RE.test(disputedStr) &&
    Number(disputedStr) > Number(billedStr)
  ) {
    warnings.push('Disputed amount exceeds the entered total bill amount — double-check your figures.');
  }

  if (
    existingDisputes.some(
      (d) =>
        d.id !== raw.id &&
        normToken(d.billCycle) === normToken(billCycle) &&
        d.category === category &&
        Number(d.disputedAmountInr) === Number(disputedStr),
    )
  ) {
    warnings.push('Possible duplicate billing dispute (same cycle, category, and disputed amount).');
  }

  const scan = scanSensitiveText(`${billCycle} ${noteRaw}`);
  if (scan.hasSensitiveData) {
    warnings.push(
      `Sensitive values detected (${scan.findings.map((f) => f.label).join(', ')}) and redacted. Never store card, bank, or UPI details.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitiveFindings: scan.findings,
    entry: {
      id: raw.id || `bill-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      category,
      billCycle: sanitizeForWorkbenchLog(billCycle),
      billDate,
      billedAmountInr: billedStr ? Number(billedStr) : null,
      disputedAmountInr: POSITIVE_AMOUNT_RE.test(disputedStr) ? Number(disputedStr) : 0,
      status,
      protestRef,
      hasItemizedBillOffline: Boolean(raw.hasItemizedBillOffline),
      hasPaymentReceiptOffline: Boolean(raw.hasPaymentReceiptOffline),
      note: sanitizeForWorkbenchLog(noteRaw),
      sourceType: CONTENT_KINDS.USER_NOTE,
      isOfficialStatus: false,
    },
  };
}

export function createUserNote({ text = '', noteDate = WORKBENCH_REFERENCE_DATE }) {
  const raw = String(text ?? '').trim();
  if (raw.length < 3) {
    return { ok: false, error: 'Enter at least 3 characters for a personal note.' };
  }
  const scan = scanSensitiveText(raw);
  return {
    ok: true,
    note: {
      id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      noteDate: isValidIsoDate(noteDate) ? noteDate : WORKBENCH_REFERENCE_DATE,
      text: sanitizeForWorkbenchLog(raw),
      sourceType: CONTENT_KINDS.USER_NOTE,
      isOfficialStatus: false,
      label: 'User-entered note — NOT official status',
      redactedCount: scan.findings.length,
    },
    sensitiveFindings: scan.findings,
  };
}

/* ---------------------------------------------------------------------------
 * 3. Guidance, chronology, checklist progress & redacted exports
 * ------------------------------------------------------------------------ */

/**
 * Returns jurisdiction-separated escalation guidance without fabricating
 * binding deadlines or claiming any official determination.
 */
export function buildEscalationGuidance(caseData = {}, sourceRecords = []) {
  const conflictActive = sourceRecords.some(
    (s) => s.topicKey === 'trai-appeal-window' && s.verificationStatus === 'conflicting',
  );
  const tickets = caseData.tickets || [];
  const exhausted = tickets.some((t) => t.appeal === APPEAL_STATES[2]);
  const appealPending = tickets.some((t) => t.appeal === APPEAL_STATES[1]);
  const unresolvedAfterReply = tickets.some((t) => t.response === TICKET_RESPONSES[1]);

  let currentHint =
    'Start at your Provider Complaint Centre (Agency boundary) and record the docket suffix (last 4 characters) and IST timestamp.';
  if (exhausted) {
    currentHint =
      'You recorded both provider stages as exhausted. Check the DoT Public Grievance Wing / CPGRAMS route (National boundary) or Consumer Helpline / e-Jagriti (District/Consumer boundary). Verify current filing requirements directly on .gov.in portals.';
  } else if (appealPending) {
    currentHint =
      'You recorded a provider appeal as pending (State / LSA boundary). Retain the submission proof and await the provider’s written decision.';
  } else if (unresolvedAfterReply) {
    currentHint =
      'Check your provider’s Appellate Authority route for your circle/LSA promptly. Do NOT rely on conflicting FAQ text — verify the effective 2026 TRAI Fourth Amendment directly.';
  }

  return {
    currentHint,
    conflictActive,
    routes: ESCALATION_ROUTES.map((route) => {
      const source = sourceRecords.find((s) => s.id === route.sourceId) || null;
      return {
        ...route,
        sourceTitle: source?.title || 'Verify directly with the issuing authority',
        sourceUrl: source ? sanitizeSourceUrl(source.sourceUrl).url : '',
        sourceStatus: source?.verificationStatus || 'unverified',
      };
    }),
  };
}

export function buildEvidenceChronology(caseData = {}, sourceRecords = []) {
  const events = [];

  for (const w of caseData.windows || []) {
    events.push({
      id: `ev-out-${w.id}`,
      sortKey: w.start || '',
      dateLabel: `${w.start.replace('T', ' ')}${w.end ? ` → ${w.end.replace('T', ' ')}` : ' (open — end unknown)'}`,
      badge: 'User-entered outage observation (NOT official fault)',
      isOfficialStatus: false,
      title: w.impact,
      detail: w.note || 'Personal connectivity log',
    });
  }

  for (const t of caseData.tickets || []) {
    events.push({
      id: `ev-tkt-${t.id}`,
      sortKey: t.loggedAt || '',
      dateLabel: `${(t.loggedAt || '').replace('T', ' ')} IST`,
      badge: 'User-entered ticket note (NOT official status)',
      isOfficialStatus: false,
      title: `Docket ${t.docketRef ? `••••${t.docketRef}` : '(missing)'} · ${t.response} · ${t.appeal}`,
      detail: t.summary || 'User-recorded complaint reference',
    });
  }

  for (const d of caseData.billingDisputes || []) {
    const catLabel =
      BILLING_DISPUTE_CATEGORIES.find((c) => c.id === d.category)?.label || d.category;
    events.push({
      id: `ev-bill-${d.id}`,
      sortKey: d.billDate ? `${d.billDate}T00:00` : '',
      dateLabel: d.billDate || d.billCycle,
      badge: 'User-entered billing dispute (NOT official finding)',
      isOfficialStatus: false,
      title: `${catLabel} · INR ${d.disputedAmountInr} (${d.billCycle})`,
      detail: `Status: ${d.status}${d.protestRef ? ` · Protest ref ••••${d.protestRef}` : ''}`,
    });
  }

  for (const n of caseData.userNotes || []) {
    events.push({
      id: `ev-note-${n.id}`,
      sortKey: `${n.noteDate}T00:00`,
      dateLabel: n.noteDate,
      badge: 'User-entered note — NOT official status',
      isOfficialStatus: false,
      title: n.text,
      detail: 'Personal observation — verify claims independently.',
    });
  }

  for (const s of sourceRecords) {
    if (s.effectiveDate) {
      events.push({
        id: `ev-src-${s.id}`,
        sortKey: `${s.effectiveDate}T00:00`,
        dateLabel: s.effectiveDate,
        badge: s.isSyntheticExample ? 'Illustrative example date' : 'Published source effective date',
        isOfficialStatus: !s.isSyntheticExample,
        title: s.title,
        detail: `${s.issuingAuthority} · ${s.jurisdiction.level} · Status: ${s.verificationStatus}`,
      });
    }
  }

  return events.sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));
}

export function computeChecklistProgress(steps = [], checkedEvidence = {}) {
  let requiredTotal = 0;
  let requiredDone = 0;
  let optionalTotal = 0;
  let optionalDone = 0;

  for (const step of steps) {
    for (const item of step.requiredEvidence || []) {
      requiredTotal += 1;
      if (checkedEvidence[item.id]) requiredDone += 1;
    }
    for (const item of step.optionalEvidence || []) {
      optionalTotal += 1;
      if (checkedEvidence[item.id]) optionalDone += 1;
    }
  }

  const percent = requiredTotal === 0 ? 0 : Math.round((requiredDone / requiredTotal) * 100);
  return { requiredTotal, requiredDone, optionalTotal, optionalDone, percent };
}

export function buildPrintableSummary({
  caseData = createEmptyCase(),
  sourceRecords = [],
  journeySteps = [],
  referenceDate = WORKBENCH_REFERENCE_DATE,
}) {
  const progress = computeChecklistProgress(journeySteps, caseData.checkedEvidence || {});
  const outage = computeOutageSummary(caseData.windows || []);
  const guidance = buildEscalationGuidance(caseData, sourceRecords);

  const lines = [
    'TELECOM COMPLAINT ESCALATION & NETWORK OUTAGE EVIDENCE WORKBENCH',
    `Reference date: ${referenceDate} · All timestamps IST`,
    '',
    'IMPORTANT DISCLAIMER',
    NON_AUTHORITY_DISCLAIMER,
    '',
    '1. CASE CONTEXT (USER-ENTERED — NOT AN OFFICIAL FILING)',
    `Provider alias: ${sanitizeForWorkbenchLog(caseData.providerAlias || 'Not entered')}`,
    `Service: ${caseData.serviceType || 'Not entered'}`,
    `State/UT (circle/LSA): ${sanitizeForWorkbenchLog(caseData.stateOrUt || 'Not selected')}`,
    `Coarse locality: ${sanitizeForWorkbenchLog(caseData.locality || 'Not entered')}`,
    `Plan label: ${sanitizeForWorkbenchLog(caseData.planLabel || 'Not entered')}`,
    '',
    '2. EVIDENCE CHECKLIST PROGRESS (REQUIRED VS OPTIONAL)',
    `Required items checked: ${progress.requiredDone}/${progress.requiredTotal} (${progress.percent}%)`,
    `Optional items checked: ${progress.optionalDone}/${progress.optionalTotal}`,
    '',
    '3. OUTAGE LOG SUMMARY (REPORTED AVAILABILITY ONLY — FAULT UNVERIFIED)',
    `Completed intervals: ${outage.completedWindows} · Open intervals excluded: ${outage.openCount} · Deduplicated minutes: ${outage.uniqueMinutes}${outage.overlap ? ' (overlapping minutes counted once)' : ''}`,
  ];

  for (const w of caseData.windows || []) {
    lines.push(
      `- [USER LOG] ${w.start} to ${w.end || 'OPEN'} · ${w.impact}${w.note ? ` · ${sanitizeForWorkbenchLog(w.note)}` : ''}`,
    );
  }

  lines.push('', '4. MASKED COMPLAINT TICKETS (USER-RECORDED — NOT OFFICIAL STATUS)');
  if (!(caseData.tickets || []).length) {
    lines.push('None recorded.');
  } else {
    for (const t of caseData.tickets) {
      lines.push(
        `- [USER RECORD] Docket ${t.docketRef ? `••••${t.docketRef}` : 'missing'} · Filed ${t.loggedAt} · Response: ${t.response} · Appeal: ${t.appeal}${t.promisedDate ? ` · Provider target only: ${t.promisedDate}` : ''}${t.summary ? ` · ${sanitizeForWorkbenchLog(t.summary)}` : ''}`,
      );
    }
  }

  lines.push('', '5. BILLING DISPUTES (USER-RECORDED — NOT AN OFFICIAL DETERMINATION)');
  if (!(caseData.billingDisputes || []).length) {
    lines.push('None recorded.');
  } else {
    for (const d of caseData.billingDisputes) {
      lines.push(
        `- [USER RECORD] ${d.billCycle} · ${d.category} · Disputed INR ${d.disputedAmountInr} · Status: ${d.status}${d.protestRef ? ` · Protest ••••${d.protestRef}` : ''}${d.note ? ` · ${sanitizeForWorkbenchLog(d.note)}` : ''}`,
      );
    }
  }

  lines.push('', '6. GUIDANCE NEXT-STEP NOTE (GENERAL GUIDANCE — NOT LEGAL ADVICE)');
  lines.push(guidance.currentHint);
  if (guidance.conflictActive) {
    lines.push(
      'WARNING: Active source conflict on TRAI Regulation 9(3) appeal period (2026 Fourth Amendment: 15 days vs. older FAQ: 30 days). Verify directly on trai.gov.in.',
    );
  }

  lines.push('', '7. OFFICIAL & ILLUSTRATIVE SOURCES BY JURISDICTION');
  for (const level of JURISDICTION_LEVELS) {
    const group = sourceRecords.filter((r) => r.jurisdiction?.level === level.id);
    if (!group.length) continue;
    lines.push('', `[${level.label.toUpperCase()}]`);
    for (const rec of group) {
      const health = evaluateSourceHealth(rec, referenceDate);
      const url = sanitizeSourceUrl(rec.sourceUrl).url || 'Not provided / unavailable';
      lines.push(
        `* ${sanitizeForWorkbenchLog(rec.title)}`,
        `  Authority: ${sanitizeForWorkbenchLog(rec.issuingAuthority)} | Ref: ${rec.sourceRef || 'N/A'} | Version: ${rec.sourceVersion}`,
        `  URL: ${url}`,
        `  Published: ${rec.publicationDate || 'not shown'} | Effective: ${rec.effectiveDate || 'not stated'} | Verified: ${rec.lastVerifiedAt || 'missing'}`,
        `  Status: ${rec.verificationStatus} | Flags: ${health.flags.join(', ') || 'none'}${rec.isSyntheticExample ? ' | SYNTHETIC ILLUSTRATIVE EXAMPLE' : ''}`,
      );
    }
  }

  lines.push('', '8. USER-ENTERED NOTES (NOT OFFICIAL STATUS)');
  if (!(caseData.userNotes || []).length) {
    lines.push('None recorded.');
  } else {
    for (const n of caseData.userNotes) {
      lines.push(`- [${n.noteDate}] [USER NOTE - NOT OFFICIAL] ${sanitizeForWorkbenchLog(n.text)}`);
    }
  }

  lines.push('', 'Privacy note: All free-text output is redacted for OTPs, passwords, bank/UPI/card details, Aadhaar, PAN, phones, and emails.');
  return lines.join('\n');
}

export function buildCsvExport(sourceRecords = [], referenceDate = WORKBENCH_REFERENCE_DATE) {
  const header = [
    'SourceRef',
    'Title',
    'IssuingAuthority',
    'JurisdictionLevel',
    'JurisdictionName',
    'VerificationStatus',
    'FreshnessFlags',
    'Version',
    'PublicationDate',
    'EffectiveDate',
    'LastVerifiedAt',
    'SourceUrl',
    'SyntheticExample',
  ].join(',');

  const rows = sourceRecords.map((rec) => {
    const health = evaluateSourceHealth(rec, referenceDate);
    return [
      rec.sourceRef,
      rec.title,
      rec.issuingAuthority,
      rec.jurisdiction?.level,
      rec.jurisdiction?.name,
      rec.verificationStatus,
      health.flags.join('; '),
      rec.sourceVersion,
      rec.publicationDate,
      rec.effectiveDate,
      rec.lastVerifiedAt,
      sanitizeSourceUrl(rec.sourceUrl).url,
      rec.isSyntheticExample ? 'YES' : 'NO',
    ]
      .map(neutralizeCsvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

export function buildJsonExport({
  caseData = createEmptyCase(),
  sourceRecords = [],
  referenceDate = WORKBENCH_REFERENCE_DATE,
}) {
  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      exportedAt: referenceDate,
      disclaimer: NON_AUTHORITY_DISCLAIMER,
      caseContext: {
        providerAlias: sanitizeForWorkbenchLog(caseData.providerAlias || ''),
        serviceType: caseData.serviceType || '',
        stateOrUt: sanitizeForWorkbenchLog(caseData.stateOrUt || ''),
        locality: sanitizeForWorkbenchLog(caseData.locality || ''),
        isOfficialStatus: false,
      },
      outages: (caseData.windows || []).map((w) => ({
        start: w.start,
        end: w.end,
        impact: w.impact,
        note: sanitizeForWorkbenchLog(w.note || ''),
        isOfficialStatus: false,
      })),
      tickets: (caseData.tickets || []).map((t) => ({
        docketRef: maskDocketRef(t.docketRef),
        loggedAt: t.loggedAt,
        response: t.response,
        appeal: t.appeal,
        promisedDate: t.promisedDate,
        summary: sanitizeForWorkbenchLog(t.summary || ''),
        isOfficialStatus: false,
      })),
      billingDisputes: (caseData.billingDisputes || []).map((d) => ({
        category: d.category,
        billCycle: sanitizeForWorkbenchLog(d.billCycle || ''),
        disputedAmountInr: d.disputedAmountInr,
        status: d.status,
        protestRef: maskDocketRef(d.protestRef),
        note: sanitizeForWorkbenchLog(d.note || ''),
        isOfficialStatus: false,
      })),
      sources: sourceRecords.map((rec) => ({
        id: rec.id,
        sourceRef: rec.sourceRef,
        title: rec.title,
        issuingAuthority: rec.issuingAuthority,
        jurisdiction: rec.jurisdiction,
        sourceUrl: sanitizeSourceUrl(rec.sourceUrl).url,
        sourceVersion: rec.sourceVersion,
        publicationDate: rec.publicationDate,
        effectiveDate: rec.effectiveDate,
        lastVerifiedAt: rec.lastVerifiedAt,
        verificationStatus: rec.verificationStatus,
        isSyntheticExample: rec.isSyntheticExample,
        freshnessFlags: evaluateSourceHealth(rec, referenceDate).flags,
        versionHistory: rec.versionHistory,
      })),
    },
    null,
    2,
  );
}

export { isFormDirty, indiaNow };

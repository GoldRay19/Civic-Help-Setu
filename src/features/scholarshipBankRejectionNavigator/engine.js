/**
 * @file engine.js
 * @description Pure, deterministic logic for freshness checks, schema validation,
 * duplicate detection, conflict/health flags, bank-vs-eligibility triage,
 * role-gated review transitions, immutable amendments, evidence chronology,
 * and privacy-safe exports (Issue #6098).
 */

import {
  AUTHORITY_DISCLAIMER,
  DATA_MINIMIZATION_NOTICE,
  FAILURE_CATEGORIES,
  JURISDICTION_LEVELS,
  REFERENCE_DATE,
  STALE_AFTER_DAYS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  escapeCsvCell,
  isSafeHttpsUrl,
  scanAndRedactSensitiveText,
  validateMaskedReference,
} from './privacy.js';

const REVIEW_PERMISSIONS = Object.freeze({
  viewer: Object.freeze([]),
  reviewer: Object.freeze(['add_note', 'flag_conflict', 'flag_stale', 'mark_unverified', 'mark_incomplete', 'mark_unavailable']),
  maintainer: Object.freeze([
    'add_note',
    'flag_conflict',
    'flag_stale',
    'mark_unverified',
    'mark_incomplete',
    'mark_unavailable',
    'mark_verified',
    'supersede',
    'amend',
  ]),
});

export function canPerformReviewAction(actorRole, action) {
  const allowed = REVIEW_PERMISSIONS[actorRole] || [];
  return allowed.includes(action);
}

function parseIsoDateUtc(value) {
  if (!value || typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const d = new Date(`${value.trim()}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Computes source freshness relative to a deterministic reference date.
 */
export function assessFreshness(
  record,
  referenceDate = REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS
) {
  const verified = parseIsoDateUtc(record?.lastVerifiedAt);
  const ref = parseIsoDateUtc(referenceDate);
  if (!verified) {
    return { status: 'missing_date', ageDays: null, isStale: true };
  }
  if (!ref) {
    return { status: 'unknown_reference', ageDays: null, isStale: false };
  }
  const diffMs = ref.getTime() - verified.getTime();
  const ageDays = Math.floor(diffMs / 86400000);
  if (ageDays < 0) {
    return { status: 'future_date', ageDays, isStale: false };
  }
  if (ageDays > staleAfterDays) {
    return { status: 'stale', ageDays, isStale: true };
  }
  return { status: 'current', ageDays, isStale: false };
}

/**
 * Validates required governance, provenance, jurisdiction, and evidence fields.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a non-null object.'] };
  }
  if (!String(record.id || '').trim()) errors.push('Missing record id.');
  if (!String(record.code || '').trim()) errors.push('Missing record code.');
  if (!String(record.title || '').trim()) errors.push('Missing record title.');
  if (!String(record.issuingAuthority || '').trim()) {
    errors.push('Missing issuingAuthority.');
  }
  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push(
      `Invalid jurisdictionLevel "${record.jurisdictionLevel}". Expected one of: ${JURISDICTION_LEVELS.join(', ')}.`
    );
  }
  if (!FAILURE_CATEGORIES.includes(record.category)) {
    errors.push(
      `Invalid category "${record.category}". Expected one of: ${FAILURE_CATEGORIES.join(', ')}.`
    );
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(
      `Invalid verificationStatus "${record.verificationStatus}".`
    );
  }
  if (!isSafeHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid https:// URL.');
  }
  if (!parseIsoDateUtc(record.publicationDate)) {
    errors.push('publicationDate must be a valid YYYY-MM-DD date.');
  }
  if (!parseIsoDateUtc(record.effectiveDate)) {
    errors.push('effectiveDate must be a valid YYYY-MM-DD date.');
  }
  if (!parseIsoDateUtc(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!Array.isArray(record.requiredEvidence)) {
    errors.push('requiredEvidence must be an array.');
  }
  if (!Array.isArray(record.optionalEvidence)) {
    errors.push('optionalEvidence must be an array.');
  }
  if (!['verified_source', 'general_guidance'].includes(record.sourceType)) {
    errors.push('sourceType must be "verified_source" or "general_guidance".');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Detects duplicate IDs, duplicate active (code + jurisdictionLevel + issuingAuthority)
 * keys (ignoring intentionally superseded history versions), and near-duplicate titles.
 */
export function detectDuplicates(records = []) {
  const seenIds = new Map();
  const seenActiveKeys = new Map();
  const seenTitles = new Map();
  const duplicates = [];

  for (const record of records) {
    if (!record) continue;
    const id = String(record.id || '').trim();
    if (id) {
      if (seenIds.has(id)) {
        duplicates.push({
          type: 'duplicate_id',
          key: id,
          recordIds: [seenIds.get(id), id],
          message: `Duplicate record ID detected: ${id}`,
        });
      } else {
        seenIds.set(id, id);
      }
    }

    if (record.verificationStatus !== 'superseded') {
      const compositeKey = [
        String(record.code || '').trim().toUpperCase(),
        String(record.jurisdictionLevel || '').trim().toLowerCase(),
        String(record.issuingAuthority || '').trim().toLowerCase(),
      ].join('|');
      if (seenActiveKeys.has(compositeKey)) {
        duplicates.push({
          type: 'duplicate_active_rule',
          key: compositeKey,
          recordIds: [seenActiveKeys.get(compositeKey), id],
          message: `Two active records share code "${record.code}" under the same authority and jurisdiction.`,
        });
      } else {
        seenActiveKeys.set(compositeKey, id);
      }

      const normTitle = String(record.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
      if (normTitle) {
        if (seenTitles.has(normTitle)) {
          duplicates.push({
            type: 'duplicate_title',
            key: normTitle,
            recordIds: [seenTitles.get(normTitle), id],
            message: `Near-identical active record titles found: "${record.title}".`,
          });
        } else {
          seenTitles.set(normTitle, id);
        }
      }
    }
  }

  return duplicates;
}

/**
 * Evaluates health flags (superseded, conflicting, incomplete, unavailable, stale, unverified)
 * for every record without silently dropping any flag.
 */
export function getRecordHealth(record, allRecords = [], referenceDate = REFERENCE_DATE) {
  const validation = validateSourceRecord(record);
  const freshness = assessFreshness(record, referenceDate);
  const flags = [];
  const reasons = [];

  if (record.verificationStatus === 'superseded') {
    flags.push('superseded');
    reasons.push(
      record.supersededById
        ? `Superseded by ${record.supersededById}. Kept for audit history.`
        : 'Superseded by a newer amendment.'
    );
  }
  if (record.verificationStatus === 'unavailable') {
    flags.push('unavailable');
    reasons.push(
      record.unavailableReason || 'Source portal or circular was unavailable during review.'
    );
  }
  if (record.verificationStatus === 'conflicting') {
    flags.push('conflicting');
    reasons.push('Marked as conflicting with another published rule; confirm directly with the authority.');
  } else if (record.conflictGroupId && record.verificationStatus !== 'superseded') {
    const peerConflicts = allRecords.filter(
      (r) =>
        r.id !== record.id &&
        r.conflictGroupId === record.conflictGroupId &&
        r.verificationStatus !== 'superseded'
    );
    if (peerConflicts.length > 0) {
      flags.push('conflicting');
      reasons.push(
        `Shares an active conflict group with: ${peerConflicts.map((r) => r.id).join(', ')}.`
      );
    }
  }
  if (record.verificationStatus === 'incomplete' || !validation.valid) {
    flags.push('incomplete');
    reasons.push(
      validation.errors.length > 0
        ? `Incomplete metadata: ${validation.errors.join(' ')}`
        : 'Marked incomplete pending editorial review.'
    );
  }
  if (
    record.verificationStatus === 'stale' ||
    (freshness.isStale && record.verificationStatus !== 'superseded')
  ) {
    flags.push('stale');
    reasons.push(
      freshness.ageDays !== null
        ? `Last verified ${freshness.ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day review window).`
        : 'Missing or invalid last-verified timestamp.'
    );
  }
  if (record.verificationStatus === 'unverified') {
    flags.push('unverified');
    reasons.push('Unverified summary — confirm directly with the issuing authority.');
  }

  let primaryStatus = 'current';
  const priority = [
    'superseded',
    'unavailable',
    'conflicting',
    'incomplete',
    'stale',
    'unverified',
  ];
  for (const level of priority) {
    if (flags.includes(level)) {
      primaryStatus = level;
      break;
    }
  }

  return {
    primaryStatus,
    flags: Array.from(new Set(flags)),
    reasons,
    freshness,
    validation,
    needsReview: flags.some((f) => f !== 'superseded'),
  };
}

/**
 * Classifies a citizen's reported portal message/situation into guidance paths
 * WITHOUT making official eligibility or legal determinations.
 */
export function classifyRejectionSituation({
  sanctionStatus = 'unsure',
  reportedIssue = 'unsure',
  jurisdictionLevel = 'national',
} = {}) {
  const bankIssues = new Set([
    'name_mismatch',
    'aadhaar_not_seeded',
    'dormant_kyc_limit',
    'ifsc_changed',
  ]);
  const eligibilityIssues = new Set([
    'duplicate_scheme',
    'document_defect',
    'income_caste_attendance',
  ]);

  let classification = 'unclear_needs_triage';
  let headline = 'Unclear stage — verify whether the hold is with the scheme office or the bank';
  let plainExplanation =
    'Before submitting any change or new application, ask your institute nodal officer or scheme portal helpdesk whether the remark is a bank validation error or an eligibility/verification defect.';
  let recommendedOwner = 'Institute / Scheme Nodal Officer first, then Bank if confirmed as payment-side';
  let suggestedRecordCodes = ['NSP-PFMS-NAME-MISMATCH', 'DBT-NPCI-NOT-SEEDED'];
  let requiredEvidence = [
    'Exact non-sensitive wording of the portal status message',
    'Date the status was checked on the official portal',
  ];
  let optionalEvidence = [
    'Masked acknowledgement reference from an earlier enquiry',
  ];

  if (bankIssues.has(reportedIssue)) {
    classification = 'bank_validation_failure';
    if (sanctionStatus === 'approved_or_sanctioned') {
      headline = 'Likely a bank validation failure — your sanction/eligibility may still be intact';
      plainExplanation =
        'Because the portal indicates approval/sanction while the issue is bank-side, this is typically a payment-routing rejection rather than an eligibility cancellation. Do NOT submit a duplicate scholarship application unless the official authority tells you to.';
    } else {
      headline = 'Bank validation issue reported — confirm sanction status separately';
      plainExplanation =
        'The reported error points to bank validation or routing. However, because sanction status is not confirmed as approved, check both your bank branch and your institute nodal officer so no hidden eligibility defect is missed.';
    }

    if (reportedIssue === 'name_mismatch') {
      recommendedOwner = 'Bank Branch AND/OR Institute Nodal Officer (confirm master name source first)';
      suggestedRecordCodes = ['NSP-PFMS-NAME-MISMATCH', 'STATE-NAME-MISMATCH-ROUTING'];
      requiredEvidence = [
        'Exact mismatch wording noted from the official portal',
        'Official name proof presented privately to the bank/nodal office',
        'Dated correction acknowledgement receipt',
      ];
      optionalEvidence = ['Institute verification forwarding slip'];
    } else if (reportedIssue === 'aadhaar_not_seeded') {
      recommendedOwner = 'Beneficiary Bank Branch (for NPCI DBT seeding/mapping)';
      suggestedRecordCodes = ['DBT-NPCI-NOT-SEEDED'];
      requiredEvidence = [
        'Confirmation from scheme instructions that Aadhaar-based DBT (APBS) is used',
        'Dated bank acknowledgement of DBT/NPCI seeding request',
      ];
      optionalEvidence = ['Non-sensitive note of date mapping status was checked via official channel'];
    } else if (reportedIssue === 'dormant_kyc_limit') {
      recommendedOwner = 'Beneficiary Bank Branch (reactivation, KYC refresh, or account type check)';
      suggestedRecordCodes = ['BANK-ACCT-DORMANT-KYC'];
      requiredEvidence = [
        'Bank-stated credit return reason (without entering full account number here)',
        'Dated bank service request acknowledgement',
      ];
      optionalEvidence = ['RBI CMS escalation eligibility note if bank complaint stays unresolved'];
    } else if (reportedIssue === 'ifsc_changed') {
      recommendedOwner = 'Scheme Portal / Institute Nodal Officer (using official bank IFSC notice)';
      suggestedRecordCodes = ['BANK-IFSC-MERGER'];
      requiredEvidence = [
        'Official current IFSC from your bank website or branch',
        'Acknowledgement after updating beneficiary details',
      ];
      optionalEvidence = ['Bank merger notice reference'];
    }
  } else if (eligibilityIssues.has(reportedIssue)) {
    classification = 'eligibility_or_merit_decision';
    headline = 'Likely an eligibility, verification, or policy decision — NOT a bank error';
    plainExplanation =
      'Changing your bank account, IFSC, or Aadhaar seeding will NOT reverse this type of rejection. Follow the official defect-correction, withdrawal, or appeal procedure published by the scheme department.';
    recommendedOwner = 'Institute Nodal Officer / District Welfare Officer / Scheme Department (NOT the bank)';
    if (reportedIssue === 'duplicate_scheme') {
      suggestedRecordCodes = ['NSP-ELIG-DUPLICATE-SCHEME'];
      requiredEvidence = [
        'Written/portal reason naming the overlapping or duplicate application',
        'Official withdrawal receipt if an earlier duplicate claim was closed',
      ];
    } else {
      suggestedRecordCodes = ['DIST-DEFECT-INCOME-CERT'];
      requiredEvidence = [
        'Exact defect or eligibility remark and date shown on the official portal',
        'Updated valid certificate submitted ONLY through official channels',
      ];
    }
    optionalEvidence = ['Dated grievance or appeal acknowledgement (masked label only)'];
  }

  return {
    classification,
    jurisdictionLevel,
    headline,
    plainExplanation,
    recommendedOwner,
    suggestedRecordCodes,
    requiredEvidence,
    optionalEvidence,
    isOfficialDecision: false,
    disclaimer:
      'Guidance only: Civic Help Setu does not determine eligibility or bank status. Confirm the exact decision on the official portal and with the responsible office.',
  };
}

/**
 * Filters records by jurisdiction, failure category, health status, and search query.
 */
export function filterRecords(
  records = [],
  { jurisdiction = 'all', category = 'all', health = 'all', query = '' } = {},
  referenceDate = REFERENCE_DATE
) {
  const q = String(query || '').trim().toLowerCase();
  return records.filter((record) => {
    if (jurisdiction !== 'all' && record.jurisdictionLevel !== jurisdiction) return false;
    if (category !== 'all' && record.category !== category) return false;
    if (health !== 'all') {
      const h = getRecordHealth(record, records, referenceDate);
      if (health === 'needs_review') {
        if (!h.needsReview) return false;
      } else if (!h.flags.includes(health) && h.primaryStatus !== health) {
        return false;
      }
    }
    if (q) {
      const hay = [
        record.code,
        record.title,
        record.issuingAuthority,
        record.jurisdictionLabel,
        record.owningCorrectionBody,
        record.plainLanguageSummary,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Applies a role-checked review status transition and appends a PII-scrubbed reviewer note
 * plus an immutable audit history entry.
 */
export function transitionReviewStatus(
  record,
  { nextStatus, actorRole = 'viewer', reviewerNote = '', timestamp = new Date().toISOString() }
) {
  const statusActionMap = {
    verified: 'mark_verified',
    unverified: 'mark_unverified',
    stale: 'flag_stale',
    conflicting: 'flag_conflict',
    incomplete: 'mark_incomplete',
    unavailable: 'mark_unavailable',
    superseded: 'supersede',
  };
  const requiredAction = statusActionMap[nextStatus];
  if (!requiredAction) {
    return { ok: false, error: `Unsupported verification status: ${nextStatus}` };
  }
  if (!canPerformReviewAction(actorRole, requiredAction)) {
    return {
      ok: false,
      error: `Role "${actorRole}" does not have permission to perform "${requiredAction}".`,
    };
  }
  const cleanNote = scanAndRedactSensitiveText(reviewerNote);
  const noteText = cleanNote.redactedText.trim();
  if (!noteText) {
    return { ok: false, error: 'A brief reviewer note is required for audit history.' };
  }

  const updated = {
    ...record,
    verificationStatus: nextStatus,
    ...(nextStatus === 'verified' ? { lastVerifiedAt: timestamp.slice(0, 10) } : {}),
    reviewerNotes: [
      ...(Array.isArray(record.reviewerNotes) ? record.reviewerNotes : []),
      {
        id: `rn-${record.id}-${(record.reviewerNotes?.length || 0) + 1}`,
        authorRole: actorRole,
        createdAt: timestamp.slice(0, 10),
        note: noteText,
        redactedSensitiveData: cleanNote.hadSensitiveData,
      },
    ],
    changeHistory: [
      ...(Array.isArray(record.changeHistory) ? record.changeHistory : []),
      {
        id: `ch-${record.id}-${(record.changeHistory?.length || 0) + 1}`,
        version: record.version || 1,
        action: `STATUS_${nextStatus.toUpperCase()}`,
        actorRole,
        timestamp,
        reason: noteText,
      },
    ],
  };

  return {
    ok: true,
    record: updated,
    redactedSensitiveData: cleanNote.hadSensitiveData,
  };
}

/**
 * Creates a new versioned amendment while preserving the old record marked as superseded.
 */
export function applyRecordAmendment(
  existingRecord,
  patch = {},
  { actorRole = 'viewer', reason = '', timestamp = new Date().toISOString() } = {}
) {
  if (!canPerformReviewAction(actorRole, 'amend')) {
    return {
      ok: false,
      error: `Role "${actorRole}" does not have permission to publish record amendments.`,
    };
  }
  const cleanReason = scanAndRedactSensitiveText(reason).redactedText.trim();
  if (!cleanReason) {
    return { ok: false, error: 'Amendment reason is required.' };
  }

  const nextVersion = (existingRecord.version || 1) + 1;
  const newId = `${existingRecord.id.replace(/-v\d+$/, '')}-v${nextVersion}`;

  const amendedRecord = {
    ...existingRecord,
    ...patch,
    id: newId,
    version: nextVersion,
    supersedesId: existingRecord.id,
    supersededById: null,
    lastVerifiedAt: timestamp.slice(0, 10),
    changeHistory: [
      ...(Array.isArray(existingRecord.changeHistory) ? existingRecord.changeHistory : []),
      {
        id: `ch-${newId}-${Date.now()}`,
        version: nextVersion,
        action: 'AMENDED',
        actorRole,
        timestamp,
        reason: cleanReason,
      },
    ],
  };

  const validation = validateSourceRecord(amendedRecord);
  if (!validation.valid) {
    return { ok: false, error: validation.errors.join(' ') };
  }

  const supersededRecord = {
    ...existingRecord,
    verificationStatus: 'superseded',
    supersededById: newId,
    changeHistory: [
      ...(Array.isArray(existingRecord.changeHistory) ? existingRecord.changeHistory : []),
      {
        id: `ch-${existingRecord.id}-sup-${nextVersion}`,
        version: existingRecord.version || 1,
        action: 'SUPERSEDED',
        actorRole,
        timestamp,
        reason: `Superseded by ${newId}: ${cleanReason}`,
      },
    ],
  };

  return { ok: true, supersededRecord, amendedRecord };
}

/**
 * Validates, PII-scrubs, and duplicate-checks a user-entered evidence chronology item.
 * Always marks origin as user_entered and officiallyConfirmed as false.
 */
export function createEvidenceEntry(input = {}, existingEntries = []) {
  const date = String(input.date || '').trim();
  if (!parseIsoDateUtc(date)) {
    return { ok: false, error: 'Enter a valid date (YYYY-MM-DD).' };
  }
  const refCheck = validateMaskedReference(input.referenceLabel || '');
  if (!refCheck.valid) {
    return { ok: false, error: refCheck.reason };
  }
  const channel = String(input.channel || 'Portal check').trim();
  const noteScan = scanAndRedactSensitiveText(input.summary || '');
  const summary = noteScan.redactedText.trim();
  if (!summary) {
    return { ok: false, error: 'Enter a brief non-sensitive summary of the check or response.' };
  }

  const duplicate = existingEntries.some(
    (entry) =>
      entry.date === date &&
      entry.channel === channel &&
      entry.summary.toLowerCase() === summary.toLowerCase()
  );
  if (duplicate) {
    return {
      ok: false,
      isDuplicate: true,
      error: 'A matching chronology entry for this date, channel, and note already exists.',
    };
  }

  return {
    ok: true,
    hadSensitiveData: noteScan.hadSensitiveData,
    redactedFindings: noteScan.findings,
    entry: {
      id: `ev-${Date.now()}-${existingEntries.length + 1}`,
      date,
      channel,
      referenceLabel: refCheck.sanitized,
      summary,
      evidenceKind: input.evidenceKind === 'optional' ? 'optional' : 'required',
      origin: 'user_entered',
      officiallyConfirmed: false,
      redactedSensitiveData: noteScan.hadSensitiveData,
    },
  };
}

export function getJourneyProgress(checklistItems = [], completedIds = []) {
  const total = checklistItems.length;
  const completed = checklistItems.filter((item) => completedIds.includes(item.id)).length;
  const requiredItems = checklistItems.filter((item) => item.kind === 'required');
  const requiredCompleted = requiredItems.filter((item) => completedIds.includes(item.id)).length;
  return {
    total,
    completed,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    requiredTotal: requiredItems.length,
    requiredCompleted,
  };
}

/**
 * Generates a plain-text printable summary separating official references from user-entered notes.
 */
export function buildPrintableSummary({
  triageAnswers,
  triageResult,
  checklistItems = [],
  completedIds = [],
  chronology = [],
  privateNotes = '',
  referencedRecords = [],
  generatedAt = REFERENCE_DATE,
}) {
  const safeNotes = scanAndRedactSensitiveText(privateNotes).redactedText.trim();
  const progress = getJourneyProgress(checklistItems, completedIds);

  const lines = [
    'GOVERNMENT SCHOLARSHIP BANK REJECTION & BENEFICIARY DETAIL CORRECTION SUMMARY',
    '='.repeat(77),
    `Prepared on: ${generatedAt}`,
    '',
    'INDEPENDENT PLATFORM NOTICE',
    AUTHORITY_DISCLAIMER,
    DATA_MINIMIZATION_NOTICE,
    '',
    '1. PUBLISHED / REFERENCE GUIDANCE (VERIFY ON OFFICIAL PORTALS)',
    `Guidance classification: ${triageResult?.classification || 'unclear_needs_triage'}`,
    `Summary: ${triageResult?.headline || 'Not completed yet'}`,
    `Likely responsible body: ${triageResult?.recommendedOwner || 'Confirm with scheme office'}`,
    ...referencedRecords.map(
      (rec) =>
        `- [${rec.jurisdictionLevel.toUpperCase()} | ${rec.verificationStatus.toUpperCase()} | v${rec.version}] ${rec.title} — ${rec.issuingAuthority} (${rec.sourceUrl}, last verified: ${rec.lastVerifiedAt})`
    ),
    '',
    '2. USER-ENTERED PREPARATION NOTES (NOT OFFICIAL CASE STATUS)',
    `Sanction stage reported by user: ${triageAnswers?.sanctionStatus || 'unsure'}`,
    `Issue reported by user: ${triageAnswers?.reportedIssue || 'unsure'}`,
    `Checklist progress: ${progress.completed}/${progress.total} (${progress.percent}%)`,
    ...checklistItems.map(
      (item) => `${completedIds.includes(item.id) ? '[x]' : '[ ]'} (${item.kind}) ${item.label}`
    ),
    '',
    'USER-ENTERED EVIDENCE CHRONOLOGY (NOT OFFICIALLY CONFIRMED)',
    ...(chronology.length > 0
      ? chronology.map(
          (e) =>
            `- ${e.date} | ${e.channel}${e.referenceLabel ? ` | Ref: ${e.referenceLabel}` : ''} | ${e.summary}`
        )
      : ['- No entries recorded yet.']),
    '',
    'USER-ENTERED FOLLOW-UP NOTES (REDACTED)',
    safeNotes || 'None recorded.',
  ];

  return lines.join('\n');
}

/**
 * Generates a structured JSON export strictly separating officialReferences from userEnteredData.
 */
export function buildJsonExport({
  records = [],
  triageAnswers = {},
  triageResult = {},
  completedIds = [],
  chronology = [],
  privateNotes = '',
  generatedAt = new Date().toISOString(),
}) {
  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      feature: 'scholarship-bank-rejection-correction-navigator',
      issueNumber: 6098,
      generatedAt,
      disclaimer: AUTHORITY_DISCLAIMER,
      officialReferences: records.map((r) => ({
        id: r.id,
        code: r.code,
        version: r.version,
        category: r.category,
        jurisdictionLevel: r.jurisdictionLevel,
        issuingAuthority: r.issuingAuthority,
        sourceUrl: r.sourceUrl,
        sourceType: r.sourceType,
        publicationDate: r.publicationDate,
        effectiveDate: r.effectiveDate,
        lastVerifiedAt: r.lastVerifiedAt,
        verificationStatus: r.verificationStatus,
        supersedesId: r.supersedesId,
        supersededById: r.supersededById,
      })),
      userEnteredData: {
        officiallyConfirmed: false,
        notice: 'All fields in userEnteredData are user-entered preparation notes, not official case status.',
        triageAnswers,
        guidanceClassification: triageResult.classification || 'unclear_needs_triage',
        completedChecklistIds: completedIds,
        chronology: chronology.map((e) => ({
          ...e,
          origin: 'user_entered',
          officiallyConfirmed: false,
        })),
        privateNotesRedacted: scanAndRedactSensitiveText(privateNotes).redactedText,
      },
    },
    null,
    2
  );
}

/**
 * Exports reference records as formula-injection-safe CSV.
 */
export function buildCsvExport(records = [], referenceDate = REFERENCE_DATE) {
  const headers = [
    'id',
    'code',
    'version',
    'title',
    'category',
    'jurisdictionLevel',
    'issuingAuthority',
    'owningCorrectionBody',
    'sourceUrl',
    'sourceType',
    'publicationDate',
    'effectiveDate',
    'lastVerifiedAt',
    'verificationStatus',
    'healthFlags',
  ];
  const rows = records.map((r) => {
    const h = getRecordHealth(r, records, referenceDate);
    return [
      r.id,
      r.code,
      r.version,
      r.title,
      r.category,
      r.jurisdictionLevel,
      r.issuingAuthority,
      r.owningCorrectionBody,
      r.sourceUrl,
      r.sourceType,
      r.publicationDate,
      r.effectiveDate,
      r.lastVerifiedAt,
      r.verificationStatus,
      h.flags.join('; '),
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

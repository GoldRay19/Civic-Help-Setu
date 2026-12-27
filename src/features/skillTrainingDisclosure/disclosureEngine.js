/**
 * @file disclosureEngine.js
 * @description Pure business logic for filtering, jurisdiction grouping,
 * validation, duplicate detection, role-gated reviewer actions, auditable
 * change history, citizen journey progress, and printable summaries.
 */

import {
  ACCESSIBILITY_FEATURE_LABELS,
  ACCESSIBILITY_STATE_LABELS,
  BATCH_STATUS_LABELS,
  JURISDICTION_LEVELS,
  JURISDICTION_META,
  VERIFICATION_LABELS,
  detectDuplicates,
  evaluateRecordFlags,
  validateDisclosureRecord,
} from './models.js';
import {
  hasPermission,
  neutralizeCsvCell,
  redactSensitiveText,
} from './privacy.js';
import { DEFAULT_REFERENCE_DATE } from './dataset.js';

/**
 * Enriches every record with freshness, validation, and review flags.
 */
export function enrichRecords(records = [], referenceDateIso = DEFAULT_REFERENCE_DATE) {
  return records.map((record) => ({
    ...record,
    evaluation: evaluateRecordFlags(record, records, referenceDateIso),
  }));
}

/**
 * Filters enriched records while preserving jurisdiction metadata cleanly.
 */
export function filterRecords(enrichedRecords = [], filters = {}) {
  const {
    jurisdiction = 'all',
    verificationStatus = 'all',
    batchStatus = 'all',
    accessibilityFeature = 'all',
    query = '',
    showSuperseded = true,
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return enrichedRecords.filter((record) => {
    if (!showSuperseded && record.verificationStatus === 'superseded') {
      return false;
    }
    if (jurisdiction !== 'all' && record.jurisdiction?.level !== jurisdiction) {
      return false;
    }
    if (verificationStatus !== 'all') {
      const matchesFlag = record.evaluation?.flags?.some((f) => f.code === verificationStatus);
      if (record.verificationStatus !== verificationStatus && !matchesFlag) {
        return false;
      }
    }
    if (batchStatus !== 'all' && record.batchStatus !== batchStatus) {
      return false;
    }
    if (accessibilityFeature !== 'all') {
      const state = record.accessibilityFeatures?.[accessibilityFeature];
      if (state !== 'confirmed' && state !== 'partial') {
        return false;
      }
    }
    if (q) {
      const haystack = [
        record.id,
        record.title,
        record.issuingAuthority,
        record.centreName,
        record.courseTitle,
        record.batchCode,
        record.jurisdiction?.label,
        record.scheduleSummary,
        record.cancellationReason,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Groups records strictly by separate jurisdiction tier (national, state,
 * district, municipal, agency) so rules are never blended together.
 */
export function groupByJurisdiction(records = []) {
  return JURISDICTION_LEVELS.map((level) => ({
    level,
    meta: JURISDICTION_META[level],
    records: records.filter((r) => r.jurisdiction?.level === level),
  })).filter((group) => group.records.length > 0);
}

/**
 * Computes summary KPI counts across the active record list.
 */
export function computeSummaryStats(enrichedRecords = []) {
  const duplicates = detectDuplicates(enrichedRecords).filter((p) => p.needsReview);
  return {
    total: enrichedRecords.length,
    verified: enrichedRecords.filter((r) => r.verificationStatus === 'verified').length,
    cancelledOrSuspended: enrichedRecords.filter(
      (r) => r.batchStatus === 'cancelled' || r.batchStatus === 'suspended'
    ).length,
    needsReview: enrichedRecords.filter((r) => r.evaluation?.needsReview).length,
    duplicateAlerts: duplicates.length,
  };
}

/**
 * Calculates required vs optional citizen journey evidence progress.
 */
export function computeJourneyProgress(checklistItems = [], checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const requiredItems = checklistItems.filter((item) => item.requirement === 'required');
  const optionalItems = checklistItems.filter((item) => item.requirement === 'optional');

  const requiredDone = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => checkedSet.has(item.id)).length;
  const totalDone = requiredDone + optionalDone;
  const total = checklistItems.length;
  const percent = total === 0 ? 0 : Math.round((totalDone / total) * 100);
  const requiredPercent =
    requiredItems.length === 0 ? 100 : Math.round((requiredDone / requiredItems.length) * 100);

  return {
    requiredDone,
    requiredTotal: requiredItems.length,
    optionalDone,
    optionalTotal: optionalItems.length,
    totalDone,
    total,
    percent,
    requiredPercent,
  };
}

/**
 * Validates and safely adds a draft record from the Review & Audit tab.
 * Blocks unauthorized roles, detects duplicates, and redacts sensitive text.
 */
export function submitCandidateRecord({
  candidate,
  existingRecords = [],
  role = 'public_viewer',
  nowIso = new Date().toISOString(),
}) {
  if (!hasPermission(role, 'submit_draft_record')) {
    return {
      ok: false,
      error: `Role "${role}" does not have permission to submit candidate records. Switch to Contributor or higher.`,
    };
  }

  const sanitizedTitle = redactSensitiveText(candidate?.title || '');
  const sanitizedAuthority = redactSensitiveText(candidate?.issuingAuthority || '');
  const sanitizedSchedule = redactSensitiveText(candidate?.scheduleSummary || '');
  const redactedCount =
    sanitizedTitle.redactedCount +
    sanitizedAuthority.redactedCount +
    sanitizedSchedule.redactedCount;

  const normalizedRecord = {
    id: (candidate?.id || '').trim() || `DRAFT-${Date.now()}`,
    title: sanitizedTitle.text.trim(),
    issuingAuthority: sanitizedAuthority.text.trim(),
    jurisdiction: {
      level: candidate?.jurisdictionLevel || 'agency',
      code: (candidate?.jurisdictionCode || 'USER-DRAFT').trim(),
      label: (candidate?.jurisdictionLabel || 'Submitted Draft (Unverified)').trim(),
    },
    centreCode: (candidate?.centreCode || '').trim(),
    centreName: (candidate?.centreName || '').trim(),
    batchCode: (candidate?.batchCode || '').trim(),
    courseTitle: (candidate?.courseTitle || '').trim(),
    sourceUrl: (candidate?.sourceUrl || '').trim(),
    publicationDate: (candidate?.publicationDate || '').trim(),
    effectiveDate: (candidate?.effectiveDate || '').trim(),
    lastVerifiedAt: (candidate?.lastVerifiedAt || nowIso).trim(),
    verificationStatus: 'unverified',
    sourceReachable: true,
    sourceVersion: '0.1.0',
    dataLayer: 'official',
    isIllustrative: true,
    batchStatus: candidate?.batchStatus || 'scheduled',
    scheduleSummary: sanitizedSchedule.text.trim(),
    cancellationReason: null,
    accessibilityFeatures: candidate?.accessibilityFeatures || {
      stepFreeEntrance: 'unverified',
      accessibleWashroom: 'unverified',
      tactilePaving: 'unverified',
      signLanguageInterpreter: 'unverified',
      screenReaderWorkstation: 'unverified',
      captionedMaterials: 'unverified',
      assistiveSeating: 'unverified',
      genderSafeFacility: 'unverified',
    },
    grievanceChannel: {
      level: 'Pending verification',
      label: 'To be confirmed from official source notice',
      url: (candidate?.sourceUrl || '').trim(),
    },
    amendmentHistory: [],
    reviewNotes: [],
    changeHistory: [
      {
        id: `CH-${Date.now()}`,
        at: nowIso,
        actorRole: role,
        action: 'submit_draft_record',
        summary:
          redactedCount > 0
            ? `Submitted unverified candidate draft (${redactedCount} sensitive item(s) redacted).`
            : 'Submitted unverified candidate draft awaiting editorial review.',
      },
    ],
  };

  const validation = validateDisclosureRecord(normalizedRecord);
  if (!validation.valid) {
    return {
      ok: false,
      error: 'Validation failed. Fix the listed issues before adding the record.',
      validationErrors: validation.errors,
    };
  }

  const duplicates = detectDuplicates([...existingRecords, normalizedRecord]).filter(
    (pair) => pair.recordIds.includes(normalizedRecord.id) && pair.needsReview
  );

  return {
    ok: true,
    record: normalizedRecord,
    duplicates,
    redactedCount,
  };
}

/**
 * Adds a redacted reviewer note to a record (requires `add_reviewer_note`).
 */
export function addReviewerNote({
  records = [],
  recordId,
  noteText,
  role = 'public_viewer',
  nowIso = new Date().toISOString(),
}) {
  if (!hasPermission(role, 'add_reviewer_note')) {
    return {
      ok: false,
      error: `Role "${role}" cannot add reviewer notes. Editorial Reviewer or higher required.`,
    };
  }
  const { text, redactedCount } = redactSensitiveText(String(noteText || '').trim());
  if (!text) {
    return { ok: false, error: 'Reviewer note cannot be empty.' };
  }
  const target = records.find((r) => r.id === recordId);
  if (!target) {
    return { ok: false, error: `Record "${recordId}" was not found.` };
  }

  const noteEntry = {
    id: `RN-${Date.now()}`,
    authorRole: role,
    createdAt: nowIso,
    note: text,
  };
  const auditEntry = {
    id: `CH-${Date.now()}`,
    at: nowIso,
    actorRole: role,
    action: 'add_reviewer_note',
    summary:
      redactedCount > 0
        ? `Added reviewer note (${redactedCount} sensitive item(s) automatically redacted).`
        : 'Added reviewer note.',
  };

  const updated = records.map((r) =>
    r.id === recordId
      ? {
          ...r,
          reviewNotes: [...(r.reviewNotes || []), noteEntry],
          changeHistory: [...(r.changeHistory || []), auditEntry],
        }
      : r
  );

  return { ok: true, records: updated, auditEntry, redactedCount };
}

/**
 * Updates verification status with role gating and an auditable change log entry.
 */
export function transitionVerificationStatus({
  records = [],
  recordId,
  nextStatus,
  reason = '',
  role = 'public_viewer',
  nowIso = new Date().toISOString(),
}) {
  const requiredPerm = nextStatus === 'verified' ? 'verify_record' : 'flag_record';
  if (!hasPermission(role, requiredPerm)) {
    return {
      ok: false,
      error: `Role "${role}" lacks "${requiredPerm}" permission.`,
    };
  }
  const target = records.find((r) => r.id === recordId);
  if (!target) {
    return { ok: false, error: `Record "${recordId}" was not found.` };
  }
  const redactedReason = redactSensitiveText(reason || 'Status updated during editorial review.').text;

  if (nextStatus === 'verified') {
    const candidateCheck = validateDisclosureRecord({
      ...target,
      verificationStatus: 'verified',
    });
    if (!candidateCheck.valid) {
      return {
        ok: false,
        error: `Cannot verify record: ${candidateCheck.errors[0]}`,
      };
    }
  }

  const auditEntry = {
    id: `CH-${Date.now()}`,
    at: nowIso,
    actorRole: role,
    action: `status_${target.verificationStatus}_to_${nextStatus}`,
    summary: `${target.verificationStatus} -> ${nextStatus}: ${redactedReason}`,
  };

  const updated = records.map((r) =>
    r.id === recordId
      ? {
          ...r,
          verificationStatus: nextStatus,
          lastVerifiedAt: nextStatus === 'verified' ? nowIso : r.lastVerifiedAt,
          changeHistory: [...(r.changeHistory || []), auditEntry],
        }
      : r
  );

  return { ok: true, records: updated, auditEntry };
}

/**
 * Collects a flat, newest-first audit trail across all records.
 */
export function buildAuditTrail(records = []) {
  return records
    .flatMap((record) =>
      (record.changeHistory || []).map((entry) => ({
        ...entry,
        recordId: record.id,
        recordTitle: record.title,
      }))
    )
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

/**
 * Builds a plain-text printable summary keeping official published info
 * strictly separate from user-entered private notes.
 */
export function buildPrintableSummary({
  selectedRecord,
  checklistItems = [],
  checkedIds = [],
  userNotes = {},
  generatedAt = new Date().toISOString(),
}) {
  const checkedSet = new Set(checkedIds);
  const lines = [
    'CIVIC HELP SETU — PERSONAL PREPARATION SUMMARY (NOT AN OFFICIAL DOCUMENT)',
    `Generated: ${generatedAt}`,
    'Notice: Civic Help Setu is an independent civic-information platform. It makes no decisions or guarantees.',
    '',
    '=== 1. PUBLISHED SOURCE INFORMATION (REFERENCE) ===',
  ];

  if (selectedRecord) {
    lines.push(
      `Record ID: ${selectedRecord.id}`,
      `Title: ${selectedRecord.title}`,
      `Issuing Authority: ${selectedRecord.issuingAuthority}`,
      `Jurisdiction: ${JURISDICTION_META[selectedRecord.jurisdiction?.level]?.label || selectedRecord.jurisdiction?.level} — ${selectedRecord.jurisdiction?.label}`,
      `Batch Status: ${BATCH_STATUS_LABELS[selectedRecord.batchStatus] || selectedRecord.batchStatus}`,
      `Verification Status: ${VERIFICATION_LABELS[selectedRecord.verificationStatus] || selectedRecord.verificationStatus}`,
      `Source Version: ${selectedRecord.sourceVersion || 'n/a'}`,
      `Publication Date: ${selectedRecord.publicationDate}`,
      `Effective Date: ${selectedRecord.effectiveDate}`,
      `Last Verified: ${selectedRecord.lastVerifiedAt}`,
      `Official Source URL: ${selectedRecord.sourceUrl}`,
      `Grievance Route: ${selectedRecord.grievanceChannel?.label || 'Check issuing authority portal'}`,
      'Accessibility Snapshot:'
    );
    for (const [key, label] of Object.entries(ACCESSIBILITY_FEATURE_LABELS)) {
      const state = selectedRecord.accessibilityFeatures?.[key] || 'unverified';
      lines.push(`  - ${label}: ${ACCESSIBILITY_STATE_LABELS[state] || state}`);
    }
  } else {
    lines.push('No specific notice selected.');
  }

  lines.push('', '=== 2. EVIDENCE CHECKLIST PROGRESS ===');
  for (const item of checklistItems) {
    const mark = checkedSet.has(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} (${item.requirement.toUpperCase()}) ${item.label}`);
  }

  lines.push(
    '',
    '=== 3. USER-ENTERED PRIVATE NOTES (NOT OFFICIAL CASE STATUS) ===',
    'Warning: Notes below were entered locally by you and are NOT confirmed by any authority.'
  );
  const cleanNote = redactSensitiveText(userNotes?.general || '').text.trim();
  const cleanRef = redactSensitiveText(userNotes?.deskVisitDate || '').text.trim();
  const cleanFollowup = redactSensitiveText(userNotes?.nextStep || '').text.trim();
  lines.push(
    `Personal follow-up date: ${cleanRef || 'Not recorded'}`,
    `Planned next step: ${cleanFollowup || 'Not recorded'}`,
    `Private reminder: ${cleanNote || 'None'}`
  );

  return lines.join('\n');
}

/**
 * Generates a formula-injection-safe CSV string for official disclosures.
 */
export function buildDisclosuresCsv(records = []) {
  const headers = [
    'record_id',
    'jurisdiction_level',
    'jurisdiction_label',
    'issuing_authority',
    'centre_name',
    'batch_code',
    'batch_status',
    'verification_status',
    'source_version',
    'publication_date',
    'effective_date',
    'last_verified_at',
    'source_url',
    'data_layer',
  ];
  const rows = records.map((r) => [
    r.id,
    r.jurisdiction?.level,
    r.jurisdiction?.label,
    r.issuingAuthority,
    r.centreName,
    r.batchCode,
    r.batchStatus,
    r.verificationStatus,
    r.sourceVersion,
    r.publicationDate,
    r.effectiveDate,
    r.lastVerifiedAt,
    r.sourceUrl,
    r.dataLayer,
  ]);
  return [
    headers.map(neutralizeCsvCell).join(','),
    ...rows.map((row) => row.map(neutralizeCsvCell).join(',')),
  ].join('\n');
}

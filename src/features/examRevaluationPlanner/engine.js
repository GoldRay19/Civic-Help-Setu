// Pure planning, filtering, jurisdiction-scoping, deadline/fee status integrity,
// review-mutation, and summary-export engine for #6096.
import {
  EVIDENCE_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  assertSingleJurisdictionScope,
  createAmendedRecord,
  createAuditEntry,
  daysBetween,
  evaluateRecordHealth,
  findDuplicateRecords,
  hasPermission,
  isValidIsoDate,
  redactSensitiveText,
  USER_ROLES,
  validateAuthorityRecord,
} from './schemas.js';

export function filterAuthorityRecords(records = [], filters = {}, now = new Date()) {
  const tier = filters.jurisdictionTier || 'all';
  const processType = filters.processType || 'all';
  const status = filters.status || 'all';
  const query = String(filters.query || '').trim().toLowerCase();

  return records
    .map((record) => ({
      record,
      health: evaluateRecordHealth(record, { now }),
    }))
    .filter(({ record, health }) => {
      if (tier !== 'all' && record.jurisdictionTier !== tier) return false;
      if (processType !== 'all' && !record.processTypes.includes(processType)) return false;
      if (status !== 'all') {
        if (status === 'needs_review' && !health.needsReview) return false;
        if (status !== 'needs_review' && health.effectiveStatus !== status && record.verificationStatus !== status) {
          return false;
        }
      }
      if (query) {
        const haystack = [
          record.title,
          record.issuingAuthority,
          record.jurisdictionLabel,
          record.jurisdictionCode,
          record.summary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

/**
 * Builds an evidence checklist strictly scoped to ONE authority record and ONE
 * chosen process type. Returns an empty checklist if no authority boundary is
 * selected so rules from multiple boards are never combined.
 */
export function buildScopedChecklist(selectedRecord, processType = 'scrutiny', checkedIds = []) {
  if (!selectedRecord || !selectedRecord.jurisdictionCode) {
    return {
      ready: false,
      reason: 'Select a single examining authority boundary before building your checklist.',
      boundaryCheck: { isSingleBoundary: true, jurisdictionCodes: [] },
      items: [],
      requiredTotal: 0,
      requiredDone: 0,
      totalDone: 0,
      totalItems: 0,
      progressPercent: 0,
    };
  }

  const boundaryCheck = assertSingleJurisdictionScope([selectedRecord]);
  const normalizedProcess = selectedRecord.processTypes.includes(processType)
    ? processType
    : selectedRecord.processTypes[0] || 'scrutiny';

  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = EVIDENCE_CHECKLIST_ITEMS
    .filter((item) => item.appliesTo.includes(normalizedProcess))
    .map((item) => ({
      ...item,
      checked: checkedSet.has(item.id),
      jurisdictionCode: selectedRecord.jurisdictionCode,
      origin: 'general_guidance',
    }));

  const requiredItems = items.filter((item) => item.tier === 'required');
  const requiredDone = requiredItems.filter((item) => item.checked).length;
  const totalDone = items.filter((item) => item.checked).length;
  const progressPercent = items.length > 0 ? Math.round((totalDone / items.length) * 100) : 0;

  return {
    ready: true,
    reason: null,
    authorityLabel: selectedRecord.jurisdictionLabel,
    jurisdictionCode: selectedRecord.jurisdictionCode,
    processType: normalizedProcess,
    boundaryCheck,
    items,
    requiredTotal: requiredItems.length,
    requiredDone,
    totalDone,
    totalItems: items.length,
    progressPercent,
    disclaimer:
      'Checklist reflects general documentation readiness for the selected authority boundary. Always confirm required enclosures in the active official notice.',
  };
}

/**
 * Evaluates user-entered deadline and fee-receipt notes WITHOUT ever claiming
 * they are officially verified or live authority status.
 */
export function evaluateUserDeadlineNote(deadlineStr, now = new Date()) {
  if (!deadlineStr || !String(deadlineStr).trim()) {
    return {
      state: 'unknown',
      origin: 'user_entered',
      label: 'Not entered — verify closing date in the current official notice.',
      daysRemaining: null,
    };
  }
  if (!isValidIsoDate(deadlineStr)) {
    return {
      state: 'invalid',
      origin: 'user_entered',
      label: 'Invalid date format — enter YYYY-MM-DD copied from your official notice.',
      daysRemaining: null,
    };
  }
  const daysElapsed = daysBetween(deadlineStr, now);
  if (daysElapsed === null) {
    return {
      state: 'unknown',
      origin: 'user_entered',
      label: 'Unable to calculate days remaining.',
      daysRemaining: null,
    };
  }
  const daysRemaining = -daysElapsed;
  if (daysRemaining < 0) {
    return {
      state: 'passed',
      origin: 'user_entered',
      label: `User-entered date passed ${Math.abs(daysRemaining)} day(s) ago. Check whether the authority published an extension notice.`,
      daysRemaining,
    };
  }
  if (daysRemaining === 0) {
    return {
      state: 'today',
      origin: 'user_entered',
      label: 'User-entered closing date is today. Check exact closing time on the official notice.',
      daysRemaining: 0,
    };
  }
  return {
    state: 'upcoming',
    origin: 'user_entered',
    label: `${daysRemaining} day(s) remaining until your user-entered date (not officially verified — confirm the latest notice has not changed).`,
    daysRemaining,
  };
}

export function describeFeePaymentState(state) {
  switch (state) {
    case 'paid_confirmed':
      return {
        label: 'Receipt recorded by user (not verified with authority)',
        nextStep: 'Keep both the payment receipt and the submitted application acknowledgement slip.',
      };
    case 'debited_pending_reconciliation':
      return {
        label: 'Amount debited — awaiting reconciliation (user note)',
        nextStep: 'Do not pay again immediately. Use the authority payment-reconciliation or grievance channel and retain your dated transaction proof.',
      };
    case 'exempt_or_na':
      return {
        label: 'Fee marked exempt / not applicable (user note)',
        nextStep: 'Keep a copy of the official exemption circular or category instruction for reference.',
      };
    default:
      return {
        label: 'Not paid yet (user note)',
        nextStep: 'Confirm the exact fee and official payment portal from the active notice before making any payment.',
      };
  }
}

/**
 * Role-gated submission of a new user-contributed authority reference record.
 * Enforces validation, duplicate detection, sensitive-data blocking, and
 * forces non-reviewer submissions to `unverified`.
 */
export function submitNewRecord({
  candidate,
  existingRecords = [],
  actorRole = USER_ROLES.CONTRIBUTOR,
  now = new Date(),
}) {
  if (!hasPermission(actorRole, 'canCreateRecord')) {
    return {
      ok: false,
      errors: ['Your current role (viewer) does not have permission to add public reference records. Switch to contributor or reviewer to test this workflow.'],
      duplicates: [],
      warnings: [],
    };
  }

  const normalizedStatus =
    actorRole === USER_ROLES.REVIEWER
      ? candidate.verificationStatus || 'unverified'
      : 'unverified';

  const enriched = {
    ...candidate,
    id: candidate.id || `rec-user-${now.getTime()}`,
    verificationStatus: normalizedStatus,
    origin: actorRole === USER_ROLES.REVIEWER ? candidate.origin || 'official_source' : 'user_entered',
    version: 1,
    amendmentHistory: [],
    lastVerifiedAt: candidate.lastVerifiedAt || '',
    reviewerNotes: redactSensitiveText(candidate.reviewerNotes || ''),
  };

  const validation = validateAuthorityRecord(enriched);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, warnings: validation.warnings, duplicates: [] };
  }

  const duplicates = findDuplicateRecords(enriched, existingRecords);
  if (duplicates.length > 0) {
    return {
      ok: false,
      errors: [
        `Possible duplicate detected (${duplicates[0].title}). Use "Amend existing record" to preserve version history instead of creating a duplicate.`,
      ],
      warnings: validation.warnings,
      duplicates,
    };
  }

  const auditEntry = createAuditEntry({
    action: 'record_created',
    recordId: enriched.id,
    actorRole,
    previousStatus: null,
    nextStatus: enriched.verificationStatus,
    summary: `Added record "${enriched.title}" for ${enriched.jurisdictionCode} (${enriched.verificationStatus}).`,
    timestamp: now.toISOString(),
  });

  return {
    ok: true,
    record: enriched,
    auditEntry,
    warnings: validation.warnings,
    errors: [],
    duplicates: [],
  };
}

/**
 * Role-gated non-destructive amendment preserving version history and creating
 * an append-only audit entry.
 */
export function amendExistingRecord({
  existingRecord,
  updates,
  actorRole = USER_ROLES.CONTRIBUTOR,
  reason = '',
  now = new Date(),
}) {
  if (!existingRecord) {
    return { ok: false, errors: ['Select a record to amend.'] };
  }
  if (!hasPermission(actorRole, 'canAmendRecord')) {
    return { ok: false, errors: ['Viewer role cannot amend records.'] };
  }

  const statusChanged =
    updates.verificationStatus && updates.verificationStatus !== existingRecord.verificationStatus;
  if (statusChanged && !hasPermission(actorRole, 'canChangeVerificationStatus')) {
    return {
      ok: false,
      errors: ['Only a reviewer role can change verification status (for example marking verified, stale, superseded, or conflicting).'],
    };
  }

  if (
    updates.reviewerNotes !== undefined &&
    updates.reviewerNotes !== existingRecord.reviewerNotes &&
    !hasPermission(actorRole, 'canAddReviewerNote')
  ) {
    return {
      ok: false,
      errors: ['Only a reviewer role can add or edit reviewer notes.'],
    };
  }

  const amended = createAmendedRecord(existingRecord, updates, {
    role: actorRole,
    reason: reason || 'Amended record details',
    timestamp: now.toISOString(),
  });

  const validation = validateAuthorityRecord(amended);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, warnings: validation.warnings };
  }

  const auditEntry = createAuditEntry({
    action: statusChanged ? 'status_amended' : 'record_amended',
    recordId: amended.id,
    actorRole,
    previousStatus: existingRecord.verificationStatus,
    nextStatus: amended.verificationStatus,
    summary: `Amended v${existingRecord.version || 1} -> v${amended.version} for ${amended.jurisdictionCode}: ${reason || 'updated metadata'}.`,
    timestamp: now.toISOString(),
  });

  return {
    ok: true,
    record: amended,
    auditEntry,
    warnings: validation.warnings,
    errors: [],
  };
}

/**
 * Generates a redacted printable/downloadable summary object & CSV string.
 */
export function buildSummaryPayload({ selectedRecord, checklist, draft, now = new Date() }) {
  const deadlineEval = evaluateUserDeadlineNote(draft?.userEnteredDeadline, now);
  const feeState = describeFeePaymentState(draft?.feePaymentState);

  return {
    generatedAt: now.toISOString(),
    platformNotice:
      'Independent civic-information summary from Civic Help Setu (#6096). Not an official authority filing, eligibility decision, or outcome guarantee.',
    authority: selectedRecord
      ? {
          title: selectedRecord.title,
          issuingAuthority: selectedRecord.issuingAuthority,
          jurisdictionTier: selectedRecord.jurisdictionTier,
          jurisdictionCode: selectedRecord.jurisdictionCode,
          sourceUrl: selectedRecord.sourceUrl,
          publicationDate: selectedRecord.publicationDate,
          lastVerifiedAt: selectedRecord.lastVerifiedAt,
          verificationStatus: selectedRecord.verificationStatus,
          origin: selectedRecord.origin,
        }
      : null,
    processType: checklist?.processType || draft?.selectedProcess || 'not_selected',
    progress: {
      totalDone: checklist?.totalDone ?? 0,
      totalItems: checklist?.totalItems ?? 0,
      requiredDone: checklist?.requiredDone ?? 0,
      requiredTotal: checklist?.requiredTotal ?? 0,
    },
    userEnteredPlanningNotes: {
      origin: 'user_entered',
      disclaimer: 'Entered by user on this device; NOT official authority status.',
      examSessionLabel: redactSensitiveText(draft?.examSessionLabel || ''),
      deadlineDate: draft?.userEnteredDeadline || '',
      deadlineStatus: deadlineEval.label,
      feeAmountNote: redactSensitiveText(draft?.userEnteredFeeAmount || ''),
      feePaymentState: feeState.label,
      receiptRefNote: redactSensitiveText(draft?.receiptRefNote || ''),
      applicationAckNote: redactSensitiveText(draft?.applicationAckNote || ''),
      notes: redactSensitiveText(draft?.userNotes || ''),
    },
    checklistItems: (checklist?.items || []).map((item) => ({
      id: item.id,
      tier: item.tier,
      stage: item.stage,
      label: item.label,
      status: item.checked ? 'Checked (user note)' : 'Pending',
    })),
  };
}

export function buildChecklistCsv(payload) {
  const rows = [
    ['Jurisdiction', 'Process', 'Tier', 'Stage', 'Evidence item', 'User status', 'Origin'],
    ...(payload.checklistItems || []).map((item) => [
      payload.authority?.jurisdictionCode || 'Unselected',
      payload.processType,
      item.tier,
      item.stage,
      item.label,
      item.status,
      'general_guidance / user_entered',
    ]),
  ];
  return rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
    .join('\n');
}

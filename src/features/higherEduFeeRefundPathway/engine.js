/**
 * Pure workflow, freshness, refund-window estimator, separation-of-duties,
 * community-isolation, and safe export engine for the Higher Education Fee
 * Refund & Institutional Grievance Pathway (#7497).
 */

import {
  DOCUMENT_CHECKLIST_BY_ISSUE,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  isAllowedOfficialUrl,
  neutralizeCsvCell,
  sanitizeFreeTextInput,
  validateMaskedCaseRef,
} from './privacy.js';
import {
  AMBIGUITY_STATUSES,
  CERTAINTY_STATES,
  COMMUNITY_REPORT_CATEGORY_IDS,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATES,
  ISSUE_TYPE_IDS,
  checkRolePermission,
  isAllowedStageTransition,
  isValidIsoDate,
  validateCaseRecord,
  validateCommunityReport,
  validateJurisdictionOverride,
} from './schema.js';

function diffDaysUtc(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((to - from) / (24 * 60 * 60 * 1000));
}

function makeVersionId(versionHistory) {
  const count = Array.isArray(versionHistory) ? versionHistory.length : 0;
  return `v${count + 1}`;
}

function cloneSnapshot(record) {
  return {
    stage: record.stage,
    checkedDocs: [...(record.checkedDocs || [])],
    ambiguityHold: record.ambiguityHold
      ? {
          status: record.ambiguityHold.status,
          reason: record.ambiguityHold.reason,
          raisedByRole: record.ambiguityHold.raisedByRole,
          resolvedByRole: record.ambiguityHold.resolvedByRole || null,
          resolutionNote: record.ambiguityHold.resolutionNote || '',
        }
      : null,
    notes: record.notes || '',
  };
}

export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  overrideLastCheckedDate = null,
) {
  if (!source) {
    return {
      freshnessState: FRESHNESS_STATES.MISSING_SOURCE,
      ageDays: null,
      effectiveLastCheckedDate: '',
      urlCheck: { allowed: false, reason: 'Source entry is unavailable.' },
      warning: 'Official source record is missing.',
    };
  }
  const urlCheck = isAllowedOfficialUrl(source.url);
  const effectiveLastCheckedDate =
    overrideLastCheckedDate && isValidIsoDate(overrideLastCheckedDate)
      ? overrideLastCheckedDate
      : source.lastCheckedDate || '';
  const ageDays = diffDaysUtc(effectiveLastCheckedDate, referenceDate);

  if (source.status === FRESHNESS_STATES.MISSING_SOURCE) {
    return {
      freshnessState: FRESHNESS_STATES.MISSING_SOURCE,
      ageDays,
      effectiveLastCheckedDate,
      urlCheck,
      warning: source.caveat || 'Official session-specific source is unavailable.',
    };
  }
  if (source.status === FRESHNESS_STATES.SUPERSEDED) {
    return {
      freshnessState: FRESHNESS_STATES.SUPERSEDED,
      ageDays,
      effectiveLastCheckedDate,
      urlCheck,
      warning: source.caveat || 'This circular has been superseded.',
    };
  }
  if (source.status === FRESHNESS_STATES.CONFLICTING) {
    return {
      freshnessState: FRESHNESS_STATES.CONFLICTING,
      ageDays,
      effectiveLastCheckedDate,
      urlCheck,
      warning: source.caveat || 'Conflicting regulator/prospectus guidance detected.',
    };
  }

  const maxDays = Number.isFinite(source.maxFreshnessDays) ? source.maxFreshnessDays : 120;
  if (ageDays === null || ageDays > maxDays || (source.status === FRESHNESS_STATES.STALE && !overrideLastCheckedDate)) {
    return {
      freshnessState: FRESHNESS_STATES.STALE,
      ageDays,
      effectiveLastCheckedDate,
      urlCheck,
      warning:
        ageDays !== null && ageDays > maxDays
          ? `Last verified ${ageDays} days ago (exceeds ${maxDays}-day freshness threshold).`
          : source.caveat || 'Source needs re-verification.',
    };
  }

  return {
    freshnessState: FRESHNESS_STATES.CURRENT,
    ageDays,
    effectiveLastCheckedDate,
    urlCheck,
    warning: '',
  };
}

export function resolveJurisdictionProfile(
  jurisdictionId,
  overrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const base = JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || null;
  if (!base) {
    return null;
  }
  const override = overrides && typeof overrides === 'object' ? overrides[jurisdictionId] || null : null;
  const sources = base.sourceIds.map((srcId) => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === srcId) || null;
    const freshness = evaluateSourceFreshness(
      src,
      referenceDate,
      override?.verifiedLastCheckedDate || null,
    );
    return src ? { ...src, ...freshness } : { id: srcId, title: 'Unavailable source', ...freshness };
  });
  const legacySources = (base.legacySourceIds || [])
    .map((srcId) => OFFICIAL_SOURCES.find((s) => s.id === srcId))
    .filter(Boolean)
    .map((src) => ({ ...src, ...evaluateSourceFreshness(src, referenceDate) }));

  return {
    ...base,
    override,
    sources,
    legacySources,
    effectiveDeadlineNote: override?.customDeadlineNote || base.expectedInternalWindowNote,
    effectiveAuthorityNote: override?.customAuthorityNote || '',
    hasMissingSource: sources.some((s) => s.freshnessState === FRESHNESS_STATES.MISSING_SOURCE),
    hasConflictingSource: sources.some((s) => s.freshnessState === FRESHNESS_STATES.CONFLICTING),
    hasStaleSource: sources.some((s) => s.freshnessState === FRESHNESS_STATES.STALE),
  };
}

export function deriveCertaintyState(record, resolvedProfile) {
  if (!resolvedProfile || !resolvedProfile.slabsConfigured || resolvedProfile.hasMissingSource) {
    return CERTAINTY_STATES.MISSING_OR_INCOMPLETE;
  }
  if (
    resolvedProfile.hasConflictingSource ||
    (record?.ambiguityHold && record.ambiguityHold.status === AMBIGUITY_STATUSES.OPEN)
  ) {
    return CERTAINTY_STATES.CONFLICTING_GUIDANCE;
  }
  if (resolvedProfile.hasStaleSource) {
    return CERTAINTY_STATES.NEEDS_VERIFICATION;
  }
  return CERTAINTY_STATES.INDICATIVE_ONLY;
}

/**
 * Pure informational refund-window estimator.
 * Never returns an officially confirmed entitlement or guaranteed rupee payout.
 */
export function estimateRefundWindow({
  withdrawalDate,
  lastNotifiedAdmissionDate,
  illustrativeFeePaid,
  isCautionDeposit = false,
  hasScholarshipAdjustment = false,
  resolvedProfile,
}) {
  const baseResult = {
    isEstimateOnly: true,
    officiallyConfirmed: false,
    matchedSlab: null,
    daysRelativeToCutoff: null,
    illustrativeAmountEstimate: null,
    warnings: [],
    certaintyState: CERTAINTY_STATES.INDICATIVE_ONLY,
  };

  if (!resolvedProfile) {
    return {
      ...baseResult,
      certaintyState: CERTAINTY_STATES.MISSING_OR_INCOMPLETE,
      warnings: ['Jurisdiction profile is unavailable; refund band cannot be estimated.'],
    };
  }

  if (resolvedProfile.hasMissingSource || !resolvedProfile.slabsConfigured) {
    return {
      ...baseResult,
      certaintyState: CERTAINTY_STATES.MISSING_OR_INCOMPLETE,
      warnings: [
        'Official session-specific refund schedule is missing or incomplete for this jurisdiction. Obtain the signed circular in writing before assuming any refund percentage.',
      ],
    };
  }

  if (resolvedProfile.hasConflictingSource) {
    baseResult.warnings.push(
      'Conflicting regulator/prospectus notices are flagged for this profile. Confirm whether UGC, AICTE, or a state/council notice governs your admission letter.',
    );
    baseResult.certaintyState = CERTAINTY_STATES.CONFLICTING_GUIDANCE;
  } else if (resolvedProfile.hasStaleSource) {
    baseResult.warnings.push(
      'One or more linked official sources are stale and require fresh portal verification.',
    );
    baseResult.certaintyState = CERTAINTY_STATES.NEEDS_VERIFICATION;
  }

  if (isCautionDeposit) {
    baseResult.warnings.push(
      'Caution/security deposit refund is usually assessed separately from tuition withdrawal slabs after hostel/library/lab no-dues clearance.',
    );
    return baseResult;
  }

  if (hasScholarshipAdjustment) {
    baseResult.warnings.push(
      'Scholarship reimbursement/clawback adjustments follow scheme-specific terms (NSP/State DBT) rather than standard withdrawal slabs alone.',
    );
  }

  if (!isValidIsoDate(withdrawalDate) || !isValidIsoDate(lastNotifiedAdmissionDate)) {
    baseResult.warnings.push(
      'Enter both the written withdrawal date and the formally notified last date of admission to view an illustrative timing band.',
    );
    if (baseResult.certaintyState === CERTAINTY_STATES.INDICATIVE_ONLY) {
      baseResult.certaintyState = CERTAINTY_STATES.NEEDS_VERIFICATION;
    }
    return baseResult;
  }

  // Positive => withdrawal AFTER cutoff; negative => withdrawal BEFORE cutoff
  const daysAfterCutoff = diffDaysUtc(lastNotifiedAdmissionDate, withdrawalDate);
  baseResult.daysRelativeToCutoff = daysAfterCutoff;

  let slabId = 'gt_30_after';
  if (daysAfterCutoff <= -15) slabId = 'gte_15_before';
  else if (daysAfterCutoff < 0) slabId = 'lt_15_before';
  else if (daysAfterCutoff <= 15) slabId = 'lte_15_after';
  else if (daysAfterCutoff <= 30) slabId = '16_to_30_after';

  const matchedSlab = resolvedProfile.slabs.find((s) => s.id === slabId) || null;
  baseResult.matchedSlab = matchedSlab;

  const feeNumber =
    illustrativeFeePaid !== '' && illustrativeFeePaid !== null && illustrativeFeePaid !== undefined
      ? Number(illustrativeFeePaid)
      : NaN;
  if (matchedSlab && Number.isFinite(feeNumber) && feeNumber > 0) {
    baseResult.illustrativeAmountEstimate = Math.round((feeNumber * matchedSlab.indicativePercent) / 100);
  }

  return baseResult;
}

export function getChecklistForIssue(issueType) {
  return DOCUMENT_CHECKLIST_BY_ISSUE[issueType] || [];
}

export function computeReadinessBlockers(record, resolvedProfile) {
  const blockers = [];
  if (!record) return blockers;

  if (record.ambiguityHold && record.ambiguityHold.status === AMBIGUITY_STATUSES.OPEN) {
    blockers.push({
      code: 'open_ambiguity_hold',
      severity: 'blocking',
      message: `Active ambiguity hold raised by "${record.ambiguityHold.raisedByRole}": ${record.ambiguityHold.reason}`,
    });
  }

  if (!resolvedProfile || resolvedProfile.hasMissingSource || !resolvedProfile.slabsConfigured) {
    blockers.push({
      code: 'missing_official_source',
      severity: 'blocking',
      message: 'Official session-specific refund schedule is unavailable. Verify directly with the institution/regulator before marking escalation ready.',
    });
  }

  if (resolvedProfile?.hasConflictingSource) {
    blockers.push({
      code: 'conflicting_source',
      severity: 'warning',
      message: 'Conflicting regulator/prospectus notices exist for this profile; include written copy of the governing notice.',
    });
  }

  if (resolvedProfile?.hasStaleSource) {
    blockers.push({
      code: 'stale_source',
      severity: 'warning',
      message: 'Linked official source has exceeded its freshness window and should be re-checked.',
    });
  }

  const checklist = getChecklistForIssue(record.issueType);
  const checkedSet = new Set(record.checkedDocs || []);
  const missingRequired = checklist.filter((item) => item.required && !checkedSet.has(item.id));
  if (missingRequired.length > 0) {
    blockers.push({
      code: 'missing_required_docs',
      severity: 'blocking',
      message: `${missingRequired.length} required evidence item(s) unchecked: ${missingRequired.map((m) => m.label).join('; ')}.`,
    });
  }

  return blockers;
}

export function transitionCaseStage(
  record,
  targetStage,
  actorRole,
  note = '',
  resolvedProfile = null,
  nowIso = new Date().toISOString(),
) {
  const perm = checkRolePermission(actorRole, 'canAdvanceStage');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record };
  }
  if (!isAllowedStageTransition(record.stage, targetStage)) {
    return {
      ok: false,
      error: `Transition from "${record.stage}" to "${targetStage}" is not permitted by the workflow state machine.`,
      record,
    };
  }
  const hasOpenHold = record.ambiguityHold && record.ambiguityHold.status === AMBIGUITY_STATUSES.OPEN;
  if (
    hasOpenHold &&
    ['institution_filing_prep', 'escalation_ready'].includes(targetStage)
  ) {
    return {
      ok: false,
      error: 'Cannot advance to filing prep or escalation ready while an ambiguity hold is open. Resolve the hold with a different reviewer role first.',
      record,
    };
  }

  if (targetStage === 'escalation_ready') {
    const blockers = computeReadinessBlockers(record, resolvedProfile).filter(
      (b) => b.severity === 'blocking',
    );
    if (blockers.length > 0) {
      return {
        ok: false,
        error: `Escalation readiness blocked: ${blockers.map((b) => b.message).join(' ')}`,
        record,
      };
    }
  }

  const sanitizedNote = sanitizeFreeTextInput(note || `Moved stage to ${targetStage}.`, 300);
  if (!sanitizedNote.ok) {
    return { ok: false, error: sanitizedNote.error, record };
  }

  const updated = {
    ...record,
    stage: targetStage,
    officiallyConfirmed: false,
    updatedAt: nowIso.slice(0, 10),
    versionHistory: [
      ...record.versionHistory,
      {
        versionId: makeVersionId(record.versionHistory),
        timestamp: nowIso,
        actorRole,
        action: sanitizedNote.value || `Transitioned stage: ${record.stage} -> ${targetStage}`,
        snapshot: cloneSnapshot({ ...record, stage: targetStage }),
      },
    ],
  };

  return { ok: true, error: '', record: updated, redactedTypes: sanitizedNote.redactedTypes };
}

export function raiseAmbiguityHold(record, reason, actorRole, nowIso = new Date().toISOString()) {
  const perm = checkRolePermission(actorRole, 'canRaiseHold');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record };
  }
  const clean = sanitizeFreeTextInput(reason, 360);
  if (!clean.ok) return { ok: false, error: clean.error, record };
  if (clean.value.length < 8) {
    return { ok: false, error: 'Provide at least 8 characters explaining the rule ambiguity or conflict.', record };
  }
  const nextHold = {
    status: AMBIGUITY_STATUSES.OPEN,
    reason: clean.value,
    raisedByRole: actorRole,
    raisedAt: nowIso,
    resolvedByRole: null,
    resolvedAt: null,
    resolutionNote: '',
  };
  const updated = {
    ...record,
    stage: 'on_hold',
    ambiguityHold: nextHold,
    officiallyConfirmed: false,
    updatedAt: nowIso.slice(0, 10),
    versionHistory: [
      ...record.versionHistory,
      {
        versionId: makeVersionId(record.versionHistory),
        timestamp: nowIso,
        actorRole,
        action: `Raised ambiguity hold: ${clean.value}`,
        snapshot: cloneSnapshot({ ...record, stage: 'on_hold', ambiguityHold: nextHold }),
      },
    ],
  };
  return { ok: true, error: '', record: updated, redactedTypes: clean.redactedTypes };
}

export function resolveAmbiguityHold(
  record,
  resolutionNote,
  actorRole,
  nowIso = new Date().toISOString(),
) {
  const perm = checkRolePermission(actorRole, 'canResolveHold');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record };
  }
  if (!record.ambiguityHold || record.ambiguityHold.status !== AMBIGUITY_STATUSES.OPEN) {
    return { ok: false, error: 'There is no open ambiguity hold to resolve.', record };
  }
  // Separation of duties: the role that raised a hold cannot self-resolve it.
  if (record.ambiguityHold.raisedByRole === actorRole) {
    return {
      ok: false,
      error: `Separation of duties violation: role "${actorRole}" raised this ambiguity hold and cannot resolve it. Switch to a different authorized reviewer role (e.g., Grievance Compliance Reviewer).`,
      record,
    };
  }
  const clean = sanitizeFreeTextInput(resolutionNote, 400);
  if (!clean.ok) return { ok: false, error: clean.error, record };
  if (clean.value.length < 8) {
    return { ok: false, error: 'Resolution note must be at least 8 characters documenting what source/rule was checked.', record };
  }
  const resolvedHold = {
    ...record.ambiguityHold,
    status: AMBIGUITY_STATUSES.RESOLVED,
    resolvedByRole: actorRole,
    resolvedAt: nowIso,
    resolutionNote: clean.value,
  };
  const updated = {
    ...record,
    ambiguityHold: resolvedHold,
    officiallyConfirmed: false,
    updatedAt: nowIso.slice(0, 10),
    versionHistory: [
      ...record.versionHistory,
      {
        versionId: makeVersionId(record.versionHistory),
        timestamp: nowIso,
        actorRole,
        action: `Resolved ambiguity hold: ${clean.value}`,
        snapshot: cloneSnapshot({ ...record, ambiguityHold: resolvedHold }),
      },
    ],
  };
  return { ok: true, error: '', record: updated, redactedTypes: clean.redactedTypes };
}

export function toggleChecklistDoc(record, docId, actorRole, nowIso = new Date().toISOString()) {
  const perm = checkRolePermission(actorRole, 'canUpdateChecklist');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record };
  }
  const set = new Set(record.checkedDocs || []);
  const adding = !set.has(docId);
  if (adding) set.add(docId);
  else set.delete(docId);
  const nextDocs = Array.from(set);
  const updated = {
    ...record,
    checkedDocs: nextDocs,
    officiallyConfirmed: false,
    updatedAt: nowIso.slice(0, 10),
    versionHistory: [
      ...record.versionHistory,
      {
        versionId: makeVersionId(record.versionHistory),
        timestamp: nowIso,
        actorRole,
        action: `${adding ? 'Marked' : 'Unmarked'} evidence item "${docId}"`,
        snapshot: cloneSnapshot({ ...record, checkedDocs: nextDocs }),
      },
    ],
  };
  return { ok: true, error: '', record: updated };
}

export function restoreCaseSnapshotAsDraft(
  record,
  versionId,
  actorRole,
  nowIso = new Date().toISOString(),
) {
  const perm = checkRolePermission(actorRole, 'canRestoreVersion');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record };
  }
  const target = (record.versionHistory || []).find((v) => v.versionId === versionId);
  if (!target || !target.snapshot) {
    return { ok: false, error: `Version "${versionId}" not found.`, record };
  }
  const nextHold = target.snapshot.ambiguityHold
    ? {
        ...target.snapshot.ambiguityHold,
        raisedByRole: target.snapshot.ambiguityHold.raisedByRole || actorRole,
        raisedAt: target.snapshot.ambiguityHold.raisedAt || nowIso,
        resolvedByRole: target.snapshot.ambiguityHold.resolvedByRole || null,
        resolvedAt: target.snapshot.ambiguityHold.resolvedAt || null,
        resolutionNote: target.snapshot.ambiguityHold.resolutionNote || '',
      }
    : null;
  const restored = {
    ...record,
    stage: 'intake_draft',
    checkedDocs: Array.isArray(target.snapshot.checkedDocs) ? [...target.snapshot.checkedDocs] : [],
    ambiguityHold: nextHold,
    notes: target.snapshot.notes || record.notes,
    officiallyConfirmed: false,
    updatedAt: nowIso.slice(0, 10),
    versionHistory: [
      ...record.versionHistory,
      {
        versionId: makeVersionId(record.versionHistory),
        timestamp: nowIso,
        actorRole,
        action: `Restored ${versionId} non-destructively as intake_draft`,
        snapshot: cloneSnapshot({
          stage: 'intake_draft',
          checkedDocs: Array.isArray(target.snapshot.checkedDocs) ? [...target.snapshot.checkedDocs] : [],
          ambiguityHold: nextHold,
          notes: target.snapshot.notes || record.notes,
        }),
      },
    ],
  };
  return { ok: true, error: '', record: restored };
}

export function diffSnapshots(olderSnapshot, newerSnapshot) {
  const diffs = [];
  if (!olderSnapshot || !newerSnapshot) return diffs;
  if (olderSnapshot.stage !== newerSnapshot.stage) {
    diffs.push({ field: 'stage', before: olderSnapshot.stage, after: newerSnapshot.stage });
  }
  const oldDocs = [...(olderSnapshot.checkedDocs || [])].sort().join(', ') || '(none)';
  const newDocs = [...(newerSnapshot.checkedDocs || [])].sort().join(', ') || '(none)';
  if (oldDocs !== newDocs) {
    diffs.push({ field: 'checkedDocs', before: oldDocs, after: newDocs });
  }
  const oldHold = olderSnapshot.ambiguityHold?.status || 'none';
  const newHold = newerSnapshot.ambiguityHold?.status || 'none';
  if (oldHold !== newHold || olderSnapshot.ambiguityHold?.reason !== newerSnapshot.ambiguityHold?.reason) {
    diffs.push({
      field: 'ambiguityHold',
      before: olderSnapshot.ambiguityHold ? `${oldHold}: ${olderSnapshot.ambiguityHold.reason}` : 'none',
      after: newerSnapshot.ambiguityHold ? `${newHold}: ${newerSnapshot.ambiguityHold.reason}` : 'none',
    });
  }
  if ((olderSnapshot.notes || '') !== (newerSnapshot.notes || '')) {
    diffs.push({ field: 'notes', before: olderSnapshot.notes || '(empty)', after: newerSnapshot.notes || '(empty)' });
  }
  return diffs;
}

export function createSafeDraftCase(input, actorRole, nowIso = new Date().toISOString()) {
  const perm = checkRolePermission(actorRole, 'canCreateDraft');
  if (!perm.allowed) {
    return { ok: false, errors: [perm.reason], record: null, redactedTypes: [] };
  }
  const refCheck = validateMaskedCaseRef(input.maskedRef || '');
  const titleClean = sanitizeFreeTextInput(input.title || '', 160);
  const notesClean = sanitizeFreeTextInput(input.notes || '', 600);
  const errors = [];

  if (!refCheck.valid) errors.push(refCheck.reason);
  if (!titleClean.ok) errors.push(titleClean.error);
  else if (titleClean.value.length < 6) errors.push('Title must be at least 6 characters.');
  if (!notesClean.ok) errors.push(notesClean.error);
  if (!JURISDICTION_PROFILES.some((j) => j.id === input.jurisdictionId)) {
    errors.push('Select a valid jurisdiction / regulator profile.');
  }
  if (!ISSUE_TYPE_IDS.includes(input.issueType)) {
    errors.push('Select a valid grievance or refund issue type.');
  }

  const record = {
    id: `case_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    maskedRef: refCheck.valid ? refCheck.normalized : 'HFR-DRAFT-2026-00',
    title: titleClean.value,
    jurisdictionId: input.jurisdictionId,
    issueType: input.issueType,
    stage: 'intake_draft',
    withdrawalDate: input.withdrawalDate || '',
    lastNotifiedAdmissionDate: input.lastNotifiedAdmissionDate || '',
    illustrativeFeePaid:
      input.illustrativeFeePaid !== '' && input.illustrativeFeePaid !== null && input.illustrativeFeePaid !== undefined
        ? Number(input.illustrativeFeePaid)
        : '',
    isCautionDeposit: Boolean(input.isCautionDeposit),
    hasScholarshipAdjustment: Boolean(input.hasScholarshipAdjustment),
    notes: notesClean.value,
    checkedDocs: [],
    ambiguityHold: null,
    officiallyConfirmed: false,
    createdAt: nowIso.slice(0, 10),
    updatedAt: nowIso.slice(0, 10),
    versionHistory: [
      {
        versionId: 'v1',
        timestamp: nowIso,
        actorRole,
        action: 'Created new local privacy-safe planning draft',
        snapshot: {
          stage: 'intake_draft',
          checkedDocs: [],
          ambiguityHold: null,
          notes: notesClean.value,
        },
      },
    ],
  };

  if (errors.length === 0) {
    const schemaCheck = validateCaseRecord(record);
    if (!schemaCheck.valid) errors.push(...schemaCheck.errors);
  }

  const redactedTypes = Array.from(
    new Set([...(titleClean.redactedTypes || []), ...(notesClean.redactedTypes || [])]),
  );

  if (errors.length > 0) {
    return { ok: false, errors, record: null, redactedTypes };
  }
  return { ok: true, errors: [], record, redactedTypes };
}

export function createSafeCommunityReport(input, actorRole, nowIso = new Date().toISOString()) {
  const perm = checkRolePermission(actorRole, 'canSubmitCommunityReport');
  if (!perm.allowed) {
    return { ok: false, errors: [perm.reason], report: null, redactedTypes: [] };
  }
  const summaryClean = sanitizeFreeTextInput(input.summary || '', 400);
  const errors = [];
  if (!summaryClean.ok) errors.push(summaryClean.error);
  else if (summaryClean.value.length < 10) {
    errors.push('Community observation summary must be at least 10 characters.');
  }
  if (!JURISDICTION_PROFILES.some((j) => j.id === input.jurisdictionId)) {
    errors.push('Select a valid jurisdiction profile.');
  }
  if (!COMMUNITY_REPORT_CATEGORY_IDS.includes(input.category)) {
    errors.push('Select a valid community report category.');
  }

  const report = {
    id: `comm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    jurisdictionId: input.jurisdictionId,
    category: input.category,
    summary: summaryClean.value,
    submittedDate: nowIso.slice(0, 10),
    needsVerificationVotes: 1,
    isOfficial: false,
    officiallyConfirmed: false,
    verificationStatus: 'unverified_community_report',
  };

  if (errors.length === 0) {
    const check = validateCommunityReport(report);
    if (!check.valid) errors.push(...check.errors);
  }

  if (errors.length > 0) {
    return { ok: false, errors, report: null, redactedTypes: summaryClean.redactedTypes || [] };
  }
  return { ok: true, errors: [], report, redactedTypes: summaryClean.redactedTypes || [] };
}

export function flagCommunityReportNeedsVerification(reports, reportId) {
  return (reports || []).map((r) =>
    r.id === reportId
      ? {
          ...r,
          needsVerificationVotes: (Number(r.needsVerificationVotes) || 0) + 1,
          isOfficial: false,
          officiallyConfirmed: false,
          verificationStatus: 'unverified_community_report',
        }
      : r,
  );
}

export function saveJurisdictionOverride(overrides, input, actorRole, nowIso = new Date().toISOString()) {
  const perm = checkRolePermission(actorRole, 'canManageOverrides');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, overrides };
  }
  const deadlineClean = sanitizeFreeTextInput(input.customDeadlineNote || '', 300);
  const authorityClean = sanitizeFreeTextInput(input.customAuthorityNote || '', 300);
  if (!deadlineClean.ok) return { ok: false, error: deadlineClean.error, overrides };
  if (!authorityClean.ok) return { ok: false, error: authorityClean.error, overrides };

  const entry = {
    jurisdictionId: input.jurisdictionId,
    customDeadlineNote: deadlineClean.value,
    customAuthorityNote: authorityClean.value,
    verifiedLastCheckedDate: input.verifiedLastCheckedDate || '',
    updatedByRole: actorRole,
    updatedAt: nowIso,
  };
  const check = validateJurisdictionOverride(entry);
  if (!check.valid) {
    return { ok: false, error: check.errors.join(' '), overrides };
  }
  return {
    ok: true,
    error: '',
    overrides: {
      ...(overrides || {}),
      [entry.jurisdictionId]: entry,
    },
  };
}

export function revertJurisdictionOverride(overrides, jurisdictionId, actorRole) {
  const perm = checkRolePermission(actorRole, 'canManageOverrides');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, overrides };
  }
  const next = { ...(overrides || {}) };
  delete next[jurisdictionId];
  return { ok: true, error: '', overrides: next };
}

export function filterCases(
  cases,
  filters = {},
  overrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const query = (filters.query || '').trim().toLowerCase();
  return (cases || []).filter((record) => {
    const resolved = resolveJurisdictionProfile(record.jurisdictionId, overrides, referenceDate);
    const certainty = deriveCertaintyState(record, resolved);
    if (filters.jurisdictionId && filters.jurisdictionId !== 'all' && record.jurisdictionId !== filters.jurisdictionId) {
      return false;
    }
    if (filters.issueType && filters.issueType !== 'all' && record.issueType !== filters.issueType) {
      return false;
    }
    if (filters.certaintyState && filters.certaintyState !== 'all' && certainty !== filters.certaintyState) {
      return false;
    }
    if (filters.stage && filters.stage !== 'all' && record.stage !== filters.stage) {
      return false;
    }
    if (query) {
      const hay = `${record.maskedRef} ${record.title} ${record.notes} ${resolved?.name || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function computeSummaryMetrics(
  cases,
  communityReports,
  overrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  let openHolds = 0;
  let uncertainCases = 0;
  let escalationReadyCount = 0;
  for (const c of cases || []) {
    const resolved = resolveJurisdictionProfile(c.jurisdictionId, overrides, referenceDate);
    const certainty = deriveCertaintyState(c, resolved);
    if (c.ambiguityHold?.status === AMBIGUITY_STATUSES.OPEN) openHolds += 1;
    if (certainty !== CERTAINTY_STATES.INDICATIVE_ONLY) uncertainCases += 1;
    if (c.stage === 'escalation_ready') escalationReadyCount += 1;
  }
  const staleOrFlaggedSources = OFFICIAL_SOURCES.filter((src) => {
    const f = evaluateSourceFreshness(src, referenceDate);
    return f.freshnessState !== FRESHNESS_STATES.CURRENT;
  }).length;

  return {
    totalCases: (cases || []).length,
    openHolds,
    uncertainCases,
    escalationReadyCount,
    staleOrFlaggedSources,
    unverifiedCommunityCount: (communityReports || []).length,
  };
}

export function buildSafeJsonExport(state, overrides = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      exportedAt: referenceDate,
      tool: 'Higher Education Fee Refund & Institutional Grievance Pathway (#7497)',
      informationalOnly: true,
      officiallyConfirmed: false,
      cases: (state.cases || []).map((c) => {
        const resolved = resolveJurisdictionProfile(c.jurisdictionId, overrides, referenceDate);
        return {
          ...c,
          officiallyConfirmed: false,
          derivedCertaintyState: deriveCertaintyState(c, resolved),
        };
      }),
      overrides,
      unverifiedCommunityReports: (state.communityReports || []).map((r) => ({
        ...r,
        isOfficial: false,
        officiallyConfirmed: false,
        verificationStatus: 'unverified_community_report',
      })),
    },
    null,
    2,
  );
}

export function buildSafeCsvExport(cases, overrides = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const headers = [
    'MaskedRef',
    'Title',
    'Jurisdiction',
    'IssueType',
    'Stage',
    'CertaintyState',
    'OpenHold',
    'OfficiallyConfirmed',
    'UpdatedAt',
  ];
  const rows = (cases || []).map((c) => {
    const resolved = resolveJurisdictionProfile(c.jurisdictionId, overrides, referenceDate);
    return [
      c.maskedRef,
      c.title,
      resolved?.name || c.jurisdictionId,
      c.issueType,
      c.stage,
      deriveCertaintyState(c, resolved),
      c.ambiguityHold?.status === AMBIGUITY_STATUSES.OPEN ? 'YES' : 'NO',
      'false',
      c.updatedAt,
    ]
      .map(neutralizeCsvCell)
      .join(',');
  });
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

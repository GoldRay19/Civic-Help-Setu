/**
 * @file engine.js
 * @description Pure deterministic workflow engine for Government Recruitment Exam
 * Accessibility Accommodation Workflow (Issue #7499).
 *
 * Covers:
 * - Official source freshness & HTTPS provenance evaluation
 * - Jurisdiction-specific configuration resolution with safe overrides
 * - Uncertainty derivation & reviewer ambiguity handling
 * - RBAC + separation-of-duties (SoD) guardrails
 * - Workflow stage transition validation & immutable version history
 * - Field-level diffing & non-destructive rollback drafts
 * - Privacy-enforcing intake creation & safe JSON/CSV exports
 */

import {
  ACCOMMODATION_CATEGORY_MAP,
  CATALOG_METADATA,
  JURISDICTION_PROFILES,
  JURISDICTION_PROFILE_MAP,
  OFFICIAL_SOURCE_MAP,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveContent,
  safeHttpsOfficialUrl,
  sanitizePlainLine,
  validateMaskedCaseRef,
  containsCredentialOrCertificatePrompt,
} from './privacy.js';
import {
  AMBIGUITY_TYPE_IDS,
  DEFAULT_REFERENCE_DATE,
  RECORD_PROVENANCE_TYPES,
  STAGE_TRANSITIONS,
  USER_ROLE_MAP,
  WORKFLOW_STAGE_MAP,
  diffDaysBetweenIso,
  isValidIsoDate,
  validateAccommodationCaseSchema,
  validateJurisdictionConfigOverride,
} from './schema.js';

function nowTimestamp(referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  return `${safeDate}T12:00:00.000Z`;
}

function makeSnapshot(record) {
  const openAmbiguities = Array.isArray(record.ambiguities)
    ? record.ambiguities.filter((a) => a.status === 'open').length
    : 0;
  return {
    stageId: record.stageId,
    jurisdictionId: record.jurisdictionId,
    accommodationCategoryIds: [...(record.accommodationCategoryIds || [])],
    openAmbiguities,
    sourceIds: [...(record.sourceIds || [])],
    centreAccessibilityNote: record.centreAccessibilityNote || '',
  };
}

/**
 * Evaluates a single official source's freshness, URL safety, and conflict status.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  overrideWindowDays = null,
) {
  if (!source || typeof source !== 'object') {
    return {
      sourceId: 'unknown',
      title: 'Unknown Source',
      freshness: 'unverified',
      daysSinceChecked: null,
      windowDays: 60,
      safeUrl: null,
      isActionable: false,
      label: 'Unverified Source',
      note: 'Source metadata missing or unreadable.',
    };
  }

  const safeUrl = safeHttpsOfficialUrl(source.url);
  const windowDays =
    Number.isInteger(overrideWindowDays) && overrideWindowDays >= 15
      ? overrideWindowDays
      : source.freshnessWindowDays || 60;
  const daysSinceChecked = diffDaysBetweenIso(source.checkedDate, referenceDate);

  if (!safeUrl) {
    return {
      sourceId: source.id,
      title: source.title,
      freshness: 'unverified',
      daysSinceChecked,
      windowDays,
      safeUrl: null,
      isActionable: false,
      label: 'Blocked / Unverified URL',
      note: 'Source URL failed the HTTPS official-government allowlist check.',
    };
  }

  if (source.supersededBy) {
    return {
      sourceId: source.id,
      title: source.title,
      freshness: 'superseded',
      daysSinceChecked,
      windowDays,
      safeUrl,
      isActionable: false,
      label: 'Superseded Circular',
      note: source.statusNote || `Superseded by ${source.supersededBy}.`,
      supersededBy: source.supersededBy,
    };
  }

  if (source.isConflicting) {
    return {
      sourceId: source.id,
      title: source.title,
      freshness: 'conflicting',
      daysSinceChecked,
      windowDays,
      safeUrl,
      isActionable: true,
      label: 'Conflicting Guidance',
      note: source.statusNote || 'Conflicts with baseline guidelines; reviewer verification required.',
    };
  }

  if (daysSinceChecked === null || daysSinceChecked < 0) {
    return {
      sourceId: source.id,
      title: source.title,
      freshness: 'unverified',
      daysSinceChecked,
      windowDays,
      safeUrl,
      isActionable: false,
      label: 'Check Date Invalid',
      note: 'Verification date is missing or in the future relative to reference date.',
    };
  }

  if (daysSinceChecked > windowDays) {
    return {
      sourceId: source.id,
      title: source.title,
      freshness: 'stale',
      daysSinceChecked,
      windowDays,
      safeUrl,
      isActionable: true,
      label: `Stale (${daysSinceChecked}d)`,
      note: source.statusNote || 'Past configured review window; re-check official portal.',
    };
  }

  if (daysSinceChecked > Math.round(windowDays * 0.7)) {
    return {
      sourceId: source.id,
      title: source.title,
      freshness: 'aging',
      daysSinceChecked,
      windowDays,
      safeUrl,
      isActionable: true,
      label: `Aging (${daysSinceChecked}d)`,
      note: source.statusNote || 'Approaching verification review window.',
    };
  }

  return {
    sourceId: source.id,
    title: source.title,
    freshness: 'current',
    daysSinceChecked,
    windowDays,
    safeUrl,
    isActionable: true,
    label: `Current (${daysSinceChecked}d)`,
    note: source.statusNote || 'Within configured verification window.',
  };
}

/**
 * Resolves a jurisdiction profile with any validated local configuration override.
 */
export function resolveJurisdictionConfig(
  jurisdictionId,
  configOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const base = JURISDICTION_PROFILE_MAP[jurisdictionId] || JURISDICTION_PROFILES[0];
  const rawOverride = configOverrides && configOverrides[base.id];
  const overrideCheck = rawOverride
    ? validateJurisdictionConfigOverride({ ...rawOverride, jurisdictionId: base.id })
    : { valid: false, errors: [] };
  const validOverride = overrideCheck.valid ? rawOverride : null;

  const freshnessWindowDays =
    validOverride?.freshnessWindowDays ?? base.freshnessWindowDays;
  const advanceNoticeDays =
    validOverride?.advanceNoticeDays ?? base.advanceNoticeDays;
  const evaluatedSources = base.defaultSourceIds
    .map((id) => OFFICIAL_SOURCE_MAP[id])
    .filter(Boolean)
    .map((source) =>
      evaluateSourceFreshness(
        validOverride?.customVerifiedDate
          ? { ...source, checkedDate: validOverride.customVerifiedDate }
          : source,
        referenceDate,
        freshnessWindowDays,
      ),
    );

  const staleCount = evaluatedSources.filter((s) => s.freshness === 'stale').length;
  const conflictCount = evaluatedSources.filter((s) => s.freshness === 'conflicting').length;

  return {
    ...base,
    freshnessWindowDays,
    advanceNoticeDays,
    localNote: validOverride?.localNote
      ? redactSensitiveContent(sanitizePlainLine(validOverride.localNote, 240)).sanitized
      : '',
    customVerifiedDate: validOverride?.customVerifiedDate || '',
    hasOverride: Boolean(validOverride),
    evaluatedSources,
    staleCount,
    conflictCount,
    configStatus:
      conflictCount > 0
        ? 'conflicting'
        : staleCount > 0 || !base.isComplete
          ? 'needs_review'
          : 'ready',
  };
}

/**
 * Derives explicit uncertainty state and reasons for a workflow case.
 */
export function deriveCaseUncertainty(
  record,
  referenceDate = DEFAULT_REFERENCE_DATE,
  configOverrides = {},
) {
  if (!record || typeof record !== 'object') {
    return {
      state: 'manual_verification_required',
      label: 'Manual Verification Required',
      reasons: ['Case data is missing or invalid.'],
      openAmbiguitiesCount: 0,
      staleSourcesCount: 0,
      conflictingSourcesCount: 0,
      supersededSourcesCount: 0,
    };
  }

  const config = resolveJurisdictionConfig(
    record.jurisdictionId,
    configOverrides,
    referenceDate,
  );
  const sources = (record.sourceIds || [])
    .map((id) => OFFICIAL_SOURCE_MAP[id])
    .filter(Boolean)
    .map((src) => evaluateSourceFreshness(src, referenceDate, config.freshnessWindowDays));

  const openAmbiguities = (record.ambiguities || []).filter((a) => a.status === 'open');
  const conflictingSources = sources.filter((s) => s.freshness === 'conflicting');
  const supersededSources = sources.filter((s) => s.freshness === 'superseded');
  const staleSources = sources.filter((s) => s.freshness === 'stale');
  const unverifiedSources = sources.filter((s) => s.freshness === 'unverified');

  const reasons = [];
  if (conflictingSources.length > 0) {
    reasons.push(
      `${conflictingSources.length} cited source(s) contain conflicting guidance requiring reviewer reconciliation.`,
    );
  }
  if (supersededSources.length > 0) {
    reasons.push(
      `${supersededSources.length} superseded circular(s) remain cited and should be replaced or marked historical.`,
    );
  }
  if (openAmbiguities.length > 0) {
    reasons.push(`${openAmbiguities.length} unresolved ambiguity item(s) remain open.`);
  }
  if (staleSources.length > 0) {
    reasons.push(
      `${staleSources.length} official source(s) exceeded the ${config.freshnessWindowDays}-day check window.`,
    );
  }
  if (unverifiedSources.length > 0 || sources.length === 0) {
    reasons.push('At least one official source link is unverified or missing.');
  }
  if (!config.isComplete) {
    reasons.push(`Jurisdiction profile (${config.label}) has incomplete local disclosures.`);
  }

  if (conflictingSources.length > 0 || supersededSources.length > 0) {
    return {
      state: 'conflicting_circulars',
      label: 'Conflicting / Superseded Circulars',
      reasons,
      openAmbiguitiesCount: openAmbiguities.length,
      staleSourcesCount: staleSources.length,
      conflictingSourcesCount: conflictingSources.length,
      supersededSourcesCount: supersededSources.length,
    };
  }

  if (openAmbiguities.length > 0 || unverifiedSources.length > 0 || sources.length === 0) {
    return {
      state: 'manual_verification_required',
      label: 'Manual Verification Required',
      reasons,
      openAmbiguitiesCount: openAmbiguities.length,
      staleSourcesCount: staleSources.length,
      conflictingSourcesCount: conflictingSources.length,
      supersededSourcesCount: supersededSources.length,
    };
  }

  if (staleSources.length > 0) {
    return {
      state: 'needs_source_recheck',
      label: 'Needs Source Re-Check',
      reasons,
      openAmbiguitiesCount: openAmbiguities.length,
      staleSourcesCount: staleSources.length,
      conflictingSourcesCount: conflictingSources.length,
      supersededSourcesCount: supersededSources.length,
    };
  }

  if (!config.isComplete) {
    return {
      state: 'partial_local_gap',
      label: 'Partial Local Gap',
      reasons,
      openAmbiguitiesCount: openAmbiguities.length,
      staleSourcesCount: staleSources.length,
      conflictingSourcesCount: conflictingSources.length,
      supersededSourcesCount: supersededSources.length,
    };
  }

  return {
    state: 'verified_aligned',
    label: 'Aligned With Checked Sources',
    reasons: ['All cited sources are within the check window with no open ambiguity flags.'],
    openAmbiguitiesCount: 0,
    staleSourcesCount: 0,
    conflictingSourcesCount: 0,
    supersededSourcesCount: 0,
  };
}

/**
 * Checks whether a role is permitted to perform a governance action.
 * Never permits `issueOfficialDecision`.
 */
export function checkRolePermission(roleId, permissionKey) {
  const role = USER_ROLE_MAP[roleId];
  if (!role) return { allowed: false, reason: `Unknown role: ${String(roleId)}.` };
  if (permissionKey === 'canIssueOfficialDecision') {
    return {
      allowed: false,
      reason:
        'Official accommodation approvals or rejections cannot be issued inside Civic Help Setu.',
    };
  }
  if (!role[permissionKey]) {
    return {
      allowed: false,
      reason: `${role.label} does not have permission for this workflow action.`,
    };
  }
  return { allowed: true, reason: '' };
}

/**
 * Evaluates readiness and blockers for moving a case to targetStageId.
 */
export function evaluateTransitionReadiness(
  record,
  targetStageId,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
  configOverrides = {},
) {
  const blockers = [];
  const warnings = [];

  if (!record || !WORKFLOW_STAGE_MAP[record.stageId]) {
    return { allowed: false, blockers: ['Invalid source case record.'], warnings };
  }
  if (!WORKFLOW_STAGE_MAP[targetStageId]) {
    return { allowed: false, blockers: [`Unknown target stage: ${String(targetStageId)}.`], warnings };
  }
  if (record.stageId === targetStageId) {
    return { allowed: false, blockers: ['Case is already in the selected stage.'], warnings };
  }

  const allowedTargets = STAGE_TRANSITIONS[record.stageId] || [];
  if (!allowedTargets.includes(targetStageId)) {
    blockers.push(
      `Direct move from ${WORKFLOW_STAGE_MAP[record.stageId].label} to ${WORKFLOW_STAGE_MAP[targetStageId].label} is not permitted.`,
    );
  }

  const role = USER_ROLE_MAP[actorRole];
  if (!role) {
    blockers.push(`Unknown actor role: ${String(actorRole)}.`);
    return { allowed: false, blockers, warnings };
  }

  // Stage-specific RBAC checks
  if (targetStageId === 'source_verification' && record.stageId === 'intake_draft') {
    if (!role.canCreateDraft && !role.canVerifySources) {
      blockers.push(`${role.label} cannot submit a draft for source verification.`);
    }
  } else if (targetStageId === 'authority_mapping') {
    if (!role.canVerifySources && !role.canMapJurisdiction) {
      blockers.push('Only Policy & Source Verifier or Support Coordinator can advance to Authority Mapping.');
    }
  } else if (targetStageId === 'accessibility_review') {
    if (!role.canMapJurisdiction && !role.canReviewAccessibility) {
      blockers.push('Only Support Coordinator or Accessibility Reviewer can advance to Compliance Review.');
    }
  } else if (targetStageId === 'readiness_compiled') {
    if (!role.canReviewAccessibility && !role.canPrepareEscalation) {
      blockers.push('Accessibility & Compliance Reviewer (or Grievance Reviewer returning from escalation) must compile readiness.');
    }
  } else if (targetStageId === 'grievance_prepared') {
    if (!role.canPrepareEscalation) {
      blockers.push(`${role.label} cannot prepare grievance/escalation pathways.`);
    }
  } else if (targetStageId === 'ambiguity_hold') {
    if (!role.canFlagAmbiguity) {
      blockers.push(`${role.label} cannot place a case on ambiguity hold.`);
    }
  }

  // Content & uncertainty guardrails
  const uncertainty = deriveCaseUncertainty(record, referenceDate, configOverrides);

  if (targetStageId === 'readiness_compiled') {
    if (uncertainty.openAmbiguitiesCount > 0) {
      blockers.push(
        `Resolve or escalate ${uncertainty.openAmbiguitiesCount} open ambiguity item(s) before compiling the readiness pack.`,
      );
    }
    if (uncertainty.supersededSourcesCount > 0) {
      blockers.push('Remove or mark superseded circular references before compiling readiness.');
    }
    if (uncertainty.conflictingSourcesCount > 0) {
      warnings.push('Conflicting official source remains cited; readiness pack will carry a high-visibility uncertainty banner.');
    }
    if (uncertainty.staleSourcesCount > 0) {
      warnings.push('One or more official sources are past the check window; remind the candidate to re-verify on the portal.');
    }
  }

  if (targetStageId === 'authority_mapping' && (!record.sourceIds || record.sourceIds.length === 0)) {
    blockers.push('Attach at least one allowlisted official source before mapping authority.');
  }

  if (record.examDate && isValidIsoDate(record.examDate)) {
    const config = resolveJurisdictionConfig(record.jurisdictionId, configOverrides, referenceDate);
    const daysLeft = diffDaysBetweenIso(referenceDate, record.examDate);
    if (daysLeft !== null && daysLeft < config.advanceNoticeDays && daysLeft >= 0) {
      warnings.push(
        `Exam date is ${daysLeft} day(s) away — below the configured ${config.advanceNoticeDays}-day advance notice guide.`,
      );
    }
  }

  return {
    allowed: blockers.length === 0,
    blockers,
    warnings,
  };
}

/**
 * Applies a validated workflow stage transition immutably and records a new version snapshot.
 */
export function applyStageTransition(
  record,
  targetStageId,
  actorRole,
  note = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
  configOverrides = {},
) {
  const readiness = evaluateTransitionReadiness(
    record,
    targetStageId,
    actorRole,
    referenceDate,
    configOverrides,
  );
  if (!readiness.allowed) {
    return {
      ok: false,
      record,
      error: readiness.blockers.join(' '),
      readiness,
    };
  }

  const cleanedNote = redactSensitiveContent(sanitizePlainLine(note, 280)).sanitized;
  const nextVersion =
    Math.max(0, ...(record.history || []).map((h) => h.version || 0)) + 1;
  const updated = {
    ...record,
    stageId: targetStageId,
    updatedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    officiallyConfirmed: false,
    history: [
      ...record.history,
      {
        version: nextVersion,
        timestamp: nowTimestamp(referenceDate),
        actorRole,
        action: targetStageId === 'ambiguity_hold' ? 'ambiguity_hold' : 'stage_transition',
        summary:
          cleanedNote ||
          `Moved from ${WORKFLOW_STAGE_MAP[record.stageId].label} to ${WORKFLOW_STAGE_MAP[targetStageId].label}.`,
        snapshot: makeSnapshot({ ...record, stageId: targetStageId }),
      },
    ],
  };

  return { ok: true, record: updated, error: '', readiness };
}

/**
 * Logs a new ambiguity flag on a case and optionally places it on ambiguity_hold.
 */
export function flagAmbiguity(
  record,
  { type, summary, holdCase = true },
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canFlagAmbiguity');
  if (!perm.allowed) return { ok: false, record, error: perm.reason };
  if (!AMBIGUITY_TYPE_IDS.includes(type)) {
    return { ok: false, record, error: 'Choose a valid ambiguity type.' };
  }
  if (containsCredentialOrCertificatePrompt(summary)) {
    return {
      ok: false,
      record,
      error: 'Do not request passwords, OTPs, or medical certificate uploads in ambiguity notes.',
    };
  }
  const cleanSummary = redactSensitiveContent(sanitizePlainLine(summary, 280));
  if (cleanSummary.sanitized.length < 8) {
    return { ok: false, record, error: 'Ambiguity summary must be at least 8 characters.' };
  }

  const ambId = `amb-${record.id}-${(record.ambiguities?.length || 0) + 1}`;
  const newItem = {
    id: ambId,
    type,
    status: 'open',
    summary: cleanSummary.sanitized,
    raisedByRole: actorRole,
    raisedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    resolutionNote: '',
    resolvedByRole: null,
    resolvedAt: null,
  };

  const canHold =
    holdCase && (STAGE_TRANSITIONS[record.stageId] || []).includes('ambiguity_hold');
  const nextStageId = canHold ? 'ambiguity_hold' : record.stageId;
  const nextVersion =
    Math.max(0, ...(record.history || []).map((h) => h.version || 0)) + 1;

  const updatedAmbiguities = [...(record.ambiguities || []), newItem];
  const updated = {
    ...record,
    stageId: nextStageId,
    updatedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    ambiguities: updatedAmbiguities,
    officiallyConfirmed: false,
    history: [
      ...record.history,
      {
        version: nextVersion,
        timestamp: nowTimestamp(referenceDate),
        actorRole,
        action: 'flag_ambiguity',
        summary: `Flagged ${type}${cleanSummary.redactedCount > 0 ? ' (sensitive details redacted)' : ''}: ${cleanSummary.sanitized}`,
        snapshot: makeSnapshot({
          ...record,
          stageId: nextStageId,
          ambiguities: updatedAmbiguities,
        }),
      },
    ],
  };

  return {
    ok: true,
    record: updated,
    ambiguity: newItem,
    redactedCount: cleanSummary.redactedCount,
    error: '',
  };
}

/**
 * Resolves or escalates an open ambiguity item with separation-of-duties (SoD) enforcement.
 */
export function resolveAmbiguity(
  record,
  ambiguityId,
  { resolutionStatus = 'resolved', resolutionNote = '' },
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canResolveAmbiguity');
  if (!perm.allowed) return { ok: false, record, error: perm.reason };
  if (!['resolved', 'escalated'].includes(resolutionStatus)) {
    return { ok: false, record, error: 'Resolution status must be resolved or escalated.' };
  }

  const target = (record.ambiguities || []).find((a) => a.id === ambiguityId);
  if (!target) return { ok: false, record, error: 'Ambiguity item not found.' };
  if (target.status !== 'open') {
    return { ok: false, record, error: 'Only open ambiguity items can be resolved or escalated.' };
  }

  // Separation of duties: the same role that raised the ambiguity cannot unilaterally resolve it.
  if (target.raisedByRole === actorRole) {
    return {
      ok: false,
      record,
      error:
        'Separation of duties: switch to a different reviewer role than the one that raised this ambiguity.',
    };
  }

  const cleaned = redactSensitiveContent(sanitizePlainLine(resolutionNote, 320));
  if (cleaned.sanitized.length < 8) {
    return { ok: false, record, error: 'Enter a clear resolution rationale (at least 8 characters).' };
  }

  const updatedAmbiguities = record.ambiguities.map((a) =>
    a.id === ambiguityId
      ? {
          ...a,
          status: resolutionStatus,
          resolutionNote: cleaned.sanitized,
          resolvedByRole: actorRole,
          resolvedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
        }
      : a,
  );

  const nextVersion =
    Math.max(0, ...(record.history || []).map((h) => h.version || 0)) + 1;
  const updated = {
    ...record,
    updatedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    ambiguities: updatedAmbiguities,
    officiallyConfirmed: false,
    history: [
      ...record.history,
      {
        version: nextVersion,
        timestamp: nowTimestamp(referenceDate),
        actorRole,
        action: resolutionStatus === 'escalated' ? 'escalate_ambiguity' : 'resolve_ambiguity',
        summary: `${resolutionStatus === 'escalated' ? 'Escalated' : 'Resolved'} ambiguity ${ambiguityId}: ${cleaned.sanitized}`,
        snapshot: makeSnapshot({ ...record, ambiguities: updatedAmbiguities }),
      },
    ],
  };

  return {
    ok: true,
    record: updated,
    redactedCount: cleaned.redactedCount,
    error: '',
  };
}

/**
 * Computes field-level differences between two version snapshots of a case.
 */
export function buildVersionDiff(record, fromVersion, toVersion) {
  const history = record?.history || [];
  const fromEntry = history.find((h) => h.version === Number(fromVersion));
  const toEntry = history.find((h) => h.version === Number(toVersion));
  if (!fromEntry || !toEntry) {
    return { ok: false, changes: [], error: 'Selected version snapshots could not be found.' };
  }

  const keys = [
    'stageId',
    'jurisdictionId',
    'openAmbiguities',
    'accommodationCategoryIds',
    'sourceIds',
    'centreAccessibilityNote',
  ];
  const changes = [];

  for (const key of keys) {
    const beforeVal = fromEntry.snapshot?.[key];
    const afterVal = toEntry.snapshot?.[key];
    const beforeStr = Array.isArray(beforeVal) ? beforeVal.join(', ') : String(beforeVal ?? '—');
    const afterStr = Array.isArray(afterVal) ? afterVal.join(', ') : String(afterVal ?? '—');
    if (beforeStr !== afterStr) {
      changes.push({ field: key, before: beforeStr, after: afterStr });
    }
  }

  return { ok: true, fromVersion: fromEntry.version, toVersion: toEntry.version, changes, error: '' };
}

/**
 * Non-destructive rollback draft: appends a new version restoring snapshot fields
 * while preserving the complete prior audit trail.
 */
export function createRollbackDraft(
  record,
  targetVersion,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const role = USER_ROLE_MAP[actorRole];
  if (!role || (!role.canVerifySources && !role.canReviewAccessibility && !role.canEditDraft)) {
    return {
      ok: false,
      record,
      error: 'Selected role cannot create a rollback draft.',
    };
  }
  const targetEntry = (record.history || []).find((h) => h.version === Number(targetVersion));
  if (!targetEntry || !targetEntry.snapshot) {
    return { ok: false, record, error: 'Target snapshot version not found.' };
  }

  const nextVersion =
    Math.max(0, ...(record.history || []).map((h) => h.version || 0)) + 1;
  const restoredStage = WORKFLOW_STAGE_MAP[targetEntry.snapshot.stageId]
    ? targetEntry.snapshot.stageId
    : record.stageId;
  const restoredCategories =
    Array.isArray(targetEntry.snapshot.accommodationCategoryIds) &&
    targetEntry.snapshot.accommodationCategoryIds.length > 0
      ? targetEntry.snapshot.accommodationCategoryIds.filter((id) => ACCOMMODATION_CATEGORY_MAP[id])
      : record.accommodationCategoryIds;

  const updated = {
    ...record,
    stageId: restoredStage,
    accommodationCategoryIds: restoredCategories.length > 0 ? restoredCategories : record.accommodationCategoryIds,
    updatedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    officiallyConfirmed: false,
    history: [
      ...record.history,
      {
        version: nextVersion,
        timestamp: nowTimestamp(referenceDate),
        actorRole,
        action: 'rollback_draft',
        summary: `Created non-destructive rollback draft from v${targetEntry.version} (prior history preserved).`,
        snapshot: makeSnapshot({
          ...record,
          stageId: restoredStage,
          accommodationCategoryIds:
            restoredCategories.length > 0 ? restoredCategories : record.accommodationCategoryIds,
        }),
      },
    ],
  };

  return { ok: true, record: updated, error: '' };
}

/**
 * Privacy-enforcing intake builder for a new non-medical case record.
 */
export function createAccommodationCase(
  input,
  actorRole = 'candidate_preparer',
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canCreateDraft');
  if (!perm.allowed) {
    return { ok: false, record: null, redactedFindings: [], error: perm.reason };
  }

  const refCheck = validateMaskedCaseRef(input?.maskedCaseRef);
  if (!refCheck.valid) {
    return { ok: false, record: null, redactedFindings: [], error: refCheck.error };
  }

  const rawTitle = sanitizePlainLine(input?.examTitle, 140);
  const rawSummary = sanitizePlainLine(input?.functionalSummary, 400);
  const rawVenue = sanitizePlainLine(input?.centreAccessibilityNote, 260);

  if (
    containsCredentialOrCertificatePrompt(rawTitle) ||
    containsCredentialOrCertificatePrompt(rawSummary) ||
    containsCredentialOrCertificatePrompt(rawVenue)
  ) {
    return {
      ok: false,
      record: null,
      redactedFindings: [],
      error:
        'Credential or medical certificate requests are blocked. Describe only non-medical functional accommodations.',
    };
  }

  const redTitle = redactSensitiveContent(rawTitle);
  const redSummary = redactSensitiveContent(rawSummary);
  const redVenue = redactSensitiveContent(rawVenue);
  const redactedFindings = [
    ...redTitle.findings,
    ...redSummary.findings,
    ...redVenue.findings,
  ];
  const redactedCount =
    redTitle.redactedCount + redSummary.redactedCount + redVenue.redactedCount;

  if (redTitle.sanitized.length < 4) {
    return {
      ok: false,
      record: null,
      redactedFindings,
      error: 'Enter an exam title or short label (at least 4 characters).',
    };
  }

  const jurisdiction = JURISDICTION_PROFILE_MAP[input?.jurisdictionId];
  if (!jurisdiction) {
    return {
      ok: false,
      record: null,
      redactedFindings,
      error: 'Select a valid jurisdiction configuration profile.',
    };
  }

  const categories = Array.isArray(input?.accommodationCategoryIds)
    ? [...new Set(input.accommodationCategoryIds.filter((id) => ACCOMMODATION_CATEGORY_MAP[id]))]
    : [];
  if (categories.length === 0) {
    return {
      ok: false,
      record: null,
      redactedFindings,
      error: 'Select at least one non-medical functional accommodation category.',
    };
  }

  const examDate = sanitizePlainLine(input?.examDate, 10);
  if (examDate && !isValidIsoDate(examDate)) {
    return {
      ok: false,
      record: null,
      redactedFindings,
      error: 'Exam date must be a valid YYYY-MM-DD date or left blank.',
    };
  }

  const createdAt = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const id = `case-${refCheck.value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
  const record = {
    id,
    maskedCaseRef: refCheck.value,
    examTitle: redTitle.sanitized,
    jurisdictionId: jurisdiction.id,
    authorityTier: jurisdiction.authorityTier,
    stageId: 'intake_draft',
    accommodationCategoryIds: categories,
    functionalSummary: redSummary.sanitized,
    centreAccessibilityNote: redVenue.sanitized,
    sourceIds: jurisdiction.defaultSourceIds.slice(0, 3),
    examDate: examDate || '',
    createdByRole: actorRole,
    createdAt,
    updatedAt: createdAt,
    provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
    ambiguities: [],
    history: [
      {
        version: 1,
        timestamp: nowTimestamp(createdAt),
        actorRole,
        action: 'create_draft',
        summary: `Created local non-medical draft${redactedCount > 0 ? ` (${redactedCount} sensitive token(s) auto-redacted)` : ''}.`,
        snapshot: {
          stageId: 'intake_draft',
          jurisdictionId: jurisdiction.id,
          accommodationCategoryIds: [...categories],
          openAmbiguities: 0,
          sourceIds: jurisdiction.defaultSourceIds.slice(0, 3),
          centreAccessibilityNote: redVenue.sanitized,
        },
      },
    ],
  };

  const schemaCheck = validateAccommodationCaseSchema(record);
  if (!schemaCheck.valid) {
    return {
      ok: false,
      record: null,
      redactedFindings,
      error: schemaCheck.errors.join(' '),
    };
  }

  return { ok: true, record, redactedCount, redactedFindings, error: '' };
}

/**
 * Generates a privacy-safe JSON export with explicit informational-only metadata.
 */
export function buildSafeExportPayload(
  cases,
  configOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  return {
    exportType: 'informational_preparation_pack',
    officiallyConfirmed: false,
    catalogVersion: CATALOG_METADATA.catalogVersion,
    exportedForReferenceDate: referenceDate,
    privacyNotice:
      'Contains masked references and functional categories only. Do not treat as an official submission or decision.',
    cases: (cases || []).map((record) => {
      const uncertainty = deriveCaseUncertainty(record, referenceDate, configOverrides);
      return {
        maskedCaseRef: record.maskedCaseRef,
        examTitle: redactSensitiveContent(record.examTitle).sanitized,
        jurisdictionId: record.jurisdictionId,
        authorityTier: record.authorityTier,
        stageId: record.stageId,
        uncertaintyState: uncertainty.state,
        openAmbiguities: uncertainty.openAmbiguitiesCount,
        accommodationCategoryIds: [...(record.accommodationCategoryIds || [])],
        sourceIds: [...(record.sourceIds || [])],
        examDate: record.examDate || '',
        versionCount: (record.history || []).length,
        provenance: record.provenance,
        officiallyConfirmed: false,
      };
    }),
  };
}

/**
 * Generates CWE-1236 formula-safe CSV export text.
 */
export function buildSafeCsvExport(
  cases,
  referenceDate = DEFAULT_REFERENCE_DATE,
  configOverrides = {},
) {
  const headers = [
    'MaskedRef',
    'ExamTitle',
    'Jurisdiction',
    'Stage',
    'UncertaintyState',
    'OpenAmbiguities',
    'FunctionalCategories',
    'ExamDate',
    'Versions',
    'OfficiallyConfirmed',
  ];
  const rows = [headers.map(neutralizeCsvCell).join(',')];

  for (const record of cases || []) {
    const uncertainty = deriveCaseUncertainty(record, referenceDate, configOverrides);
    const categories = (record.accommodationCategoryIds || [])
      .map((id) => ACCOMMODATION_CATEGORY_MAP[id]?.shortLabel || id)
      .join('; ');
    rows.push(
      [
        record.maskedCaseRef,
        redactSensitiveContent(record.examTitle).sanitized,
        record.jurisdictionId,
        WORKFLOW_STAGE_MAP[record.stageId]?.label || record.stageId,
        uncertainty.label,
        String(uncertainty.openAmbiguitiesCount),
        categories,
        record.examDate || '',
        String((record.history || []).length),
        'FALSE (Informational Only)',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

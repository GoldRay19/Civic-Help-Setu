/**
 * Deterministic workflow, freshness, uncertainty, authority-mapping, RBAC,
 * separation-of-duties, community-report separation, versioning, and safe export
 * engine for Public Examination Certificate Correction & Duplicate Issuance Planner (#7498).
 */

import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUS_LABELS,
  ROLE_PERMISSIONS,
  UNCERTAINTY_STATE_LABELS,
  WORKFLOW_STAGE_LABELS,
  WORKFLOW_TRANSITIONS,
  isIsoDate,
  validateAmbiguityRecord,
  validateCaseRecord,
  validateCommunityReport,
  validateJurisdictionConfigOverride,
} from './schema.js';
import {
  csvSafeCell,
  detectCredentialOrUploadPrompt,
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  validateMaskedCaseReference,
} from './privacy.js';
import {
  DOCUMENT_CHECKLIST_BY_REQUEST,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';

function daysBetween(fromIso, toIso) {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return null;
  return Math.floor((to - from) / (1000 * 60 * 60 * 24));
}

export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  overrideWindowDays = null,
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing_source',
      label: FRESHNESS_STATUS_LABELS.missing_source,
      ageDays: null,
      windowDays: 90,
      safeUrl: null,
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.url);
  const windowDays =
    Number.isInteger(overrideWindowDays) && overrideWindowDays >= 15
      ? overrideWindowDays
      : Number.isInteger(source.freshnessWindowDays)
        ? source.freshnessWindowDays
        : 90;

  if (source.isMissing || !safeUrl) {
    return {
      status: 'missing_source',
      label: FRESHNESS_STATUS_LABELS.missing_source,
      ageDays: isIsoDate(source.checkedDate) ? daysBetween(source.checkedDate, referenceDate) : null,
      windowDays,
      safeUrl,
    };
  }
  if (source.isSuperseded) {
    return {
      status: 'superseded_circular',
      label: FRESHNESS_STATUS_LABELS.superseded_circular,
      ageDays: isIsoDate(source.checkedDate) ? daysBetween(source.checkedDate, referenceDate) : null,
      windowDays,
      safeUrl,
    };
  }
  if (source.hasConflict) {
    return {
      status: 'conflicting_guidance',
      label: FRESHNESS_STATUS_LABELS.conflicting_guidance,
      ageDays: isIsoDate(source.checkedDate) ? daysBetween(source.checkedDate, referenceDate) : null,
      windowDays,
      safeUrl,
    };
  }

  const ageDays = isIsoDate(source.checkedDate)
    ? daysBetween(source.checkedDate, referenceDate)
    : null;
  if (ageDays === null) {
    return {
      status: 'stale',
      label: FRESHNESS_STATUS_LABELS.stale,
      ageDays: null,
      windowDays,
      safeUrl,
    };
  }
  if (ageDays > windowDays) {
    return {
      status: 'stale',
      label: FRESHNESS_STATUS_LABELS.stale,
      ageDays,
      windowDays,
      safeUrl,
    };
  }
  if (ageDays >= Math.floor(windowDays * 0.7)) {
    return {
      status: 'aging',
      label: FRESHNESS_STATUS_LABELS.aging,
      ageDays,
      windowDays,
      safeUrl,
    };
  }
  return {
    status: 'current',
    label: FRESHNESS_STATUS_LABELS.current,
    ageDays,
    windowDays,
    safeUrl,
  };
}

export function resolveJurisdictionProfile(
  jurisdictionId,
  configOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const base =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0];
  const override =
    configOverrides && typeof configOverrides === 'object'
      ? configOverrides[base.id] || null
      : null;

  const effectiveFreshnessWindowDays =
    override && Number.isInteger(override.freshnessWindowDays)
      ? override.freshnessWindowDays
      : base.freshnessWindowDays;
  const effectiveMinDays =
    override && Number.isInteger(override.expectedProcessingMinDays)
      ? override.expectedProcessingMinDays
      : base.expectedProcessingMinDays;
  const effectiveMaxDays =
    override && Number.isInteger(override.expectedProcessingMaxDays)
      ? override.expectedProcessingMaxDays
      : base.expectedProcessingMaxDays;

  const primarySources = base.primarySourceIds
    .map((id) => OFFICIAL_SOURCES.find((src) => src.id === id))
    .filter(Boolean)
    .map((src) => {
      const effectiveSource =
        override && override.customVerifiedDate
          ? { ...src, checkedDate: override.customVerifiedDate }
          : src;
      return {
        ...effectiveSource,
        freshness: evaluateSourceFreshness(
          effectiveSource,
          referenceDate,
          effectiveFreshnessWindowDays,
        ),
      };
    });

  return {
    ...base,
    effectiveFreshnessWindowDays,
    effectiveMinDays,
    effectiveMaxDays,
    hasLocalOverride: Boolean(override),
    localOverride: override,
    primarySources,
  };
}

export function deriveCaseUncertainty(
  caseRecord,
  sources = OFFICIAL_SOURCES,
  profile = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const resolvedProfile =
    profile || resolveJurisdictionProfile(caseRecord?.jurisdictionId, {}, referenceDate);
  const windowDays = resolvedProfile.effectiveFreshnessWindowDays || 90;

  const linkedSources = (caseRecord?.sourceIds || []).map((id) =>
    sources.find((s) => s.id === id),
  );
  const evaluations = linkedSources.map((src) =>
    evaluateSourceFreshness(src, referenceDate, windowDays),
  );
  const openAmbiguities = (caseRecord?.ambiguities || []).filter(
    (a) => a.status === 'open',
  );

  const hasConflictOrSuperseded = evaluations.some(
    (e) =>
      e.status === 'conflicting_guidance' || e.status === 'superseded_circular',
  );
  const hasMissingSource =
    linkedSources.length === 0 ||
    evaluations.some((e) => e.status === 'missing_source');
  const hasStaleOrAging = evaluations.some(
    (e) => e.status === 'stale' || e.status === 'aging',
  );

  if (
    caseRecord?.recordAvailability === 'pre_digitisation_archive' ||
    caseRecord?.recordAvailability === 'lost_no_copy_available'
  ) {
    if (hasMissingSource || resolvedProfile.profileCompleteness === 'incomplete') {
      return {
        state: 'missing_or_incomplete_rules',
        label: UNCERTAINTY_STATE_LABELS.missing_or_incomplete_rules,
        reason:
          'Legacy or missing record combined with incomplete official board rules — do not assume online issuance.',
      };
    }
    return {
      state: 'record_unavailable_needs_board',
      label: UNCERTAINTY_STATE_LABELS.record_unavailable_needs_board,
      reason:
        'Original or digital copy is unavailable; physical ledger verification with the issuing board is required.',
    };
  }

  if (hasConflictOrSuperseded) {
    return {
      state: 'conflicting_or_superseded',
      label: UNCERTAINTY_STATE_LABELS.conflicting_or_superseded,
      reason:
        'At least one linked source is flagged as conflicting or superseded by a newer official circular.',
    };
  }

  if (hasMissingSource || resolvedProfile.profileCompleteness === 'incomplete') {
    return {
      state: 'missing_or_incomplete_rules',
      label: UNCERTAINTY_STATE_LABELS.missing_or_incomplete_rules,
      reason:
        'Official rule schedule or source link is missing/incomplete for this jurisdiction.',
    };
  }

  if (
    openAmbiguities.length > 0 ||
    hasStaleOrAging ||
    caseRecord?.recordAvailability === 'unknown_not_checked'
  ) {
    return {
      state: 'partially_verified',
      label: UNCERTAINTY_STATE_LABELS.partially_verified,
      reason:
        openAmbiguities.length > 0
          ? `${openAmbiguities.length} open ambiguity hold(s) require review before treating checklist as ready.`
          : 'Linked source is aging/stale or record availability has not yet been checked.',
    };
  }

  return {
    state: 'verified_guidance_available',
    label: UNCERTAINTY_STATE_LABELS.verified_guidance_available,
    reason:
      'Active informational references are current; final confirmation still belongs solely to the board.',
  };
}

export function checkRolePermission(roleId, permissionKey) {
  if (permissionKey === 'canIssueOfficialDecision') {
    return {
      allowed: false,
      reason:
        'Informational planner only: no role inside this tool may approve corrections or issue official certificates.',
    };
  }
  const perms = ROLE_PERMISSIONS[roleId];
  if (!perms) {
    return {
      allowed: false,
      reason: `Unknown role "${String(roleId)}".`,
    };
  }
  const allowed = Boolean(perms[permissionKey]);
  return {
    allowed,
    reason: allowed
      ? ''
      : `Role "${roleId}" does not have permission for "${permissionKey}". Switch simulated role to continue.`,
  };
}

export function getReadinessBlockers(
  caseRecord,
  sources = OFFICIAL_SOURCES,
  profile = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const blockers = [];
  const openAmbiguities = (caseRecord?.ambiguities || []).filter(
    (a) => a.status === 'open',
  );
  if (openAmbiguities.length > 0) {
    blockers.push(
      `${openAmbiguities.length} open ambiguity item(s) must be resolved or escalated externally before marking checklist ready.`,
    );
  }

  const resolvedProfile =
    profile || resolveJurisdictionProfile(caseRecord?.jurisdictionId, {}, referenceDate);
  const windowDays = resolvedProfile.effectiveFreshnessWindowDays || 90;

  (caseRecord?.sourceIds || []).forEach((id) => {
    const src = sources.find((s) => s.id === id);
    const freshness = evaluateSourceFreshness(src, referenceDate, windowDays);
    if (freshness.status === 'superseded_circular') {
      blockers.push(`Linked circular "${src?.title || id}" is superseded.`);
    } else if (freshness.status === 'conflicting_guidance') {
      blockers.push(
        `Linked source "${src?.title || id}" has conflicting guidance — verify with regional office and record ambiguity outcome.`,
      );
    } else if (freshness.status === 'missing_source') {
      blockers.push(
        `Official source "${src?.title || id}" is missing or invalid — cannot confirm checklist readiness.`,
      );
    }
  });

  if ((caseRecord?.sourceIds || []).length === 0) {
    blockers.push('Attach at least one allowlisted official source reference.');
  }

  return blockers;
}

export function appendVersionEntry(caseRecord, actorRole, action, stage, note, referenceDate) {
  const currentHistory = Array.isArray(caseRecord.versionHistory)
    ? caseRecord.versionHistory
    : [];
  const nextVersion =
    currentHistory.reduce((max, item) => Math.max(max, item.version || 0), 0) + 1;
  return [
    ...currentHistory,
    {
      version: nextVersion,
      timestamp: isIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      actorRole,
      action,
      stage,
      note: redactSensitiveText(note, 220),
    },
  ];
}

export function transitionCaseStage(
  caseRecord,
  targetStage,
  actorRole,
  note = '',
  context = {},
) {
  const {
    sources = OFFICIAL_SOURCES,
    configOverrides = {},
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = context;

  const perm = checkRolePermission(actorRole, 'canAdvanceStage');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, caseRecord };
  }
  const allowedTargets = WORKFLOW_TRANSITIONS[caseRecord.stage] || [];
  if (!allowedTargets.includes(targetStage)) {
    return {
      ok: false,
      error: `Cannot move from "${WORKFLOW_STAGE_LABELS[caseRecord.stage] || caseRecord.stage}" to "${WORKFLOW_STAGE_LABELS[targetStage] || targetStage}".`,
      caseRecord,
    };
  }

  if (targetStage === 'packet_ready' || targetStage === 'awaiting_board_portal') {
    const profile = resolveJurisdictionProfile(
      caseRecord.jurisdictionId,
      configOverrides,
      referenceDate,
    );
    const blockers = getReadinessBlockers(caseRecord, sources, profile, referenceDate);
    if (blockers.length > 0) {
      return {
        ok: false,
        error: `Readiness gate blocked: ${blockers[0]}`,
        blockers,
        caseRecord,
      };
    }
  }

  const safeNote = redactSensitiveText(
    note || `Moved stage to ${WORKFLOW_STAGE_LABELS[targetStage] || targetStage}.`,
    220,
  );
  const updated = {
    ...caseRecord,
    stage: targetStage,
    officiallyConfirmed: false,
    updatedAt: referenceDate,
    versionHistory: appendVersionEntry(
      caseRecord,
      actorRole,
      'stage_transition',
      targetStage,
      safeNote,
      referenceDate,
    ),
  };
  return { ok: true, error: '', caseRecord: updated };
}

export function flagCaseAmbiguity(
  caseRecord,
  payload,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canFlagAmbiguity');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, caseRecord };
  }
  const promptCheck = detectCredentialOrUploadPrompt(payload?.summary || '');
  if (promptCheck.blocked) {
    return {
      ok: false,
      error: `Privacy guard blocked credential/upload text (${promptCheck.matches.join(', ')}).`,
      caseRecord,
    };
  }

  const safeSummary = redactSensitiveText(payload?.summary || '', 300);
  const newAmb = {
    id: `amb_${caseRecord.id}_${Date.now().toString(36)}`,
    type: payload?.type || 'conflicting_circular',
    severity: payload?.severity || 'medium',
    status: 'open',
    raisedByRole: actorRole,
    raisedAt: referenceDate,
    summary: safeSummary,
    resolutionNote: '',
    resolvedByRole: null,
    resolvedAt: null,
  };
  const validation = validateAmbiguityRecord(newAmb);
  if (!validation.valid) {
    return { ok: false, error: validation.errors.join(' '), caseRecord };
  }

  const nextStage =
    caseRecord.stage === 'packet_ready' || caseRecord.stage === 'awaiting_board_portal'
      ? 'ambiguity_hold'
      : caseRecord.stage;

  const updated = {
    ...caseRecord,
    stage: nextStage,
    ambiguities: [...(caseRecord.ambiguities || []), newAmb],
    officiallyConfirmed: false,
    updatedAt: referenceDate,
    versionHistory: appendVersionEntry(
      caseRecord,
      actorRole,
      'flagged_ambiguity',
      nextStage,
      `Flagged ${newAmb.type}: ${safeSummary}`,
      referenceDate,
    ),
  };
  return { ok: true, error: '', caseRecord: updated };
}

export function resolveCaseAmbiguity(
  caseRecord,
  ambiguityId,
  resolutionStatus,
  resolutionNote,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canResolveAmbiguity');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, caseRecord };
  }
  const target = (caseRecord.ambiguities || []).find((a) => a.id === ambiguityId);
  if (!target) {
    return { ok: false, error: 'Ambiguity record not found.', caseRecord };
  }
  if (target.status !== 'open') {
    return { ok: false, error: 'Only open ambiguities can be resolved.', caseRecord };
  }

  // Separation of duties: the role that raised an ambiguity cannot self-resolve it.
  if (target.raisedByRole === actorRole) {
    return {
      ok: false,
      error: `Separation of duties: "${actorRole}" raised this ambiguity and cannot resolve it. Switch to another reviewer role.`,
      caseRecord,
    };
  }

  const promptCheck = detectCredentialOrUploadPrompt(resolutionNote || '');
  if (promptCheck.blocked) {
    return {
      ok: false,
      error: `Privacy guard blocked credential/upload text (${promptCheck.matches.join(', ')}).`,
      caseRecord,
    };
  }
  const safeNote = redactSensitiveText(resolutionNote || '', 300);
  if (safeNote.length < 8) {
    return {
      ok: false,
      error: 'Provide a review note of at least 8 characters.',
      caseRecord,
    };
  }
  if (!['resolved', 'escalated_external'].includes(resolutionStatus)) {
    return { ok: false, error: 'Invalid resolution status.', caseRecord };
  }

  const updatedAmbiguities = caseRecord.ambiguities.map((amb) =>
    amb.id === ambiguityId
      ? {
          ...amb,
          status: resolutionStatus,
          resolutionNote: safeNote,
          resolvedByRole: actorRole,
          resolvedAt: referenceDate,
        }
      : amb,
  );

  const updated = {
    ...caseRecord,
    ambiguities: updatedAmbiguities,
    officiallyConfirmed: false,
    updatedAt: referenceDate,
    versionHistory: appendVersionEntry(
      caseRecord,
      actorRole,
      resolutionStatus === 'resolved'
        ? 'resolved_ambiguity'
        : 'escalated_ambiguity_external',
      caseRecord.stage,
      `${resolutionStatus === 'resolved' ? 'Resolved' : 'Escalated externally'}: ${safeNote}`,
      referenceDate,
    ),
  };
  return { ok: true, error: '', caseRecord: updated };
}

export function toggleChecklistItem(
  caseRecord,
  itemIndex,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canAdvanceStage');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, caseRecord };
  }
  const items = DOCUMENT_CHECKLIST_BY_REQUEST[caseRecord.requestType] || [];
  if (itemIndex < 0 || itemIndex >= items.length) {
    return { ok: false, error: 'Checklist index out of range.', caseRecord };
  }
  const current = new Set(caseRecord.completedChecklistIndices || []);
  if (current.has(itemIndex)) {
    current.delete(itemIndex);
  } else {
    current.add(itemIndex);
  }
  return {
    ok: true,
    error: '',
    caseRecord: {
      ...caseRecord,
      completedChecklistIndices: Array.from(current).sort((a, b) => a - b),
      updatedAt: referenceDate,
      officiallyConfirmed: false,
    },
  };
}

export function diffCaseSnapshots(olderEntry, newerEntry) {
  if (!olderEntry || !newerEntry) return [];
  const changes = [];
  if (olderEntry.stage !== newerEntry.stage) {
    changes.push({
      field: 'stage',
      from: WORKFLOW_STAGE_LABELS[olderEntry.stage] || olderEntry.stage,
      to: WORKFLOW_STAGE_LABELS[newerEntry.stage] || newerEntry.stage,
    });
  }
  if (olderEntry.action !== newerEntry.action) {
    changes.push({
      field: 'action',
      from: olderEntry.action,
      to: newerEntry.action,
    });
  }
  if (olderEntry.actorRole !== newerEntry.actorRole) {
    changes.push({
      field: 'actorRole',
      from: olderEntry.actorRole,
      to: newerEntry.actorRole,
    });
  }
  if (olderEntry.note !== newerEntry.note) {
    changes.push({
      field: 'note',
      from: olderEntry.note || '—',
      to: newerEntry.note || '—',
    });
  }
  return changes;
}

export function restoreVersionAsNewDraft(
  caseRecord,
  targetVersionNumber,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canRestoreVersion');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, caseRecord };
  }
  const targetEntry = (caseRecord.versionHistory || []).find(
    (v) => v.version === targetVersionNumber,
  );
  if (!targetEntry) {
    return { ok: false, error: 'Selected version snapshot was not found.', caseRecord };
  }
  const restored = {
    ...caseRecord,
    stage: 'intake_draft',
    officiallyConfirmed: false,
    updatedAt: referenceDate,
    versionHistory: appendVersionEntry(
      caseRecord,
      actorRole,
      'restored_as_draft',
      'intake_draft',
      `Non-destructive restore from v${targetVersionNumber} (${targetEntry.stage}) as new draft.`,
      referenceDate,
    ),
  };
  return { ok: true, error: '', caseRecord: restored };
}

export function buildIntakeDraft(
  payload,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canCreateDraft');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record: null, warnings: [] };
  }

  const refCheck = validateMaskedCaseReference(payload?.maskedRef || '');
  if (!refCheck.valid) {
    return { ok: false, error: refCheck.error, record: null, warnings: [] };
  }

  const rawCombined = `${payload?.title || ''} ${payload?.note || ''}`;
  const promptCheck = detectCredentialOrUploadPrompt(rawCombined);
  if (promptCheck.blocked) {
    return {
      ok: false,
      error: `Credential/document upload prompts are blocked (${promptCheck.matches.join(', ')}). Never enter passwords, OTPs, or ask to upload scans here.`,
      record: null,
      warnings: [],
    };
  }

  const piiCheck = detectSensitiveData(rawCombined);
  const warnings = piiCheck.hasSensitiveData
    ? [`Sensitive values were automatically redacted (${piiCheck.categories.join(', ')}).`]
    : [];

  const safeTitle = redactSensitiveText(payload?.title || '', 120);
  if (safeTitle.length < 6) {
    return {
      ok: false,
      error: 'Enter a brief non-identifying summary title (at least 6 characters).',
      record: null,
      warnings,
    };
  }

  const profile = resolveJurisdictionProfile(payload?.jurisdictionId, {}, referenceDate);
  const record = {
    id: `case_${Date.now().toString(36)}`,
    maskedRef: refCheck.normalized,
    title: safeTitle,
    requestType: payload?.requestType || 'name_spelling_correction',
    documentType: payload?.documentType || 'secondary_class_10_marksheet',
    jurisdictionId: profile.id,
    examDecade: Number(payload?.examDecade) || 2020,
    recordAvailability: payload?.recordAvailability || 'unknown_not_checked',
    stage: 'intake_draft',
    needsSchoolForwarding: Boolean(payload?.needsSchoolForwarding),
    hasCourtOrderQuestion: Boolean(payload?.hasCourtOrderQuestion),
    sourceIds: [...profile.primarySourceIds],
    completedChecklistIndices: [],
    note: redactSensitiveText(payload?.note || '', 360),
    ambiguities: [],
    officiallyConfirmed: false,
    updatedAt: referenceDate,
    versionHistory: [
      {
        version: 1,
        timestamp: referenceDate,
        actorRole,
        action: 'created_draft',
        stage: 'intake_draft',
        note: 'Created privacy-safe local planning draft (not submitted to any board).',
      },
    ],
  };

  const check = validateCaseRecord(record);
  if (!check.valid) {
    return { ok: false, error: check.errors.join(' '), record: null, warnings };
  }
  return { ok: true, error: '', record, warnings };
}

export function buildCommunityReport(
  payload,
  actorRole,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const perm = checkRolePermission(actorRole, 'canSubmitCommunityReport');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, report: null, warnings: [] };
  }
  const rawSummary = payload?.summary || '';
  const promptCheck = detectCredentialOrUploadPrompt(rawSummary);
  if (promptCheck.blocked) {
    return {
      ok: false,
      error: `Community report blocked: do not include credentials or upload prompts (${promptCheck.matches.join(', ')}).`,
      report: null,
      warnings: [],
    };
  }
  const piiCheck = detectSensitiveData(rawSummary);
  const warnings = piiCheck.hasSensitiveData
    ? [`Personal data auto-redacted from community report (${piiCheck.categories.join(', ')}).`]
    : [];

  const report = {
    id: `cr_${Date.now().toString(36)}`,
    jurisdictionId: payload?.jurisdictionId || 'central_cbse',
    category: payload?.category || 'processing_delay_experience',
    summary: redactSensitiveText(rawSummary, 320),
    reportedDate: referenceDate,
    moderationStatus: 'unverified_community_report',
    moderatorNote: '',
    isOfficial: false,
    officiallyConfirmed: false,
  };
  const check = validateCommunityReport(report);
  if (!check.valid) {
    return { ok: false, error: check.errors.join(' '), report: null, warnings };
  }
  return { ok: true, error: '', report, warnings };
}

export function moderateCommunityReport(
  report,
  nextStatus,
  moderatorNote,
  actorRole,
) {
  const perm = checkRolePermission(actorRole, 'canModerateCommunityReport');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, report };
  }
  const updated = {
    ...report,
    moderationStatus: nextStatus,
    moderatorNote: redactSensitiveText(moderatorNote || '', 240),
    isOfficial: false,
    officiallyConfirmed: false,
  };
  const check = validateCommunityReport(updated);
  if (!check.valid) {
    return { ok: false, error: check.errors.join(' '), report };
  }
  return { ok: true, error: '', report: updated };
}

export function applyJurisdictionOverride(
  configOverrides,
  jurisdictionId,
  patch,
  actorRole,
) {
  const perm = checkRolePermission(actorRole, 'canEditConfig');
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, configOverrides };
  }
  const exists = JURISDICTION_PROFILES.some((j) => j.id === jurisdictionId);
  if (!exists) {
    return { ok: false, error: 'Unknown jurisdiction profile.', configOverrides };
  }
  const safePatch = {
    ...patch,
    localNote:
      patch?.localNote !== undefined ? redactSensitiveText(patch.localNote, 280) : undefined,
  };
  const validation = validateJurisdictionConfigOverride(safePatch);
  if (!validation.valid) {
    return { ok: false, error: validation.errors.join(' '), configOverrides };
  }
  return {
    ok: true,
    error: '',
    configOverrides: {
      ...(configOverrides || {}),
      [jurisdictionId]: safePatch,
    },
  };
}

export function filterCases(cases, filters = {}, context = {}) {
  const {
    sources = OFFICIAL_SOURCES,
    configOverrides = {},
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = context;
  const query = (filters.query || '').trim().toLowerCase();

  return cases.filter((record) => {
    if (filters.stage && filters.stage !== 'all' && record.stage !== filters.stage) {
      return false;
    }
    if (
      filters.jurisdictionId &&
      filters.jurisdictionId !== 'all' &&
      record.jurisdictionId !== filters.jurisdictionId
    ) {
      return false;
    }
    if (
      filters.requestType &&
      filters.requestType !== 'all' &&
      record.requestType !== filters.requestType
    ) {
      return false;
    }
    if (filters.uncertaintyState && filters.uncertaintyState !== 'all') {
      const profile = resolveJurisdictionProfile(
        record.jurisdictionId,
        configOverrides,
        referenceDate,
      );
      const unc = deriveCaseUncertainty(record, sources, profile, referenceDate);
      if (unc.state !== filters.uncertaintyState) return false;
    }
    if (query) {
      const haystack = `${record.maskedRef} ${record.title} ${record.note}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function summarizePlannerMetrics(
  cases,
  sources = OFFICIAL_SOURCES,
  communityReports = [],
  configOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  let openAmbiguities = 0;
  let uncertainCases = 0;
  let readyCount = 0;

  cases.forEach((c) => {
    openAmbiguities += (c.ambiguities || []).filter((a) => a.status === 'open').length;
    if (c.stage === 'packet_ready' || c.stage === 'awaiting_board_portal') readyCount += 1;
    const profile = resolveJurisdictionProfile(c.jurisdictionId, configOverrides, referenceDate);
    const unc = deriveCaseUncertainty(c, sources, profile, referenceDate);
    if (unc.state !== 'verified_guidance_available') uncertainCases += 1;
  });

  const staleOrConflictingSources = sources.filter((src) => {
    const f = evaluateSourceFreshness(src, referenceDate);
    return (
      f.status === 'stale' ||
      f.status === 'conflicting_guidance' ||
      f.status === 'superseded_circular' ||
      f.status === 'missing_source'
    );
  }).length;

  return {
    totalCases: cases.length,
    openAmbiguities,
    uncertainCases,
    readyCount,
    staleOrConflictingSources,
    unverifiedCommunityReports: communityReports.length,
  };
}

export function exportSafeJson(cases, communityReports = [], configOverrides = {}) {
  return JSON.stringify(
    {
      schema: 'chs.public_exam_certificate_planner.v1',
      informationalOnly: true,
      officiallyConfirmed: false,
      disclaimer:
        'Informational planning export only. Official records, fees, and decisions belong solely to the issuing examination board. Community reports are unverified and strictly separated.',
      officialPlanningDrafts: cases.map((c) => ({
        maskedRef: c.maskedRef,
        title: c.title,
        requestType: c.requestType,
        documentType: c.documentType,
        jurisdictionId: c.jurisdictionId,
        examDecade: c.examDecade,
        recordAvailability: c.recordAvailability,
        stage: c.stage,
        openAmbiguities: (c.ambiguities || []).filter((a) => a.status === 'open').length,
        sourceIds: c.sourceIds,
        officiallyConfirmed: false,
        updatedAt: c.updatedAt,
      })),
      localJurisdictionOverrides: configOverrides,
      unverifiedCommunityReports: communityReports.map((r) => ({
        id: r.id,
        jurisdictionId: r.jurisdictionId,
        category: r.category,
        moderationStatus: r.moderationStatus,
        summary: r.summary,
        reportedDate: r.reportedDate,
        isOfficial: false,
        officiallyConfirmed: false,
      })),
    },
    null,
    2,
  );
}

export function exportSafeCsv(
  cases,
  sources = OFFICIAL_SOURCES,
  configOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const header = [
    'masked_ref',
    'title',
    'request_type',
    'document_type',
    'jurisdiction',
    'exam_decade',
    'stage',
    'uncertainty_state',
    'open_ambiguities',
    'officially_confirmed',
    'updated_at',
  ]
    .map(csvSafeCell)
    .join(',');

  const rows = cases.map((c) => {
    const profile = resolveJurisdictionProfile(c.jurisdictionId, configOverrides, referenceDate);
    const unc = deriveCaseUncertainty(c, sources, profile, referenceDate);
    const openCount = (c.ambiguities || []).filter((a) => a.status === 'open').length;
    return [
      c.maskedRef,
      c.title,
      c.requestType,
      c.documentType,
      c.jurisdictionId,
      c.examDecade,
      c.stage,
      unc.state,
      openCount,
      'false',
      c.updatedAt,
    ]
      .map(csvSafeCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

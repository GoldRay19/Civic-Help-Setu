/**
 * @file engine.js
 * @description Deterministic governance engine for the Child Welfare Service
 * Referral Directory Governance System (#7503):
 *  - Source freshness & uncertainty derivation
 *  - Separation-of-duties (SoD) enforcement
 *  - Gate readiness & publication blocker analysis
 *  - Role-guarded workflow transitions
 *  - Ambiguity hold, resolution & accept-with-disclaimer actions
 *  - Version diff builder & non-destructive rollback drafts
 *  - Privacy-safe record creation & correction draft builder
 *  - Directory filtering, KPI aggregation & CWE-1236 safe exports
 */

import {
  AMBIGUITY_STATUS,
  FRESHNESS_THRESHOLDS,
  GOVERNANCE_ROLES,
  RECORD_PROVENANCE_TYPES,
  REVIEW_GATE_KEYS,
  REVIEW_GATE_META,
  REVIEW_GATE_STATUS,
  ROLE_DEFINITIONS,
  UNCERTAINTY_STATES,
  WORKFLOW_STAGES,
  isIsoDateString,
  validateDirectoryRecordSchema,
  validateTransitionRequest,
} from './schema.js';
import {
  containsCredentialRequestPrompt,
  detectMinorIdentityRisk,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizePlainLine,
  validateMaskedHandle,
  validateOfficialSourceUrl,
} from './privacy.js';

function toUtcMidnightMs(dateValue) {
  if (dateValue instanceof Date) {
    return Date.UTC(dateValue.getUTCFullYear(), dateValue.getUTCMonth(), dateValue.getUTCDate());
  }
  if (typeof dateValue === 'string' && isIsoDateString(dateValue)) {
    const [y, m, d] = dateValue.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }
  return null;
}

/**
 * Computes deterministic freshness and days since last verification.
 */
export function evaluateSourceFreshness(source, asOfDate = new Date()) {
  if (!source || typeof source !== 'object') {
    return {
      state: UNCERTAINTY_STATES.INCOMPLETE,
      daysSinceVerified: null,
      reason: 'Missing source provenance metadata.',
    };
  }
  if (source.sourceUnavailable) {
    return {
      state: UNCERTAINTY_STATES.UNAVAILABLE,
      daysSinceVerified: null,
      reason: 'Official source portal or document is currently flagged unavailable.',
    };
  }
  if (source.sourceConflicting) {
    return {
      state: UNCERTAINTY_STATES.CONFLICTING,
      daysSinceVerified: null,
      reason: 'Official notifications conflict and require reviewer reconciliation.',
    };
  }
  if (!source.publishedDate || !source.effectiveDate || !source.lastVerifiedDate) {
    return {
      state: UNCERTAINTY_STATES.INCOMPLETE,
      daysSinceVerified: null,
      reason: 'One or more required source dates (published, effective, verified) are missing.',
    };
  }
  if (
    !isIsoDateString(source.publishedDate) ||
    !isIsoDateString(source.effectiveDate) ||
    !isIsoDateString(source.lastVerifiedDate)
  ) {
    return {
      state: UNCERTAINTY_STATES.INCOMPLETE,
      daysSinceVerified: null,
      reason: 'One or more source dates are malformed.',
    };
  }
  const asOfMs = toUtcMidnightMs(asOfDate);
  const verifiedMs = toUtcMidnightMs(source.lastVerifiedDate);
  if (asOfMs === null || verifiedMs === null) {
    return {
      state: UNCERTAINTY_STATES.INCOMPLETE,
      daysSinceVerified: null,
      reason: 'Unable to parse verification date.',
    };
  }
  const days = Math.max(0, Math.floor((asOfMs - verifiedMs) / 86400000));
  if (days > FRESHNESS_THRESHOLDS.AGING_MAX_DAYS) {
    return {
      state: UNCERTAINTY_STATES.STALE,
      daysSinceVerified: days,
      reason: `Last verified ${days} days ago (exceeds ${FRESHNESS_THRESHOLDS.AGING_MAX_DAYS}-day threshold).`,
    };
  }
  if (days > FRESHNESS_THRESHOLDS.FRESH_MAX_DAYS) {
    return {
      state: UNCERTAINTY_STATES.AGING,
      daysSinceVerified: days,
      reason: `Last verified ${days} days ago (within ${FRESHNESS_THRESHOLDS.FRESH_MAX_DAYS + 1}–${FRESHNESS_THRESHOLDS.AGING_MAX_DAYS} day aging window).`,
    };
  }
  return {
    state: UNCERTAINTY_STATES.VERIFIED,
    daysSinceVerified: days,
    reason: `Verified ${days} day(s) ago.`,
  };
}

/**
 * Computes all active uncertainty flags for a record, including blocking ambiguity flags.
 */
export function deriveUncertaintyFlags(record, asOfDate = new Date()) {
  const freshness = evaluateSourceFreshness(record?.source, asOfDate);
  const flags = new Set([freshness.state]);
  const openAmbiguities = (record?.ambiguities || []).filter(
    (item) => item.status === AMBIGUITY_STATUS.OPEN,
  );
  if (openAmbiguities.some((item) => item.type === 'conflicting_notification')) {
    flags.add(UNCERTAINTY_STATES.CONFLICTING);
  }
  if (openAmbiguities.some((item) => item.type === 'missing_effective_date')) {
    flags.add(UNCERTAINTY_STATES.INCOMPLETE);
  }
  if (openAmbiguities.some((item) => item.type === 'unavailable_portal')) {
    flags.add(UNCERTAINTY_STATES.UNAVAILABLE);
  }
  return {
    primaryState: freshness.state,
    daysSinceVerified: freshness.daysSinceVerified,
    reason: freshness.reason,
    flags: [...flags],
    openBlockingCount: openAmbiguities.filter((item) => item.blocking).length,
    openNonBlockingCount: openAmbiguities.filter((item) => !item.blocking).length,
  };
}

/**
 * Enforces separation of duties: a reviewer handle cannot approve a gate for
 * a record they drafted, nor reuse the exact same handle across distinct gates.
 */
export function checkSeparationOfDuties(record, actorHandle, gateKey = null) {
  const cleanHandle = sanitizePlainLine(actorHandle || '', 24).toUpperCase();
  if (!cleanHandle) {
    return { allowed: false, reason: 'Masked actor handle is required.' };
  }
  if (gateKey && cleanHandle === sanitizePlainLine(record.drafterHandle || '', 24).toUpperCase()) {
    return {
      allowed: false,
      reason: `Separation of duties violation: drafter handle "${cleanHandle}" cannot approve the ${REVIEW_GATE_META[gateKey]?.label || gateKey}.`,
    };
  }
  if (gateKey) {
    for (const otherKey of REVIEW_GATE_KEYS) {
      if (otherKey === gateKey) continue;
      const otherGate = record.gates?.[otherKey];
      if (
        otherGate?.status === REVIEW_GATE_STATUS.APPROVED &&
        sanitizePlainLine(otherGate.reviewerHandle || '', 24).toUpperCase() === cleanHandle
      ) {
        return {
          allowed: false,
          reason: `Separation of duties violation: handle "${cleanHandle}" already approved ${REVIEW_GATE_META[otherKey].label}. Use a distinct reviewer handle.`,
        };
      }
    }
  }
  return { allowed: true, reason: '' };
}

/**
 * Evaluates whether a record is ready to be published under its jurisdiction policy.
 */
export function evaluatePublishReadiness(record, jurisdictionConfigs = {}, asOfDate = new Date()) {
  const blockers = [];
  const warnings = [];
  const config = jurisdictionConfigs?.[record?.jurisdictionTier] || {
    minDistinctReviewers: 2,
    reviewCadenceDays: 90,
  };

  const urlCheck = validateOfficialSourceUrl(record?.source?.url || '');
  if (!urlCheck.valid) {
    blockers.push(`Official source URL invalid: ${urlCheck.error}`);
  }

  const uncertainty = deriveUncertaintyFlags(record, asOfDate);
  if (uncertainty.primaryState === UNCERTAINTY_STATES.STALE) {
    blockers.push(`Source is stale (${uncertainty.daysSinceVerified} days old; >180 days blocks publishing).`);
  } else if (uncertainty.primaryState === UNCERTAINTY_STATES.AGING) {
    warnings.push(`Source is aging (${uncertainty.daysSinceVerified} days old). Schedule re-verification.`);
  } else if (uncertainty.primaryState === UNCERTAINTY_STATES.INCOMPLETE) {
    blockers.push('Source dates (published, effective, verified) are incomplete.');
  } else if (uncertainty.primaryState === UNCERTAINTY_STATES.CONFLICTING) {
    blockers.push('Conflicting official sources must be reconciled before publishing.');
  } else if (uncertainty.primaryState === UNCERTAINTY_STATES.UNAVAILABLE) {
    blockers.push('Official source portal is flagged unavailable.');
  }

  if (uncertainty.openBlockingCount > 0) {
    blockers.push(`${uncertainty.openBlockingCount} blocking ambiguity flag(s) remain open.`);
  }
  if (uncertainty.openNonBlockingCount > 0) {
    warnings.push(`${uncertainty.openNonBlockingCount} non-blocking ambiguity flag(s) remain open.`);
  }

  const approvedHandles = [];
  for (const key of REVIEW_GATE_KEYS) {
    const gate = record?.gates?.[key];
    if (!gate || gate.status !== REVIEW_GATE_STATUS.APPROVED) {
      blockers.push(`${REVIEW_GATE_META[key].label} is not approved.`);
    } else if (gate.reviewerHandle) {
      approvedHandles.push(gate.reviewerHandle.toUpperCase());
    }
  }

  const distinctHandles = new Set(approvedHandles);
  if (distinctHandles.size < (config.minDistinctReviewers || 2)) {
    blockers.push(
      `Jurisdiction quorum requires at least ${config.minDistinctReviewers || 2} distinct reviewer handles (currently ${distinctHandles.size}).`,
    );
  }

  if (
    uncertainty.daysSinceVerified !== null &&
    uncertainty.daysSinceVerified > (config.reviewCadenceDays || 90) &&
    uncertainty.primaryState !== UNCERTAINTY_STATES.STALE
  ) {
    warnings.push(
      `Exceeds ${config.reviewCadenceDays}-day cadence configured for ${config.label || record.jurisdictionTier}.`,
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    distinctReviewerCount: distinctHandles.size,
    requiredReviewerCount: config.minDistinctReviewers || 2,
    uncertainty,
  };
}

function createSnapshot(record) {
  return {
    stage: record.stage,
    title: record.title,
    publicHelpline: record.publicHelpline || '',
    sourceUrl: record.source?.url || '',
    lastVerifiedDate: record.source?.lastVerifiedDate || '',
    publicDisclaimer: record.publicDisclaimer || '',
  };
}

function makeAuditEvent(recordId, actorHandle, actorRole, action, fromStage, toStage, note) {
  return {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    recordId,
    timestamp: new Date().toISOString(),
    actorHandle,
    actorRole,
    action,
    fromStage: fromStage || '',
    toStage: toStage || '',
    note: redactSensitiveText(sanitizePlainLine(note, 360)).sanitized,
  };
}

/**
 * Executes a role-guarded, SoD-checked workflow stage transition with immutable
 * version history and audit trail entry.
 */
export function applyWorkflowTransition({
  record,
  toStage,
  role,
  actorHandle,
  note = '',
  jurisdictionConfigs = {},
  asOfDate = new Date(),
}) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) {
    return { ok: false, error: handleCheck.error };
  }

  const reqCheck = validateTransitionRequest(record, toStage, role, handleCheck.normalized);
  if (!reqCheck.valid) {
    return { ok: false, error: reqCheck.errors[0] };
  }

  const transition = reqCheck.transition;
  const cleanNote = sanitizePlainLine(note, 360);
  if (containsCredentialRequestPrompt(cleanNote)) {
    return {
      ok: false,
      error: 'Blocked: review note asks for credentials, passwords, or OTPs.',
    };
  }
  const minorRisk = detectMinorIdentityRisk(cleanNote);
  if (minorRisk.flagged) {
    return {
      ok: false,
      error: 'Blocked under Section 74 JJ Act: review note appears to include or request child-identifying details.',
    };
  }

  // Separation of duties check when approving a gate
  if (transition.gateKey && transition.gateDecision === REVIEW_GATE_STATUS.APPROVED) {
    const sod = checkSeparationOfDuties(record, handleCheck.normalized, transition.gateKey);
    if (!sod.allowed) {
      return { ok: false, error: sod.reason };
    }
  }

  const redaction = redactSensitiveText(cleanNote);
  const nextGates = { ...record.gates };
  if (transition.gateKey && transition.gateDecision) {
    nextGates[transition.gateKey] = {
      status: transition.gateDecision,
      reviewerHandle: handleCheck.normalized,
      reviewedAt: asOfDate instanceof Date ? asOfDate.toISOString().slice(0, 10) : String(asOfDate).slice(0, 10),
      note: redaction.sanitized || transition.label,
    };
  }

  // If returning to Draft from Published or Changes Requested, reset review gates cleanly
  if (toStage === WORKFLOW_STAGES.DRAFT && record.stage === WORKFLOW_STAGES.PUBLISHED) {
    for (const key of REVIEW_GATE_KEYS) {
      nextGates[key] = { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' };
    }
  }

  const candidate = {
    ...record,
    stage: toStage,
    gates: nextGates,
    officiallyConfirmed: false,
  };

  if (transition.requiresAllGatesApproved || toStage === WORKFLOW_STAGES.PUBLISHED) {
    const readiness = evaluatePublishReadiness(candidate, jurisdictionConfigs, asOfDate);
    if (!readiness.ready) {
      return {
        ok: false,
        error: `Cannot publish yet: ${readiness.blockers[0]}`,
        blockers: readiness.blockers,
      };
    }
  }

  const nextVersion = record.version + 1;
  const updatedRecord = {
    ...candidate,
    version: nextVersion,
    versionHistory: [
      ...(record.versionHistory || []),
      {
        version: nextVersion,
        timestamp: new Date().toISOString(),
        actorHandle: handleCheck.normalized,
        actorRole: role,
        changeSummary: redaction.sanitized || transition.label,
        snapshot: createSnapshot(candidate),
      },
    ],
  };

  const auditEntry = makeAuditEvent(
    record.id,
    handleCheck.normalized,
    role,
    'stage_transition',
    record.stage,
    toStage,
    redaction.sanitized || transition.label,
  );

  return {
    ok: true,
    record: updatedRecord,
    auditEntry,
    redactionFlags: redaction.flags,
  };
}

/**
 * Raises a reviewer ambiguity flag and optionally places the record on ambiguity_hold.
 */
export function raiseAmbiguityFlag({
  record,
  type,
  summary,
  blocking = true,
  autoHold = true,
  role,
  actorHandle,
}) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) return { ok: false, error: handleCheck.error };
  if (!ROLE_DEFINITIONS[role]?.canRaiseAmbiguity) {
    return { ok: false, error: 'Current role is not permitted to raise ambiguity flags.' };
  }
  const cleanSummary = sanitizePlainLine(summary, 280);
  if (cleanSummary.length < 10) {
    return { ok: false, error: 'Describe the ambiguity in at least 10 characters.' };
  }
  if (containsCredentialRequestPrompt(cleanSummary)) {
    return { ok: false, error: 'Blocked: ambiguity note must not request passwords, OTPs, or credentials.' };
  }
  if (detectMinorIdentityRisk(cleanSummary).flagged) {
    return { ok: false, error: 'Blocked under Section 74 JJ Act: omit child-identifying details.' };
  }

  const redaction = redactSensitiveText(cleanSummary);
  const flag = {
    id: `AMB-${Date.now().toString(36).toUpperCase()}`,
    type,
    severity: blocking ? 'blocking' : 'non_blocking',
    blocking: Boolean(blocking),
    status: AMBIGUITY_STATUS.OPEN,
    summary: redaction.sanitized,
    raisedBy: handleCheck.normalized,
    raisedAt: new Date().toISOString(),
    resolutionNote: '',
    resolvedBy: '',
    resolvedAt: '',
  };

  const holdableStages = [
    WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    WORKFLOW_STAGES.READY_FOR_PUBLISH,
  ];
  const shouldHold = Boolean(blocking && autoHold && holdableStages.includes(record.stage));
  const nextStage = shouldHold ? WORKFLOW_STAGES.AMBIGUITY_HOLD : record.stage;
  const nextVersion = record.version + 1;

  const updatedRecord = {
    ...record,
    stage: nextStage,
    version: nextVersion,
    source: {
      ...record.source,
      sourceConflicting:
        record.source?.sourceConflicting || type === 'conflicting_notification',
      sourceUnavailable:
        record.source?.sourceUnavailable || type === 'unavailable_portal',
    },
    ambiguities: [...(record.ambiguities || []), flag],
    versionHistory: [
      ...(record.versionHistory || []),
      {
        version: nextVersion,
        timestamp: new Date().toISOString(),
        actorHandle: handleCheck.normalized,
        actorRole: role,
        changeSummary: shouldHold
          ? `Ambiguity raised and placed on hold: ${redaction.sanitized}`
          : `Ambiguity raised: ${redaction.sanitized}`,
        snapshot: createSnapshot({ ...record, stage: nextStage }),
      },
    ],
  };

  return {
    ok: true,
    record: updatedRecord,
    flag,
    redactionFlags: redaction.flags,
    auditEntry: makeAuditEvent(
      record.id,
      handleCheck.normalized,
      role,
      shouldHold ? 'ambiguity_hold' : 'ambiguity_raised',
      record.stage,
      nextStage,
      redaction.sanitized,
    ),
  };
}

/**
 * Resolves an ambiguity flag or accepts it with a public disclaimer (Publishing Approver only).
 */
export function resolveAmbiguityFlag({
  record,
  flagId,
  resolutionMode = AMBIGUITY_STATUS.RESOLVED,
  resolutionNote,
  role,
  actorHandle,
}) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) return { ok: false, error: handleCheck.error };

  const roleDef = ROLE_DEFINITIONS[role];
  if (resolutionMode === AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER) {
    if (!roleDef?.canAcceptWithDisclaimer) {
      return {
        ok: false,
        error: 'Only Publishing Approver can accept an ambiguity with a public disclaimer.',
      };
    }
  } else if (!roleDef?.canResolveAmbiguity) {
    return {
      ok: false,
      error: 'Current role cannot resolve ambiguity flags. Switch to Source Verifier, Safeguarding Reviewer, or Publishing Approver.',
    };
  }

  const target = (record.ambiguities || []).find((item) => item.id === flagId);
  if (!target) {
    return { ok: false, error: 'Ambiguity flag not found.' };
  }
  const cleanNote = sanitizePlainLine(resolutionNote, 280);
  if (cleanNote.length < 10) {
    return { ok: false, error: 'Provide a resolution note of at least 10 characters.' };
  }
  if (containsCredentialRequestPrompt(cleanNote)) {
    return { ok: false, error: 'Blocked: resolution note must not request credentials.' };
  }
  if (detectMinorIdentityRisk(cleanNote).flagged) {
    return { ok: false, error: 'Blocked under Section 74 JJ Act: omit child-identifying details.' };
  }

  const redaction = redactSensitiveText(cleanNote);
  const updatedAmbiguities = (record.ambiguities || []).map((item) =>
    item.id === flagId
      ? {
          ...item,
          status: resolutionMode,
          blocking: resolutionMode === AMBIGUITY_STATUS.OPEN ? item.blocking : false,
          resolutionNote: redaction.sanitized,
          resolvedBy: handleCheck.normalized,
          resolvedAt: new Date().toISOString(),
        }
      : item,
  );

  const stillConflicting = updatedAmbiguities.some(
    (item) => item.status === AMBIGUITY_STATUS.OPEN && item.type === 'conflicting_notification',
  );
  const stillUnavailable = updatedAmbiguities.some(
    (item) => item.status === AMBIGUITY_STATUS.OPEN && item.type === 'unavailable_portal',
  );

  const updatedDisclaimer =
    resolutionMode === AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER
      ? sanitizePlainLine(`${record.publicDisclaimer} Note: ${redaction.sanitized}`, 300)
      : record.publicDisclaimer;

  const nextVersion = record.version + 1;
  const updatedRecord = {
    ...record,
    version: nextVersion,
    publicDisclaimer: updatedDisclaimer,
    source: {
      ...record.source,
      sourceConflicting: stillConflicting,
      sourceUnavailable: stillUnavailable,
    },
    ambiguities: updatedAmbiguities,
    versionHistory: [
      ...(record.versionHistory || []),
      {
        version: nextVersion,
        timestamp: new Date().toISOString(),
        actorHandle: handleCheck.normalized,
        actorRole: role,
        changeSummary: `${resolutionMode === AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER ? 'Accepted w/ disclaimer' : 'Resolved ambiguity'}: ${redaction.sanitized}`,
        snapshot: createSnapshot({ ...record, publicDisclaimer: updatedDisclaimer }),
      },
    ],
  };

  return {
    ok: true,
    record: updatedRecord,
    auditEntry: makeAuditEvent(
      record.id,
      handleCheck.normalized,
      role,
      resolutionMode === AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER
        ? 'ambiguity_accepted_with_disclaimer'
        : 'ambiguity_resolved',
      record.stage,
      record.stage,
      redaction.sanitized,
    ),
  };
}

/**
 * Computes field-level diff between two version snapshots.
 */
export function buildVersionDiff(history = [], fromVersion, toVersion) {
  const fromEntry = history.find((item) => item.version === Number(fromVersion));
  const toEntry = history.find((item) => item.version === Number(toVersion));
  if (!fromEntry || !toEntry) return [];

  const fields = [
    { key: 'stage', label: 'Workflow Stage' },
    { key: 'title', label: 'Record Title' },
    { key: 'publicHelpline', label: 'Public Helpline' },
    { key: 'sourceUrl', label: 'Official Source URL' },
    { key: 'lastVerifiedDate', label: 'Last Verified Date' },
    { key: 'publicDisclaimer', label: 'Public Disclaimer' },
  ];

  return fields.map((field) => {
    const before = fromEntry.snapshot?.[field.key] ?? '';
    const after = toEntry.snapshot?.[field.key] ?? '';
    return {
      key: field.key,
      label: field.label,
      before,
      after,
      changed: before !== after,
    };
  });
}

/**
 * Non-destructive rollback: keeps prior version history intact, restores selected
 * snapshot metadata into a new Draft version, and resets all review gates to pending.
 */
export function createRollbackDraft({ record, targetVersion, role, actorHandle, reason }) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) return { ok: false, error: handleCheck.error };
  if (!ROLE_DEFINITIONS[role]?.canRollback) {
    return {
      ok: false,
      error: 'Only Directory Custodian or Publishing Approver can initiate a rollback draft.',
    };
  }
  const entry = (record.versionHistory || []).find((item) => item.version === Number(targetVersion));
  if (!entry) {
    return { ok: false, error: `Version v${targetVersion} not found in history.` };
  }
  const cleanReason = sanitizePlainLine(reason || '', 260);
  if (cleanReason.length < 8) {
    return { ok: false, error: 'Provide a rollback rationale of at least 8 characters.' };
  }
  const redaction = redactSensitiveText(cleanReason);
  const nextVersion = record.version + 1;
  const restored = {
    ...record,
    title: entry.snapshot.title || record.title,
    publicHelpline: entry.snapshot.publicHelpline || record.publicHelpline,
    publicDisclaimer: entry.snapshot.publicDisclaimer || record.publicDisclaimer,
    source: {
      ...record.source,
      url: entry.snapshot.sourceUrl || record.source.url,
      lastVerifiedDate: entry.snapshot.lastVerifiedDate || record.source.lastVerifiedDate,
    },
    stage: WORKFLOW_STAGES.DRAFT,
    version: nextVersion,
    gates: {
      source: { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
      safeguarding: { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
      accessibilityLegal: { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
    },
    officiallyConfirmed: false,
  };

  restored.versionHistory = [
    ...(record.versionHistory || []),
    {
      version: nextVersion,
      timestamp: new Date().toISOString(),
      actorHandle: handleCheck.normalized,
      actorRole: role,
      changeSummary: `Non-destructive rollback draft from v${targetVersion}: ${redaction.sanitized}`,
      snapshot: createSnapshot(restored),
    },
  ];

  return {
    ok: true,
    record: restored,
    auditEntry: makeAuditEvent(
      record.id,
      handleCheck.normalized,
      role,
      'rollback_draft_created',
      record.stage,
      WORKFLOW_STAGES.DRAFT,
      `Restored snapshot from v${targetVersion}: ${redaction.sanitized}`,
    ),
  };
}

/**
 * Validates, privacy-checks, and creates a new draft referral record locally.
 */
export function createDraftReferralRecord(input, { role = GOVERNANCE_ROLES.DRAFTER, actorHandle } = {}) {
  const handleCheck = validateMaskedHandle(actorHandle || input?.drafterHandle || '');
  if (!handleCheck.valid) return { ok: false, errors: [handleCheck.error] };

  const rawTextFields = [
    input?.title || '',
    input?.summary || '',
    input?.districtLabel || '',
    input?.governingAuthority || '',
    input?.sourceLabel || '',
    input?.offlineFallbackNote || '',
    input?.publicDisclaimer || '',
  ].join(' ');

  const errors = [];
  if (containsCredentialRequestPrompt(rawTextFields)) {
    errors.push('Blocked: record text asks for passwords, OTPs, PINs, or login credentials.');
  }
  const minorRisk = detectMinorIdentityRisk(rawTextFields);
  if (minorRisk.flagged) {
    errors.push(
      'Blocked under Section 74 JJ Act, 2015: do not enter or request a child’s name, photograph, school, or case reference.',
    );
  }

  const urlCheck = validateOfficialSourceUrl(input?.sourceUrl || '');
  if (!urlCheck.valid) {
    errors.push(urlCheck.error);
  }

  const titleR = redactSensitiveText(sanitizePlainLine(input?.title || '', 140));
  const summaryR = redactSensitiveText(sanitizePlainLine(input?.summary || '', 420));
  const districtR = redactSensitiveText(sanitizePlainLine(input?.districtLabel || '', 90));
  const authorityR = redactSensitiveText(sanitizePlainLine(input?.governingAuthority || '', 120));
  const sourceLabelR = redactSensitiveText(sanitizePlainLine(input?.sourceLabel || '', 120));
  const offlineR = redactSensitiveText(sanitizePlainLine(input?.offlineFallbackNote || '', 260));
  const disclaimerR = redactSensitiveText(
    sanitizePlainLine(
      input?.publicDisclaimer ||
        'Informational guidance only — never an official decision, order, or submission. Call 1098 or 112 for emergencies.',
      300,
    ),
  );

  const generatedId = sanitizePlainLine(
    input?.id || `CW-${(input?.stateCode || 'IN').toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
    32,
  ).toUpperCase();

  const record = {
    id: generatedId,
    title: titleR.sanitized,
    summary: summaryR.sanitized,
    category: input?.category || 'protection_unit',
    jurisdictionTier: input?.jurisdictionTier || 'district',
    stateCode: sanitizePlainLine(input?.stateCode || 'IN', 4).toUpperCase(),
    districtLabel: districtR.sanitized,
    governingAuthority: authorityR.sanitized,
    publicHelpline: sanitizePlainLine(input?.publicHelpline || '1098 / 112', 60),
    publicDisclaimer: disclaimerR.sanitized,
    stage: WORKFLOW_STAGES.DRAFT,
    version: 1,
    drafterHandle: handleCheck.normalized,
    custodianHandle: handleCheck.normalized,
    provenanceType: RECORD_PROVENANCE_TYPES.USER_ENTERED_LOCAL,
    officiallyConfirmed: false,
    source: {
      sourceType: input?.sourceType || 'department_circular',
      label: sourceLabelR.sanitized || 'Official Source Reference',
      url: urlCheck.valid ? urlCheck.normalized : '',
      publishedDate: sanitizePlainLine(input?.publishedDate || '', 10),
      effectiveDate: sanitizePlainLine(input?.effectiveDate || '', 10),
      lastVerifiedDate: sanitizePlainLine(input?.lastVerifiedDate || '', 10),
      sourceUnavailable: Boolean(input?.sourceUnavailable),
      sourceConflicting: Boolean(input?.sourceConflicting),
      offlineFallbackNote:
        offlineR.sanitized || 'Call 1098 or 112 directly if online access is unavailable.',
    },
    gates: {
      source: { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
      safeguarding: { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
      accessibilityLegal: { status: REVIEW_GATE_STATUS.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
    },
    ambiguities: [],
    versionHistory: [],
  };

  const schemaCheck = validateDirectoryRecordSchema(record);
  if (!schemaCheck.valid) {
    errors.push(...schemaCheck.errors);
  }

  if (errors.length > 0) {
    return { ok: false, errors: [...new Set(errors)] };
  }

  const allRedactionFlags = [
    ...new Set([
      ...titleR.flags,
      ...summaryR.flags,
      ...districtR.flags,
      ...authorityR.flags,
      ...sourceLabelR.flags,
      ...offlineR.flags,
      ...disclaimerR.flags,
    ]),
  ];

  record.versionHistory = [
    {
      version: 1,
      timestamp: new Date().toISOString(),
      actorHandle: handleCheck.normalized,
      actorRole: role,
      changeSummary: 'Created local draft referral record.',
      snapshot: createSnapshot(record),
    },
  ];

  return {
    ok: true,
    record,
    redactionFlags: allRedactionFlags,
    auditEntry: makeAuditEvent(
      record.id,
      handleCheck.normalized,
      role,
      'record_created',
      '',
      WORKFLOW_STAGES.DRAFT,
      'Local draft referral record created (never transmitted).',
    ),
  };
}

/**
 * Generates a local, non-transmitted source correction report draft.
 */
export function buildCorrectionDraft({ recordId, issueSummary, proposedUrl = '', actorHandle = 'CW-DFT-01' }) {
  const cleanSummary = sanitizePlainLine(issueSummary || '', 360);
  if (cleanSummary.length < 10) {
    return { ok: false, error: 'Describe the source or jurisdiction correction in at least 10 characters.' };
  }
  if (containsCredentialRequestPrompt(cleanSummary)) {
    return { ok: false, error: 'Blocked: correction draft must not ask for passwords or OTPs.' };
  }
  if (detectMinorIdentityRisk(cleanSummary).flagged) {
    return { ok: false, error: 'Blocked under Section 74 JJ Act: omit child-identifying details.' };
  }
  let validatedUrl = '';
  if (proposedUrl.trim()) {
    const check = validateOfficialSourceUrl(proposedUrl);
    if (!check.valid) return { ok: false, error: check.error };
    validatedUrl = check.normalized;
  }
  const redaction = redactSensitiveText(cleanSummary);
  return {
    ok: true,
    draft: {
      recordId: sanitizePlainLine(recordId || 'UNSPECIFIED', 32).toUpperCase(),
      preparedByHandle: sanitizePlainLine(actorHandle, 24).toUpperCase(),
      preparedAt: new Date().toISOString(),
      issueSummary: redaction.sanitized,
      proposedOfficialUrl: validatedUrl,
      redactionFlags: redaction.flags,
      transmitted: false,
      notice: 'Draft prepared locally only. Not transmitted to any government authority.',
    },
  };
}

export function filterDirectoryRecords(records = [], filters = {}, asOfDate = new Date()) {
  const q = sanitizePlainLine(filters.query || '', 120).toLowerCase();
  return records.filter((record) => {
    if (filters.stage && filters.stage !== 'all' && record.stage !== filters.stage) {
      return false;
    }
    if (
      filters.jurisdictionTier &&
      filters.jurisdictionTier !== 'all' &&
      record.jurisdictionTier !== filters.jurisdictionTier
    ) {
      return false;
    }
    if (filters.category && filters.category !== 'all' && record.category !== filters.category) {
      return false;
    }
    if (filters.uncertainty && filters.uncertainty !== 'all') {
      const info = deriveUncertaintyFlags(record, asOfDate);
      if (!info.flags.includes(filters.uncertainty)) {
        return false;
      }
    }
    if (q) {
      const haystack = [
        record.id,
        record.title,
        record.summary,
        record.districtLabel,
        record.stateCode,
        record.governingAuthority,
        record.publicHelpline,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function computeGovernanceMetrics(records = [], asOfDate = new Date()) {
  const metrics = {
    total: records.length,
    published: 0,
    inReview: 0,
    ambiguityHold: 0,
    needsAttention: 0,
  };
  const reviewStages = new Set([
    WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    WORKFLOW_STAGES.READY_FOR_PUBLISH,
  ]);
  for (const record of records) {
    if (record.stage === WORKFLOW_STAGES.PUBLISHED) metrics.published += 1;
    if (reviewStages.has(record.stage)) metrics.inReview += 1;
    if (record.stage === WORKFLOW_STAGES.AMBIGUITY_HOLD) metrics.ambiguityHold += 1;
    const uncertainty = deriveUncertaintyFlags(record, asOfDate);
    if (
      uncertainty.primaryState !== UNCERTAINTY_STATES.VERIFIED ||
      uncertainty.openBlockingCount > 0
    ) {
      metrics.needsAttention += 1;
    }
  }
  return metrics;
}

export function exportAuditLogAsJson(records, auditLog) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      transmitted: false,
      informationalOnly: true,
      section74Notice: 'No minor-identifying data is retained or exported.',
      recordCount: records.length,
      auditEventCount: auditLog.length,
      records: records.map((r) => ({
        id: r.id,
        title: r.title,
        stage: r.stage,
        version: r.version,
        jurisdictionTier: r.jurisdictionTier,
        stateCode: r.stateCode,
        sourceUrl: r.source?.url || '',
        lastVerifiedDate: r.source?.lastVerifiedDate || '',
        officiallyConfirmed: false,
      })),
      auditLog,
    },
    null,
    2,
  );
}

export function exportAuditLogAsCsv(auditLog = []) {
  const header = ['ID', 'Record ID', 'Timestamp', 'Actor Handle', 'Role', 'Action', 'From', 'To', 'Note']
    .map(neutralizeCsvCell)
    .join(',');
  const rows = auditLog.map((entry) =>
    [
      entry.id,
      entry.recordId,
      entry.timestamp,
      entry.actorHandle,
      entry.actorRole,
      entry.action,
      entry.fromStage,
      entry.toStage,
      entry.note,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [header, ...rows].join('\n');
}

export function exportSummaryAsText(records = [], auditLog = []) {
  const lines = [
    'Civic Help Setu — Child Welfare Service Referral Directory Governance Summary',
    'NOTICE: Informational guidance only. Not an official decision or submission.',
    'PRIVACY: Section 74 JJ Act compliant. Transmitted: false (local export only).',
    `Records: ${records.length} | Audit events: ${auditLog.length}`,
    '',
    ...records.map(
      (r) =>
        `[${r.id}] v${r.version} (${r.stage}) — ${r.title} | Source: ${r.source?.url || 'N/A'} | Verified: ${r.source?.lastVerifiedDate || 'MISSING'}`,
    ),
  ];
  return lines.join('\n');
}

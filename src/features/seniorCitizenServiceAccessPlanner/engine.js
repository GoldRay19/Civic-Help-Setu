/**
 * @file engine.js
 * @description Core domain engine for the Senior Citizen Service Access
 * Coordination and Escalation Planner (#7502): freshness/uncertainty derivation,
 * informational escalation timeline calculator, separation-of-duties (SoD) checks,
 * publish readiness gates, role-guarded workflow transitions, ambiguity hold &
 * resolution, immutable version diffing, non-destructive rollback drafts, local
 * correction drafts, filtering, KPI metrics, and safe local-only exports.
 */

import {
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_STATUSES,
  GATE_STATUSES,
  GOVERNANCE_ROLES,
  POLICY_BOUNDS,
  REVIEW_GATES,
  ROLE_DEFINITIONS,
  UNCERTAINTY_STATES,
  WORKFLOW_STAGES,
  getAllowedTransitionsForStage,
  isValidIsoDate,
  validatePolicyConfig,
} from './schema.js';
import {
  detectSensitiveCaseDetails,
  isValidMaskedHandle,
  neutralizeCsvCell,
  redactSensitiveText,
  validateIntakePrivacy,
  validateOfficialSourceUrl,
} from './privacy.js';

function diffDays(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / 86400000);
}

function cloneRecord(record) {
  return {
    ...record,
    sources: (record.sources || []).map((s) => ({ ...s })),
    escalationSteps: (record.escalationSteps || []).map((step) => ({ ...step })),
    gates: Object.fromEntries(
      Object.entries(record.gates || {}).map(([key, value]) => [key, { ...value }]),
    ),
    ambiguities: (record.ambiguities || []).map((amb) => ({ ...amb })),
    versions: (record.versions || []).map((ver) => ({
      ...ver,
      snapshot: { ...(ver.snapshot || {}) },
    })),
  };
}

function makeSnapshot(record) {
  return {
    stage: record.stage,
    title: record.title,
    jurisdictionLabel: record.jurisdictionLabel,
    offlineFallback: record.offlineFallback,
    informationalDisclaimer: record.informationalDisclaimer,
  };
}

function nextVersionNumber(record) {
  const maxVer = (record.versions || []).reduce(
    (max, item) => (typeof item.version === 'number' && item.version > max ? item.version : max),
    0,
  );
  return maxVer + 1;
}

function appendAudit(store, entry) {
  const id = `AUD-${String((store.auditLog?.length || 0) + 1).padStart(4, '0')}`;
  return [
    {
      id,
      at: entry.at,
      actorHandle: redactSensitiveText(entry.actorHandle || 'UNKNOWN'),
      role: entry.role || 'unknown',
      recordId: entry.recordId || 'POLICY',
      action: redactSensitiveText(entry.action || ''),
      detail: redactSensitiveText(entry.detail || ''),
    },
    ...(store.auditLog || []),
  ];
}

export function evaluateSourceFreshness(source, asOfDate = '2026-12-29', cadenceDays = POLICY_BOUNDS.FRESH_MAX_DAYS) {
  if (!source || typeof source !== 'object') {
    return {
      state: UNCERTAINTY_STATES.SOURCE_UNAVAILABLE,
      ageDays: null,
      reason: 'Source metadata is missing.',
    };
  }
  if (source.availability === 'unavailable') {
    return {
      state: UNCERTAINTY_STATES.SOURCE_UNAVAILABLE,
      ageDays: null,
      reason: 'Official source endpoint was reported unavailable during verification.',
    };
  }
  if (typeof source.conflictNote === 'string' && source.conflictNote.trim().length > 0) {
    return {
      state: UNCERTAINTY_STATES.CONFLICTING_SOURCES,
      ageDays: diffDays(source.verifiedDate, asOfDate),
      reason: source.conflictNote.trim(),
    };
  }
  if (
    !isValidIsoDate(source.publishedDate) ||
    !isValidIsoDate(source.effectiveDate) ||
    !isValidIsoDate(source.verifiedDate)
  ) {
    return {
      state: UNCERTAINTY_STATES.DATES_INCOMPLETE,
      ageDays: diffDays(source.verifiedDate, asOfDate),
      reason: 'Published, effective, or verified date is missing or invalid.',
    };
  }
  const ageDays = diffDays(source.verifiedDate, asOfDate);
  if (ageDays === null || ageDays < 0) {
    return {
      state: UNCERTAINTY_STATES.DATES_INCOMPLETE,
      ageDays,
      reason: 'Verification date is in the future relative to reference date.',
    };
  }
  const freshLimit = Math.min(Math.max(cadenceDays, POLICY_BOUNDS.MIN_CADENCE_DAYS), POLICY_BOUNDS.FRESH_MAX_DAYS);
  if (ageDays > POLICY_BOUNDS.AGING_MAX_DAYS) {
    return {
      state: UNCERTAINTY_STATES.STALE,
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${POLICY_BOUNDS.AGING_MAX_DAYS}-day stale cutoff).`,
    };
  }
  if (ageDays > freshLimit) {
    return {
      state: UNCERTAINTY_STATES.AGING,
      ageDays,
      reason: `Last verified ${ageDays} days ago (past ${freshLimit}-day fresh window).`,
    };
  }
  return {
    state: UNCERTAINTY_STATES.VERIFIED_FRESH,
    ageDays,
    reason: `Verified ${ageDays} days ago with complete source dates.`,
  };
}

const UNCERTAINTY_PRIORITY = [
  UNCERTAINTY_STATES.SOURCE_UNAVAILABLE,
  UNCERTAINTY_STATES.CONFLICTING_SOURCES,
  UNCERTAINTY_STATES.STALE,
  UNCERTAINTY_STATES.DATES_INCOMPLETE,
  UNCERTAINTY_STATES.AGING,
  UNCERTAINTY_STATES.VERIFIED_FRESH,
];

export function deriveRecordUncertainty(record, policy, asOfDate = '2026-12-29') {
  const cadenceDays = policy?.reviewCadenceDays || POLICY_BOUNDS.FRESH_MAX_DAYS;
  const openBlocking = (record.ambiguities || []).some(
    (amb) => amb.status === AMBIGUITY_STATUSES.OPEN && amb.severity === AMBIGUITY_SEVERITIES.BLOCKING,
  );
  const evaluations = (record.sources || []).map((source) => ({
    sourceId: source.id,
    title: source.title,
    ...evaluateSourceFreshness(source, asOfDate, cadenceDays),
  }));

  let worstState = UNCERTAINTY_STATES.VERIFIED_FRESH;
  if (evaluations.length === 0) {
    worstState = UNCERTAINTY_STATES.SOURCE_UNAVAILABLE;
  } else {
    for (const candidate of UNCERTAINTY_PRIORITY) {
      if (evaluations.some((ev) => ev.state === candidate)) {
        worstState = candidate;
        break;
      }
    }
  }
  if (openBlocking && worstState === UNCERTAINTY_STATES.VERIFIED_FRESH) {
    worstState = UNCERTAINTY_STATES.CONFLICTING_SOURCES;
  }

  return {
    state: worstState,
    openBlockingCount: (record.ambiguities || []).filter(
      (amb) => amb.status === AMBIGUITY_STATUSES.OPEN && amb.severity === AMBIGUITY_SEVERITIES.BLOCKING,
    ).length,
    evaluations,
  };
}

/**
 * Calculates cumulative non-binding escalation checkpoints from a starting date.
 * Explicitly labelled informational only — official SLA clocks belong to authorities.
 */
export function computeEscalationTimeline(escalationSteps = [], startDateIso = '2026-12-29') {
  const validStart = isValidIsoDate(startDateIso);
  const baseMs = validStart ? Date.parse(`${startDateIso}T00:00:00Z`) : null;
  let cumulativeDays = 0;

  return {
    informationalOnly: true,
    startDate: validStart ? startDateIso : '',
    disclaimer:
      'Estimated calendar checkpoints for personal planning only. Official deadlines and statutory clocks depend on the competent authority and receipt date.',
    steps: (escalationSteps || []).map((step) => {
      const waitDays = typeof step.targetWindowDays === 'number' && step.targetWindowDays >= 0
        ? step.targetWindowDays
        : null;
      if (waitDays !== null) {
        cumulativeDays += waitDays;
      }
      const estimatedDate =
        baseMs !== null && waitDays !== null
          ? new Date(baseMs + cumulativeDays * 86400000).toISOString().slice(0, 10)
          : '';
      return {
        level: step.level,
        authority: step.authority,
        channel: step.channel,
        targetWindowDays: waitDays,
        cumulativeDays: waitDays !== null ? cumulativeDays : null,
        estimatedDate,
        expectedOutput: step.expectedOutput || '',
      };
    }),
    totalEstimatedDays: cumulativeDays,
  };
}

export function checkSeparationOfDuties(record, actorHandle, targetGateId = null) {
  const normalized = (actorHandle || '').trim();
  if (!isValidMaskedHandle(normalized)) {
    return {
      allowed: false,
      reason: 'Use a valid masked handle (e.g. SC-SRC-01). Personal names or emails are not permitted.',
    };
  }
  if (normalized === record.drafterHandle) {
    return {
      allowed: false,
      reason: `Separation of duties: drafter handle ${normalized} cannot approve its own coordination record.`,
    };
  }
  if (targetGateId) {
    const duplicateGate = REVIEW_GATES.find(
      (gate) =>
        gate.id !== targetGateId &&
        record.gates?.[gate.id]?.status === GATE_STATUSES.APPROVED &&
        record.gates?.[gate.id]?.reviewerHandle === normalized,
    );
    if (duplicateGate) {
      return {
        allowed: false,
        reason: `Separation of duties: handle ${normalized} already approved "${duplicateGate.label}". Assign a distinct reviewer.`,
      };
    }
  }
  return { allowed: true, reason: '' };
}

export function evaluatePublishReadiness(record, policy, asOfDate = '2026-12-29') {
  const blockers = [];
  const warnings = [];
  const minReviewers = policy?.minDistinctReviewers || 2;

  const approvedHandles = new Set();
  REVIEW_GATES.forEach((gate) => {
    const entry = record.gates?.[gate.id];
    if (!entry || entry.status !== GATE_STATUSES.APPROVED) {
      blockers.push(`Review gate pending: ${gate.label}.`);
    } else if (entry.reviewerHandle) {
      approvedHandles.add(entry.reviewerHandle);
    }
  });

  if (approvedHandles.size < minReviewers) {
    blockers.push(
      `Quorum not met: ${approvedHandles.size}/${minReviewers} distinct reviewer handles approved.`,
    );
  }
  if (approvedHandles.has(record.drafterHandle)) {
    blockers.push('Separation of duties violation: drafter handle appears in gate approvals.');
  }

  const openBlocking = (record.ambiguities || []).filter(
    (amb) => amb.status === AMBIGUITY_STATUSES.OPEN && amb.severity === AMBIGUITY_SEVERITIES.BLOCKING,
  );
  if (openBlocking.length > 0) {
    blockers.push(`${openBlocking.length} blocking ambiguity flag(s) remain open.`);
  }

  const uncertainty = deriveRecordUncertainty(record, policy, asOfDate);
  if (
    uncertainty.state === UNCERTAINTY_STATES.STALE ||
    uncertainty.state === UNCERTAINTY_STATES.SOURCE_UNAVAILABLE ||
    uncertainty.state === UNCERTAINTY_STATES.DATES_INCOMPLETE ||
    uncertainty.state === UNCERTAINTY_STATES.CONFLICTING_SOURCES
  ) {
    blockers.push(`Source uncertainty blocks publish: ${uncertainty.state}.`);
  } else if (uncertainty.state === UNCERTAINTY_STATES.AGING) {
    warnings.push('Source is aging; schedule re-verification before next review cycle.');
  }

  (record.sources || []).forEach((source) => {
    const urlCheck = validateOfficialSourceUrl(source.url);
    if (!urlCheck.valid) {
      blockers.push(`Invalid official URL on "${source.title}": ${urlCheck.reason}`);
    }
  });

  if (policy?.requireOfflineFallback && (!record.offlineFallback || record.offlineFallback.trim().length < 15)) {
    blockers.push('Offline/phone fallback guidance is required for senior citizen accessibility.');
  }

  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    distinctReviewerCount: approvedHandles.size,
    uncertainty,
  };
}

export function applyWorkflowTransition(
  store,
  { recordId, toStage, role, actorHandle, note = '', asOfDate = '2026-12-29' },
) {
  const index = store.records.findIndex((item) => item.id === recordId);
  if (index === -1) {
    return { ok: false, error: `Record ${recordId} not found.`, store };
  }
  const roleDef = ROLE_DEFINITIONS[role];
  if (!roleDef) {
    return { ok: false, error: 'Unknown governance role.', store };
  }
  if (!isValidMaskedHandle(actorHandle)) {
    return {
      ok: false,
      error: 'Enter a valid masked actor handle (e.g. SC-SRC-01) without personal details.',
      store,
    };
  }

  const sensitivity = detectSensitiveCaseDetails(note);
  if (sensitivity.hasRisk) {
    return {
      ok: false,
      error: `Review note blocked for privacy: ${sensitivity.findings.map((f) => f.label).join('; ')}.`,
      store,
    };
  }

  const current = store.records[index];
  const transition = getAllowedTransitionsForStage(current.stage).find((item) => item.to === toStage);
  if (!transition) {
    return {
      ok: false,
      error: `Transition from "${current.stage}" to "${toStage}" is not permitted.`,
      store,
    };
  }
  if (!transition.allowedRoles.includes(role)) {
    return {
      ok: false,
      error: `Role "${roleDef.shortLabel}" is not authorized to perform "${transition.label}".`,
      store,
    };
  }

  if (transition.requiredGate) {
    const sod = checkSeparationOfDuties(current, actorHandle, transition.requiredGate);
    if (!sod.allowed) {
      return { ok: false, error: sod.reason, store };
    }
  }

  const policy = store.policies[current.jurisdictionTier];
  if (transition.requiresPublishReadiness) {
    const readiness = evaluatePublishReadiness(current, policy, asOfDate);
    if (!readiness.ready) {
      return {
        ok: false,
        error: `Cannot publish yet: ${readiness.blockers[0]}`,
        blockers: readiness.blockers,
        store,
      };
    }
  }

  const updated = cloneRecord(current);
  const safeNote = redactSensitiveText(note);
  updated.stage = toStage;

  if (transition.requiredGate) {
    updated.gates[transition.requiredGate] = {
      status: GATE_STATUSES.APPROVED,
      reviewerHandle: actorHandle.trim(),
      reviewedAt: asOfDate,
      note: safeNote || `Approved by ${actorHandle.trim()}.`,
    };
  }
  if (transition.rejectGate) {
    updated.gates[transition.rejectGate] = {
      status: GATE_STATUSES.REJECTED,
      reviewerHandle: actorHandle.trim(),
      reviewedAt: asOfDate,
      note: safeNote || `Returned for revision by ${actorHandle.trim()}.`,
    };
  }

  updated.versions.push({
    version: nextVersionNumber(updated),
    updatedAt: asOfDate,
    actorHandle: actorHandle.trim(),
    summary: safeNote || transition.label,
    snapshot: makeSnapshot(updated),
  });

  const nextRecords = [...store.records];
  nextRecords[index] = updated;
  return {
    ok: true,
    error: '',
    store: {
      ...store,
      records: nextRecords,
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle: actorHandle.trim(),
        role,
        recordId,
        action: transition.label,
        detail: `${current.stage} -> ${toStage}${safeNote ? ` | ${safeNote}` : ''}`,
      }),
    },
  };
}

export function raiseAmbiguityFlag(
  store,
  {
    recordId,
    role,
    actorHandle,
    severity = AMBIGUITY_SEVERITIES.BLOCKING,
    summary = '',
    sourceNote = '',
    autoHold = true,
    asOfDate = '2026-12-29',
  },
) {
  const roleDef = ROLE_DEFINITIONS[role];
  if (!roleDef || !roleDef.canRaiseAmbiguity) {
    return { ok: false, error: 'Current role cannot raise ambiguity flags.', store };
  }
  if (!isValidMaskedHandle(actorHandle)) {
    return { ok: false, error: 'Provide a valid masked handle (e.g. SC-SRC-01).', store };
  }
  if (typeof summary !== 'string' || summary.trim().length < 8) {
    return { ok: false, error: 'Ambiguity summary must be at least 8 characters.', store };
  }
  const sensitivity = detectSensitiveCaseDetails(`${summary}\n${sourceNote}`);
  if (sensitivity.hasRisk) {
    return {
      ok: false,
      error: `Ambiguity note blocked for privacy: ${sensitivity.findings.map((f) => f.label).join('; ')}.`,
      store,
    };
  }

  const index = store.records.findIndex((item) => item.id === recordId);
  if (index === -1) return { ok: false, error: 'Record not found.', store };

  const updated = cloneRecord(store.records[index]);
  const flagId = `AMB-SC-${String(updated.ambiguities.length + 1).padStart(2, '0')}`;
  updated.ambiguities.push({
    id: flagId,
    severity: Object.values(AMBIGUITY_SEVERITIES).includes(severity)
      ? severity
      : AMBIGUITY_SEVERITIES.BLOCKING,
    status: AMBIGUITY_STATUSES.OPEN,
    summary: redactSensitiveText(summary),
    sourceNote: redactSensitiveText(sourceNote),
    raisedBy: actorHandle.trim(),
    raisedAt: asOfDate,
    resolutionNote: '',
  });

  if (
    autoHold &&
    severity === AMBIGUITY_SEVERITIES.BLOCKING &&
    updated.stage !== WORKFLOW_STAGES.ARCHIVED
  ) {
    updated.stage = WORKFLOW_STAGES.AMBIGUITY_HOLD;
  }

  updated.versions.push({
    version: nextVersionNumber(updated),
    updatedAt: asOfDate,
    actorHandle: actorHandle.trim(),
    summary: `Raised ambiguity flag ${flagId}: ${redactSensitiveText(summary)}`,
    snapshot: makeSnapshot(updated),
  });

  const nextRecords = [...store.records];
  nextRecords[index] = updated;
  return {
    ok: true,
    error: '',
    flagId,
    store: {
      ...store,
      records: nextRecords,
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle: actorHandle.trim(),
        role,
        recordId,
        action: `Ambiguity Raised (${flagId})`,
        detail: `${severity} | autoHold=${autoHold && severity === AMBIGUITY_SEVERITIES.BLOCKING}`,
      }),
    },
  };
}

export function resolveAmbiguityFlag(
  store,
  {
    recordId,
    flagId,
    role,
    actorHandle,
    resolutionType = AMBIGUITY_STATUSES.RESOLVED,
    resolutionNote = '',
    publicDisclaimerAppend = '',
    asOfDate = '2026-12-29',
  },
) {
  if (
    resolutionType === AMBIGUITY_STATUSES.ACCEPTED_WITH_DISCLAIMER &&
    role !== GOVERNANCE_ROLES.PUBLISHING_APPROVER
  ) {
    return {
      ok: false,
      error: 'Only Publishing Approver can accept an ambiguity with a public disclaimer.',
      store,
    };
  }
  if (
    ![
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
      GOVERNANCE_ROLES.ESCALATION_REVIEWER,
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    ].includes(role)
  ) {
    return { ok: false, error: 'Current role cannot resolve ambiguity flags.', store };
  }
  if (!isValidMaskedHandle(actorHandle)) {
    return { ok: false, error: 'Provide a valid masked handle (e.g. SC-APP-01).', store };
  }
  if (typeof resolutionNote !== 'string' || resolutionNote.trim().length < 6) {
    return { ok: false, error: 'Resolution rationale must be at least 6 characters.', store };
  }
  const sensitivity = detectSensitiveCaseDetails(`${resolutionNote}\n${publicDisclaimerAppend}`);
  if (sensitivity.hasRisk) {
    return {
      ok: false,
      error: `Resolution text blocked for privacy: ${sensitivity.findings.map((f) => f.label).join('; ')}.`,
      store,
    };
  }

  const index = store.records.findIndex((item) => item.id === recordId);
  if (index === -1) return { ok: false, error: 'Record not found.', store };

  const updated = cloneRecord(store.records[index]);
  const flag = updated.ambiguities.find((item) => item.id === flagId);
  if (!flag) return { ok: false, error: `Ambiguity flag ${flagId} not found.`, store };

  flag.status = resolutionType;
  flag.resolutionNote = redactSensitiveText(resolutionNote);

  if (resolutionType === AMBIGUITY_STATUSES.ACCEPTED_WITH_DISCLAIMER) {
    const addendum = redactSensitiveText(
      publicDisclaimerAppend || `Note (${flagId}): ${resolutionNote}`,
    );
    updated.informationalDisclaimer = `${updated.informationalDisclaimer} ${addendum}`.trim();
  }

  updated.versions.push({
    version: nextVersionNumber(updated),
    updatedAt: asOfDate,
    actorHandle: actorHandle.trim(),
    summary: `Ambiguity ${flagId} marked ${resolutionType}.`,
    snapshot: makeSnapshot(updated),
  });

  const nextRecords = [...store.records];
  nextRecords[index] = updated;
  return {
    ok: true,
    error: '',
    store: {
      ...store,
      records: nextRecords,
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle: actorHandle.trim(),
        role,
        recordId,
        action: `Ambiguity ${resolutionType === AMBIGUITY_STATUSES.RESOLVED ? 'Resolved' : 'Accepted w/ Disclaimer'}`,
        detail: `${flagId} | ${redactSensitiveText(resolutionNote)}`,
      }),
    },
  };
}

export function diffRecordVersions(record, fromVersion, toVersion) {
  const verA = (record.versions || []).find((item) => item.version === Number(fromVersion));
  const verB = (record.versions || []).find((item) => item.version === Number(toVersion));
  if (!verA || !verB) {
    return { valid: false, changes: [] };
  }
  const fields = ['stage', 'title', 'jurisdictionLabel', 'offlineFallback', 'informationalDisclaimer'];
  const changes = fields
    .filter((field) => (verA.snapshot?.[field] || '') !== (verB.snapshot?.[field] || ''))
    .map((field) => ({
      field,
      before: verA.snapshot?.[field] || '',
      after: verB.snapshot?.[field] || '',
    }));
  return { valid: true, from: verA.version, to: verB.version, changes };
}

/**
 * Non-destructive rollback: keeps every prior version snapshot intact, appends
 * a new draft version restoring selected fields, and resets all review gates to
 * pending so changes must re-pass independent review.
 */
export function createRollbackDraft(store, { recordId, targetVersion, role, actorHandle, asOfDate = '2026-12-29' }) {
  if (![GOVERNANCE_ROLES.PUBLISHING_APPROVER, GOVERNANCE_ROLES.CASE_DRAFTER].includes(role)) {
    return { ok: false, error: 'Only Drafter or Publishing Approver can create a rollback draft.', store };
  }
  if (!isValidMaskedHandle(actorHandle)) {
    return { ok: false, error: 'Provide a valid masked handle.', store };
  }
  const index = store.records.findIndex((item) => item.id === recordId);
  if (index === -1) return { ok: false, error: 'Record not found.', store };

  const current = store.records[index];
  const target = (current.versions || []).find((ver) => ver.version === Number(targetVersion));
  if (!target) return { ok: false, error: `Version v${targetVersion} not found.`, store };

  const updated = cloneRecord(current);
  updated.stage = WORKFLOW_STAGES.DRAFT;
  if (target.snapshot?.title) updated.title = target.snapshot.title;
  if (target.snapshot?.jurisdictionLabel) updated.jurisdictionLabel = target.snapshot.jurisdictionLabel;
  if (target.snapshot?.offlineFallback) updated.offlineFallback = target.snapshot.offlineFallback;
  if (target.snapshot?.informationalDisclaimer) {
    updated.informationalDisclaimer = target.snapshot.informationalDisclaimer;
  }
  REVIEW_GATES.forEach((gate) => {
    updated.gates[gate.id] = {
      status: GATE_STATUSES.PENDING,
      reviewerHandle: '',
      reviewedAt: '',
      note: `Reset after non-destructive rollback draft from v${target.version}.`,
    };
  });
  updated.versions.push({
    version: nextVersionNumber(updated),
    updatedAt: asOfDate,
    actorHandle: actorHandle.trim(),
    summary: `Non-destructive rollback draft restored from v${target.version}; review gates reset to pending.`,
    snapshot: makeSnapshot(updated),
  });

  const nextRecords = [...store.records];
  nextRecords[index] = updated;
  return {
    ok: true,
    error: '',
    store: {
      ...store,
      records: nextRecords,
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle: actorHandle.trim(),
        role,
        recordId,
        action: 'Non-Destructive Rollback Draft',
        detail: `Restored fields from v${target.version}; prior versions preserved and gates reset.`,
      }),
    },
  };
}

export function updateJurisdictionPolicy(store, { role, actorHandle, patch, asOfDate = '2026-12-29' }) {
  if (role !== GOVERNANCE_ROLES.PUBLISHING_APPROVER) {
    return { ok: false, error: 'Only Publishing Approver can modify jurisdiction policies.', store };
  }
  if (!isValidMaskedHandle(actorHandle)) {
    return { ok: false, error: 'Provide a valid masked handle.', store };
  }
  const check = validatePolicyConfig(patch);
  if (!check.valid) {
    return { ok: false, error: check.errors.join(' '), store };
  }
  const sensitivity = detectSensitiveCaseDetails(patch.disclaimerText);
  if (sensitivity.hasRisk) {
    return {
      ok: false,
      error: `Policy disclaimer blocked for privacy: ${sensitivity.findings.map((f) => f.label).join('; ')}.`,
      store,
    };
  }
  return {
    ok: true,
    error: '',
    store: {
      ...store,
      policies: {
        ...store.policies,
        [patch.tier]: {
          ...patch,
          disclaimerText: redactSensitiveText(patch.disclaimerText),
        },
      },
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle: actorHandle.trim(),
        role,
        recordId: `POLICY:${patch.tier}`,
        action: 'Jurisdiction Policy Updated',
        detail: `cadence=${patch.reviewCadenceDays}d, quorum=${patch.minDistinctReviewers}, window=${patch.defaultEscalationWindowDays}d`,
      }),
    },
  };
}

export function createDraftCoordinationRecord(store, { input, role, actorHandle, asOfDate = '2026-12-29' }) {
  if (![GOVERNANCE_ROLES.CASE_DRAFTER, GOVERNANCE_ROLES.PUBLISHING_APPROVER].includes(role)) {
    return { ok: false, error: 'Switch to Drafter or Approver role to create a new coordination plan.', store };
  }
  if (!isValidMaskedHandle(actorHandle)) {
    return { ok: false, error: 'Enter a valid masked handle (e.g. SC-DFT-03).', store };
  }

  const privacyCheck = validateIntakePrivacy(input);
  if (!privacyCheck.allowed) {
    return { ok: false, error: privacyCheck.errors.join(' '), store };
  }

  const errors = [];
  if (!input.title || input.title.trim().length < 6) {
    errors.push('Title must be at least 6 characters.');
  }
  if (!input.jurisdictionLabel || input.jurisdictionLabel.trim().length < 3) {
    errors.push('Jurisdiction label is required.');
  }
  if (!input.officialAuthority || input.officialAuthority.trim().length < 4) {
    errors.push('Official authority name is required.');
  }
  if (!input.sourceUrl) {
    errors.push('An official HTTPS .gov.in or .nic.in source URL is required.');
  }
  if (errors.length > 0) {
    return { ok: false, error: errors.join(' '), store };
  }

  const urlCheck = validateOfficialSourceUrl(input.sourceUrl);
  if (!urlCheck.valid) {
    return { ok: false, error: `Source URL rejected: ${urlCheck.reason}`, store };
  }

  const seq = String(store.records.length + 1).padStart(3, '0');
  const id = `SC-NEW-${seq}`;
  const defaultDisclaimer =
    store.policies[input.jurisdictionTier]?.disclaimerText ||
    'Informational guidance only — never an official decision or submission.';
  const disclaimer = redactSensitiveText(input.informationalDisclaimer || defaultDisclaimer);
  const offlineFallback = redactSensitiveText(
    input.offlineFallback || 'Call Elderline 14567 or visit the District Social Welfare Officer desk.',
  );

  const newRecord = {
    id,
    title: redactSensitiveText(input.title),
    summary: redactSensitiveText(input.summary || input.title),
    jurisdictionTier: input.jurisdictionTier,
    jurisdictionLabel: redactSensitiveText(input.jurisdictionLabel),
    serviceDomain: input.serviceDomain,
    officialAuthority: redactSensitiveText(input.officialAuthority),
    stage: WORKFLOW_STAGES.DRAFT,
    drafterHandle: actorHandle.trim(),
    informationalDisclaimer: disclaimer,
    offlineFallback,
    sources: [
      {
        id: `src-${id.toLowerCase()}-1`,
        title: redactSensitiveText(input.sourceTitle || input.officialAuthority),
        url: urlCheck.normalized,
        publishedDate: isValidIsoDate(input.publishedDate) ? input.publishedDate : '',
        effectiveDate: isValidIsoDate(input.effectiveDate) ? input.effectiveDate : '',
        verifiedDate: isValidIsoDate(input.verifiedDate) ? input.verifiedDate : '',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: redactSensitiveText(input.level1Authority || input.officialAuthority),
        channel: redactSensitiveText(input.level1Channel || 'In-person desk or official portal'),
        targetWindowDays: Number.isInteger(Number(input.level1Days)) ? Math.max(0, Math.min(180, Number(input.level1Days))) : 15,
        expectedOutput: 'Dated acknowledgment or initial guidance response',
      },
      {
        level: 2,
        authority: redactSensitiveText(input.level2Authority || 'District Social Welfare Officer / Appellate Desk'),
        channel: 'Written representation or official grievance portal',
        targetWindowDays: 30,
        expectedOutput: 'Review by higher authority (informational estimate only)',
      },
    ],
    gates: {
      source_verification: { status: GATE_STATUSES.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
      escalation_authority: { status: GATE_STATUSES.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
      accessibility_disclaimer: { status: GATE_STATUSES.PENDING, reviewerHandle: '', reviewedAt: '', note: '' },
    },
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: asOfDate,
        actorHandle: actorHandle.trim(),
        summary: 'Initial coordination draft created via privacy-checked intake.',
        snapshot: {
          stage: WORKFLOW_STAGES.DRAFT,
          title: redactSensitiveText(input.title),
          jurisdictionLabel: redactSensitiveText(input.jurisdictionLabel),
          offlineFallback,
          informationalDisclaimer: disclaimer,
        },
      },
    ],
  };

  return {
    ok: true,
    error: '',
    recordId: id,
    warnings: privacyCheck.warnings,
    store: {
      ...store,
      records: [newRecord, ...store.records],
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle: actorHandle.trim(),
        role,
        recordId: id,
        action: 'Draft Created',
        detail: `${newRecord.jurisdictionTier} | ${newRecord.serviceDomain}`,
      }),
    },
  };
}

export function buildLocalCorrectionDraft(store, { recordId, issueSummary, proposedUrl = '', actorHandle = 'SC-CIT-01', asOfDate = '2026-12-29' }) {
  if (!issueSummary || issueSummary.trim().length < 10) {
    return { ok: false, error: 'Describe the correction needed (at least 10 characters).', store };
  }
  const sensitivity = detectSensitiveCaseDetails(issueSummary);
  if (sensitivity.hasRisk) {
    return {
      ok: false,
      error: `Correction draft blocked for privacy: ${sensitivity.findings.map((f) => f.label).join('; ')}.`,
      store,
    };
  }
  if (proposedUrl) {
    const urlCheck = validateOfficialSourceUrl(proposedUrl);
    if (!urlCheck.valid) {
      return { ok: false, error: `Proposed URL rejected: ${urlCheck.reason}`, store };
    }
  }
  const draft = {
    id: `COR-${String((store.correctionDrafts?.length || 0) + 1).padStart(3, '0')}`,
    recordId: recordId || 'GENERAL',
    summary: redactSensitiveText(issueSummary),
    proposedOfficialUrl: proposedUrl.trim(),
    createdAt: asOfDate,
    createdBy: redactSensitiveText(actorHandle),
    transmitted: false,
    notice: 'Stored locally only — NOT transmitted to any server or government office.',
  };

  return {
    ok: true,
    error: '',
    draft,
    store: {
      ...store,
      correctionDrafts: [draft, ...(store.correctionDrafts || [])],
      auditLog: appendAudit(store, {
        at: asOfDate,
        actorHandle,
        role: GOVERNANCE_ROLES.CITIZEN_COORDINATOR,
        recordId: draft.recordId,
        action: 'Local Correction Draft Saved',
        detail: 'transmitted=false',
      }),
    },
  };
}

export function filterRecords(records, policies, filters = {}, asOfDate = '2026-12-29') {
  const query = (filters.query || '').trim().toLowerCase();
  return (records || []).filter((record) => {
    if (filters.stage && filters.stage !== 'all' && record.stage !== filters.stage) {
      return false;
    }
    if (filters.tier && filters.tier !== 'all' && record.jurisdictionTier !== filters.tier) {
      return false;
    }
    if (filters.domain && filters.domain !== 'all' && record.serviceDomain !== filters.domain) {
      return false;
    }
    if (filters.uncertainty && filters.uncertainty !== 'all') {
      const derived = deriveRecordUncertainty(record, policies[record.jurisdictionTier], asOfDate);
      if (derived.state !== filters.uncertainty) return false;
    }
    if (query) {
      const haystack = [
        record.id,
        record.title,
        record.summary,
        record.jurisdictionLabel,
        record.officialAuthority,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function computePlannerMetrics(records, policies, asOfDate = '2026-12-29') {
  const stats = {
    total: records.length,
    published: 0,
    ambiguityHold: 0,
    readyForPublish: 0,
    needsAttention: 0,
    openBlockingAmbiguities: 0,
    staleOrUnavailable: 0,
  };
  records.forEach((record) => {
    if (record.stage === WORKFLOW_STAGES.PUBLISHED) stats.published += 1;
    if (record.stage === WORKFLOW_STAGES.AMBIGUITY_HOLD) stats.ambiguityHold += 1;
    if (record.stage === WORKFLOW_STAGES.READY_FOR_PUBLISH) stats.readyForPublish += 1;

    const uncertainty = deriveRecordUncertainty(record, policies[record.jurisdictionTier], asOfDate);
    stats.openBlockingAmbiguities += uncertainty.openBlockingCount;
    if (
      uncertainty.state === UNCERTAINTY_STATES.STALE ||
      uncertainty.state === UNCERTAINTY_STATES.SOURCE_UNAVAILABLE ||
      uncertainty.state === UNCERTAINTY_STATES.DATES_INCOMPLETE ||
      uncertainty.state === UNCERTAINTY_STATES.CONFLICTING_SOURCES
    ) {
      stats.needsAttention += 1;
    }
    if (
      uncertainty.state === UNCERTAINTY_STATES.STALE ||
      uncertainty.state === UNCERTAINTY_STATES.SOURCE_UNAVAILABLE
    ) {
      stats.staleOrUnavailable += 1;
    }
  });
  return stats;
}

export function buildJsonExport(store) {
  return JSON.stringify(
    {
      schemaVersion: store.schemaVersion,
      feature: 'senior-citizen-service-access-coordination-escalation-planner',
      transmitted: false,
      informationalOnly: true,
      disclaimer:
        'Local informational snapshot only. Contains no credentials or beneficiary case data and is not an official government filing.',
      records: store.records.map((record) => ({
        id: record.id,
        title: redactSensitiveText(record.title),
        stage: record.stage,
        jurisdictionTier: record.jurisdictionTier,
        jurisdictionLabel: redactSensitiveText(record.jurisdictionLabel),
        serviceDomain: record.serviceDomain,
        officialAuthority: redactSensitiveText(record.officialAuthority),
        sources: record.sources.map((s) => ({
          title: redactSensitiveText(s.title),
          url: s.url,
          publishedDate: s.publishedDate,
          effectiveDate: s.effectiveDate,
          verifiedDate: s.verifiedDate,
          availability: s.availability,
        })),
        escalationSteps: record.escalationSteps,
        informationalDisclaimer: redactSensitiveText(record.informationalDisclaimer),
      })),
      auditCount: store.auditLog.length,
    },
    null,
    2,
  );
}

export function exportAuditLogAsCsv(auditLog = []) {
  const header = ['id', 'at', 'actorHandle', 'role', 'recordId', 'action', 'detail', 'transmitted'];
  const rows = auditLog.map((entry) => [
    neutralizeCsvCell(entry.id),
    neutralizeCsvCell(entry.at),
    neutralizeCsvCell(redactSensitiveText(entry.actorHandle)),
    neutralizeCsvCell(entry.role),
    neutralizeCsvCell(entry.recordId),
    neutralizeCsvCell(redactSensitiveText(entry.action)),
    neutralizeCsvCell(redactSensitiveText(entry.detail)),
    neutralizeCsvCell('false'),
  ]);
  return [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export function buildPlainTextChecklist(record, policy, asOfDate = '2026-12-29') {
  const uncertainty = deriveRecordUncertainty(record, policy, asOfDate);
  const timeline = computeEscalationTimeline(record.escalationSteps, asOfDate);
  const lines = [
    `SENIOR CITIZEN SERVICE ACCESS & ESCALATION SUMMARY (INFORMATIONAL ONLY)`,
    `transmitted: false`,
    `Record: ${record.id} — ${redactSensitiveText(record.title)}`,
    `Stage: ${record.stage} | Uncertainty: ${uncertainty.state}`,
    `Jurisdiction: ${redactSensitiveText(record.jurisdictionLabel)}`,
    `Authority: ${redactSensitiveText(record.officialAuthority)}`,
    ``,
    `OFFICIAL SOURCES:`,
    ...(record.sources || []).map(
      (s) =>
        `- ${redactSensitiveText(s.title)}: ${s.url} (published: ${s.publishedDate || 'missing'}, effective: ${s.effectiveDate || 'missing'}, verified: ${s.verifiedDate || 'missing'})`,
    ),
    ``,
    `ESCALATION LADDER (NON-BINDING PLANNING CHECKPOINTS):`,
    ...timeline.steps.map(
      (step) =>
        `Level ${step.level}: ${redactSensitiveText(step.authority)} via ${redactSensitiveText(step.channel)} (~${step.targetWindowDays ?? 'TBD'}d; est. ${step.estimatedDate || 'TBD'})`,
    ),
    ``,
    `OFFLINE / PHONE FALLBACK:`,
    redactSensitiveText(record.offlineFallback),
    ``,
    `EMERGENCY: Call 14567 (Elderline) or 112 (24x7 Emergency).`,
    `DISCLAIMER: ${redactSensitiveText(record.informationalDisclaimer)}`,
  ];
  return lines.join('\n');
}

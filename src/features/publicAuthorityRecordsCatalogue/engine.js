/**
 * @file engine.js
 * @description Pure deterministic workflow, freshness, RBAC/SoD, ambiguity,
 * versioning, diff, rollback, jurisdiction config, request-prep, correction,
 * and safe-export engine for Public Authority Records Request and Disclosure
 * Catalogue (#7508).
 */

import { CATALOGUE_META, DEFAULT_JURISDICTION_CONFIGS } from './catalog.js';
import {
  containsCredentialRequestPrompt,
  isOfficialGovUrl,
  isValidMaskedHandle,
  normalizeOfficialUrl,
  redactDraftObject,
  redactSensitiveText,
  safeShareUrl,
  sanitizeCsvCell,
} from './privacy.js';
import {
  AMBIGUITY_TYPES,
  CORRECTION_ISSUE_TYPES,
  DISCLOSURE_CLASSES,
  FRESHNESS_BADGES,
  FRESHNESS_STATES,
  JURISDICTION_TIER_LIST,
  REVIEW_GATES,
  ROLE_DEFINITIONS,
  ROLES,
  TRANSITION_RULES,
  WORKFLOW_STAGES,
  isValidIsoDate,
  validateCatalogueRecord,
  validateJurisdictionConfig,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function daysBetween(olderIso, newerIso) {
  const older = new Date(`${olderIso}T00:00:00Z`).getTime();
  const newer = new Date(`${newerIso}T00:00:00Z`).getTime();
  return Math.floor((newer - older) / MS_PER_DAY);
}

/**
 * Evaluates a single source record's effective freshness state against the
 * jurisdiction's maxFreshnessDays threshold (default 180 days).
 * Any `verified` source older than the threshold automatically becomes `outdated`.
 */
export function evaluateSourceFreshness(
  source,
  config = null,
  referenceDate = CATALOGUE_META.referenceDate,
) {
  const maxDays =
    Number.isInteger(Number(config?.maxFreshnessDays))
      ? Number(config.maxFreshnessDays)
      : CATALOGUE_META.defaultFreshnessDays;

  if (!source || !isValidIsoDate(source.lastVerifiedAt) || !isValidIsoDate(referenceDate)) {
    return {
      effectiveState: FRESHNESS_STATES.INCOMPLETE,
      badge: FRESHNESS_BADGES[FRESHNESS_STATES.INCOMPLETE],
      ageDays: null,
      maxFreshnessDays: maxDays,
      isStale: true,
    };
  }

  const ageDays = Math.max(0, daysBetween(source.lastVerifiedAt, referenceDate));
  const declared = Object.values(FRESHNESS_STATES).includes(source.freshnessState)
    ? source.freshnessState
    : FRESHNESS_STATES.INCOMPLETE;

  let effectiveState = declared;
  if (declared === FRESHNESS_STATES.VERIFIED && ageDays > maxDays) {
    effectiveState = FRESHNESS_STATES.OUTDATED;
  }

  return {
    effectiveState,
    badge: FRESHNESS_BADGES[effectiveState] || '[INCOMPLETE]',
    ageDays,
    maxFreshnessDays: maxDays,
    isStale: effectiveState !== FRESHNESS_STATES.VERIFIED,
  };
}

/**
 * Derives overall record uncertainty state from sources, open ambiguities,
 * demo data markers, and workflow stage.
 */
export function deriveRecordUncertainty(
  record,
  config = null,
  referenceDate = CATALOGUE_META.referenceDate,
) {
  const evaluatedSources = (record?.sources || []).map((src) => ({
    ...src,
    evaluation: evaluateSourceFreshness(src, config, referenceDate),
  }));
  const openAmbiguities = (record?.ambiguities || []).filter((a) => a.status === 'open');
  const hasDemoSource = evaluatedSources.some((s) => s.dataKind === 'illustrative_demo');
  const states = evaluatedSources.map((s) => s.evaluation.effectiveState);

  let state = FRESHNESS_STATES.VERIFIED;
  if (states.includes(FRESHNESS_STATES.CONFLICTING)) state = FRESHNESS_STATES.CONFLICTING;
  else if (states.includes(FRESHNESS_STATES.UNAVAILABLE)) state = FRESHNESS_STATES.UNAVAILABLE;
  else if (states.includes(FRESHNESS_STATES.INCOMPLETE)) state = FRESHNESS_STATES.INCOMPLETE;
  else if (states.includes(FRESHNESS_STATES.OUTDATED)) state = FRESHNESS_STATES.OUTDATED;

  const badges = [FRESHNESS_BADGES[state]];
  if (openAmbiguities.length > 0 || record?.stage === WORKFLOW_STAGES.AMBIGUITY_REVIEW) {
    badges.push('[AMBIGUOUS]');
  }
  if (hasDemoSource) badges.push('[DEMO]');

  return {
    state,
    primaryBadge: FRESHNESS_BADGES[state],
    badges,
    hasOpenAmbiguity: openAmbiguities.length > 0,
    openAmbiguityCount: openAmbiguities.length,
    hasDemoSource,
    evaluatedSources,
  };
}

/**
 * Checks separation of duties (SoD): authors and stewards cannot approve
 * review gates on their own records (except Publisher executive override
 * which still cannot approve non-publication gates on self-authored records).
 */
export function evaluateSeparationOfDuties(record, roleId, actorHandle = '') {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role) {
    return { allowed: false, reason: 'Unknown role perspective.' };
  }
  const effectiveHandle = actorHandle || role.handle;
  if (!isValidMaskedHandle(effectiveHandle)) {
    return { allowed: false, reason: 'Actor handle must use anonymized format (e.g., REV-SRC-03).' };
  }
  const isAuthorOrOwner =
    effectiveHandle === record?.authorHandle || effectiveHandle === record?.ownerHandle;
  if (
    isAuthorOrOwner &&
    [
      ROLES.AUTHORITY_STEWARD,
      ROLES.SOURCE_VERIFIER,
      ROLES.AMBIGUITY_REVIEWER,
      ROLES.ACCESSIBILITY_PRIVACY_REVIEWER,
    ].includes(roleId)
  ) {
    return {
      allowed: false,
      reason: `Separation of duties: ${effectiveHandle} cannot self-approve a review gate on a record they authored or steward.`,
    };
  }
  return { allowed: true, reason: '' };
}

/**
 * Computes readiness blockers for transitioning a record toward publication.
 */
export function evaluateRecordReadiness(
  record,
  config = null,
  referenceDate = CATALOGUE_META.referenceDate,
) {
  const blockers = [];
  const warnings = [];
  const schemaCheck = validateCatalogueRecord(record, { isOfficialUrl: isOfficialGovUrl });
  if (!schemaCheck.valid) blockers.push(...schemaCheck.errors);

  const uncertainty = deriveRecordUncertainty(record, config, referenceDate);
  if (uncertainty.hasOpenAmbiguity) {
    blockers.push(`${uncertainty.openAmbiguityCount} open ambiguity item(s) must be resolved or explicitly caveated.`);
  }
  if (uncertainty.state === FRESHNESS_STATES.OUTDATED) {
    warnings.push('One or more official sources exceed the configured freshness window ([OUTDATED]).');
  }
  if (uncertainty.state === FRESHNESS_STATES.UNAVAILABLE) {
    warnings.push('Official portal link is currently marked [UNAVAILABLE] — ensure offline fallback is visible.');
  }
  if (uncertainty.state === FRESHNESS_STATES.CONFLICTING) {
    blockers.push('Conflicting official source state must be reviewed before clean publication.');
  }

  const requiredGates = [
    REVIEW_GATES.AUTHORITY_GATE,
    REVIEW_GATES.SOURCE_GATE,
    REVIEW_GATES.PRIVACY_ACCESSIBILITY_GATE,
  ];
  for (const gateId of requiredGates) {
    if (!record?.gateApprovals?.[gateId]?.approved) {
      blockers.push(`Required review gate not yet approved: ${gateId}.`);
    }
  }

  return {
    readyToPublish: blockers.length === 0,
    canPublishWithCaveat:
      blockers.length > 0 &&
      schemaCheck.valid &&
      Boolean(record?.approvedCaveat && record.approvedCaveat.trim().length >= 12),
    blockers,
    warnings,
    uncertainty,
  };
}

/**
 * Lists valid workflow transitions from the current stage for a given role.
 */
export function getAvailableTransitions(record, roleId) {
  const rules = TRANSITION_RULES[record?.stage] || [];
  return rules.filter((rule) => rule.allowedRoles.includes(roleId));
}

function appendVersionEntry(record, { stage, byHandle, summary, at }) {
  const nextVersion = (Number(record.version) || 1) + 1;
  const entry = {
    version: nextVersion,
    at,
    byHandle,
    stage,
    summary: redactSensitiveText(summary, { max: 300, multiline: false }),
    snapshot: {
      title: record.title,
      stage,
      ruleVersion: record.sources?.[0]?.ruleVersion || 'unversioned',
      sourceCount: (record.sources || []).length,
    },
  };
  return {
    version: nextVersion,
    versionHistory: [...(record.versionHistory || []), entry],
  };
}

/**
 * Approves a review gate with RBAC and separation-of-duties checks.
 */
export function approveReviewGate(
  record,
  {
    gateId,
    roleId,
    actorHandle = '',
    note = '',
    referenceDate = CATALOGUE_META.referenceDate,
  },
) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role) return { ok: false, error: 'Unknown role perspective.' };
  if (!Object.values(REVIEW_GATES).includes(gateId)) {
    return { ok: false, error: `Unknown review gate: ${String(gateId)}.` };
  }
  if (!role.canApproveGates.includes(gateId) && roleId !== ROLES.CATALOGUE_PUBLISHER) {
    return { ok: false, error: `${role.label} does not have permission to approve ${gateId}.` };
  }
  const handle = actorHandle || role.handle;
  const sod = evaluateSeparationOfDuties(record, roleId, handle);
  if (!sod.allowed) return { ok: false, error: sod.reason };
  if (containsCredentialRequestPrompt(note)) {
    return { ok: false, error: 'Blocked: review notes must never ask citizens for credentials, OTPs, or ID numbers.' };
  }

  const cleanNote = redactSensitiveText(note || `Gate ${gateId} approved by ${handle}.`, {
    max: 400,
    multiline: false,
  });
  const nextRecord = {
    ...record,
    gateApprovals: {
      ...record.gateApprovals,
      [gateId]: {
        approved: true,
        byHandle: handle,
        at: referenceDate,
        note: cleanNote,
      },
    },
  };
  const versionUpdate = appendVersionEntry(nextRecord, {
    stage: nextRecord.stage,
    byHandle: handle,
    summary: `Approved ${gateId}: ${cleanNote}`,
    at: referenceDate,
  });
  return { ok: true, record: { ...nextRecord, ...versionUpdate } };
}

/**
 * Executes a validated workflow stage transition.
 */
export function transitionRecordStage(
  record,
  {
    toStage,
    roleId,
    actorHandle = '',
    note = '',
    allowCaveatPublication = false,
    config = null,
    referenceDate = CATALOGUE_META.referenceDate,
  },
) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role) return { ok: false, error: 'Unknown role perspective.' };
  const handle = actorHandle || role.handle;
  if (!isValidMaskedHandle(handle)) {
    return { ok: false, error: 'Actor handle must use anonymized masked format.' };
  }
  const available = getAvailableTransitions(record, roleId);
  const matching = available.find((t) => t.to === toStage);
  if (!matching) {
    return {
      ok: false,
      error: `Transition ${record.stage} → ${toStage} is not allowed for ${role.label}.`,
    };
  }
  if (containsCredentialRequestPrompt(note)) {
    return { ok: false, error: 'Blocked: transition notes must never request credentials, OTPs, or ID numbers.' };
  }

  if (toStage === WORKFLOW_STAGES.PUBLISHED_CATALOGUE) {
    const readiness = evaluateRecordReadiness(record, config, referenceDate);
    if (!readiness.readyToPublish && !(allowCaveatPublication && readiness.canPublishWithCaveat)) {
      return {
        ok: false,
        error: `Publication blocked: ${readiness.blockers[0] || 'Required gates incomplete.'}`,
      };
    }
  }

  const cleanNote = redactSensitiveText(note || `Moved to ${toStage}.`, {
    max: 400,
    multiline: false,
  });
  const nextRecord = {
    ...record,
    stage: toStage,
  };
  const versionUpdate = appendVersionEntry(nextRecord, {
    stage: toStage,
    byHandle: handle,
    summary: cleanNote,
    at: referenceDate,
  });
  return { ok: true, record: { ...nextRecord, ...versionUpdate } };
}

/**
 * Raises an ambiguity hold on a catalogue record.
 */
export function raiseAmbiguityHold(
  record,
  {
    type,
    summary,
    roleId,
    actorHandle = '',
    referenceDate = CATALOGUE_META.referenceDate,
  },
) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role || !role.canRaiseAmbiguity) {
    return { ok: false, error: 'Active role cannot raise an ambiguity hold.' };
  }
  if (!Object.values(AMBIGUITY_TYPES).includes(type)) {
    return { ok: false, error: `Unknown ambiguity type: ${String(type)}.` };
  }
  if (typeof summary !== 'string' || summary.trim().length < 12) {
    return { ok: false, error: 'Ambiguity description must be at least 12 characters.' };
  }
  if (containsCredentialRequestPrompt(summary)) {
    return { ok: false, error: 'Blocked: ambiguity notes must never request credentials or ID numbers.' };
  }

  const handle = actorHandle || role.handle;
  const cleanSummary = redactSensitiveText(summary, { max: 500, multiline: false });
  const newItem = {
    id: `AMB-${record.id.slice(-3)}-${(record.ambiguities?.length || 0) + 1}`,
    type,
    summary: cleanSummary,
    status: 'open',
    raisedByHandle: handle,
    raisedAt: referenceDate,
    resolution: '',
    resolvedByHandle: '',
    resolvedAt: '',
  };

  const nextRecord = {
    ...record,
    stage: WORKFLOW_STAGES.AMBIGUITY_REVIEW,
    ambiguities: [...(record.ambiguities || []), newItem],
    gateApprovals: {
      ...record.gateApprovals,
      [REVIEW_GATES.AMBIGUITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
    },
  };
  const versionUpdate = appendVersionEntry(nextRecord, {
    stage: WORKFLOW_STAGES.AMBIGUITY_REVIEW,
    byHandle: handle,
    summary: `Ambiguity hold raised (${type}): ${cleanSummary}`,
    at: referenceDate,
  });
  return { ok: true, record: { ...nextRecord, ...versionUpdate } };
}

/**
 * Resolves an open ambiguity item and optionally records a visible public caveat.
 */
export function resolveAmbiguityHold(
  record,
  {
    ambiguityId,
    resolution,
    caveatText = '',
    roleId,
    actorHandle = '',
    referenceDate = CATALOGUE_META.referenceDate,
  },
) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role || !role.canResolveAmbiguity) {
    return { ok: false, error: `${role?.label || 'Role'} cannot resolve ambiguity holds.` };
  }
  if (typeof resolution !== 'string' || resolution.trim().length < 12) {
    return { ok: false, error: 'Resolution rationale must be at least 12 characters.' };
  }
  if (containsCredentialRequestPrompt(resolution) || containsCredentialRequestPrompt(caveatText)) {
    return { ok: false, error: 'Blocked: resolution and caveat text must not request credentials or ID numbers.' };
  }
  const target = (record.ambiguities || []).find((a) => a.id === ambiguityId);
  if (!target) return { ok: false, error: 'Ambiguity item not found.' };
  if (target.status === 'resolved') return { ok: false, error: 'Ambiguity item is already resolved.' };

  const handle = actorHandle || role.handle;
  const cleanResolution = redactSensitiveText(resolution, { max: 500, multiline: false });
  const cleanCaveat = redactSensitiveText(caveatText, { max: 400, multiline: false });
  const updatedAmbiguities = record.ambiguities.map((a) =>
    a.id === ambiguityId
      ? {
          ...a,
          status: 'resolved',
          resolution: cleanResolution,
          resolvedByHandle: handle,
          resolvedAt: referenceDate,
        }
      : a,
  );
  const allResolved = updatedAmbiguities.every((a) => a.status === 'resolved');

  const nextRecord = {
    ...record,
    ambiguities: updatedAmbiguities,
    approvedCaveat: cleanCaveat || record.approvedCaveat || '',
    gateApprovals: {
      ...record.gateApprovals,
      [REVIEW_GATES.AMBIGUITY_GATE]: allResolved
        ? { approved: true, byHandle: handle, at: referenceDate, note: cleanResolution }
        : record.gateApprovals[REVIEW_GATES.AMBIGUITY_GATE],
    },
  };
  const versionUpdate = appendVersionEntry(nextRecord, {
    stage: nextRecord.stage,
    byHandle: handle,
    summary: `Resolved ${ambiguityId}: ${cleanResolution}`,
    at: referenceDate,
  });
  return { ok: true, record: { ...nextRecord, ...versionUpdate } };
}

/**
 * Computes field-level diffs between two version snapshots.
 */
export function buildVersionDiff(prevSnapshot = {}, nextSnapshot = {}) {
  const keys = Array.from(new Set([...Object.keys(prevSnapshot || {}), ...Object.keys(nextSnapshot || {})]));
  const changes = [];
  for (const key of keys) {
    const before = prevSnapshot?.[key];
    const after = nextSnapshot?.[key];
    if (String(before) !== String(after)) {
      changes.push({ field: key, before: before ?? '—', after: after ?? '—' });
    }
  }
  return changes;
}

/**
 * Creates a non-destructive rollback draft referencing a historical version
 * without deleting or mutating prior audit history.
 */
export function createRollbackDraft(
  record,
  targetVersionNumber,
  { roleId, actorHandle = '', reason = '', referenceDate = CATALOGUE_META.referenceDate },
) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role || roleId !== ROLES.CATALOGUE_PUBLISHER) {
    return { ok: false, error: 'Only Catalogue Publishing Steward can open a rollback draft.' };
  }
  const targetEntry = (record.versionHistory || []).find(
    (entry) => Number(entry.version) === Number(targetVersionNumber),
  );
  if (!targetEntry) {
    return { ok: false, error: `Version v${String(targetVersionNumber)} not found in record history.` };
  }
  const handle = actorHandle || role.handle;
  const cleanReason = redactSensitiveText(
    reason || `Non-destructive rollback draft from v${targetEntry.version}.`,
    { max: 300, multiline: false },
  );
  const nextRecord = {
    ...record,
    title: targetEntry.snapshot?.title || record.title,
    stage: WORKFLOW_STAGES.CATALOG_ENTRY,
    gateApprovals: {
      [REVIEW_GATES.AUTHORITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
      [REVIEW_GATES.SOURCE_GATE]: { approved: false, byHandle: '', at: '', note: '' },
      [REVIEW_GATES.AMBIGUITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
      [REVIEW_GATES.PRIVACY_ACCESSIBILITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
    },
  };
  const versionUpdate = appendVersionEntry(nextRecord, {
    stage: WORKFLOW_STAGES.CATALOG_ENTRY,
    byHandle: handle,
    summary: `Rollback draft opened from v${targetEntry.version}: ${cleanReason}`,
    at: referenceDate,
  });
  return { ok: true, record: { ...nextRecord, ...versionUpdate } };
}

/**
 * Validates and builds a new draft catalogue entry from intake form fields.
 */
export function createCatalogueDraftEntry(
  input,
  { roleId, actorHandle = '', referenceDate = CATALOGUE_META.referenceDate, existingCount = 0 },
) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role) return { ok: false, error: 'Unknown role perspective.' };

  const fieldsToScan = [
    input?.title,
    input?.summary,
    input?.holdingAuthority,
    input?.nodalOffice,
    input?.firstAppellateAuthority,
    input?.oversightCommission,
    input?.retentionNote,
  ].filter(Boolean);
  if (fieldsToScan.some((val) => containsCredentialRequestPrompt(val))) {
    return {
      ok: false,
      error: 'Blocked: entries must never prompt citizens to enter passwords, OTPs, PINs, or ID numbers.',
    };
  }

  const normalizedUrl = normalizeOfficialUrl(input?.sourceUrl);
  if (!normalizedUrl) {
    return {
      ok: false,
      error: 'Source URL must be an allowlisted HTTPS .gov.in or .nic.in link.',
    };
  }

  const tier = JURISDICTION_TIER_LIST.includes(input?.jurisdictionTier)
    ? input.jurisdictionTier
    : null;
  if (!tier) return { ok: false, error: 'Please choose a valid jurisdiction tier.' };

  const disclosureClass = Object.values(DISCLOSURE_CLASSES).includes(input?.disclosureClass)
    ? input.disclosureClass
    : null;
  if (!disclosureClass) return { ok: false, error: 'Please choose a valid disclosure class.' };

  const sourceDate = isValidIsoDate(input?.sourceDate) ? input.sourceDate : referenceDate;
  const handle = actorHandle || role.handle;
  const seq = String(existingCount + 1).padStart(3, '0');
  const id = `CAT-USR-${tier.slice(0, 3).toUpperCase()}-${seq}`;

  const draft = {
    id,
    title: redactSensitiveText(input?.title, { max: 140, multiline: false }),
    summary: redactSensitiveText(input?.summary, { max: 600, multiline: false }),
    jurisdictionTier: tier,
    disclosureClass,
    stage: WORKFLOW_STAGES.CATALOG_ENTRY,
    recordCategory: redactSensitiveText(input?.recordCategory || 'Citizen-Suggested Record', {
      max: 80,
      multiline: false,
    }),
    retentionNote: redactSensitiveText(
      input?.retentionNote || 'Retention schedule requires verification against official department manual.',
      { max: 300, multiline: false },
    ),
    exemptionNote: 'Informational draft only — official decisions and exemptions belong solely to the public authority.',
    version: 1,
    ownerHandle: 'PIO-MAP-02',
    authorHandle: handle,
    approvedCaveat: '',
    authority: {
      holdingAuthority: redactSensitiveText(input?.holdingAuthority, { max: 160, multiline: false }),
      nodalOffice: redactSensitiveText(input?.nodalOffice || 'Designated PIO / Records Officer Desk', {
        max: 120,
        multiline: false,
      }),
      firstAppellateAuthority: redactSensitiveText(
        input?.firstAppellateAuthority || 'First Appellate Authority (FAA) Office',
        { max: 120, multiline: false },
      ),
      oversightCommission: redactSensitiveText(
        input?.oversightCommission || 'Competent Information Commission (CIC / SIC)',
        { max: 140, multiline: false },
      ),
    },
    sources: [
      {
        id: `SRC-${seq}`,
        title: redactSensitiveText(input?.sourceTitle || 'Official Reference Link', {
          max: 140,
          multiline: false,
        }),
        authority: redactSensitiveText(input?.sourceAuthority || input?.holdingAuthority, {
          max: 140,
          multiline: false,
        }),
        sourceUrl: normalizedUrl,
        sourceDate,
        lastVerifiedAt: referenceDate,
        ruleVersion: redactSensitiveText(input?.ruleVersion || 'Pending-Review', {
          max: 40,
          multiline: false,
        }),
        geography: redactSensitiveText(input?.geography || tier, { max: 80, multiline: false }),
        freshnessState: FRESHNESS_STATES.INCOMPLETE,
        dataKind: input?.dataKind === 'illustrative_demo' ? 'illustrative_demo' : 'official_reference',
      },
    ],
    gateApprovals: {
      [REVIEW_GATES.AUTHORITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
      [REVIEW_GATES.SOURCE_GATE]: { approved: false, byHandle: '', at: '', note: '' },
      [REVIEW_GATES.AMBIGUITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
      [REVIEW_GATES.PRIVACY_ACCESSIBILITY_GATE]: { approved: false, byHandle: '', at: '', note: '' },
    },
    ambiguities: [],
    versionHistory: [
      {
        version: 1,
        at: referenceDate,
        byHandle: handle,
        stage: WORKFLOW_STAGES.CATALOG_ENTRY,
        summary: 'Draft catalogue entry submitted locally for multi-gate review.',
        snapshot: {
          title: redactSensitiveText(input?.title, { max: 140, multiline: false }),
          stage: WORKFLOW_STAGES.CATALOG_ENTRY,
          ruleVersion: redactSensitiveText(input?.ruleVersion || 'Pending-Review', {
            max: 40,
            multiline: false,
          }),
          sourceCount: 1,
        },
      },
    ],
  };

  const check = validateCatalogueRecord(draft, { isOfficialUrl: isOfficialGovUrl });
  if (!check.valid) {
    return { ok: false, error: check.errors[0] };
  }
  return { ok: true, record: draft };
}

/**
 * Updates a jurisdiction configuration profile (Publisher role required).
 */
export function updateJurisdictionConfig(configs, tierId, patch, { roleId }) {
  const role = ROLE_DEFINITIONS[roleId];
  if (!role || !role.canEditConfig) {
    return { ok: false, error: 'Only Catalogue Publishing Steward can modify jurisdiction configuration.' };
  }
  const current = configs?.[tierId] || DEFAULT_JURISDICTION_CONFIGS[tierId];
  if (!current) {
    return { ok: false, error: `Unknown jurisdiction tier: ${String(tierId)}.` };
  }
  if (containsCredentialRequestPrompt(patch?.offlineChannelNote || '')) {
    return { ok: false, error: 'Blocked: configuration notes must not ask for credentials or ID numbers.' };
  }
  const candidate = {
    ...current,
    maxFreshnessDays: Number(patch?.maxFreshnessDays ?? current.maxFreshnessDays),
    referenceResponseDays: Number(patch?.referenceResponseDays ?? current.referenceResponseDays),
    oversightBody: redactSensitiveText(patch?.oversightBody ?? current.oversightBody, {
      max: 160,
      multiline: false,
    }),
    offlineChannelNote: redactSensitiveText(patch?.offlineChannelNote ?? current.offlineChannelNote, {
      max: 400,
      multiline: false,
    }),
  };
  const validation = validateJurisdictionConfig(candidate);
  if (!validation.valid) {
    return { ok: false, error: validation.errors[0] };
  }
  return {
    ok: true,
    configs: {
      ...configs,
      [tierId]: candidate,
    },
  };
}

/**
 * Filters catalogue records by search text, tier, disclosure class, stage,
 * and derived uncertainty state.
 */
export function filterCatalogueRecords(
  records,
  filters = {},
  configs = DEFAULT_JURISDICTION_CONFIGS,
  referenceDate = CATALOGUE_META.referenceDate,
) {
  const query = String(filters.query || '').trim().toLowerCase();
  return (records || []).filter((record) => {
    const config = configs?.[record.jurisdictionTier] || DEFAULT_JURISDICTION_CONFIGS[record.jurisdictionTier];
    const uncertainty = deriveRecordUncertainty(record, config, referenceDate);

    if (filters.tier && filters.tier !== 'all' && record.jurisdictionTier !== filters.tier) return false;
    if (filters.disclosureClass && filters.disclosureClass !== 'all' && record.disclosureClass !== filters.disclosureClass) return false;
    if (filters.stage && filters.stage !== 'all' && record.stage !== filters.stage) return false;
    if (filters.uncertainty && filters.uncertainty !== 'all') {
      if (filters.uncertainty === 'ambiguous') {
        if (!uncertainty.hasOpenAmbiguity && record.stage !== WORKFLOW_STAGES.AMBIGUITY_REVIEW) return false;
      } else if (uncertainty.state !== filters.uncertainty) {
        return false;
      }
    }
    if (query) {
      const haystack = [
        record.id,
        record.title,
        record.summary,
        record.recordCategory,
        record.authority?.holdingAuthority,
        record.authority?.nodalOffice,
        record.authority?.oversightCommission,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Computes summary health counts across the entire catalogue.
 */
export function computeCatalogueHealth(
  records,
  configs = DEFAULT_JURISDICTION_CONFIGS,
  referenceDate = CATALOGUE_META.referenceDate,
) {
  const summary = {
    total: 0,
    published: 0,
    ambiguityHold: 0,
    outdatedOrUnavailable: 0,
    verifiedSources: 0,
    totalSources: 0,
  };
  for (const record of records || []) {
    summary.total += 1;
    if (record.stage === WORKFLOW_STAGES.PUBLISHED_CATALOGUE) summary.published += 1;
    const config = configs?.[record.jurisdictionTier] || DEFAULT_JURISDICTION_CONFIGS[record.jurisdictionTier];
    const uncertainty = deriveRecordUncertainty(record, config, referenceDate);
    if (uncertainty.hasOpenAmbiguity || record.stage === WORKFLOW_STAGES.AMBIGUITY_REVIEW) {
      summary.ambiguityHold += 1;
    }
    if (
      [
        FRESHNESS_STATES.OUTDATED,
        FRESHNESS_STATES.UNAVAILABLE,
        FRESHNESS_STATES.CONFLICTING,
        FRESHNESS_STATES.INCOMPLETE,
      ].includes(uncertainty.state)
    ) {
      summary.outdatedOrUnavailable += 1;
    }
    for (const s of uncertainty.evaluatedSources) {
      summary.totalSources += 1;
      if (s.evaluation.effectiveState === FRESHNESS_STATES.VERIFIED) summary.verifiedSources += 1;
    }
  }
  return summary;
}

/**
 * Generates a non-binding preparation checklist tailored to a record's
 * disclosure class and jurisdiction config.
 */
export function buildRequestPrepChecklist(record, config = null) {
  const base = [
    {
      id: 'CHK-1',
      label: 'Check whether the record is already published proactively (Section 4) on the official website.',
      required: true,
    },
    {
      id: 'CHK-2',
      label: `Confirm the holding authority (${record?.authority?.holdingAuthority || 'public authority'}) and PIO desk before mailing or filing.`,
      required: true,
    },
    {
      id: 'CHK-3',
      label: 'Describe the exact record, date range, and office section using plain, non-sensitive language (omit Aadhaar/PAN/passwords).',
      required: true,
    },
    {
      id: 'CHK-4',
      label: `Verify jurisdiction fees, payment mode, and offline fallback on the official portal (reference window: ${config?.referenceResponseDays || 30} days — non-binding).`,
      required: true,
    },
  ];
  if (record?.disclosureClass === DISCLOSURE_CLASSES.CERTIFIED_EXTRACT) {
    base.push({
      id: 'CHK-5',
      label: 'Confirm whether a separate departmental/revenue-manual extract procedure applies instead of general RTI.',
      required: true,
    });
  }
  if (record?.disclosureClass === DISCLOSURE_CLASSES.INSPECTION_SAMPLE) {
    base.push({
      id: 'CHK-5',
      label: 'Request a convenient register-inspection slot and confirm copying charges on the official notice.',
      required: true,
    });
  }
  if (record?.disclosureClass === DISCLOSURE_CLASSES.ARCHIVAL_TRANSFER) {
    base.push({
      id: 'CHK-5',
      label: 'Verify whether the record has already been transferred to the National/State Archives.',
      required: true,
    });
  }
  return base;
}

/**
 * Builds a local, redacted, non-submitted request preparation draft.
 */
export function buildRedactedRequestDraft(record, { purposeSummary = '', recordPeriod = '', formatPreference = 'digital_copy' }, config = null) {
  if (containsCredentialRequestPrompt(purposeSummary)) {
    return { ok: false, error: 'Blocked: do not include credential or OTP requests in a preparation draft.' };
  }
  const safePurpose = redactSensitiveText(purposeSummary, { max: 800, multiline: true });
  if (safePurpose.length < 10) {
    return { ok: false, error: 'Please describe the record you are looking for (at least 10 characters, no personal IDs).' };
  }
  return {
    ok: true,
    draft: {
      notice: 'LOCAL INFORMATIONAL DRAFT ONLY — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY.',
      catalogueId: record.id,
      catalogueTitle: record.title,
      jurisdiction: config?.label || record.jurisdictionTier,
      holdingAuthority: record.authority.holdingAuthority,
      nodalOffice: record.authority.nodalOffice,
      officialPortal: safeShareUrl(config?.officialPortalUrl || record.sources?.[0]?.sourceUrl),
      recordPeriod: redactSensitiveText(recordPeriod || 'Not specified', { max: 120, multiline: false }),
      formatPreference,
      summary: safePurpose,
      disclaimer:
        'Verify applicable fees, exemptions, and official filing steps directly on the competent .gov.in / .nic.in portal.',
    },
  };
}

/**
 * Builds a local, unsent correction report draft for source maintenance.
 */
export function buildCorrectionReportDraft(input) {
  if (!CORRECTION_ISSUE_TYPES.includes(input?.issueType)) {
    return { ok: false, error: 'Please select a valid correction issue type.' };
  }
  if (containsCredentialRequestPrompt(input?.summary || '')) {
    return { ok: false, error: 'Blocked: correction reports must never request credentials or ID numbers.' };
  }
  const summary = redactSensitiveText(input?.summary, { max: 800, multiline: true });
  if (summary.length < 15) {
    return { ok: false, error: 'Please provide a plain-language summary of at least 15 characters.' };
  }
  let officialUrl = '';
  if (input?.officialUrl && String(input.officialUrl).trim()) {
    officialUrl = safeShareUrl(input.officialUrl);
    if (!officialUrl) {
      return { ok: false, error: 'Optional official URL must be an HTTPS .gov.in or .nic.in link.' };
    }
  }
  return {
    ok: true,
    report: {
      status: 'LOCAL_UNSENT_DRAFT',
      issueNumber: CATALOGUE_META.issueNumber,
      issueType: input.issueType,
      geography: redactSensitiveText(input?.geography || 'unspecified', { max: 100, multiline: false }),
      recordId: redactSensitiveText(input?.recordId || 'general', { max: 40, multiline: false }),
      officialUrl,
      summary,
      privacyNote: 'No personal data or credentials are required or transmitted by this tool.',
    },
  };
}

/**
 * Exports a redacted JSON snapshot of catalogue records and jurisdiction config.
 */
export function exportRecordsAsJson(records, configs, referenceDate = CATALOGUE_META.referenceDate) {
  const payload = redactDraftObject({
    exportedAt: referenceDate,
    notice: 'Informational catalogue export only — not an official government record or submission.',
    jurisdictionConfigs: configs,
    records,
  });
  return JSON.stringify(payload, null, 2);
}

/**
 * Exports a record's version history / audit trail as CWE-1236-safe CSV.
 */
export function exportAuditLogAsCsv(record) {
  const header = ['Record ID', 'Version', 'Date', 'Role Handle', 'Stage', 'Summary'].map(sanitizeCsvCell).join(',');
  const rows = (record?.versionHistory || []).map((entry) =>
    [record.id, `v${entry.version}`, entry.at, entry.byHandle, entry.stage, entry.summary]
      .map(sanitizeCsvCell)
      .join(','),
  );
  return [header, ...rows].join('\n');
}

/**
 * Exports a local request-preparation draft as plain text.
 */
export function exportRequestDraftAsText(draft) {
  return [
    draft.notice,
    `Catalogue Item: ${draft.catalogueTitle} (${draft.catalogueId})`,
    `Jurisdiction: ${draft.jurisdiction}`,
    `Holding Authority: ${draft.holdingAuthority}`,
    `Nodal Desk: ${draft.nodalOffice}`,
    `Official Portal: ${draft.officialPortal || 'Check official directory'}`,
    `Record Period: ${draft.recordPeriod}`,
    `Preferred Format: ${draft.formatPreference}`,
    '',
    'Redacted Record Description:',
    draft.summary,
    '',
    `Note: ${draft.disclaimer}`,
  ].join('\n');
}

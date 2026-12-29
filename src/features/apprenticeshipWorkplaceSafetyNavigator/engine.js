/**
 * @file engine.js
 * @description Pure deterministic workflow, jurisdiction resolution, source
 * provenance freshness, authority relationship mapping, ambiguity detection /
 * reviewer triage, role-guarded transitions, and safe export engine for:
 * Issue #7500 — Apprenticeship workplace safety complaint and authority navigator.
 */

import {
  EVIDENCE_CHECKLIST_ITEMS,
  JURISDICTION_CONFIGS,
  OFFICIAL_SOURCES,
  OFFICIAL_SOURCE_MAP,
  SPECIALIST_AUTHORITIES,
} from './catalog.js';
import {
  auditExportSafety,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  stripDisallowedKeys,
} from './privacy.js';
import {
  AMBIGUITY_SEVERITY,
  AMBIGUITY_STATUS,
  AUTHORITY_RELATIONSHIPS,
  AUTHORITY_RELATIONSHIP_LABELS,
  BOUNDARY_LABELS,
  DECISION_BOUNDARY,
  DEFAULT_REFERENCE_DATE,
  HAZARD_CATEGORIES,
  MAX_AMBIGUITY_ITEMS,
  MAX_VERSION_HISTORY_ENTRIES,
  SCHEMA_VERSION,
  USER_ROLE_MAP,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_MAP,
  createVersionHistoryEntry,
  daysBetweenIso,
  validateAmbiguityDecision,
  validateCaseInput,
  validateJurisdictionConfig,
} from './schema.js';

/**
 * Evaluates freshness and uncertainty state of an official source record.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unknown',
      label: 'Source missing',
      daysSinceVerified: null,
      safeUrl: '',
      needsReverification: true,
    };
  }
  const safeUrl = safeOfficialHttpsUrl(source.url);
  const daysSinceVerified = daysBetweenIso(source.lastVerifiedDate, referenceDate);
  const windowDays = Number(source.freshnessWindowDays) || 120;

  if (!safeUrl) {
    return {
      status: 'invalid_url',
      label: 'Invalid URL blocked',
      daysSinceVerified,
      safeUrl: '',
      needsReverification: true,
    };
  }
  if (source.conflictNote && source.uncertainty && daysSinceVerified !== null && daysSinceVerified > windowDays) {
    return {
      status: 'stale_conflict',
      label: 'Stale & Uncertain',
      daysSinceVerified,
      safeUrl,
      needsReverification: true,
    };
  }
  if (daysSinceVerified === null) {
    return {
      status: 'unknown',
      label: 'Verification date missing',
      daysSinceVerified: null,
      safeUrl,
      needsReverification: true,
    };
  }
  if (daysSinceVerified > windowDays) {
    return {
      status: 'stale',
      label: 'Stale — verify on portal',
      daysSinceVerified,
      safeUrl,
      needsReverification: true,
    };
  }
  if (source.uncertainty || source.conflictNote) {
    return {
      status: 'conflict',
      label: 'Active Uncertainty',
      daysSinceVerified,
      safeUrl,
      needsReverification: false,
    };
  }
  if (daysSinceVerified >= Math.floor(windowDays * 0.8)) {
    return {
      status: 'aging',
      label: 'Aging soon',
      daysSinceVerified,
      safeUrl,
      needsReverification: false,
    };
  }
  return {
    status: 'fresh',
    label: 'Fresh',
    daysSinceVerified,
    safeUrl,
    needsReverification: false,
  };
}

/**
 * Resolves effective jurisdiction config (base + optional state + optional steward override).
 */
export function resolveJurisdictionConfig(jurisdictionId, configOverrides = {}) {
  const normalizedId = typeof jurisdictionId === 'string' ? jurisdictionId.trim().toUpperCase() : 'IN';
  const base = JURISDICTION_CONFIGS.IN;
  const known = JURISDICTION_CONFIGS[normalizedId];
  const fallbackUsed = !known;
  const selected = known || base;
  const override =
    configOverrides && typeof configOverrides === 'object' ? configOverrides[selected.id] : null;

  if (override && validateJurisdictionConfig(override).valid) {
    return {
      config: { ...selected, ...override },
      isOverridden: true,
      fallbackUsed,
      resolvedFrom: selected.id,
      overrideVersion: override.configVersion,
    };
  }

  return {
    config: selected,
    isOverridden: false,
    fallbackUsed,
    resolvedFrom: selected.id,
    overrideVersion: null,
  };
}

/**
 * Applies a validated jurisdiction configuration override — restricted strictly
 * to Source Steward role and recorded in immutable version history.
 */
export function applyJurisdictionOverride({
  roleId,
  jurisdictionId,
  patch = {},
  currentOverrides = {},
  versionHistory = [],
  timestamp = new Date().toISOString(),
}) {
  const role = USER_ROLE_MAP[roleId];
  if (!role || !role.canModifyConfig) {
    return {
      ok: false,
      error: `${role ? role.label : 'Unknown role'} is not permitted to modify jurisdiction configuration. Switch to Policy / Source Steward.`,
      overrides: currentOverrides,
      versionHistory,
    };
  }

  const { config: baseConfig } = resolveJurisdictionConfig(jurisdictionId, currentOverrides);
  const candidate = {
    ...baseConfig,
    ...stripDisallowedKeys(patch),
    id: baseConfig.id,
    sourceIds: Array.isArray(patch.sourceIds) && patch.sourceIds.length > 0 ? patch.sourceIds : baseConfig.sourceIds,
  };

  const validation = validateJurisdictionConfig(candidate);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.map((e) => e.message).join(' '),
      fieldErrors: validation.errors,
      overrides: currentOverrides,
      versionHistory,
    };
  }

  const changedFields = Object.keys(patch).filter((k) => String(baseConfig[k]) !== String(candidate[k]));
  const diffSummary =
    changedFields.length > 0
      ? changedFields
          .map((k) => `${k}: ${String(baseConfig[k])} -> ${String(candidate[k])}`)
          .join('; ')
      : 'Re-affirmed existing values with updated version metadata.';

  const previousVersionId = versionHistory.length > 0 ? versionHistory[versionHistory.length - 1].versionId : null;
  const entry = createVersionHistoryEntry({
    timestamp,
    actorRole: roleId,
    changeType: 'jurisdiction_override',
    summary: `Applied validated ${candidate.id} config override (v${candidate.configVersion}).`,
    jurisdictionId: candidate.id,
    sourceIds: candidate.sourceIds,
    diffSummary,
    previousVersionId,
  });

  const nextOverrides = {
    ...currentOverrides,
    [candidate.id]: candidate,
  };
  const nextHistory = [...versionHistory, entry].slice(-MAX_VERSION_HISTORY_ENTRIES);

  return {
    ok: true,
    config: candidate,
    overrides: nextOverrides,
    versionHistory: nextHistory,
    entry,
  };
}

/**
 * Computes safety urgency level and immediate-action guidance.
 */
export function evaluateSafetyUrgency(caseData) {
  const hazard = HAZARD_CATEGORIES.find((h) => h.id === caseData.hazardCategory);
  const baseUrgency = hazard?.defaultUrgency || 'moderate';

  let urgency = baseUrgency;
  const triggers = [];

  if (caseData.immediateDanger) {
    urgency = 'critical';
    triggers.push('Active immediate danger to life or physical safety reported.');
  }
  if (caseData.injuryOccurred) {
    urgency = 'critical';
    triggers.push('Workplace injury or medical care denial flagged.');
  }
  if (caseData.minorApprentice) {
    if (urgency === 'moderate') urgency = 'high';
    triggers.push('Minor (under-18) apprentice statutory protection applies.');
  }
  if (caseData.retaliationRisk || caseData.contractStatus === 'terminated_after_report') {
    if (urgency === 'moderate') urgency = 'high';
    triggers.push('Retaliation / termination threat flagged — prefer confidential official channels and free legal aid.');
  }
  if (caseData.hazardCategory === 'workplace_harassment') {
    urgency = 'critical';
    triggers.push('Confidential POSH Act (ICC / SHe-Box) pathway must be offered separately.');
  }

  return {
    urgency,
    label:
      urgency === 'critical'
        ? 'Critical / Urgent Safety'
        : urgency === 'high'
          ? 'High Priority Safety'
          : 'Standard Safety Review',
    requiresEmergencyBanner: Boolean(caseData.immediateDanger || caseData.injuryOccurred),
    triggers,
    boundary: DECISION_BOUNDARY.INFORMATIONAL_GUIDANCE,
  };
}

function buildAuthorityNode({
  id,
  name,
  relationship,
  jurisdictionLevel,
  roleSummary,
  portalLabel,
  sourceId,
  referenceDate,
  relationshipNote = '',
  isOfficialExternal = true,
}) {
  const source = sourceId ? OFFICIAL_SOURCE_MAP[sourceId] || null : null;
  const freshness = source ? evaluateSourceFreshness(source, referenceDate) : null;
  return {
    id,
    name,
    relationship,
    relationshipLabel: AUTHORITY_RELATIONSHIP_LABELS[relationship] || relationship,
    jurisdictionLevel,
    roleSummary,
    portalLabel,
    relationshipNote,
    isOfficialExternal,
    sourceId: source ? source.id : null,
    safeUrl: freshness ? freshness.safeUrl : '',
    publishedDate: source ? source.publishedDate : null,
    lastVerifiedDate: source ? source.lastVerifiedDate : null,
    freshnessStatus: freshness ? freshness.status : 'not_applicable',
    freshnessLabel: freshness ? freshness.label : 'Emergency phone line',
    uncertainty: Boolean(source?.uncertainty),
    conflictNote: source?.conflictNote || '',
  };
}

/**
 * Builds the governed authority relationship graph tailored to jurisdiction,
 * establishment type, apprenticeship scheme, and hazard category.
 */
export function buildAuthorityRouting({
  caseData,
  jurisdictionConfig,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const nodes = [];
  const edges = [];

  // Emergency channel — always separated clearly if danger/injury flagged
  if (caseData.immediateDanger || caseData.injuryOccurred) {
    nodes.push(
      buildAuthorityNode({
        ...SPECIALIST_AUTHORITIES.emergency,
        referenceDate,
        relationshipNote: 'Use immediately for active danger or injury — never wait for online portal routing.',
      })
    );
  }

  // Primary apprenticeship contract / portal authority by scheme
  if (caseData.scheme === 'nats_grad_diploma') {
    nodes.push(
      buildAuthorityNode({
        id: 'auth_nats_board',
        name: jurisdictionConfig.natsBoardName,
        relationship: AUTHORITY_RELATIONSHIPS.PRIMARY_SUBMISSION,
        jurisdictionLevel: 'Regional / Central (NATS)',
        roleSummary:
          'Governs graduate/diploma technician apprenticeship contracts and employer compliance under NATS.',
        portalLabel: 'NATS Regional Board / Portal',
        sourceId: jurisdictionConfig.natsBoardSourceId || 'src_nats_portal',
        referenceDate,
        relationshipNote: 'Coordinates with workplace safety inspectorates when hazards affect training conditions.',
      })
    );
  } else {
    nodes.push(
      buildAuthorityNode({
        id: 'auth_naps_adviser',
        name: jurisdictionConfig.stateAdviserBody,
        relationship: AUTHORITY_RELATIONSHIPS.PRIMARY_SUBMISSION,
        jurisdictionLevel: 'State / Regional (RDSDE)',
        roleSummary:
          'Primary statutory authority for apprenticeship contract terms, training environment oversight, and Apprentices Act s.14 complaints.',
        portalLabel: 'NAPS / State Apprenticeship Portal',
        sourceId: jurisdictionConfig.statePortalSourceId || 'src_naps_portal',
        referenceDate,
        relationshipNote:
          caseData.scheme === 'unknown_scheme'
            ? 'Scheme is unknown — verify contract registration on both NAPS and NATS before choosing one office.'
            : 'Handles contract/training remedies; does not replace physical safety inspections.',
      })
    );
  }

  // Contract training oversight backup (RDSDE / DGT directory)
  nodes.push(
    buildAuthorityNode({
      id: 'auth_rdsde_oversight',
      name: `RDSDE / DGT Oversight (${jurisdictionConfig.name})`,
      relationship: AUTHORITY_RELATIONSHIPS.CONTRACT_TRAINING_OVERSIGHT,
      jurisdictionLevel: 'Regional / Central',
      roleSummary:
        'Regional Directorate overseeing central-establishment apprenticeship contracts and portal grievance escalation.',
      portalLabel: 'RDSDE / DGT Official Directory',
      sourceId: jurisdictionConfig.rdsdeSourceId || 'src_dgt_portal',
      referenceDate,
      relationshipNote: 'Acts alongside State Apprenticeship Adviser where responsibilities overlap.',
    })
  );

  // Parallel physical workplace safety inspectorate depends on establishment sector
  if (caseData.establishmentType === 'mine_quarry') {
    nodes.push(
      buildAuthorityNode({
        ...SPECIALIST_AUTHORITIES.dgms_mines,
        referenceDate,
        relationshipNote: 'Exclusive mine-safety inspectorate under the Mines Act; overrides State Factories Wing.',
      })
    );
  } else if (caseData.establishmentType === 'office_service_it') {
    nodes.push(
      buildAuthorityNode({
        id: 'auth_shops_labour',
        name: jurisdictionConfig.labourEscalationLabel,
        relationship: AUTHORITY_RELATIONSHIPS.PARALLEL_SAFETY_INSPECTION,
        jurisdictionLevel: 'State / District',
        roleSummary:
          'Service and IT offices are generally covered by State Shops & Establishments / Labour rules rather than Factories Act machinery inspections.',
        portalLabel: 'State Labour Departments Directory',
        sourceId: 'src_state_labour_dir',
        referenceDate,
        relationshipNote: 'Verify district labour desk for hours, rest, and workplace safety grievances.',
      })
    );
  } else {
    nodes.push(
      buildAuthorityNode({
        id: 'auth_state_dish',
        name: jurisdictionConfig.safetyInspectorateName,
        relationship: AUTHORITY_RELATIONSHIPS.PARALLEL_SAFETY_INSPECTION,
        jurisdictionLevel: 'State / District',
        roleSummary:
          'Inspects factories, construction/industrial sites, machinery guards, chemical safety, fire exits, and PPE compliance.',
        portalLabel: 'State Labour / Inspectorate Directory',
        sourceId: jurisdictionConfig.safetyInspectorateSourceId || 'src_state_labour_dir',
        referenceDate,
        relationshipNote:
          caseData.establishmentType === 'unknown_establishment'
            ? 'Establishment type is uncertain — confirm whether DISH, DGMS (mines), or Labour Dept holds inspection power.'
            : 'Parallel authority to the Apprenticeship Adviser for physical workplace hazards.',
      })
    );
  }

  // Central-sphere / PSU labour compliance
  if (caseData.establishmentType === 'psu_central_unit' || caseData.establishmentType === 'mine_quarry') {
    nodes.push(
      buildAuthorityNode({
        ...SPECIALIST_AUTHORITIES.samadhan,
        referenceDate,
        relationshipNote: 'Applies to central-sphere establishments; check apprentice vs workman eligibility.',
      })
    );
  }

  // Harassment specialist confidential channel
  if (caseData.hazardCategory === 'workplace_harassment') {
    nodes.push(
      buildAuthorityNode({
        ...SPECIALIST_AUTHORITIES.shebox_posh,
        referenceDate,
        relationshipNote: 'Separate confidential POSH statutory pathway — operates independently of apprenticeship contract portal.',
      })
    );
  }

  // Injury / medical coverage uncertainty
  if (caseData.injuryOccurred || caseData.hazardCategory === 'injury_medical_denial') {
    nodes.push(
      buildAuthorityNode({
        ...SPECIALIST_AUTHORITIES.esic_injury,
        referenceDate,
        relationshipNote: 'Verify ESI medical benefit applicability vs employer statutory insurance.',
      })
    );
  }

  // Retaliation / minor / termination free legal aid
  if (
    caseData.retaliationRisk ||
    caseData.minorApprentice ||
    caseData.contractStatus === 'terminated_after_report' ||
    caseData.contractStatus === 'informal_unregistered'
  ) {
    nodes.push(
      buildAuthorityNode({
        ...SPECIALIST_AUTHORITIES.nalsa,
        referenceDate,
        relationshipNote: 'Independent legal aid to protect against retaliation or unclear contract status.',
      })
    );
  }

  // Central escalation tier
  nodes.push(
    buildAuthorityNode({
      ...SPECIALIST_AUTHORITIES.cpgrams,
      referenceDate,
      relationshipNote: `Use if no response arrives within indicative ${jurisdictionConfig.escalationThresholdDays}-day escalation window.`,
    })
  );

  // Explicit relationship edges for UI explanation & auditability
  const primaryId =
    caseData.scheme === 'nats_grad_diploma' ? 'auth_nats_board' : 'auth_naps_adviser';
  edges.push({
    from: primaryId,
    to: 'auth_rdsde_oversight',
    relation: 'escalates_to_or_coordinates_with',
    note: 'Contract & training compliance coordination.',
  });
  if (nodes.some((n) => n.id === 'auth_state_dish')) {
    edges.push({
      from: primaryId,
      to: 'auth_state_dish',
      relation: 'parallel_safety_jurisdiction',
      note: 'Physical safety inspections sit with DISH / Factories Wing, not the training portal.',
    });
  }
  if (nodes.some((n) => n.id === 'auth_dgms')) {
    edges.push({
      from: primaryId,
      to: 'auth_dgms',
      relation: 'sector_override_safety_authority',
      note: 'DGMS holds exclusive mines safety jurisdiction overriding state Factory Inspectorate.',
    });
  }
  if (nodes.some((n) => n.id === 'auth_shebox')) {
    edges.push({
      from: primaryId,
      to: 'auth_shebox',
      relation: 'confidential_specialist_channel',
      note: 'POSH complaints bypass general apprenticeship contract queues for confidentiality.',
    });
  }
  edges.push({
    from: 'auth_rdsde_oversight',
    to: 'auth_cpgrams',
    relation: 'unresponsive_escalation',
    note: 'Formal central grievance escalation if indicative timelines are missed.',
  });

  return {
    nodes,
    edges,
    primaryAuthorityId: primaryId,
    hasUncertaintyOrStale: nodes.some((n) => n.uncertainty || n.freshnessStatus === 'stale' || n.freshnessStatus === 'stale_conflict'),
  };
}

/**
 * Deterministically detects governance/jurisdiction ambiguities for reviewer triage.
 */
export function detectCaseAmbiguities({
  caseData,
  jurisdictionConfig,
  jurisdictionFallbackUsed = false,
  authorityRouting,
  referenceDate = DEFAULT_REFERENCE_DATE,
  existingAmbiguities = [],
}) {
  const existingMap = new Map(existingAmbiguities.map((item) => [item.id, item]));
  const detected = [];

  const register = (item) => {
    const prev = existingMap.get(item.id);
    if (prev) {
      detected.push({
        ...item,
        status: prev.status,
        reviewerRole: prev.reviewerRole || null,
        rationale: prev.rationale || '',
        updatedAt: prev.updatedAt || null,
      });
    } else {
      detected.push({
        ...item,
        status: AMBIGUITY_STATUS.OPEN,
        reviewerRole: null,
        rationale: '',
        updatedAt: null,
      });
    }
  };

  if (jurisdictionFallbackUsed) {
    register({
      id: 'AMB_JURISDICTION_FALLBACK',
      title: 'Unconfigured jurisdiction fell back to Central baseline',
      severity: AMBIGUITY_SEVERITY.BLOCKING,
      category: 'jurisdiction',
      description:
        'Selected state/UT has no local overlay configured yet. A reviewer or steward must confirm local DISH and State Adviser contacts before external filing.',
      sourceIds: ['src_state_labour_dir', 'src_dgt_portal'],
    });
  }

  if (caseData.establishmentType === 'unknown_establishment') {
    register({
      id: 'AMB_ESTABLISHMENT_TYPE',
      title: 'Establishment safety statute unclear',
      severity: AMBIGUITY_SEVERITY.BLOCKING,
      category: 'jurisdiction',
      description:
        'Unknown whether the workplace is governed by Factories Act / DISH, Mines Act / DGMS, or Shops & Establishments rules.',
      sourceIds: ['src_dgfasli_safety', 'src_dgms_mines', 'src_state_labour_dir'],
    });
  }

  if (caseData.establishmentType === 'mine_quarry') {
    register({
      id: 'AMB_MINES_DUAL_AUTHORITY',
      title: 'Mine/quarry dual-authority routing conflict (DGMS vs State Factories)',
      severity: AMBIGUITY_SEVERITY.BLOCKING,
      category: 'authority_conflict',
      description:
        'Mines and quarries fall under DGMS (Central), not State DISH, while apprenticeship contract issues still involve NAPS/NATS.',
      sourceIds: ['src_dgms_mines', 'src_india_code_apprentices_act'],
    });
  }

  if (caseData.scheme === 'unknown_scheme') {
    register({
      id: 'AMB_SCHEME_UNKNOWN',
      title: 'Apprenticeship scheme (NAPS vs NATS vs State) unresolved',
      severity: AMBIGUITY_SEVERITY.BLOCKING,
      category: 'scheme_routing',
      description:
        'Unable to determine whether RDSDE/State Adviser (NAPS) or Regional BOAT/BOPT (NATS) holds contract oversight.',
      sourceIds: ['src_naps_portal', 'src_nats_portal'],
    });
  }

  if (caseData.contractStatus === 'informal_unregistered' || caseData.contractStatus === 'pending_approval') {
    register({
      id: 'AMB_CONTRACT_STATUS',
      title: 'Unregistered or pending apprenticeship contract',
      severity: AMBIGUITY_SEVERITY.BLOCKING,
      category: 'eligibility',
      description:
        'Apprenticeship portal remedies may not accept an unregistered trainee. Confirm whether general Labour Dept / Legal Aid route should lead.',
      sourceIds: ['src_india_code_apprentices_act', 'src_nalsa_legal_aid'],
    });
  }

  if (caseData.multiStateEstablishment) {
    register({
      id: 'AMB_MULTI_STATE_SPHERE',
      title: 'Multi-state establishment — Central vs State sphere overlap',
      severity: AMBIGUITY_SEVERITY.ADVISORY,
      category: 'jurisdiction',
      description:
        'Establishment operates across multiple states. Confirm where the physical site is located and whether Central-sphere rules apply.',
      sourceIds: ['src_samadhan_labour', 'src_state_labour_dir'],
    });
  }

  if (caseData.injuryOccurred || caseData.hazardCategory === 'injury_medical_denial') {
    register({
      id: 'AMB_ESIC_COVERAGE',
      title: 'Injury medical coverage (ESIC vs employer insurance) uncertain',
      severity: AMBIGUITY_SEVERITY.ADVISORY,
      category: 'coverage_uncertainty',
      description:
        'ESI applicability for apprentices varies by contract and establishment class. Confirm coverage directly with ESIC or local labour office.',
      sourceIds: ['src_esic_portal'],
    });
  }

  if (caseData.minorApprentice) {
    register({
      id: 'AMB_MINOR_PROTECTION',
      title: 'Under-18 apprentice protection escalation',
      severity: AMBIGUITY_SEVERITY.ADVISORY,
      category: 'safeguarding',
      description:
        'Verify hazardous-process restrictions and child/adolescent labour protection pathways with official authorities.',
      sourceIds: ['src_india_code_apprentices_act', 'src_nalsa_legal_aid'],
    });
  }

  // Flag stale sources referenced by current jurisdiction / authorities
  const staleSources = (jurisdictionConfig.sourceIds || [])
    .map((id) => OFFICIAL_SOURCE_MAP[id])
    .filter(Boolean)
    .filter((src) => evaluateSourceFreshness(src, referenceDate).needsReverification);

  if (staleSources.length > 0) {
    register({
      id: 'AMB_STALE_SOURCE_RECORD',
      title: `Stale official source verification (${staleSources.length} source${staleSources.length > 1 ? 's' : ''})`,
      severity: AMBIGUITY_SEVERITY.ADVISORY,
      category: 'source_freshness',
      description: `Verification window exceeded for: ${staleSources.map((s) => s.title).join(', ')}. Re-verify portal details before external filing.`,
      sourceIds: staleSources.map((s) => s.id),
    });
  }

  if (jurisdictionConfig.oshTransitionUncertain) {
    register({
      id: 'AMB_OSH_CODE_TRANSITION',
      title: 'OSH Code 2020 vs Factories Act state-rule transition note',
      severity: AMBIGUITY_SEVERITY.ADVISORY,
      category: 'statutory_transition',
      description:
        'Check latest state notification to confirm whether Factories Act state rules or notified OSH Code rules govern inspection procedures.',
      sourceIds: ['src_dgfasli_safety'],
    });
  }

  // Preserve any reviewer-created manual ambiguities
  for (const existing of existingAmbiguities) {
    if (!detected.some((d) => d.id === existing.id) && existing.origin === 'manual') {
      detected.push(existing);
    }
  }

  const trimmed = detected.slice(0, MAX_AMBIGUITY_ITEMS);
  const blockingOpenCount = trimmed.filter(
    (a) =>
      a.severity === AMBIGUITY_SEVERITY.BLOCKING &&
      (a.status === AMBIGUITY_STATUS.OPEN || a.status === AMBIGUITY_STATUS.UNDER_REVIEW)
  ).length;
  const advisoryOpenCount = trimmed.filter(
    (a) =>
      a.severity === AMBIGUITY_SEVERITY.ADVISORY &&
      (a.status === AMBIGUITY_STATUS.OPEN || a.status === AMBIGUITY_STATUS.UNDER_REVIEW)
  ).length;

  return {
    items: trimmed,
    blockingOpenCount,
    advisoryOpenCount,
    canProceedToOfficialHandoff: blockingOpenCount === 0,
    routedAuthorityCount: authorityRouting?.nodes?.length || 0,
  };
}

/**
 * Applies a role-guarded reviewer action to an ambiguity item and logs history.
 */
export function updateAmbiguityStatus({
  ambiguities = [],
  itemId,
  roleId,
  action,
  rationale = '',
  jurisdictionId = 'IN',
  versionHistory = [],
  timestamp = new Date().toISOString(),
}) {
  const check = validateAmbiguityDecision({ roleId, action, rationale });
  if (!check.valid) {
    return {
      ok: false,
      error: check.errors.map((e) => e.message).join(' '),
      ambiguities,
      versionHistory,
    };
  }

  const target = ambiguities.find((a) => a.id === itemId);
  if (!target) {
    return {
      ok: false,
      error: `Ambiguity item "${itemId}" was not found.`,
      ambiguities,
      versionHistory,
    };
  }

  const statusMap = {
    start_review: AMBIGUITY_STATUS.UNDER_REVIEW,
    resolve: AMBIGUITY_STATUS.RESOLVED,
    escalate: AMBIGUITY_STATUS.ESCALATED,
    reopen: AMBIGUITY_STATUS.OPEN,
  };

  const nextStatus = statusMap[action];
  const safeRationale = redactSensitiveText(check.rationale, { max: 500 });

  const nextAmbiguities = ambiguities.map((item) =>
    item.id === itemId
      ? {
          ...item,
          status: nextStatus,
          reviewerRole: roleId,
          rationale: safeRationale || item.rationale,
          updatedAt: timestamp,
        }
      : item
  );

  const previousVersionId = versionHistory.length > 0 ? versionHistory[versionHistory.length - 1].versionId : null;
  const entry = createVersionHistoryEntry({
    timestamp,
    actorRole: roleId,
    changeType: `ambiguity_${action}`,
    summary: `Marked ${itemId} as "${nextStatus}".`,
    jurisdictionId,
    sourceIds: target.sourceIds || [],
    diffSummary: `${itemId}: ${target.status} -> ${nextStatus}${safeRationale ? ` (${safeRationale})` : ''}`,
    previousVersionId,
  });

  return {
    ok: true,
    ambiguities: nextAmbiguities,
    versionHistory: [...versionHistory, entry].slice(-MAX_VERSION_HISTORY_ENTRIES),
    entry,
  };
}

/**
 * Evaluates whether moving from currentStageId to targetStageId is permitted.
 */
export function evaluateStageTransition({
  currentStageId,
  targetStageId,
  roleId,
  ambiguitySummary,
  guidanceBoundaryConfirmed = false,
}) {
  const current = WORKFLOW_STAGE_MAP[currentStageId];
  const target = WORKFLOW_STAGE_MAP[targetStageId];
  const role = USER_ROLE_MAP[roleId];

  if (!current || !target) {
    return { allowed: false, reason: 'Invalid workflow stage identifier.' };
  }
  if (!role) {
    return { allowed: false, reason: 'Unknown active role.' };
  }
  if (targetStageId === currentStageId) {
    return { allowed: true, reason: 'Already in this stage.' };
  }

  // Require boundary confirmation before leaving orientation stages toward official handoff
  if (
    (targetStageId === 'official_handoff' || targetStageId === 'followup_escalation') &&
    !guidanceBoundaryConfirmed
  ) {
    return {
      allowed: false,
      reason:
        'Confirm that you understand this navigator provides informational guidance only (not an official submission or decision).',
    };
  }

  // Role guard for ambiguity review stage transitions
  if (currentStageId === 'ambiguity_review' && targetStageId === 'official_handoff' && !role.canAdvanceReviewStage) {
    return {
      allowed: false,
      reason: `${role.label} cannot clear the Ambiguity Review gate. Switch to a Trained Case Reviewer or Source Steward.`,
    };
  }

  // Hard governance gate: cannot hand off while blocking ambiguities remain open
  if (target.requiresNoBlockingAmbiguities && ambiguitySummary?.blockingOpenCount > 0) {
    return {
      allowed: false,
      reason: `Blocked by ${ambiguitySummary.blockingOpenCount} open blocking ambiguit${ambiguitySummary.blockingOpenCount === 1 ? 'y' : 'ies'}. Resolve or escalate them in the Ambiguity Queue first.`,
    };
  }

  const isNextAllowed = current.nextStages.includes(targetStageId);
  const isBackward = target.order < current.order;
  if (!isNextAllowed && !isBackward) {
    return {
      allowed: false,
      reason: `Cannot jump directly from "${current.shortTitle}" to "${target.shortTitle}". Follow the governed sequence.`,
    };
  }

  return {
    allowed: true,
    reason: `Transition to "${target.title}" permitted under ${role.label}.`,
    targetBoundary: BOUNDARY_LABELS[target.boundary] || BOUNDARY_LABELS[DECISION_BOUNDARY.INFORMATIONAL_GUIDANCE],
  };
}

/**
 * Evaluates indicative SLA / escalation timing from non-sensitive day counts.
 */
export function evaluateEscalationWindow(caseData, jurisdictionConfig) {
  const internalSla = Number(jurisdictionConfig.internalResponseIndicativeDays) || 7;
  const externalSla = Number(jurisdictionConfig.externalFollowupIndicativeDays) || 21;
  const escalationSla = Number(jurisdictionConfig.escalationThresholdDays) || 45;

  if (caseData.immediateDanger || caseData.injuryOccurred) {
    return {
      tier: 'immediate_emergency',
      label: 'Immediate Action — Bypass internal waiting',
      explanation: 'Do not wait for internal establishment response windows when life, safety, or urgent medical care is at risk.',
      nextStep: 'Contact emergency services (112/108/101) first, then file directly with the safety inspectorate.',
    };
  }

  if (caseData.externalPortalFiled) {
    if (caseData.daysSinceExternalFiling >= escalationSla) {
      return {
        tier: 'central_escalation_eligible',
        label: 'Indicative escalation window reached',
        explanation: `${caseData.daysSinceExternalFiling} days elapsed vs indicative ${escalationSla}-day threshold for ${jurisdictionConfig.name}.`,
        nextStep: 'Consider escalating via CPGRAMS or higher statutory oversight office with your offline acknowledgement record.',
      };
    }
    if (caseData.daysSinceExternalFiling >= externalSla) {
      return {
        tier: 'followup_due',
        label: 'Follow-up reminder window',
        explanation: `${caseData.daysSinceExternalFiling} days elapsed vs indicative ${externalSla}-day external response target.`,
        nextStep: 'Check status directly on the official portal and retain dated follow-up records offline.',
      };
    }
    return {
      tier: 'awaiting_official_review',
      label: 'Within indicative review window',
      explanation: `${caseData.daysSinceExternalFiling} of ${externalSla} indicative days elapsed since official filing.`,
      nextStep: 'Monitor the official portal; this navigator cannot read or change live government case status.',
    };
  }

  if (caseData.internalReportAttempted && !caseData.internalResponseReceived && caseData.daysSinceInternalReport >= internalSla) {
    return {
      tier: 'external_filing_recommended',
      label: 'Indicative internal wait exceeded',
      explanation: `${caseData.daysSinceInternalReport} days since internal notice without resolution (indicative threshold: ${internalSla} days).`,
      nextStep: 'Proceed to prepare an external submission directly on the verified official authority portal.',
    };
  }

  return {
    tier: 'preparation',
    label: 'Preparation & safety planning',
    explanation: `Indicative timelines for ${jurisdictionConfig.name}: ${internalSla}d internal, ${externalSla}d external follow-up, ${escalationSla}d escalation.`,
    nextStep: 'Timelines are indicative guidance only, not enforceable guarantees.',
  };
}

/**
 * Filters evidence readiness checklist to items relevant for the current case.
 */
export function getRelevantChecklistItems(caseData) {
  return EVIDENCE_CHECKLIST_ITEMS.filter((item) => {
    if (item.requiredFor.includes('all')) return true;
    return (
      item.requiredFor.includes(caseData.hazardCategory) ||
      item.requiredFor.includes(caseData.contractStatus)
    );
  });
}

/**
 * Full deterministic workspace evaluation uniting validation, jurisdiction,
 * urgency, authority routing, ambiguities, escalation timing, and sources.
 */
export function evaluateWorkspace({
  caseInput,
  roleId = 'apprentice_reporter',
  currentStageId = 'intake_safety_triage',
  configOverrides = {},
  existingAmbiguities = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const validation = validateCaseInput(caseInput, referenceDate);
  const caseData = validation.normalized;
  const role = USER_ROLE_MAP[roleId] || USER_ROLE_MAP.apprentice_reporter;
  const jurisdiction = resolveJurisdictionConfig(caseData.jurisdictionId, configOverrides);
  const safety = evaluateSafetyUrgency(caseData);
  const authorities = buildAuthorityRouting({
    caseData,
    jurisdictionConfig: jurisdiction.config,
    referenceDate,
  });
  const ambiguities = detectCaseAmbiguities({
    caseData,
    jurisdictionConfig: jurisdiction.config,
    jurisdictionFallbackUsed: jurisdiction.fallbackUsed,
    authorityRouting: authorities,
    referenceDate,
    existingAmbiguities,
  });
  const escalation = evaluateEscalationWindow(caseData, jurisdiction.config);
  const checklist = getRelevantChecklistItems(caseData);
  const sources = OFFICIAL_SOURCES.map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, referenceDate),
  }));
  const currentStage = WORKFLOW_STAGE_MAP[currentStageId] || WORKFLOW_STAGES[0];
  const stageBoundary = BOUNDARY_LABELS[currentStage.boundary];

  return {
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    role,
    caseData,
    validation,
    jurisdiction,
    safety,
    authorities,
    ambiguities,
    escalation,
    checklist,
    sources,
    currentStage,
    stageBoundary,
  };
}

/**
 * Produces a strictly redacted, privacy-audited JSON summary payload for local copy/export.
 */
export function buildSafeExportSummary({
  evaluation,
  checkedItemIds = [],
  versionHistory = [],
  exportedAt = new Date().toISOString(),
}) {
  const payload = stripDisallowedKeys({
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    boundaryNotice:
      'INFORMATIONAL GUIDANCE SUMMARY ONLY — NOT AN OFFICIAL COMPLAINT SUBMISSION OR GOVERNMENT DECISION.',
    jurisdiction: {
      id: evaluation.jurisdiction.config.id,
      name: evaluation.jurisdiction.config.name,
      configVersion: evaluation.jurisdiction.config.configVersion,
      effectiveFrom: evaluation.jurisdiction.config.effectiveFrom,
      isOverridden: evaluation.jurisdiction.isOverridden,
    },
    currentStage: {
      id: evaluation.currentStage.id,
      title: evaluation.currentStage.title,
      boundary: evaluation.currentStage.boundary,
    },
    activeRole: {
      id: evaluation.role.id,
      label: evaluation.role.label,
      scope: evaluation.role.scope,
    },
    caseSummary: {
      establishmentType: evaluation.caseData.establishmentType,
      scheme: evaluation.caseData.scheme,
      hazardCategory: evaluation.caseData.hazardCategory,
      contractStatus: evaluation.caseData.contractStatus,
      immediateDanger: evaluation.caseData.immediateDanger,
      injuryOccurred: evaluation.caseData.injuryOccurred,
      minorApprentice: evaluation.caseData.minorApprentice,
      retaliationRisk: evaluation.caseData.retaliationRisk,
      urgency: evaluation.safety.urgency,
      redactedNotes: redactSensitiveText(evaluation.caseData.notes, { max: 800 }),
    },
    routedAuthorities: evaluation.authorities.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      relationship: node.relationship,
      safeUrl: node.safeUrl,
      lastVerifiedDate: node.lastVerifiedDate,
      freshnessStatus: node.freshnessStatus,
      uncertainty: node.uncertainty,
    })),
    ambiguitySummary: {
      blockingOpenCount: evaluation.ambiguities.blockingOpenCount,
      advisoryOpenCount: evaluation.ambiguities.advisoryOpenCount,
      canProceedToOfficialHandoff: evaluation.ambiguities.canProceedToOfficialHandoff,
      items: evaluation.ambiguities.items.map((a) => ({
        id: a.id,
        severity: a.severity,
        status: a.status,
        rationale: redactSensitiveText(a.rationale, { max: 300 }),
      })),
    },
    checklistProgress: {
      completedCount: Array.isArray(checkedItemIds) ? checkedItemIds.length : 0,
      totalRelevant: evaluation.checklist.length,
    },
    versionHistoryCount: versionHistory.length,
    latestVersionId: versionHistory.length > 0 ? versionHistory[versionHistory.length - 1].versionId : null,
  });

  const safetyAudit = auditExportSafety(payload);
  return { payload, safetyAudit };
}

/**
 * @file engine.js
 * @description Pure, deterministic, explainable decision-tree engine for Indian
 * rental housing public authority jurisdiction and remedy routing (#7487).
 *
 * Guarantees:
 * - Every decision emits an ordered, explainable `decisionPath` trace.
 * - Source freshness (>180 days), missing dates/URLs, conflicts, and
 *   unavailable/superseded states are computed explicitly.
 * - Official references and unverified user-submitted reports remain strictly
 *   separated.
 * - Audit history is append-only and privacy-redacted.
 * - No output claims legal authority or government submission.
 */

import {
  AUTHORITIES,
  CATALOG_META,
  CONFLICT_CATALOG,
  EVIDENCE_CHECKLIST,
  getAuthorityById,
  getJurisdictionById,
  getSourceById,
  ISSUE_CATEGORIES,
  OFFICIAL_SOURCES,
  TENANCY_TYPES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactRentalNote,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  daysBetweenIsoDates,
  isValidIsoDate,
  MAX_AUDIT_EVENTS,
  RULE_VERSION,
  STALE_AFTER_DAYS,
  validateConflictReviewInput,
  validateCorrectionDraft,
  validateDecisionInput,
} from './schema.js';

/**
 * Evaluates source freshness and transparency flags relative to referenceDate.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return {
      sourceId: '',
      effectiveStatus: 'unverified',
      ageDays: null,
      isStale: true,
      hasHttpsUrl: false,
      warnings: ['Source record is missing or malformed.'],
    };
  }

  const warnings = [];
  const hasHttpsUrl = Boolean(safeShareableHttpsUrl(source.url));
  if (!hasHttpsUrl && source.dataKind === 'official_reference') {
    warnings.push('Missing verified HTTPS URL — check official gazette manually.');
  }

  const ageDays = source.lastVerifiedDate
    ? daysBetweenIsoDates(source.lastVerifiedDate, effectiveRef)
    : null;

  let isStale = false;
  if (ageDays === null) {
    isStale = true;
    warnings.push('Missing or invalid last-verified date.');
  } else if (ageDays > STALE_AFTER_DAYS) {
    isStale = true;
    warnings.push(`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day review threshold).`);
  } else if (ageDays < 0) {
    warnings.push('Verification date is in the future relative to selected reference date.');
  }

  let effectiveStatus = source.status || 'unverified';
  if (source.status === 'verified_current' && isStale) {
    effectiveStatus = 'stale';
  }
  if (source.status === 'conflicting') {
    warnings.push('Conflicting guidance flagged — review side-by-side sources before acting.');
  }
  if (source.status === 'unavailable') {
    warnings.push('Dedicated portal URL unavailable — verify offline office or DLSA.');
  }
  if (source.status === 'superseded') {
    warnings.push('Superseded reference — retained for audit continuity only.');
  }

  return {
    sourceId: source.id,
    effectiveStatus,
    ageDays,
    isStale,
    hasHttpsUrl,
    warnings,
  };
}

/**
 * Returns conflict records matching the selected jurisdiction and issue category.
 */
export function detectRecordConflicts(stateId, issueCategory) {
  return CONFLICT_CATALOG.filter((conflict) => {
    const matchesJurisdiction =
      conflict.jurisdictionIds.includes('all') ||
      conflict.jurisdictionIds.includes(stateId);
    const matchesIssue =
      conflict.issueCategories.includes('all') ||
      conflict.issueCategories.includes(issueCategory);
    return matchesJurisdiction && matchesIssue;
  });
}

/**
 * Evaluates the multi-step rental housing jurisdiction & remedy decision tree.
 * Returns an explainable trace, primary/secondary authorities, escalation
 * ladder, process stages, active conflicts, and uncertainty classification.
 */
export function evaluateDecisionTree(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const validation = validateDecisionInput(rawInput);

  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      ruleVersion: RULE_VERSION,
      referenceDate: effectiveRef,
    };
  }

  const input = {
    stateId: rawInput.stateId,
    tenancyType: rawInput.tenancyType,
    issueCategory: rawInput.issueCategory,
    agreementStatus: rawInput.agreementStatus,
    rentBand: rawInput.rentBand,
    urgentLockoutOrCutoff: Boolean(rawInput.urgentLockoutOrCutoff),
    priorNoticeSent: Boolean(rawInput.priorNoticeSent),
    isPublicHousingAllotment: Boolean(rawInput.isPublicHousingAllotment),
    hasConsumerBrokerDispute: Boolean(rawInput.hasConsumerBrokerDispute),
    eligibleForLegalAid: Boolean(rawInput.eligibleForLegalAid),
  };

  const jurisdiction = getJurisdictionById(input.stateId);
  const issueMeta = ISSUE_CATEGORIES.find((i) => i.id === input.issueCategory) || ISSUE_CATEGORIES[0];
  const tenancyMeta = TENANCY_TYPES.find((t) => t.id === input.tenancyType) || TENANCY_TYPES[0];

  const decisionPath = [];
  const uncertaintyFlags = [];
  const secondaryIds = new Set();
  let primaryId = jurisdiction.primaryForum;
  let escalationIds = [];
  let uncertaintyState = 'clear_statutory_guidance';

  // Step 1: Emergency safety / illegal lockout check
  if (input.urgentLockoutOrCutoff || input.issueCategory === 'illegal_eviction') {
    decisionPath.push({
      step: 1,
      nodeId: 'node-safety-override',
      question: 'Is there an active forcible lockout, physical threat, or urgent essential-service cut-off?',
      answer: input.urgentLockoutOrCutoff ? 'Yes — immediate safety override active' : 'Issue involves threatened/illegal eviction',
      effect: input.urgentLockoutOrCutoff
        ? 'Prioritizes Emergency 112 / Local Police for immediate safety while retaining statutory tenancy forum for civil restoration.'
        : 'Flags Police 112 as parallel safety backup alongside statutory eviction/injunction forum.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-indiacode-tpa'],
      uncertaintyState: input.urgentLockoutOrCutoff ? 'emergency_safety_first' : 'conditional_check_portal',
    });
    if (input.urgentLockoutOrCutoff) {
      primaryId = 'emergency_police';
      secondaryIds.add(jurisdiction.primaryForum);
      uncertaintyState = 'emergency_safety_first';
      uncertaintyFlags.push('Immediate safety takes priority over civil filing. Police do not adjudicate deposit/rent amounts.');
    } else {
      secondaryIds.add('emergency_police');
    }
  } else {
    decisionPath.push({
      step: 1,
      nodeId: 'node-safety-override',
      question: 'Is there an active forcible lockout, physical threat, or urgent essential-service cut-off?',
      answer: 'No active emergency override selected',
      effect: 'Proceeds to tenancy type and statutory jurisdiction checks.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-mohua-mta'],
      uncertaintyState: 'clear_statutory_guidance',
    });
  }

  // Step 2: Public housing / statutory allotment vs private lease
  const isPublicHousing =
    input.isPublicHousingAllotment ||
    input.tenancyType === 'public_housing' ||
    input.issueCategory === 'public_allotment';

  if (isPublicHousing) {
    decisionPath.push({
      step: 2,
      nodeId: 'node-public-housing',
      question: 'Is this a public housing allotment, government quarter, or slum rehab transit-rent matter?',
      answer: 'Yes — statutory housing body branch',
      effect: 'Routes substantive allotment/transit-rent grievance to the issuing Housing Board / Allotment Authority instead of private Rent Court.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-mh-maharera'],
      uncertaintyState: 'conditional_check_portal',
    });
    if (!input.urgentLockoutOrCutoff) {
      primaryId = 'public_housing_authority';
    } else {
      secondaryIds.add('public_housing_authority');
    }
    uncertaintyFlags.push('Exact allotment/RERA authority depends on the issuing agency named on your official letter.');
    escalationIds = ['public_housing_authority', 'legal_aid_dlsa', 'civil_court'];
  } else {
    decisionPath.push({
      step: 2,
      nodeId: 'node-public-housing',
      question: 'Is this a public housing allotment, government quarter, or slum rehab transit-rent matter?',
      answer: 'No — private or managed accommodation branch',
      effect: 'Continues to service-provider vs. tenancy statutory classification.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-mohua-mta'],
      uncertaintyState: 'clear_statutory_guidance',
    });
  }

  // Step 3: Consumer-service relationship (broker, platform, managed PG)
  const isConsumerServicePath =
    !isPublicHousing &&
    (input.issueCategory === 'broker_platform_fee' ||
      input.hasConsumerBrokerDispute ||
      input.tenancyType === 'managed_pg_coliving');

  if (isConsumerServicePath) {
    decisionPath.push({
      step: 3,
      nodeId: 'node-consumer-boundary',
      question: 'Does the dispute involve a paid service provider (broker, listing platform, or managed PG operator)?',
      answer: 'Yes — consumer-service boundary matched',
      effect: 'Routes broker/platform/PG service deficiency to NCH 1915 and e-Jagriti; pure landlord rent/title claims remain outside consumer forums.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-ejagriti', 'src-nch-1915', 'src-legacy-edaakhil-superseded'],
      uncertaintyState: 'conditional_check_portal',
    });
    if (!input.urgentLockoutOrCutoff) {
      primaryId = 'consumer_commission';
    } else {
      secondaryIds.add('consumer_commission');
    }
    secondaryIds.add(jurisdiction.primaryForum);
    uncertaintyFlags.push('Verify your contract names a service operator; Consumer Commissions do not normally hear pure private lease disputes.');
  } else {
    decisionPath.push({
      step: 3,
      nodeId: 'node-consumer-boundary',
      question: 'Does the dispute involve a paid service provider (broker, listing platform, or managed PG operator)?',
      answer: 'No — landlord-tenant or civic/registration path',
      effect: 'Proceeds to State tenancy statute and specialized administrative channels.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-ejagriti'],
      uncertaintyState: 'clear_statutory_guidance',
    });
  }

  // Step 4: Specialized administrative issues (registration vs habitability/utility)
  if (input.issueCategory === 'agreement_registration') {
    decisionPath.push({
      step: 4,
      nodeId: 'node-admin-specialty',
      question: 'Is the core task agreement execution, stamp duty, or formal registration?',
      answer: 'Yes — Sub-Registrar / Tenancy Portal branch',
      effect: jurisdiction.hasOnlineTenancyPortal
        ? `Routes to ${jurisdiction.name} online tenancy portal and Sub-Registrar office.`
        : 'Routes to State Sub-Registrar / Stamps & Registration office for instrument registration.',
      ruleVersion: RULE_VERSION,
      sourceIds: jurisdiction.sourceIds,
      uncertaintyState: jurisdiction.hasOnlineTenancyPortal ? 'clear_statutory_guidance' : 'conditional_check_portal',
    });
    if (!input.urgentLockoutOrCutoff && !isPublicHousing) {
      primaryId = 'sub_registrar';
      if (jurisdiction.regimeType === 'mta_aligned') secondaryIds.add('rent_authority');
    }
  } else if (input.issueCategory === 'habitability_repair' && !isPublicHousing) {
    decisionPath.push({
      step: 4,
      nodeId: 'node-admin-specialty',
      question: 'Does the issue involve public structural safety, sanitation, drainage, or utility infrastructure?',
      answer: 'Yes — ULB / Utility parallel channel',
      effect: 'Adds Municipal Corporation (ULB) / Utility Ombudsman alongside tenancy forum for structural/public-health hazards.',
      ruleVersion: RULE_VERSION,
      sourceIds: jurisdiction.sourceIds,
      uncertaintyState: 'conditional_check_portal',
    });
    secondaryIds.add('ulb_municipal');
  } else {
    decisionPath.push({
      step: 4,
      nodeId: 'node-admin-specialty',
      question: 'Does a specialized registration or municipal safety branch override the primary tenancy forum?',
      answer: 'No — proceed to State statute regime check',
      effect: `Applies ${jurisdiction.name} regime (${jurisdiction.statuteName}).`,
      ruleVersion: RULE_VERSION,
      sourceIds: jurisdiction.sourceIds,
      uncertaintyState: 'clear_statutory_guidance',
    });
  }

  // Step 5: Jurisdiction & Rent-Band Exemption Check
  const isExemptOrHighValue =
    input.rentBand === 'exempt_high_value' ||
    (input.stateId === 'delhi' && input.rentBand === 'standard_market');

  if (!isPublicHousing && !isConsumerServicePath && input.issueCategory !== 'agreement_registration') {
    if (jurisdiction.regimeType === 'mta_aligned') {
      decisionPath.push({
        step: 5,
        nodeId: 'node-state-regime',
        question: `Which statutory regime governs ${jurisdiction.name}?`,
        answer: `${jurisdiction.statuteName} (MTA-aligned 3-tier model)`,
        effect: 'Primary tier is Rent Authority, escalating to Rent Court and Rent Tribunal; confirm district notification.',
        ruleVersion: RULE_VERSION,
        sourceIds: jurisdiction.sourceIds,
        uncertaintyState:
          jurisdiction.verificationStatus === 'stale' ? 'conditional_check_portal' : 'clear_statutory_guidance',
      });
      escalationIds = ['rent_authority', 'rent_court', 'rent_tribunal'];
      if (jurisdiction.verificationStatus === 'stale') {
        uncertaintyFlags.push(`${jurisdiction.name} source is stale (>180 days since last verification). Confirm current portal rules.`);
      }
    } else if (isExemptOrHighValue) {
      decisionPath.push({
        step: 5,
        nodeId: 'node-state-regime',
        question: `Does the selected rent band fall inside legacy Rent Control protection in ${jurisdiction.name}?`,
        answer: 'Likely outside legacy threshold — Civil Court / Transfer of Property Act branch',
        effect: 'Routes substantive adjudication to competent Civil Court under contract & Transfer of Property Act, 1882.',
        ruleVersion: RULE_VERSION,
        sourceIds: ['src-indiacode-tpa', ...jurisdiction.sourceIds],
        uncertaintyState: 'conditional_check_portal',
      });
      if (!input.urgentLockoutOrCutoff) {
        primaryId = 'civil_court';
      } else {
        secondaryIds.add('civil_court');
      }
      escalationIds = ['civil_court', 'legal_aid_dlsa'];
      uncertaintyFlags.push('Exemption thresholds depend on building age, municipal area, and rent amount — confirm locally.');
    } else {
      decisionPath.push({
        step: 5,
        nodeId: 'node-state-regime',
        question: `Which statutory regime governs ${jurisdiction.name}?`,
        answer: `${jurisdiction.statuteName}`,
        effect: jurisdiction.civilCourtNote,
        ruleVersion: RULE_VERSION,
        sourceIds: jurisdiction.sourceIds,
        uncertaintyState:
          jurisdiction.verificationStatus === 'unverified' ? 'ambiguous_conflict_present' : 'conditional_check_portal',
      });
      escalationIds =
        jurisdiction.primaryForum === 'rent_court'
          ? ['rent_court', 'civil_court', 'legal_aid_dlsa']
          : ['civil_court', 'legal_aid_dlsa'];
      if (jurisdiction.verificationStatus === 'unverified') {
        uncertaintyFlags.push('Fallback State/UT selected — statute details are not verified here. Confirm with State gazette or DLSA.');
      }
    }
  } else if (escalationIds.length === 0) {
    escalationIds = isConsumerServicePath
      ? ['consumer_commission', 'legal_aid_dlsa']
      : ['sub_registrar', jurisdiction.primaryForum, 'legal_aid_dlsa'];
  }

  // Step 6: Agreement & Notice readiness + Legal Aid
  if (input.agreementStatus === 'oral_informal' || input.agreementStatus === 'written_unregistered') {
    decisionPath.push({
      step: 6,
      nodeId: 'node-agreement-readiness',
      question: 'Is there a registered / intimated written agreement?',
      answer: input.agreementStatus === 'oral_informal' ? 'Oral / informal only' : 'Written but unregistered',
      effect: 'Adds evidentiary-risk flag: MTA-aligned fast-track forums may restrict remedies without registered intimation; preserve payment trail.',
      ruleVersion: RULE_VERSION,
      sourceIds: ['src-mohua-mta'],
      uncertaintyState: 'conditional_check_portal',
    });
    uncertaintyFlags.push(
      'Unregistered or oral agreement may limit summary Rent Authority remedies. Preserve bank/UPI receipts and consult DLSA.'
    );
  } else {
    decisionPath.push({
      step: 6,
      nodeId: 'node-agreement-readiness',
      question: 'Is there a registered / intimated written agreement?',
      answer: input.agreementStatus === 'written_registered' ? 'Written & registered' : 'Expired / holding-over',
      effect:
        input.agreementStatus === 'written_registered'
          ? 'Satisfies baseline documentary expectation; check stamp/portal copy.'
          : 'Expired lease creates holding-over/renewal ambiguity — verify notice clause before escalating.',
      ruleVersion: RULE_VERSION,
      sourceIds: jurisdiction.sourceIds,
      uncertaintyState:
        input.agreementStatus === 'written_registered' ? 'clear_statutory_guidance' : 'conditional_check_portal',
    });
    if (input.agreementStatus === 'expired_holding_over') {
      uncertaintyFlags.push('Expired agreement terms vary by State law and notice clause.');
    }
  }

  if (input.eligibleForLegalAid || input.rentBand === 'unknown_unsure') {
    secondaryIds.add('legal_aid_dlsa');
  } else {
    secondaryIds.add('legal_aid_dlsa');
  }

  // Source freshness audit on relevant sources
  const referencedSourceIds = Array.from(
    new Set([
      ...jurisdiction.sourceIds,
      ...decisionPath.flatMap((step) => step.sourceIds || []),
      ...getAuthorityById(primaryId).sourceIds,
    ])
  );
  const sourceEvaluations = referencedSourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      source: src,
      freshness: evaluateSourceFreshness(src, effectiveRef),
    }));

  const staleOrUnavailableSources = sourceEvaluations.filter(
    (entry) =>
      entry.freshness.isStale ||
      entry.freshness.effectiveStatus === 'unavailable' ||
      entry.freshness.effectiveStatus === 'conflicting'
  );
  if (staleOrUnavailableSources.length > 0) {
    uncertaintyFlags.push(
      `${staleOrUnavailableSources.length} referenced source(s) are stale, conflicting, or unavailable as of ${effectiveRef}.`
    );
  }

  // Active conflict detection
  const activeConflicts = detectRecordConflicts(input.stateId, input.issueCategory);
  if (activeConflicts.length > 0 && uncertaintyState !== 'emergency_safety_first') {
    uncertaintyState = 'ambiguous_conflict_present';
  } else if (uncertaintyState === 'clear_statutory_guidance' && uncertaintyFlags.length > 0) {
    uncertaintyState = 'conditional_check_portal';
  }

  secondaryIds.delete(primaryId);

  const primaryAuthority = getAuthorityById(primaryId);
  const secondaryAuthorities = Array.from(secondaryIds).map((id) => getAuthorityById(id));
  const escalationChain = Array.from(new Set(escalationIds)).map((id, idx) => ({
    tier: idx + 1,
    authority: getAuthorityById(id),
  }));

  const processStages = [
    {
      stageOrder: 1,
      id: 'stage-evidence',
      title: 'Separate Official Records & Local Notes',
      authorityLabel: 'Citizen self-preparation (offline)',
      userAction:
        'Gather official instruments (registered agreement, utility memos, allotment order) separately from unverified photos/notes. Redact Aadhaar/PAN/bank numbers before sharing.',
      recordType: 'official_and_local_separated',
      timelineNote: 'Self-paced. No submission occurs inside Civic Help Setu.',
    },
    {
      stageOrder: 2,
      id: 'stage-notice',
      title: input.priorNoticeSent ? 'Verify Written Notice Proof' : 'Issue Dated Written Notice / Demand',
      authorityLabel: 'Party-to-party communication',
      userAction: input.priorNoticeSent
        ? 'Keep copy of the sent notice and delivery acknowledgment (email/registered post).'
        : 'Send a calm, dated written notice stating facts, requested remedy, and response window before escalating (skip delay during immediate lockout/safety emergencies).',
      recordType: 'corroborating_record',
      timelineNote: 'Notice period depends on agreement clause / State Act — Not verified universally.',
    },
    {
      stageOrder: 3,
      id: 'stage-verify-forum',
      title: 'Confirm Official Portal & Jurisdiction Boundary',
      authorityLabel: primaryAuthority.name,
      userAction: `Check ${jurisdiction.name} official portal or DLSA front desk to confirm whether your exact area, rent band, and agreement status qualify for ${primaryAuthority.name}.`,
      recordType: 'official_reference',
      timelineNote: primaryAuthority.feeAndTimeline,
    },
    {
      stageOrder: 4,
      id: 'stage-file-externally',
      title: 'External Filing / Mediation (Outside This Platform)',
      authorityLabel: primaryAuthority.name,
      userAction:
        'File directly on the official government portal or court registry (or apply for free legal aid via LSAMS/DLSA). Keep the official acknowledgment number privately — do not paste it unredacted here.',
      recordType: 'external_official_process',
      timelineNote: 'Filing fees & statutory SLAs: Not verified — check official portal.',
    },
    {
      stageOrder: 5,
      id: 'stage-escalate',
      title: 'Follow-Up or Statutory Appeal',
      authorityLabel: escalationChain.map((e) => e.authority.name).join(' → '),
      userAction:
        'Track official orders outside this tool and verify statutory appeal limitation deadlines immediately upon receiving any signed order.',
      recordType: 'escalation_tier',
      timelineNote: 'Appeal windows vary by State statute — Not verified — confirm locally.',
    },
  ];

  const requiredOfficialRecords = EVIDENCE_CHECKLIST.filter(
    (item) => item.officiality === 'official_or_executed'
  );
  const corroboratingLocalItems = EVIDENCE_CHECKLIST.filter(
    (item) => item.officiality !== 'official_or_executed'
  );

  return {
    ok: true,
    ruleVersion: RULE_VERSION,
    referenceDate: effectiveRef,
    dataKind: 'derived_guidance',
    disclaimer: CATALOG_META.disclaimer,
    input,
    jurisdiction,
    tenancyMeta,
    issueMeta,
    uncertaintyState,
    uncertaintyFlags: Array.from(new Set(uncertaintyFlags)),
    decisionPath,
    primaryAuthority,
    secondaryAuthorities,
    escalationChain,
    processStages,
    activeConflicts,
    sourceEvaluations,
    requiredOfficialRecords,
    corroboratingLocalItems,
    remedySummary: {
      officialStatutoryChannel: primaryAuthority.name,
      mediationAndLegalAid: AUTHORITIES.legal_aid_dlsa.name,
      emergencySafetyChannel: input.urgentLockoutOrCutoff || input.issueCategory === 'illegal_eviction'
        ? AUTHORITIES.emergency_police.name
        : null,
    },
  };
}

/**
 * Creates a privacy-redacted, append-only audit entry.
 */
export function createAuditEntry({
  action,
  actorRole = 'citizen_local',
  summary,
  timestamp = new Date().toISOString(),
  redactionApplied = true,
}) {
  return {
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: String(timestamp).slice(0, 30),
    action: String(action || 'decision_evaluated'),
    actorRole: String(actorRole || 'citizen_local'),
    summary: redactRentalNote(summary || '', { max: 240, multiline: false }),
    ruleVersion: RULE_VERSION,
    redactionApplied: Boolean(redactionApplied),
    dataKind: 'derived_guidance',
  };
}

/**
 * Appends a new audit event without mutating the existing list.
 */
export function appendAuditEvent(history, eventInput) {
  const safeHistory = Array.isArray(history) ? history : [];
  const nextEntry = createAuditEntry(eventInput);
  return [nextEntry, ...safeHistory].slice(0, MAX_AUDIT_EVENTS);
}

/**
 * Records a structured local review decision for a conflicting-rule entry.
 */
export function applyConflictReview(currentReviews, reviewInput) {
  const validation = validateConflictReviewInput(reviewInput);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, reviews: currentReviews || {} };
  }
  const safeNote = redactRentalNote(reviewInput.reviewerNote || '', { max: 500, multiline: true });
  const nextRecord = {
    conflictId: reviewInput.conflictId,
    resolutionStatus: reviewInput.resolutionStatus,
    reviewerNote: safeNote,
    reviewDate: reviewInput.reviewDate || DEFAULT_REFERENCE_DATE,
    updatedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    errors: [],
    record: nextRecord,
    reviews: {
      ...(currentReviews || {}),
      [reviewInput.conflictId]: nextRecord,
    },
  };
}

/**
 * Builds a sanitized, plain-text preparation brief for copying or printing.
 * Explicitly disclaims legal determinations and government submissions.
 */
export function buildPrivacySafeBrief(evaluation) {
  if (!evaluation || !evaluation.ok) return '';
  const lines = [
    'Civic Help Setu — Rental Housing Jurisdiction Preparation Brief',
    `Rule Version: ${evaluation.ruleVersion} | Reference Date: ${evaluation.referenceDate}`,
    'NOTICE: Independent informational guidance only. NOT an official determination or government application.',
    '',
    `Jurisdiction: ${evaluation.jurisdiction.name} (${evaluation.jurisdiction.statuteName})`,
    `Tenancy Type: ${evaluation.tenancyMeta.label}`,
    `Issue Category: ${evaluation.issueMeta.label}`,
    `Uncertainty State: ${evaluation.uncertaintyState}`,
    `Primary Authority to Verify: ${evaluation.primaryAuthority.name}`,
    `Escalation Path: ${evaluation.escalationChain.map((e) => e.authority.name).join(' -> ')}`,
    '',
    'Decision Tree Trace:',
    ...evaluation.decisionPath.map(
      (node) => `  ${node.step}. [${node.nodeId}] ${node.answer} — ${node.effect}`
    ),
  ];

  if (evaluation.uncertaintyFlags.length > 0) {
    lines.push('', 'Uncertainty & Caveats:');
    evaluation.uncertaintyFlags.forEach((flag) => lines.push(`  - ${flag}`));
  }

  if (evaluation.activeConflicts.length > 0) {
    lines.push('', 'Active Conflicting Guidance to Review:');
    evaluation.activeConflicts.forEach((c) => lines.push(`  - ${c.title}: ${c.guidance}`));
  }

  lines.push(
    '',
    'Official Portal Links (query/fragment stripped):',
    ...evaluation.sourceEvaluations
      .map((entry) => {
        const cleanUrl = safeShareableHttpsUrl(entry.source.url);
        return cleanUrl
          ? `  - ${entry.source.title} (${entry.freshness.effectiveStatus}, verified ${entry.source.lastVerifiedDate || 'unknown'}): ${cleanUrl}`
          : `  - ${entry.source.title} (${entry.freshness.effectiveStatus}, no verified HTTPS URL)`;
      })
  );

  return lines.join('\n');
}

/**
 * Generates a privacy-safe source-gap / correction report draft.
 */
export function buildCorrectionDraftText(draft) {
  const validation = validateCorrectionDraft(draft);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, markdown: '' };
  }
  const safeSummary = redactRentalNote(draft.summary, { max: 600, multiline: true });
  const safeUrl = draft.officialUrl ? safeShareableHttpsUrl(draft.officialUrl) : '';
  const jurisdiction = getJurisdictionById(draft.stateId);

  const lines = [
    `### Rental Housing Rule / Source Correction Draft (${jurisdiction.name})`,
    '- **Data kind:** User-submitted gap report (unverified — requires maintainer review)',
    `- **Rule version:** ${RULE_VERSION}`,
    `- **Jurisdiction:** ${jurisdiction.name}`,
    `- **Issue type:** ${redactRentalNote(draft.gapType || 'outdated_source', { max: 60, multiline: false })}`,
    `- **Official URL provided:** ${safeUrl || 'None provided'}`,
    '',
    '**Sanitized Summary:**',
    safeSummary,
    '',
    '_No personal data, flat numbers, phone numbers, or case IDs should be included._',
  ];

  return { ok: true, errors: [], markdown: lines.join('\n') };
}

/**
 * Builds a structured JSON export bundle preserving Official vs. Unverified labels.
 */
export function buildExportBundleJson(workspaceState, evaluation) {
  return JSON.stringify(
    {
      schemaVersion: 1,
      ruleVersion: RULE_VERSION,
      exportedAt: new Date().toISOString(),
      disclaimer: CATALOG_META.disclaimer,
      derivedGuidance: evaluation && evaluation.ok
        ? {
            jurisdiction: evaluation.jurisdiction.name,
            statuteName: evaluation.jurisdiction.statuteName,
            uncertaintyState: evaluation.uncertaintyState,
            primaryAuthority: evaluation.primaryAuthority.name,
            decisionPath: evaluation.decisionPath,
            uncertaintyFlags: evaluation.uncertaintyFlags,
          }
        : null,
      officialSourcesCount: OFFICIAL_SOURCES.filter((s) => s.dataKind === 'official_reference').length,
      unverifiedLocalReports: workspaceState.localReports || [],
      conflictReviews: workspaceState.conflictReviews || {},
      auditHistory: workspaceState.auditHistory || [],
    },
    null,
    2
  );
}

/**
 * Exports unverified local user-submitted reports as formula-safe CSV.
 */
export function buildLocalReportsCsv(reports) {
  const header = [
    'id',
    'dataKind',
    'shortLabel',
    'stateId',
    'issueCategory',
    'stage',
    'observedDate',
    'nextCheckDate',
    'officialDocumentHeld',
    'hasWrittenNotice',
    'evidenceSummary',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = (Array.isArray(reports) ? reports : []).map((report) =>
    [
      report.id,
      'local_report_unverified',
      report.shortLabel,
      report.stateId,
      report.issueCategory,
      report.stage,
      report.observedDate,
      report.nextCheckDate,
      report.officialDocumentHeld ? 'yes' : 'no',
      report.hasWrittenNotice ? 'yes' : 'no',
      report.evidenceSummary,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

/**
 * Filters glossary terms by keyword across English/Hindi labels and definitions.
 */
export function searchGlossary(terms, query) {
  const list = Array.isArray(terms) ? terms : [];
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (!q) return list;
  return list.filter(
    (item) =>
      item.term.toLowerCase().includes(q) ||
      item.hindi.toLowerCase().includes(q) ||
      item.definition.toLowerCase().includes(q)
  );
}

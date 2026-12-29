/**
 * Pure, deterministic, explainable workflow engine for Building Occupancy and
 * Fire Compliance Public-Record Navigator (#7486).
 *
 * Guarantees:
 *   - Zero network calls, zero DOM access, zero side effects.
 *   - Every routing decision produces an ordered `decisionPath` trace.
 *   - Every output clearly marks `dataKind` and never asserts official safety/compliance.
 */

import {
  AUTHORITIES,
  EVIDENCE_CHECKLIST_ITEMS,
  EMERGENCY_CONTACTS,
  EMERGENCY_TRIGGERS,
  HEIGHT_BANDS,
  JURISDICTIONS,
  OCCUPANCY_CLASSES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  RECORD_TYPES,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  detectDefamatoryClaim,
  detectSensitivePatterns,
  escapeCsvCell,
  redactBuildingComplianceText,
  sanitizeOfficialShareUrl,
} from './privacy.js';
import {
  CONFLICT_REVIEW_STATUSES,
  DATA_KINDS,
  DEFAULT_DISCLAIMER,
  DEFAULT_REFERENCE_DATE,
  LIVE_INTEGRATION,
  MAX_AUDIT_EVENTS,
  MAX_LOCAL_NOTES,
  RULE_VERSION,
  STALE_AFTER_DAYS,
  isValidIsoDate,
  validateConflictReviewInput,
  validateLocalNoteInput,
  validateSourceCorrectionDraftInput,
} from './schema.js';

function diffDaysUtc(laterIso, earlierIso) {
  const [y1, m1, d1] = laterIso.split('-').map(Number);
  const [y2, m2, d2] = earlierIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t1 - t2) / 86400000);
}

/**
 * Evaluates a source's freshness relative to `referenceDate`.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  maxStaleDays = STALE_AFTER_DAYS
) {
  if (!source) {
    return {
      effectiveState: 'unavailable',
      ageDays: null,
      isStale: true,
      reason: 'Source record missing.',
    };
  }
  if (source.freshnessState === 'unavailable' || !source.sourceUrl) {
    return {
      effectiveState: 'unavailable',
      ageDays: null,
      isStale: true,
      reason: 'No clean HTTPS official portal is available for this entry.',
    };
  }
  if (source.freshnessState === 'conflicting') {
    return {
      effectiveState: 'conflicting',
      ageDays: isValidIsoDate(source.lastVerifiedDate) && isValidIsoDate(referenceDate)
        ? diffDaysUtc(referenceDate, source.lastVerifiedDate)
        : null,
      isStale: false,
      reason: 'Conflicting authority boundaries or thresholds require human verification.',
    };
  }
  if (!isValidIsoDate(source.lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return {
      effectiveState: 'incomplete',
      ageDays: null,
      isStale: true,
      reason: 'Verification date is missing or invalid.',
    };
  }
  const ageDays = diffDaysUtc(referenceDate, source.lastVerifiedDate);
  if (source.freshnessState === 'incomplete') {
    return {
      effectiveState: 'incomplete',
      ageDays,
      isStale: ageDays > maxStaleDays,
      reason: 'Coverage is partial (local ULB portals or fee/SLA schedules not fully verified).',
    };
  }
  if (ageDays > maxStaleDays || source.freshnessState === 'outdated') {
    return {
      effectiveState: 'outdated',
      ageDays,
      isStale: true,
      reason: `Last verified ${ageDays} day(s) ago (exceeds ${maxStaleDays}-day threshold).`,
    };
  }
  return {
    effectiveState: 'verified_current',
    ageDays,
    isStale: false,
    reason: `Reviewed ${ageDays >= 0 ? `${ageDays} day(s) ago` : 'recently'} against clean HTTPS official domain.`,
  };
}

/**
 * Evaluates emergency-first triage before any public-record walkthrough.
 */
export function evaluateEmergencyTriage(selectedTriggerIds = []) {
  const activeIds = Array.isArray(selectedTriggerIds) ? selectedTriggerIds : [];
  const matchedTriggers = EMERGENCY_TRIGGERS.filter((t) => activeIds.includes(t.id));
  return {
    isEmergency: matchedTriggers.length > 0,
    matchedTriggers,
    contacts: EMERGENCY_CONTACTS,
    message:
      matchedTriggers.length > 0
        ? 'Immediate life-safety trigger selected. Evacuate to a safe area and dial 101 or 112 now. Do NOT rely on public-record lookup during an active emergency.'
        : 'No active emergency trigger selected. Always dial 101 or 112 first if immediate danger appears.',
  };
}

/**
 * Cross-checks user-observed statuses across related public records to surface
 * concrete, explainable discrepancy/conflict items for human review.
 */
export function evaluateRecordCrossCheck(recordStatuses = {}, buildingUseId = 'matches_sanctioned') {
  const statuses = recordStatuses || {};
  const conflicts = [];
  const observations = [];

  const oc = statuses.occupancy_certificate || 'not_checked';
  const provFire = statuses.provisional_fire_noc || 'not_checked';
  const finalFire = statuses.final_fire_noc || 'not_checked';
  const renewal = statuses.fire_renewal_filing || 'not_checked';
  const rera = statuses.rera_disclosure || 'not_checked';
  const memo = statuses.inspection_deficiency_memo || 'not_checked';
  const plan = statuses.sanction_plan || 'not_checked';

  if (oc === 'verified_present' && ['missing_or_untraceable', 'expired_or_lapsed'].includes(finalFire)) {
    conflicts.push({
      id: 'conflict-oc-without-final-fire',
      severity: 'high',
      title: 'OC noted as present while Final Fire NOC is missing or lapsed',
      relatedRecordIds: ['occupancy_certificate', 'final_fire_noc'],
      explanation:
        'An observed Occupancy Certificate alongside a missing or lapsed Final Fire NOC is a discrepancy requiring official verification from both the ULB Building Dept and District Fire Office. Do not assume compliance or non-compliance without checking official registers.',
      suggestedAuthorityIds: ['state_fire_directorate', 'ulb_building_dept', 'pio_rti'],
    });
  }

  if (oc === 'provisional_or_part' && ['missing_or_untraceable', 'not_checked', 'expired_or_lapsed'].includes(finalFire)) {
    conflicts.push({
      id: 'conflict-part-oc-fire-gap',
      severity: 'high',
      title: 'Part-OC / provisional occupancy without verified Final Fire NOC',
      relatedRecordIds: ['occupancy_certificate', 'provisional_fire_noc', 'final_fire_noc'],
      explanation:
        'Part-OC applies only to bounded towers or floor ranges and may rely on phased clearance. Confirm which floors/wings are covered and whether a Final Fire NOC exists for occupied areas.',
      suggestedAuthorityIds: ['ulb_building_dept', 'state_fire_directorate'],
    });
  }

  if (provFire === 'verified_present' && finalFire === 'missing_or_untraceable') {
    conflicts.push({
      id: 'conflict-provisional-treated-as-final',
      severity: 'medium',
      title: 'Only Provisional (plan-stage) Fire NOC noted — Final Fire NOC missing',
      relatedRecordIds: ['provisional_fire_noc', 'final_fire_noc'],
      explanation:
        'Provisional Fire NOC clears design plans before construction; it does not substitute for post-completion Final Fire Safety Certificate inspection.',
      suggestedAuthorityIds: ['state_fire_directorate'],
    });
  }

  if (rera === 'verified_present' && ['missing_or_untraceable', 'conflicting_details', 'provisional_or_part'].includes(oc)) {
    conflicts.push({
      id: 'conflict-rera-vs-oc',
      severity: 'medium',
      title: 'RERA filing exists while municipal OC is missing, partial, or conflicting',
      relatedRecordIds: ['rera_disclosure', 'occupancy_certificate'],
      explanation:
        'RERA registration/disclosure is promoter-filed and does not replace municipal Occupancy Certificate. Cross-check uploaded completion documents with the issuing ULB.',
      suggestedAuthorityIds: ['rera_authority', 'ulb_building_dept'],
    });
  }

  if (memo === 'pending_inspection' && ['verified_present'].includes(renewal)) {
    conflicts.push({
      id: 'conflict-open-memo-vs-renewal',
      severity: 'high',
      title: 'Open inspection/deficiency memo alongside claimed active renewal',
      relatedRecordIds: ['inspection_deficiency_memo', 'fire_renewal_filing'],
      explanation:
        'Request written confirmation whether the deficiency memo was closed before or after the renewal filing date.',
      suggestedAuthorityIds: ['state_fire_directorate', 'pio_rti'],
    });
  }

  if (renewal === 'expired_or_lapsed' && finalFire === 'verified_present') {
    observations.push({
      id: 'obs-renewal-lapsed',
      title: 'Initial Final Fire NOC noted, but periodic renewal appears lapsed',
      relatedRecordIds: ['final_fire_noc', 'fire_renewal_filing'],
      note: 'Check state-specific renewal cycle (fees and validity intervals vary by jurisdiction and occupancy).',
    });
  }

  if (buildingUseId === 'change_of_use_suspected' || buildingUseId === 'commercial_in_residential') {
    conflicts.push({
      id: 'conflict-change-of-use',
      severity: 'high',
      title: 'Suspected change of use relative to sanctioned plan',
      relatedRecordIds: ['sanction_plan', 'occupancy_certificate', 'final_fire_noc'],
      explanation:
        'A change in occupancy class (e.g., residential to coaching, clinic, hostel, or commercial) can trigger fresh building-use and fire-safety requirements. Confirm permitted use against the sanctioned plan.',
      suggestedAuthorityIds: ['ulb_building_dept', 'state_fire_directorate'],
    });
  }

  if (plan === 'missing_or_untraceable' && oc === 'verified_present') {
    conflicts.push({
      id: 'conflict-oc-without-plan',
      severity: 'medium',
      title: 'OC noted while base Sanctioned Plan is untraceable',
      relatedRecordIds: ['sanction_plan', 'occupancy_certificate'],
      explanation:
        'Without the sanctioned plan revision, floor count and permitted use cannot be cross-verified. Consider requesting a certified copy via the municipal record room or PIO/RTI.',
      suggestedAuthorityIds: ['ulb_building_dept', 'pio_rti'],
    });
  }

  for (const rec of RECORD_TYPES) {
    if (statuses[rec.id] === 'conflicting_details') {
      conflicts.push({
        id: `conflict-field-${rec.id}`,
        severity: 'medium',
        title: `Conflicting details noted in ${rec.shortTitle}`,
        relatedRecordIds: [rec.id],
        explanation:
          'User marked floor counts, address, validity dates, or occupancy details as conflicting inside this record. Compare directly against the issuing authority register.',
        suggestedAuthorityIds: [rec.issuerAuthorityId, 'pio_rti'],
      });
    }
  }

  const checkedCount = Object.values(statuses).filter((s) => s && s !== 'not_checked').length;

  return {
    checkedCount,
    totalRecords: RECORD_TYPES.length,
    conflicts,
    observations,
    hasConflicts: conflicts.length > 0,
  };
}

/**
 * Main explainable navigator combining jurisdiction rules, occupancy/height
 * routing, cross-record conflicts, source freshness, and uncertainty states.
 */
export function navigateComplianceRecords(
  input = {},
  { referenceDate = DEFAULT_REFERENCE_DATE, maxStaleDays = STALE_AFTER_DAYS, recordStatuses = {} } = {}
) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === input.jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'other_ut');
  const goal =
    WORKFLOW_GOALS.find((g) => g.id === input.goalId) || WORKFLOW_GOALS[0];
  const occupancy =
    OCCUPANCY_CLASSES.find((o) => o.id === input.occupancyId) || OCCUPANCY_CLASSES[0];
  const heightBand =
    HEIGHT_BANDS.find((h) => h.id === input.heightBandId) || HEIGHT_BANDS[3];
  const buildingUse =
    input.buildingUseId || 'matches_sanctioned';

  const decisionPath = [];
  const uncertaintyFlags = [];

  // Step 1: Jurisdiction rule lookup
  decisionPath.push({
    step: 1,
    ruleId: 'RULE_JURISDICTION_SCOPE',
    label: 'Resolve jurisdiction & issuing authorities',
    outcome: jurisdiction.name,
    reason: `OC/CC authority: ${jurisdiction.ocAuthorityLabel}. Fire authority: ${jurisdiction.fireAuthorityLabel}.`,
    sourceIds: jurisdiction.sourceIds,
  });

  if (jurisdiction.freshnessState !== 'verified_current') {
    uncertaintyFlags.push({
      id: `unc-jur-${jurisdiction.id}`,
      code: jurisdiction.freshnessState.toUpperCase(),
      message: `Jurisdiction profile "${jurisdiction.name}" is marked [${jurisdiction.freshnessState.toUpperCase()}]. Verify latest local circular before acting.`,
    });
  }

  // Step 2: Occupancy & height band screening
  const elevatedOccupancy = ['educational', 'institutional', 'assembly', 'industrial_hazardous', 'mixed_use'].includes(
    occupancy.id
  );
  const fireClearanceLikelyRelevant = heightBand.id === 'high_rise' || elevatedOccupancy;
  decisionPath.push({
    step: 2,
    ruleId: 'RULE_OCCUPANCY_HEIGHT',
    label: 'Screen occupancy group & height band',
    outcome: fireClearanceLikelyRelevant ? 'check_full_fire_and_oc_chain' : 'confirm_local_threshold',
    reason:
      heightBand.id === 'unsure'
        ? 'Building height is unsure — confirm exact approved height from the sanctioned plan or OC before assuming exemptions.'
        : fireClearanceLikelyRelevant
          ? `${occupancy.nbcGroup} (${occupancy.label}) at "${heightBand.label}" commonly involves both municipal occupancy and state fire-clearance public records under NBC 2016 Part 4 principles (confirm state rules).`
          : `${occupancy.nbcGroup} at "${heightBand.label}" may have occupancy- or bye-law-specific exemptions; confirm directly with ULB/Fire Office.`,
    sourceIds: ['src-bis-nbc', 'src-mohua'],
  });

  if (heightBand.id === 'unsure') {
    uncertaintyFlags.push({
      id: 'unc-height-unknown',
      code: 'HEIGHT_UNCONFIRMED',
      message: 'Approved building height is unknown. Do not infer exemption or compliance status.',
    });
  }

  // Step 3: Change-of-use check
  const changeOfUseRisk =
    buildingUse === 'change_of_use_suspected' || buildingUse === 'commercial_in_residential';
  decisionPath.push({
    step: 3,
    ruleId: 'RULE_USE_ALIGNMENT',
    label: 'Compare current use vs. sanctioned use',
    outcome: changeOfUseRisk ? 'flag_change_of_use_review' : buildingUse === 'unsure' ? 'verify_sanctioned_use' : 'no_use_flag_entered',
    reason: changeOfUseRisk
      ? 'Suspected use mismatch requires checking Sanctioned Plan, OC permitted occupancy, and Fire NOC category together.'
      : buildingUse === 'unsure'
        ? 'Sanctioned use is unconfirmed; inspect the Sanctioned Plan or OC copy first.'
        : 'User reports current use matches sanctioned plan as known (still unverified locally).',
    sourceIds: ['src-mohua'],
  });

  if (buildingUse === 'unsure') {
    uncertaintyFlags.push({
      id: 'unc-use-unknown',
      code: 'USE_UNCONFIRMED',
      message: 'Sanctioned occupancy use is not yet verified against the approved plan.',
    });
  }

  // Step 4: Cross-record discrepancy check
  const crossCheck = evaluateRecordCrossCheck(recordStatuses, buildingUse);
  decisionPath.push({
    step: 4,
    ruleId: 'RULE_CROSS_RECORD_MATCH',
    label: 'Cross-check related public records',
    outcome: crossCheck.hasConflicts ? `${crossCheck.conflicts.length}_conflict(s)_flagged` : 'no_conflicts_detected_in_inputs',
    reason:
      crossCheck.checkedCount === 0
        ? 'No observed record statuses entered yet. Use Cross-Check & Conflicts to compare OC, Fire NOC, and RERA findings.'
        : crossCheck.hasConflicts
          ? `Detected ${crossCheck.conflicts.length} discrepancy item(s) across ${crossCheck.checkedCount} checked record(s) for human review.`
          : `No discrepancies flagged across ${crossCheck.checkedCount} user-entered record status(es).`,
    sourceIds: ['src-services-india'],
  });

  // Step 5: Authority routing based on goal
  let primaryAuthorityId = 'ulb_building_dept';
  if (goal.id === 'track_renewal_status') {
    primaryAuthorityId = 'state_fire_directorate';
  } else if (goal.id === 'request_missing_records') {
    primaryAuthorityId = 'pio_rti';
  } else if (goal.id === 'verify_public_records' && fireClearanceLikelyRelevant) {
    primaryAuthorityId = 'state_fire_directorate';
  }
  const primaryAuthority =
    AUTHORITIES.find((a) => a.id === primaryAuthorityId) || AUTHORITIES[0];
  const supportingAuthorityIds = Array.from(
    new Set([
      'ulb_building_dept',
      'state_fire_directorate',
      jurisdiction.id === 'delhi_nct' || jurisdiction.id === 'tamil_nadu' ? 'dev_authority' : 'rera_authority',
      'rera_authority',
      'electrical_lift_inspectorate',
      'pio_rti',
    ])
  ).filter((id) => id !== primaryAuthority.id);
  const supportingAuthorities = supportingAuthorityIds
    .map((id) => AUTHORITIES.find((a) => a.id === id))
    .filter(Boolean);

  decisionPath.push({
    step: 5,
    ruleId: 'RULE_AUTHORITY_ROUTING',
    label: 'Route primary & escalation authorities',
    outcome: primaryAuthority.name,
    reason: `Selected based on workflow goal "${goal.label}" and jurisdiction "${jurisdiction.name}". Civic Help Setu does not submit requests on your behalf.`,
    sourceIds: ['src-cpgrams', 'src-rti-online'],
  });

  // Always remind about non-live data and unverified fees
  uncertaintyFlags.push({
    id: 'unc-no-live-sync',
    code: 'LOCAL_ONLY_NO_LIVE_SYNC',
    message: 'LIVE_INTEGRATION is disabled. Record statuses reflect manual notes only, never live government database lookups.',
  });
  uncertaintyFlags.push({
    id: 'unc-fees-null',
    code: 'FEES_AND_SLA_UNVERIFIED',
    message: 'Exact application fees and statutory processing timelines are left blank (null) where not verified verbatim for your local body.',
  });

  // Evaluate cited sources
  const citedSourceIds = Array.from(
    new Set([...jurisdiction.sourceIds, 'src-mohua', 'src-cpgrams', 'src-rti-online'])
  );
  const sourceAssessments = citedSourceIds
    .map((id) => OFFICIAL_SOURCES.find((s) => s.id === id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, referenceDate, maxStaleDays),
    }));

  // Jurisdiction conflict record
  const jurisdictionConflicts = [];
  if (jurisdiction.conflictWarning) {
    jurisdictionConflicts.push({
      id: `conflict-jur-boundary-${jurisdiction.id}`,
      severity: 'medium',
      title: `Authority boundary note for ${jurisdiction.name}`,
      relatedRecordIds: ['sanction_plan', 'occupancy_certificate'],
      explanation: jurisdiction.conflictWarning,
      suggestedAuthorityIds: ['ulb_building_dept', 'dev_authority'],
    });
  }

  const requiredRecords = RECORD_TYPES.map((rec) => {
    const observedStatus = recordStatuses[rec.id] || 'not_checked';
    const issuer = AUTHORITIES.find((a) => a.id === rec.issuerAuthorityId);
    const prerequisiteMissing = rec.prerequisites.some((preId) =>
      ['missing_or_untraceable', 'expired_or_lapsed'].includes(recordStatuses[preId])
    );
    return {
      ...rec,
      observedStatus,
      issuerName: issuer ? issuer.name : rec.issuerAuthorityId,
      prerequisiteMissing,
    };
  });

  const escalationPath = [
    AUTHORITIES.find((a) => a.id === 'ulb_building_dept'),
    AUTHORITIES.find((a) => a.id === 'state_fire_directorate'),
    AUTHORITIES.find((a) => a.id === 'grievance_portal'),
    AUTHORITIES.find((a) => a.id === 'pio_rti'),
  ].filter(Boolean);

  return {
    ruleVersion: RULE_VERSION,
    referenceDate,
    liveIntegration: LIVE_INTEGRATION,
    dataKind: DATA_KINDS.DERIVED_GUIDANCE,
    jurisdiction,
    goal,
    occupancy,
    heightBand,
    buildingUse,
    primaryAuthority,
    supportingAuthorities,
    escalationPath,
    processStages: PROCESS_STAGES,
    requiredRecords,
    crossCheck,
    detectedConflicts: [...jurisdictionConflicts, ...crossCheck.conflicts],
    decisionPath,
    uncertaintyFlags,
    sourceAssessments,
    disclaimer: DEFAULT_DISCLAIMER,
  };
}

export function buildChecklist(navigationResult, checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = EVIDENCE_CHECKLIST_ITEMS.map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));
  if (navigationResult?.detectedConflicts?.length > 0) {
    items.push({
      id: 'chk_resolve_conflict_refs',
      stage: 'Conflict',
      label: `Document written official verification for all ${navigationResult.detectedConflicts.length} flagged record discrepancy item(s).`,
      checked: checkedSet.has('chk_resolve_conflict_refs'),
    });
  }
  const doneCount = items.filter((i) => i.checked).length;
  return {
    items,
    doneCount,
    totalCount: items.length,
    percentComplete: items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0,
  };
}

export function createAuditEvent(eventType, summary, metadata = {}, timestamp = new Date().toISOString()) {
  const cleanSummary = redactBuildingComplianceText(summary, { max: 320, multiline: false });
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp,
    eventType: String(eventType || 'state_change'),
    dataKind: DATA_KINDS.DERIVED_GUIDANCE,
    summary: cleanSummary,
    metadata: {
      ruleVersion: RULE_VERSION,
      ...metadata,
    },
  };
}

export function appendAuditEvent(history = [], event) {
  const safeHistory = Array.isArray(history) ? history : [];
  const next = [event, ...safeHistory];
  return next.slice(0, MAX_AUDIT_EVENTS);
}

/**
 * Transitions a conflict review item with validation, PII redaction, and an
 * append-only audit log event.
 */
export function applyConflictReview(
  currentReviews = {},
  { conflictId, status, note = '', reviewerLabel = 'local_reviewer' },
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const validation = validateConflictReviewInput({ conflictId, status, note });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, nextReviews: currentReviews, auditEvent: null };
  }
  const sanitizedNote = redactBuildingComplianceText(note, { max: 600 });
  const sanitizedReviewer = redactBuildingComplianceText(reviewerLabel || 'local_reviewer', {
    max: 60,
    multiline: false,
  });
  const sensitiveCheck = detectSensitivePatterns(note);
  const nextEntry = {
    conflictId,
    status,
    note: sanitizedNote,
    reviewerLabel: sanitizedReviewer,
    updatedDate: referenceDate,
    redactedSensitiveInput: sensitiveCheck.hasSensitive,
  };
  const nextReviews = {
    ...(currentReviews || {}),
    [conflictId]: nextEntry,
  };
  const auditEvent = createAuditEvent(
    'conflict_review_updated',
    `Conflict ${conflictId} marked "${status}" by ${sanitizedReviewer}.`,
    { conflictId, status, redactedSensitiveInput: sensitiveCheck.hasSensitive }
  );
  return {
    ok: true,
    errors: [],
    nextReviews,
    auditEvent,
    entry: nextEntry,
    availableStatuses: CONFLICT_REVIEW_STATUSES,
  };
}

/**
 * Creates a strictly separated, PII-redacted local unverified observation note.
 */
export function createLocalObservationNote(
  input = {},
  existingNotes = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const validation = validateLocalNoteInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, nextNotes: existingNotes, note: null, warnings: [] };
  }
  if (Array.isArray(existingNotes) && existingNotes.length >= MAX_LOCAL_NOTES) {
    return {
      ok: false,
      errors: [`Maximum limit of ${MAX_LOCAL_NOTES} local notes reached. Delete older notes first.`],
      nextNotes: existingNotes,
      note: null,
      warnings: [],
    };
  }
  const sensitiveLabel = detectSensitivePatterns(input.buildingLabel);
  const sensitiveText = detectSensitivePatterns(input.observationText);
  const defamatoryCheck = detectDefamatoryClaim(input.observationText);

  const note = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dataKind: DATA_KINDS.LOCAL_REPORT_UNVERIFIED,
    verifiedByGovernment: false,
    buildingLabel: redactBuildingComplianceText(input.buildingLabel, { max: 100, multiline: false }),
    recordTypeId: input.recordTypeId,
    observedDate: input.observedDate || referenceDate,
    observationText: redactBuildingComplianceText(input.observationText, { max: 1200 }),
    redactionApplied: sensitiveLabel.hasSensitive || sensitiveText.hasSensitive,
    neutralityWarning: defamatoryCheck.flagged ? defamatoryCheck.guidance : '',
    createdAt: new Date().toISOString(),
  };

  const warnings = [];
  if (note.redactionApplied) {
    warnings.push('Potential personal data or record reference numbers were automatically redacted before saving locally.');
  }
  if (defamatoryCheck.flagged) {
    warnings.push(defamatoryCheck.guidance);
  }

  return {
    ok: true,
    errors: [],
    note,
    nextNotes: [note, ...(Array.isArray(existingNotes) ? existingNotes : [])].slice(0, MAX_LOCAL_NOTES),
    warnings,
    auditEvent: createAuditEvent(
      'local_note_added',
      `Added unverified local note for "${note.buildingLabel}" (${note.recordTypeId}).`,
      { noteId: note.id, recordTypeId: note.recordTypeId, redactionApplied: note.redactionApplied }
    ),
  };
}

export function filterSourcesDirectory(
  sources = OFFICIAL_SOURCES,
  { freshnessFilter = 'all', dataKindFilter = 'all', query = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }))
    .filter((entry) => {
      if (freshnessFilter !== 'all' && entry.freshness.effectiveState !== freshnessFilter) {
        return false;
      }
      if (dataKindFilter !== 'all' && entry.dataKind !== dataKindFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = `${entry.title} ${entry.authority} ${entry.geography} ${entry.note}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
}

export function buildSourceCorrectionDraft(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateSourceCorrectionDraftInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draft: null };
  }
  const cleanUrl = input.proposedUrl ? sanitizeOfficialShareUrl(input.proposedUrl) : null;
  const draft = {
    status: 'LOCAL_UNSENT_DRAFT',
    liveSubmission: false,
    generatedDate: referenceDate,
    ruleVersion: RULE_VERSION,
    jurisdictionId: input.jurisdictionId,
    issueType: input.issueType,
    proposedOfficialUrl: cleanUrl,
    effectiveDate: input.effectiveDate || null,
    details: redactBuildingComplianceText(input.details, { max: 1000 }),
  };
  return { ok: true, errors: [], draft };
}

export function buildBriefText(
  navigationResult,
  conflictReviews = {},
  localNotes = []
) {
  const lines = [
    'BUILDING OCCUPANCY & FIRE COMPLIANCE PUBLIC-RECORD BRIEF',
    `Rule Version: ${navigationResult.ruleVersion} | Reference Date: ${navigationResult.referenceDate}`,
    `Mode: LOCAL ONLY (liveIntegration = false)`,
    '',
    'DISCLAIMER:',
    navigationResult.disclaimer,
    '',
    `Jurisdiction: ${navigationResult.jurisdiction.name}`,
    `Goal: ${navigationResult.goal.label}`,
    `Occupancy: ${navigationResult.occupancy.nbcGroup} — ${navigationResult.occupancy.label}`,
    `Height Band: ${navigationResult.heightBand.label}`,
    `Primary Authority: ${navigationResult.primaryAuthority.name}`,
    '',
    'DECISION TRACE:',
    ...navigationResult.decisionPath.map(
      (node) => `  ${node.step}. [${node.ruleId}] ${node.label} -> ${node.outcome} (${node.reason})`
    ),
    '',
    `FLAGGED CONFLICTS (${navigationResult.detectedConflicts.length}):`,
  ];

  if (navigationResult.detectedConflicts.length === 0) {
    lines.push('  None detected in entered inputs.');
  } else {
    navigationResult.detectedConflicts.forEach((c) => {
      const review = conflictReviews[c.id];
      lines.push(
        `  - [${c.severity.toUpperCase()}] ${c.title} | Review: ${review ? review.status : 'open'}${review?.note ? ` (${review.note})` : ''}`
      );
    });
  }

  lines.push('', `LOCAL UNVERIFIED OBSERVATIONS (${localNotes.length}):`);
  if (localNotes.length === 0) {
    lines.push('  None recorded.');
  } else {
    localNotes.forEach((n) => {
      lines.push(`  - [UNVERIFIED] ${n.buildingLabel} (${n.recordTypeId}, ${n.observedDate}): ${n.observationText}`);
    });
  }

  lines.push('', 'OFFICIAL SOURCES:');
  navigationResult.sourceAssessments.forEach((s) => {
    lines.push(
      `  - ${s.title} | ${s.sourceUrl || 'UNAVAILABLE'} | Verified: ${s.lastVerifiedDate || 'N/A'} | State: ${s.freshness.effectiveState}`
    );
  });

  return lines.join('\n');
}

export function buildExportJsonBundle(state, navigationResult, referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      schema: 'building-occupancy-fire-compliance-navigator',
      ruleVersion: RULE_VERSION,
      exportedDate: referenceDate,
      liveIntegration: LIVE_INTEGRATION,
      disclaimer: DEFAULT_DISCLAIMER,
      inputs: state.inputs,
      recordStatuses: state.recordStatuses,
      decisionPath: navigationResult.decisionPath,
      detectedConflicts: navigationResult.detectedConflicts,
      conflictReviews: state.conflictReviews,
      localNotesUnverified: state.localNotes,
      auditHistory: state.auditHistory,
      sourceAssessments: navigationResult.sourceAssessments.map((s) => ({
        id: s.id,
        title: s.title,
        sourceUrl: s.sourceUrl,
        effectiveDate: s.effectiveDate,
        lastVerifiedDate: s.lastVerifiedDate,
        freshnessState: s.freshness.effectiveState,
        dataKind: s.dataKind,
      })),
    },
    null,
    2
  );
}

export function buildExportCsv(navigationResult, localNotes = [], conflictReviews = {}) {
  const header = ['data_kind', 'category', 'id', 'title_or_label', 'status', 'date', 'notes'];
  const rows = [header.map(escapeCsvCell).join(',')];

  navigationResult.requiredRecords.forEach((r) => {
    rows.push(
      [
        r.dataKind,
        'public_record',
        r.id,
        r.shortTitle,
        r.observedStatus,
        navigationResult.referenceDate,
        r.issuerName,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  navigationResult.detectedConflicts.forEach((c) => {
    const rev = conflictReviews[c.id];
    rows.push(
      [
        DATA_KINDS.DERIVED_GUIDANCE,
        'conflict_review',
        c.id,
        c.title,
        rev ? rev.status : 'open',
        rev ? rev.updatedDate : navigationResult.referenceDate,
        rev ? rev.note : c.explanation,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  localNotes.forEach((n) => {
    rows.push(
      [
        n.dataKind,
        'local_note_unverified',
        n.id,
        n.buildingLabel,
        'unverified_local',
        n.observedDate,
        n.observationText,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  return rows.join('\n');
}

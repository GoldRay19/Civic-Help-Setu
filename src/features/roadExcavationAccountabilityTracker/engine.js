/**
 * @file engine.js
 * @description Deterministic, explainable accountability, routing, reconciliation,
 * conflict-detection, and hash-chained audit engine for Issue #7485.
 *
 * Reuses `canonicalStringify`, `GENESIS_AUDIT_HASH`, and `sha256Hex` from
 * `src/services/privacyIntegrityService.js`.
 */

import {
  canonicalStringify,
  GENESIS_AUDIT_HASH,
  sha256Hex,
} from '../../services/privacyIntegrityService.js';
import {
  ACTION_TO_NEXT_STATUS,
  AUTHORITY_TIER_LABELS,
  CATALOG_RULE_VERSION,
  DEFAULT_REFERENCE_DATE,
  diffDaysUtc,
  FRESHNESS_POLICIES,
  isValidIsoDate,
  LIFECYCLE_STAGES,
  REVIEW_TRANSITIONS,
  SCHEMA_VERSION,
} from './schema.js';
import { JURISDICTIONS, OFFICIAL_SOURCES } from './catalog.js';
import { redactSensitiveText, sanitizeCsvCell, sanitizePlainLine } from './privacy.js';

/**
 * Evaluates source freshness against configurable policy windows.
 * Never treats `missing`, `unsupported`, or `stale` sources as current verified guidance.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return {
      status: 'missing',
      ageDays: null,
      maxAgeDays: null,
      canPresentAsCurrentVerified: false,
      note: 'Source metadata is unavailable.',
    };
  }

  if (source.coverageStatus === 'unsupported') {
    return {
      status: 'unsupported',
      ageDays: null,
      maxAgeDays: null,
      canPresentAsCurrentVerified: false,
      note: 'Explicitly unsupported for this local road-excavation workflow.',
    };
  }

  if (source.coverageStatus === 'missing') {
    return {
      status: 'missing',
      ageDays: null,
      maxAgeDays: null,
      canPresentAsCurrentVerified: false,
      note: 'No verified source URL is bundled for this tier/jurisdiction.',
    };
  }

  const policy =
    FRESHNESS_POLICIES[source.policyType] || FRESHNESS_POLICIES.restoration_inspection_norm;

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: source.coverageStatus === 'partial' ? 'partial' : 'unverified',
      ageDays: null,
      maxAgeDays: policy.staleDays,
      canPresentAsCurrentVerified: false,
      note: 'Verification date is unconfirmed; check the official portal directly.',
    };
  }

  const ageDays = diffDaysUtc(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'review_due_soon',
      ageDays,
      maxAgeDays: policy.staleDays,
      canPresentAsCurrentVerified: false,
      note: 'Reference date precedes verification date; verify manually.',
    };
  }

  if (source.coverageStatus === 'partial') {
    return {
      status: 'partial',
      ageDays,
      maxAgeDays: policy.staleDays,
      canPresentAsCurrentVerified: false,
      note: `Partial coverage only (${ageDays}d since check; max ${policy.staleDays}d).`,
    };
  }

  if (ageDays > policy.staleDays) {
    return {
      status: 'stale',
      ageDays,
      maxAgeDays: policy.staleDays,
      canPresentAsCurrentVerified: false,
      note: `Stale: last verified ${ageDays} days ago (exceeds ${policy.staleDays}-day limit).`,
    };
  }

  if (ageDays >= policy.reviewDueDays) {
    return {
      status: 'review_due_soon',
      ageDays,
      maxAgeDays: policy.staleDays,
      canPresentAsCurrentVerified: true,
      note: `Review due soon: verified ${ageDays} days ago (stale after ${policy.staleDays}d).`,
    };
  }

  return {
    status: 'verified',
    ageDays,
    maxAgeDays: policy.staleDays,
    canPresentAsCurrentVerified: true,
    note: `Verified ${ageDays} days ago (within ${policy.staleDays}-day window).`,
  };
}

/**
 * Evaluates excavation window vs. restoration deadline vs. completion sign-off separately.
 */
export function evaluatePermitTimeline(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record) {
    return {
      excavationState: 'unknown',
      restorationState: 'unknown',
      daysPastExcavationEnd: null,
      daysPastRestorationDue: null,
      hasCompletionSignOff: false,
      hasAmendments: false,
      explanation: 'No permit record available for timeline comparison.',
    };
  }

  const daysPastExcavationEnd = record.excavationEndDate
    ? diffDaysUtc(record.excavationEndDate, referenceDate)
    : null;
  const daysPastRestorationDue = record.restorationDueDate
    ? diffDaysUtc(record.restorationDueDate, referenceDate)
    : null;
  const hasCompletionSignOff = Boolean(record.completionSignOffDate);
  const hasAmendments = Array.isArray(record.amendments) && record.amendments.length > 0;

  let excavationState = 'date_missing';
  if (daysPastExcavationEnd !== null) {
    if (daysPastExcavationEnd <= 0) excavationState = 'within_window';
    else if (record.stageId === 'stage_3_excavation') excavationState = 'active_past_window';
    else excavationState = 'window_closed';
  }

  let restorationState = 'date_missing';
  if (hasCompletionSignOff) {
    restorationState = 'signed_off_recorded';
  } else if (daysPastRestorationDue !== null) {
    restorationState = daysPastRestorationDue > 0 ? 'overdue_no_signoff' : 'pending_within_due';
  }

  const parts = [];
  if (excavationState === 'active_past_window') {
    parts.push(`Excavation appears active ${daysPastExcavationEnd} day(s) past permit end date.`);
  } else if (excavationState === 'window_closed') {
    parts.push('Excavation window has closed (does not mean road restoration is complete).');
  } else if (excavationState === 'within_window') {
    parts.push('Within published excavation window.');
  } else {
    parts.push('Excavation end date is unavailable.');
  }

  if (restorationState === 'overdue_no_signoff') {
    parts.push(`Permanent restoration is overdue by ${daysPastRestorationDue} day(s) with no sign-off recorded.`);
  } else if (restorationState === 'signed_off_recorded') {
    parts.push(`Completion sign-off recorded on ${record.completionSignOffDate} (still check field condition).`);
  } else if (restorationState === 'pending_within_due') {
    parts.push(`Restoration due in ${Math.abs(daysPastRestorationDue)} day(s).`);
  } else {
    parts.push('Restoration deadline is unavailable.');
  }

  return {
    excavationState,
    restorationState,
    daysPastExcavationEnd,
    daysPastRestorationDue,
    hasCompletionSignOff,
    hasAmendments,
    explanation: parts.join(' '),
  };
}

/**
 * Generates an explainable, jurisdiction-aware authority routing plan.
 * Strictly separates authority tiers and never claims to submit applications or issue rulings.
 */
export function buildAuthorityRoutingPlan({
  jurisdictionId = 'MH-BMC',
  roadCustodianType = 'municipal_road',
  utilityTypeId = 'water_supply',
  permitStatusId = 'permit_verified',
  stageId = 'stage_5_restoration',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'OTHER');

  const stage =
    LIFECYCLE_STAGES.find((s) => s.id === stageId) || LIFECYCLE_STAGES[0];

  const reasoning = [];
  const uncertaintyFlags = [];
  const channels = [];

  // Tier determination based on explicit road custodian selection
  let primaryTier = 'municipal';
  if (roadCustodianType === 'national_highway') {
    primaryTier = 'central';
    reasoning.push('National Highways fall under MoRTH/NHAI — municipal street permits do not apply.');
    channels.push({
      tier: 'central',
      label: 'MoRTH (Policy & Highway Info)',
      url: 'https://morth.nic.in/',
      coverageStatus: 'verified',
      actionNote: 'Confirm highway stretch jurisdiction and NHAI project office details.',
      externalDisclosure: true,
    });
    channels.push({
      tier: 'central',
      label: 'CPGRAMS (Central / NHAI Grievances)',
      url: 'https://pgportal.gov.in/',
      coverageStatus: 'verified',
      actionNote: 'Eligible central grievance portal for NHAI/MoRTH stretches.',
      externalDisclosure: true,
    });
  } else if (roadCustodianType === 'state_pwd_road') {
    primaryTier = 'state';
    reasoning.push('State PWD roads and State Highways route to state departments, not municipal ward offices.');
    if (jurisdiction.statePortalUrl) {
      channels.push({
        tier: 'state',
        label: jurisdiction.statePortalName,
        url: jurisdiction.statePortalUrl,
        coverageStatus: jurisdiction.municipalStatus === 'missing' ? 'partial' : 'verified',
        actionNote: 'Select PWD / Roads department on your official state portal.',
        externalDisclosure: true,
      });
    } else {
      uncertaintyFlags.push({
        code: 'state_portal_missing',
        message: 'No state portal URL is bundled for the selected jurisdiction.',
      });
    }
  } else if (roadCustodianType === 'district_panchayat_road') {
    primaryTier = 'district';
    reasoning.push(
      'District or rural panchayat roads require District Collectorate / PWD Executive Engineer confirmation.',
    );
    uncertaintyFlags.push({
      code: 'district_directory_missing',
      message:
        'Civic Help Setu does not invent district engineer phonebooks. Confirm locally at the Block/District office or State portal.',
    });
    if (jurisdiction.statePortalUrl) {
      channels.push({
        tier: 'state',
        label: `${jurisdiction.statePortalName} (Escalation Fallback)`,
        url: jurisdiction.statePortalUrl,
        coverageStatus: 'partial',
        actionNote: 'Use state portal to identify the responsible district PWD/rural works wing.',
        externalDisclosure: true,
      });
    }
  } else if (roadCustodianType === 'institutional_road') {
    primaryTier = 'institutional';
    reasoning.push(
      'Campus, cantonment, or industrial estate roads are managed by their estate/facilities authority unless formally handed over.',
    );
    uncertaintyFlags.push({
      code: 'institutional_scope_limit',
      message: 'Municipal corporation grievance channels usually cannot enforce works inside private or institutional estates.',
    });
  } else {
    primaryTier = 'municipal';
    if (roadCustodianType === 'unknown_custodian') {
      uncertaintyFlags.push({
        code: 'custodian_unconfirmed',
        message:
          'Road owner is unconfirmed. Start by checking municipal vs. PWD vs. NHAI ownership before filing an escalation.',
      });
      reasoning.push('Because road custodian is unsure, defaulting to municipal verification first with cross-tier caution.');
    } else {
      reasoning.push(`Municipal street excavation accountability sits with ${jurisdiction.municipalName || 'your local ULB'}.`);
    }

    if (jurisdiction.municipalPortalUrl) {
      channels.push({
        tier: 'municipal',
        label: `${jurisdiction.municipalName} — Official Portal`,
        url: jurisdiction.municipalComplaintUrl || jurisdiction.municipalPortalUrl,
        coverageStatus: jurisdiction.municipalStatus,
        actionNote: jurisdiction.municipalHelpline
          ? `Verify status or register externally (verified helpline reference: ${jurisdiction.municipalHelpline}).`
          : 'Check current grievance/permit section on the official ULB portal.',
        externalDisclosure: true,
      });
    } else {
      uncertaintyFlags.push({
        code: 'municipal_portal_missing',
        message: `Municipal SOP/portal coverage is "${jurisdiction.municipalStatus}" for ${jurisdiction.stateName}.`,
      });
    }

    if (jurisdiction.municipalSopUrl) {
      channels.push({
        tier: 'municipal',
        label: jurisdiction.municipalSopTitle,
        url: jurisdiction.municipalSopUrl,
        coverageStatus: 'verified',
        actionNote: jurisdiction.municipalSopPublicationDate
          ? `Published ${jurisdiction.municipalSopPublicationDate}. Check for newer municipal circulars.`
          : 'Publication date unconfirmed on source link — verify latest edition.',
        externalDisclosure: true,
      });
    }

    if (jurisdiction.statePortalUrl) {
      channels.push({
        tier: 'state',
        label: `${jurisdiction.statePortalName} (State Escalation)`,
        url: jurisdiction.statePortalUrl,
        coverageStatus: 'verified',
        actionNote: 'Secondary escalation channel if municipal ticket stays unresolved.',
        externalDisclosure: true,
      });
    }
  }

  // Flag partial/missing jurisdiction data explicitly
  if (jurisdiction.municipalStatus === 'partial' && primaryTier === 'municipal') {
    uncertaintyFlags.push({
      code: 'jurisdiction_partial',
      message: jurisdiction.scopeNote,
    });
  } else if (jurisdiction.municipalStatus === 'missing' && primaryTier === 'municipal') {
    uncertaintyFlags.push({
      code: 'jurisdiction_missing',
      message: jurisdiction.scopeNote,
    });
  }

  // Permit-status-specific guidance
  const priorityActions = [];
  if (permitStatusId === 'permit_missing') {
    priorityActions.push('Log absence of visible permit/work-order board and verify whether work is unauthorized or an unposted emergency repair.');
    reasoning.push('Missing permit display triggers immediate custodian verification (do not confront workers).');
  } else if (permitStatusId === 'permit_expired') {
    priorityActions.push('Compare original `excavationEndDate` against today and check for a published permit amendment before escalating.');
    reasoning.push('Active excavation past end date requires amendment check before treating as overrun.');
  } else if (permitStatusId === 'emergency_cut') {
    priorityActions.push('Note utility agency board and start date; emergency repairs still carry restoration obligations after stabilization.');
    reasoning.push('Emergency utility cuts may start prior to full signage, but still require reinstatement tracking.');
  } else if (permitStatusId === 'permit_amended') {
    priorityActions.push('Track both the original permit dates and amended dates separately to preserve audit history.');
  } else if (permitStatusId === 'status_unknown') {
    priorityActions.push('Use official portal lookup or State RTI / PIO request for permit reference and restoration deadline.');
    uncertaintyFlags.push({
      code: 'permit_status_unknown',
      message: 'Permit status is unconfirmed — treat field observations as unverified pending official check.',
    });
  } else {
    priorityActions.push('Separate `excavationEndDate` from `restorationDueDate` and confirm barricades match active stage.');
  }

  if (utilityTypeId === 'unknown_utility') {
    uncertaintyFlags.push({
      code: 'utility_unknown',
      message: 'Utility agency is unclear. Route enquiry to the road custodian first — do not guess the utility company.',
    });
  } else {
    reasoning.push('Utility agency executes or requests the trench, while the road custodian remains the permit-issuing tier.');
  }

  // Explicit boundary warning about Central RTI
  const tierBoundaryWarning =
    primaryTier === 'municipal' || primaryTier === 'state' || primaryTier === 'district'
      ? 'Central RTI Online (rtionline.gov.in) is unsupported for municipal/state street-cut records — use your State RTI process or municipal Public Information Officer.'
      : 'Keep Central policy portals separate from local ward permit execution records.';

  const relevantSources = OFFICIAL_SOURCES.filter(
    (s) =>
      s.jurisdictionCode === jurisdiction.id ||
      s.jurisdictionCode === jurisdiction.stateCode ||
      s.jurisdictionCode === 'IN' ||
      (primaryTier === 'district' && s.authorityTier === 'district') ||
      (primaryTier === 'institutional' && s.authorityTier === 'institutional'),
  ).map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));

  return {
    ruleVersion: CATALOG_RULE_VERSION,
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    jurisdiction,
    primaryTier,
    primaryTierLabel: AUTHORITY_TIER_LABELS[primaryTier],
    currentStage: stage,
    reasoning,
    priorityActions,
    uncertaintyFlags,
    tierBoundaryWarning,
    channels,
    relevantSources,
    nonDeterminationNotice:
      'Guidance only: Civic Help Setu cannot confirm permit legality, issue compliance orders, or file complaints on your behalf.',
  };
}

/**
 * Reconciles official/demo permit records against user-submitted unverified reports
 * and deterministically flags explainable conflicts for human review.
 */
export function detectConflicts(
  permitRecords = [],
  fieldReports = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const conflicts = [];
  const permitById = new Map();
  const permitByRef = new Map();

  for (const record of permitRecords) {
    if (record?.id) permitById.set(record.id, record);
    if (record?.permitRef) permitByRef.set(record.permitRef.trim().toUpperCase(), record);
  }

  // 1. Check permit-level internal conditions
  for (const record of permitRecords) {
    const timeline = evaluatePermitTimeline(record, referenceDate);

    if (timeline.restorationState === 'overdue_no_signoff') {
      conflicts.push({
        id: `CNF-OVERDUE-${record.id}`,
        categoryId: 'restoration_overdue',
        severity: timeline.daysPastRestorationDue >= 14 ? 'high' : 'medium',
        permitId: record.id,
        permitRef: record.permitRef || 'UNASSIGNED',
        reportIds: [],
        jurisdictionId: record.jurisdictionId || record.stateCode,
        authorityTier: record.authorityTier,
        status: 'open',
        summary: `Restoration due ${record.restorationDueDate} is ${timeline.daysPastRestorationDue} day(s) overdue with no sign-off recorded.`,
        officialClaim: `Permit origin: ${record.dataOrigin}; stage: ${record.stageId}; sign-off: none.`,
        unverifiedClaim: 'Awaiting field verification or official completion record.',
        recommendedCheck: 'Verify current road surface condition and check for official extension/reinstatement circular.',
      });
    }

    if (record.authorityTier === 'utility_agency') {
      conflicts.push({
        id: `CNF-TIER-${record.id}`,
        categoryId: 'jurisdiction_overlap',
        severity: 'medium',
        permitId: record.id,
        permitRef: record.permitRef || 'UNASSIGNED',
        reportIds: [],
        jurisdictionId: record.jurisdictionId || record.stateCode,
        authorityTier: record.authorityTier,
        status: 'open',
        summary: 'Record originates from utility-agency tier rather than the road-owning custodian.',
        officialClaim: `${record.custodianName || 'Road custodian unconfirmed'} (${record.dataOrigin}).`,
        unverifiedClaim: 'No matching municipal/PWD permit confirmation linked.',
        recommendedCheck: 'Confirm municipal/PWD road-cut permit separately; utility notices are not road-owner permits.',
      });
    }
  }

  // 2. Cross-check unverified field reports against matched/unmatched permits
  for (const report of fieldReports) {
    const matchedPermit =
      (report.linkedPermitId && permitById.get(report.linkedPermitId)) ||
      (report.maskedRef && permitByRef.get(report.maskedRef.trim().toUpperCase())) ||
      null;

    if (!matchedPermit) {
      conflicts.push({
        id: `CNF-UNMATCHED-${report.id}`,
        categoryId: 'missing_permit',
        severity: report.barriersPresent === false ? 'high' : 'medium',
        permitId: null,
        permitRef: report.maskedRef || 'NO-REF',
        reportIds: [report.id],
        jurisdictionId: report.jurisdictionId || report.stateCode,
        authorityTier: 'municipal',
        status: 'open',
        summary: `Unverified report "${report.maskedRef}" has no matching official/demo permit record.`,
        officialClaim: 'No matching permit record found in current tracker dataset.',
        unverifiedClaim: report.summary,
        recommendedCheck: 'Check official ULB/PWD portal for an active or emergency permit before escalation.',
      });
      continue;
    }

    if (matchedPermit.completionSignOffDate && report.observedDate >= matchedPermit.completionSignOffDate) {
      conflicts.push({
        id: `CNF-CLOSURE-${matchedPermit.id}-${report.id}`,
        categoryId: 'contradictory_closure',
        severity: 'high',
        permitId: matchedPermit.id,
        permitRef: matchedPermit.permitRef || 'UNASSIGNED',
        reportIds: [report.id],
        jurisdictionId: matchedPermit.jurisdictionId || matchedPermit.stateCode,
        authorityTier: matchedPermit.authorityTier,
        status: 'open',
        summary: `Record marked signed off (${matchedPermit.completionSignOffDate}) contradicts later unverified report (${report.observedDate}).`,
        officialClaim: `Completion sign-off recorded ${matchedPermit.completionSignOffDate} (${matchedPermit.dataOrigin}).`,
        unverifiedClaim: report.summary,
        recommendedCheck: 'Inspect defect liability status and keep official record separate from unverified report until verified.',
      });
    }

    if (report.barriersPresent === false && report.reportedStageId !== 'stage_7_closure') {
      conflicts.push({
        id: `CNF-SAFETY-${report.id}`,
        categoryId: 'safety_hazard',
        severity: 'high',
        permitId: matchedPermit.id,
        permitRef: matchedPermit.permitRef || 'UNASSIGNED',
        reportIds: [report.id],
        jurisdictionId: matchedPermit.jurisdictionId || matchedPermit.stateCode,
        authorityTier: matchedPermit.authorityTier,
        status: 'open',
        summary: `Missing safety barriers / open hazard reported on ${report.observedDate} (unverified).`,
        officialClaim: `Permit stage: ${matchedPermit.stageId} (${matchedPermit.dataOrigin}).`,
        unverifiedClaim: report.surfaceCondition || report.summary,
        recommendedCheck: 'Document perimeter safely (no PII) and use municipal helpline/portal for urgent public-safety hazard.',
      });
    }

    if (
      matchedPermit.utilityTypeId &&
      report.utilityTypeId &&
      report.utilityTypeId !== 'unknown_utility' &&
      matchedPermit.utilityTypeId !== report.utilityTypeId
    ) {
      conflicts.push({
        id: `CNF-AGENCY-${matchedPermit.id}-${report.id}`,
        categoryId: 'agency_mismatch',
        severity: 'medium',
        permitId: matchedPermit.id,
        permitRef: matchedPermit.permitRef || 'UNASSIGNED',
        reportIds: [report.id],
        jurisdictionId: matchedPermit.jurisdictionId || matchedPermit.stateCode,
        authorityTier: matchedPermit.authorityTier,
        status: 'open',
        summary: `Utility type mismatch: permit lists "${matchedPermit.utilityTypeId}", report observed "${report.utilityTypeId}".`,
        officialClaim: `Permit utility: ${matchedPermit.utilityTypeId}.`,
        unverifiedClaim: `Observed utility: ${report.utilityTypeId}.`,
        recommendedCheck: 'Verify whether a second agency opened the same stretch under a separate permit.',
      });
    }
  }

  return conflicts;
}

/**
 * Computes a deterministic SHA-256 entry hash for the append-only audit log.
 */
function computeAuditEntryHash(entryBody) {
  return sha256Hex(canonicalStringify(entryBody));
}

/**
 * Verifies the entire hash chain from genesis to head.
 */
export function verifyAuditChain(auditLog = []) {
  if (!Array.isArray(auditLog)) {
    return { valid: false, brokenAtIndex: 0, entryCount: 0, reason: 'Audit log is not an array.' };
  }
  let expectedPrev = GENESIS_AUDIT_HASH;
  for (let i = 0; i < auditLog.length; i += 1) {
    const entry = auditLog[i];
    if (!entry || typeof entry !== 'object') {
      return { valid: false, brokenAtIndex: i, entryCount: auditLog.length, reason: 'Malformed audit entry.' };
    }
    if (entry.previousHash !== expectedPrev) {
      return {
        valid: false,
        brokenAtIndex: i,
        entryCount: auditLog.length,
        reason: `Broken previousHash link at index ${i}.`,
      };
    }
    const { entryHash, ...body } = entry;
    const recomputed = computeAuditEntryHash(body);
    if (entryHash !== recomputed) {
      return {
        valid: false,
        brokenAtIndex: i,
        entryCount: auditLog.length,
        reason: `Tampered payload digest at index ${i}.`,
      };
    }
    expectedPrev = entryHash;
  }
  return { valid: true, brokenAtIndex: null, entryCount: auditLog.length, reason: 'Hash chain intact.' };
}

/**
 * Applies a validated state transition to a conflict item and appends a hash-chained audit record.
 */
export function applyConflictReviewAction({
  conflictStates = {},
  auditLog = [],
  conflictId,
  action,
  reason,
  actorRole = 'local_reviewer',
  timestampIso = new Date().toISOString(),
}) {
  const safeId = sanitizePlainLine(conflictId, 80);
  if (!safeId) {
    return { ok: false, error: 'Conflict ID is required.' };
  }

  const currentStatus = conflictStates[safeId]?.status || 'open';
  const allowedActions = REVIEW_TRANSITIONS[currentStatus] || [];
  if (!allowedActions.includes(action)) {
    return {
      ok: false,
      error: `Action "${action}" is not allowed from status "${currentStatus}". Allowed: ${allowedActions.join(', ')}.`,
    };
  }

  const rawReason = sanitizePlainLine(reason, 400);
  const redacted = redactSensitiveText(rawReason);
  if (redacted.sanitized.length < 5) {
    return {
      ok: false,
      error: 'Please enter a concise review reason (at least 5 characters).',
    };
  }

  const nextStatus = ACTION_TO_NEXT_STATUS[action];
  const previousHash =
    auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : GENESIS_AUDIT_HASH;

  const entryBody = {
    seq: auditLog.length + 1,
    conflictId: safeId,
    action,
    fromStatus: currentStatus,
    toStatus: nextStatus,
    reason: redacted.sanitized,
    piiRedacted: redacted.redacted,
    actorRole: sanitizePlainLine(actorRole, 40) || 'local_reviewer',
    timestampIso,
    previousHash,
  };

  const entry = {
    ...entryBody,
    entryHash: computeAuditEntryHash(entryBody),
  };

  const nextConflictStates = {
    ...conflictStates,
    [safeId]: {
      status: nextStatus,
      lastAction: action,
      lastReason: redacted.sanitized,
      updatedAt: timestampIso,
    },
  };

  return {
    ok: true,
    conflictStates: nextConflictStates,
    auditLog: [...auditLog, entry],
    entry,
    piiFindings: redacted.findings,
  };
}

/**
 * Generates a formula-safe (CWE-1236) CSV export of user-submitted field reports.
 */
export function buildFieldReportsCsv(reports = []) {
  const headers = [
    'id',
    'maskedRef',
    'jurisdictionId',
    'stateCode',
    'utilityTypeId',
    'reportedStageId',
    'observedDate',
    'barriersPresent',
    'dataOrigin',
    'verificationStatus',
    'surfaceCondition',
    'summary',
  ];

  const lines = [headers.map((h) => sanitizeCsvCell(h)).join(',')];
  for (const r of reports) {
    lines.push(
      [
        r.id,
        r.maskedRef,
        r.jurisdictionId,
        r.stateCode,
        r.utilityTypeId,
        r.reportedStageId,
        r.observedDate,
        r.barriersPresent === null || r.barriersPresent === undefined ? 'unknown' : String(r.barriersPresent),
        r.dataOrigin,
        r.verificationStatus,
        r.surfaceCondition || '',
        r.summary || '',
      ]
        .map((cell) => sanitizeCsvCell(cell))
        .join(','),
    );
  }
  return lines.join('\n');
}

/**
 * Generates a privacy-minimized JSON export bundle with audit verification status.
 */
export function buildExportBundleJson({
  reports = [],
  conflictStates = {},
  auditLog = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const verification = verifyAuditChain(auditLog);
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      ruleVersion: CATALOG_RULE_VERSION,
      referenceDate,
      nonDeterminationNotice:
        'Local export only. Contains unverified citizen notes and local triage logs — NOT an official government record.',
      auditIntegrity: verification,
      fieldReports: reports,
      conflictStates,
      auditLog,
    },
    null,
    2,
  );
}

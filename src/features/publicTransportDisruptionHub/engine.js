/**
 * @file engine.js
 * @description Pure, deterministic, explainable domain engine for the Public
 * Transport Disruption and Passenger Rights Hub (#7484).
 *
 * Reuses GENESIS_AUDIT_HASH, canonicalStringify, and sha256Hex from
 * src/services/privacyIntegrityService.js for tamper-evident local audit history.
 */

import {
  GENESIS_AUDIT_HASH,
  canonicalStringify,
  sha256Hex,
} from '../../services/privacyIntegrityService.js';
import {
  AUTHORITIES,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PASSENGER_RIGHTS_REFERENCE,
  PROCESS_STAGES,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  ALLOWED_CONFLICT_TRANSITIONS,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_POLICIES,
  MAX_AUDIT_ENTRIES,
  diffDaysIso,
  isValidIsoDate,
} from './schema.js';

const AUTHORITY_MAP = new Map(AUTHORITIES.map((a) => [a.id, a]));
const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const JURISDICTION_MAP = new Map(JURISDICTION_PROFILES.map((j) => [j.id, j]));

export function getAuthorityById(id) {
  return AUTHORITY_MAP.get(id) || null;
}

export function getSourceById(id) {
  return SOURCE_MAP.get(id) || null;
}

export function getJurisdictionById(id) {
  return JURISDICTION_MAP.get(id) || null;
}

export function decorateSourceWithFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) return null;
  const freshness = evaluateSourceFreshness(source, referenceDate);
  const safeUrl = source.url ? sanitizeOfficialUrl(source.url) : null;
  return {
    ...source,
    safeUrl,
    urlBlocked: Boolean(source.url && !safeUrl),
    freshness,
  };
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || !isValidIsoDate(referenceDate)) {
    return { status: 'unknown', ageDays: null, reviewAfterDays: null, staleAfterDays: null };
  }
  const policy = FRESHNESS_POLICIES[source.freshnessPolicy] || FRESHNESS_POLICIES.service_helpline;
  if (source.coverage === 'missing') {
    return {
      status: 'missing',
      ageDays: null,
      reviewAfterDays: policy.reviewAfterDays,
      staleAfterDays: policy.staleAfterDays,
    };
  }
  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'unverified_date',
      ageDays: null,
      reviewAfterDays: policy.reviewAfterDays,
      staleAfterDays: policy.staleAfterDays,
    };
  }
  const ageDays = diffDaysIso(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'future_reference',
      ageDays,
      reviewAfterDays: policy.reviewAfterDays,
      staleAfterDays: policy.staleAfterDays,
    };
  }
  if (ageDays > policy.staleAfterDays) {
    return {
      status: 'stale',
      ageDays,
      reviewAfterDays: policy.reviewAfterDays,
      staleAfterDays: policy.staleAfterDays,
    };
  }
  if (ageDays > policy.reviewAfterDays) {
    return {
      status: 'due_for_review',
      ageDays,
      reviewAfterDays: policy.reviewAfterDays,
      staleAfterDays: policy.staleAfterDays,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    reviewAfterDays: policy.reviewAfterDays,
    staleAfterDays: policy.staleAfterDays,
  };
}

/**
 * Resolves the jurisdiction- and mode-aware authority routing pathway with
 * explicit rationale trace, tier boundary warnings, and uncertainty flags.
 */
export function resolveAuthorityRoute({
  jurisdictionId = 'maharashtra',
  mode = 'city_bus',
  disruptionType = 'route_diversion',
  hasAccessibilityImpact = false,
  priorGrievanceFiled = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction = getJurisdictionById(jurisdictionId) || JURISDICTION_PROFILES[0];
  const isRailMode = mode === 'suburban_rail' || mode === 'long_distance_rail';
  const uncertaintyFlags = [];
  const rationale = [];
  const primaryAuthorities = [];
  const escalationAuthorities = [];
  const referencedSourceIds = new Set();

  if (isRailMode) {
    primaryAuthorities.push(getAuthorityById('indian-railways'));
    referencedSourceIds.add('src-railmadad');
    referencedSourceIds.add('src-ir-grievance');
    rationale.push(
      `Selected mode "${mode}" falls under Ministry of Railways / Indian Railways (central tier), regardless of state selection.`,
    );
    if (priorGrievanceFiled) {
      escalationAuthorities.push(getAuthorityById('cpgrams'));
      referencedSourceIds.add('src-cpgrams');
      rationale.push('Prior grievance reported: CPGRAMS is listed as a central escalation channel after RailMadad.');
    } else {
      rationale.push('File with RailMadad (helpline 139) before escalating to CPGRAMS.');
    }
  } else if (mode === 'metro_rail') {
    if (jurisdiction.metroAuthorityId) {
      primaryAuthorities.push(getAuthorityById(jurisdiction.metroAuthorityId));
      referencedSourceIds.add('src-dmrc');
      rationale.push(
        `Selected metro mode in ${jurisdiction.label} routes to ${jurisdiction.metroAuthorityId.toUpperCase()} (metro SPV tier), separate from Indian Railways.`,
      );
    } else {
      uncertaintyFlags.push({
        code: 'missing_metro_portal',
        severity: 'high',
        message: `Metro SPV disruption portal for ${jurisdiction.label} is not yet verified in this catalog (marked missing). Check the local metro operator directly.`,
      });
      referencedSourceIds.add('src-missing-metro-regional');
      rationale.push(`No verified metro SPV source is catalogued for ${jurisdiction.label}; refusing to invent a portal URL.`);
    }
    uncertaintyFlags.push({
      code: 'no_railmadad_for_metro',
      severity: 'medium',
      message: 'Do not file metro complaints with Indian Railways RailMadad — metro rail is a separate operator tier.',
    });
  } else if (mode === 'intercity_bus') {
    if (jurisdiction.intercityAuthorityId) {
      primaryAuthorities.push(getAuthorityById(jurisdiction.intercityAuthorityId));
      if (jurisdiction.intercityAuthorityId === 'msrtc') referencedSourceIds.add('src-msrtc');
      if (jurisdiction.intercityAuthorityId === 'ksrtc') referencedSourceIds.add('src-ksrtc');
      rationale.push(
        `Intercity state bus mode in ${jurisdiction.label} routes to the state road transport undertaking (${jurisdiction.intercityAuthorityId.toUpperCase()}).`,
      );
    } else {
      uncertaintyFlags.push({
        code: 'missing_intercity_rtc',
        severity: 'medium',
        message: `State intercity bus undertaking portal is not yet catalogued for ${jurisdiction.label}. Verify the operating RTC notice directly.`,
      });
      rationale.push(`No intercity RTC portal verified in this catalog for ${jurisdiction.label}.`);
    }
  } else {
    // city_bus
    if (jurisdiction.primaryBusAuthorityId) {
      const primary = getAuthorityById(jurisdiction.primaryBusAuthorityId);
      primaryAuthorities.push(primary);
      if (primary?.id === 'pmpml-pune') {
        referencedSourceIds.add('src-pmpml-notices');
        referencedSourceIds.add('src-pmpml-charter');
        referencedSourceIds.add('src-pmpml-grievance');
      } else if (primary?.id === 'dtc-delhi') {
        referencedSourceIds.add('src-dtc-charter');
        referencedSourceIds.add('src-dtc-feedback');
      } else if (primary?.id === 'bmtc-bengaluru') {
        referencedSourceIds.add('src-bmtc-notices');
        referencedSourceIds.add('src-bmtc-grievance');
      } else if (primary?.id === 'mtc-chennai') {
        referencedSourceIds.add('src-mtc-advisories');
        referencedSourceIds.add('src-mtc-feedback');
      }
      rationale.push(
        `City bus mode in ${jurisdiction.label} routes first to the local undertaking (${primary?.name}).`,
      );
    }
    if (jurisdiction.secondaryBusAuthorityId) {
      const secondary = getAuthorityById(jurisdiction.secondaryBusAuthorityId);
      primaryAuthorities.push(secondary);
      if (secondary?.id === 'best-mumbai') {
        referencedSourceIds.add('src-best');
        referencedSourceIds.add('src-best-care');
      }
      rationale.push(
        `Secondary municipal bus operator listed for ${jurisdiction.label}: ${secondary?.name}.`,
      );
    }
    if (!jurisdiction.primaryBusAuthorityId) {
      uncertaintyFlags.push({
        code: 'unsupported_mode_for_jurisdiction',
        severity: 'high',
        message: `Select a state jurisdiction for city bus routing; "${jurisdiction.label}" covers Indian Railways only.`,
      });
    }
  }

  // Accessibility oversight
  if (hasAccessibilityImpact || disruptionType === 'accessibility_failure') {
    escalationAuthorities.push(getAuthorityById('depwd'));
    referencedSourceIds.add('src-depwd-ua-2021');
    referencedSourceIds.add('src-depwd-rpwd-2017');
    rationale.push(
      'Accessibility impact flagged: DePwD Universal Accessibility Guidelines (2021) and RPwD Rules 2017 standards added as reference benchmarks (not live station status).',
    );
  }

  // Consumer redressal for fare/refund or prior unresolved grievance
  if (disruptionType === 'fare_or_refund_dispute' || priorGrievanceFiled) {
    escalationAuthorities.push(getAuthorityById('nch-consumer'));
    escalationAuthorities.push(getAuthorityById('ejagriti'));
    referencedSourceIds.add('src-nch');
    referencedSourceIds.add('src-ejagriti');
    rationale.push(
      'Fare/refund or unresolved grievance pathway adds National Consumer Helpline (1915) for facilitation and e-Jagriti for formal consumer filing reference.',
    );
  }

  // RTI channel strictly separated between central vs state
  let rtiAuthority = null;
  if (isRailMode) {
    rtiAuthority = getAuthorityById('rti-central');
    referencedSourceIds.add('src-rti-central');
    rationale.push('Indian Railways records belong to Central RTI Online.');
  } else {
    rtiAuthority = getAuthorityById(jurisdiction.rtiAuthorityId);
    const stateSourceMap = {
      'rti-maharashtra': 'src-rti-mh',
      'rti-delhi': 'src-rti-dl',
      'rti-karnataka': 'src-rti-ka',
      'rti-tamil-nadu': 'src-rti-tn',
    };
    const rtiSrcId = stateSourceMap[jurisdiction.rtiAuthorityId];
    if (rtiSrcId) referencedSourceIds.add(rtiSrcId);
    referencedSourceIds.add('src-rti-central');
    uncertaintyFlags.push({
      code: 'central_rti_unsupported_for_local_bus_metro',
      severity: 'medium',
      message: 'Central RTI Online (rtionline.gov.in) is unsupported for state RTCs and municipal bus corporations. Use the appropriate state RTI portal or confirm offline PIO submission.',
    });
  }

  const sources = Array.from(referencedSourceIds)
    .map((id) => decorateSourceWithFreshness(getSourceById(id), referenceDate))
    .filter(Boolean);

  if (sources.some((s) => s.freshness.status === 'stale' || s.freshness.status === 'due_for_review')) {
    uncertaintyFlags.push({
      code: 'source_freshness_review_needed',
      severity: 'medium',
      message: 'One or more referenced sources are due for review or stale relative to the selected reference date.',
    });
  }

  const stages = PROCESS_STAGES.map((stage) => ({
    ...stage,
    assignedAuthorityNames:
      stage.id === 'operator_grievance'
        ? primaryAuthorities.filter(Boolean).map((a) => a.name)
        : stage.id === 'statutory_escalation'
          ? escalationAuthorities.filter(Boolean).map((a) => a.name)
          : stage.id === 'rti_or_consumer_review'
            ? [rtiAuthority?.name, 'National Consumer Helpline (NCH)'].filter(Boolean)
            : [],
  }));

  return {
    jurisdiction,
    mode,
    disruptionType,
    primaryAuthorities: primaryAuthorities.filter(Boolean),
    escalationAuthorities: escalationAuthorities.filter(Boolean),
    rtiAuthority,
    tierBoundaryNotice:
      'Central ministries (MoHUA, MoRTH, Railways), state undertakings, metro SPVs, and consumer forums are separate tiers. Filing with the wrong tier delays resolution.',
    rationale,
    uncertaintyFlags,
    sources,
    stages,
    nonDeterminationNotice:
      'Informational guidance only. Civic Help Setu never issues official determinations, calculates binding refunds, or submits government applications.',
  };
}

/**
 * Evaluates disruption timelines independently so restoration date, actual
 * resumption date, and refund claim window are never conflated.
 */
export function evaluateDisruptionTimeline(advisory, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!advisory || !isValidIsoDate(referenceDate)) {
    return {
      status: 'unknown',
      targetRestorationDate: null,
      daysPastTarget: null,
      serviceResumed: false,
      refundWindowStatus: 'not_specified',
      daysUntilRefundClose: null,
      summary: 'Timeline cannot be evaluated without a valid reference date.',
    };
  }

  const targetRestorationDate = advisory.revisedRestorationDate || advisory.announcedRestorationDate || null;
  const serviceResumed = Boolean(advisory.actualResumptionDate && isValidIsoDate(advisory.actualResumptionDate));

  let daysPastTarget = null;
  let status = 'ongoing_no_target';

  if (serviceResumed) {
    status = 'resumed_per_notice';
    if (targetRestorationDate) {
      daysPastTarget = diffDaysIso(targetRestorationDate, advisory.actualResumptionDate);
    }
  } else if (targetRestorationDate && isValidIsoDate(targetRestorationDate)) {
    daysPastTarget = diffDaysIso(targetRestorationDate, referenceDate);
    status = daysPastTarget > 0 ? 'restoration_overdue' : 'within_announced_window';
  }

  let refundWindowStatus = 'not_specified';
  let daysUntilRefundClose = null;
  if (advisory.refundClaimWindowEndDate && isValidIsoDate(advisory.refundClaimWindowEndDate)) {
    daysUntilRefundClose = diffDaysIso(referenceDate, advisory.refundClaimWindowEndDate);
    refundWindowStatus = daysUntilRefundClose >= 0 ? 'open' : 'elapsed';
  }

  const summary = serviceResumed
    ? refundWindowStatus === 'open'
      ? `Service resumed per notice (${advisory.actualResumptionDate}), but refund claim window remains open until ${advisory.refundClaimWindowEndDate}.`
      : `Service marked resumed on ${advisory.actualResumptionDate}.`
    : status === 'restoration_overdue'
      ? `Target restoration date (${targetRestorationDate}) is overdue by ${daysPastTarget} day(s) with no recorded resumption.`
      : status === 'within_announced_window'
        ? `Within announced restoration window (target ${targetRestorationDate}).`
        : 'No restoration target date recorded in advisory.';

  return {
    status,
    targetRestorationDate,
    daysPastTarget,
    serviceResumed,
    refundWindowStatus,
    daysUntilRefundClose,
    summary,
  };
}

export function getPassengerRightsGuidance({
  mode = 'city_bus',
  disruptionType = 'route_diversion',
  hasAccessibilityImpact = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return PASSENGER_RIGHTS_REFERENCE.filter((item) => {
    const modeMatch = item.applicableModes.includes(mode);
    const typeMatch =
      item.disruptionTypes.includes(disruptionType) ||
      (hasAccessibilityImpact && item.id === 'right-accessibility-standards');
    return modeMatch && typeMatch;
  }).map((item) => ({
    ...item,
    source: decorateSourceWithFreshness(getSourceById(item.sourceId), referenceDate),
    nonDeterminative: true,
  }));
}

function normalizeCorridorKey(label) {
  return String(label || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Deterministically detects conflicts between official-format advisories and
 * user-submitted unverified passenger reports without upgrading any report's
 * verification state.
 */
export function detectConflicts(
  advisories = [],
  passengerReports = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const conflicts = [];

  // 1. Overdue advisories
  for (const adv of advisories) {
    const timeline = evaluateDisruptionTimeline(adv, referenceDate);
    if (timeline.status === 'restoration_overdue') {
      conflicts.push({
        id: `CNF-OVERDUE-${adv.id}`,
        conflictType: 'route_diversion_mismatch',
        severity: timeline.daysPastTarget >= 5 ? 'high' : 'medium',
        title: `Restoration target overdue on ${adv.corridorLabel}`,
        description: `Notice ${adv.noticeRef || adv.id} lists target restoration ${timeline.targetRestorationDate} (${timeline.daysPastTarget}d overdue) with no recorded resumption date.`,
        advisoryId: adv.id,
        reportId: null,
        jurisdictionId: adv.jurisdictionId,
        mode: adv.mode,
        evidenceOriginSummary: `${adv.dataOrigin} advisory only`,
        defaultStatus: 'open',
      });
    }
  }

  // 2. Compare each unverified report against advisories
  for (const rpt of passengerReports) {
    const rptKey = normalizeCorridorKey(rpt.corridorLabel);
    const matching = advisories.filter(
      (adv) =>
        adv.jurisdictionId === rpt.jurisdictionId &&
        adv.mode === rpt.mode &&
        (normalizeCorridorKey(adv.corridorLabel) === rptKey || adv.disruptionType === rpt.disruptionType),
    );

    if (matching.length === 0) {
      conflicts.push({
        id: `CNF-MISSING-ADV-${rpt.id}`,
        conflictType: 'missing_official_advisory',
        severity: rpt.accessibilityImpact ? 'high' : 'medium',
        title: `Unverified report has no matching advisory (${rpt.corridorLabel})`,
        description: `Passenger report ${rpt.id} (${rpt.observedDate}) describes "${rpt.disruptionType}" with no indexed official advisory. Needs official portal verification.`,
        advisoryId: null,
        reportId: rpt.id,
        jurisdictionId: rpt.jurisdictionId,
        mode: rpt.mode,
        evidenceOriginSummary: 'user_submitted_unverified report vs no official record',
        defaultStatus: 'open',
      });
      continue;
    }

    for (const adv of matching) {
      const timeline = evaluateDisruptionTimeline(adv, referenceDate);

      if (
        timeline.serviceResumed &&
        rpt.observedDate >= adv.actualResumptionDate &&
        rpt.disruptionType === adv.disruptionType
      ) {
        conflicts.push({
          id: `CNF-RESUMPTION-${adv.id}-${rpt.id}`,
          conflictType: 'contradictory_resumption',
          severity: rpt.accessibilityImpact ? 'critical' : 'high',
          title: `Contradictory resumption status on ${adv.corridorLabel}`,
          description: `Advisory ${adv.noticeRef || adv.id} marks service resumed on ${adv.actualResumptionDate}, while unverified report ${rpt.id} (${rpt.observedDate}) reports continuing disruption.`,
          advisoryId: adv.id,
          reportId: rpt.id,
          jurisdictionId: adv.jurisdictionId,
          mode: adv.mode,
          evidenceOriginSummary: `${adv.dataOrigin} vs user_submitted_unverified`,
          defaultStatus: 'open',
        });
      }

      if (
        rpt.accessibilityImpact &&
        String(adv.accessibilityStatus || '').toLowerCase().includes('not confirmed')
      ) {
        conflicts.push({
          id: `CNF-ACCESS-${adv.id}-${rpt.id}`,
          conflictType: 'accessibility_gap_unreported',
          severity: 'high',
          title: `Unconfirmed accessibility impact on ${adv.corridorLabel}`,
          description: `Advisory ${adv.noticeRef || adv.id} does not confirm step-free access while unverified report ${rpt.id} flags an accessibility barrier.`,
          advisoryId: adv.id,
          reportId: rpt.id,
          jurisdictionId: adv.jurisdictionId,
          mode: adv.mode,
          evidenceOriginSummary: `${adv.dataOrigin} vs user_submitted_unverified`,
          defaultStatus: 'open',
        });
      }

      if (adv.disruptionType === 'fare_or_refund_dispute' && timeline.refundWindowStatus === 'open') {
        conflicts.push({
          id: `CNF-REFUND-${adv.id}-${rpt.id}`,
          conflictType: 'refund_eligibility_dispute',
          severity: 'medium',
          title: `Refund eligibility clarification needed (${adv.corridorLabel})`,
          description: `Sample advisory ${adv.noticeRef || adv.id} lists claim window until ${adv.refundClaimWindowEndDate}; confirm binding eligibility directly with operator.`,
          advisoryId: adv.id,
          reportId: rpt.id,
          jurisdictionId: adv.jurisdictionId,
          mode: adv.mode,
          evidenceOriginSummary: `${adv.dataOrigin} vs user_submitted_unverified`,
          defaultStatus: 'open',
        });
      }
    }
  }

  return conflicts;
}

export function getAllowedTransitions(currentStatus = 'open') {
  return [...(ALLOWED_CONFLICT_TRANSITIONS[currentStatus] || [])];
}

export function computeEntryDigest(entryWithoutHash) {
  return sha256Hex(canonicalStringify(entryWithoutHash));
}

export function appendAuditEntry(
  existingLog = [],
  { action, targetId, fromStatus = null, toStatus = null, note = '', timestamp = new Date().toISOString() },
) {
  const safeList = Array.isArray(existingLog) ? existingLog : [];
  const redacted = redactSensitiveText(String(note || ''));
  const prevHash = safeList.length > 0 ? safeList[safeList.length - 1].hash : GENESIS_AUDIT_HASH;
  const baseEntry = {
    index: safeList.length,
    timestamp: String(timestamp),
    action: String(action || 'review_update'),
    targetId: String(targetId || 'unknown'),
    fromStatus: fromStatus ? String(fromStatus) : null,
    toStatus: toStatus ? String(toStatus) : null,
    note: redacted.text,
    redactedCount: redacted.redactedCount,
    prevHash,
  };
  const hash = computeEntryDigest(baseEntry);
  const fullEntry = { ...baseEntry, hash };
  const nextLog = [...safeList, fullEntry].slice(-MAX_AUDIT_ENTRIES);
  return { entry: fullEntry, auditLog: nextLog, redacted };
}

export function verifyAuditChain(auditLog = []) {
  if (!Array.isArray(auditLog) || auditLog.length === 0) {
    return { valid: true, entryCount: 0, brokenAtIndex: null, reason: null };
  }
  for (let i = 0; i < auditLog.length; i += 1) {
    const entry = auditLog[i];
    const expectedPrev = i === 0 ? GENESIS_AUDIT_HASH : auditLog[i - 1].hash;
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        entryCount: auditLog.length,
        brokenAtIndex: i,
        reason: `prevHash mismatch at index ${i}.`,
      };
    }
    const { hash, ...rest } = entry;
    const recomputed = computeEntryDigest(rest);
    if (hash !== recomputed) {
      return {
        valid: false,
        entryCount: auditLog.length,
        brokenAtIndex: i,
        reason: `SHA-256 digest mismatch at index ${i}.`,
      };
    }
  }
  return { valid: true, entryCount: auditLog.length, brokenAtIndex: null, reason: null };
}

export function applyConflictReviewTransition({
  conflictId,
  currentStatus = 'open',
  nextStatus,
  note = '',
  conflictReviews = {},
  auditLog = [],
  timestamp = new Date().toISOString(),
}) {
  const allowed = getAllowedTransitions(currentStatus);
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition "${currentStatus}" -> "${nextStatus}" is not permitted.`,
      allowed,
    };
  }
  const redacted = redactSensitiveText(String(note || ''));
  if (!redacted.text || redacted.text.length < 4) {
    return {
      ok: false,
      error: 'Please enter a brief review reason (at least 4 characters).',
      allowed,
    };
  }

  const nextReviews = {
    ...conflictReviews,
    [conflictId]: {
      status: nextStatus,
      updatedAt: timestamp,
      lastNote: redacted.text,
      reviewerRole: 'citizen_reviewer',
      allowedNext: getAllowedTransitions(nextStatus),
    },
  };

  const appended = appendAuditEntry(auditLog, {
    action: 'conflict_status_transition',
    targetId: conflictId,
    fromStatus: currentStatus,
    toStatus: nextStatus,
    note,
    timestamp,
  });

  return {
    ok: true,
    conflictReviews: nextReviews,
    auditLog: appended.auditLog,
    entry: appended.entry,
    redactedCount: appended.redacted.redactedCount,
  };
}

export function buildFormulaSafeCsvExport({ advisories = [], passengerReports = [] }) {
  const headers = [
    'record_id',
    'data_origin',
    'verification_status',
    'jurisdiction',
    'mode',
    'disruption_type',
    'corridor_or_stop',
    'primary_date',
    'target_restoration_date',
    'actual_resumption_date',
    'refund_window_end_date',
    'masked_ref',
    'summary',
  ];

  const rows = [];
  for (const adv of advisories) {
    rows.push([
      adv.id,
      adv.dataOrigin,
      adv.verificationStatus,
      adv.jurisdictionId,
      adv.mode,
      adv.disruptionType,
      adv.corridorLabel,
      adv.disruptionStartDate,
      adv.revisedRestorationDate || adv.announcedRestorationDate || '',
      adv.actualResumptionDate || '',
      adv.refundClaimWindowEndDate || '',
      adv.noticeRef || '',
      adv.summary,
    ]);
  }
  for (const rpt of passengerReports) {
    rows.push([
      rpt.id,
      'user_submitted_unverified',
      'unverified',
      rpt.jurisdictionId,
      rpt.mode,
      rpt.disruptionType,
      rpt.corridorLabel,
      rpt.observedDate,
      '',
      '',
      '',
      rpt.maskedRef || '',
      rpt.summary,
    ]);
  }

  return [
    headers.map(neutralizeCsvCell).join(','),
    ...rows.map((row) => row.map(neutralizeCsvCell).join(',')),
  ].join('\n');
}

export function buildSafeJsonExport({
  jurisdictionId,
  mode,
  referenceDate = DEFAULT_REFERENCE_DATE,
  advisories = [],
  passengerReports = [],
  auditLog = [],
}) {
  const bundle = {
    schemaVersion: '1.0.0',
    exportedAt: referenceDate,
    disclaimer:
      'Informational local export from Civic Help Setu. Does not constitute an official determination or submitted government application.',
    jurisdictionId,
    mode,
    auditChainStatus: verifyAuditChain(auditLog),
    officialFormatDemoAdvisories: advisories.map((a) => ({
      id: a.id,
      dataOrigin: a.dataOrigin,
      verificationStatus: a.verificationStatus,
      corridorLabel: a.corridorLabel,
      disruptionStartDate: a.disruptionStartDate,
      announcedRestorationDate: a.announcedRestorationDate,
      revisedRestorationDate: a.revisedRestorationDate,
      actualResumptionDate: a.actualResumptionDate,
      refundClaimWindowEndDate: a.refundClaimWindowEndDate,
    })),
    unverifiedPassengerReports: passengerReports.map((r) => ({
      id: r.id,
      dataOrigin: 'user_submitted_unverified',
      verificationStatus: 'unverified',
      observedDate: r.observedDate,
      mode: r.mode,
      disruptionType: r.disruptionType,
      corridorLabel: r.corridorLabel,
      maskedRef: r.maskedRef,
      summary: redactSensitiveText(r.summary).text,
    })),
    auditLog,
  };
  return JSON.stringify(bundle, null, 2);
}

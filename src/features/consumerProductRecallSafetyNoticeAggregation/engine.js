/**
 * @file engine.js
 * @description Pure, deterministic, explainable aggregation, freshness,
 * batch-matching, conflict-comparison, authority-routing, audit-transition,
 * and CSV export engine for Consumer Product Recall and Public Safety Notice
 * Aggregation (#7488).
 */

import {
  AUTHORITIES,
  JURISDICTION_PROFILES,
  PRODUCT_CATEGORIES,
} from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactRecallNote,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  AGING_THRESHOLD_DAYS,
  ALLOWED_REVIEW_TRANSITIONS,
  createAuditEntry,
  DEFAULT_MAX_AGE_DAYS,
  DEFAULT_REFERENCE_DATE,
  diffIsoDays,
  isValidIsoDate,
  PROCESS_STAGES,
  RECORD_ORIGINS,
  validateRecallNotice,
} from './schema.js';

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

/**
 * Evaluates source freshness, missing fields, conflict state, supersession,
 * and transparent confidence band for a single notice record.
 */
export function evaluateNoticeFreshnessAndUncertainty(
  notice,
  referenceDate = DEFAULT_REFERENCE_DATE,
  maxAgeDays = DEFAULT_MAX_AGE_DAYS
) {
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const validation = validateRecallNotice(notice);
  const verificationDate = notice?.sourceDates?.verificationDate || null;
  const publicationDate = notice?.sourceDates?.publicationDate || null;

  const anchorDate = verificationDate || publicationDate;
  let freshnessState = 'missing_date';
  let ageDays = null;

  if (anchorDate) {
    if (!isValidIsoDate(anchorDate)) {
      freshnessState = 'invalid_date';
    } else {
      ageDays = diffIsoDays(anchorDate, effectiveRefDate);
      if (ageDays === null) {
        freshnessState = 'invalid_date';
      } else if (ageDays < 0) {
        freshnessState = 'future_date';
      } else if (ageDays > maxAgeDays) {
        freshnessState = 'stale';
      } else if (ageDays > AGING_THRESHOLD_DAYS) {
        freshnessState = 'aging';
      } else {
        freshnessState = 'fresh';
      }
    }
  }

  const uncertaintyReasons = [];
  if (freshnessState === 'missing_date') uncertaintyReasons.push('Missing verification/publication date');
  if (freshnessState === 'invalid_date') uncertaintyReasons.push('Invalid ISO date format');
  if (freshnessState === 'future_date') uncertaintyReasons.push('Source date is after reference date');
  if (freshnessState === 'stale') {
    uncertaintyReasons.push(`Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day threshold)`);
  }
  if (!verificationDate && publicationDate) {
    uncertaintyReasons.push('Publication date exists, but verification date is missing');
  }
  if (notice?.jurisdictionScope === 'unknown') {
    uncertaintyReasons.push('Jurisdiction is unknown and not assumed national');
  }
  if (notice?.status === 'conflicting_notice' || Boolean(notice?.conflictGroupId)) {
    uncertaintyReasons.push('Part of a conflicting-notice cluster requiring human review');
  }
  if (notice?.status === 'superseded') {
    uncertaintyReasons.push(
      notice?.supersededById
        ? `Superseded by ${notice.supersededById}`
        : 'Superseded by a newer notice'
    );
  }
  if (notice?.status === 'awaiting_verification') {
    uncertaintyReasons.push('Awaiting regulator verification');
  }
  if (!Array.isArray(notice?.batchCodes) || notice.batchCodes.length === 0) {
    uncertaintyReasons.push('Affected batch/lot codes are missing from source');
  }
  if (notice?.recordOrigin === RECORD_ORIGINS.OFFICIAL_MANUFACTURER) {
    uncertaintyReasons.push('Voluntary manufacturer bulletin — cross-check with regulator');
  }

  let confidenceBand = 'high_official_dated';
  if (notice?.recordOrigin === RECORD_ORIGINS.USER_REPORT) {
    confidenceBand = 'unverified_user_report';
  } else if (notice?.status === 'conflicting_notice' || Boolean(notice?.conflictGroupId)) {
    confidenceBand = 'unresolved_conflict';
  } else if (
    freshnessState === 'stale' ||
    freshnessState === 'missing_date' ||
    freshnessState === 'invalid_date' ||
    freshnessState === 'future_date' ||
    notice?.jurisdictionScope === 'unknown' ||
    !Array.isArray(notice?.batchCodes) ||
    notice.batchCodes.length === 0
  ) {
    confidenceBand = 'low_stale_or_incomplete';
  } else if (
    notice?.status === 'amended' ||
    notice?.status === 'awaiting_verification' ||
    notice?.recordOrigin === RECORD_ORIGINS.OFFICIAL_MANUFACTURER ||
    freshnessState === 'aging'
  ) {
    confidenceBand = 'moderate_verify_amendment';
  }

  return {
    referenceDate: effectiveRefDate,
    maxAgeDays,
    anchorDate,
    ageDays,
    freshnessState,
    confidenceBand,
    isStale: freshnessState === 'stale',
    hasConflict: notice?.status === 'conflicting_notice' || Boolean(notice?.conflictGroupId),
    isSuperseded: notice?.status === 'superseded',
    isUnknownJurisdiction: notice?.jurisdictionScope === 'unknown',
    missingFields: validation.missingFields,
    validationErrors: validation.errors,
    uncertaintyReasons,
  };
}

/**
 * Aggregates and filters official notices with strict jurisdiction scoping.
 * Unknown-jurisdiction records are NEVER treated as national unless explicitly
 * selected or `includeUnknownJurisdiction` is enabled.
 */
export function filterAndAggregateNotices({
  notices = [],
  stateId = 'all',
  categoryId = 'all',
  statusFilter = 'all',
  originFilter = 'all',
  searchQuery = '',
  includeSuperseded = false,
  includeUnknownJurisdiction = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
} = {}) {
  const query = String(searchQuery || '').trim().toLowerCase();
  const matched = [];
  const excludedReasons = {
    supersededHidden: 0,
    unknownQuarantined: 0,
    jurisdictionMismatch: 0,
    otherFilters: 0,
  };

  for (const notice of notices) {
    if (!notice || notice.recordOrigin === RECORD_ORIGINS.USER_REPORT) continue;

    if (!includeSuperseded && notice.status === 'superseded') {
      excludedReasons.supersededHidden += 1;
      continue;
    }

    if (stateId === 'unknown') {
      if (notice.jurisdictionScope !== 'unknown' && notice.stateId !== 'unknown') {
        excludedReasons.jurisdictionMismatch += 1;
        continue;
      }
    } else if (notice.jurisdictionScope === 'unknown') {
      if (!includeUnknownJurisdiction) {
        excludedReasons.unknownQuarantined += 1;
        continue;
      }
    } else if (stateId !== 'all') {
      const applies =
        notice.jurisdictionScope === 'national' || notice.stateId === stateId;
      if (!applies) {
        excludedReasons.jurisdictionMismatch += 1;
        continue;
      }
    }

    if (categoryId !== 'all' && notice.categoryId !== categoryId) {
      excludedReasons.otherFilters += 1;
      continue;
    }

    if (statusFilter !== 'all' && notice.status !== statusFilter) {
      excludedReasons.otherFilters += 1;
      continue;
    }

    if (originFilter !== 'all' && notice.recordOrigin !== originFilter) {
      excludedReasons.otherFilters += 1;
      continue;
    }

    if (query) {
      const haystack = [
        notice.id,
        notice.title,
        notice.brandLabel,
        ...(notice.modelNumbers || []),
        ...(notice.batchCodes || []),
        notice.hazardSummary,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        excludedReasons.otherFilters += 1;
        continue;
      }
    }

    const evaluation = evaluateNoticeFreshnessAndUncertainty(notice, referenceDate, maxAgeDays);
    const authority = AUTHORITIES[notice.authorityId] || null;
    const category = PRODUCT_CATEGORIES.find((item) => item.id === notice.categoryId) || null;
    const scopeExplanation =
      notice.jurisdictionScope === 'national'
        ? 'Included because scope is national.'
        : notice.jurisdictionScope === 'unknown'
          ? 'Included only because unknown-scope records were explicitly shown.'
          : `Included because state scope matches ${notice.stateId}.`;

    matched.push({
      notice,
      authority,
      category,
      evaluation,
      scopeExplanation,
    });
  }

  const severityWeight = {
    critical_safety: 0,
    moderate_hazard: 1,
    advisory_precaution: 2,
    unspecified: 3,
  };
  matched.sort((a, b) => {
    if (a.evaluation.hasConflict !== b.evaluation.hasConflict) {
      return a.evaluation.hasConflict ? -1 : 1;
    }
    const sevDiff =
      (severityWeight[a.notice.severity] ?? 9) - (severityWeight[b.notice.severity] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    const dateA = a.notice.sourceDates?.publicationDate || '';
    const dateB = b.notice.sourceDates?.publicationDate || '';
    return dateB.localeCompare(dateA);
  });

  const summary = {
    totalOfficialCatalog: notices.filter((n) => n?.recordOrigin !== RECORD_ORIGINS.USER_REPORT).length,
    shownCount: matched.length,
    activeCount: matched.filter((r) => r.notice.status === 'active_recall').length,
    amendedCount: matched.filter((r) => r.notice.status === 'amended').length,
    conflictCount: matched.filter((r) => r.evaluation.hasConflict).length,
    staleCount: matched.filter((r) => r.evaluation.isStale).length,
    incompleteCount: matched.filter((r) => r.evaluation.missingFields.length > 0).length,
    excludedReasons,
  };

  return { items: matched, summary };
}

/**
 * Multi-step product/model & batch matcher with explainable trace.
 * Never outputs a false safety clearance.
 */
export function matchProductBatchReadiness({
  notices = [],
  productQuery = '',
  batchCode = '',
  stateId = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
} = {}) {
  const normProduct = String(productQuery || '').trim().toLowerCase();
  const normBatch = normalizeToken(batchCode);
  const trace = [];

  if (!normProduct && !normBatch) {
    return {
      outcome: 'awaiting_input',
      headline: 'Enter a product name, model number, or batch code to run the check',
      isSafetyClearance: false,
      matches: [],
      trace: [
        'Step 1: Waiting for product/model or batch identifier before comparing notices.',
      ],
    };
  }

  trace.push(
    `Step 1: Normalized lookup — product="${normProduct || 'not provided'}", batch="${normBatch || 'not provided'}", state="${stateId}".`
  );

  const candidates = [];
  for (const notice of notices) {
    if (!notice || notice.recordOrigin === RECORD_ORIGINS.USER_REPORT) continue;

    const productHit =
      normProduct &&
      [
        notice.id,
        notice.title,
        notice.brandLabel,
        ...(notice.modelNumbers || []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(normProduct);

    const normalizedBatches = (notice.batchCodes || []).map(normalizeToken);
    const batchHit = normBatch ? normalizedBatches.includes(normBatch) : false;

    if (!productHit && !batchHit) continue;

    const evaluation = evaluateNoticeFreshnessAndUncertainty(notice, referenceDate, maxAgeDays);
    const scopeFits =
      stateId === 'all' ||
      notice.jurisdictionScope === 'national' ||
      notice.stateId === stateId ||
      notice.jurisdictionScope === 'unknown';

    candidates.push({
      notice,
      evaluation,
      productHit: Boolean(productHit),
      batchHit,
      batchMissingInSource: normalizedBatches.length === 0,
      scopeFits,
    });
  }

  trace.push(
    `Step 2: Found ${candidates.length} candidate notice(s) across official regulator and manufacturer records.`
  );

  if (candidates.length === 0) {
    trace.push(
      'Step 3: No match in this non-live practice catalogue. Returning explicit uncertainty instead of a safety clearance.'
    );
    return {
      outcome: 'no_match_in_local_catalogue_not_clearance',
      headline: 'No match found in this local catalogue — NOT a government safety clearance',
      isSafetyClearance: false,
      matches: [],
      trace,
    };
  }

  const hasConflict = candidates.some((c) => c.evaluation.hasConflict);
  const hasSuperseded = candidates.some((c) => c.evaluation.isSuperseded);
  const hasExactBatch = candidates.some((c) => c.batchHit);
  const hasIncompleteOrStale = candidates.some(
    (c) => c.batchMissingInSource || c.evaluation.isStale || c.evaluation.isUnknownJurisdiction
  );
  const hasAmended = candidates.some((c) => c.notice.status === 'amended');

  let outcome = 'uncertain_incomplete_or_stale';
  let headline = 'Potential match found — verify missing, stale, or scope-uncertain details on official portal';

  if (hasConflict) {
    outcome = 'matched_conflicting_notice';
    headline = 'Conflicting notices matched — follow cautious stop-use guidance and inspect conflict review';
  } else if (hasExactBatch && hasSuperseded) {
    outcome = 'matched_superseded_check_replacement';
    headline = 'Batch matched a superseded notice — inspect the newer replacement notice immediately';
  } else if (hasExactBatch && hasAmended) {
    outcome = 'matched_amended_check_latest';
    headline = 'Batch matched an amended recall — check expanded batches and latest remedy guidance';
  } else if (hasExactBatch) {
    outcome = 'matched_active_recall';
    headline = 'Exact batch matched an official notice — stop use and verify official remedy steps';
  } else if (hasIncompleteOrStale) {
    outcome = 'uncertain_incomplete_or_stale';
    headline = 'Product matched an incomplete, stale, or unknown-scope notice — do not assume safe';
  } else if (!normBatch) {
    outcome = 'product_matched_batch_needed';
    headline = 'Product matched — enter the printed batch/lot code to compare against affected runs';
  }

  trace.push(`Step 3: Classified outcome as "${outcome}" (safety clearance is always false).`);

  return {
    outcome,
    headline,
    isSafetyClearance: false,
    matches: candidates,
    trace,
  };
}

/**
 * Deterministic jurisdiction-aware authority routing engine.
 */
export function resolveAuthorityRouting({
  stateId = 'all',
  categoryId = 'kitchen_household',
  noticeStatus = 'active_recall',
  isAcuteHazard = false,
  hasConflict = false,
  isSellerRefusingRemedy = false,
} = {}) {
  const category =
    PRODUCT_CATEGORIES.find((item) => item.id === categoryId) || PRODUCT_CATEGORIES[0];
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.id === stateId) || JURISDICTION_PROFILES[0];

  const primaryAuthority = AUTHORITIES[category.primaryAuthorityId] || AUTHORITIES.ccpa;
  const secondaryAuthority = AUTHORITIES[category.secondaryAuthorityId] || AUTHORITIES.ccpa;
  const stateAuthority =
    jurisdiction.stateFoodDrugAuthorityId &&
    (categoryId === 'food_infant_nutrition' || categoryId === 'medicines_medical_devices')
      ? AUTHORITIES[jurisdiction.stateFoodDrugAuthorityId] || null
      : null;

  const routeChain = [];
  const reasons = [];

  if (isAcuteHazard) {
    reasons.push(
      'Acute injury, poisoning, burn, electric shock, or severe symptom reported — prioritize immediate emergency medical/fire care (112) before filing notices.'
    );
  }

  routeChain.push({
    step: 1,
    role: 'Primary Sector Regulator',
    authority: primaryAuthority,
    reason: `Handles ${category.label.toLowerCase()} standards and public safety notices nationwide.`,
  });

  if (stateAuthority) {
    routeChain.push({
      step: routeChain.length + 1,
      role: 'State Enforcement Authority',
      authority: stateAuthority,
      reason: `Active for ${jurisdiction.label} retail inspections, sampling, and local seizures.`,
    });
  } else if (stateId === 'unknown') {
    reasons.push(
      'Jurisdiction is unknown: do not assume local enforcement applies until you confirm the purchase/distribution state.'
    );
  }

  if (hasConflict || noticeStatus === 'conflicting_notice') {
    reasons.push(
      'Conflicting notices detected: cross-verify against the central regulator before relying on a narrower voluntary bulletin.'
    );
  }

  routeChain.push({
    step: routeChain.length + 1,
    role: 'National Consumer Escalation',
    authority: secondaryAuthority,
    reason: 'Central Consumer Protection Authority (CCPA) and National Consumer Helpline (1915) for unsafe-goods grievances.',
  });

  if (isSellerRefusingRemedy) {
    routeChain.push({
      step: routeChain.length + 1,
      role: 'Formal Dispute Forum (Optional)',
      authority: AUTHORITIES.dcdrc,
      reason: 'Used only when the seller or manufacturer refuses a valid recall remedy. Verify statutory requirements on e-Daakhil.',
    });
    reasons.push(
      'Seller refusal selected: added District Consumer Disputes Redressal Commission (DCDRC / e-Daakhil) info. This tool does not submit cases.'
    );
  }

  return {
    jurisdiction,
    category,
    isAcuteHazard: Boolean(isAcuteHazard),
    emergencyBanner: isAcuteHazard
      ? {
          title: 'Immediate Safety First — Dial 112 / Seek Medical Care',
          body: 'If someone ingested a suspected unsafe medicine/food, received an electric shock, or suffered burns, move to safety and seek emergency care immediately (dial 112 in India). Do not delay emergency care for documentation.',
        }
      : null,
    routeChain,
    reasons,
    platformBoundary:
      'Civic Help Setu provides informational routing only. It does not file government complaints, make legal determinations, or guarantee refunds.',
  };
}

/**
 * Builds a side-by-side field diff for conflicting notices.
 */
export function buildConflictComparison(
  cluster,
  notices = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  if (!cluster) return null;
  const primary = notices.find((n) => n.id === cluster.primaryNoticeId) || null;
  const competing = notices.find((n) => n.id === cluster.competingNoticeId) || null;
  if (!primary || !competing) return null;

  const primaryEval = evaluateNoticeFreshnessAndUncertainty(primary, referenceDate);
  const competingEval = evaluateNoticeFreshnessAndUncertainty(competing, referenceDate);

  const fields = [
    {
      field: 'Source Origin',
      primaryValue: primary.recordOrigin,
      competingValue: competing.recordOrigin,
    },
    {
      field: 'Authority',
      primaryValue: AUTHORITIES[primary.authorityId]?.shortCode || primary.authorityId,
      competingValue: AUTHORITIES[competing.authorityId]?.shortCode || competing.authorityId,
    },
    {
      field: 'Affected Batches',
      primaryValue: (primary.batchCodes || []).join(', ') || 'Not specified',
      competingValue: (competing.batchCodes || []).join(', ') || 'Not specified',
    },
    {
      field: 'Jurisdiction / Area',
      primaryValue: `${primary.jurisdictionScope} (${primary.districtLabel || primary.stateId})`,
      competingValue: `${competing.jurisdictionScope} (${competing.districtLabel || competing.stateId})`,
    },
    {
      field: 'Hazard Severity',
      primaryValue: primary.severity,
      competingValue: competing.severity,
    },
    {
      field: 'Remedy Type',
      primaryValue: primary.remedyType,
      competingValue: competing.remedyType,
    },
    {
      field: 'Verification Date',
      primaryValue: primary.sourceDates?.verificationDate || 'Missing',
      competingValue: competing.sourceDates?.verificationDate || 'Missing',
    },
    {
      field: 'Remedy Deadline',
      primaryValue: primary.remedyDeadline || 'Not specified',
      competingValue: competing.remedyDeadline || 'Not specified',
    },
  ].map((row) => ({
    ...row,
    differs: row.primaryValue !== row.competingValue,
  }));

  return {
    cluster,
    primary,
    competing,
    primaryEval,
    competingEval,
    fields,
    diffCount: fields.filter((row) => row.differs).length,
    recommendedAuthority: AUTHORITIES[cluster.recommendedAuthorityId] || AUTHORITIES.ccpa,
    secondaryAuthority: AUTHORITIES[cluster.secondaryAuthorityId] || AUTHORITIES.ccpa,
  };
}

/**
 * Creates a privacy-minimized, strictly unverified citizen observation report.
 */
export function createCitizenObservationReport(
  {
    categoryId = 'kitchen_household',
    stateId = 'unknown',
    productSummary = '',
    observedBatchCode = '',
    observationType = 'still_on_sale',
    observationNote = '',
  } = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const rawCombined = `${productSummary}\n${observedBatchCode}\n${observationNote}`;
  const redactedFindings = detectSensitivePatterns(rawCombined);
  const safeSummary = redactRecallNote(productSummary, { max: 160, multiline: false });
  const safeBatch = redactRecallNote(observedBatchCode, { max: 60, multiline: false });
  const safeNote = redactRecallNote(observationNote, { max: 600, multiline: true });

  if (!safeSummary) {
    return {
      ok: false,
      error: 'Please enter a short product description without personal details.',
      redactedFindings,
    };
  }
  if (!safeNote) {
    return {
      ok: false,
      error: 'Please describe what you observed so a reviewer can understand the context.',
      redactedFindings,
    };
  }

  const submittedDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const id = `REP-${submittedDate.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const report = {
    id,
    recordOrigin: RECORD_ORIGINS.USER_REPORT,
    categoryId,
    stateId,
    productSummary: safeSummary,
    observedBatchCode: safeBatch,
    observationType,
    observationNote: safeNote,
    submittedDate,
    reviewDecision: 'pending_review',
    corroboratingOfficialUrl: '',
    redactedFindings,
    auditHistory: [
      createAuditEntry({
        id: `aud_${id}_1`,
        timestampDate: submittedDate,
        actorRole: 'citizen_local_draft',
        action: 'submitted_unverified',
        fromDecision: null,
        toDecision: 'pending_review',
        rationale:
          redactedFindings.length > 0
            ? `Saved locally with automatic privacy redaction (${redactedFindings.join(', ')}).`
            : 'Saved locally in segregated unverified user-report queue.',
      }),
    ],
  };

  return { ok: true, report, redactedFindings };
}

/**
 * Transitions a user report or conflict review item via an immutable,
 * rule-checked state machine. Corroboration requires a valid HTTPS official URL.
 */
export function transitionAuditReviewItem(
  item,
  {
    toDecision,
    actorRole = 'local_reviewer',
    rationale = '',
    referenceUrl = '',
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  if (!item || typeof item !== 'object') {
    return { ok: false, error: 'Review record is missing.' };
  }
  const current = item.reviewDecision || 'pending_review';
  const allowed = ALLOWED_REVIEW_TRANSITIONS[current] || [];
  if (!allowed.includes(toDecision)) {
    return {
      ok: false,
      error: `Cannot transition directly from "${current}" to "${toDecision}".`,
    };
  }

  const safeRationale = redactRecallNote(rationale, { max: 400, multiline: true });
  if (safeRationale.length < 8) {
    return {
      ok: false,
      error: 'Please enter a brief review rationale (at least 8 characters).',
    };
  }

  const safeUrl = referenceUrl ? safeShareableHttpsUrl(referenceUrl) : '';
  if (toDecision === 'corroborated_official_match' && !safeUrl) {
    return {
      ok: false,
      error: 'Corroborating against an official source requires a valid https:// official URL.',
    };
  }

  const timestampDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const existingHistory = Array.isArray(item.auditHistory) ? item.auditHistory : [];
  const auditEntry = createAuditEntry({
    id: `aud_${item.id || item.conflictId || 'item'}_${existingHistory.length + 1}`,
    timestampDate,
    actorRole: redactRecallNote(actorRole, { max: 50, multiline: false }) || 'local_reviewer',
    action: `transition_${toDecision}`,
    fromDecision: current,
    toDecision,
    rationale: safeRationale,
    referenceUrl: safeUrl,
  });

  // Never change recordOrigin to official_regulator — user reports stay user_report.
  const updated = {
    ...item,
    recordOrigin:
      item.recordOrigin === RECORD_ORIGINS.USER_REPORT
        ? RECORD_ORIGINS.USER_REPORT
        : item.recordOrigin,
    reviewDecision: toDecision,
    ...(item.recordOrigin === RECORD_ORIGINS.USER_REPORT
      ? { corroboratingOfficialUrl: safeUrl || item.corroboratingOfficialUrl || '' }
      : { referenceUrl: safeUrl || item.referenceUrl || '', updatedDate: timestampDate }),
    auditHistory: [...existingHistory, auditEntry],
  };

  return { ok: true, item: updated, auditEntry };
}

/**
 * Computes readiness across the 5 aggregation & response workflow stages.
 */
export function computeProcessStageStatus({
  notices = [],
  conflictDecisions = {},
  userReports = [],
  checkedChecklistIds = [],
  hasRunBatchCheck = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const officialCount = notices.filter((n) => n.recordOrigin !== RECORD_ORIGINS.USER_REPORT).length;
  const staleOrIncomplete = notices.filter((n) => {
    const ev = evaluateNoticeFreshnessAndUncertainty(n, referenceDate);
    return ev.isStale || ev.missingFields.length > 0 || ev.isUnknownJurisdiction;
  }).length;
  const totalConflicts = new Set(
    notices.filter((n) => n.conflictGroupId).map((n) => n.conflictGroupId)
  ).size;
  const reviewedConflicts = Object.values(conflictDecisions).filter(
    (entry) => entry && entry.reviewDecision && entry.reviewDecision !== 'pending_review'
  ).length;
  const totalAuditEntries =
    userReports.reduce((sum, r) => sum + (r.auditHistory?.length || 0), 0) +
    Object.values(conflictDecisions).reduce((sum, c) => sum + (c.auditHistory?.length || 0), 0);

  return PROCESS_STAGES.map((stage) => {
    if (stage.id === 'ingestion_triage') {
      return {
        ...stage,
        status: officialCount > 0 ? 'complete' : 'pending',
        detail: `${officialCount} official/bulletin records separated from ${userReports.length} unverified user report(s).`,
      };
    }
    if (stage.id === 'source_verification') {
      return {
        ...stage,
        status: staleOrIncomplete > 0 ? 'attention' : 'complete',
        detail: `${staleOrIncomplete} record(s) flagged stale, incomplete, or unknown-jurisdiction as of ${referenceDate}.`,
      };
    }
    if (stage.id === 'conflict_review') {
      return {
        ...stage,
        status: totalConflicts === 0 || reviewedConflicts >= totalConflicts ? 'complete' : 'attention',
        detail: `${reviewedConflicts} of ${totalConflicts} conflict cluster(s) have a documented human review decision.`,
      };
    }
    if (stage.id === 'citizen_guidance_routing') {
      return {
        ...stage,
        status: hasRunBatchCheck || checkedChecklistIds.length > 0 ? 'complete' : 'in_progress',
        detail: `${checkedChecklistIds.length} safety step(s) checked${hasRunBatchCheck ? ' • batch check completed' : ''}.`,
      };
    }
    return {
      ...stage,
      status: totalAuditEntries > 0 ? 'complete' : 'in_progress',
      detail: `${totalAuditEntries} immutable audit log entry/entries stored locally with redaction.`,
    };
  });
}

/**
 * Exports privacy-safe, formula-injection-neutralized CSV summary.
 */
export function exportPrivacySafeCsv(
  aggregatedItems = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const headers = [
    'Reference Date',
    'Notice ID',
    'Record Origin',
    'Authority',
    'Title',
    'Jurisdiction',
    'Status',
    'Freshness',
    'Confidence Band',
    'Publication Date',
    'Verification Date',
    'Batch Codes',
    'Missing Fields',
    'Official URL',
  ];

  const rows = aggregatedItems.map((entry) => {
    const notice = entry.notice || entry;
    const evaluation =
      entry.evaluation || evaluateNoticeFreshnessAndUncertainty(notice, referenceDate);
    const authority = AUTHORITIES[notice.authorityId];
    return [
      referenceDate,
      notice.id,
      notice.recordOrigin,
      authority?.shortCode || notice.authorityId,
      redactRecallNote(notice.title, { max: 160, multiline: false }),
      `${notice.jurisdictionScope}:${notice.stateId}`,
      notice.status,
      evaluation.freshnessState,
      evaluation.confidenceBand,
      notice.sourceDates?.publicationDate || 'MISSING',
      notice.sourceDates?.verificationDate || 'MISSING',
      (notice.batchCodes || []).join(' | ') || 'NOT_SPECIFIED',
      evaluation.missingFields.join(' | ') || 'NONE',
      safeShareableHttpsUrl(notice.officialSourceUrl),
    ].map(escapeCsvCell);
  });

  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

import {
  ALLOWED_REVIEW_TRANSITIONS,
  AUDIT_STATUS,
  AUDIT_STATUS_META,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  LINK_CHECK_OUTCOMES,
  daysBetweenIsoDates,
  isOfficialHttpsUrl,
  isValidIsoDate,
  isValidReviewState,
  isValidReviewerRole,
  validateChecksumNote,
} from './schema.js';
import {
  AUDITOR_CHECKLIST_ITEMS,
  AUDIT_RULE_ITEMS,
  CITIZEN_CHECKLIST_ITEMS,
  CIVIC_SERVICES,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { sanitizeActorAlias, scrubSensitiveText } from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export function computeAgeDays(lastVerifiedDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(lastVerifiedDate) || !isValidIsoDate(referenceDate)) return null;
  const diff = daysBetweenIsoDates(lastVerifiedDate, referenceDate);
  if (diff === null) return null;
  return diff;
}

export function isSourceExpired(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source?.validUntil || !isValidIsoDate(source.validUntil) || !isValidIsoDate(referenceDate)) {
    return false;
  }
  const diff = daysBetweenIsoDates(source.validUntil, referenceDate);
  return diff !== null && diff > 0;
}

export function detectConflicts(items = AUDIT_RULE_ITEMS) {
  const byKey = new Map();
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const key = item.conflictGroupKey || `${item.jurisdictionCode}::${item.serviceId}::${item.attribute}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(item);
  }

  const conflictMap = new Map();
  const conflictGroups = [];

  for (const [key, groupItems] of byKey.entries()) {
    const distinctValues = new Set(
      groupItems
        .map((i) => (typeof i.value === 'string' ? i.value.trim().toLowerCase() : null))
        .filter(Boolean),
    );
    const explicitlyGrouped = groupItems.length > 1 && groupItems.some((i) => Boolean(i.conflictGroupKey));
    if (groupItems.length > 1 && (explicitlyGrouped || distinctValues.size > 1)) {
      const group = {
        key,
        jurisdictionCode: groupItems[0].jurisdictionCode,
        serviceId: groupItems[0].serviceId,
        attribute: groupItems[0].attribute,
        itemIds: groupItems.map((i) => i.id),
        items: groupItems,
        reason:
          distinctValues.size > 1
            ? 'Multiple official sources publish different values for the same rule attribute.'
            : 'Multiple records are linked to the same conflict group for manual reconciliation.',
      };
      conflictGroups.push(group);
      for (const item of groupItems) {
        conflictMap.set(item.id, group);
      }
    }
  }

  return { conflictGroups, conflictMap };
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: AUDIT_STATUS.MISSING_SOURCE,
      ageDays: null,
      expired: false,
      urlCheck: { ok: false, normalizedUrl: '', reason: 'No source linked.' },
      reasons: ['No official source record is linked.'],
    };
  }

  const reasons = [];
  const urlCheck = source.url
    ? isOfficialHttpsUrl(source.url)
    : { ok: false, normalizedUrl: '', reason: 'Missing official source URL.' };

  if (!urlCheck.ok) reasons.push(urlCheck.reason);

  const expired = isSourceExpired(source, referenceDate);
  if (expired) {
    reasons.push(`Notification validity ended on ${source.validUntil}.`);
  }

  const ageDays = computeAgeDays(source.lastVerifiedDate, referenceDate);

  if (source.lastCheckOutcome === 'not_found_404' || source.lastCheckOutcome === 'gone_410') {
    reasons.push(`Last recorded manual check returned ${source.lastCheckOutcome} (${source.lastCheckedDate || 'date unknown'}).`);
    return { status: AUDIT_STATUS.BROKEN_LINK, ageDays, expired, urlCheck, reasons };
  }

  if (
    source.lastCheckOutcome === 'dns_error' ||
    source.lastCheckOutcome === 'timeout' ||
    source.lastCheckOutcome === 'server_error_5xx'
  ) {
    reasons.push(`Last recorded manual check marked unavailable (${source.lastCheckOutcome}, ${source.lastCheckedDate || 'date unknown'}).`);
    return { status: AUDIT_STATUS.UNAVAILABLE, ageDays, expired, urlCheck, reasons };
  }

  if (!urlCheck.ok) {
    return { status: AUDIT_STATUS.MISSING_SOURCE, ageDays, expired, urlCheck, reasons };
  }

  if (expired) {
    return { status: AUDIT_STATUS.EXPIRED, ageDays, expired, urlCheck, reasons };
  }

  if (ageDays === null) {
    reasons.push('Missing or invalid last-verified date.');
    return { status: AUDIT_STATUS.MISSING_SOURCE, ageDays: null, expired, urlCheck, reasons };
  }

  if (ageDays < 0) {
    reasons.push(`Last-verified date (${source.lastVerifiedDate}) is in the future relative to ${referenceDate}.`);
    return { status: AUDIT_STATUS.MISSING_SOURCE, ageDays, expired, urlCheck, reasons };
  }

  if (ageDays > FRESHNESS_THRESHOLDS_DAYS.staleAfterDays) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${FRESHNESS_THRESHOLDS_DAYS.staleAfterDays}-day freshness SLA).`);
    return { status: AUDIT_STATUS.STALE, ageDays, expired, urlCheck, reasons };
  }

  if (ageDays > FRESHNESS_THRESHOLDS_DAYS.freshMaxDays) {
    reasons.push(`Last verified ${ageDays} days ago (aging: ${FRESHNESS_THRESHOLDS_DAYS.freshMaxDays + 1}–${FRESHNESS_THRESHOLDS_DAYS.agingMaxDays} days).`);
    return { status: AUDIT_STATUS.AGING, ageDays, expired, urlCheck, reasons };
  }

  reasons.push(`Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago against an official HTTPS source.`);
  return { status: AUDIT_STATUS.VERIFIED_FRESH, ageDays, expired, urlCheck, reasons };
}

export function classifyAuditRecord(
  item,
  sourceById,
  conflictMap,
  referenceDate = DEFAULT_REFERENCE_DATE,
  reviewDecisions = {},
) {
  const source = item?.sourceId ? sourceById.get(item.sourceId) || null : null;
  const sourceEval = evaluateSourceFreshness(source, referenceDate);
  const conflictGroup = conflictMap?.get(item.id) || null;
  const hasMissingValue = item?.value === null || item?.value === undefined || String(item.value).trim() === '';

  const reasons = [...sourceEval.reasons];
  if (hasMissingValue) {
    reasons.push('Rule value is missing / intentionally omitted because it could not be verified.');
  }
  if (conflictGroup) {
    reasons.push(conflictGroup.reason);
  }

  let effectiveStatus;
  if (sourceEval.status === AUDIT_STATUS.BROKEN_LINK) {
    effectiveStatus = AUDIT_STATUS.BROKEN_LINK;
  } else if (conflictGroup) {
    effectiveStatus = AUDIT_STATUS.CONFLICTING;
  } else if (sourceEval.status === AUDIT_STATUS.EXPIRED) {
    effectiveStatus = AUDIT_STATUS.EXPIRED;
  } else if (sourceEval.status === AUDIT_STATUS.UNAVAILABLE) {
    effectiveStatus = AUDIT_STATUS.UNAVAILABLE;
  } else if (!source || hasMissingValue || sourceEval.status === AUDIT_STATUS.MISSING_SOURCE) {
    effectiveStatus = AUDIT_STATUS.MISSING_SOURCE;
  } else if (sourceEval.status === AUDIT_STATUS.STALE) {
    effectiveStatus = AUDIT_STATUS.STALE;
  } else if (sourceEval.status === AUDIT_STATUS.AGING) {
    effectiveStatus = AUDIT_STATUS.AGING;
  } else {
    effectiveStatus = AUDIT_STATUS.VERIFIED_FRESH;
  }

  const meta = AUDIT_STATUS_META[effectiveStatus];
  const savedDecision = reviewDecisions?.[item.id] || null;
  const queueState = savedDecision?.status || item.defaultQueueState || 'open';

  const ageBonus =
    sourceEval.ageDays !== null && sourceEval.ageDays > 0
      ? Math.min(20, Math.floor(sourceEval.ageDays / 30))
      : 0;
  const resolvedPenalty = queueState === 'verified_resolved' || queueState === 'dismissed' ? -30 : 0;
  const priorityScore = Math.max(0, Math.min(100, meta.severityRank * 10 + ageBonus + resolvedPenalty));

  return {
    ...item,
    source,
    sourceEvaluation: sourceEval,
    effectiveStatus,
    statusMeta: meta,
    ageDays: sourceEval.ageDays,
    expired: sourceEval.expired,
    hasMissingValue,
    displayValue: hasMissingValue ? null : item.value,
    conflictGroup,
    reasons,
    queueState,
    savedDecision,
    priorityScore,
    requiresCitizenWarning: meta.citizenWarningLevel !== 'none',
    citizenWarningText: buildCitizenWarningForRecord({
      label: item.label,
      effectiveStatus,
      jurisdictionCode: item.jurisdictionCode,
      lastVerifiedDate: item.lastVerifiedDate || source?.lastVerifiedDate || null,
      validUntil: source?.validUntil || null,
    }),
  };
}

export function buildCitizenWarningForRecord({
  label,
  effectiveStatus,
  jurisdictionCode,
  lastVerifiedDate,
  validUntil,
}) {
  const scope = jurisdictionCode || 'unknown jurisdiction';
  const verifiedText = lastVerifiedDate ? `last verified ${lastVerifiedDate}` : 'no verified date on file';

  switch (effectiveStatus) {
    case AUDIT_STATUS.BROKEN_LINK:
      return `Warning (${scope}): The official source link for "${label}" failed during the last recorded check. Verify directly on the official department portal before relying on this detail.`;
    case AUDIT_STATUS.CONFLICTING:
      return `Caution (${scope}): Conflicting official details exist for "${label}" (${verifiedText}). Both references are shown below — confirm the active rule with the issuing office before acting.`;
    case AUDIT_STATUS.EXPIRED:
      return `Expired Notice (${scope}): The circular linked to "${label}" expired on ${validUntil || 'an earlier date'}. Do not rely on it as a current deadline or fee.`;
    case AUDIT_STATUS.MISSING_SOURCE:
      return `Incomplete Information (${scope}): Official source details for "${label}" are missing or unverified. Civic Help Setu does not invent fees, deadlines, or eligibility thresholds.`;
    case AUDIT_STATUS.UNAVAILABLE:
      return `Verification Pending (${scope}): The official portal for "${label}" did not respond during the last recorded manual check (${verifiedText}). This is not a live status indicator.`;
    case AUDIT_STATUS.STALE:
      return `Outdated Check (${scope}): "${label}" was ${verifiedText} (over 180 days ago). Confirm current fees and rules on the official portal.`;
    case AUDIT_STATUS.AGING:
      return `Heads up (${scope}): "${label}" was ${verifiedText}. Rules can change between review cycles — verify on the official portal.`;
    default:
      return '';
  }
}

export function buildAuditDataset({
  referenceDate = DEFAULT_REFERENCE_DATE,
  reviewDecisions = {},
  items = AUDIT_RULE_ITEMS,
  sources = OFFICIAL_SOURCES,
} = {}) {
  const safeReferenceDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const { conflictGroups, conflictMap } = detectConflicts(items);

  const enrichedItems = items.map((item) =>
    classifyAuditRecord(item, sourceById, conflictMap, safeReferenceDate, reviewDecisions),
  );

  const enrichedSources = sources.map((src) => {
    const evaluation = evaluateSourceFreshness(src, safeReferenceDate);
    return {
      ...src,
      evaluation,
      effectiveStatus: evaluation.status,
      statusMeta: AUDIT_STATUS_META[evaluation.status],
      linkedRuleCount: enrichedItems.filter((i) => i.sourceId === src.id).length,
    };
  });

  const summary = {
    totalRules: enrichedItems.length,
    totalSources: enrichedSources.length,
    conflictGroupCount: conflictGroups.length,
    openQueueCount: enrichedItems.filter(
      (i) => i.queueState !== 'verified_resolved' && i.queueState !== 'dismissed',
    ).length,
    byStatus: Object.values(AUDIT_STATUS).reduce((acc, status) => {
      acc[status] = enrichedItems.filter((i) => i.effectiveStatus === status).length;
      return acc;
    }, {}),
    missingValueCount: enrichedItems.filter((i) => i.hasMissingValue).length,
    liveIntegrationActive: false,
  };

  return {
    referenceDate: safeReferenceDate,
    items: enrichedItems,
    sources: enrichedSources,
    conflictGroups,
    summary,
  };
}

export function prioritizeReviewQueue(items = [], filters = {}) {
  const {
    status = 'all',
    jurisdiction = 'all',
    queueState = 'all',
    search = '',
  } = filters || {};

  const query = sanitizePlainText(search, { max: 120, multiline: false }).toLowerCase();

  return items
    .filter((item) => {
      if (status !== 'all' && item.effectiveStatus !== status) return false;
      if (jurisdiction !== 'all' && item.jurisdictionCode !== jurisdiction) return false;
      if (queueState === 'actionable') {
        if (item.queueState === 'verified_resolved' || item.queueState === 'dismissed') return false;
      } else if (queueState !== 'all' && item.queueState !== queueState) {
        return false;
      }
      if (query) {
        const haystack = [
          item.label,
          item.authorityName,
          item.jurisdictionCode,
          item.serviceId,
          item.source?.title,
          item.source?.url,
          item.value,
          item.plainExplanation,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      return a.label.localeCompare(b.label);
    });
}

export function buildAuditWorkflowPlan({
  jurisdictionCode = 'IN',
  serviceId = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
  reviewDecisions = {},
  items = AUDIT_RULE_ITEMS,
  sources = OFFICIAL_SOURCES,
} = {}) {
  const safeJurisdictionCode = sanitizePlainText(jurisdictionCode, { max: 12, multiline: false }).toUpperCase() || 'IN';
  const knownJurisdiction = JURISDICTIONS.find((j) => j.code === safeJurisdictionCode) || null;
  const unknownJurisdictionFallback = !knownJurisdiction;
  const resolvedJurisdiction =
    knownJurisdiction || JURISDICTIONS.find((j) => j.code === 'IN');

  const dataset = buildAuditDataset({ referenceDate, reviewDecisions, items, sources });
  const service = serviceId === 'all' ? null : CIVIC_SERVICES.find((s) => s.id === serviceId) || null;

  const matchingJurisdictionItems = dataset.items.filter((item) => {
    const matchesJurisdiction = unknownJurisdictionFallback
      ? item.jurisdictionCode === 'IN'
      : item.jurisdictionCode === resolvedJurisdiction.code;
    const matchesService = serviceId === 'all' || item.serviceId === serviceId;
    return matchesJurisdiction && matchesService;
  });

  const centralFallbackItems =
    resolvedJurisdiction.code !== 'IN'
      ? dataset.items.filter(
          (item) =>
            item.jurisdictionCode === 'IN' &&
            (serviceId === 'all' || item.serviceId === serviceId),
        )
      : [];

  const combinedWarnings = matchingJurisdictionItems
    .filter((i) => i.requiresCitizenWarning && i.citizenWarningText)
    .map((i) => ({
      itemId: i.id,
      status: i.effectiveStatus,
      level: i.statusMeta.citizenWarningLevel,
      text: i.citizenWarningText,
    }));

  const followUpSteps = [
    unknownJurisdictionFallback
      ? `Jurisdiction code "${safeJurisdictionCode}" is not in this catalog yet. Falling back transparently to Central / Union baseline references.`
      : `Verify local rules on ${resolvedJurisdiction.portalName} (${resolvedJurisdiction.portalUrl}).`,
    service
      ? service.escalationNote
      : 'Select a specific civic service to view targeted authority escalation guidance.',
    combinedWarnings.length > 0
      ? `Address ${combinedWarnings.length} flagged rule warning${combinedWarnings.length === 1 ? '' : 's'} (stale, expired, broken, missing, or conflicting) before removing citizen-facing notices.`
      : 'All currently filtered rules are within the 90-day freshness window. Schedule the next routine check before expiry.',
    'Capture a privacy-scrubbed evidence snapshot with official HTTPS URL, date checked, and observed outcome code whenever updating a record.',
  ];

  return {
    requestedJurisdictionCode: safeJurisdictionCode,
    resolvedJurisdiction,
    unknownJurisdictionFallback,
    service,
    referenceDate: dataset.referenceDate,
    primaryItems: matchingJurisdictionItems,
    centralFallbackItems,
    warnings: combinedWarnings,
    followUpSteps,
    auditorChecklist: AUDITOR_CHECKLIST_ITEMS,
    citizenChecklist: CITIZEN_CHECKLIST_ITEMS,
    summary: dataset.summary,
  };
}

export function validateReviewTransition({
  item,
  currentStatus,
  nextStatus,
  reviewerRole,
  reviewerAlias,
  rationale,
  verifiedSourceUrl = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const errors = [];
  if (!item || typeof item !== 'object') {
    return { ok: false, errors: ['Select a valid audit item before recording a review decision.'] };
  }
  if (!isValidReviewState(nextStatus)) {
    errors.push(`Invalid review status: ${String(nextStatus)}.`);
  }
  if (!isValidReviewerRole(reviewerRole)) {
    errors.push('Select a valid reviewer role.');
  }

  const fromState = isValidReviewState(currentStatus) ? currentStatus : item.queueState || 'open';
  const allowedTargets = ALLOWED_REVIEW_TRANSITIONS[fromState] || [];
  if (nextStatus !== fromState && !allowedTargets.includes(nextStatus)) {
    errors.push(`Cannot transition directly from "${fromState}" to "${nextStatus}".`);
  }

  const cleanRationale = scrubSensitiveText(rationale, { max: 800 });
  if (!cleanRationale.text || cleanRationale.text.length < 10) {
    errors.push('Provide a short review rationale (at least 10 characters) explaining the decision.');
  }

  let safeUrl = '';
  if (verifiedSourceUrl && String(verifiedSourceUrl).trim() !== '') {
    const check = isOfficialHttpsUrl(verifiedSourceUrl);
    if (!check.ok) {
      errors.push(check.reason);
    } else {
      safeUrl = check.normalizedUrl;
    }
  } else if (nextStatus === 'verified_resolved') {
    errors.push('Resolving an item as verified requires a valid official HTTPS source URL.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    decision: {
      status: nextStatus,
      reviewerRole,
      reviewerAlias: sanitizeActorAlias(reviewerAlias),
      rationale: cleanRationale.text,
      verifiedSourceUrl: safeUrl,
      decidedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      redactions: cleanRationale.redactions,
      warningOverridden: Boolean(item.conflictGroup && nextStatus === 'verified_resolved'),
    },
  };
}

export function validateEvidenceSnapshotInput({
  itemId,
  ruleId = '',
  jurisdictionCode = 'IN',
  sourceUrl,
  snapshotDate,
  checkOutcome,
  httpStatus = '',
  checksumNote = '',
  excerpt,
  capturedByAlias,
}) {
  const errors = [];
  const cleanItemId = sanitizePlainText(itemId, { max: 100, multiline: false });
  if (!cleanItemId) errors.push('Choose a linked audit rule item.');

  const urlCheck = isOfficialHttpsUrl(sourceUrl);
  if (!urlCheck.ok) errors.push(urlCheck.reason);

  if (!isValidIsoDate(snapshotDate)) {
    errors.push('Snapshot date must be a valid YYYY-MM-DD date.');
  }

  if (!LINK_CHECK_OUTCOMES.includes(checkOutcome)) {
    errors.push('Select a valid recorded link check outcome.');
  }

  let normalizedHttpStatus = null;
  if (httpStatus !== '' && httpStatus !== null && httpStatus !== undefined) {
    const parsed = Number(httpStatus);
    if (!Number.isInteger(parsed) || parsed < 100 || parsed > 599) {
      errors.push('HTTP status code must be an integer between 100 and 599 (or left blank).');
    } else {
      normalizedHttpStatus = parsed;
    }
  }

  const checksum = validateChecksumNote(checksumNote);
  if (!checksum.ok) errors.push(checksum.error);

  const scrubbedExcerpt = scrubSensitiveText(excerpt, { max: 1000 });
  if (!scrubbedExcerpt.text || scrubbedExcerpt.text.length < 10) {
    errors.push('Include a brief public excerpt or observation note (at least 10 characters).');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    snapshot: {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      itemId: cleanItemId,
      ruleId: sanitizePlainText(ruleId || cleanItemId, { max: 100, multiline: false }),
      jurisdictionCode: sanitizePlainText(jurisdictionCode || 'IN', { max: 20, multiline: false }).toUpperCase(),
      sourceUrl: urlCheck.normalizedUrl,
      snapshotDate: snapshotDate.trim(),
      checkOutcome,
      httpStatus: normalizedHttpStatus,
      checksumNote: checksum.normalized,
      excerpt: scrubbedExcerpt.text,
      capturedByAlias: sanitizeActorAlias(capturedByAlias),
      redactedCount: scrubbedExcerpt.redactions.reduce((sum, r) => sum + r.count, 0),
    },
    redactions: scrubbedExcerpt.redactions,
  };
}

export function validateCorrectionDraftInput({
  jurisdictionCode,
  serviceId,
  issueType,
  sourceUrl = '',
  summary,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const errors = [];
  const cleanJurisdiction = sanitizePlainText(jurisdictionCode, { max: 20, multiline: false }).toUpperCase();
  if (!cleanJurisdiction) errors.push('Jurisdiction is required.');

  const cleanService = sanitizePlainText(serviceId, { max: 100, multiline: false });
  if (!cleanService) errors.push('Service selection is required.');

  const allowedTypes = ['stale', 'broken_link', 'conflicting', 'expired', 'missing_source', 'unavailable'];
  if (!allowedTypes.includes(issueType)) {
    errors.push('Select a valid correction issue type.');
  }

  let safeUrl = '';
  if (sourceUrl && String(sourceUrl).trim() !== '') {
    const check = isOfficialHttpsUrl(sourceUrl);
    if (!check.ok) errors.push(check.reason);
    else safeUrl = check.normalizedUrl;
  }

  const scrubbedSummary = scrubSensitiveText(summary, { max: 800 });
  if (!scrubbedSummary.text || scrubbedSummary.text.length < 10) {
    errors.push('Describe the discrepancy or broken link (at least 10 characters).');
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    draft: {
      id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      jurisdictionCode: cleanJurisdiction,
      serviceId: cleanService,
      issueType,
      sourceUrl: safeUrl,
      summary: scrubbedSummary.text,
      createdAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    },
    redactions: scrubbedSummary.redactions,
  };
}

export function createAuditLogEvent({ action, targetId, summary, actorAlias, timestamp }) {
  return {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    action: sanitizePlainText(action, { max: 60, multiline: false }),
    targetId: sanitizePlainText(targetId, { max: 100, multiline: false }),
    summary: scrubSensitiveText(summary, { max: 300, multiline: false }).text,
    actorAlias: sanitizeActorAlias(actorAlias),
    timestamp: sanitizePlainText(timestamp || DEFAULT_REFERENCE_DATE, { max: 40, multiline: false }),
  };
}

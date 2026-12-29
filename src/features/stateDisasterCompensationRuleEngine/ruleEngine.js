/**
 * @file ruleEngine.js
 * @description Jurisdiction matching, effective-date ("as-of") lookup, searchable timeline,
 * version-to-version & jurisdiction/appeal-route comparisons, derived indicators
 * (never determining entitlement), human editorial review workflow, user observation intake,
 * and disclaimer-preserving JSON/CSV evidence bundle exports (#5625).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DISASTER_EVENT_LABELS,
  HEALTH_STATES,
  HEALTH_STATE_LABELS,
  LOSS_CATEGORY_LABELS,
  OPERATIONAL_STATUS_LABELS,
  OUT_OF_SCOPE_NOTICE,
  REVIEW_STATUSES,
  REVIEW_TRIGGERS,
  isValidIsoDate,
  parseTimestampMs,
} from './schemas.js';
import {
  PERMISSIONS,
  assertPermission,
  buildExportMetadata,
  canTransitionReview,
  escapeCsvCell,
  isOfficialGovUrl,
  normalizeRole,
  redactSensitiveText,
  sanitizeExportObject,
} from './privacy.js';
import {
  buildIndex,
  detectActiveConflicts,
  diffRuleVersions,
  evaluateRuleHealth,
} from './ingestion.js';

/**
 * Returns the jurisdiction chain from most specific (district/local) up to Union (central).
 */
export function getJurisdictionAncestry(jurisdictionId, dataset) {
  const index = buildIndex(dataset);
  const chain = [];
  const seen = new Set();
  let current = index.jurisdictions.get(jurisdictionId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.push(current);
    current = current.parentJurisdictionId
      ? index.jurisdictions.get(current.parentJurisdictionId)
      : null;
  }
  return chain;
}

/**
 * Matches rules applicable to a target jurisdiction (exact match first, then parent state, then Union),
 * optional disaster event type, loss category, and effective "as-of" date.
 */
export function matchRulesForJurisdiction(
  dataset,
  {
    jurisdictionId = 'all',
    eventType = 'all',
    lossCategory = 'all',
    healthState = 'all',
    asOfDate = '',
    searchText = '',
    includeFallbackAncestors = true,
    referenceDate = CATALOG_REFERENCE_DATE,
  } = {},
) {
  const index = buildIndex(dataset);
  const conflictsMap = detectActiveConflicts(dataset);
  const ancestryIds =
    jurisdictionId && jurisdictionId !== 'all'
      ? getJurisdictionAncestry(jurisdictionId, dataset).map((j) => j.id)
      : null;
  const query = String(searchText || '').trim().toLowerCase();
  const hasAsOf = isValidIsoDate(asOfDate);
  const asOfMs = hasAsOf ? parseTimestampMs(asOfDate) : NaN;

  const matched = [];
  for (const rule of dataset.ruleVersions || []) {
    let matchScope = 'all';
    if (ancestryIds) {
      const idx = ancestryIds.indexOf(rule.jurisdictionId);
      if (idx === -1) continue;
      if (idx > 0 && !includeFallbackAncestors) continue;
      matchScope = idx === 0 ? 'exact' : `parent_tier_${idx}`;
    }

    if (eventType !== 'all' && !rule.eventTypes.includes(eventType)) continue;
    if (lossCategory !== 'all' && !rule.coveredLossCategories.includes(lossCategory)) continue;

    // Effective period resolution — checks archived versions too if asOfDate is historical!
    let effectiveRule = rule;
    let resolvedFromArchive = false;
    if (hasAsOf) {
      const candidates = [rule, ...(rule.archivedHistory || [])];
      const activeAtDate = candidates.find((candidate) => {
        const ep = index.effectivePeriods.get(candidate.effectivePeriodId);
        if (!ep || !isValidIsoDate(ep.effectiveFrom)) return false;
        const fromMs = parseTimestampMs(ep.effectiveFrom);
        const toMs = ep.effectiveTo && isValidIsoDate(ep.effectiveTo) ? parseTimestampMs(ep.effectiveTo) : Infinity;
        return asOfMs >= fromMs && asOfMs <= toMs;
      });
      if (!activeAtDate) continue;
      effectiveRule = activeAtDate;
      resolvedFromArchive = activeAtDate.id !== rule.id;
    }

    const health = evaluateRuleHealth(rule, dataset, { referenceDate, conflictsMap });
    if (healthState !== 'all' && health.healthState !== healthState) continue;

    const authority = index.authorities.get(effectiveRule.authorityId) || null;
    const jurisdiction = index.jurisdictions.get(effectiveRule.jurisdictionId) || null;
    const programme = index.programmes.get(effectiveRule.programmeId) || null;
    const effectivePeriod = index.effectivePeriods.get(effectiveRule.effectivePeriodId) || null;
    const appealRoute = index.appealRoutes.get(effectiveRule.appealRouteId) || null;
    const status = index.statuses.get(effectiveRule.statusId) || null;
    const documents = (effectiveRule.documentIds || [])
      .map((id) => index.documents.get(id))
      .filter(Boolean);

    if (query) {
      const haystack = [
        effectiveRule.ruleCode,
        effectiveRule.title,
        effectiveRule.normSummary,
        effectiveRule.provenance?.referenceNumber,
        effectiveRule.provenance?.sourceName,
        authority?.name,
        jurisdiction?.name,
        programme?.name,
        ...(effectiveRule.evidenceRequirements || []),
        ...(effectiveRule.formReferences || []),
        ...effectiveRule.coveredLossCategories.map((c) => LOSS_CATEGORY_LABELS[c] || c),
        ...effectiveRule.eventTypes.map((e) => DISASTER_EVENT_LABELS[e] || e),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) continue;
    }

    const derived = computeDerivedSummary(effectiveRule, health, effectivePeriod, appealRoute);

    matched.push({
      rule: effectiveRule,
      latestRule: rule,
      resolvedFromArchive,
      matchScope,
      authority,
      jurisdiction,
      programme,
      effectivePeriod,
      appealRoute,
      status,
      documents,
      health,
      derived,
    });
  }

  // Sort exact jurisdiction matches first, then most recently verified.
  return matched.sort((a, b) => {
    const score = (m) => (m.matchScope === 'exact' ? 0 : m.matchScope === 'all' ? 0 : Number(m.matchScope.split('_')[2]) || 1);
    const diff = score(a) - score(b);
    if (diff !== 0) return diff;
    return String(b.rule.provenance?.publishedAt || '').localeCompare(
      String(a.rule.provenance?.publishedAt || ''),
    );
  });
}

/**
 * Computes strictly non-authoritative derived indicators.
 * Withholds summaries when records are conflicting, unavailable, or missing provenance.
 */
export function computeDerivedSummary(rule, health, effectivePeriod, appealRoute) {
  const withheldStates = new Set([
    HEALTH_STATES.CONFLICTING,
    HEALTH_STATES.UNAVAILABLE,
    HEALTH_STATES.MISSING_PROVENANCE,
  ]);
  const isWithheld = withheldStates.has(health.healthState);
  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    doesNotDetermineEntitlement: true,
    withheldReason: isWithheld ? `withheld_${health.healthState}` : '',
    summaryText: isWithheld
      ? `Derived guidance withheld (${HEALTH_STATE_LABELS[health.healthState]}). Inspect cited official sources directly.`
      : `${rule.coveredLossCategories.length} loss category(ies), ${rule.evidenceRequirements.length} evidence item(s), ${appealRoute?.tiers?.length || 0} review/appeal tier(s). Effective from ${effectivePeriod?.effectiveFrom || 'unspecified'}.`,
    ageDays: health.ageDays,
    overlapWarningCount: (rule.overlapFlags || []).length,
    disclaimer: OUT_OF_SCOPE_NOTICE,
  };
}

/**
 * Builds a chronological searchable timeline combining current and archived versions.
 */
export function buildRuleTimeline(dataset, filters = {}) {
  const matched = matchRulesForJurisdiction(dataset, filters);
  const index = buildIndex(dataset);
  const entries = [];

  for (const item of matched) {
    const series = item.latestRule;
    const allVersions = [...(series.archivedHistory || []), series].sort((a, b) =>
      String(a.provenance?.publishedAt || '').localeCompare(String(b.provenance?.publishedAt || '')),
    );
    allVersions.forEach((ver, idx) => {
      const prev = idx > 0 ? allVersions[idx - 1] : null;
      const ep = index.effectivePeriods.get(ver.effectivePeriodId) || null;
      entries.push({
        id: `${series.logicalSeriesId}::${ver.id}`,
        logicalSeriesId: series.logicalSeriesId,
        ruleCode: ver.ruleCode,
        title: ver.title,
        version: ver.provenance?.documentVersion || 'unversioned',
        isCurrent: ver.id === series.id,
        publishedAt: ver.provenance?.publishedAt || '',
        effectiveFrom: ep?.effectiveFrom || '',
        effectiveTo: ep?.effectiveTo || '',
        lastVerifiedDate: ver.provenance?.lastVerifiedDate || '',
        retrievedAt: ver.provenance?.retrievedAt || '',
        referenceNumber: ver.provenance?.referenceNumber || '',
        sourceUrl: ver.provenance?.sourceUrl || '',
        jurisdictionName: item.jurisdiction?.name || ver.jurisdictionId,
        authorityName: item.authority?.shortName || ver.authorityId,
        healthState: item.health.healthState,
        diffsFromPrevious: prev ? diffRuleVersions(prev, ver) : [],
      });
    });
  }

  return entries.sort((a, b) => {
    const dateCmp = String(b.publishedAt || b.effectiveFrom || '').localeCompare(
      String(a.publishedAt || a.effectiveFrom || ''),
    );
    if (dateCmp !== 0) return dateCmp;
    return String(b.version).localeCompare(String(a.version));
  });
}

/**
 * Compares two specific versions within a rule series (or any two rule_version snapshots).
 */
export function compareRuleVersions(olderVersion, newerVersion, dataset) {
  if (!olderVersion || !newerVersion) {
    return { valid: false, error: 'Select two rule versions to compare.' };
  }
  const index = buildIndex(dataset);
  const setDiff = (arrA = [], arrB = []) => {
    const sA = new Set(arrA);
    const sB = new Set(arrB);
    return {
      added: arrB.filter((x) => !sA.has(x)),
      removed: arrA.filter((x) => !sB.has(x)),
      retained: arrB.filter((x) => sA.has(x)),
    };
  };

  const olderPeriod = index.effectivePeriods.get(olderVersion.effectivePeriodId) || null;
  const newerPeriod = index.effectivePeriods.get(newerVersion.effectivePeriodId) || null;
  const olderRoute = index.appealRoutes.get(olderVersion.appealRouteId) || null;
  const newerRoute = index.appealRoutes.get(newerVersion.appealRouteId) || null;

  return {
    valid: true,
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    doesNotDetermineEntitlement: true,
    leftId: olderVersion.id,
    rightId: newerVersion.id,
    leftVersion: olderVersion.provenance?.documentVersion || '',
    rightVersion: newerVersion.provenance?.documentVersion || '',
    leftRef: olderVersion.provenance?.referenceNumber || '',
    rightRef: newerVersion.provenance?.referenceNumber || '',
    leftEffective: olderPeriod ? `${olderPeriod.effectiveFrom} -> ${olderPeriod.effectiveTo || 'open'}` : 'unspecified',
    rightEffective: newerPeriod ? `${newerPeriod.effectiveFrom} -> ${newerPeriod.effectiveTo || 'open'}` : 'unspecified',
    lossCategories: setDiff(olderVersion.coveredLossCategories, newerVersion.coveredLossCategories),
    evidenceRequirements: setDiff(olderVersion.evidenceRequirements, newerVersion.evidenceRequirements),
    formReferences: setDiff(olderVersion.formReferences, newerVersion.formReferences),
    eventTypes: setDiff(olderVersion.eventTypes, newerVersion.eventTypes),
    appealTierCountChanged: (olderRoute?.tiers?.length || 0) !== (newerRoute?.tiers?.length || 0),
    leftAppealTiers: olderRoute?.tiers || [],
    rightAppealTiers: newerRoute?.tiers || [],
    fieldDiffs: diffRuleVersions(olderVersion, newerVersion),
    disclaimer: OUT_OF_SCOPE_NOTICE,
  };
}

/**
 * Compares appeal routes and rule requirements side-by-side between two jurisdictions.
 */
export function compareJurisdictionAppealRoutes(
  dataset,
  leftJurisdictionId,
  rightJurisdictionId,
  { eventType = 'all', referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const index = buildIndex(dataset);
  const summarizeSide = (jurId) => {
    const jur = index.jurisdictions.get(jurId) || null;
    const items = matchRulesForJurisdiction(dataset, {
      jurisdictionId: jurId,
      eventType,
      includeFallbackAncestors: true,
      referenceDate,
    });
    const exactItems = items.filter((i) => i.matchScope === 'exact');
    const selected = exactItems.length > 0 ? exactItems : items;
    const uniqueRoutes = [];
    const seenRoutes = new Set();
    for (const item of selected) {
      if (item.appealRoute && !seenRoutes.has(item.appealRoute.id)) {
        seenRoutes.add(item.appealRoute.id);
        uniqueRoutes.push(item.appealRoute);
      }
    }
    const lossSet = new Set();
    const evidenceSet = new Set();
    const healthStates = new Set();
    const overlaps = [];
    for (const item of selected) {
      item.rule.coveredLossCategories.forEach((c) => lossSet.add(c));
      item.rule.evidenceRequirements.forEach((e) => evidenceSet.add(e));
      healthStates.add(item.health.healthState);
      (item.rule.overlapFlags || []).forEach((flag) => overlaps.push(flag));
    }
    return {
      jurisdiction: jur,
      matchedRuleCount: selected.length,
      usedParentFallback: exactItems.length === 0 && items.length > 0,
      rules: selected.map((i) => ({
        id: i.rule.id,
        ruleCode: i.rule.ruleCode,
        title: i.rule.title,
        version: i.rule.provenance?.documentVersion || '',
        referenceNumber: i.rule.provenance?.referenceNumber || '',
        sourceUrl: i.rule.provenance?.sourceUrl || '',
        lastVerifiedDate: i.rule.provenance?.lastVerifiedDate || '',
        matchScope: i.matchScope,
        healthState: i.health.healthState,
      })),
      appealRoutes: uniqueRoutes,
      coveredLossCategories: Array.from(lossSet),
      evidenceRequirements: Array.from(evidenceSet),
      healthStates: Array.from(healthStates),
      overlapFlags: overlaps,
    };
  };

  const left = summarizeSide(leftJurisdictionId);
  const right = summarizeSide(rightJurisdictionId);
  const leftLosses = new Set(left.coveredLossCategories);
  const rightLosses = new Set(right.coveredLossCategories);

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    doesNotDetermineEntitlement: true,
    eventType,
    left,
    right,
    sharedLossCategories: left.coveredLossCategories.filter((c) => rightLosses.has(c)),
    onlyInLeftLosses: left.coveredLossCategories.filter((c) => !rightLosses.has(c)),
    onlyInRightLosses: right.coveredLossCategories.filter((c) => !leftLosses.has(c)),
    disclaimer: OUT_OF_SCOPE_NOTICE,
  };
}

/**
 * Adds a strictly separated, privacy-scrubbed user-submitted observation.
 * Automatically queues a human editorial review item (held_sensitive if PII was detected!).
 */
export function submitUserObservation(dataset, rawInput) {
  const summaryCheck = redactSensitiveText(rawInput?.summary || '', { max: 1200 });
  if (!summaryCheck.redactedText || summaryCheck.redactedText.length < 10) {
    throw new Error('Provide a concise factual observation (at least 10 characters).');
  }
  const refCheck = redactSensitiveText(rawInput?.referenceNumber || '', { max: 120 });
  const rawUrl = String(rawInput?.sourceUrl || '').trim();
  const safeUrl = rawUrl ? (isOfficialGovUrl(rawUrl) ? rawUrl : '') : '';
  const urlWarning = rawUrl && !safeUrl ? 'Non-.gov.in/.nic.in or non-HTTPS URL was dropped.' : '';

  const now = new Date().toISOString();
  const obsId = `obs-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const observation = {
    id: obsId,
    dataLayer: DATA_LAYERS.USER_OBSERVATION,
    verifiedOfficial: false,
    jurisdictionId: String(rawInput?.jurisdictionId || 'jur-in'),
    eventType: String(rawInput?.eventType || 'flood'),
    observationKind: String(rawInput?.observationKind || 'form_link_mismatch'),
    referenceNumber: refCheck.redactedText,
    sourceUrl: safeUrl,
    summary: summaryCheck.redactedText,
    hadSensitiveContent: summaryCheck.hadSensitiveContent || refCheck.hadSensitiveContent,
    detectedSensitiveTypes: [
      ...summaryCheck.detected.map((d) => d.id),
      ...refCheck.detected.map((d) => d.id),
    ],
    submittedAt: now,
  };

  const triggerType = observation.hadSensitiveContent
    ? REVIEW_TRIGGERS.SENSITIVE_CONTENT
    : rawInput?.observationKind === 'legal_ambiguity_note'
      ? REVIEW_TRIGGERS.LEGAL_AMBIGUITY
      : REVIEW_TRIGGERS.OBSERVATION_CORRECTION;

  const initialStatus = observation.hadSensitiveContent
    ? REVIEW_STATUSES.HELD_SENSITIVE
    : REVIEW_STATUSES.PENDING_REVIEW;

  const reviewItem = {
    id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    triggerType,
    status: initialStatus,
    subjectRecordId: obsId,
    relatedRecordIds: [],
    jurisdictionId: observation.jurisdictionId,
    summary: observation.hadSensitiveContent
      ? `Sensitive content auto-redacted (${observation.detectedSensitiveTypes.join(', ')}). Review de-identified note before triage.`
      : `User observation submitted: ${observation.summary}`,
    sourceUrl: safeUrl,
    createdAt: now,
    updatedAt: now,
    reviewerRole: '',
    sensitiveRedacted: observation.hadSensitiveContent,
  };

  const auditEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    actorRole: 'public_viewer',
    action: observation.hadSensitiveContent ? 'auto_hold_sensitive' : 'submit_observation',
    reviewItemId: reviewItem.id,
    fromStatus: '',
    toStatus: initialStatus,
    note: observation.hadSensitiveContent
      ? `Auto-redacted sensitive patterns: ${observation.detectedSensitiveTypes.join(', ')}.`
      : 'Queued de-identified observation strictly separated from authority-published records.',
  };

  return {
    observation,
    reviewItem,
    auditEntry,
    urlWarning,
    nextDataset: {
      ...dataset,
      userObservations: [observation, ...(dataset.userObservations || [])],
      reviewQueue: [reviewItem, ...(dataset.reviewQueue || [])],
      auditTrail: [auditEntry, ...(dataset.auditTrail || [])],
    },
  };
}

/**
 * Transitions a human editorial review item with RBAC & audit logging.
 */
export function transitionEditorialReview(dataset, { reviewItemId, toStatus, role, note = '' }) {
  const actorRole = normalizeRole(role);
  assertPermission(actorRole, PERMISSIONS.TRIAGE_REVIEW_ITEM, 'update editorial review item');
  const queue = dataset.reviewQueue || [];
  const item = queue.find((r) => r.id === reviewItemId);
  if (!item) throw new Error(`Editorial review item "${reviewItemId}" not found.`);

  const check = canTransitionReview(item.status, toStatus, actorRole);
  if (!check.allowed) throw new Error(check.reason);

  const scrubbedNote = redactSensitiveText(note || 'Editorial status updated.', { max: 500 });
  const now = new Date().toISOString();
  const updatedItem = {
    ...item,
    status: toStatus,
    reviewerRole: actorRole,
    updatedAt: now,
  };

  const auditEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    actorRole,
    action: `transition_${toStatus}`,
    reviewItemId: item.id,
    fromStatus: item.status,
    toStatus,
    note: scrubbedNote.redactedText,
  };

  return {
    updatedItem,
    auditEntry,
    nextDataset: {
      ...dataset,
      reviewQueue: queue.map((r) => (r.id === reviewItemId ? updatedItem : r)),
      auditTrail: [auditEntry, ...(dataset.auditTrail || [])],
    },
  };
}

/**
 * Builds an exportable JSON evidence bundle preserving provenance, health flags,
 * retention policy, non-determination disclaimer, and strict layer separation.
 */
export function buildJsonEvidenceBundle(
  dataset,
  { filters = {}, includeObservations = false, referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const matched = matchRulesForJurisdiction(dataset, { ...filters, referenceDate });
  const bundle = {
    metadata: buildExportMetadata({
      scopeLabel:
        filters.jurisdictionId && filters.jurisdictionId !== 'all'
          ? `Jurisdiction ${filters.jurisdictionId} | Event ${filters.eventType || 'all'}`
          : 'All jurisdictions and disaster event types',
      includeObservations,
    }),
    officialRecords: matched.map((item) => ({
      dataLayer: DATA_LAYERS.OFFICIAL,
      ruleId: item.rule.id,
      logicalSeriesId: item.rule.logicalSeriesId,
      ruleCode: item.rule.ruleCode,
      title: item.rule.title,
      authority: item.authority?.name || item.rule.authorityId,
      jurisdiction: item.jurisdiction?.name || item.rule.jurisdictionId,
      matchScope: item.matchScope,
      programmeOrFacility: item.programme
        ? `${item.programme.name} (${item.programme.kind})`
        : item.rule.programmeId,
      operationalState:
        OPERATIONAL_STATUS_LABELS[item.status?.operationalState] || item.status?.operationalState || 'Unverified',
      healthState: item.health.healthState,
      healthLabel: HEALTH_STATE_LABELS[item.health.healthState],
      healthReasons: item.health.reasons,
      effectivePeriod: item.effectivePeriod
        ? {
            label: item.effectivePeriod.label,
            effectiveFrom: item.effectivePeriod.effectiveFrom,
            effectiveTo: item.effectivePeriod.effectiveTo || 'open_ended',
            periodKind: item.effectivePeriod.periodKind,
          }
        : null,
      eventTypes: item.rule.eventTypes,
      coveredLossCategories: item.rule.coveredLossCategories,
      evidenceRequirements: item.rule.evidenceRequirements,
      formReferences: item.rule.formReferences,
      normSummary: item.rule.normSummary,
      overlapFlags: item.rule.overlapFlags || [],
      citedDocuments: item.documents.map((doc) => ({
        id: doc.id,
        title: doc.title,
        referenceNumber: doc.referenceNumber,
        sourceUrl: doc.provenance?.sourceUrl || '',
        documentVersion: doc.provenance?.documentVersion || '',
        retrievedAt: doc.provenance?.retrievedAt || '',
        lastVerifiedDate: doc.provenance?.lastVerifiedDate || '',
        checksum: doc.provenance?.checksum || '',
        checksumUnavailableReason: doc.provenance?.checksumUnavailableReason || '',
        retrievalStatus: doc.provenance?.retrievalStatus || '',
      })),
      appealRoute: item.appealRoute
        ? {
            title: item.appealRoute.title,
            tiers: item.appealRoute.tiers,
          }
        : null,
      archivedVersionCount: (item.latestRule.archivedHistory || []).length,
      provenance: item.rule.provenance,
      derivedSummary: item.derived,
    })),
    userObservations: includeObservations
      ? (dataset.userObservations || []).map((obs) => ({
          ...obs,
          dataLayer: DATA_LAYERS.USER_OBSERVATION,
          verifiedOfficial: false,
        }))
      : [],
  };

  return sanitizeExportObject(bundle);
}

/**
 * Builds a formula-injection-safe CSV evidence bundle preserving provenance and disclaimers.
 */
export function buildCsvEvidenceBundle(
  dataset,
  { filters = {}, includeObservations = false, referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const bundle = buildJsonEvidenceBundle(dataset, { filters, includeObservations, referenceDate });
  const headers = [
    'DataLayer',
    'RuleCode',
    'Title',
    'Authority',
    'Jurisdiction',
    'Version',
    'HealthState',
    'OperationalState',
    'EffectiveFrom',
    'EffectiveTo',
    'ReferenceNumber',
    'SourceUrl',
    'RetrievedAt',
    'LastVerifiedDate',
    'ChecksumOrReason',
    'LossCategories',
    'AppealTierCount',
    'ArchivedVersionCount',
    'Disclaimer',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const rec of bundle.officialRecords) {
    rows.push(
      [
        rec.dataLayer,
        rec.ruleCode,
        rec.title,
        rec.authority,
        rec.jurisdiction,
        rec.provenance?.documentVersion || '',
        rec.healthState,
        rec.operationalState,
        rec.effectivePeriod?.effectiveFrom || '',
        rec.effectivePeriod?.effectiveTo || '',
        rec.provenance?.referenceNumber || '',
        rec.provenance?.sourceUrl || '',
        rec.provenance?.retrievedAt || '',
        rec.provenance?.lastVerifiedDate || '',
        rec.provenance?.checksum || rec.provenance?.checksumUnavailableReason || '',
        (rec.coveredLossCategories || []).join('; '),
        rec.appealRoute?.tiers?.length || 0,
        rec.archivedVersionCount,
        OUT_OF_SCOPE_NOTICE,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  if (includeObservations) {
    for (const obs of bundle.userObservations) {
      rows.push(
        [
          DATA_LAYERS.USER_OBSERVATION,
          obs.observationKind,
          obs.summary,
          'Unverified User Note',
          obs.jurisdictionId,
          '',
          'unverified_observation',
          'not_official',
          '',
          '',
          obs.referenceNumber,
          obs.sourceUrl,
          obs.submittedAt,
          '',
          'not_applicable',
          obs.eventType,
          0,
          0,
          OUT_OF_SCOPE_NOTICE,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
  }

  return rows.join('\n');
}

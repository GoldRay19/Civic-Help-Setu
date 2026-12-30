/**
 * @file engine.js
 * @description Pure deterministic comparison, source-freshness, conflict-detection,
 * revision-diff, and unsupported-conclusion-guardrail logic for the State Scheme
 * Eligibility Source Comparison and Change Log (#7898).
 *
 * Reuses:
 *  - computeServiceRuleDiff from src/services/serviceRuleDiffService.js
 *  - safeHttpUrl from src/utils/safeContent.js
 */

import {
  computeServiceRuleDiff,
  RETROACTIVE_LEGAL_EFFECT_SAFEGUARD,
} from '../../services/serviceRuleDiffService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CRITERION_DIMENSIONS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  MAX_SELECTED_SCHEMES,
  MIN_SELECTED_SCHEMES,
  SAFEGUARD_NOTICES,
  isNonEmptyText,
  isOfficialGovUrl,
  isValidIsoDate,
  redactSensitiveText,
  validateSourceRecord,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

export const STATUS_META = Object.freeze({
  verified: { label: 'Verified official source', tone: 'success' },
  stale: { label: 'Outdated / re-check overdue', tone: 'warning' },
  outdated: { label: 'Outdated', tone: 'warning' },
  superseded: { label: 'Superseded (historical)', tone: 'neutral' },
  conflicting: { label: 'Conflicting sources', tone: 'danger' },
  unavailable: { label: 'Source unavailable', tone: 'danger' },
  missing: { label: 'Missing / not stated', tone: 'warning' },
  unverified: { label: 'Unverified', tone: 'warning' },
  invalid_date: { label: 'Invalid date', tone: 'danger' },
});

const UNCONFIRMED_STATUSES = new Set([
  'stale',
  'outdated',
  'conflicting',
  'unavailable',
  'missing',
  'unverified',
  'invalid_date',
]);

/**
 * Whole calendar days from isoStart to isoEnd. Returns null for invalid dates.
 */
export function daysBetweenIso(isoStart, isoEnd) {
  if (!isValidIsoDate(isoStart) || !isValidIsoDate(isoEnd)) return null;
  const start = Date.parse(`${isoStart}T00:00:00Z`);
  const end = Date.parse(`${isoEnd}T00:00:00Z`);
  return Math.floor((end - start) / MS_PER_DAY);
}

/**
 * Evaluates a single source record for link validity, official-domain status,
 * verification freshness, and missing/conflicting/unavailable conditions.
 */
export function evaluateSourceRecord(
  source,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
  } = {},
) {
  const schemaCheck = validateSourceRecord(source);
  const rawUrl = typeof source?.url === 'string' ? source.url.trim() : '';
  const safeUrl = rawUrl ? safeHttpUrl(rawUrl) : '';
  const isOfficial = safeUrl ? isOfficialGovUrl(safeUrl) : false;
  const lastVerifiedAt = isValidIsoDate(source?.lastVerifiedAt)
    ? source.lastVerifiedAt
    : null;
  const daysSinceVerified = lastVerifiedAt
    ? daysBetweenIso(lastVerifiedAt, referenceDate)
    : null;

  const warnings = [];
  let effectiveStatus = source?.status || 'unverified';

  if (!rawUrl || !safeUrl) {
    effectiveStatus = source?.status === 'unavailable' ? 'unavailable' : 'missing';
    warnings.push(
      rawUrl
        ? 'Recorded source URL is invalid or unsafe and has been suppressed.'
        : 'No official source link is recorded for this entry.',
    );
  } else if (!isOfficial) {
    if (effectiveStatus === 'verified') effectiveStatus = 'unverified';
    warnings.push(
      'Link is not an official Indian government domain (.gov.in, .nic.in, or .sansad.in) and is marked unverified.',
    );
  }

  if (source?.lastVerifiedAt && !lastVerifiedAt) {
    effectiveStatus = 'invalid_date';
    warnings.push(
      `Invalid last-verified date "${source.lastVerifiedAt}". Treat freshness as unconfirmed.`,
    );
  } else if (!lastVerifiedAt) {
    if (effectiveStatus === 'verified') effectiveStatus = 'unverified';
    warnings.push('Last-verified date is missing.');
  } else if (daysSinceVerified !== null && daysSinceVerified < 0) {
    effectiveStatus = 'invalid_date';
    warnings.push(
      `Last-verified date (${lastVerifiedAt}) is in the future relative to ${referenceDate}.`,
    );
  } else if (
    daysSinceVerified !== null &&
    daysSinceVerified > staleThresholdDays &&
    effectiveStatus === 'verified'
  ) {
    effectiveStatus = 'stale';
    warnings.push(
      `Source was last verified ${daysSinceVerified} days ago (threshold: ${staleThresholdDays} days). Re-check the official portal.`,
    );
  }

  if (source?.status === 'conflicting') {
    effectiveStatus = 'conflicting';
    warnings.push('Conflicting information recorded across sources for this scheme.');
  }
  if (source?.status === 'superseded') {
    effectiveStatus = 'superseded';
  }
  if (source?.status === 'unavailable') {
    effectiveStatus = 'unavailable';
    warnings.push('Source document is marked unavailable. Do not assume missing details.');
  }
  if (source?.datePrecision === 'month') {
    warnings.push('Revision date is verified at month level only; confirm exact notification day on the official portal.');
  }
  if (!schemaCheck.valid) {
    warnings.push(...schemaCheck.errors);
  }

  return {
    id: source?.id || 'unknown-source',
    title: isNonEmptyText(source?.title) ? source.title.trim() : 'Untitled source',
    authority: isNonEmptyText(source?.authority)
      ? source.authority.trim()
      : 'Authority not recorded',
    jurisdictionLabel: isNonEmptyText(source?.jurisdictionLabel)
      ? source.jurisdictionLabel.trim()
      : 'Jurisdiction not recorded',
    safeUrl: isOfficial ? safeUrl : safeUrl || '',
    displayUrl: safeUrl ? safeUrl : null,
    isOfficial,
    hasUsableLink: Boolean(safeUrl),
    effectiveFrom: isValidIsoDate(source?.effectiveFrom) ? source.effectiveFrom : null,
    datePrecision: source?.datePrecision === 'month' ? 'month' : 'day',
    lastVerifiedAt,
    daysSinceVerified,
    declaredStatus: source?.status || 'unverified',
    effectiveStatus,
    statusMeta: STATUS_META[effectiveStatus] || STATUS_META.unverified,
    locator: isNonEmptyText(source?.locator) ? source.locator.trim() : null,
    note: isNonEmptyText(source?.note) ? source.note.trim() : '',
    warnings,
    needsConfirmation: UNCONFIRMED_STATUSES.has(effectiveStatus) || !isOfficial,
  };
}

/**
 * Normalizes and validates an entire catalog of schemes.
 * Throws only when the catalog itself is fundamentally unusable (not an array).
 */
export function validateCatalog(catalog, options = {}) {
  if (!Array.isArray(catalog)) {
    return {
      ok: false,
      error: 'Scheme catalog is invalid or could not be parsed.',
      schemes: [],
    };
  }
  const seenIds = new Set();
  const validSchemes = [];
  const issues = [];

  for (const raw of catalog) {
    if (!raw || typeof raw !== 'object' || !isNonEmptyText(raw.id) || !isNonEmptyText(raw.name)) {
      issues.push('Skipped a malformed scheme record missing id or name.');
      continue;
    }
    if (seenIds.has(raw.id)) {
      issues.push(`Skipped duplicate scheme id "${raw.id}".`);
      continue;
    }
    seenIds.add(raw.id);

    const sources = Array.isArray(raw.sources)
      ? raw.sources.map((src) => evaluateSourceRecord(src, options))
      : [];

    validSchemes.push({
      ...raw,
      jurisdictionLabel: isNonEmptyText(raw.jurisdictionLabel)
        ? raw.jurisdictionLabel.trim()
        : `${raw.stateName || 'State'} · Jurisdiction unconfirmed`,
      sources,
      sourceMap: new Map(sources.map((src) => [src.id, src])),
      criteria: raw.criteria && typeof raw.criteria === 'object' ? raw.criteria : {},
      conflicts: Array.isArray(raw.conflicts) ? raw.conflicts : [],
      revisions: Array.isArray(raw.revisions) ? raw.revisions : [],
    });
  }

  return {
    ok: validSchemes.length > 0,
    error: validSchemes.length > 0 ? '' : 'No valid scheme records are available to compare.',
    schemes: validSchemes,
    issues,
  };
}

/**
 * Resolves the effective status and linked sources for one criterion cell.
 * Never fabricates missing criteria or links, and propagates conflict/stale/missing flags.
 */
function resolveCriterionCell(scheme, dimension, options) {
  const raw = scheme.criteria?.[dimension.id];
  if (!raw || typeof raw !== 'object') {
    return {
      dimensionId: dimension.id,
      valueText: 'Not stated in recorded source.',
      hasValue: false,
      status: 'missing',
      statusMeta: STATUS_META.missing,
      note: 'Confirm directly with the issuing state department before acting.',
      sources: [],
      hasMissingOfficialSource: true,
      hasConflict: false,
      blocksConclusion: true,
    };
  }

  const linkedIds = Array.isArray(raw.sourceIds) ? raw.sourceIds : [];
  const linkedSources = linkedIds
    .map((id) => scheme.sourceMap.get(id))
    .filter(Boolean);
  const hasOfficialSource = linkedSources.some((src) => src.isOfficial && src.hasUsableLink);
  const hasValue = isNonEmptyText(raw.value);

  const schemeConflicts = scheme.conflicts.filter((c) => c.criterionId === dimension.id);
  const hasConflict = raw.status === 'conflicting' || schemeConflicts.length > 0;

  let status = raw.status && STATUS_META[raw.status] ? raw.status : 'unverified';
  if (!hasValue) {
    status = status === 'unavailable' || status === 'unverified' ? status : 'missing';
  } else if (hasConflict) {
    status = 'conflicting';
  } else if (!hasOfficialSource) {
    status = 'missing';
  } else if (
    status === 'verified' &&
    linkedSources.every((src) => src.effectiveStatus === 'stale' || src.effectiveStatus === 'invalid_date')
  ) {
    status = 'stale';
  } else if (
    status === 'verified' &&
    linkedSources.every((src) => src.effectiveStatus === 'unavailable' || src.effectiveStatus === 'missing')
  ) {
    status = 'unavailable';
  }

  const isFreshVerified =
    hasValue &&
    hasOfficialSource &&
    !hasConflict &&
    status === 'verified' &&
    linkedSources.some(
      (src) =>
        src.isOfficial &&
        src.hasUsableLink &&
        src.effectiveStatus === 'verified' &&
        (src.daysSinceVerified === null || src.daysSinceVerified <= (options.staleThresholdDays ?? DEFAULT_STALE_THRESHOLD_DAYS)),
    );

  return {
    dimensionId: dimension.id,
    valueText: hasValue ? raw.value.trim() : 'Not stated in recorded source.',
    hasValue,
    status,
    statusMeta: STATUS_META[status] || STATUS_META.unverified,
    note: isNonEmptyText(raw.note) ? raw.note.trim() : '',
    sources: linkedSources,
    hasMissingOfficialSource: !hasOfficialSource,
    hasConflict,
    blocksConclusion: !isFreshVerified,
    conflicts: schemeConflicts,
  };
}

/**
 * Builds the chronological change log and deterministic rule diffs for one scheme.
 * Flags equal-date conflicts (two distinct versions sharing an effective date)
 * and uses computeServiceRuleDiff from src/services/serviceRuleDiffService.js.
 */
export function buildSchemeChangeLog(scheme, options = {}) {
  const revisions = Array.isArray(scheme?.revisions) ? scheme.revisions : [];
  const sourceMap =
    scheme?.sourceMap instanceof Map
      ? scheme.sourceMap
      : new Map(
          (Array.isArray(scheme?.sources) ? scheme.sources : []).map((src) => [
            src.id,
            evaluateSourceRecord(src, options),
          ]),
        );

  const invalidEntries = [];
  const valid = [];
  const seenVersionIds = new Set();
  const dateCounts = new Map();

  for (const rev of revisions) {
    if (
      !rev ||
      !isNonEmptyText(rev.versionId) ||
      !isValidIsoDate(rev.effectiveDate) ||
      !Array.isArray(rev.rules) ||
      rev.rules.length === 0 ||
      seenVersionIds.has(rev.versionId)
    ) {
      invalidEntries.push(rev?.versionId || 'invalid-revision');
      continue;
    }
    seenVersionIds.add(rev.versionId);
    dateCounts.set(rev.effectiveDate, (dateCounts.get(rev.effectiveDate) || 0) + 1);

    const linkedSource = sourceMap.get(rev.sourceId) || null;
    valid.push({
      ...rev,
      source: linkedSource,
      hasOfficialSource: Boolean(linkedSource?.isOfficial && linkedSource?.hasUsableLink),
      flags: [],
    });
  }

  valid.sort(
    (a, b) =>
      a.effectiveDate.localeCompare(b.effectiveDate) ||
      a.versionId.localeCompare(b.versionId),
  );

  const equalDateConflicts = [];
  const annotated = valid.map((rev) => {
    const flags = [];
    if (dateCounts.get(rev.effectiveDate) > 1) {
      flags.push('conflicting_effective_date');
      equalDateConflicts.push(rev.effectiveDate);
    }
    if (rev.datePrecision === 'month') flags.push('month_level_date');
    if (rev.status === 'stale' || rev.source?.effectiveStatus === 'stale') flags.push('stale');
    if (rev.status === 'superseded') flags.push('superseded');
    if (!rev.hasOfficialSource) flags.push('missing_source');
    if (
      isValidIsoDate(options.referenceDate || DEFAULT_REFERENCE_DATE) &&
      rev.effectiveDate > (options.referenceDate || DEFAULT_REFERENCE_DATE)
    ) {
      flags.push('future_effective_date');
    }
    return { ...rev, flags };
  });

  const diffs = [];
  for (let i = 1; i < annotated.length; i += 1) {
    const previous = annotated[i - 1];
    const current = annotated[i];
    const sameEffectiveDate = previous.effectiveDate === current.effectiveDate;
    const rawDiff = sameEffectiveDate
      ? null
      : computeServiceRuleDiff(previous, current);

    const changes = rawDiff
      ? [
          ...rawDiff.modified.map((item) => ({
            ruleId: item.ruleId,
            title: item.title,
            changeType: 'MODIFIED',
            before: item.previousValue,
            after: item.currentValue,
            ref: item.officialGazetteRef,
          })),
          ...rawDiff.added.map((item) => ({
            ruleId: item.ruleId,
            title: item.title,
            changeType: 'ADDED',
            before: 'Absent from earlier snapshot',
            after: item.value,
            ref: item.officialGazetteRef || current.officialGazetteRef,
          })),
          ...rawDiff.removed.map((item) => ({
            ruleId: item.ruleId,
            title: item.title,
            changeType: 'REMOVED',
            before: item.value,
            after: 'Absent from later snapshot (does not prove rule ended)',
            ref: item.officialGazetteRef || current.officialGazetteRef,
          })),
          ...rawDiff.unchanged.map((item) => ({
            ruleId: item.ruleId,
            title: item.title,
            changeType: 'UNCHANGED',
            before: item.value,
            after: item.value,
            ref: current.officialGazetteRef,
          })),
        ]
      : [];

    diffs.push({
      id: `${previous.versionId}__to__${current.versionId}`,
      schemeId: scheme.id,
      schemeName: scheme.name,
      jurisdictionLabel: scheme.jurisdictionLabel,
      fromVersion: previous,
      toVersion: current,
      sameEffectiveDateConflict: sameEffectiveDate,
      summary: rawDiff ? rawDiff.summary : { addedCount: 0, removedCount: 0, modifiedCount: 0, unchangedCount: 0 },
      changes,
    });
  }

  return {
    schemeId: scheme.id,
    schemeName: scheme.name,
    jurisdictionLabel: scheme.jurisdictionLabel,
    revisions: annotated,
    diffs,
    equalDateConflicts: [...new Set(equalDateConflicts)],
    invalidEntries,
    safeguard: RETROACTIVE_LEGAL_EFFECT_SAFEGUARD.legalNotice,
  };
}

/**
 * Builds the full comparison matrix across the selected state schemes.
 * Enforces explicit refusal of unsupported eligibility conclusions.
 */
export function buildComparisonMatrix(catalog, selectedIds = [], options = {}) {
  const validated = validateCatalog(catalog, options);
  if (!validated.ok) {
    return {
      ok: false,
      error: validated.error,
      selectedSchemes: [],
      rows: [],
      conflicts: [],
      warnings: [],
      changeLogs: [],
      counts: { missing: 0, stale: 0, conflicting: 0, unavailable: 0, unverified: 0 },
      eligibilityDecisionAllowed: false,
      decisionRefusalReason: validated.error,
    };
  }

  const byId = new Map(validated.schemes.map((scheme) => [scheme.id, scheme]));
  const uniqueSelected = [...new Set(selectedIds)]
    .map((id) => byId.get(id))
    .filter(Boolean)
    .slice(0, MAX_SELECTED_SCHEMES);

  const hasEnough = uniqueSelected.length >= MIN_SELECTED_SCHEMES;

  const rows = CRITERION_DIMENSIONS.map((dimension) => {
    const cells = uniqueSelected.map((scheme) => ({
      schemeId: scheme.id,
      stateCode: scheme.stateCode,
      jurisdictionLabel: scheme.jurisdictionLabel,
      ...resolveCriterionCell(scheme, dimension, options),
    }));

    const distinctValues = new Set(
      cells.filter((cell) => cell.hasValue).map((cell) => cell.valueText.toLowerCase()),
    );

    return {
      dimension,
      cells,
      crossJurisdictionVariation: distinctValues.size > 1,
      hasAnyConflict: cells.some((cell) => cell.hasConflict),
      hasAnyMissingOrUnavailable: cells.some(
        (cell) => cell.status === 'missing' || cell.status === 'unavailable' || cell.hasMissingOfficialSource,
      ),
      hasAnyStaleOrUnverified: cells.some(
        (cell) => cell.status === 'stale' || cell.status === 'unverified' || cell.status === 'invalid_date',
      ),
    };
  });

  const counts = {
    missing: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    unverified: 0,
  };

  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell.status === 'missing') counts.missing += 1;
      if (cell.status === 'stale' || cell.status === 'outdated' || cell.status === 'invalid_date') counts.stale += 1;
      if (cell.status === 'conflicting') counts.conflicting += 1;
      if (cell.status === 'unavailable') counts.unavailable += 1;
      if (cell.status === 'unverified') counts.unverified += 1;
    }
  }

  const conflicts = uniqueSelected.flatMap((scheme) =>
    scheme.conflicts.map((conflict) => ({
      ...conflict,
      schemeId: scheme.id,
      schemeName: scheme.name,
      jurisdictionLabel: scheme.jurisdictionLabel,
    })),
  );

  const changeLogs = uniqueSelected.map((scheme) => buildSchemeChangeLog(scheme, options));
  const equalDateConflictSchemes = changeLogs
    .filter((log) => log.equalDateConflicts.length > 0)
    .map((log) => log.schemeName);

  const warnings = [...validated.issues];
  if (conflicts.length > 0) {
    warnings.push(
      `${conflicts.length} same-jurisdiction source conflict(s) detected. Verify conflicting rules on the official portal before acting.`,
    );
  }
  if (equalDateConflictSchemes.length > 0) {
    warnings.push(
      `Revision date conflict detected in: ${equalDateConflictSchemes.join(', ')}. Confirm the operative order with the issuing authority.`,
    );
  }
  if (counts.missing > 0 || counts.unavailable > 0) {
    warnings.push(
      `${counts.missing + counts.unavailable} criterion cell(s) have missing or unavailable official sources. Missing details are never assumed.`,
    );
  }
  if (counts.stale > 0) {
    warnings.push(
      `${counts.stale} criterion cell(s) rely on stale or invalid verification dates and require re-checking.`,
    );
  }
  if (counts.unverified > 0) {
    warnings.push(
      `${counts.unverified} criterion cell(s) remain unverified against a primary official notice.`,
    );
  }

  const blockingReasons = [];
  if (conflicts.length > 0 || equalDateConflictSchemes.length > 0) blockingReasons.push('conflicting rules');
  if (counts.missing > 0 || counts.unavailable > 0) blockingReasons.push('missing or unavailable sources');
  if (counts.stale > 0) blockingReasons.push('stale verification dates');
  if (counts.unverified > 0) blockingReasons.push('unverified criteria');

  return {
    ok: true,
    error: '',
    hasEnough,
    availableSchemes: validated.schemes,
    selectedSchemes: uniqueSelected,
    rows,
    conflicts,
    changeLogs,
    counts,
    warnings,
    // Invariant: this component NEVER declares an applicant eligible or guaranteed.
    eligibilityDecisionAllowed: false,
    decisionRefusalReason: blockingReasons.length
      ? `No eligibility conclusion can be made: this is an informational source comparison, and selected records include ${blockingReasons.join(', ')}. Only the issuing state authority determines eligibility.`
      : SAFEGUARD_NOTICES.noGuarantee,
    jurisdictionNote: SAFEGUARD_NOTICES.boundary,
  };
}

/**
 * Generates a plain-language, PII-redacted text summary of the active comparison
 * suitable for screen-reader review or offline notes.
 */
export function buildPlainTextComparisonSummary(matrix) {
  if (!matrix || !matrix.ok || !matrix.hasEnough) {
    return 'Select at least 2 state schemes to compare official eligibility sources.';
  }

  const lines = [
    'State Scheme Eligibility Source Comparison (Informational Only)',
    SAFEGUARD_NOTICES.independence,
    SAFEGUARD_NOTICES.boundary,
    '',
    'Selected schemes:',
    ...matrix.selectedSchemes.map((s) => `- ${s.name} (${s.jurisdictionLabel})`),
    '',
    `Conclusion guardrail: ${matrix.decisionRefusalReason}`,
  ];

  if (matrix.warnings.length > 0) {
    lines.push('', 'Warnings:');
    matrix.warnings.forEach((warning) => lines.push(`- ${warning}`));
  }

  lines.push('', 'Comparison summary:');
  for (const row of matrix.rows) {
    lines.push(`[${row.dimension.label}]`);
    for (const cell of row.cells) {
      lines.push(`  - ${cell.jurisdictionLabel}: ${cell.valueText} [${cell.statusMeta.label}]`);
    }
  }

  return redactSensitiveText(lines.join('\n'));
}

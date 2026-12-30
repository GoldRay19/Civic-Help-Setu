/**
 * @file engine.js
 * @description Pure domain logic for the Disaster Relief Camp Registration and
 * Entitlement Status Navigator (#8039).
 *
 * Enforces:
 * - No entitlement determination (always returns `entitlementDetermination: 'not_determined'`).
 * - Automatic 180-day staleness promotion.
 * - Changed / superseded / conflicting rule detection.
 * - Overlapping scheme warnings without deciding eligibility.
 * - Confirmed-by-official-rule documents separated from unconfirmed items.
 * - Privacy-redacted local exports and unsent correction drafts.
 */

import {
  APPLICATION_STAGES,
  DOCUMENT_RULES,
  JURISDICTIONS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  OVERLAPPING_SCHEMES,
  PATHWAYS,
  RULE_CHANGE_NOTICES,
} from './catalog.js';
import { redactUserNote, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate, validateCorrectionInput } from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const MS_PER_DAY = 86_400_000;

function toUtcMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates a source record's effective freshness state against `referenceDate`.
 * Sources marked `verified` older than `staleAfterDays` are promoted to `stale`.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = NAVIGATOR_META.referenceDate,
  staleAfterDays = NAVIGATOR_META.staleAfterDays,
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      ageDays: null,
      reason: 'Source record is missing or unavailable.',
    };
  }
  if (source.freshnessState === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      reason: source.notes || 'Live source feed is not connected.',
    };
  }
  if (source.freshnessState === 'superseded') {
    return {
      status: 'superseded',
      ageDays: null,
      reason: 'Superseded by a newer official portal or notification.',
    };
  }
  if (source.freshnessState === 'conflict') {
    return {
      status: 'conflict',
      ageDays: null,
      reason: 'Official notices differ across authorities; verify locally.',
    };
  }

  const refMs = toUtcMs(referenceDate);
  const verifiedMs = toUtcMs(source.lastVerifiedAt);
  if (refMs === null || verifiedMs === null) {
    return {
      status: 'stale',
      ageDays: null,
      reason: 'Verification date is missing or invalid; re-check official source.',
    };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
  if (ageDays > staleAfterDays || source.freshnessState === 'stale') {
    return {
      status: 'stale',
      ageDays: Math.max(0, ageDays),
      reason: `Last verified ${Math.max(0, ageDays)} days ago (threshold: ${staleAfterDays} days).`,
    };
  }

  return {
    status: 'verified',
    ageDays: Math.max(0, ageDays),
    reason: `Reviewed ${Math.max(0, ageDays)} days before reference date.`,
  };
}

/**
 * Returns changed, superseded, stale, or conflicting rule notices affecting a jurisdiction.
 */
export function detectChangedRules(
  jurisdictionId,
  sources = OFFICIAL_SOURCES,
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((src) => [src.id, src]));
  const explicit = RULE_CHANGE_NOTICES.filter(
    (item) => item.jurisdictionId === jurisdictionId,
  ).map((item) => ({
    ...item,
    oldSource: sourceMap.get(item.oldSourceId) || null,
    newSource: sourceMap.get(item.newSourceId) || null,
  }));

  const dynamicStale = sources
    .filter((src) => src.jurisdictionId === jurisdictionId)
    .map((src) => ({ src, freshness: evaluateSourceFreshness(src, referenceDate) }))
    .filter(({ src, freshness }) => {
      if (freshness.status !== 'stale' && freshness.status !== 'superseded' && freshness.status !== 'conflict') {
        return false;
      }
      return !explicit.some((notice) => notice.oldSourceId === src.id);
    })
    .map(({ src, freshness }) => ({
      id: `dyn-${src.id}-${freshness.status}`,
      jurisdictionId,
      severity: 'warning',
      changeType: freshness.status,
      title: `${src.title}: ${freshness.status}`,
      summary: freshness.reason,
      oldSourceId: src.id,
      newSourceId: src.supersededById || 'src-ndmindia',
      oldSource: src,
      newSource: sourceMap.get(src.supersededById || 'src-ndmindia') || null,
      effectiveNote: 'Confirm the latest published official order before acting.',
    }));

  return [...explicit, ...dynamicStale];
}

/**
 * Detects overlapping scheme or assistance pairs without deciding eligibility.
 */
export function detectOverlappingSchemes(
  selectedPathwayIds = [],
  { includeExternalAid = false, sources = OFFICIAL_SOURCES } = {},
) {
  const active = new Set(selectedPathwayIds);
  if (includeExternalAid) {
    active.add('external_insurance_or_sector');
  }
  const sourceMap = new Map(sources.map((src) => [src.id, src]));

  return OVERLAPPING_SCHEMES.filter((entry) =>
    entry.pathwayIds.every((id) => active.has(id)),
  ).map((entry) => ({
    ...entry,
    source: sourceMap.get(entry.sourceId) || null,
  }));
}

/**
 * Resolves full scoped guidance for the selected jurisdiction and pathways.
 * Guarantees `entitlementDetermination: 'not_determined'` on every return value.
 */
export function resolveNavigatorGuidance({
  jurisdictionId = 'national_baseline',
  pathwayIds = ['camp_registration', 'temporary_assistance'],
  includeExternalAid = false,
  sources = OFFICIAL_SOURCES,
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const sourceMap = new Map(sources.map((src) => [src.id, src]));
  const jurisdictionMap = new Map(JURISDICTIONS.map((item) => [item.id, item]));
  const pathwayMap = new Map(PATHWAYS.map((item) => [item.id, item]));

  const jurisdiction =
    jurisdictionMap.get(jurisdictionId) || jurisdictionMap.get('national_baseline');
  const selectedPathways = pathwayIds
    .map((id) => pathwayMap.get(id))
    .filter(Boolean);

  if (selectedPathways.length === 0) {
    return {
      status: 'empty',
      entitlementDetermination: 'not_determined',
      jurisdiction,
      selectedPathways: [],
      confirmedDocuments: [],
      unconfirmedDocuments: [],
      stages: [],
      overlaps: [],
      ruleChanges: detectChangedRules(jurisdiction.id, sources, referenceDate),
      sources: [],
      appealSources: [],
    };
  }

  const activePathwaySet = new Set(selectedPathways.map((p) => p.id));
  const jurisdictionSources = jurisdiction.sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      safeUrl: safeOfficialUrl(src.sourceUrl),
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const appealSources = jurisdiction.appealSourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      safeUrl: safeOfficialUrl(src.sourceUrl),
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const ruleChanges = detectChangedRules(jurisdiction.id, sources, referenceDate);
  const overlaps = detectOverlappingSchemes(
    selectedPathways.map((p) => p.id),
    { includeExternalAid, sources },
  );

  // Only expose confirmed documents when the rule is confirmed in this catalog and source is not unavailable.
  const canListConfirmed = jurisdiction.documentRuleStatus !== 'unavailable';
  const relevantDocs = DOCUMENT_RULES.filter(
    (doc) =>
      activePathwaySet.has(doc.pathwayId) &&
      doc.applicableJurisdictions.includes(jurisdiction.id),
  ).map((doc) => ({
    ...doc,
    source: sourceMap.get(doc.sourceId) || null,
  }));

  const confirmedDocuments = canListConfirmed
    ? relevantDocs.filter((doc) => doc.confirmationStatus === 'confirmed_by_official_rule')
    : [];
  const unconfirmedDocuments = relevantDocs.filter(
    (doc) => !canListConfirmed || doc.confirmationStatus !== 'confirmed_by_official_rule',
  );

  const stages = APPLICATION_STAGES.filter((stage) =>
    stage.pathwayIds.some((id) => activePathwaySet.has(id)),
  ).map((stage) => ({
    ...stage,
    source: sourceMap.get(stage.sourceId) || null,
  }));

  let status = 'ready';
  if (
    jurisdiction.dataAvailability === 'unavailable' ||
    jurisdictionSources.every((s) => s.freshness.status === 'unavailable')
  ) {
    status = 'unavailable';
  } else if (
    jurisdictionSources.some((s) =>
      ['stale', 'superseded', 'conflict'].includes(s.freshness.status),
    ) ||
    ruleChanges.length > 0
  ) {
    status = 'stale';
  }

  return {
    status,
    entitlementDetermination: 'not_determined',
    jurisdiction,
    selectedPathways,
    confirmedDocuments,
    unconfirmedDocuments,
    stages,
    overlaps,
    ruleChanges,
    sources: jurisdictionSources,
    appealSources,
  };
}

/**
 * Filters official sources for the Sources & Freshness tab.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  filters = {},
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const query = sanitizePlainText(filters.query || '', { max: 120, multiline: false }).toLowerCase();
  const jurisdictionId = filters.jurisdictionId || 'all';
  const freshnessFilter = filters.freshness || 'all';

  return sources
    .map((src) => ({
      ...src,
      safeUrl: safeOfficialUrl(src.sourceUrl),
      freshness: evaluateSourceFreshness(src, referenceDate),
    }))
    .filter((src) => {
      if (jurisdictionId !== 'all' && src.jurisdictionId !== jurisdictionId) return false;
      if (freshnessFilter !== 'all' && src.freshness.status !== freshnessFilter) return false;
      if (!query) return true;
      const haystack = `${src.title} ${src.authority} ${src.jurisdiction} ${src.notes}`.toLowerCase();
      return haystack.includes(query);
    });
}

/**
 * Builds dataset freshness counts for the summary strip.
 */
export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const counts = {
    total: sources.length,
    verified: 0,
    stale: 0,
    superseded: 0,
    conflict: 0,
    unavailable: 0,
  };
  for (const src of sources) {
    const status = evaluateSourceFreshness(src, referenceDate).status;
    if (status === 'verified') counts.verified += 1;
    else if (status === 'stale') counts.stale += 1;
    else if (status === 'superseded') counts.superseded += 1;
    else if (status === 'conflict') counts.conflict += 1;
    else counts.unavailable += 1;
  }
  return counts;
}

/**
 * Generates a privacy-redacted plain-text local summary (never claims entitlement).
 */
export function buildLocalSummaryText(guidance, localNote = '') {
  const safeNote = redactUserNote(localNote, { max: 600, multiline: true });
  const lines = [
    'Disaster Relief Camp Registration and Entitlement Status Navigator (Civic Help Setu)',
    `Notice: ${NAVIGATOR_META.nonDeterminationNotice}`,
    `Reference Date: ${NAVIGATOR_META.referenceDate}`,
    `Jurisdiction: ${guidance.jurisdiction.name}`,
    `Pathways: ${guidance.selectedPathways.map((p) => p.title).join(', ') || 'None selected'}`,
    '',
    'Administering Authority Chain:',
    ...guidance.jurisdiction.authorityChain.map((item) => `- ${item}`),
    '',
    'Confirmed procedural records (from cited rules only):',
    ...(guidance.confirmedDocuments.length
      ? guidance.confirmedDocuments.map((doc) => `- ${doc.title}`)
      : ['- None confirmed in this static catalog — verify with the active official order.']),
    '',
    'Items to verify directly with the competent office:',
    ...(guidance.unconfirmedDocuments.length
      ? guidance.unconfirmedDocuments.map((doc) => `- ${doc.title}`)
      : ['- Check current official notifications for event-specific instructions.']),
    '',
    'Changed / conflicting rule alerts:',
    ...(guidance.ruleChanges.length
      ? guidance.ruleChanges.map((item) => `- ${item.title}: ${item.summary}`)
      : ['- None flagged in this static catalog.']),
    '',
    'Overlapping scheme notices:',
    ...(guidance.overlaps.length
      ? guidance.overlaps.map((item) => `- ${item.title}: ${item.residentAction}`)
      : ['- None flagged for the current selection.']),
    '',
    'Official reference links:',
    ...guidance.sources.map(
      (src) => `- ${src.title} (${src.jurisdiction}, last verified ${src.lastVerifiedAt}): ${src.safeUrl}`,
    ),
  ];
  if (safeNote) {
    lines.push('', 'Private redacted reminder (offline only):', safeNote);
  }
  return lines.join('\n');
}

/**
 * Validates and builds an unsent redacted JSON correction draft.
 */
export function buildCorrectionDraft(input) {
  const validation = validateCorrectionInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }
  const safeUrl = input.officialUrl ? safeOfficialUrl(input.officialUrl) : '';
  return {
    valid: true,
    errors: {},
    draft: {
      issueRef: NAVIGATOR_META.issueRef,
      kind: 'unsent_source_correction_draft',
      submitted: false,
      category: input.category,
      jurisdiction: redactUserNote(input.jurisdiction, { max: 120, multiline: false }),
      officialUrl: safeUrl,
      summary: redactUserNote(input.summary, { max: 800, multiline: true }),
      createdDate: NAVIGATOR_META.referenceDate,
      note:
        'Review locally before filing a public update request against src/features/disasterReliefCampNavigator/catalog.js. Do not include personal data.',
    },
  };
}

/**
 * @file engine.js
 * @description Pure, offline-capable jurisdiction routing, URL/freshness enrichment,
 * transparency alert generation, checklist selection, and search/filter logic
 * for Issue #6916: Groundwater Extraction Permission and Borewell Compliance Guide.
 *
 * Pure ESM with no browser globals.
 */

import {
  CATALOG_METADATA,
  CHECKLIST_GROUPS,
  DECISION_OPTIONS,
  PROCESS_STAGES,
  SOURCE_REGISTRY,
  STATES_CATALOG,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  computeFreshness,
  DEFAULT_REFERENCE_DATE,
  isOfficialAuthorityUrl,
} from './schema.js';

const SOURCE_MAP = new Map(SOURCE_REGISTRY.map((src) => [src.id, src]));

const TIER_LABELS = Object.freeze({
  central: 'Central',
  state: 'State',
  district: 'District',
  local: 'Local Body',
});

/**
 * Enriches a raw catalog record with validated official URL, freshness metadata,
 * and normalized tier label. Invalid URLs are nulled rather than exposed as links.
 */
export function enrichSourceRecord(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) return null;
  const hasValidUrl = Boolean(source.url) && isOfficialAuthorityUrl(source.url);
  const freshness = computeFreshness(
    { lastVerified: source.lastVerified, validTo: source.validTo },
    referenceDate,
  );
  return {
    ...source,
    tierLabel: TIER_LABELS[source.tier] || source.tier,
    officialUrl: hasValidUrl ? source.url : null,
    urlBlockedReason:
      source.url && !hasValidUrl ? 'Non-official or unsafe URL blocked by allow-list' : '',
    freshness,
  };
}

export function getSourceById(sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const raw = SOURCE_MAP.get(sourceId);
  return raw ? enrichSourceRecord(raw, referenceDate) : null;
}

export function getAllEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return SOURCE_REGISTRY.map((src) => enrichSourceRecord(src, referenceDate));
}

export function getAllProcessStageIds() {
  return PROCESS_STAGES.map((stage) => stage.id);
}

export function getAllChecklistItemIds() {
  return CHECKLIST_GROUPS.flatMap((group) => group.items.map((item) => item.id));
}

function findLabel(options, id, fallback = 'Not selected') {
  return options.find((opt) => opt.id === id)?.label || fallback;
}

/**
 * Resolves the 4-tier authority routing plan and transparency alerts
 * (incomplete, conflict, unavailable, outdated, safety, caution).
 */
export function resolveJurisdictionPlan(
  workflow = {},
  { referenceDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const stateCode = workflow.stateCode || '';
  const districtId = workflow.districtId || '';
  const localAreaType = workflow.localAreaType || '';
  const zoneCategory = workflow.zoneCategory || 'unknown';
  const activityType = workflow.activityType || '';
  const extractionScale = workflow.extractionScale || 'unknown';
  const wellStatus = workflow.wellStatus || 'unknown';
  const flags = Array.isArray(workflow.flags) ? workflow.flags : [];

  const stateEntry = STATES_CATALOG.find((st) => st.code === stateCode) || null;
  const districtEntry = stateEntry?.districts?.find((d) => d.id === districtId) || null;

  const isIncomplete = !stateEntry || !districtEntry || !localAreaType || !activityType;
  const alerts = [];

  if (isIncomplete) {
    const missing = [];
    if (!stateEntry) missing.push('state / UT');
    if (!districtEntry) missing.push('district');
    if (!localAreaType) missing.push('local area type');
    if (!activityType) missing.push('activity type');
    alerts.push({
      kind: 'incomplete',
      title: 'Selection incomplete',
      message: `Choose ${missing.join(', ')} to narrow authorities and document checklists accurately. Showing baseline references only.`,
    });
  }

  const centralSource = enrichSourceRecord(
    SOURCE_MAP.get('central-cgwa-bhuneer'),
    referenceDate,
  );
  const stateSource = enrichSourceRecord(
    SOURCE_MAP.get(stateEntry?.stateSourceId || 'central-cgwa-bhuneer'),
    referenceDate,
  );
  const districtSource = enrichSourceRecord(
    SOURCE_MAP.get(districtEntry?.districtSourceId || 'district-generic-collector'),
    referenceDate,
  );
  const localSourceId =
    localAreaType === 'rural_gram_panchayat'
      ? 'local-rural-gram-panchayat'
      : districtEntry?.urbanLocalSourceId || 'local-urban-municipal';
  const localSource = enrichSourceRecord(SOURCE_MAP.get(localSourceId), referenceDate);

  const tierAssignments = [
    centralSource && { ...centralSource, slotKey: 'central', tierLabel: 'Central' },
    stateSource && {
      ...stateSource,
      slotKey: 'state',
      tierLabel: stateSource.tier === 'central' ? 'State (Central fallback)' : 'State',
    },
    districtSource && { ...districtSource, slotKey: 'district', tierLabel: 'District' },
    localSource && { ...localSource, slotKey: 'local', tierLabel: 'Local Body' },
  ].filter(Boolean);

  // Surface urgent open-borewell safety guidance
  if (activityType === 'open_abandoned_borewell_safety' || flags.includes('open_unsafe_borewell')) {
    alerts.push({
      kind: 'safety',
      title: 'Immediate open-borewell safety hazard',
      message:
        'Do NOT approach, enter, or attempt to cap an unsafe/open borewell yourself. Keep people away and call 112 immediately, then inform the District Collector / local body.',
    });
  }

  // Surface conflicting notifications / overlapping regimes
  if (
    stateEntry?.hasOverlapConflict ||
    flags.includes('conflicting_local_notice') ||
    tierAssignments.some((s) => s.hasConflict)
  ) {
    alerts.push({
      kind: 'conflict',
      title: 'Overlapping / conflicting rules require verification',
      message:
        stateEntry?.hasOverlapConflict
          ? `${stateEntry.name} has overlapping CGWA Bhu-Neer and state (${stateSource?.authorityName}) roles. Confirm which authority handles your exact activity before applying.`
          : 'A local notice conflict or amended central notification (S.O. 3289(E) / S.O. 1509(E)) applies. Compare both official texts before relying on an exemption.',
    });
  }

  // Surface unavailable official online sources
  const unavailableSources = tierAssignments.filter(
    (src) => src.availability === 'unavailable' || !src.officialUrl,
  );
  if (unavailableSources.length > 0) {
    alerts.push({
      kind: 'unavailable',
      title: 'Official online circular unavailable for one or more tiers',
      message: `No verified online URL is cataloged for: ${unavailableSources.map((s) => `${s.tierLabel} (${s.authorityName})`).join('; ')}. Do NOT assume exemption — verify directly with the office.`,
    });
  }

  // Surface outdated/unverified verification dates
  const outdatedSources = tierAssignments.filter((src) => src.freshness?.isOutdated);
  if (outdatedSources.length > 0) {
    alerts.push({
      kind: 'outdated',
      title: 'Outdated or unverified source dates detected',
      message: `Re-verify current rules for: ${outdatedSources.map((s) => `${s.tierLabel} (${s.freshness.label})`).join('; ')}.`,
    });
  }

  // Surface cautious guidance for unknown zones, buffers, or uncataloged states
  if (
    zoneCategory === 'unknown' ||
    flags.includes('uncertain_zone_map') ||
    flags.includes('wetland_or_coastal_buffer') ||
    stateEntry?.code === 'OTHER' ||
    flags.includes('notified_area')
  ) {
    alerts.push({
      kind: 'caution',
      title: 'Boundary, notified-area, or buffer verification needed',
      message:
        'Because your state, zone map, notified status, or wetland/coastal buffer requires confirmation, avoid assuming domestic exemption or drilling before written verification.',
    });
  }

  // Always include concise non-binding routing note
  let summaryNote =
    'Confirm current requirements on the linked official portal before drilling or filing.';
  if (activityType === 'open_abandoned_borewell_safety' || flags.includes('open_unsafe_borewell')) {
    summaryNote =
      'Safety first: call 112 for immediate public-safety response. Civic Help Setu is not an emergency dispatch system.';
  } else if (stateCode === 'DL') {
    summaryNote =
      'NCT of Delhi enforces strict urban borewell controls; prior written clearance is typically required even for domestic requests.';
  } else if (
    activityType === 'industrial_infrastructure_mining' ||
    activityType === 'commercial_bulk_supply' ||
    extractionScale === 'large_or_bulk'
  ) {
    summaryNote =
      'Commercial, bulk, industrial, and mining extraction typically requires prior formal NOC, metering, and compliance reporting.';
  } else if (
    wellStatus === 'existing_unregistered' ||
    wellStatus === 'renewal_due'
  ) {
    summaryNote =
      'Existing unregistered or renewal-due borewells should check official regularization and renewal windows promptly.';
  } else if (zoneCategory === 'over_exploited' || zoneCategory === 'notified_restricted') {
    summaryNote =
      'Over-exploited / notified areas impose stricter screening, mandatory RWH, and potential bans on new non-exempt borewells.';
  }

  return {
    ruleVersion: CATALOG_METADATA.ruleVersion,
    referenceDate,
    isIncomplete,
    jurisdictionLabel: stateEntry
      ? `${stateEntry.name}${districtEntry ? ` — ${districtEntry.name}` : ''}`
      : 'Incomplete jurisdiction selection',
    regimeType: stateEntry?.regimeType || 'Not resolved',
    localAreaLabel: findLabel(DECISION_OPTIONS.localAreaTypes, localAreaType),
    zoneLabel: findLabel(DECISION_OPTIONS.zoneCategories, zoneCategory),
    activityLabel: findLabel(DECISION_OPTIONS.activityTypes, activityType),
    extractionScaleLabel: findLabel(DECISION_OPTIONS.extractionScales, extractionScale),
    wellStatusLabel: findLabel(DECISION_OPTIONS.wellStatuses, wellStatus),
    districtNote: districtEntry?.note || '',
    summaryNote,
    tierAssignments,
    pairedCentralSources: [
      enrichSourceRecord(SOURCE_MAP.get('central-cgwa-so-3289'), referenceDate),
      enrichSourceRecord(SOURCE_MAP.get('central-cgwa-so-1509'), referenceDate),
    ].filter(Boolean),
    alerts,
    stages: PROCESS_STAGES.map((stage) => ({
      ...stage,
      source: getSourceById(stage.sourceId, referenceDate),
    })),
  };
}

/**
 * Selects document checklist groups applicable to the user's current selections,
 * enriched with point-of-use source metadata.
 */
export function getApplicableChecklistGroups(
  workflow = {},
  { referenceDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const localAreaType = workflow.localAreaType || '';
  const activityType = workflow.activityType || '';
  const extractionScale = workflow.extractionScale || '';
  const flags = Array.isArray(workflow.flags) ? workflow.flags : [];

  const isUrban =
    localAreaType === 'urban_municipal' ||
    localAreaType === 'peri_urban' ||
    localAreaType === 'cantonment_or_special';
  const isRural = localAreaType === 'rural_gram_panchayat';
  const isNonDomesticOrBulk =
    localAreaType === 'industrial_estate' ||
    activityType === 'commercial_bulk_supply' ||
    activityType === 'industrial_infrastructure_mining' ||
    activityType === 'noc_renewal_or_expansion' ||
    activityType === 'meter_telemetry_rwh_compliance' ||
    extractionScale === 'apartment_rwa_society' ||
    extractionScale === 'medium_or_commercial' ||
    extractionScale === 'large_or_bulk';
  const isDrillingOrSafety =
    activityType === 'domestic_new_borewell' ||
    activityType === 'drilling_rig_verification' ||
    activityType === 'open_abandoned_borewell_safety' ||
    flags.includes('open_unsafe_borewell');

  return CHECKLIST_GROUPS.filter((group) => {
    if (group.applicability === 'all') return true;
    if (group.applicability === 'urban') return isUrban;
    if (group.applicability === 'rural') return isRural;
    if (group.applicability === 'non_domestic_or_bulk') return isNonDomesticOrBulk;
    if (group.applicability === 'drilling_or_safety') return isDrillingOrSafety;
    return false;
  }).map((group) => {
    const source = getSourceById(group.sourceId, referenceDate);
    return {
      ...group,
      source,
      sourceAuthority: source?.authorityName || 'Verify locally',
      ruleVersion: source?.ruleVersion || 'Confirm current notice',
    };
  });
}

/**
 * Filters the enriched source registry by text query, governance tier, freshness, and availability.
 */
export function filterSources(
  query = '',
  { tier = 'all', freshness = 'all', availability = 'all', referenceDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return getAllEnrichedSources(referenceDate).filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all' && src.freshness.status !== freshness) return false;
    if (availability !== 'all' && src.availability !== availability) return false;
    if (!q) return true;
    const haystack = [
      src.title,
      src.authorityName,
      src.applicableGeography,
      src.ruleVersion,
      src.notes,
      src.dataGapNote,
      src.stateCodes?.join(' ') || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Filters status explanations by text query.
 */
export function filterStatuses(query = '', referenceDate = DEFAULT_REFERENCE_DATE) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return STATUS_EXPLANATIONS.filter((st) => {
    if (!q) return true;
    return `${st.code} ${st.meaning} ${st.nextAction}`.toLowerCase().includes(q);
  }).map((st) => ({
    ...st,
    source: getSourceById(st.sourceId, referenceDate),
  }));
}

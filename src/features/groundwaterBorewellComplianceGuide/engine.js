/**
 * @file engine.js
 * @description Pure jurisdiction-routing, provenance-enrichment, transparency-alert,
 * checklist, status, and source-filtering engine for Issue #6896.
 *
 * Non-determination invariant: Never predicts legality, domestic exemption, NOC eligibility,
 * fees, penalties, or approval outcomes. Surfaces incomplete, conflicting, unavailable, and
 * outdated information explicitly at point of use.
 */

import {
  DOCUMENT_GROUPS,
  ESCALATION_PATHS,
  OPTION_LABELS,
  PROCESS_STAGES,
  SOURCE_REGISTRY,
  STATES_CATALOG,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIERS,
  computeFreshness,
  isOfficialAuthorityUrl,
} from './schema.js';

const TIER_LABELS = Object.freeze({
  central: 'Central',
  state: 'State / UT',
  district: 'District',
  local: 'Local Body',
});

/**
 * Enriches a catalog source record with verified URL safety check, freshness status,
 * and explicit transparency flags (incomplete / unavailable / outdated / conflicting).
 */
export function enrichSourceRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') return null;

  const hasRawUrl = typeof record.url === 'string' && record.url.trim().length > 0;
  const urlValid = hasRawUrl && isOfficialAuthorityUrl(record.url);
  const safeUrl = urlValid ? record.url.trim() : null;
  const urlRejected = hasRawUrl && !urlValid;

  const freshness = computeFreshness(
    { lastVerified: record.lastVerified, validTo: record.validTo },
    referenceDate,
  );

  const missingFields = [];
  if (!safeUrl) missingFields.push('official source URL');
  if (!record.lastVerified) missingFields.push('last-verified date');
  if (!record.effectiveDate) missingFields.push('effective date');
  if (!record.ruleVersion || record.ruleVersion === 'Not verified') {
    missingFields.push('rule/notice version');
  }

  return {
    ...record,
    tierLabel: TIER_LABELS[record.tier] || 'Public Authority',
    officialUrl: safeUrl,
    urlRejected,
    urlStatusMessage: urlRejected
      ? 'Source URL withheld because it did not pass HTTPS .gov.in / .nic.in verification.'
      : safeUrl
        ? ''
        : 'Official URL unavailable in this catalog — verify directly with the issuing authority.',
    freshness,
    isUnavailable: record.availability === 'unavailable' || !safeUrl,
    isIncomplete: missingFields.length > 0 || record.availability === 'partial',
    isOutdated: freshness.isOutdated,
    missingFields,
  };
}

/**
 * Returns a Map of enriched source records keyed by ID.
 */
export function buildSourceMap(
  records = SOURCE_REGISTRY,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const map = new Map();
  if (!Array.isArray(records)) return map;
  records.forEach((raw) => {
    const enriched = enrichSourceRecord(raw, referenceDate);
    if (enriched && enriched.id) {
      map.set(enriched.id, enriched);
    }
  });
  return map;
}

/**
 * Resolves a complete, transparent, non-determinative routing plan across
 * Central, State, District, and Local-Body governance tiers.
 */
export function resolveGroundwaterWorkflow(
  workflow = {},
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    states = STATES_CATALOG,
    sources = SOURCE_REGISTRY,
  } = {},
) {
  const sourceMap = buildSourceMap(sources, referenceDate);
  const alerts = [];
  const addAlert = (kind, code, title, message, sourceIds = []) => {
    alerts.push({ kind, code, title, message, sourceIds });
  };

  const stateEntry = Array.isArray(states)
    ? states.find((entry) => entry.code === workflow.stateCode) || null
    : null;
  const districtEntry =
    stateEntry && Array.isArray(stateEntry.districts)
      ? stateEntry.districts.find((d) => d.id === workflow.districtId) || null
      : null;

  const localAreaType = workflow.localAreaType || 'urban_municipal';
  const activityType = workflow.activityType || 'domestic_existing_check';
  const extractionScale = workflow.extractionScale || 'unknown';
  const wellStatus = workflow.wellStatus || 'unknown';
  const flags = Array.isArray(workflow.flags) ? workflow.flags : [];

  const effectiveZone = workflow.zoneCategory || districtEntry?.defaultZone || 'unknown';
  const isEmergencySafety =
    activityType === 'abandoned_borewell_safety' || flags.includes('open_unsafe_borewell');

  // --- Transparency alerts for incomplete inputs ---
  if (!stateEntry) {
    addAlert(
      'incomplete',
      'missing_state',
      'State / UT selection missing',
      'Select a State or Union Territory to inspect state, district, and local-body variations. Only national CGWA fallback sources are shown until selected.',
      ['central-cgwa-bhuneer'],
    );
  } else if (!districtEntry) {
    addAlert(
      'incomplete',
      'missing_district',
      'District not selected',
      `State-level rules for ${stateEntry.name} are shown below, but district and local-body offices cannot be matched until you select a district.`,
      [stateEntry.stateSourceId],
    );
  }

  if (effectiveZone === 'unknown' || flags.includes('missing_map_certainty')) {
    addAlert(
      'incomplete',
      'unknown_zone',
      'Assessment zone category is unconfirmed',
      'Do not assume a Safe category or domestic exemption. Check your exact block/taluk on CGWB and the state authority portal before making any drilling or fee decisions.',
      ['central-cgwb-assessment'],
    );
  }

  if (extractionScale === 'unknown' || wellStatus === 'unknown') {
    addAlert(
      'incomplete',
      'unknown_scale_or_status',
      'Extraction scale or well status incomplete',
      'Thresholds for exemptions, telemetry meters, and renewals depend on exact daily volume, end-use, and whether the borewell already exists. Treat all checklist items as items to verify.',
      ['central-cgwa-so-1509'],
    );
  }

  // --- Resolve all 4 governance tiers ---
  const centralPrimaryId =
    activityType === 'drilling_rig_verification'
      ? 'central-cgwb-assessment'
      : 'central-cgwa-bhuneer';
  const centralSource = sourceMap.get(centralPrimaryId) || null;
  const cgwaBase = sourceMap.get('central-cgwa-so-3289') || null;
  const cgwaAmendment = sourceMap.get('central-cgwa-so-1509') || null;
  const stateSource = stateEntry ? sourceMap.get(stateEntry.stateSourceId) || null : null;
  const districtSource = districtEntry
    ? sourceMap.get(districtEntry.districtSourceId) || sourceMap.get('district-generic-collector')
    : sourceMap.get('district-generic-collector');

  let localSourceId;
  if (districtEntry) {
    localSourceId =
      localAreaType === 'rural_gram_panchayat'
        ? districtEntry.ruralLocalSourceId
        : districtEntry.urbanLocalSourceId;
  } else {
    localSourceId =
      localAreaType === 'rural_gram_panchayat'
        ? 'local-rural-gram-panchayat'
        : 'local-mh-urban-municipal';
  }
  const localSource = sourceMap.get(localSourceId) || null;

  const isBulkOrIndustrial =
    activityType === 'industrial_infrastructure_mining' ||
    activityType === 'commercial_bulk_supply' ||
    extractionScale === 'large_or_bulk' ||
    extractionScale === 'medium_or_commercial';

  const stateManagesDirectly = ['KA', 'UP', 'DL', 'PB', 'GA', 'TN'].includes(stateEntry?.code);

  let primaryTier = 'central';
  let routingRationale;

  if (isEmergencySafety) {
    primaryTier = 'district';
    routingRationale =
      'Open, uncapped, or collapsing borewells are an immediate life-safety hazard. Call 112 and notify the District Collectorate / local municipal or Panchayat control room immediately — do not wait for online portal guidance.';
    addAlert(
      'emergency',
      'open_borewell_hazard',
      'Immediate safety hazard — call 112',
      'Civic Help Setu is NOT an emergency dispatch system. Keep people away from the borewell opening and contact emergency services (112) and district authorities right away.',
      ['district-generic-collector'],
    );
  } else if (stateEntry?.code === 'MH') {
    primaryTier = isBulkOrIndustrial ? 'central' : 'state';
    routingRationale =
      'Maharashtra uses a hybrid pathway: industrial, infrastructure, mining, and regulated bulk extraction commonly file on CGWA Bhu-Neer, while state watershed and drinking-water source oversight involves GSDA and district offices.';
  } else if (stateManagesDirectly) {
    primaryTier = 'state';
    routingRationale = `${stateEntry.name} operates a state-level regulatory framework (${stateEntry.regimeType}). Start with the state authority portal and verify district/local-body conditions alongside it.`;
  } else {
    primaryTier = 'central';
    routingRationale = stateEntry
      ? `${stateEntry.name} currently routes to the national CGWA Bhu-Neer fallback in this catalog. Confirm whether newer state or district circulars supersede central filing steps.`
      : 'No state selected — displaying the national CGWA framework as a baseline reference only.';
  }

  const tierMap = {
    central: centralSource,
    state: stateSource,
    district: districtSource,
    local: localSource,
  };

  const tierRoles = {
    central: isBulkOrIndustrial
      ? 'Primary NOC / notification framework for CGWA-regulated industrial, infrastructure, mining & bulk extraction.'
      : 'National technical assessment baseline (CGWB) and fallback portal (CGWA Bhu-Neer) where state acts do not cover the case.',
    state: stateEntry
      ? `State statutory/policy layer (${stateEntry.regimeType}) governing state permissions, rig registration, and notifications.`
      : 'Select a State/UT to view the state authority layer.',
    district:
      'District screening/advisory committee, notified-area verification, inspections, enforcement, and open-borewell safety coordination.',
    local:
      localAreaType === 'rural_gram_panchayat'
        ? 'Gram Panchayat / VWSC drinking-water source buffer checks and local community resolutions.'
        : localAreaType === 'industrial_estate'
          ? 'Industrial estate / development authority water-allocation rules — verify separately from municipal bylaws.'
          : 'Municipal corporation / water board piped-water availability, local bylaws, and rainwater-harvesting norms.',
  };

  const tierAssignments = GOVERNANCE_TIERS.map((tier) => {
    const src = tierMap[tier];
    return {
      tier,
      tierLabel: TIER_LABELS[tier],
      isPrimary: tier === primaryTier,
      roleSummary: tierRoles[tier],
      sourceId: src?.id || null,
      authorityName: src?.authorityName || `Unmapped ${TIER_LABELS[tier]} authority`,
      title: src?.title || 'Official record unavailable in catalog',
      officialUrl: src?.officialUrl || null,
      urlRejected: Boolean(src?.urlRejected),
      urlStatusMessage:
        src?.urlStatusMessage ||
        'No verified record is cataloged for this tier yet — verify directly at the local office.',
      applicableGeography: src?.applicableGeography || (stateEntry ? stateEntry.name : 'Not selected'),
      lastVerified: src?.lastVerified || null,
      effectiveDate: src?.effectiveDate || null,
      validTo: src?.validTo || null,
      ruleVersion: src?.ruleVersion || 'Not published',
      freshness: src?.freshness || computeFreshness({}, referenceDate),
      availability: src?.availability || 'unavailable',
      hasConflict: Boolean(src?.hasConflict),
      conflictSummary: src?.conflictSummary || '',
      dataGapNote: src?.dataGapNote || '',
      isUnavailable: !src || src.isUnavailable,
      isOutdated: Boolean(src?.isOutdated),
    };
  });

  // --- Conflict transparency alerts ---
  const conflictPairs = [];
  if (
    stateEntry?.code === 'MH' ||
    primaryTier === 'central' ||
    isBulkOrIndustrial ||
    activityType === 'noc_renewal_or_expansion' ||
    activityType === 'telemetry_meter_rwh_compliance'
  ) {
    if (cgwaBase && cgwaAmendment) {
      conflictPairs.push({
        id: 'pair-cgwa-2020-2023',
        title: 'Base CGWA Guidelines vs. 2023 Amendment',
        message:
          'S.O. 3289(E) (2020-09-24) and Amendment S.O. 1509(E) (2023-03-29) must be read together with active Bhu-Neer circulars. Relying on only the 2020 PDF can miss amended exemptions, residential housing rules, bulk tanker norms, or water-audit duties.',
        sources: [cgwaBase, cgwaAmendment],
      });
    }
  }
  if (stateSource?.hasConflict && stateSource.pairedSourceId) {
    const paired = sourceMap.get(stateSource.pairedSourceId);
    if (paired) {
      conflictPairs.push({
        id: `pair-${stateSource.id}-${paired.id}`,
        title: `Dual-authority overlap: ${stateSource.tierLabel} vs. ${paired.tierLabel}`,
        message: stateSource.conflictSummary,
        sources: [stateSource, paired],
      });
    }
  }
  if (flags.includes('conflicting_local_notice')) {
    addAlert(
      'conflict',
      'user_reported_local_conflict',
      'Local notice conflict flagged',
      'You indicated a local notice appears to conflict with state or central rules. Do not treat the more lenient wording as an automatic exemption — request written confirmation from the issuing authority citing both circular numbers.',
      [stateSource?.id, centralSource?.id].filter(Boolean),
    );
  }
  if (conflictPairs.length > 0) {
    addAlert(
      'conflict',
      'rule_version_overlap',
      `${conflictPairs.length} conflicting / overlapping rule source${conflictPairs.length > 1 ? 's' : ''} to cross-check`,
      'Multiple valid notices or overlapping authorities apply to this scenario. Compare both cited versions side by side below before taking action.',
      conflictPairs.flatMap((pair) => pair.sources.map((s) => s.id)),
    );
  }

  // --- Special geographic flags ---
  if (flags.includes('wetland_or_coastal_buffer')) {
    addAlert(
      'conflict',
      'buffer_overlap',
      'Wetland / floodplain / coastal restriction check required',
      'Areas near notified wetlands, river floodplains, or Coastal Regulation Zones (CRZ) may carry separate environmental clearances beyond groundwater rules. Verify with your State Wetland / Coastal Authority.',
      ['central-cgwb-assessment'],
    );
  }

  if (flags.includes('notified_area') || effectiveZone === 'notified_restricted' || effectiveZone === 'over_exploited') {
    addAlert(
      'caution',
      'restricted_or_over_exploited',
      'Heightened regulatory scrutiny zone',
      'Notified, restricted, or over-exploited assessment units typically require prior written permission, rig registration checks, or strict metering/RWH compliance. Confirm active restrictions directly with the authority.',
      [stateSource?.id || centralSource?.id].filter(Boolean),
    );
  }

  // --- Outdated & unavailable alerts from resolved tiers ---
  tierAssignments.forEach((tierItem) => {
    if (tierItem.isOutdated) {
      addAlert(
        'outdated',
        `outdated_${tierItem.tier}`,
        `${tierItem.tierLabel} source needs re-verification (${tierItem.freshness.label})`,
        `${tierItem.authorityName}: last verified ${tierItem.lastVerified || 'unknown date'}. Check the live official portal or gazette for newer circulars.`,
        tierItem.sourceId ? [tierItem.sourceId] : [],
      );
    } else if (tierItem.freshness.status === 'aging') {
      addAlert(
        'outdated',
        `aging_${tierItem.tier}`,
        `${tierItem.tierLabel} source is aging (${tierItem.freshness.label})`,
        `${tierItem.authorityName} was last verified more than 90 days ago. Double-check for portal or rule updates.`,
        tierItem.sourceId ? [tierItem.sourceId] : [],
      );
    }
    if (tierItem.isUnavailable) {
      addAlert(
        'unavailable',
        `unavailable_${tierItem.tier}`,
        `${tierItem.tierLabel} digital source unavailable`,
        tierItem.dataGapNote || tierItem.urlStatusMessage,
        tierItem.sourceId ? [tierItem.sourceId] : [],
      );
    }
  });

  // --- Enriched process stages ---
  const stages = PROCESS_STAGES.map((stage) => ({
    ...stage,
    source: sourceMap.get(stage.sourceId) || null,
  }));

  const primaryAssignment =
    tierAssignments.find((item) => item.isPrimary) || tierAssignments[0];

  return {
    stateEntry,
    districtEntry,
    jurisdictionLabel: stateEntry
      ? `${stateEntry.name}${districtEntry ? ` · ${districtEntry.name}` : ' · District not selected'}`
      : 'Jurisdiction incomplete',
    localAreaLabel: OPTION_LABELS.localAreaType[localAreaType] || 'Not specified',
    zoneLabel: OPTION_LABELS.zoneCategory[effectiveZone] || 'Unknown',
    activityLabel: OPTION_LABELS.activityType[activityType] || 'Not specified',
    scaleLabel: OPTION_LABELS.extractionScale[extractionScale] || 'Unknown',
    wellStatusLabel: OPTION_LABELS.wellStatus[wellStatus] || 'Unknown',
    isEmergencySafety,
    primaryTier,
    primaryAssignment,
    tierAssignments,
    conflictPairs,
    alerts,
    stages,
    summaryNote: routingRationale,
    districtNote: districtEntry?.note || '',
  };
}

/**
 * Returns applicable document preparation groups enriched with point-of-use source metadata.
 */
export function getApplicableChecklistGroups(
  workflow = {},
  { referenceDate = DEFAULT_REFERENCE_DATE, sources = SOURCE_REGISTRY } = {},
) {
  const sourceMap = buildSourceMap(sources, referenceDate);
  const localAreaType = workflow.localAreaType || 'urban_municipal';
  const activityType = workflow.activityType || 'domestic_existing_check';
  const extractionScale = workflow.extractionScale || 'unknown';
  const wellStatus = workflow.wellStatus || 'unknown';

  const isRural = localAreaType === 'rural_gram_panchayat';
  const isRegulated =
    activityType === 'industrial_infrastructure_mining' ||
    activityType === 'commercial_bulk_supply' ||
    activityType === 'noc_renewal_or_expansion' ||
    extractionScale === 'large_or_bulk' ||
    extractionScale === 'medium_or_commercial';
  const isDrilling =
    wellStatus === 'new_borewell' ||
    activityType === 'domestic_new_borewell' ||
    activityType === 'drilling_rig_verification';
  const isRenewal =
    wellStatus === 'renewal_due' || activityType === 'noc_renewal_or_expansion';
  const isCompliance =
    activityType === 'telemetry_meter_rwh_compliance' || isRegulated || isRenewal;

  return DOCUMENT_GROUPS.map((group) => {
    const src = sourceMap.get(group.sourceId) || null;
    const items = group.items.filter((item) => {
      switch (item.appliesTo) {
        case 'urban':
          return !isRural;
        case 'rural':
          return isRural;
        case 'regulated':
          return isRegulated;
        case 'drilling':
          return isDrilling || wellStatus === 'unknown';
        case 'renewal':
          return isRenewal;
        case 'compliance':
          return isCompliance;
        case 'safety':
          return true;
        default:
          return true;
      }
    });
    return {
      ...group,
      source: src,
      sourceAuthority: src?.authorityName || 'Public Authority',
      ruleVersion: src?.ruleVersion || 'Verify current circular',
      items,
    };
  }).filter((group) => group.items.length > 0);
}

/**
 * Collects every valid checklist item ID from catalog definitions.
 */
export function getAllChecklistItemIds() {
  return DOCUMENT_GROUPS.flatMap((group) => group.items.map((item) => item.id));
}

/**
 * Collects every valid process stage ID from catalog definitions.
 */
export function getAllProcessStageIds() {
  return PROCESS_STAGES.map((stage) => stage.id);
}

/**
 * Filters enriched source records by text query, governance tier, state code, and freshness status.
 */
export function filterSourceRegistry(
  { query = '', tier = 'all', stateCode = 'all', freshness = 'all' } = {},
  { referenceDate = DEFAULT_REFERENCE_DATE, sources = SOURCE_REGISTRY } = {},
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return sources
    .map((raw) => enrichSourceRecord(raw, referenceDate))
    .filter(Boolean)
    .filter((entry) => {
      if (tier !== 'all' && entry.tier !== tier) return false;
      if (
        stateCode !== 'all' &&
        !entry.stateCodes.includes('ALL') &&
        !entry.stateCodes.includes(stateCode)
      ) {
        return false;
      }
      if (freshness !== 'all') {
        if (freshness === 'issues') {
          const hasIssue =
            entry.isOutdated || entry.isUnavailable || entry.hasConflict || entry.isIncomplete;
          if (!hasIssue) return false;
        } else if (freshness === 'conflict') {
          if (!entry.hasConflict) return false;
        } else if (freshness === 'unavailable') {
          if (!entry.isUnavailable) return false;
        } else if (entry.freshness.status !== freshness) {
          return false;
        }
      }
      if (normalizedQuery) {
        const haystack = [
          entry.authorityName,
          entry.title,
          entry.applicableGeography,
          entry.ruleVersion,
          entry.notes,
          entry.dataGapNote,
          entry.conflictSummary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
}

/**
 * Filters status explanations enriched with their point-of-use source metadata.
 */
export function filterStatusExplanations(
  { query = '', group = 'all' } = {},
  { referenceDate = DEFAULT_REFERENCE_DATE, sources = SOURCE_REGISTRY } = {},
) {
  const sourceMap = buildSourceMap(sources, referenceDate);
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return STATUS_EXPLANATIONS.filter((item) => {
    if (group !== 'all' && item.group !== group) return false;
    if (normalizedQuery) {
      const hay = `${item.label} ${item.group} ${item.meaning} ${item.nextStep}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  }).map((item) => ({
    ...item,
    source: sourceMap.get(item.sourceId) || null,
  }));
}

/**
 * Enriches safe escalation ladders with their point-of-use source metadata.
 */
export function getEnrichedEscalationPaths({
  referenceDate = DEFAULT_REFERENCE_DATE,
  sources = SOURCE_REGISTRY,
} = {}) {
  const sourceMap = buildSourceMap(sources, referenceDate);
  return ESCALATION_PATHS.map((entry) => ({
    ...entry,
    source: sourceMap.get(entry.sourceId) || null,
  }));
}

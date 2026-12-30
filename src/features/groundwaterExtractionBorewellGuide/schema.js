/**
 * @file schema.js
 * @description Domain constants, strict official HTTPS `.gov.in`/`.nic.in` URL checks,
 * source-freshness calculations, and 16 KB offline draft schema validation for
 * Issue #6916: Groundwater Extraction Permission and Borewell Compliance Guide.
 *
 * Pure ESM with no browser globals so it runs cleanly in Node, SSR, and browsers.
 */

export const SCHEMA_VERSION = 1;
export const MAX_DRAFT_BYTES = 16384; // 16 KB safety cap for offline JSON draft import
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);
export const GOVERNANCE_TIERS = Object.freeze(['central', 'state', 'district', 'local']);

export const FRESHNESS_AGING_DAYS = 90;
export const FRESHNESS_STALE_DAYS = 180;

export const LOCAL_AREA_TYPES = Object.freeze([
  'urban_municipal',
  'peri_urban',
  'rural_gram_panchayat',
  'industrial_estate',
  'cantonment_or_special',
]);

export const ZONE_CATEGORIES = Object.freeze([
  'safe',
  'semi_critical',
  'critical',
  'over_exploited',
  'notified_restricted',
  'saline',
  'unknown',
]);

export const ACTIVITY_TYPES = Object.freeze([
  'domestic_existing_check',
  'domestic_new_borewell',
  'agricultural_irrigation',
  'commercial_bulk_supply',
  'industrial_infrastructure_mining',
  'noc_renewal_or_expansion',
  'drilling_rig_verification',
  'meter_telemetry_rwh_compliance',
  'open_abandoned_borewell_safety',
]);

export const EXTRACTION_SCALES = Object.freeze([
  'single_household_low',
  'apartment_rwa_society',
  'medium_or_commercial',
  'large_or_bulk',
  'unknown',
]);

export const WELL_STATUSES = Object.freeze([
  'proposed_new',
  'existing_unregistered',
  'existing_registered',
  'renewal_due',
  'unknown',
]);

export const CONTEXT_FLAGS = Object.freeze([
  'notified_area',
  'wetland_or_coastal_buffer',
  'conflicting_local_notice',
  'uncertain_zone_map',
  'open_unsafe_borewell',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'outdated_rule',
  'broken_official_url',
  'conflicting_notice',
  'missing_local_body',
  'wrong_authority',
  'accessibility_issue',
]);

export const SOURCE_AVAILABILITY = Object.freeze([
  'available',
  'partial',
  'unavailable',
  'conflict_review',
]);

export const DEFAULT_WORKFLOW = Object.freeze({
  stateCode: 'KA',
  districtId: 'ka-bengaluru-urban',
  localAreaType: 'urban_municipal',
  zoneCategory: 'over_exploited',
  activityType: 'domestic_new_borewell',
  extractionScale: 'single_household_low',
  wellStatus: 'proposed_new',
  flags: Object.freeze([]),
});

export const DEFAULT_GUIDE_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  sourceRuleVersion: '2026.12.1',
  workflow: DEFAULT_WORKFLOW,
  currentStageId: 'stage_jurisdiction_check',
  checkedItemIds: Object.freeze([]),
  caseLabel: '',
  privateNote: '',
  localPersistenceEnabled: false,
  correctionDrafts: Object.freeze([]),
  updatedAt: null,
});

/**
 * Validates strictly that a URL uses HTTPS on an Indian government host
 * (`.gov.in` or `.nic.in`), rejecting credentials, whitespace, and lookalikes.
 */
export function isOfficialAuthorityUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host.includes('..')) return false;
    return ALLOWED_OFFICIAL_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

/**
 * Strict YYYY-MM-DD parser returning UTC midnight milliseconds; rejects calendar rollovers.
 */
export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/**
 * Classifies freshness relative to `referenceDate`:
 * 'verified' | 'aging' | 'stale' | 'expired' | 'unverified'
 */
export function computeFreshness(
  { lastVerified = null, validTo = null } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const refMs = parseIsoDate(referenceDate) ?? parseIsoDate(DEFAULT_REFERENCE_DATE);
  const validToMs = validTo ? parseIsoDate(validTo) : null;
  const verifiedMs = lastVerified ? parseIsoDate(lastVerified) : null;

  if (validToMs !== null && validToMs < refMs) {
    return {
      status: 'expired',
      ageDays: verifiedMs !== null ? Math.max(0, Math.floor((refMs - verifiedMs) / 86400000)) : null,
      label: 'Expired notice',
      isOutdated: true,
    };
  }

  if (verifiedMs === null) {
    return {
      status: 'unverified',
      ageDays: null,
      label: 'Date unverified',
      isOutdated: true,
    };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / 86400000);
  if (ageDays < 0) {
    return {
      status: 'unverified',
      ageDays: null,
      label: 'Future date — verify',
      isOutdated: true,
    };
  }

  if (ageDays > FRESHNESS_STALE_DAYS) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays}d since check)`,
      isOutdated: true,
    };
  }

  if (ageDays > FRESHNESS_AGING_DAYS) {
    return {
      status: 'aging',
      ageDays,
      label: `Aging (${ageDays}d since check)`,
      isOutdated: false,
    };
  }

  return {
    status: 'verified',
    ageDays,
    label: `Verified (${ageDays}d ago)`,
    isOutdated: false,
  };
}

/**
 * Counts freshness categories across an array of source records.
 */
export function summarizeFreshness(sources = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = { verified: 0, aging: 0, stale: 0, expired: 0, unverified: 0 };
  for (const src of sources) {
    const info = computeFreshness(src, referenceDate);
    counts[info.status] = (counts[info.status] || 0) + 1;
  }
  return counts;
}

/**
 * Strictly validates an imported offline JSON draft (max 16 KB, allow-listed fields).
 * Resets completed checklist items and current stage whenever `sourceRuleVersion` changed.
 */
export function validateDraftImport(
  rawText,
  { currentRuleVersion, validItemIds, validStageIds } = {},
) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Draft file is empty.' };
  }

  const byteLength =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(rawText).length
      : rawText.length;

  if (byteLength > MAX_DRAFT_BYTES) {
    return {
      ok: false,
      error: `Draft exceeds the ${MAX_DRAFT_BYTES / 1024} KB safety limit.`,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Draft file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Draft must be a JSON object.' };
  }

  if (parsed.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported draft schema version (${String(parsed.schemaVersion)}). Expected ${SCHEMA_VERSION}.`,
    };
  }

  const rawWorkflow =
    parsed.workflow && typeof parsed.workflow === 'object' && !Array.isArray(parsed.workflow)
      ? parsed.workflow
      : {};

  const flags = Array.isArray(rawWorkflow.flags)
    ? [...new Set(rawWorkflow.flags.filter((f) => CONTEXT_FLAGS.includes(f)))]
    : [];

  const workflow = {
    stateCode: typeof rawWorkflow.stateCode === 'string' ? rawWorkflow.stateCode.slice(0, 8) : '',
    districtId: typeof rawWorkflow.districtId === 'string' ? rawWorkflow.districtId.slice(0, 64) : '',
    localAreaType: LOCAL_AREA_TYPES.includes(rawWorkflow.localAreaType)
      ? rawWorkflow.localAreaType
      : 'urban_municipal',
    zoneCategory: ZONE_CATEGORIES.includes(rawWorkflow.zoneCategory)
      ? rawWorkflow.zoneCategory
      : 'unknown',
    activityType: ACTIVITY_TYPES.includes(rawWorkflow.activityType)
      ? rawWorkflow.activityType
      : 'domestic_existing_check',
    extractionScale: EXTRACTION_SCALES.includes(rawWorkflow.extractionScale)
      ? rawWorkflow.extractionScale
      : 'unknown',
    wellStatus: WELL_STATUSES.includes(rawWorkflow.wellStatus)
      ? rawWorkflow.wellStatus
      : 'unknown',
    flags,
  };

  const ruleVersionChanged =
    Boolean(currentRuleVersion) && parsed.sourceRuleVersion !== currentRuleVersion;

  const stageSet = validStageIds ? new Set(validStageIds) : null;
  const stageCandidate =
    typeof parsed.currentStageId === 'string'
      ? parsed.currentStageId
      : 'stage_jurisdiction_check';
  const currentStageId = ruleVersionChanged
    ? 'stage_jurisdiction_check'
    : !stageSet || stageSet.has(stageCandidate)
      ? stageCandidate
      : 'stage_jurisdiction_check';

  const itemSet = validItemIds ? new Set(validItemIds) : null;
  const checkedItemIds = ruleVersionChanged
    ? []
    : Array.isArray(parsed.checkedItemIds)
      ? [
          ...new Set(
            parsed.checkedItemIds.filter(
              (id) => typeof id === 'string' && (!itemSet || itemSet.has(id)),
            ),
          ),
        ]
      : [];

  return {
    ok: true,
    ruleVersionChanged,
    draft: {
      schemaVersion: SCHEMA_VERSION,
      sourceRuleVersion: currentRuleVersion || String(parsed.sourceRuleVersion || 'unknown'),
      workflow,
      currentStageId,
      checkedItemIds,
      caseLabel: typeof parsed.caseLabel === 'string' ? parsed.caseLabel : '',
      privateNote: typeof parsed.privateNote === 'string' ? parsed.privateNote : '',
      updatedAt: null,
    },
  };
}

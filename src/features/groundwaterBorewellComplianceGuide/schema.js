/**
 * @file schema.js
 * @description Domain constants, official-URL validation, source-freshness evaluation,
 * and strict draft/correction schema validation for Issue #6896:
 * Groundwater Extraction Permission and Borewell Compliance Guide.
 *
 * Pure ESM with no browser-only globals so all checks work identically in Node, SSR, and browsers.
 */

export const SCHEMA_VERSION = 1;
export const MAX_DRAFT_BYTES = 16384; // 16 KB cap for offline JSON draft import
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
  'telemetry_meter_rwh_compliance',
  'abandoned_borewell_safety',
]);

export const EXTRACTION_SCALES = Object.freeze([
  'single_household_low',
  'apartment_rwa_society',
  'medium_or_commercial',
  'large_or_bulk',
  'unknown',
]);

export const WELL_STATUSES = Object.freeze([
  'new_borewell',
  'existing_unregistered',
  'existing_registered',
  'renewal_due',
  'unknown',
]);

export const SPECIAL_CONTEXT_FLAGS = Object.freeze([
  'notified_area',
  'wetland_or_coastal_buffer',
  'conflicting_local_notice',
  'missing_map_certainty',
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

export const DEFAULT_WORKFLOW_INPUT = Object.freeze({
  stateCode: 'KA',
  districtId: 'ka-bengaluru-urban',
  localAreaType: 'urban_municipal',
  zoneCategory: 'over_exploited',
  activityType: 'domestic_new_borewell',
  extractionScale: 'single_household_low',
  wellStatus: 'new_borewell',
  flags: Object.freeze([]),
});

export const DEFAULT_DRAFT_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  sourceRuleVersion: '2026.12.1',
  workflow: DEFAULT_WORKFLOW_INPUT,
  currentStageId: 'stage_verify_jurisdiction',
  checkedItemIds: Object.freeze([]),
  caseLabel: '',
  privateNote: '',
  localPersistenceEnabled: false,
  correctionDrafts: Object.freeze([]),
  updatedAt: null,
});

/**
 * Strictly validates that a URL points to an HTTPS Indian government domain (.gov.in or .nic.in)
 * without embedded credentials, script schemes, or lookalike suffixes (e.g. evil-gov.in).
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
 * Parses a strict YYYY-MM-DD calendar date into UTC midnight ms, rejecting rolled-over dates.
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
 * Evaluates source freshness relative to `referenceDate`.
 * Statuses: 'verified' | 'aging' | 'stale' | 'expired' | 'unverified'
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
 * Returns the overall freshness summary for an array of source records.
 */
export function summarizeFreshness(sources = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = { verified: 0, aging: 0, stale: 0, expired: 0, unverified: 0 };
  sources.forEach((src) => {
    const info = computeFreshness(src, referenceDate);
    counts[info.status] = (counts[info.status] || 0) + 1;
  });
  return counts;
}

/**
 * Strictly validates an imported draft object without trusting prototype keys or oversized text.
 * If the imported draft's `sourceRuleVersion` differs from `currentRuleVersion`, completed checklist
 * items and workflow stage are automatically reset to force re-verification against updated rules.
 */
export function validateDraftImport(rawText, { currentRuleVersion, validItemIds, validStageIds } = {}) {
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

  const allowedWorkflow = parsed.workflow && typeof parsed.workflow === 'object' ? parsed.workflow : {};
  const sanitizedFlags = Array.isArray(allowedWorkflow.flags)
    ? [...new Set(allowedWorkflow.flags.filter((flag) => SPECIAL_CONTEXT_FLAGS.includes(flag)))]
    : [];

  const workflow = {
    stateCode: typeof allowedWorkflow.stateCode === 'string' ? allowedWorkflow.stateCode.slice(0, 8) : '',
    districtId: typeof allowedWorkflow.districtId === 'string' ? allowedWorkflow.districtId.slice(0, 64) : '',
    localAreaType: LOCAL_AREA_TYPES.includes(allowedWorkflow.localAreaType)
      ? allowedWorkflow.localAreaType
      : 'urban_municipal',
    zoneCategory: ZONE_CATEGORIES.includes(allowedWorkflow.zoneCategory)
      ? allowedWorkflow.zoneCategory
      : 'unknown',
    activityType: ACTIVITY_TYPES.includes(allowedWorkflow.activityType)
      ? allowedWorkflow.activityType
      : 'domestic_existing_check',
    extractionScale: EXTRACTION_SCALES.includes(allowedWorkflow.extractionScale)
      ? allowedWorkflow.extractionScale
      : 'unknown',
    wellStatus: WELL_STATUSES.includes(allowedWorkflow.wellStatus)
      ? allowedWorkflow.wellStatus
      : 'unknown',
    flags: sanitizedFlags,
  };

  const ruleVersionChanged =
    Boolean(currentRuleVersion) && parsed.sourceRuleVersion !== currentRuleVersion;

  const allowedStageSet = validStageIds ? new Set(validStageIds) : null;
  const stageCandidate = typeof parsed.currentStageId === 'string' ? parsed.currentStageId : 'stage_verify_jurisdiction';
  const currentStageId = ruleVersionChanged
    ? 'stage_verify_jurisdiction'
    : !allowedStageSet || allowedStageSet.has(stageCandidate)
      ? stageCandidate
      : 'stage_verify_jurisdiction';

  const allowedItemSet = validItemIds ? new Set(validItemIds) : null;
  const checkedItemIds = ruleVersionChanged
    ? []
    : Array.isArray(parsed.checkedItemIds)
      ? [
          ...new Set(
            parsed.checkedItemIds.filter(
              (id) => typeof id === 'string' && (!allowedItemSet || allowedItemSet.has(id)),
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

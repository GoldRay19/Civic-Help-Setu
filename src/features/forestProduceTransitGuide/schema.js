/**
 * @file schema.js
 * @description Domain schemas, strict official HTTPS host allowlist, ISO calendar
 * date parser, and boundary validators for the Public Forest Produce Transit Pass
 * and Community Collection Rights Guide (#6452).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;
export const MAX_LOCAL_DRAFTS = 25;
export const MAX_QUANTITY_VALUE = 1_000_000;

export const NON_OFFICIAL_DISCLAIMER =
  'Independent informational guide: Civic Help Setu is NOT affiliated with MoEF&CC, MoTA, NTPS, TRIFED, any State Forest Department, or any Gram Sabha. It does NOT submit transit pass applications, generate QR passes or NOCs, or verify legal or technical eligibility.';

export const NON_UNIFORMITY_SAFEGUARD =
  'Rules vary sharply by produce species, land/right origin, state notifications, and transport type: Non-forest bamboo, private agroforestry timber, nationalized Minor Forest Produce (such as Tendu/Kendu leaves), head-load village disposal under FRA Rule 2(1)(d), and Protected Area zones do NOT share identical exemptions or transit authorities.';

export const PRIVACY_NOTICE =
  'Privacy safeguard: Do NOT enter personal names, Aadhaar, PAN, Voter ID, phone numbers, emails, vehicle registration numbers, compartment/beat/khasra numbers, or exact GPS coordinates. File uploads are disabled so original patta, CFR, and transit receipts stay offline.';

export const PRODUCE_CATEGORIES = Object.freeze([
  'mfp_non_nationalized',
  'mfp_nationalized_tendu',
  'bamboo_private',
  'bamboo_forest_cfr',
  'timber_agroforestry',
  'timber_forest_salvage',
  'medicinal_biodiversity',
]);

export const ORIGIN_TENURES = Object.freeze([
  'cfr_gram_sabha',
  'ifr_patta_land',
  'pesa_scheduled_area',
  'private_revenue_land',
  'reserved_protected_forest',
  'van_panchayat_jfm',
]);

export const MOVEMENT_SCOPES = Object.freeze([
  'collection_only',
  'headload_local_sale',
  'intra_district_vehicle',
  'inter_district_state',
]);

export const DISTRICT_TIERS = Object.freeze([
  'fifth_schedule_pesa',
  'non_scheduled_fringe',
  'eco_sensitive_buffer',
  'revenue_agroforestry_belt',
]);

export const DEPARTMENT_TRACKS = Object.freeze([
  'forest_department',
  'gram_sabha_tribal',
  'panchayat_pesa',
  'coop_federation_bmc',
]);

export const SERVICE_VARIATIONS = Object.freeze([
  'ntps_online',
  'state_forest_portal',
  'gram_sabha_frc',
  'range_dfo_counter',
]);

export const SOURCE_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'unavailable',
  'incomplete',
  'superseded',
]);

export const SOURCE_TIERS = Object.freeze([
  'central_statute',
  'national_portal',
  'state_forest_rules',
  'state_tribal_pesa',
  'state_coop_msp',
  'district_grievance',
]);

export const QUANTITY_UNITS = Object.freeze([
  'kg',
  'quintal',
  'metric_ton',
  'headload_bundles',
  'culms_poles',
  'cubic_meters',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'broken_link',
  'outdated_rule',
  'conflicting_authority',
  'wrong_exemption_note',
  'unavailable_portal',
  'accessibility_issue',
  'other',
]);

export const UI_STATES = Object.freeze([
  'ready',
  'loading',
  'empty',
  'error',
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'ntps.nic.in',
  'parivesh.nic.in',
  'moef.gov.in',
  'tribal.nic.in',
  'tribal.gov.in',
  'forestrights.tribal.gov.in',
  'trifed.tribal.gov.in',
  'panchayat.gov.in',
  'indiacode.gov.in',
  'indiacode.nic.in',
  'nalsa.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'services.india.gov.in',
  'forest.mponline.gov.in',
  'tribal.mp.gov.in',
  'mahaforest.gov.in',
  'tribal.maharashtra.gov.in',
  'stsc.odisha.gov.in',
  'forest.odisha.gov.in',
  'cgstate.gov.in',
  'forest.cg.gov.in',
  'tribal.cg.gov.in',
  'forest.jharkhand.gov.in',
  'jharkhand.gov.in',
  'aranya.gov.in',
  'keralaforest.gov.in',
  'kerala.gov.in',
  'forests.gujarat.gov.in',
  'forest.uk.gov.in',
  'hpforest.gov.in',
  'forests.tn.gov.in',
  'forests.telangana.gov.in',
  'telangana.gov.in',
]);

// eslint-disable-next-line no-control-regex -- rejecting control characters is intentional
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f]/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates an ISO calendar date (`YYYY-MM-DD`).
 * Rejects impossible calendar dates such as `2026-02-29` or `2026-04-31`.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isOneOf(value, allowedList) {
  return typeof value === 'string' && allowedList.includes(value);
}

/**
 * Returns true if hostname matches an allowed official Indian government host
 * (exact match or valid subdomain; rejects lookalikes such as `ntps.nic.in.evil.com`).
 */
export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string' || !hostname.trim()) return false;
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host || host.includes('..')) return false;
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}

/**
 * Validates that a URL is HTTPS, has no embedded credentials or control chars,
 * uses standard port 443, and targets an allowlisted official government domain.
 * Returns normalized URL string or null.
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) return null;
  const safe = safeHttpUrl(trimmed);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;
    if (!isAllowedOfficialHost(parsed.hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Validates a complete official source record in catalog.js.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction scope.');
  }
  if (!isOneOf(source.sourceTier, SOURCE_TIERS)) {
    errors.push('Invalid sourceTier.');
  }
  if (!isOneOf(source.dataStatus, SOURCE_DATA_STATUSES)) {
    errors.push('Invalid dataStatus.');
  }
  if (source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be null or a valid YYYY-MM-DD calendar date.');
  }
  if (source.dataStatus !== 'unavailable') {
    if (!validateOfficialUrl(source.sourceUrl)) {
      errors.push('Non-unavailable sources must provide an allowlisted HTTPS official URL.');
    }
  } else if (source.sourceUrl && !validateOfficialUrl(source.sourceUrl)) {
    errors.push('If provided on an unavailable entry, sourceUrl must still be a safe allowlisted HTTPS URL.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates route/guide selection parameters.
 */
export function validateRouteSelection(selection = {}, validStateIds = new Set()) {
  const raw = selection && typeof selection === 'object' ? selection : {};
  const errors = [];

  if (validStateIds.size > 0 && !validStateIds.has(raw.stateId)) {
    errors.push({ field: 'stateId', message: 'Select a supported State/UT or Generic Fallback.' });
  }
  if (!isOneOf(raw.produceCategory, PRODUCE_CATEGORIES)) {
    errors.push({ field: 'produceCategory', message: 'Select a valid forest produce category.' });
  }
  if (!isOneOf(raw.originTenure, ORIGIN_TENURES)) {
    errors.push({ field: 'originTenure', message: 'Select a valid land or rights origin.' });
  }
  if (!isOneOf(raw.movementScope, MOVEMENT_SCOPES)) {
    errors.push({ field: 'movementScope', message: 'Select a valid collection or transit scope.' });
  }
  if (!isOneOf(raw.districtTier, DISTRICT_TIERS)) {
    errors.push({ field: 'districtTier', message: 'Select a valid district/area tier.' });
  }
  if (!isOneOf(raw.departmentTrack, DEPARTMENT_TRACKS)) {
    errors.push({ field: 'departmentTrack', message: 'Select a valid department/governance track.' });
  }
  if (!isOneOf(raw.serviceVariation, SERVICE_VARIATIONS)) {
    errors.push({ field: 'serviceVariation', message: 'Select a valid service delivery channel.' });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates optional user-entered produce quantity for preparation notes.
 */
export function validateQuantityInput(rawValue, unit = 'quintal') {
  if (!isOneOf(unit, QUANTITY_UNITS)) {
    return { valid: false, numeric: null, error: 'Select a recognized measurement unit.' };
  }
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, numeric: null, error: null };
  }
  const str = String(rawValue).trim();
  if (!str) return { valid: true, numeric: null, error: null };
  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0) {
    return {
      valid: false,
      numeric: null,
      error: 'Quantity must be a positive number greater than 0 (or leave blank).',
    };
  }
  if (num > MAX_QUANTITY_VALUE) {
    return {
      valid: false,
      numeric: null,
      error: `Quantity cannot exceed ${MAX_QUANTITY_VALUE.toLocaleString('en-IN')} ${unit}.`,
    };
  }
  return { valid: true, numeric: Number(num.toFixed(2)), error: null };
}

/**
 * Validates a local transit preparation log entry before masking and storage.
 */
export function validateTransitPrepDraft(input = {}, validStateIds = new Set()) {
  const raw = input && typeof input === 'object' ? input : {};
  const errors = [];

  const shortLabel = typeof raw.shortLabel === 'string' ? raw.shortLabel.trim() : '';
  if (shortLabel.length < 3 || shortLabel.length > 120) {
    errors.push({
      field: 'shortLabel',
      message: 'Enter a short preparation label between 3 and 120 characters (avoid personal names).',
    });
  }

  const routeCheck = validateRouteSelection(raw, validStateIds);
  errors.push(...routeCheck.errors);

  const plannedDate = typeof raw.plannedDate === 'string' ? raw.plannedDate.trim() : '';
  if (plannedDate && !isValidIsoDate(plannedDate)) {
    errors.push({
      field: 'plannedDate',
      message: 'Planned collection/transit date must be a valid YYYY-MM-DD calendar date.',
    });
  }

  const quantityCheck = validateQuantityInput(raw.quantityValue, raw.quantityUnit || 'quintal');
  if (!quantityCheck.valid) {
    errors.push({ field: 'quantityValue', message: quantityCheck.error });
  }

  const districtHint = typeof raw.districtHint === 'string' ? raw.districtHint.trim() : '';
  if (districtHint.length > 80) {
    errors.push({
      field: 'districtHint',
      message: 'District or forest division label must be 80 characters or fewer.',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    quantityNumeric: quantityCheck.numeric,
  };
}

/**
 * Validates an offline source-correction report draft.
 */
export function validateCorrectionDraft(input = {}) {
  const raw = input && typeof input === 'object' ? input : {};
  const errors = [];

  if (!isOneOf(raw.category, CORRECTION_CATEGORIES)) {
    errors.push({ field: 'category', message: 'Select a valid correction issue type.' });
  }

  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  if (description.length < 15 || description.length > 1200) {
    errors.push({
      field: 'description',
      message: 'Describe the rule or link discrepancy in 15 to 1200 characters.',
    });
  }

  const replacementUrl = typeof raw.replacementUrl === 'string' ? raw.replacementUrl.trim() : '';
  if (replacementUrl && !validateOfficialUrl(replacementUrl)) {
    errors.push({
      field: 'replacementUrl',
      message: 'Replacement URL must use HTTPS and belong to an allowlisted official government domain.',
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Schema constants and validators for the Public Handpump & Rural Drinking
 * Water Asset Repair Tracker (#7812).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_ASSET_TYPES = Object.freeze([
  'handpump_mark_ii',
  'handpump_mark_iii',
  'solar_pump_standpost',
  'piped_jjm_standpost',
  'community_borewell',
  'school_anganwadi_tap',
]);

export const ALLOWED_ASSET_STATUSES = Object.freeze([
  'functional',
  'degraded_needs_repair',
  'non_functional',
  'unsafe_structural',
  'suspected_contamination',
  'decommissioned',
  'unknown',
]);

export const ALLOWED_OWNERSHIP_CERTAINTY = Object.freeze([
  'confirmed',
  'shared_overlap',
  'disputed',
  'unverified',
]);

export const ALLOWED_REPORT_CONDITIONS = Object.freeze([
  'unsafe',
  'non_functional',
  'contaminated',
]);

export const ALLOWED_LOCATION_PRECISION = Object.freeze([
  'block_only',
  'gp_approx_2dp',
  'cluster_3dp',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const ALLOWED_TRACKING_MILESTONES = Object.freeze([
  'not_published',
  'reported_locally',
  'docket_logged',
  'inspection_assigned',
  'repair_in_progress',
  'resolved_pending_retest',
  'reopened',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD ISO date string.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates one official government or statutory source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Invalid lastVerifiedAt ISO date.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one responsible department record.
 */
export function validateDepartment(department, sourceIdSet = null) {
  const errors = [];
  if (!department || typeof department !== 'object') {
    return { valid: false, errors: ['Department must be an object.'] };
  }
  if (!department.id) errors.push('Missing department id.');
  if (!department.name) errors.push('Missing department name.');
  if (!department.tier) errors.push('Missing department tier.');
  if (!Array.isArray(department.sourceIds) || department.sourceIds.length === 0) {
    errors.push(`Department ${department.id || '(unknown)'} must cite at least one source.`);
  } else if (sourceIdSet) {
    for (const sid of department.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Department ${department.id} cites unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one rural drinking water asset directory record.
 */
export function validateAssetRecord(asset, { sourceIdSet = null, departmentIdSet = null } = {}) {
  const errors = [];
  if (!asset || typeof asset !== 'object') {
    return { valid: false, errors: ['Asset must be an object.'] };
  }
  if (!asset.id) errors.push('Missing asset id.');
  if (!asset.name) errors.push('Missing asset name.');
  if (!asset.stateId || !asset.districtId || !asset.blockName || !asset.gramPanchayat) {
    errors.push('Asset must specify stateId, districtId, blockName, and gramPanchayat.');
  }
  if (!ALLOWED_ASSET_TYPES.includes(asset.assetType)) {
    errors.push(`Invalid assetType: ${asset.assetType}.`);
  }
  if (!ALLOWED_ASSET_STATUSES.includes(asset.status)) {
    errors.push(`Invalid status: ${asset.status}.`);
  }
  if (!ALLOWED_OWNERSHIP_CERTAINTY.includes(asset.ownershipCertainty)) {
    errors.push(`Invalid ownershipCertainty: ${asset.ownershipCertainty}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(asset.dataKind)) {
    errors.push(`Invalid dataKind: ${asset.dataKind}.`);
  }
  if (!ALLOWED_TRACKING_MILESTONES.includes(asset.publicTrackingStatus)) {
    errors.push(`Invalid publicTrackingStatus: ${asset.publicTrackingStatus}.`);
  }
  if (!ALLOWED_LOCATION_PRECISION.includes(asset.location?.precision)) {
    errors.push(`Invalid location precision for ${asset.id}.`);
  }
  if (asset.location?.precision === 'gp_approx_2dp') {
    if (
      typeof asset.location.approxLat !== 'number' ||
      typeof asset.location.approxLng !== 'number' ||
      Number.isNaN(asset.location.approxLat) ||
      Number.isNaN(asset.location.approxLng)
    ) {
      errors.push(`Asset ${asset.id} with gp_approx_2dp must include numeric approxLat and approxLng.`);
    }
  }
  if (asset.lastVerifiedAt && !isValidIsoDate(asset.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${asset.id}.`);
  }
  if (asset.status === 'decommissioned' && asset.supersededById && typeof asset.supersededById !== 'string') {
    errors.push(`Invalid supersededById for ${asset.id}.`);
  }
  if (!asset.primaryDepartmentId) {
    errors.push(`Asset ${asset.id} must specify primaryDepartmentId.`);
  } else if (departmentIdSet && !departmentIdSet.has(asset.primaryDepartmentId)) {
    errors.push(`Asset ${asset.id} references unknown primaryDepartmentId: ${asset.primaryDepartmentId}.`);
  }
  if (departmentIdSet && Array.isArray(asset.secondaryDepartmentIds)) {
    for (const did of asset.secondaryDepartmentIds) {
      if (!departmentIdSet.has(did)) {
        errors.push(`Asset ${asset.id} references unknown secondaryDepartmentId: ${did}.`);
      }
    }
  }
  if (!Array.isArray(asset.sourceIds) || asset.sourceIds.length === 0) {
    errors.push(`Asset ${asset.id} must reference at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of asset.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Asset ${asset.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the offline-first resident repair report draft form.
 */
export function validateRepairReportDraft(draft = {}) {
  const fieldErrors = {};
  const assetMode = draft.assetMode === 'unlisted' ? 'unlisted' : 'existing';
  const assetId = sanitizePlainText(draft.assetId || '', { max: 80, multiline: false });
  const assetName = sanitizePlainText(draft.assetName || '', { max: 160, multiline: false });
  const gramPanchayat = sanitizePlainText(draft.gramPanchayat || '', { max: 120, multiline: false });
  const blockName = sanitizePlainText(draft.blockName || '', { max: 120, multiline: false });
  const condition = sanitizePlainText(draft.condition || '', { max: 40, multiline: false });
  const precision = sanitizePlainText(draft.locationPrecision || '', { max: 30, multiline: false });
  const summary = sanitizePlainText(draft.summary || '', { max: 1200, multiline: true });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });
  const latRaw = String(draft.rawLat ?? '').trim();
  const lngRaw = String(draft.rawLng ?? '').trim();

  if (assetMode === 'existing' && !assetId) {
    fieldErrors.assetId = 'Select a public water asset or switch to reporting an unlisted asset.';
  }
  if (assetMode === 'unlisted') {
    if (assetName.length < 4) {
      fieldErrors.assetName = 'Enter a public landmark name for the asset (at least 4 characters).';
    }
    if (gramPanchayat.length < 2) {
      fieldErrors.gramPanchayat = 'Enter the Gram Panchayat name.';
    }
    if (blockName.length < 2) {
      fieldErrors.blockName = 'Enter the Block / Vikas Khand name.';
    }
  }
  if (!ALLOWED_REPORT_CONDITIONS.includes(condition)) {
    fieldErrors.condition = 'Select whether the asset is unsafe, non-functional, or contaminated.';
  }
  if (!ALLOWED_LOCATION_PRECISION.includes(precision)) {
    fieldErrors.locationPrecision = 'Choose a safe location precision mode.';
  }
  if (summary.length < 15) {
    fieldErrors.summary = 'Describe what is broken, unsafe, or visibly changed in at least 15 characters.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the observation date.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// public URL, or leave blank.';
  }
  if (latRaw || lngRaw) {
    const latNum = Number(latRaw);
    const lngNum = Number(lngRaw);
    if (
      !latRaw ||
      !lngRaw ||
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      fieldErrors.coordinates =
        'Provide both valid latitude (-90 to 90) and longitude (-180 to 180), or leave both blank.';
    }
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that this report excludes resident names, phone numbers, Aadhaar, and exact household addresses.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete rural water directory dataset.
 */
export function validateDirectoryDataset({
  sources = [],
  departments = [],
  assets = [],
} = {}) {
  const sourceErrors = [];
  const departmentErrors = [];
  const assetErrors = [];
  const sourceIdSet = new Set();
  const departmentIdSet = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIdSet.add(s.id);
  }
  for (const d of departments) {
    const res = validateDepartment(d, sourceIdSet);
    if (!res.valid) departmentErrors.push({ id: d?.id, errors: res.errors });
    if (d?.id) departmentIdSet.add(d.id);
  }
  for (const a of assets) {
    const res = validateAssetRecord(a, { sourceIdSet, departmentIdSet });
    if (!res.valid) assetErrors.push({ id: a?.id, errors: res.errors });
  }

  return {
    valid:
      sourceErrors.length === 0 &&
      departmentErrors.length === 0 &&
      assetErrors.length === 0,
    sourceErrors,
    departmentErrors,
    assetErrors,
  };
}

/**
 * Schema validators for official sources, accessible transport provider
 * records, and privacy-safe public barrier report drafts (#8042).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { detectPrivacyFlags } from './privacy.js';

export const ALLOWED_STATUSES = [
  'verified',
  'incomplete',
  'stale',
  'conflicting',
  'unavailable',
];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_SUPPORT_LEVELS = ['yes', 'partial', 'no', 'unknown'];

export const ALLOWED_MODES = [
  'accessible_evac_van',
  'non_emergency_medical_relay',
  'community_mobility_escort',
  'waterway_boat_relay',
  'disability_helpdesk',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD date string.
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
 * Validates one official government/statutory source entry.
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
  if (!source.owner || typeof source.owner !== 'string') {
    errors.push('Missing source owner.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt date for source ${source.id || '(unknown)'}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an accessible transport/evacuation provider directory record.
 */
export function validateProviderRecord(provider, sourceIdSet = null) {
  const errors = [];
  if (!provider || typeof provider !== 'object') {
    return { valid: false, errors: ['Provider must be an object.'] };
  }
  if (!provider.id) errors.push('Missing provider id.');
  if (!provider.name) errors.push('Missing provider name.');
  if (!provider.stateId || !provider.jurisdictionLabel) {
    errors.push('Provider must include stateId and jurisdictionLabel.');
  }
  if (!ALLOWED_MODES.includes(provider.transportMode)) {
    errors.push(`Invalid transportMode: ${provider.transportMode}.`);
  }
  if (!ALLOWED_STATUSES.includes(provider.status)) {
    errors.push(`Invalid provider status: ${provider.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(provider.dataKind)) {
    errors.push(`Invalid provider dataKind: ${provider.dataKind}.`);
  }
  if (provider.lastVerifiedAt && !isValidIsoDate(provider.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${provider.id}.`);
  }
  if (provider.status === 'verified' && !isValidIsoDate(provider.lastVerifiedAt)) {
    errors.push(`Verified provider ${provider.id} must have a valid lastVerifiedAt date.`);
  }
  if (provider.status === 'conflicting' && !provider.conflictSummary) {
    errors.push(`Conflicting provider ${provider.id} must describe the conflict.`);
  }
  if (provider.status === 'unavailable' && !provider.unavailableReason) {
    errors.push(`Unavailable provider ${provider.id} must explain unavailableReason.`);
  }
  if (!Array.isArray(provider.requestProcedure) || provider.requestProcedure.length === 0) {
    errors.push(`Provider ${provider.id} must document at least one request-procedure step.`);
  }
  const wa = provider.wheelchairAccess;
  if (!wa || !ALLOWED_SUPPORT_LEVELS.includes(wa.lowFloorOrRamp)) {
    errors.push(`Invalid wheelchairAccess.lowFloorOrRamp for ${provider.id}.`);
  }
  const cs = provider.communicationSupport;
  if (!cs || !ALLOWED_SUPPORT_LEVELS.includes(cs.textFirstOption)) {
    errors.push(`Invalid communicationSupport.textFirstOption for ${provider.id}.`);
  }
  if (!Array.isArray(provider.sourceIds) || provider.sourceIds.length === 0) {
    errors.push(`Provider ${provider.id} must link at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of provider.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Provider ${provider.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a privacy-safe public barrier report draft (local-only, never
 * transmits disability status or precise location).
 */
export function validatePublicReportDraft(draft = {}) {
  const fieldErrors = {};
  const providerId = sanitizePlainText(draft.providerId || '', { max: 80, multiline: false });
  const barrierCategory = sanitizePlainText(draft.barrierCategory || '', { max: 60, multiline: false });
  const generalArea = sanitizePlainText(draft.generalArea || '', { max: 140, multiline: false });
  const barrierNote = sanitizePlainText(draft.barrierNote || '', { max: 1000, multiline: true });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 400, multiline: false });

  if (!providerId) {
    fieldErrors.providerId = 'Select the listing or corridor this barrier update relates to.';
  }
  if (!barrierCategory) {
    fieldErrors.barrierCategory = 'Select a barrier category (ramp, communication, stale info, unavailable service, etc.).';
  }
  if (generalArea.length < 4) {
    fieldErrors.generalArea = 'Enter a broad ward, district, or public hub name (at least 4 characters).';
  } else {
    const areaFlags = detectPrivacyFlags(generalArea, { max: 140, multiline: false });
    if (areaFlags.hasPreciseLocation) {
      fieldErrors.generalArea =
        'Remove coordinates, house/flat numbers, or pincodes. Use a broad ward or hub label only.';
    }
  }
  if (barrierNote.length < 12) {
    fieldErrors.barrierNote = 'Describe the service or infrastructure gap in at least 12 characters.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice URL (or leave blank).';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that this public note excludes personal disability status, medical details, contact numbers, IDs, and precise home locations.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete directory dataset for integrity tests.
 */
export function validateDirectoryDataset({ sources = [], providers = [] } = {}) {
  const sourceErrors = [];
  const providerErrors = [];
  const sourceIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const p of providers) {
    const res = validateProviderRecord(p, sourceIds);
    if (!res.valid) providerErrors.push({ id: p?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && providerErrors.length === 0,
    sourceErrors,
    providerErrors,
  };
}

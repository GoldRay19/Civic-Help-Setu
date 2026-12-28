/**
 * @file schema.js
 * @description Domain enums, strict ISO calendar date validation, official
 * HTTPS host allowlist, and input validators for the Coastal Fisher
 * Registration and Welfare Scheme Navigator (#7321).
 */

import { sanitizePlainText } from '../../utils/safeContent.js';

export const RECORD_TYPES = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local',
]);

export const COAST_ZONES = Object.freeze([
  'west_coast',
  'east_coast',
  'island_east',
  'island_west',
  'unlisted',
]);

export const NAVIGATOR_TRACKS = Object.freeze([
  'fisher_identity',
  'vessel_crew',
  'welfare_schemes',
  'seasonal_restrictions',
  'grievance_redressal',
]);

export const VESSEL_CLASSES = Object.freeze([
  'traditional_non_motorized',
  'motorized_traditional',
  'mechanized_boat',
  'shore_based_crew',
]);

export const DATA_STATUSES = Object.freeze([
  'verified',
  'missing',
  'conflicting',
  'expired',
  'unavailable',
]);

export const FRESHNESS_TIERS = Object.freeze([
  'fresh',
  'aging',
  'stale',
  'unknown',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_rule',
  'broken_link',
  'wrong_authority',
  'conflicting_info',
  'missing_document',
  'fee_or_deadline_mismatch',
  'accessibility_issue',
]);

/**
 * Verified HTTPS official government/research hostnames used by this module.
 * Strict allowlist prevents untrusted or lookalike domains from being accepted
 * as official references.
 */
export const OFFICIAL_HOST_ALLOWLIST = Object.freeze([
  'dof.gov.in',
  'www.dof.gov.in',
  'nfdp.dof.gov.in',
  'realcraft.gov.in',
  'nfdb.gov.in',
  'pgportal.gov.in',
  'incois.gov.in',
  'mausam.imd.gov.in',
  'sachet.ndma.gov.in',
  'ndma.gov.in',
  'indiancoastguard.gov.in',
  'cof.gujarat.gov.in',
  'i-khedut.gujarat.gov.in',
  'fisheries.maharashtra.gov.in',
  'fisheries.goa.gov.in',
  'fisheries.karnataka.gov.in',
  'fisheries.kerala.gov.in',
  'www.fisheries.tn.gov.in',
  'fisheries.tn.gov.in',
  'fisheries.ap.gov.in',
  'fisheries.odisha.gov.in',
  'wbfisheries.wb.gov.in',
  'fisheries.py.gov.in',
  'fisheries.utl.gov.in',
  'www.andaman.gov.in',
  'andaman.gov.in',
  'www.dddnh.gov.in',
  'dddnh.gov.in',
]);

export const MAX_TEXT_LENGTH = 600;
export const MAX_DISTRICT_LENGTH = 80;
export const MAX_REF_LENGTH = 80;
export const MAX_URL_LENGTH = 300;

/**
 * Strictly validates an ISO YYYY-MM-DD calendar date (rejects rollover dates
 * such as 2026-02-30 or 2026-13-01).
 */
export function isStrictIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Checks whether a URL uses HTTPS and points to an allowlisted official domain
 * (or verified .gov.in / .nic.in / .res.in subdomain when requireAllowlist is false).
 */
export function isAllowedOfficialUrl(rawUrl, { requireAllowlist = true } = {}) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (OFFICIAL_HOST_ALLOWLIST.includes(host)) return true;
    if (requireAllowlist) return false;
    return /\.(?:gov|nic|res)\.in$/i.test(host);
  } catch {
    return false;
  }
}

/**
 * Validates an official source catalog record.
 */
export function validateOfficialSource(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!RECORD_TYPES.includes(entry.recordType)) {
    errors.push(`Invalid recordType: ${entry.recordType}`);
  }
  if (!AUTHORITY_TIERS.includes(entry.tier)) {
    errors.push(`Invalid authority tier: ${entry.tier}`);
  }
  if (!entry.authority || typeof entry.authority !== 'string') {
    errors.push('Missing issuing authority name.');
  }
  if (!entry.geography || typeof entry.geography !== 'string') {
    errors.push('Missing geography/jurisdiction scope.');
  }
  if (!isAllowedOfficialUrl(entry.sourceUrl)) {
    errors.push(`URL is not on the verified HTTPS official allowlist: ${entry.sourceUrl}`);
  }
  if (entry.lastVerifiedDate !== null && !isStrictIsoDate(entry.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${entry.lastVerifiedDate}`);
  }
  if (entry.status && !DATA_STATUSES.includes(entry.status)) {
    errors.push(`Invalid data status: ${entry.status}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a private local case preparation draft before redaction & saving.
 */
export function validateCaseDraft(draft, validStateIds = []) {
  const errors = {};
  const stateId = sanitizePlainText(draft?.stateId || '', { max: 60, multiline: false });
  const trackId = sanitizePlainText(draft?.trackId || '', { max: 60, multiline: false });
  const vesselClass = sanitizePlainText(draft?.vesselClass || '', { max: 60, multiline: false });
  const checkedDate = sanitizePlainText(draft?.checkedDate || '', { max: 20, multiline: false });
  const referenceCode = sanitizePlainText(draft?.referenceCode || '', {
    max: MAX_REF_LENGTH,
    multiline: false,
  });
  const note = sanitizePlainText(draft?.note || '', {
    max: MAX_TEXT_LENGTH,
    multiline: true,
  });

  if (!stateId || (validStateIds.length > 0 && !validStateIds.includes(stateId))) {
    errors.stateId = 'Please select a valid coastal State/UT or the Unlisted option.';
  }
  if (draft?.district && /[<>{}]/.test(String(draft.district))) {
    errors.district = 'District name cannot contain HTML or script characters.';
  } else if (draft?.district && String(draft.district).length > MAX_DISTRICT_LENGTH) {
    errors.district = `District name must be ${MAX_DISTRICT_LENGTH} characters or fewer.`;
  }
  if (!NAVIGATOR_TRACKS.includes(trackId)) {
    errors.trackId = 'Please select a valid workflow track.';
  }
  if (!VESSEL_CLASSES.includes(vesselClass)) {
    errors.vesselClass = 'Please select a valid fisher / vessel category.';
  }
  if (!isStrictIsoDate(checkedDate)) {
    errors.checkedDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }
  if (referenceCode && referenceCode.length < 4) {
    errors.referenceCode = 'Reference label must be at least 4 characters (or leave blank).';
  }
  if (note.length > MAX_TEXT_LENGTH) {
    errors.note = `Note must be ${MAX_TEXT_LENGTH} characters or fewer.`;
  }
  if (!note && !referenceCode) {
    errors.note = 'Add a short non-personal note or an optional reference code before saving.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a local correction-report draft before redaction & saving.
 */
export function validateCorrectionReport(draft, validSourceIds = []) {
  const errors = {};
  const sourceId = sanitizePlainText(draft?.sourceId || '', { max: 80, multiline: false });
  const issueType = sanitizePlainText(draft?.issueType || '', { max: 60, multiline: false });
  const evidenceUrl = sanitizePlainText(draft?.evidenceUrl || '', {
    max: MAX_URL_LENGTH,
    multiline: false,
  });
  const description = sanitizePlainText(draft?.description || '', {
    max: MAX_TEXT_LENGTH,
    multiline: true,
  });

  if (!sourceId || (validSourceIds.length > 0 && !validSourceIds.includes(sourceId))) {
    errors.sourceId = 'Choose the official source entry that needs review.';
  }
  if (!CORRECTION_ISSUE_TYPES.includes(issueType)) {
    errors.issueType = 'Select a valid issue category.';
  }
  if (evidenceUrl && !isAllowedOfficialUrl(evidenceUrl, { requireAllowlist: false })) {
    errors.evidenceUrl =
      'Provide an HTTPS link ending in .gov.in, .nic.in, or .res.in (or leave blank).';
  }
  if (!description || description.length < 12) {
    errors.description =
      'Describe the discrepancy clearly in at least 12 characters without personal details.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * @file schema.js
 * @description Domain enums, official-host allowlisting, ISO date validation,
 * and strict validators for the Coastal Regulation Zone Permission and Fisher
 * Community Grievance Guide (#6956).
 */

export const GUIDE_REFERENCE_DATE = '2026-12-28';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const WORKFLOW_TRACKS = Object.freeze([
  'permission_pathway',
  'fisher_grievance',
  'traditional_community_rights',
  'public_hearing_objection',
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  'gram_panchayat',
  'municipal_urban',
  'harbour_village_sabha',
  'island_council',
]);

export const URGENCY_LEVELS = Object.freeze([
  'routine',
  'time_sensitive_notice',
  'active_violation_risk',
  'immediate_safety_emergency',
]);

export const RULE_VERSION_MODES = Object.freeze([
  'auto_latest_verified',
  'crz_2019_gsr_37e',
  'crz_2011_transitional',
]);

export const DATA_QUALITY_STATES = Object.freeze([
  'verified',
  'partial',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'superseded',
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'moef.gov.in',
  'parivesh.nic.in',
  'environmentclearance.nic.in',
  'egazette.gov.in',
  'ncscm.res.in',
  'czmp.ncscm.res.in',
  'dof.gov.in',
  'www.dof.gov.in',
  'mczma.gov.in',
  'mpcb.gov.in',
  'fisheries.maharashtra.gov.in',
  'keralaczma.gov.in',
  'www.keralaczma.gov.in',
  'envt.kerala.gov.in',
  'fisheries.kerala.gov.in',
  'tnsczma.tn.gov.in',
  'www.fisheries.tn.gov.in',
  'forests.gujarat.gov.in',
  'forest.odisha.gov.in',
  'fisheries.odisha.gov.in',
  'kspcb.karnataka.gov.in',
  'pcb.ap.gov.in',
  'environmentwb.gov.in',
  'wbfisheries.wb.gov.in',
  'dste.py.gov.in',
  'fisheries.py.gov.in',
  'fisheries.goa.gov.in',
  'greentribunal.gov.in',
  'www.greentribunal.gov.in',
  'cpcb.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'rtionline.maharashtra.gov.in',
  'rtionline.tn.gov.in',
  'rtionline.karnataka.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
  'incois.gov.in',
  'mausam.imd.gov.in',
  'indiancoastguard.gov.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// eslint-disable-next-line no-control-regex -- explicitly reject control characters in URLs
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Validates strict YYYY-MM-DD calendar date (rejects e.g. 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Accepts only HTTPS URLs pointing to an exact hostname in ALLOWED_OFFICIAL_HOSTS
 * with no embedded credentials, no control characters, and no non-default ports.
 */
export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const text = rawUrl.trim();
  if (!text || text.length > 2048 || CONTROL_CHAR_RE.test(text)) return false;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_OFFICIAL_HOSTS.includes(host);
  } catch {
    return false;
  }
}

/**
 * Validates an official source record for required provenance metadata.
 */
export function validateOfficialSource(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing source title.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!AUTHORITY_TIERS.includes(record.tier)) errors.push('Invalid authority tier.');
  if (!record.geography || typeof record.geography !== 'string') errors.push('Missing geography.');
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (record.dataKind !== DATA_KINDS.OFFICIAL_REFERENCE) {
    errors.push('Official sources must declare dataKind="official_reference".');
  }
  if (!isAllowedOfficialUrl(record.sourceUrl)) {
    errors.push(`Disallowed or invalid official sourceUrl: ${record.sourceUrl}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (!DATA_QUALITY_STATES.includes(record.dataQuality)) {
    errors.push('Invalid dataQuality state.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a privacy-safe local preparation/grievance tracker draft.
 */
export function validateCaseDraft(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Please complete the preparation form.' } };
  }
  if (!draft.stateId || typeof draft.stateId !== 'string' || !draft.stateId.trim()) {
    fieldErrors.stateId = 'Select a coastal State/UT (or Unlisted State/UT).';
  }
  if (!WORKFLOW_TRACKS.includes(draft.trackId)) {
    fieldErrors.trackId = 'Choose a valid workflow track.';
  }
  if (!LOCAL_BODY_TYPES.includes(draft.localBodyType)) {
    fieldErrors.localBodyType = 'Select the local-body context.';
  }
  if (!isValidIsoDate(draft.checkedDate)) {
    fieldErrors.checkedDate = 'Enter a valid date in YYYY-MM-DD format.';
  }
  if (draft.referenceCode && String(draft.referenceCode).trim().length > 80) {
    fieldErrors.referenceCode = 'Reference code must be 80 characters or fewer.';
  }
  if (draft.note && String(draft.note).trim().length > 600) {
    fieldErrors.note = 'Keep your private summary note within 600 characters.';
  }
  if (!draft.privacyAck) {
    fieldErrors.privacyAck =
      'Confirm that you understand notes stay local on this device and are not sent to any government office.';
  }
  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates a local correction-report draft (for flagging outdated/conflicting/broken sources).
 */
export function validateCorrectionReport(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Please complete the correction report form.' } };
  }
  if (!draft.sourceId || typeof draft.sourceId !== 'string' || !draft.sourceId.trim()) {
    fieldErrors.sourceId = 'Choose the source or authority entry that needs review.';
  }
  const allowedIssues = ['broken_link', 'outdated_rule', 'wrong_authority', 'conflicting_info', 'missing_document', 'accessibility_issue'];
  if (!allowedIssues.includes(draft.issueType)) {
    fieldErrors.issueType = 'Select the type of correction needed.';
  }
  const description = typeof draft.description === 'string' ? draft.description.trim() : '';
  if (description.length < 15) {
    fieldErrors.description = 'Describe what looks outdated or inaccurate (at least 15 characters).';
  } else if (description.length > 600) {
    fieldErrors.description = 'Keep the description within 600 characters.';
  }
  if (draft.evidenceUrl && draft.evidenceUrl.trim()) {
    if (!isAllowedOfficialUrl(draft.evidenceUrl)) {
      fieldErrors.evidenceUrl =
        'Provide an HTTPS link from an official .gov.in, .nic.in, or verified .res.in portal, or leave this blank.';
    }
  }
  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

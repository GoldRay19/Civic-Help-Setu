/**
 * @file schema.js
 * @description Core constants, strict validators, freshness policies, and allowed official hosts
 * for Issue #6891: Disability Certificate and UDID Cross-Department Service Navigator.
 */

export const ISSUE_NUMBER = 6891;
export const FEATURE_ROUTE_PATH =
  '/learn/disability-certificate-udid-cross-department-service-navigator-6891';
export const CATALOG_VERSION = '2026.12.6891.1';
export const SCHEMA_VERSION = 1;
export const CATALOG_AS_OF_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_disability_udid_6891_v1';

export const MAX_TEXT_LENGTH = 500;
export const MAX_NOTES_LENGTH = 1000;
export const MAX_REFERENCE_LENGTH = 64;

/**
 * Only vetted government, statutory, PSU, and public-authority HTTPS hosts are permitted
 * in live external links and public catalog exports.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'www.swavlambancard.gov.in',
  'swavlambancard.gov.in',
  'disabilityaffairs.gov.in',
  'www.disabilityaffairs.gov.in',
  'depwd.gov.in',
  'www.depwd.gov.in',
  'egazette.gov.in',
  'www.egazette.gov.in',
  'ccpdcourt.gov.in',
  'ccpd.nic.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'digilocker.gov.in',
  'www.digilocker.gov.in',
  'divyangjanid.indianrail.gov.in',
  'indianrailways.gov.in',
  'www.indianrailways.gov.in',
  'scholarships.gov.in',
  'www.scholarships.gov.in',
  'nsap.dord.gov.in',
  'nsap.nic.in',
  'alimco.in',
  'www.alimco.in',
  'ndfdc.nic.in',
  'www.ndfdc.nic.in',
  'myscheme.gov.in',
  'www.myscheme.gov.in',
  'nalsa.gov.in',
  'www.nalsa.gov.in',
  'india.gov.in',
  'www.india.gov.in',
  // State / UT official portals (vetted government domains only)
  'sjsa.maharashtra.gov.in',
  'scd.karnataka.gov.in',
  'dwdsc.kar.nic.in',
  'www.dwdsc.kar.nic.in',
  'www.scd.tn.gov.in',
  'scd.tn.gov.in',
  'www.scpwd.kerala.gov.in',
  'scpwd.kerala.gov.in',
  'discomm.delhi.gov.in',
  'www.scd.up.gov.in',
  'cmsdivyangjan.up.gov.in',
  'www.cmsdivyangjan.up.gov.in',
  'sje.gujarat.gov.in',
  'esamajkalyan.gujarat.gov.in',
  'sje.rajasthan.gov.in',
  'ssepd.gov.in',
  'ssepd.odisha.gov.in',
  'sje.assam.gov.in',
  'wbcdwdsw.gov.in',
  'icon.wbhealth.gov.in',
  'wdcw.telangana.gov.in',
  'wdc.ap.gov.in',
]);

export const VERIFICATION_STATUS_META = Object.freeze({
  verified: Object.freeze({
    id: 'verified',
    label: 'Verified',
    marker: '[OK]',
    summary: 'URL and rule reference checked against an official portal on the listed date.',
  }),
  partial: Object.freeze({
    id: 'partial',
    label: 'Partial coverage',
    marker: '[PARTIAL]',
    summary: 'Core portal confirmed, but district/local fees, camp dates, or sub-rules require local verification.',
  }),
  conflicting: Object.freeze({
    id: 'conflicting',
    label: 'Conflicting guidance',
    marker: '[CONFLICT]',
    summary: 'Two official circulars, portals, or transition rules currently disagree; confirm directly with the notified authority.',
  }),
  outdated: Object.freeze({
    id: 'outdated',
    label: 'Outdated / superseded',
    marker: '[OUTDATED]',
    summary: 'Superseded by a newer notification or portal domain; kept strictly for transition awareness.',
  }),
  unavailable: Object.freeze({
    id: 'unavailable',
    label: 'Unavailable / HTTPS gap',
    marker: '[UNAVAILABLE]',
    summary: 'Official URL was unreachable, plain HTTP only, or undergoing downtime during review.',
  }),
  unverified: Object.freeze({
    id: 'unverified',
    label: 'Unverified',
    marker: '[UNVERIFIED]',
    summary: 'Direct official commissioner or sub-portal URL has not been independently confirmed.',
  }),
  out_of_scope: Object.freeze({
    id: 'out_of_scope',
    label: 'Out of scope',
    marker: '[SCOPE]',
    summary: 'Reference kept only to clarify that Civic Help Setu cannot act as this authority.',
  }),
});

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  statutory_rule: Object.freeze({ aging: 120, stale: 240 }),
  core_portal: Object.freeze({ aging: 90, stale: 180 }),
  department_portal: Object.freeze({ aging: 60, stale: 120 }),
  state_portal: Object.freeze({ aging: 60, stale: 120 }),
  grievance_portal: Object.freeze({ aging: 60, stale: 120 }),
  legal_aid_portal: Object.freeze({ aging: 90, stale: 180 }),
});

export const SERVICE_TRACKS = Object.freeze([
  Object.freeze({
    id: 'initial_certification',
    label: 'First-Time Disability Certificate & UDID',
    shortLabel: 'Fresh Assessment',
    description: 'New clinical evaluation under notified assessment guidelines, Form-IV submission, and UDID issuance.',
  }),
  Object.freeze({
    id: 'legacy_digitization',
    label: 'Legacy Paper Certificate to e-UDID',
    shortLabel: 'Digitize Legacy Card',
    description: 'Convert an older state-issued paper certificate into a national digital UDID card without repeating unnecessary steps.',
  }),
  Object.freeze({
    id: 'renewal_reassessment',
    label: 'Renewal / Reassessment (Temporary or Expired)',
    shortLabel: 'Renewal',
    description: 'Renew a time-bound disability certificate before expiry or request reassessment when a condition changes.',
  }),
  Object.freeze({
    id: 'profile_correction_portability',
    label: 'Profile Correction & Cross-State Move',
    shortLabel: 'Correction / Move',
    description: 'Update name, DOB, guardian, or address and navigate pan-India UDID validity (Section 58(3)) vs. state benefit re-mapping.',
  }),
  Object.freeze({
    id: 'railway_concession',
    label: 'Indian Railways Divyangjan Concession ID',
    shortLabel: 'Railways ID',
    description: 'Separate cross-department verification required by Indian Railways for online concession booking beyond the UDID card.',
  }),
  Object.freeze({
    id: 'pension_social_security',
    label: 'Disability Pension & Social Security (NSAP / State)',
    shortLabel: 'Pension / NSAP',
    description: 'Coordinate UDID status with rural/urban local bodies and state social welfare departments for IGNDPS or state pensions.',
  }),
  Object.freeze({
    id: 'education_scholarship',
    label: 'Education Accommodations & Scholarships (NSP)',
    shortLabel: 'Scholarships',
    description: 'Link valid disability certificates with school/college nodal officers and the National Scholarship Portal (NSP).',
  }),
  Object.freeze({
    id: 'aids_livelihood_legal',
    label: 'Assistive Devices (ADIP/ALIMCO), Livelihood (NDFDC) & Legal Aid',
    shortLabel: 'Devices / Loans / Legal',
    description: 'Navigate assistive-device camps, concessional finance, scheme discovery, and free statutory legal assistance.',
  }),
  Object.freeze({
    id: 'appeal_rejection',
    label: 'Rejection, Percentage Dispute, or Appeal (Section 59)',
    shortLabel: 'Appeal / Dispute',
    description: 'Understand Form-VIII rejection intimation, the 90-day statutory appeal window, and Commissioner vs. CPGRAMS boundaries.',
  }),
]);

export const CARD_STATUSES = Object.freeze([
  Object.freeze({ id: 'none', label: 'No certificate or UDID yet' }),
  Object.freeze({ id: 'application_pending', label: 'Application submitted / hospital assessment pending' }),
  Object.freeze({ id: 'legacy_state_paper', label: 'Legacy state paper certificate only (no UDID)' }),
  Object.freeze({ id: 'udid_permanent', label: 'Active permanent UDID card' }),
  Object.freeze({ id: 'udid_temporary_active', label: 'Active temporary UDID card (not yet expired)' }),
  Object.freeze({ id: 'udid_temporary_expired', label: 'Temporary certificate / UDID expired' }),
  Object.freeze({ id: 'rejected_form_viii', label: 'Rejected or percentage disputed (Form-VIII)' }),
]);

export const GEOGRAPHY_SETTINGS = Object.freeze([
  Object.freeze({ id: 'urban', label: 'Urban (Municipal Corporation / Municipality / Nagar Panchayat)' }),
  Object.freeze({ id: 'rural', label: 'Rural (Gram Panchayat / Block / Taluka)' }),
  Object.freeze({ id: 'cantonment_or_ut', label: 'Cantonment / UT Administration / Special Area' }),
]);

export const PERCENTAGE_BANDS = Object.freeze([
  Object.freeze({ id: 'unknown', label: 'Not yet assessed / unsure' }),
  Object.freeze({ id: 'below_40', label: 'Below 40% (White card — non-benchmark)' }),
  Object.freeze({ id: 'band_40_to_79', label: '40% to 79% (Yellow card — benchmark)' }),
  Object.freeze({ id: 'band_80_plus', label: '80% and above (Blue card — severe / high support)' }),
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'outdated_info', label: 'Outdated rule, guideline, or notice version' }),
  Object.freeze({ id: 'broken_link', label: 'Broken, redirected, or unavailable official URL' }),
  Object.freeze({ id: 'incorrect_requirement', label: 'Incorrect document or department requirement' }),
  Object.freeze({ id: 'missing_state_variation', label: 'Missing state, district, or local-body variation' }),
  Object.freeze({ id: 'conflicting_circular', label: 'Conflicting official circulars or transition lag' }),
]);

export const SOURCE_KINDS = Object.freeze([
  'statutory_rule',
  'core_portal',
  'department_portal',
  'state_portal',
  'grievance_portal',
  'legal_aid_portal',
]);

export const VALID_SERVICE_TRACK_IDS = new Set(SERVICE_TRACKS.map((t) => t.id));
export const VALID_CARD_STATUS_IDS = new Set(CARD_STATUSES.map((s) => s.id));
export const VALID_GEOGRAPHY_IDS = new Set(GEOGRAPHY_SETTINGS.map((g) => g.id));
export const VALID_PERCENTAGE_IDS = new Set(PERCENTAGE_BANDS.map((b) => b.id));
export const VALID_CORRECTION_IDS = new Set(CORRECTION_CATEGORIES.map((c) => c.id));
export const VALID_VERIFICATION_STATUSES = new Set(Object.keys(VERIFICATION_STATUS_META));

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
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

export function parseUtcDateMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIsoDates(olderIso, newerIso) {
  const start = parseUtcDateMs(olderIso);
  const end = parseUtcDateMs(newerIso);
  if (start === null || end === null) return null;
  return Math.floor((end - start) / 86_400_000);
}

export function validateGuideInput(input, allowedStateCodes = null) {
  const errors = {};
  const data = input && typeof input === 'object' ? input : {};

  if (!VALID_SERVICE_TRACK_IDS.has(data.track)) {
    errors.track = 'Select a valid service track.';
  }
  if (!data.stateCode || typeof data.stateCode !== 'string') {
    errors.stateCode = 'Select a State or Union Territory (or "OTHER").';
  } else if (allowedStateCodes && !allowedStateCodes.has(data.stateCode)) {
    errors.stateCode = 'Selected State/UT code is not recognized in this catalog.';
  }
  if (data.moveToDifferentState) {
    if (!data.destinationStateCode || typeof data.destinationStateCode !== 'string') {
      errors.destinationStateCode = 'Select a destination State/UT when planning a cross-state move.';
    } else if (allowedStateCodes && !allowedStateCodes.has(data.destinationStateCode)) {
      errors.destinationStateCode = 'Destination State/UT code is not recognized.';
    }
  }
  if (!VALID_GEOGRAPHY_IDS.has(data.geography)) {
    errors.geography = 'Select whether the address is urban, rural, or cantonment/UT.';
  }
  if (!VALID_CARD_STATUS_IDS.has(data.cardStatus)) {
    errors.cardStatus = 'Select your current certificate or UDID status.';
  }
  if (!VALID_PERCENTAGE_IDS.has(data.percentageBand)) {
    errors.percentageBand = 'Select a disability percentage band (or unsure).';
  }
  if (data.rejectionDate) {
    if (!isValidIsoDate(data.rejectionDate)) {
      errors.rejectionDate = 'Enter a valid Form-VIII rejection date in YYYY-MM-DD format.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSourceRecord(source) {
  const issues = [];
  if (!source || typeof source !== 'object') {
    return ['Source record must be an object.'];
  }
  const requiredStrings = [
    'id',
    'title',
    'authority',
    'jurisdictionLevel',
    'geography',
    'sourceKind',
    'ruleOrNoticeVersion',
    'verificationStatus',
    'summary',
  ];
  for (const field of requiredStrings) {
    if (typeof source[field] !== 'string' || !source[field].trim()) {
      issues.push(`Missing required field: ${field}`);
    }
  }
  if (source.sourceKind && !SOURCE_KINDS.includes(source.sourceKind)) {
    issues.push(`Invalid sourceKind: ${source.sourceKind}`);
  }
  if (source.verificationStatus && !VALID_VERIFICATION_STATUSES.has(source.verificationStatus)) {
    issues.push(`Invalid verificationStatus: ${source.verificationStatus}`);
  }
  if (source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    issues.push(`Invalid lastVerifiedDate: ${source.lastVerifiedDate}`);
  }
  if (source.publicationDate !== null && source.publicationDate !== undefined && !isValidIsoDate(source.publicationDate)) {
    issues.push(`Invalid publicationDate: ${source.publicationDate}`);
  }
  return issues;
}

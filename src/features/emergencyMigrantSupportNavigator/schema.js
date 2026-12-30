/**
 * @file schema.js
 * @description Domain constants, official-host allowlist, freshness thresholds,
 * and input validation schema for the Emergency Migrant-Worker Shelter,
 * Wage Support & Return-Travel Service Navigator (#8099).
 */

export const NAVIGATOR_META = Object.freeze({
  issueNumber: 8099,
  slug: 'emergency-migrant-worker-shelter-wage-travel-navigator',
  schemaVersion: '1.0.0',
  catalogVersion: '2026.12.1',
  referenceDate: '2026-12-30',
  agingThresholdDays: 90,
  staleThresholdDays: 180,
});

/**
 * Strict allowlist of official HTTPS hosts verified for clickable outbound links.
 * Any URL outside this allowlist is blocked from rendering as a confirmed official link.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'labour.gov.in',
  'samadhan.labour.gov.in',
  'eshram.gov.in',
  'pgportal.gov.in',
  'nalsa.gov.in',
  'nulm.gov.in',
  'mohua.gov.in',
  'delhishelterboard.in',
  'ndma.gov.in',
  'ndmindia.mha.gov.in',
  'sachet.ndma.gov.in',
  'railmadad.indianrailways.gov.in',
  'nfsa.gov.in',
  'impds.nic.in',
  'www.digilocker.gov.in',
  'www.indiacode.nic.in',
  'www.india.gov.in',
  'www.osdma.org',
  'sdma.kerala.gov.in',
  'asdma.assam.gov.in',
  'apsdma.ap.gov.in',
  'mahakamgar.maharashtra.gov.in',
  'mahabocw.in',
  'labour.delhi.gov.in',
  'uplabour.gov.in',
  'upbocw.in',
  'state.bihar.gov.in',
  'shramadhan.jharkhand.gov.in',
  'labour.odisha.gov.in',
  'labour.wb.gov.in',
  'karmasathips.wb.gov.in',
  'col.gujarat.gov.in',
  'labour.gujarat.gov.in',
  'labour.karnataka.gov.in',
  'www.labour.tn.gov.in',
  'labour.rajasthan.gov.in',
  'labour.telangana.gov.in',
]);

export const RECORD_KINDS = Object.freeze({
  CONFIRMED_OFFICIAL: 'confirmed_official',
  UNVERIFIED_SUBMISSION: 'unverified_submission',
});

export const VERIFICATION_STATUSES = Object.freeze({
  CONFIRMED: 'confirmed',
  AGING: 'aging',
  STALE: 'stale',
  VERIFY_LOCALLY: 'verify_locally',
  UNVERIFIED: 'unverified',
  DISPUTED: 'disputed',
  EXPIRED: 'expired',
});

export const SERVICE_CATEGORIES = Object.freeze([
  'all',
  'labour',
  'shelter',
  'legal_aid',
  'wage_grievance',
  'transport',
  'food_relief',
]);

export const JURISDICTION_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const ESTABLISHMENT_SPHERES = Object.freeze([
  { id: 'unsure', labelKey: 'sphereUnsure' },
  { id: 'state_sphere', labelKey: 'sphereState' },
  { id: 'central_sphere', labelKey: 'sphereCentral' },
]);

export const DISRUPTION_TYPES = Object.freeze([
  { id: 'sudden_closure', labelKey: 'disruptionClosure' },
  { id: 'natural_disaster', labelKey: 'disruptionDisaster' },
  { id: 'eviction_lockout', labelKey: 'disruptionEviction' },
  { id: 'wage_withheld', labelKey: 'disruptionWages' },
  { id: 'transport_disruption', labelKey: 'disruptionTransport' },
]);

export const DOCUMENT_AVAILABILITY_OPTIONS = Object.freeze([
  { id: 'have_copies', labelKey: 'docHaveCopies' },
  { id: 'lost_damaged', labelKey: 'docLostDamaged' },
  { id: 'withheld_by_employer', labelKey: 'docWithheld' },
  { id: 'none_available', labelKey: 'docNone' },
]);

export const SUPPORTED_STATE_IDS = Object.freeze([
  'maharashtra',
  'delhi',
  'uttar_pradesh',
  'bihar',
  'jharkhand',
  'odisha',
  'west_bengal',
  'gujarat',
  'karnataka',
  'tamil_nadu',
  'rajasthan',
  'telangana',
  'other_fallback',
]);

export const SUPPORTED_LANG_CODES = Object.freeze(['en', 'hi', 'bn', 'mr']);

export const DEFAULT_INPUT = Object.freeze({
  stateId: 'maharashtra',
  districtHint: '',
  establishmentSphere: 'unsure',
  disruptionType: 'sudden_closure',
  docAvailability: 'lost_damaged',
  serviceFilter: 'all',
  immediateDanger: false,
  medicalEmergency: false,
  needShelterTonight: true,
  checkedAlternativeIds: [],
  lang: 'en',
});

/**
 * Validates and normalizes navigator form selections.
 * Does NOT accept or store identity document numbers or worker lists.
 */
export function validateNavigatorInput(raw = {}, { sanitizeText } = {}) {
  const clean = typeof sanitizeText === 'function' ? sanitizeText : (v) => String(v ?? '').trim().slice(0, 80);
  const errors = [];
  const fieldErrors = {};

  const stateId = SUPPORTED_STATE_IDS.includes(raw.stateId) ? raw.stateId : '';
  if (!stateId) {
    fieldErrors.stateId = 'Select a supported State/UT or choose Other / Fallback.';
    errors.push(fieldErrors.stateId);
  }

  const validSpheres = new Set(ESTABLISHMENT_SPHERES.map((s) => s.id));
  const establishmentSphere = validSpheres.has(raw.establishmentSphere)
    ? raw.establishmentSphere
    : '';
  if (!establishmentSphere) {
    fieldErrors.establishmentSphere = 'Select whether the worksite is State sphere, Central sphere, or Unsure.';
    errors.push(fieldErrors.establishmentSphere);
  }

  const validDisruptions = new Set(DISRUPTION_TYPES.map((d) => d.id));
  const disruptionType = validDisruptions.has(raw.disruptionType) ? raw.disruptionType : '';
  if (!disruptionType) {
    fieldErrors.disruptionType = 'Select the current disruption or support situation.';
    errors.push(fieldErrors.disruptionType);
  }

  const validDocStates = new Set(DOCUMENT_AVAILABILITY_OPTIONS.map((d) => d.id));
  const docAvailability = validDocStates.has(raw.docAvailability) ? raw.docAvailability : '';
  if (!docAvailability) {
    fieldErrors.docAvailability = 'Select your current document availability.';
    errors.push(fieldErrors.docAvailability);
  }

  const serviceFilter = SERVICE_CATEGORIES.includes(raw.serviceFilter) ? raw.serviceFilter : 'all';
  const lang = SUPPORTED_LANG_CODES.includes(raw.lang) ? raw.lang : 'en';

  const rawDistrict = typeof raw.districtHint === 'string' ? raw.districtHint : '';
  const districtHint = clean(rawDistrict, { max: 60, multiline: false });
  if (rawDistrict.length > 60) {
    fieldErrors.districtHint = 'Keep the district label under 60 characters (district name only, no street address or ID).';
    errors.push(fieldErrors.districtHint);
  }

  const checkedAlternativeIds = Array.isArray(raw.checkedAlternativeIds)
    ? Array.from(new Set(raw.checkedAlternativeIds.filter((id) => typeof id === 'string').slice(0, 30)))
    : [];

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
    normalized: {
      stateId: stateId || DEFAULT_INPUT.stateId,
      districtHint,
      establishmentSphere: establishmentSphere || DEFAULT_INPUT.establishmentSphere,
      disruptionType: disruptionType || DEFAULT_INPUT.disruptionType,
      docAvailability: docAvailability || DEFAULT_INPUT.docAvailability,
      serviceFilter,
      immediateDanger: Boolean(raw.immediateDanger),
      medicalEmergency: Boolean(raw.medicalEmergency),
      needShelterTonight: Boolean(raw.needShelterTonight),
      checkedAlternativeIds,
      lang,
    },
  };
}

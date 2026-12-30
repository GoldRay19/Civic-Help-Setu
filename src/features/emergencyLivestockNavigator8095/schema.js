/**
 * @file schema.js
 * @description Domain schema, enums, freshness thresholds, safety disclaimers,
 * and input validation for Issue #8095: Emergency Livestock Evacuation,
 * Veterinary Referral and Fodder Support Navigator.
 */

export const FEATURE_ID = 'emergency-livestock-navigator-8095';
export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026-12-30.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_livestock_emergency_8095_v1';

export const UNKNOWN_FIELD_TEXT =
  'Not published in this directory — confirm directly with the responsible district authority.';

export const SAFETY_NON_DIAGNOSIS_BANNER =
  'Safety & scope notice: This navigator shares verified public department contacts, relief notices, and administrative claim guidance only. It does NOT provide veterinary diagnosis, disease identification, medication/dosage advice, or physical animal-handling instructions. Do not enter floodwater, fire zones, or handle sick/dead animals or birds directly; contact a qualified veterinary officer, official helpline, or emergency services.';

export const PRIVACY_BANNER =
  'Privacy safeguard: Never enter OTPs, passwords, bank/UPI details, Aadhaar/PAN/Voter IDs, exact farm GPS coordinates, or personal names. Note: "Pashu Aadhaar" refers to an animal ear-tag number, NOT a person\'s Aadhaar. Workspace state stays memory-only unless you explicitly opt in.';

export const NON_GUARANTEE_BANNER =
  'No automatic approval or dispatch: Listing a contact, notice, fodder scheme, or claim document does not guarantee dispatch times, cattle camp space, subsidy eligibility, compensation rates, or insurance payout. Official authorities decide locally under active orders.';

export const INFORMATION_LAYERS = Object.freeze([
  {
    id: 'official_contact',
    label: 'Official Department Contact / Service',
    shortLabel: 'Official contact',
    isOfficial: true,
    isPublicReport: false,
    description:
      'Published by a central, state, or district government department. Always check timestamps, coverage scope, and link availability before travelling.',
  },
  {
    id: 'official_notice',
    label: 'Official Relief Notice / Advisory',
    shortLabel: 'Official notice',
    isOfficial: true,
    isPublicReport: false,
    description:
      'Active or published district/national government notice. Verify later corrigenda or lifting orders directly on the issuing portal.',
  },
  {
    id: 'archived_official',
    label: 'Archived Official Record (Historical)',
    shortLabel: 'Archived official',
    isOfficial: true,
    isPublicReport: false,
    description:
      'Historical government release or past-year scheme sheet retained strictly for context. Does NOT reflect current rules, open windows, or active advisories.',
  },
  {
    id: 'broadcaster_report',
    label: 'Public Broadcaster Report (Not an Official Order)',
    shortLabel: 'Broadcaster report',
    isOfficial: false,
    isPublicReport: true,
    description:
      'News item from a public broadcaster (e.g., Akashvani). Useful for awareness only — NOT a signed district order or restriction.',
  },
  {
    id: 'community_report',
    label: 'Local Public Report Draft (Unverified)',
    shortLabel: 'Public report (unverified)',
    isOfficial: false,
    isPublicReport: true,
    description:
      'User-entered unverified observation kept strictly separate from official records. Never transmitted externally or displayed as an official alert.',
  },
  {
    id: 'private_draft',
    label: 'Private Farmer Preparation Draft',
    shortLabel: 'Private draft',
    isOfficial: false,
    isPublicReport: false,
    description:
      'Your personal document checklist, masked acknowledgement log, or loss-reporting prep note. Memory-only by default; never shared.',
  },
]);

export const LAYER_MAP = Object.freeze(
  Object.fromEntries(INFORMATION_LAYERS.map((layer) => [layer.id, layer])),
);

export const HAZARD_TYPES = Object.freeze([
  { id: 'all', label: 'All emergencies & advisories' },
  { id: 'flood', label: 'Flood / Waterlogging / Cyclone' },
  { id: 'fire', label: 'Fire / Heatwave / Smoke' },
  { id: 'disease_alert', label: 'Animal Disease Alert / Biosecurity' },
  { id: 'drought_fodder', label: 'Drought / Fodder & Water Shortage' },
]);

export const CONTACT_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All service categories' },
  { id: 'veterinary_hospital', label: 'Veterinary Hospital / Dispensary' },
  { id: 'control_room', label: 'Animal Husbandry / Disaster Control Room' },
  { id: 'mobile_unit', label: 'Mobile Veterinary Unit / Helpline' },
  { id: 'fodder_support', label: 'Public Fodder & Cattle Camp Support' },
  { id: 'relief_authority', label: 'Relief, Documentation & Escalation' },
]);

export const VERIFICATION_STATUSES = Object.freeze([
  { id: 'verified', label: 'Verified official link' },
  { id: 'partial', label: 'Partial / portal hub only' },
  { id: 'link_unavailable', label: 'Link unavailable at last check' },
  { id: 'outdated_archive', label: 'Historical / superseded' },
  { id: 'conflicting', label: 'Conflicting / transition note' },
  { id: 'out_of_scope', label: 'Emergency dispatch (external)' },
]);

export const VERIFICATION_STATUS_MAP = Object.freeze(
  Object.fromEntries(VERIFICATION_STATUSES.map((status) => [status.id, status])),
);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  disease_notice: { aging: 7, outdated: 14 },
  control_room: { aging: 30, outdated: 60 },
  mobile_unit: { aging: 30, outdated: 60 },
  veterinary_hospital: { aging: 60, outdated: 90 },
  fodder_support: { aging: 45, outdated: 90 },
  relief_authority: { aging: 45, outdated: 90 },
  statutory_framework: { aging: 90, outdated: 180 },
  broadcaster_report: { aging: 7, outdated: 14 },
  archive_reference: { aging: 30, outdated: 60 },
});

export const STATE_OPTIONS = Object.freeze([
  { code: 'ALL', label: 'All States & UTs (Show full catalog)' },
  { code: 'DL', label: 'Delhi (NCT)' },
  { code: 'KL', label: 'Kerala' },
  { code: 'CG', label: 'Chhattisgarh' },
  { code: 'OD', label: 'Odisha' },
  { code: 'AS', label: 'Assam' },
  { code: 'UP', label: 'Uttar Pradesh' },
  { code: 'BR', label: 'Bihar' },
  { code: 'MH', label: 'Maharashtra' },
  { code: 'GJ', label: 'Gujarat' },
  { code: 'UK', label: 'Uttarakhand' },
  { code: 'HP', label: 'Himachal Pradesh' },
  { code: 'AP', label: 'Andhra Pradesh' },
  { code: 'TN', label: 'Tamil Nadu' },
  { code: 'PY', label: 'Puducherry' },
  { code: 'CH', label: 'Chandigarh' },
  { code: 'OTHER', label: 'Other State / UT (National fallback)' },
]);

export const VALID_STATE_CODES = new Set(STATE_OPTIONS.map((item) => item.code));
export const VALID_HAZARD_IDS = new Set(HAZARD_TYPES.map((item) => item.id));
export const VALID_CATEGORY_IDS = new Set(CONTACT_CATEGORIES.map((item) => item.id));

export const PUBLIC_REPORT_CATEGORIES = Object.freeze([
  { id: 'fodder_shortage', label: 'Local fodder or drinking water shortage (unverified)' },
  { id: 'access_disruption', label: 'Road/access disruption to veterinary facility' },
  { id: 'camp_notice_gap', label: 'Missing or unclear local cattle camp notice' },
  { id: 'contact_outdated', label: 'Listed helpline or office contact needs re-verification' },
  { id: 'unusual_mortality', label: 'Unusual animal/bird loss reported to vet office (no diagnosis)' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_url', label: 'Official link unavailable, broken, or redirected' },
  { id: 'outdated_timestamp', label: 'Outdated notice, hours, or superseded guideline' },
  { id: 'wrong_coverage', label: 'Incorrect district/state coverage attribution' },
  { id: 'missing_corrigendum', label: 'Missing newer circular or lifting order' },
  { id: 'contact_change', label: 'Department control room or referral contact changed' },
]);

export const CLAIM_PATHWAY_IDS = Object.freeze([
  'sdrf_ex_gratia',
  'nlm_insurance',
  'fodder_cattle_camp',
  'disease_carcass_referral',
]);

export const DEFAULT_NAVIGATOR_INPUT = Object.freeze({
  stateCode: 'ALL',
  districtQuery: '',
  hazard: 'all',
  category: 'all',
  staleOnly: false,
});

/**
 * Normalizes and validates filter/selection inputs into allowlisted safe values.
 * @param {object} raw
 * @returns {{ stateCode: string, districtQuery: string, hazard: string, category: string, staleOnly: boolean }}
 */
export function validateNavigatorInput(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const stateCode = VALID_STATE_CODES.has(input.stateCode) ? input.stateCode : 'ALL';
  const hazard = VALID_HAZARD_IDS.has(input.hazard) ? input.hazard : 'all';
  const category = VALID_CATEGORY_IDS.has(input.category) ? input.category : 'all';
  const districtQuery = String(input.districtQuery ?? '')
    .replace(/[<>"'`]/g, '')
    .trim()
    .slice(0, 80);
  const staleOnly = Boolean(input.staleOnly);

  return { stateCode, districtQuery, hazard, category, staleOnly };
}

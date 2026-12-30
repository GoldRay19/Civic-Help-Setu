/**
 * @file schema.js
 * @description Domain constants, schema version, enums, and defaults for the
 * Public Transport Accessibility Audit and Barrier Resolution Portal (#6897, #6917).
 *
 * Scope boundary: Informational navigation aid only. It is not a government
 * service, legal determination, emergency dispatch system, or guarantee of
 * eligibility or resolution outcome.
 */

export const ISSUE_NUMBER = 6897;
export const RELATED_ISSUES = Object.freeze([6897, 6917]);
export const VALID_TAB_IDS = Object.freeze(['workflow', 'authorities', 'drafts', 'sources']);
export const SCHEMA_VERSION = '1.0.0';
export const STORAGE_KEY = 'chs_ptabp_6897_v1';
export const MAX_LOCAL_DRAFTS = 25;
export const STALE_AFTER_DAYS = 180;
export const REFERENCE_DATE_ISO = '2026-12-30';

export const CORRECTION_REPORT_URL =
  'https://github.com/GoldRay19/Civic-Help-Setu/issues/new';

export const SCOPE_DISCLAIMER = Object.freeze({
  heading: 'Information and navigation aid only',
  body:
    'Civic Help Setu does not operate transport services, receive official complaints, approve retrofits, issue legal determinations, dispatch emergency responders, or guarantee outcomes. All drafts remain inside your browser unless you export and submit them yourself on an official portal.',
  emergencyNote:
    'For immediate danger, severe injury, or a life-safety emergency at a transit site, do not wait for this guide — call 112 (India national emergency number) or contact on-site station/police staff directly.',
});

export const AUTHORITY_LEVELS = Object.freeze([
  { id: 'local', label: 'Local Body / Operator', order: 1 },
  { id: 'district', label: 'District', order: 2 },
  { id: 'state', label: 'State / UT', order: 3 },
  { id: 'central', label: 'Central / National', order: 4 },
]);

export const FRESHNESS_STATUSES = Object.freeze({
  verified: {
    id: 'verified',
    label: 'Verified',
    shortLabel: 'Verified',
    description: 'Source metadata checked within the 180-day review window with no active conflict recorded.',
  },
  outdated: {
    id: 'outdated',
    label: 'Outdated',
    shortLabel: 'Outdated',
    description: 'Last verified more than 180 days ago. Confirm current rules on the official portal before acting.',
  },
  conflicting: {
    id: 'conflicting',
    label: 'Conflicting',
    shortLabel: 'Conflict',
    description: 'Two published notices or guidance versions disagree. Rely on the newest Gazette/statutory rule and verify directly.',
  },
  incomplete: {
    id: 'incomplete',
    label: 'Incomplete',
    shortLabel: 'Incomplete',
    description: 'Some jurisdiction details (such as local office SLA or verified URL) are missing from this catalog entry.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Unavailable',
    shortLabel: 'Unavailable',
    description: 'No live verified official link is currently available. Do not guess URLs; use verified fallback channels.',
  },
});

export const TRANSPORT_MODES = Object.freeze([
  {
    id: 'city_bus_fleet',
    label: 'City / State Bus Vehicle',
    examples: 'Boarding ramp, low-floor step, wheelchair bay, audio stop announcements, priority seat signage.',
  },
  {
    id: 'bus_stop_shelter',
    label: 'Bus Stop / Shelter / Terminal',
    examples: 'Broken curb ramp, missing tactile paving, obstructed shelter, absent timetable contrast, poor lighting.',
  },
  {
    id: 'metro_rapid_transit',
    label: 'Metro / Rapid Transit Station',
    examples: 'Out-of-service lift, malfunctioning platform screen gate, tactile path gap, inaccessible AFC gate.',
  },
  {
    id: 'rail_station_coach',
    label: 'Railway Station / Coach',
    examples: 'Platform gap, Divyangjan coach ramp, broken elevator/escalator, inaccessible foot-over-bridge.',
  },
  {
    id: 'paratransit_interchange',
    label: 'Interchange / Feeder Hub',
    examples: 'Missing step-free transfer between bus and metro/rail, blocked drop-off bay, unsafe crossing.',
  },
  {
    id: 'pedestrian_last_mile',
    label: 'Last-Mile Footpath / Approach',
    examples: 'Encroached footpath to stop, missing curb cut, open drain, unguarded signal crossing.',
  },
]);

export const BARRIER_CATEGORIES = Object.freeze([
  { id: 'step_free_access', label: 'Step-free access (ramp / lift / curb)' },
  { id: 'tactile_wayfinding', label: 'Tactile paving / signage / contrast' },
  { id: 'audio_visual_info', label: 'Audio / visual arrival & stop announcements' },
  { id: 'boarding_assistance', label: 'Boarding refusal / staff assistance issue' },
  { id: 'reserved_space', label: 'Priority seat / wheelchair bay obstruction' },
  { id: 'toilet_lighting_safety', label: 'Accessible toilet / lighting / safety hazard' },
  { id: 'digital_ticketing', label: 'Inaccessible app, kiosk, or concession portal' },
]);

export const JURISDICTION_AREA_TYPES = Object.freeze([
  { id: 'metro_city', label: 'Metropolitan / Municipal Corporation area' },
  { id: 'district_town', label: 'Municipality / District town' },
  { id: 'rural_block', label: 'Rural / Block / Gram Panchayat route' },
  { id: 'unsure', label: 'Not sure of local body boundary' },
]);

export const OPERATOR_TYPES = Object.freeze([
  { id: 'public_undertaking', label: 'State / City public operator (STU, Metro, Railways)' },
  { id: 'private_contracted', label: 'Private operator under public permit / contract' },
  { id: 'municipal_agency', label: 'Municipal / Urban Local Body / PWD infrastructure' },
  { id: 'unknown', label: 'Unknown operator or shared jurisdiction' },
]);

export const URGENCY_LEVELS = Object.freeze([
  { id: 'routine_audit', label: 'Routine accessibility barrier or retrofit gap' },
  { id: 'recurring_denial', label: 'Recurring barrier or denied boarding assistance' },
  { id: 'active_hazard', label: 'Physical safety hazard (non-emergency; call 112 if immediate danger)' },
]);

export const DRAFT_STAGES = Object.freeze([
  { id: 'audit_observed', label: 'Observed locally (not submitted)' },
  { id: 'packet_ready', label: 'Evidence packet prepared' },
  { id: 'submitted_officially', label: 'Self-submitted on official portal' },
  { id: 'awaiting_inspection', label: 'Awaiting authority inspection' },
  { id: 'escalated', label: 'Escalated to next authority level' },
  { id: 'resolved_verified', label: 'Resident re-checked fix on site' },
]);

export const PROHIBITED_PERSONAL_DATA_NOTE =
  'Do not enter Aadhaar, PAN, passport, voter ID, UDID/disability certificate numbers, bank/UPI details, OTPs, passwords, PNR/ticket IDs, phone numbers, email addresses, house numbers, or exact GPS coordinates. Automated redaction scrubs common patterns, but always review text before exporting.';

export function createDefaultAnswers() {
  return {
    stateId: 'maharashtra',
    areaType: 'metro_city',
    transportMode: 'bus_stop_shelter',
    barrierCategory: 'step_free_access',
    operatorType: 'public_undertaking',
    urgency: 'routine_audit',
    hasPreviousRef: false,
    disagreementObserved: false,
  };
}

export function createEmptyDraft(answers = createDefaultAnswers()) {
  return {
    id: '',
    shortTitle: '',
    generalLandmark: '',
    stateId: answers.stateId,
    areaType: answers.areaType,
    transportMode: answers.transportMode,
    barrierCategory: answers.barrierCategory,
    operatorType: answers.operatorType,
    urgency: answers.urgency,
    observedDate: '',
    stage: 'audit_observed',
    factualObservation: '',
    publicLocationConfirmed: false,
    excludeSensitiveDataConfirmed: false,
    dataKind: 'local_draft_only',
    publicSubmission: false,
    updatedAt: '',
  };
}

export function createDefaultPortalState() {
  const answers = createDefaultAnswers();
  return {
    schemaVersion: SCHEMA_VERSION,
    answers,
    checkedDocumentIds: [],
    drafts: [],
    activeTab: 'workflow',
    activeStageId: 'stage_observe',
    acknowledgedSafetyNotice: false,
  };
}

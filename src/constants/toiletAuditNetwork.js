/**
 * Constants and policy configuration for the Public Toilet Availability,
 * Accessibility and Maintenance Audit Network (#4317).
 *
 * Shared between browser UI and Node ESM serverless handlers (no DOM imports).
 */

export const TOILET_AUDIT_SCHEMA_VERSION = '2.0.0';
export const TOILET_AUDIT_CATALOG_VERSION = '2026.12.24';
export const TOILET_AUDIT_DRAFT_SCHEMA_VERSION = 1;

export const TOILET_AUDIT_DRAFT_STORAGE_PREFIX = 'civicbridge_toilet_audit_draft_v1';
export const TOILET_AUDIT_CORRECTION_QUEUE_KEY = 'civicbridge_toilet_audit_pending_corrections_v1';

export const RECORD_TYPES = Object.freeze({
  FACILITY_AUDIT: 'facility_audit',
  AUTHORITY_PATHWAY: 'authority_pathway',
  ACCESSIBILITY_STANDARD: 'accessibility_standard',
});

export const RECORD_TYPE_LABELS = Object.freeze({
  [RECORD_TYPES.FACILITY_AUDIT]: 'Public Toilet Facility Audit Record',
  [RECORD_TYPES.AUTHORITY_PATHWAY]: 'Official Authority & Grievance Pathway',
  [RECORD_TYPES.ACCESSIBILITY_STANDARD]: 'Accessibility & Maintenance Standard',
});

export const AUTHORITY_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  MUNICIPAL: 'municipal',
  INSTITUTIONAL: 'institutional',
});

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  [AUTHORITY_LEVELS.CENTRAL]: 'Central Government',
  [AUTHORITY_LEVELS.STATE]: 'State / UT Government',
  [AUTHORITY_LEVELS.DISTRICT]: 'District Administration',
  [AUTHORITY_LEVELS.MUNICIPAL]: 'Municipal / Urban Local Body',
  [AUTHORITY_LEVELS.INSTITUTIONAL]: 'Institutional / Transit Operator',
});

/**
 * Six core audit dimensions named in Issue #4317.
 */
export const AUDIT_DIMENSIONS = Object.freeze({
  OPENING_STATUS: 'opening_status',
  ACCESSIBILITY: 'accessibility',
  WATER: 'water',
  CLEANLINESS: 'cleanliness',
  SAFETY: 'safety',
  MAINTENANCE_RESPONSE: 'maintenance_response',
});

export const AUDIT_DIMENSION_LABELS = Object.freeze({
  [AUDIT_DIMENSIONS.OPENING_STATUS]: 'Opening status & hours',
  [AUDIT_DIMENSIONS.ACCESSIBILITY]: 'Accessible facilities & approach',
  [AUDIT_DIMENSIONS.WATER]: 'Water & handwashing',
  [AUDIT_DIMENSIONS.CLEANLINESS]: 'Cleanliness & consumables',
  [AUDIT_DIMENSIONS.SAFETY]: 'Safety, lighting & locks',
  [AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE]: 'Maintenance response & escalation',
});

export const SEARCH_CATEGORIES = Object.freeze({
  ...AUDIT_DIMENSIONS,
  GRIEVANCE_PATHWAY: 'grievance_pathway',
  ACCESSIBILITY_STANDARD: 'accessibility_standard',
  RECORD_ACCESS_RTI: 'record_access_rti',
});

export const SEARCH_CATEGORY_LABELS = Object.freeze({
  [SEARCH_CATEGORIES.OPENING_STATUS]: 'Opening Status',
  [SEARCH_CATEGORIES.ACCESSIBILITY]: 'Accessibility',
  [SEARCH_CATEGORIES.WATER]: 'Water & Handwashing',
  [SEARCH_CATEGORIES.CLEANLINESS]: 'Cleanliness',
  [SEARCH_CATEGORIES.SAFETY]: 'Safety & Lighting',
  [SEARCH_CATEGORIES.MAINTENANCE_RESPONSE]: 'Maintenance Response',
  [SEARCH_CATEGORIES.GRIEVANCE_PATHWAY]: 'Grievance Pathway',
  [SEARCH_CATEGORIES.ACCESSIBILITY_STANDARD]: 'Accessibility Standard',
  [SEARCH_CATEGORIES.RECORD_ACCESS_RTI]: 'Public Records / RTI',
});

export const VERIFICATION_STATUS = Object.freeze({
  VERIFIED: 'verified',
  NEEDS_VERIFICATION: 'needs_verification',
  CONFLICTING: 'conflicting',
  UNVERIFIED: 'unverified',
  RETIRED: 'retired',
});

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  [VERIFICATION_STATUS.VERIFIED]: 'Source verified',
  [VERIFICATION_STATUS.NEEDS_VERIFICATION]: 'Needs verification',
  [VERIFICATION_STATUS.CONFLICTING]: 'Conflicting source details',
  [VERIFICATION_STATUS.UNVERIFIED]: 'Unverified / incomplete',
  [VERIFICATION_STATUS.RETIRED]: 'Retired record',
});

/**
 * Explicit data-quality state for individual facts so unsupported, missing,
 * conflicting, and unverified details are never guessed.
 */
export const FIELD_DATA_STATUS = Object.freeze({
  VERIFIED: 'verified',
  UNSUPPORTED: 'unsupported',
  MISSING: 'missing',
  CONFLICTING: 'conflicting',
  UNVERIFIED: 'unverified',
});

export const FIELD_DATA_STATUS_LABELS = Object.freeze({
  [FIELD_DATA_STATUS.VERIFIED]: 'Verified from cited source',
  [FIELD_DATA_STATUS.UNSUPPORTED]: 'Not supported / not published by source',
  [FIELD_DATA_STATUS.MISSING]: 'Missing — not recorded',
  [FIELD_DATA_STATUS.CONFLICTING]: 'Conflicting information across sources',
  [FIELD_DATA_STATUS.UNVERIFIED]: 'Unverified observation',
});

/**
 * Configurable freshness intervals (in days) based on information volatility.
 */
export const FRESHNESS_TIERS = Object.freeze({
  LIVE_STATUS: 'live_status',
  MAINTENANCE_RESPONSE: 'maintenance_response',
  MUNICIPAL_DIRECTORY: 'municipal_directory',
  ACCESSIBILITY_STANDARD: 'accessibility_standard',
});

export const DEFAULT_FRESHNESS_INTERVALS_DAYS = Object.freeze({
  [FRESHNESS_TIERS.LIVE_STATUS]: 7,
  [FRESHNESS_TIERS.MAINTENANCE_RESPONSE]: 30,
  [FRESHNESS_TIERS.MUNICIPAL_DIRECTORY]: 90,
  [FRESHNESS_TIERS.ACCESSIBILITY_STANDARD]: 180,
});

export const REVIEW_ACTIONS = Object.freeze({
  APPROVE: 'approve',
  MARK_NEEDS_CORRECTION: 'mark_needs_correction',
  RETIRE: 'retire',
  REOPEN: 'reopen',
});

export const REVIEW_ACTION_LABELS = Object.freeze({
  [REVIEW_ACTIONS.APPROVE]: 'Approve source record',
  [REVIEW_ACTIONS.MARK_NEEDS_CORRECTION]: 'Flag needs correction',
  [REVIEW_ACTIONS.RETIRE]: 'Retire record',
  [REVIEW_ACTIONS.REOPEN]: 'Reopen for verification',
});

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  [VERIFICATION_STATUS.UNVERIFIED]: [
    REVIEW_ACTIONS.APPROVE,
    REVIEW_ACTIONS.MARK_NEEDS_CORRECTION,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.NEEDS_VERIFICATION]: [
    REVIEW_ACTIONS.APPROVE,
    REVIEW_ACTIONS.MARK_NEEDS_CORRECTION,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.CONFLICTING]: [
    REVIEW_ACTIONS.APPROVE,
    REVIEW_ACTIONS.MARK_NEEDS_CORRECTION,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.VERIFIED]: [
    REVIEW_ACTIONS.MARK_NEEDS_CORRECTION,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.RETIRED]: [
    REVIEW_ACTIONS.REOPEN,
  ],
});

/**
 * Validated Indian jurisdiction references used for multi-state catalog checks.
 */
export const VALID_JURISDICTION_CODES = Object.freeze({
  'IN-CENTRAL': { level: AUTHORITY_LEVELS.CENTRAL, state: 'India (Central)', label: 'Central / National' },
  'IN-KA': { level: AUTHORITY_LEVELS.STATE, state: 'Karnataka', label: 'Karnataka' },
  'IN-KA-BBMP': { level: AUTHORITY_LEVELS.MUNICIPAL, state: 'Karnataka', district: 'Bengaluru Urban', label: 'Bengaluru — BBMP' },
  'IN-KA-BMRCL': { level: AUTHORITY_LEVELS.INSTITUTIONAL, state: 'Karnataka', district: 'Bengaluru Urban', label: 'Bengaluru — BMRCL Metro' },
  'IN-DL': { level: AUTHORITY_LEVELS.STATE, state: 'Delhi', label: 'Delhi (NCT)' },
  'IN-DL-NDMC': { level: AUTHORITY_LEVELS.MUNICIPAL, state: 'Delhi', district: 'New Delhi', label: 'New Delhi — NDMC' },
  'IN-DL-MCD': { level: AUTHORITY_LEVELS.MUNICIPAL, state: 'Delhi', district: 'Delhi', label: 'Delhi — MCD' },
  'IN-MH': { level: AUTHORITY_LEVELS.STATE, state: 'Maharashtra', label: 'Maharashtra' },
  'IN-MH-BMC': { level: AUTHORITY_LEVELS.MUNICIPAL, state: 'Maharashtra', district: 'Mumbai', label: 'Mumbai — BMC' },
  'IN-MH-PMC': { level: AUTHORITY_LEVELS.MUNICIPAL, state: 'Maharashtra', district: 'Pune', label: 'Pune — PMC' },
  'IN-TS': { level: AUTHORITY_LEVELS.STATE, state: 'Telangana', label: 'Telangana' },
  'IN-TS-GHMC': { level: AUTHORITY_LEVELS.MUNICIPAL, state: 'Telangana', district: 'Hyderabad', label: 'Hyderabad — GHMC' },
});

/**
 * End-to-end audit workflow mapped explicitly to Central, State, District,
 * Municipal, or Institutional authorities.
 */
export const WORKFLOW_AUTHORITY_STEPS = Object.freeze([
  {
    step: 1,
    id: 'locate_and_check_status',
    title: 'Check posted facility hours, fee notice & current access status',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    responsibleBody: 'Municipal Corporation / Urban Local Body (or Transit Operator for station toilets)',
    actionSummary: 'Verify opening hours, fee notice board, accessible stall signage, and temporary closure notices at the facility or in the municipal directory.',
    officialDestinationLabel: 'SBM-Urban Portal',
    officialUrl: 'https://sbmurban.org/',
  },
  {
    step: 2,
    id: 'record_neutral_observation',
    title: 'Record neutral facility-level audit observations (no personal data)',
    authorityLevel: AUTHORITY_LEVELS.INSTITUTIONAL,
    responsibleBody: 'On-site Facility Operator / Caretaker Desk (for immediate spot issues)',
    actionSummary: 'Complete the 6-dimension checklist covering opening status, accessibility, water, cleanliness, safety, and maintenance notice boards. Avoid photographing faces or naming staff.',
    officialDestinationLabel: 'Harmonised Accessibility Guide (NIUA)',
    officialUrl: 'https://niua.org/harmonised-guide/chapter-1',
  },
  {
    step: 3,
    id: 'file_local_maintenance_grievance',
    title: 'Submit maintenance or hygiene complaint to the local authority',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    responsibleBody: 'Responsible ULB Sanitation Wing (e.g. BBMP 1533, NDMC 1533, MCD 311, BMC 1916, GHMC, PMC)',
    actionSummary: 'Leave Civic Help Setu and submit through the official municipal helpline, portal, or Swachhata-MoHUA (1969). Save only the acknowledgement reference privately.',
    officialDestinationLabel: 'Swachh Bharat Mission (Urban)',
    officialUrl: 'https://sbmurban.org/',
  },
  {
    step: 4,
    id: 'accessibility_non_compliance_escalation',
    title: 'Escalate unresolved accessibility barriers under RPwD Rules',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    responsibleBody: 'State Commissioner for Persons with Disabilities / State Urban Development Department',
    actionSummary: 'If step-free access, door width, grab bars, or accessible stalls remain unavailable despite local notice, consult your State Commissioner for Persons with Disabilities or DEPwD guidance.',
    officialDestinationLabel: 'DEPwD (Divyangjan)',
    officialUrl: 'https://divyangjan.depwd.gov.in/',
  },
  {
    step: 5,
    id: 'district_public_grievance_review',
    title: 'Escalate repeated service outages or unresolved ward complaints',
    authorityLevel: AUTHORITY_LEVELS.DISTRICT,
    responsibleBody: 'District Collector / District Public Grievance Redressal Cell',
    actionSummary: 'For persistent multi-week outages outside municipal self-resolution or unaddressed ward escalations, check your District Administration public grievance portal or collectorate desk.',
    officialDestinationLabel: 'Government Services Portal (India)',
    officialUrl: 'https://services.india.gov.in/',
  },
  {
    step: 6,
    id: 'central_grievance_or_records',
    title: 'Central escalation (CPGRAMS) or certified maintenance records (RTI)',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    responsibleBody: 'DARPG (CPGRAMS) for participating central/state bodies; respective Public Information Officer (RTI)',
    actionSummary: 'Use CPGRAMS only for eligible public authority grievances (not RTI queries or court matters). Request certified O&M contracts or inspection logs from the relevant municipal or central PIO.',
    officialDestinationLabel: 'CPGRAMS Official Portal',
    officialUrl: 'https://pgportal.gov.in/',
  },
]);

/**
 * Neutral checklist items across all 6 dimensions.
 */
export const AUDIT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-open-hours-posted',
    dimension: AUDIT_DIMENSIONS.OPENING_STATUS,
    label: 'Opening hours and fee policy board posted clearly at the entrance',
    plainHint: 'Note whether the posted hours match whether the door was open when observed.',
  },
  {
    id: 'chk-open-status-matches',
    dimension: AUDIT_DIMENSIONS.OPENING_STATUS,
    label: 'Facility accessible during posted hours (or closure notice with date displayed)',
    plainHint: 'Describe locked gates or handwritten repair notices factually without guessing intent.',
  },
  {
    id: 'chk-access-step-free',
    dimension: AUDIT_DIMENSIONS.ACCESSIBILITY,
    label: 'Step-free approach route and ramp without blocked thresholds',
    plainHint: 'Check whether footpath, gate, and entrance can be traversed without steps.',
  },
  {
    id: 'chk-access-cabin-features',
    dimension: AUDIT_DIMENSIONS.ACCESSIBILITY,
    label: 'Accessible cabin unlocked with grab bars, sufficient door width, and clear space',
    plainHint: 'Record only what you directly observed; mark "unable to inspect" if locked.',
  },
  {
    id: 'chk-water-running',
    dimension: AUDIT_DIMENSIONS.WATER,
    label: 'Running water available in flush, taps, and handwashing area',
    plainHint: 'Distinguish completely dry taps from low pressure or intermittent supply.',
  },
  {
    id: 'chk-water-handwashing',
    dimension: AUDIT_DIMENSIONS.WATER,
    label: 'Handwashing sink functional and soap / drying notice present',
    plainHint: 'Note clogged basins or missing soap separately from water outage.',
  },
  {
    id: 'chk-clean-floor-fixtures',
    dimension: AUDIT_DIMENSIONS.CLEANLINESS,
    label: 'Floors, toilets, and waste bins maintained in usable hygienic condition',
    plainHint: 'Use neutral descriptions (e.g., "standing water near stall 2") instead of blame.',
  },
  {
    id: 'chk-clean-sanitary-disposal',
    dimension: AUDIT_DIMENSIONS.CLEANLINESS,
    label: 'Covered waste bin and menstrual hygiene disposal / dispenser status checked',
    plainHint: 'Mark not applicable if not listed for that facility type.',
  },
  {
    id: 'chk-safety-lighting',
    dimension: AUDIT_DIMENSIONS.SAFETY,
    label: 'Entrance approach, corridor, and interior cabin lighting working',
    plainHint: 'Especially note unlit evening approaches or exposed wiring hazards.',
  },
  {
    id: 'chk-safety-locks',
    dimension: AUDIT_DIMENSIONS.SAFETY,
    label: 'Interior door latches / locks secure and privacy partitions intact',
    plainHint: 'Do not photograph people, faces, or occupied cabins.',
  },
  {
    id: 'chk-maint-contact-posted',
    dimension: AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE,
    label: 'Managing authority name, complaint helpline, or cleaning log board visible',
    plainHint: 'Record only official authority desk numbers; never copy caretaker personal phone numbers.',
  },
  {
    id: 'chk-maint-prior-followup',
    dimension: AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE,
    label: 'Prior complaint or closure status checked against official acknowledgement',
    plainHint: 'Keep private acknowledgement numbers out of public notes or shared screenshots.',
  },
]);

/**
 * Evidence upload constraints (local-only processing; no server binary uploads).
 */
export const MAX_AUDIT_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AUDIT_EVIDENCE_COUNT = 5;
export const MAX_AUDIT_IMAGE_DIMENSION = 4096;

export const ALLOWED_AUDIT_EVIDENCE_EXTENSIONS = Object.freeze([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
]);

export const ALLOWED_AUDIT_EVIDENCE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const CORRECTION_REASONS = Object.freeze([
  'stale_source_url',
  'incorrect_hours_or_status',
  'accessibility_details_changed',
  'authority_jurisdiction_changed',
  'conflicting_official_circular',
  'duplicate_record',
  'facility_decommissioned',
  'missing_or_incorrect_date',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  stale_source_url: 'Broken or outdated official source URL',
  incorrect_hours_or_status: 'Opening hours, fee, or closure status differs',
  accessibility_details_changed: 'Accessibility features or ramp details changed',
  authority_jurisdiction_changed: 'Responsible authority or ward changed',
  conflicting_official_circular: 'Conflicting official circular or portal notice',
  duplicate_record: 'Duplicate facility or authority listing',
  facility_decommissioned: 'Facility permanently closed or removed',
  missing_or_incorrect_date: 'Missing or incorrect publication / verification date',
});

export const SORT_OPTIONS = Object.freeze({
  RELEVANCE: 'relevance',
  VERIFIED_NEWEST: 'verified_newest',
  TITLE_ASC: 'title_asc',
  ID_ASC: 'id_asc',
});

export const SORT_OPTION_LABELS = Object.freeze({
  [SORT_OPTIONS.RELEVANCE]: 'Match relevance (then ID)',
  [SORT_OPTIONS.VERIFIED_NEWEST]: 'Most recently verified',
  [SORT_OPTIONS.TITLE_ASC]: 'Title (A–Z)',
  [SORT_OPTIONS.ID_ASC]: 'Record ID (A–Z)',
});

/**
 * Forbidden patterns for zero-PII enforcement on notes, observations, and public corrections.
 */
export const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { id: 'indian_phone', label: 'mobile phone number', regex: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { id: 'email', label: 'email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
  { id: 'credential', label: 'password, OTP, or payment credential wording', regex: /\b(?:password|passwd|otp|cvv|upi\s*pin|debit\s*card|credit\s*card|private_key|secret_key|auth_token)\b/i },
]);

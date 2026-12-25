/**
 * Versioned schema constants and policy definitions for the Public Toilet
 * Availability, Accessibility and Maintenance Audit Network (#4317).
 *
 * Shared cleanly between the React client and Node ESM serverless handlers.
 * No DOM imports.
 */

export const TOILET_AUDIT_SCHEMA_VERSION = '2.0.0';
export const TOILET_AUDIT_CATALOG_VERSION = '2026.12.24';
export const TOILET_AUDIT_DRAFT_SCHEMA_VERSION = 1;

export const TOILET_AUDIT_DRAFT_PREFIX = 'civicbridge_toilet_audit_draft_v1';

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
 * Explicit quality state for individual facts so unsupported, missing,
 * conflicting, and unverified details are never silently fabricated.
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
  [FIELD_DATA_STATUS.UNSUPPORTED]: 'Not published / unsupported by source',
  [FIELD_DATA_STATUS.MISSING]: 'Missing — not recorded',
  [FIELD_DATA_STATUS.CONFLICTING]: 'Conflicting across official sources',
  [FIELD_DATA_STATUS.UNVERIFIED]: 'Unverified observation',
});

/**
 * Configurable freshness thresholds (days) based on information volatility.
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

export const FRESHNESS_TIER_LABELS = Object.freeze({
  [FRESHNESS_TIERS.LIVE_STATUS]: 'Live status & closures (7 days)',
  [FRESHNESS_TIERS.MAINTENANCE_RESPONSE]: 'Maintenance response details (30 days)',
  [FRESHNESS_TIERS.MUNICIPAL_DIRECTORY]: 'Municipal directory record (90 days)',
  [FRESHNESS_TIERS.ACCESSIBILITY_STANDARD]: 'Statutory / national standard (180 days)',
});

export const REVIEW_ACTIONS = Object.freeze({
  APPROVE: 'approve',
  MARK_NEEDS_VERIFICATION: 'mark_needs_verification',
  MARK_CONFLICTING: 'mark_conflicting',
  RETIRE: 'retire',
  REOPEN: 'reopen',
});

export const REVIEW_ACTION_LABELS = Object.freeze({
  [REVIEW_ACTIONS.APPROVE]: 'Approve as source verified',
  [REVIEW_ACTIONS.MARK_NEEDS_VERIFICATION]: 'Flag as needs verification',
  [REVIEW_ACTIONS.MARK_CONFLICTING]: 'Flag conflicting official details',
  [REVIEW_ACTIONS.RETIRE]: 'Retire record',
  [REVIEW_ACTIONS.REOPEN]: 'Reopen retired record for review',
});

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  [VERIFICATION_STATUS.UNVERIFIED]: [
    REVIEW_ACTIONS.APPROVE,
    REVIEW_ACTIONS.MARK_NEEDS_VERIFICATION,
    REVIEW_ACTIONS.MARK_CONFLICTING,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.NEEDS_VERIFICATION]: [
    REVIEW_ACTIONS.APPROVE,
    REVIEW_ACTIONS.MARK_CONFLICTING,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.CONFLICTING]: [
    REVIEW_ACTIONS.APPROVE,
    REVIEW_ACTIONS.MARK_NEEDS_VERIFICATION,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.VERIFIED]: [
    REVIEW_ACTIONS.MARK_NEEDS_VERIFICATION,
    REVIEW_ACTIONS.MARK_CONFLICTING,
    REVIEW_ACTIONS.RETIRE,
  ],
  [VERIFICATION_STATUS.RETIRED]: [
    REVIEW_ACTIONS.REOPEN,
  ],
});

export const VALID_JURISDICTION_CODES = Object.freeze([
  'IN-CENTRAL',
  'IN-STATE-GENERIC',
  'IN-KA-BBMP',
  'IN-KA-BMRCL',
  'IN-DL-NDMC',
  'IN-DL-MCD',
  'IN-MH-BMC',
  'IN-MH-PMC',
  'IN-TS-GHMC',
]);

/**
 * End-to-end audit steps mapped to the responsible level of government or
 * facility operator.
 */
export const WORKFLOW_AUTHORITY_STEPS = Object.freeze([
  {
    id: 'check_facility_status_and_fees',
    stepNumber: 1,
    level: AUTHORITY_LEVELS.MUNICIPAL,
    levelLabel: 'Municipal / Institutional',
    title: 'Check posted hours, user fee notice & access status',
    authorityName: 'Urban Local Body (ULB) Sanitation Wing or Transit Facility Operator',
    destinationLabel: 'Swachh Bharat Mission (Urban) Portal',
    destinationUrl: 'https://sbmurban.org/',
    boundaryNote: 'Posted schedules and online records do not guarantee live open status on arrival.',
    dimension: AUDIT_DIMENSIONS.OPENING_STATUS,
  },
  {
    id: 'record_neutral_observations',
    stepNumber: 2,
    level: AUTHORITY_LEVELS.INSTITUTIONAL,
    levelLabel: 'Institutional',
    title: 'Record neutral 6-dimension facility observations',
    authorityName: 'On-site Facility Management Desk / Accessibility Review Volunteer',
    destinationLabel: 'Ministry of Housing & Urban Affairs — SBM-U',
    destinationUrl: 'https://sbmurban.org/',
    boundaryNote: 'Observations remain unverified user notes until inspected by an authorized body.',
    dimension: AUDIT_DIMENSIONS.CLEANLINESS,
  },
  {
    id: 'file_local_maintenance_grievance',
    stepNumber: 3,
    level: AUTHORITY_LEVELS.MUNICIPAL,
    levelLabel: 'Municipal',
    title: 'Submit water, lighting, lock, or cleanliness grievance',
    authorityName: 'Municipal Corporation Grievance Portal / Swachhata-MoHUA Helpline (1969)',
    destinationLabel: 'SBM-Urban Portal (Helpline 1969)',
    destinationUrl: 'https://sbmurban.org/',
    boundaryNote: 'Submit directly on your municipal portal or 1969. Civic Help Setu does not file complaints.',
    dimension: AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE,
  },
  {
    id: 'accessibility_standards_and_escalation',
    stepNumber: 4,
    level: AUTHORITY_LEVELS.CENTRAL,
    levelLabel: 'Central / State Statutory',
    title: 'Reference accessibility standards & escalate persistent barriers',
    authorityName: 'Department of Empowerment of Persons with Disabilities (DePwD) / State Commissioner (PwD)',
    destinationLabel: 'DePwD Official Portal',
    destinationUrl: 'https://divyangjan.depwd.gov.in/',
    boundaryNote: 'State Commissioner offices vary by state; verify the official state directory before filing.',
    dimension: AUDIT_DIMENSIONS.ACCESSIBILITY,
  },
  {
    id: 'district_and_state_escalation',
    stepNumber: 5,
    level: AUTHORITY_LEVELS.DISTRICT,
    levelLabel: 'District / State',
    title: 'Escalate unresolved public health or safety hazards',
    authorityName: 'District Collector / District Magistrate Public Grievance Cell & State Urban Development Dept.',
    destinationLabel: 'CPGRAMS (Centralized Public Grievance Portal)',
    destinationUrl: 'https://pgportal.gov.in/',
    boundaryNote: 'CPGRAMS covers Central departments and routes eligible state/municipal references where supported.',
    dimension: AUDIT_DIMENSIONS.SAFETY,
  },
  {
    id: 'request_inspection_records_rti',
    stepNumber: 6,
    level: AUTHORITY_LEVELS.STATE,
    levelLabel: 'Central / State / Municipal',
    title: 'Request cleaning logs, O&M contracts, or audit reports',
    authorityName: 'Designated Public Information Officer (PIO) of the owning ULB or Central ministry',
    destinationLabel: 'RTI Online (Central Ministries)',
    destinationUrl: 'https://rtionline.gov.in/',
    boundaryNote: 'RTI Online covers Central public authorities; state/municipal RTI portals differ by state.',
    dimension: AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE,
  },
]);

export const AUDIT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-open-hours-posted',
    dimension: AUDIT_DIMENSIONS.OPENING_STATUS,
    label: 'Posted opening hours and any closure notice visible at entrance',
    plainHint: 'Note if the door is locked during posted hours; do not speculate on why.',
  },
  {
    id: 'chk-open-fee-notice',
    dimension: AUDIT_DIMENSIONS.OPENING_STATUS,
    label: 'User fee chart (free or pay-and-use) visibly displayed',
    plainHint: 'Record only the posted notice; never record staff names or personal numbers.',
  },
  {
    id: 'chk-access-stepfree',
    dimension: AUDIT_DIMENSIONS.ACCESSIBILITY,
    label: 'Step-free approach or ramp with handrails unobstructed',
    plainHint: 'Mark "unable to verify" if blocked temporarily or outside your view.',
  },
  {
    id: 'chk-access-cabin',
    dimension: AUDIT_DIMENSIONS.ACCESSIBILITY,
    label: 'Accessible cabin unlocked, wide enough for wheelchair turning, grab bars firm',
    plainHint: 'Avoid photographing occupied cabins or identifiable visitors.',
  },
  {
    id: 'chk-water-running',
    dimension: AUDIT_DIMENSIONS.WATER,
    label: 'Running water available in flush, taps, and handwashing sink',
    plainHint: 'Distinguish completely dry supply from low pressure.',
  },
  {
    id: 'chk-water-soap',
    dimension: AUDIT_DIMENSIONS.WATER,
    label: 'Functional washbasin drain with soap / handwashing facility',
    plainHint: 'Record clogged drains separately from water supply outages.',
  },
  {
    id: 'chk-clean-fixtures',
    dimension: AUDIT_DIMENSIONS.CLEANLINESS,
    label: 'Floors, pans/commodes, and surroundings maintained in hygienic usable state',
    plainHint: 'Use neutral factual phrasing (e.g., "standing water outside stall 2").',
  },
  {
    id: 'chk-clean-waste-mhm',
    dimension: AUDIT_DIMENSIONS.CLEANLINESS,
    label: 'Covered waste bin and menstrual hygiene disposal / dispenser status checked',
    plainHint: 'Mark not applicable if the facility is a standalone urinal.',
  },
  {
    id: 'chk-safety-lighting',
    dimension: AUDIT_DIMENSIONS.SAFETY,
    label: 'Entrance approach, corridor, and cabin lighting working with no exposed wiring',
    plainHint: 'Note unlit evening walkways objectively.',
  },
  {
    id: 'chk-safety-locks',
    dimension: AUDIT_DIMENSIONS.SAFETY,
    label: 'Interior door latches / locks secure and privacy partitions intact',
    plainHint: 'Do not enter unsafe areas solely to complete the checklist.',
  },
  {
    id: 'chk-maint-board',
    dimension: AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE,
    label: 'Managing authority name, cleaning schedule board, or helpline posted',
    plainHint: 'Copy only official desk helplines, never caretaker personal phones.',
  },
  {
    id: 'chk-maint-followup',
    dimension: AUDIT_DIMENSIONS.MAINTENANCE_RESPONSE,
    label: 'Prior maintenance notice or official acknowledgement date reviewed',
    plainHint: 'Keep personal complaint receipts out of public notes.',
  },
]);

export const MAX_AUDIT_EVIDENCE_BYTES = 5 * 1024 * 1024;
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
 * Zero-PII screening rules applied to public notes, catalog fields, corrections,
 * and maintainer review reasons.
 */
export const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { id: 'indian_phone', label: 'mobile phone number', regex: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { id: 'email', label: 'email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
  { id: 'credential', label: 'password, OTP, or payment credential wording', regex: /\b(?:password|passwd|otp|cvv|upi\s*pin|debit\s*card|credit\s*card|private_key|secret_key|auth_token)\b/i },
]);

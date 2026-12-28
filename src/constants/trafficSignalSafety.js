/**
 * Versioned constants, enumerations, freshness policies, and privacy boundaries
 * for the Traffic Signal Failure and Junction Safety Incident Coordination
 * System (#4300).
 *
 * Shared symmetrically by the React UI and the Node ESM serverless API handler.
 */

export const SIGNAL_SAFETY_SCHEMA_VERSION = '1.0.0';
export const SIGNAL_SAFETY_DRAFT_SCHEMA_VERSION = 1;
export const SIGNAL_SAFETY_API_BASE = '/api/traffic-signal-junction-safety';
export const SIGNAL_SAFETY_STORAGE_KEY = 'chs_traffic_signal_junction_safety_v1';

export const TIME_BOUND_MAX_AGE_DAYS = 14;

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central government / National Highways & ERSS 112 policy',
  state: 'State / UT Public Works, Traffic Police & State grievance portal',
  district: 'District Road Safety Committee / Collectorate / PWD Division',
  municipal: 'Municipal Corporation / ULB Engineering & City Traffic Control',
  institutional: 'Campus / Cantonment / Metro Precinct / Port / Industrial Estate',
});

export const RECORD_CATEGORIES = Object.freeze([
  'emergency_life_safety',
  'signal_fault_reporting',
  'conflicting_direction_escalation',
  'pedestrian_crossing_safety',
  'repair_status_followup',
  'state_grievance_portal',
  'district_coordination',
  'institutional_boundary',
  'highway_scope_boundary',
  'national_policy_framework',
  'central_grievance_rti',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  emergency_life_safety: 'Immediate junction life-safety emergency (112)',
  signal_fault_reporting: 'Traffic signal outage / controller fault reporting',
  conflicting_direction_escalation: 'Conflicting signal phases / traffic direction hazard',
  pedestrian_crossing_safety: 'Unsafe crossing, blank walk signal & APS accessibility',
  repair_status_followup: 'Repair status tracking & post-repair verification',
  state_grievance_portal: 'State / UT PWD & state grievance portal',
  district_coordination: 'District Road Safety Committee & multi-agency handoff',
  institutional_boundary: 'Campus / cantonment / metro / industrial estate signals',
  highway_scope_boundary: 'National Highway corridor signals (NHAI / MoRTH)',
  national_policy_framework: 'Central road safety & accessibility policy framework',
  central_grievance_rti: 'Central grievance / RTI portal (central agencies only)',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'unverified',
  'unsupported',
  'missing',
  'retired',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified public reference',
  partial: 'Partial data — confirm local traffic/municipal scope directly',
  conflicting: 'Conflicting records — verify current custodian with issuer',
  unverified: 'Unverified — maintainer review required',
  unsupported: 'Outside municipal/traffic signal repair scope',
  missing: 'Local directory contact missing',
  retired: 'Retired record',
});

export const FRESHNESS_TIERS = Object.freeze([
  'repair_status_advisory',
  'grievance_helpline',
  'signal_sop_standard',
  'accessibility_standard_guideline',
  'statutory_national_policy',
]);

/**
 * Configurable review intervals (days) based on information volatility.
 * Records past their threshold are flagged visibly and blocked from appearing
 * as current verified facts (`canPresentAsCurrentVerified: false`).
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  repair_status_advisory: 14,
  grievance_helpline: 30,
  signal_sop_standard: 60,
  accessibility_standard_guideline: 90,
  statutory_national_policy: 180,
});

export const FRESHNESS_TIER_LABELS = Object.freeze({
  repair_status_advisory: 'Active signal repair & traffic diversion advisories (14-day review)',
  grievance_helpline: 'Traffic police & municipal grievance portals (30-day review)',
  signal_sop_standard: 'Corridor signal SOPs & agency boundaries (60-day review)',
  accessibility_standard_guideline: 'Pedestrian crossing & APS design standards (90-day review)',
  statutory_national_policy: 'Central road safety & statutory portals (180-day review)',
});

export const ROAD_OWNER_OPTIONS = Object.freeze([
  'unknown',
  'municipal',
  'state_pwd',
  'national_highway',
  'district_road',
  'institutional',
]);

export const ROAD_OWNER_LABELS = Object.freeze({
  unknown: 'Unknown — confirm junction road & signal custodian before filing',
  municipal: 'Municipal Corporation / City Traffic Police street junction',
  state_pwd: 'State Public Works Department (PWD) / State Highway junction',
  national_highway: 'National Highway / Expressway corridor (NHAI / MoRTH)',
  district_road: 'District Road / Multi-agency junction (District Road Safety Committee)',
  institutional: 'Campus / Metro station / Cantonment / Port / Industrial estate junction',
});

export const INCIDENT_CATEGORIES = Object.freeze([
  'not_selected',
  'signal_blackout',
  'conflicting_signal_phases',
  'flashing_or_stuck_signal',
  'unsafe_pedestrian_crossing',
  'damaged_pole_or_wiring_hazard',
  'repair_status_discrepancy',
]);

export const INCIDENT_CATEGORY_LABELS = Object.freeze({
  not_selected: 'Select junction safety incident type…',
  signal_blackout: 'Non-functioning / dark traffic signal (complete blackout)',
  conflicting_signal_phases: 'Conflicting traffic directions (simultaneous greens or vehicle-walk clash)',
  flashing_or_stuck_signal: 'Signal stuck on one colour or unintended flashing mode',
  unsafe_pedestrian_crossing: 'Unsafe crossing, blank walk lamp, silent APS, or missing refuge',
  damaged_pole_or_wiring_hazard: 'Knocked-down signal pole, exposed electrical cable, or obscured head',
  repair_status_discrepancy: 'Repair marked complete officially, but fault persists on site',
});

export const OBSERVATION_TIME_WINDOWS = Object.freeze([
  'morning_peak',
  'midday_offpeak',
  'evening_peak',
  'night_hours',
  'continuous_observed',
]);

export const OBSERVATION_TIME_WINDOW_LABELS = Object.freeze({
  morning_peak: 'Morning peak (07:30–11:30 IST)',
  midday_offpeak: 'Midday off-peak (11:30–16:30 IST)',
  evening_peak: 'Evening peak (16:30–21:00 IST)',
  night_hours: 'Night hours (21:00–07:30 IST)',
  continuous_observed: 'Observed across multiple time windows',
});

export const JUNCTION_ARMS = Object.freeze([
  { key: 'north', label: 'North approach arm (N)', axis: 'ns' },
  { key: 'south', label: 'South approach arm (S)', axis: 'ns' },
  { key: 'east', label: 'East approach arm (E)', axis: 'ew' },
  { key: 'west', label: 'West approach arm (W)', axis: 'ew' },
  { key: 'pedestrian', label: 'Pedestrian crossings / refuge islands', axis: 'ped' },
]);

export const SIGNAL_ARM_STATES = Object.freeze([
  'Unchecked',
  'Operating normally',
  'Dark / unlit',
  'Showing green simultaneously',
  'Stuck on red or amber',
  'Pedestrian walk lamp out / APS silent',
  'Unsafe crossing / physical obstruction',
]);

export const CROSSING_SAFETY_CHECKS = Object.freeze([
  'Safe sidewalk vantage used (never entered live traffic)',
  'No exposed live electrical wires or toppled pole observed',
  'Alternative signalised or refuge crossing verified for pedestrians',
  'Affected traffic direction / crossing arm recorded neutrally',
]);

export const REPAIR_PROGRESS_STAGES = Object.freeze([
  'Preparing observation',
  'Emergency 112 flagged (immediate danger only)',
  'Submitted to Traffic Police / Municipal portal',
  'Interim traffic marshal / barrier observed',
  'Authority marked repaired — awaiting revisit',
  'Confirmed repaired on revisit',
  'Fault persists after official repair claim',
]);

export const EVIDENCE_CHECKLIST_TAGS = Object.freeze([
  'Time-bounded date & time window noted',
  'Redacted intersection photo from footpath',
  'Painted pole or controller cabinet ID (if safely visible)',
  'Official complaint acknowledgement number (kept private)',
]);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'stay-on-footpath',
    label: 'Observe only from a safe footpath or refuge — never step into traffic or open signal boxes',
  },
  {
    id: 'check-immediate-danger',
    label: 'Distinguish immediate life-safety hazards (live cables, conflicting greens -> 112) from routine maintenance',
  },
  {
    id: 'confirm-custodian',
    label: 'Identify whether the junction sits under Municipal/Traffic Police, State PWD, District, NHAI, or Institutional control',
  },
  {
    id: 'record-time-window',
    label: 'Record exact observation date and time window within the 14-day active reporting window',
  },
  {
    id: 'redact-before-save',
    label: 'Verify photos/notes omit number plates, faces, names, phone numbers, Aadhaar, and home addresses',
  },
  {
    id: 'keep-ack-private',
    label: 'Submit on the verified external portal and store your grievance acknowledgement privately',
  },
]);

export const SORT_OPTIONS = Object.freeze([
  'relevance',
  'authority_tier',
  'last_verified_desc',
  'id_asc',
]);

export const SORT_OPTION_LABELS = Object.freeze({
  relevance: 'Relevance (exact ID > title/authority > phrase/synonym, verified first)',
  authority_tier: 'Authority tier (Municipal → District → State → Central → Institutional)',
  last_verified_desc: 'Newest last-verified date first',
  id_asc: 'Record ID (A–Z)',
});

export const SUBMISSION_KINDS = Object.freeze([
  'source_correction',
  'classification_appeal',
]);

export const SUBMISSION_KIND_LABELS = Object.freeze({
  source_correction: 'Report outdated, broken, or conflicting official source',
  classification_appeal: 'Appeal automated junction custodian or safety-boundary cue',
});

export const APPEAL_TARGETS = Object.freeze([
  'source_record',
  'authority_mapping',
  'conflict_or_escalation_cue',
  'freshness_classification',
]);

export const APPEAL_TARGET_LABELS = Object.freeze({
  source_record: 'Published source link, authority name, or verification date',
  authority_mapping: 'Automated 5-tier junction custodian mapping',
  conflict_or_escalation_cue: 'Conflicting-direction or emergency boundary cue',
  freshness_classification: 'Stale / expired freshness warning state',
});

export const CORRECTION_REASONS = Object.freeze([
  'broken_official_link',
  'stale_or_outdated_guidance',
  'wrong_jurisdiction_mapping',
  'conflicting_official_circular',
  'automated_classification_dispute',
  'unavailable_authority_added',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  broken_official_link: 'Official link is broken or moved',
  stale_or_outdated_guidance: 'Portal procedure or contact details changed',
  wrong_jurisdiction_mapping: 'Wrong road custodian or Traffic Police / ULB split',
  conflicting_official_circular: 'Two official sources show conflicting guidance',
  automated_classification_dispute: 'Automated safety / escalation cue does not fit site conditions',
  unavailable_authority_added: 'Provide verified HTTPS link for an unlisted authority',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'needs_correction',
  'mark_conflicting',
  'retire',
  'reopen',
]);

export const REVIEW_ACTION_LABELS = Object.freeze({
  approve: 'Approve & mark verified',
  correct: 'Save corrected fields & verify',
  needs_correction: 'Flag as unverified (needs correction)',
  mark_conflicting: 'Flag as conflicting (requires multi-agency check)',
  retire: 'Retire obsolete record',
  reopen: 'Reopen retired record for review',
});

export const CORRECTION_RESOLUTIONS = Object.freeze([
  'resolved',
  'dismissed',
  'escalated',
]);

export const CORRECTION_RESOLUTION_LABELS = Object.freeze({
  resolved: 'Resolved (catalog updated or explanation verified)',
  dismissed: 'Dismissed (unchanged after check)',
  escalated: 'Escalated to regional maintainers',
});

export const EVIDENCE_POLICY = Object.freeze({
  maxFileBytes: 2 * 1024 * 1024,
  maxFiles: 4,
  maxImageDimensionPx: 3000,
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
});

export const FOLLOWUP_LIMITS = Object.freeze({
  maxCorridorLabelLength: 140,
  maxUserNotesLength: 600,
  maxSummaryLength: 6500,
  maxAppealNoteLength: 500,
  maxCorrectionReasonLength: 240,
});

export const USER_JOURNEY_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Discover Custodian & Escalation Boundary',
    description: 'Check if immediate 112 dispatch applies and separate Municipal, Traffic Police, District, State PWD, NHAI, or Institutional custody.',
  },
  {
    step: 2,
    title: 'Log Time-Bounded Junction Observations',
    description: 'Record neutral signal arm states, conflicting traffic directions, crossing hazards, and repair follow-up dates within a clear time bound.',
  },
  {
    step: 3,
    title: 'Prepare Private, Stripped Evidence',
    description: 'Validate and strip EXIF/GPS metadata locally in your browser without creating an account or exposing raw files.',
  },
  {
    step: 4,
    title: 'Review, Export & Submit Externally',
    description: 'Edit and confirm your structured summary, follow the verified external portal (leaving Civic Help Setu), and appeal inaccuracies if needed.',
  },
]);

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  nonSubmission:
    'Civic Help Setu does NOT submit reports to Traffic Police, municipalities, NHAI, or 112 directly. You must complete submission on the responsible official destination.',
  privacyMinimization:
    'Do not enter Aadhaar numbers, passwords, OTPs, payment details, vehicle registration numbers, personal names, phone numbers, emails, or home addresses.',
  neutralObservation:
    'User entries are unverified resident observations, never independently verified government findings, statutory violation rulings, or live controller telemetry.',
  evidenceRetention:
    'Selected files stay strictly in browser memory and never leave your device. Sanitized drafts save locally per user/guest scope only when requested.',
  translationBoundary:
    'Interface labels support English, Hindi, Bengali, and Tamil. Authoritative portal rules and official text stay in English to avoid unreviewed machine translation.',
});

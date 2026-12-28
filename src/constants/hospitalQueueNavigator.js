/**
 * Versioned constants, enumerations, freshness policies, and privacy boundaries
 * for the Government Hospital Queue Transparency and Appointment Access Navigator (#4301).
 *
 * Shared symmetrically between browser React components and Node ESM serverless API handlers.
 */

export const HOSPITAL_QUEUE_SCHEMA_VERSION = '1.0.0';
export const HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION = 1;
export const HOSPITAL_QUEUE_API_BASE = '/api/hospital-queue-navigator';
export const HOSPITAL_QUEUE_STORAGE_KEY = 'chs_hospital_queue_navigator_v1';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central government / MoHFW, ORS, ABDM, eSanjeevani & CPGRAMS',
  state: 'State / UT Department of Health & Family Welfare & State Grievance Portal',
  district: 'District Civil Surgeon / CMO / District Hospital & Rogi Kalyan Samiti',
  municipal: 'Municipal Corporation / ULB public hospitals, maternity homes & dispensaries',
  institutional: 'Hospital Medical Superintendent, OPD Registration Desk & Autonomous Institute',
});

export const RECORD_CATEGORIES = Object.freeze([
  'appointment_channel',
  'token_process',
  'department_schedule',
  'accessibility_accommodation',
  'grievance_redressal',
  'state_health_portal',
  'district_coordination',
  'municipal_hospital_scope',
  'institutional_governance',
  'national_policy_framework',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  appointment_channel: 'Online & walk-in OPD appointment booking channels',
  token_process: 'Queue token registration, counter cut-off & callout process',
  department_schedule: 'Department / specialist OPD days & holiday notice scope',
  accessibility_accommodation: 'Wheelchair, senior-citizen, sensory & attendant support',
  grievance_redressal: 'Patient rights charter, hospital grievance & appeal routes',
  state_health_portal: 'State / UT health portal & state public grievance routing',
  district_coordination: 'District CMO / Civil Surgeon & District Hospital oversight',
  municipal_hospital_scope: 'Municipal corporation hospital & dispensary governance',
  institutional_governance: 'Autonomous / teaching hospital & Medical Superintendent rules',
  national_policy_framework: 'National digital health, teleconsultation & patient charter policy',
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
  verified: 'Verified authoritative source',
  partial: 'Partial coverage — confirm facility-specific counter hours directly',
  conflicting: 'Conflicting guidance — verify current hospital notice before travelling',
  unverified: 'Unverified — awaiting maintainer verification',
  unsupported: 'Outside national/state portal scope — check owning hospital',
  missing: 'Local facility or district directory unavailable here',
  retired: 'Retired record',
});

export const FRESHNESS_TIERS = Object.freeze([
  'opd_schedule_token_notice',
  'appointment_channel_helpline',
  'hospital_accessibility_sop',
  'national_policy_framework',
]);

/**
 * Configurable review intervals (days) based on information volatility.
 * Records past their threshold are flagged visibly and blocked from appearing
 * as current verified facts (`canPresentAsCurrentVerified: false`).
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  opd_schedule_token_notice: 14,
  appointment_channel_helpline: 30,
  hospital_accessibility_sop: 60,
  national_policy_framework: 180,
});

export const FRESHNESS_TIER_LABELS = Object.freeze({
  opd_schedule_token_notice: 'OPD schedules & token cut-off advisories (14-day review)',
  appointment_channel_helpline: 'Appointment portals & grievance helplines (30-day review)',
  hospital_accessibility_sop: 'Hospital accessibility & senior-desk SOPs (60-day review)',
  national_policy_framework: 'National charters & statutory portals (180-day review)',
});

export const FACILITY_CUSTODIAN_OPTIONS = Object.freeze([
  'unknown',
  'central_autonomous_institute',
  'state_medical_college',
  'district_hospital',
  'municipal_hospital',
  'community_primary_centre',
]);

export const FACILITY_CUSTODIAN_LABELS = Object.freeze({
  unknown: 'Unknown — confirm hospital governing authority before travelling or filing',
  central_autonomous_institute: 'Central Autonomous / Teaching Institute (e.g. AIIMS, JIPMER, PGIMER, ESIC)',
  state_medical_college: 'State Government Medical College / Tertiary Teaching Hospital',
  district_hospital: 'District Hospital / Sub-District Hospital (State Health & CMO/Civil Surgeon)',
  municipal_hospital: 'Municipal Corporation Hospital / Maternity Home / Urban Dispensary',
  community_primary_centre: 'Community Health Centre (CHC) / Primary Health Centre (PHC) / Urban Polyclinic',
});

export const APPOINTMENT_CHANNEL_OPTIONS = Object.freeze([
  'not_selected',
  'online_ors_portal',
  'state_or_hospital_portal',
  'walk_in_counter_token',
  'esanjeevani_teleconsultation',
  'priority_assist_counter',
  'followup_referral_desk',
]);

export const APPOINTMENT_CHANNEL_LABELS = Object.freeze({
  not_selected: 'Select appointment or registration channel',
  online_ors_portal: 'Online Registration System (ORS) pre-booking + hospital token confirmation',
  state_or_hospital_portal: 'State health / specific hospital online OPD registration portal',
  walk_in_counter_token: 'Same-day walk-in OPD registration counter & paper/digital token',
  esanjeevani_teleconsultation: 'eSanjeevani national teleconsultation / hub-and-spoke clinic',
  priority_assist_counter: 'Dedicated senior citizen / PwD / maternity priority registration counter',
  followup_referral_desk: 'Inter-facility referral / repeat follow-up registration desk',
});

export const QUEUE_ISSUE_CATEGORIES = Object.freeze([
  'not_selected',
  'appointment_booking_barrier',
  'token_cutoff_or_queue_opacity',
  'department_schedule_change',
  'accessibility_or_priority_support',
  'grievance_redressal_delay',
  'fee_or_receipt_clarity',
]);

export const QUEUE_ISSUE_LABELS = Object.freeze({
  not_selected: 'Select queue, appointment, or access concern',
  appointment_booking_barrier: 'Online booking / portal slot or counter registration unclear',
  token_cutoff_or_queue_opacity: 'Token cut-off, queue order, or display transparency barrier',
  department_schedule_change: 'Unannounced department OPD day, room, or holiday closure change',
  accessibility_or_priority_support: 'Wheelchair, ramp, senior-desk, or communication access gap',
  grievance_redressal_delay: 'Hospital grievance officer / patient helpdesk escalation needed',
  fee_or_receipt_clarity: 'Published OPD registration slip or exemption fee clarity needed',
});

export const ACCESSIBILITY_NEED_OPTIONS = Object.freeze([
  'general_opd_visitor',
  'wheelchair_or_mobility_aid',
  'senior_citizen_priority',
  'low_vision_or_hearing_support',
  'pregnant_or_pediatric_attendant',
]);

export const ACCESSIBILITY_NEED_LABELS = Object.freeze({
  general_opd_visitor: 'General OPD visitor / attendant preparation',
  wheelchair_or_mobility_aid: 'Wheelchair / mobility aid (step-free ramps, lifts, wide gates)',
  senior_citizen_priority: 'Senior citizen priority queue / shaded seating / desk support',
  low_vision_or_hearing_support: 'Blind, low-vision, or hard-of-hearing (visual/audio token callouts)',
  pregnant_or_pediatric_attendant: 'Maternity, infant, or caregiver needing seated waiting & clear routing',
});

export const DEPARTMENT_SCOPE_OPTIONS = Object.freeze([
  'general_medicine_opd',
  'orthopaedics_pmr_opd',
  'ophthalmology_ent_opd',
  'maternal_pediatric_opd',
  'specialist_referral_clinic',
  'registration_diagnostics_desk',
]);

export const DEPARTMENT_SCOPE_LABELS = Object.freeze({
  general_medicine_opd: 'General Medicine / Screening OPD',
  orthopaedics_pmr_opd: 'Orthopaedics / Physical Medicine & Rehabilitation (PMR)',
  ophthalmology_ent_opd: 'Ophthalmology / ENT OPD',
  maternal_pediatric_opd: 'Maternal, Antenatal & Pediatric OPD',
  specialist_referral_clinic: 'Referred Specialist / Super-Specialty Clinic',
  registration_diagnostics_desk: 'Central Registration, Sample Collection & Billing Counter',
});

export const OPD_CHECKPOINTS = Object.freeze([
  { key: 'channelCheck', label: '1. Pre-visit booking / walk-in notice', group: 'previsit' },
  { key: 'registrationCounter', label: '2. Registration & token cut-off counter', group: 'intake' },
  { key: 'queueDisplay', label: '3. Waiting area & queue token callout', group: 'waiting' },
  { key: 'departmentBoard', label: '4. Department OPD schedule & holiday board', group: 'clinic' },
  { key: 'grievanceBoard', label: '5. Helpdesk & Grievance Officer display', group: 'redress' },
]);

export const CHECKPOINT_STATUSES = Object.freeze([
  'Unchecked',
  'Published & observed',
  'Unclear / unposted',
  'Counter closed / paused',
  'Token quota exhausted',
  'Not applicable',
]);

export const ACCESSIBILITY_CHECKS = Object.freeze([
  'Step-free entrance, ramps, and working lift confirmed',
  'Wheelchair availability or priority registration desk checked',
  'Both visual screen and audible token callout checked',
  'Multilingual signage and patient helpdesk counter located',
]);

export const EVIDENCE_CHECKLIST_TAGS = Object.freeze([
  'Public noticeboard photo (redacted)',
  'Dated token / queue timing note',
  'Official portal screenshot (no PII)',
  'Helpdesk or grievance acknowledgement',
  'Authority escalation reference',
]);

export const WORK_PROGRESS_STAGES = Object.freeze([
  'Preparing visit',
  'Observed at facility',
  'Raised at hospital helpdesk',
  'Submitted on official portal',
  'Escalated to District / State',
  'Clarification / notice posted',
  'Barrier persisted on revisit',
]);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'confirm_custodian',
    step: 1,
    label: 'Confirmed hospital governing level (Central Institute / State / District / Municipal) before travelling or escalating',
  },
  {
    id: 'check_channel_cutoff',
    step: 2,
    label: 'Checked whether the OPD department uses ORS pre-booking, a state portal, or same-day walk-in counter tokens',
  },
  {
    id: 'verify_department_schedule',
    step: 2,
    label: 'Checked published OPD clinic days, registration cut-off windows, and gazetted holiday advisories on an official source',
  },
  {
    id: 'verify_access_support',
    step: 3,
    label: 'Noted wheelchair, ramp, priority counter, and language signage availability without assuming unconfirmed amenities',
  },
  {
    id: 'strip_patient_pii',
    step: 3,
    label: 'Removed patient names, Aadhaar, ABHA IDs, phone numbers, MRN/OPD slip numbers, faces, and photo EXIF metadata',
  },
  {
    id: 'retain_official_receipt',
    step: 4,
    label: 'Kept official portal or hospital grievance receipt privately and noted non-submission boundary before exiting',
  },
]);

export const CORRECTION_REASONS = Object.freeze([
  'broken_official_link',
  'wrong_jurisdiction_mapping',
  'conflicting_schedule_or_rule',
  'stale_or_outdated_guidance',
  'missing_authority_contact',
  'classification_dispute',
  'accessibility_evaluation_dispute',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  broken_official_link: 'Broken or changed official hospital/health portal URL',
  wrong_jurisdiction_mapping: 'Wrong hospital custodian or jurisdiction tier mapped',
  conflicting_schedule_or_rule: 'Conflicting OPD registration rule or official circular date',
  stale_or_outdated_guidance: 'Outdated or superseded appointment / token procedure',
  missing_authority_contact: 'Missing official hospital helpdesk or grievance portal link',
  classification_dispute: 'Automated authority or issue classification seems wrong',
  accessibility_evaluation_dispute: 'Automated readiness or accessibility cue seems inaccurate',
});

export const SUBMISSION_KINDS = Object.freeze(['source_correction', 'classification_appeal']);

export const SUBMISSION_KIND_LABELS = Object.freeze({
  source_correction: 'Source record correction request',
  classification_appeal: 'Automated classification / mapping appeal',
});

export const APPEAL_TARGETS = Object.freeze([
  'source_record',
  'authority_mapping',
  'queue_access_evaluation',
  'freshness_classification',
]);

export const APPEAL_TARGET_LABELS = Object.freeze({
  source_record: 'Published official source record',
  authority_mapping: '5-tier hospital custodian mapping',
  queue_access_evaluation: 'Automated appointment / access readiness cue',
  freshness_classification: 'Source freshness or verification status classification',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'needs_correction',
  'retire',
  'reopen',
]);

export const REVIEW_ACTION_LABELS = Object.freeze({
  approve: 'Approve as verified source',
  correct: 'Apply field correction & approve',
  needs_correction: 'Flag for correction (block verified display)',
  retire: 'Retire superseded or withdrawn source',
  reopen: 'Reopen retired record for re-verification',
});

export const CORRECTION_RESOLUTIONS = Object.freeze([
  'resolved',
  'dismissed',
  'escalated_to_record_review',
]);

export const CORRECTION_RESOLUTION_LABELS = Object.freeze({
  resolved: 'Resolved — source or classification updated',
  dismissed: 'Dismissed — verified against primary official publication',
  escalated_to_record_review: 'Escalated to source record review',
});

export const SORT_OPTIONS = Object.freeze([
  'relevance',
  'authority_tier',
  'last_verified_desc',
  'id_asc',
]);

export const SORT_OPTION_LABELS = Object.freeze({
  relevance: 'Relevance (match score → verified status → authority tier → ID)',
  authority_tier: 'Authority tier (Institutional → Municipal → District → State → Central)',
  last_verified_desc: 'Most recently verified date first',
  id_asc: 'Deterministic Record ID (A–Z)',
});

export const EVIDENCE_POLICY = Object.freeze({
  maxFileBytes: 2 * 1024 * 1024, // 2 MB
  maxImageDimensionPx: 3000,
  maxItems: 5,
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
});

export const FOLLOWUP_LIMITS = Object.freeze({
  maxNoteLength: 600,
  maxFacilityLabelLength: 140,
  maxAppealNoteLength: 500,
  maxCorrectionReasonLength: 240,
});

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  nonSubmission:
    'Civic Help Setu never books hospital appointments, issues OPD tokens, or files complaints on your behalf. Complete booking and formal grievances directly on the verified official portal or hospital counter.',
  privacyMinimization:
    'Do not enter patient names, diagnoses, prescriptions, Aadhaar numbers, 14-digit ABHA IDs, phone numbers, personal emails, OTPs, passwords, payment details, or hospital MRN/registration numbers.',
  evidenceRetention:
    'Local evidence previews and checklist drafts stay strictly inside your browser session (or per-user localStorage only when you click Save Local Draft). Nothing is uploaded to Civic Help Setu servers.',
  neutralObservation:
    'Entries logged here are visitor observations and planning cues — not live queue wait-time guarantees, clinician roster confirmations, or independently verified regulatory findings.',
  emergencyBoundary:
    'Do not use this queue navigator during a medical emergency. Go directly to the hospital emergency/casualty department or dial 112 (Emergency) / 108 (Ambulance where active).',
  translationBoundary:
    'Interface labels support multilingual display, while official hospital rules, statutory charters, and portal guidance stay in authoritative English without silent machine translation.',
});

export const USER_JOURNEY_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Discover channel & governing authority',
    description:
      'Choose State/UT, hospital type, department scope, and booking channel while separating Central, State, District, Municipal, and Institutional responsibilities.',
  },
  {
    step: 2,
    title: 'Check token rules & source freshness',
    description:
      'Search authoritative portals and patient charters, verify review intervals, identify stale or missing directories, or flag a correction/appeal.',
  },
  {
    step: 3,
    title: 'Prepare private stripped checklist & evidence',
    description:
      'Complete visit and accessibility checks without an account, strip EXIF metadata from optional local noticeboard photos, and save or export privately.',
  },
  {
    step: 4,
    title: 'Review, edit & follow up externally',
    description:
      'Edit the neutral structured summary, confirm removal of patient identifiers, print/download with citations, and proceed on the official hospital or grievance destination.',
  },
]);

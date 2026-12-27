/**
 * Versioned constants, enumerations, freshness policies, and privacy boundaries
 * for the School Midday Meal Quality and Delivery Oversight Portal (#4289,
 * extending #4309 and connecting to the #3172 serving-day record workspace).
 *
 * Shared between browser components and the serverless API handler (Node ESM safe).
 */

export const SCHOOL_MEAL_SCHEMA_VERSION = '1.0.0';
export const SCHOOL_MEAL_DRAFT_SCHEMA_VERSION = 1;
export const SCHOOL_MEAL_API_BASE = '/api/school-meal-oversight';
export const SCHOOL_MEAL_STORAGE_KEY = 'chs_school_meal_oversight_v1';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central government / statutory framework',
  state: 'State / UT school education & PM POSHAN cell',
  district: 'District / block education & food safety office (BEO / DEO / FSO)',
  municipal: 'Gram Panchayat / Municipal ward sanitation & water body',
  institutional: 'School Headmaster / Meal In-Charge / SMC',
});

export const RECORD_CATEGORIES = Object.freeze([
  'statutory_framework',
  'school_smc_monitoring',
  'food_safety_hygiene',
  'state_grievance_portal',
  'helpline_directory',
  'district_block_redressal',
  'municipal_panchayat_oversight',
  'school_menu_notice_duty',
  'public_grievance_portal',
  'rti_records',
  'child_rights_boundary',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  statutory_framework: 'PM POSHAN national guidelines & monitoring framework',
  school_smc_monitoring: 'School Management Committee (SMC) & parent monitoring',
  food_safety_hygiene: 'FSSAI school food safety & kitchen hygiene rules',
  state_grievance_portal: 'State / UT PM POSHAN or public grievance portal',
  helpline_directory: 'State / national helpline reference',
  district_block_redressal: 'Block / District Education & Food Safety redressal',
  municipal_panchayat_oversight: 'Gram Panchayat / Municipal ward water & sanitation duty',
  school_menu_notice_duty: 'School notice board, serving calendar & substitution check',
  public_grievance_portal: 'Central public grievance portal (CPGRAMS)',
  rti_records: 'RTI / school meal register & inspection record boundary',
  child_rights_boundary: 'Scope boundary (child rights / NCPCR e-Baal Nidan)',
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
  partial: 'Partial data — confirm locally or live access unconfirmed',
  conflicting: 'Conflicting / overlapping channel notice',
  unverified: 'Unverified — review required',
  unsupported: 'Outside routine meal-delivery scope',
  missing: 'Local directory contact missing',
  retired: 'Retired record',
});

export const FRESHNESS_TIERS = Object.freeze([
  'portal_helpline',
  'state_grievance_portal',
  'menu_schedule_notice',
  'statutory_rules',
]);

/**
 * Configurable review intervals (days) based on information volatility.
 * Records past their interval are flagged stale and blocked from appearing as
 * current verified facts.
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  portal_helpline: 30,
  state_grievance_portal: 60,
  menu_schedule_notice: 90,
  statutory_rules: 180,
});

export const SCHOOL_MEAL_ISSUE_TYPES = Object.freeze([
  'not_selected',
  'meal_not_served',
  'partial_meal_service',
  'menu_variation_or_substitution',
  'hygiene_or_water_utensils',
  'food_quality_or_spoilage',
  'social_audit_or_smc_record',
  'follow_up_or_unresolved_reply',
]);

export const SCHOOL_MEAL_ISSUE_LABELS = Object.freeze({
  not_selected: 'Select a midday meal concern',
  meal_not_served: 'Meal not served on a scheduled school day',
  partial_meal_service: 'Partial meal service or shortage observed',
  menu_variation_or_substitution: 'Posted menu differs from meal item observed',
  hygiene_or_water_utensils: 'Handwashing, food covering, water, or utensil hygiene observation',
  food_quality_or_spoilage: 'Food quality, spoilage, or contamination safety concern',
  social_audit_or_smc_record: 'Request meal register, menu notice, or SMC social-audit review',
  follow_up_or_unresolved_reply: 'Follow up on an earlier school or department request',
});

export const SCHOOL_PROGRAMME_TYPES = Object.freeze([
  'unsure',
  'govt_school',
  'govt_aided_school',
  'special_training_centre',
  'private_unaided',
]);

export const SCHOOL_PROGRAMME_LABELS = Object.freeze({
  unsure: 'Not confirmed (check UDISE+ / school notice board)',
  govt_school: 'Government school (PM POSHAN / state meal)',
  govt_aided_school: 'Government-aided school (PM POSHAN)',
  special_training_centre: 'Special training centre / residential school (verify scheme)',
  private_unaided: 'Private unaided school (usually outside PM POSHAN)',
});

export const MEAL_OBSERVATION_OPTIONS = Object.freeze([
  'unknown',
  'served',
  'partial',
  'notServed',
]);

export const MEAL_OBSERVATION_LABELS = Object.freeze({
  unknown: 'Unknown — did not observe session',
  served: 'Meal served',
  partial: 'Partly served',
  notServed: 'No meal observed (present for service window)',
});

export const SCHOOL_ACCOUNT_LABELS = Object.freeze({
  unknown: 'Unknown / not checked with school',
  served: 'School account: meal served',
  partial: 'School account: partly served',
  notServed: 'School account: no meal served',
});

export const CALENDAR_DAY_OPTIONS = Object.freeze([
  'not_confirmed',
  'scheduled_meal_day',
  'holiday_or_closure',
]);

export const CALENDAR_DAY_LABELS = Object.freeze({
  not_confirmed: 'Calendar not confirmed yet',
  scheduled_meal_day: 'Scheduled meal day',
  holiday_or_closure: 'School holiday or no meal scheduled',
});

export const MENU_SOURCE_OPTIONS = Object.freeze([
  'not_checked',
  'school_notice',
  'department_publication',
  'conflicting_menus',
]);

export const MENU_SOURCE_LABELS = Object.freeze({
  not_checked: 'Menu notice not checked yet',
  school_notice: 'Dated school notice-board menu',
  department_publication: 'State / district department published menu',
  conflicting_menus: 'Conflicting school and department menus',
});

export const MENU_ITEM_OPTIONS = Object.freeze([
  'unknown',
  'rice',
  'roti',
  'dal_pulses',
  'vegetables',
  'egg',
  'fruit',
  'milk',
  'other_item',
]);

export const MENU_ITEM_LABELS = Object.freeze({
  unknown: 'Not checked / Unknown',
  rice: 'Rice / Khichdi',
  roti: 'Roti / Chapati',
  dal_pulses: 'Dal or pulses',
  vegetables: 'Vegetables / Sambar',
  egg: 'Egg (where part of state menu)',
  fruit: 'Fruit',
  milk: 'Milk / fortified drink',
  other_item: 'Other menu item',
});

export const SUBSTITUTION_OPTIONS = Object.freeze([
  'not_checked',
  'school_confirmed_substitution',
  'no_explanation_received',
]);

export const SUBSTITUTION_LABELS = Object.freeze({
  not_checked: 'Substitution notice not checked',
  school_confirmed_substitution: 'School noted a local substitution',
  no_explanation_received: 'No substitution explanation recorded',
});

export const HYGIENE_WASHING_OPTIONS = Object.freeze([
  'not_observed',
  'soap_and_water_seen',
  'soap_or_water_not_seen',
]);

export const HYGIENE_WASHING_LABELS = Object.freeze({
  not_observed: 'Handwashing area not observed',
  soap_and_water_seen: 'Soap and water seen',
  soap_or_water_not_seen: 'Soap or water not seen during visit',
});

export const HYGIENE_STORAGE_OPTIONS = Object.freeze([
  'not_observed',
  'food_covered',
  'food_appeared_uncovered',
]);

export const HYGIENE_STORAGE_LABELS = Object.freeze({
  not_observed: 'Food storage / serving cover not observed',
  food_covered: 'Served food appeared covered',
  food_appeared_uncovered: 'Served food appeared uncovered',
});

export const HYGIENE_UTENSILS_OPTIONS = Object.freeze([
  'not_observed',
  'appeared_clean',
  'visible_residue',
]);

export const HYGIENE_UTENSILS_LABELS = Object.freeze({
  not_observed: 'Serving utensils not observed',
  appeared_clean: 'Utensils appeared clean',
  visible_residue: 'Visible residue observed on utensils',
});

export const OBSERVATION_SOURCE_LABELS = Object.freeze({
  community_observation: 'Community / parent unverified observation',
  school_notice_account: 'School notice board / register account',
  department_record: 'Department / block official circular or response',
});

export const PROCESS_STAGES = Object.freeze([
  'calendar_menu_checked',
  'school_head_contacted',
  'smc_review_requested',
  'block_district_raised',
  'state_portal_submitted',
  'official_reply_logged',
  'repeat_check_logged',
]);

export const PROCESS_STAGE_LABELS = Object.freeze({
  calendar_menu_checked: 'School calendar & dated menu checked',
  school_head_contacted: 'Head teacher / meal in-charge contacted',
  smc_review_requested: 'School Management Committee (SMC) review requested',
  block_district_raised: 'Block (BEO) or District (DEO / FSO) office contacted',
  state_portal_submitted: 'External state portal reference logged',
  official_reply_logged: 'Written reply or action note logged',
  repeat_check_logged: 'Follow-up observation checked on later day',
});

export const PROCESS_ACTORS = Object.freeze([
  'community_member_note',
  'head_teacher_account',
  'smc_committee_note',
  'block_district_office',
  'state_portal_update',
]);

export const PROCESS_ACTOR_LABELS = Object.freeze({
  community_member_note: 'Parent / community observation note',
  head_teacher_account: 'Head teacher / school register account',
  smc_committee_note: 'School Management Committee (SMC) note',
  block_district_office: 'Block / District Education or Food Safety Office',
  state_portal_update: 'External State Portal status note',
});

export const PROCESS_EVENT_LIMITS = Object.freeze({
  maxEntries: 20,
  maxNoteLength: 240,
});

export const SORT_OPTIONS = Object.freeze([
  'relevance',
  'authority_tier',
  'last_verified_desc',
  'title_asc',
  'id_asc',
]);

export const SORT_OPTION_LABELS = Object.freeze({
  relevance: 'Relevance & verified freshness (default)',
  authority_tier: 'Authority level (Central -> Institutional)',
  last_verified_desc: 'Most recently verified first',
  title_asc: 'Title (A-Z)',
  id_asc: 'Record ID (A-Z)',
});

export const CORRECTION_REASONS = Object.freeze([
  'broken_official_link',
  'wrong_jurisdiction',
  'outdated_menu_or_portal',
  'conflicting_information',
  'wrong_classification_or_advice',
  'incorrect_stale_flag',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  broken_official_link: 'Broken or unreachable official URL',
  wrong_jurisdiction: 'Wrong state, district, or authority tier mapped',
  outdated_menu_or_portal: 'Outdated scheme circular, menu link, or portal address',
  conflicting_information: 'Conflicting guidance across official sources',
  wrong_classification_or_advice: 'Automated issue / menu / authority classification looks wrong',
  incorrect_stale_flag: 'Freshness status or verification date appears incorrect',
});

export const SUBMISSION_KINDS = Object.freeze([
  'source_correction',
  'classification_appeal',
]);

export const SUBMISSION_KIND_LABELS = Object.freeze({
  source_correction: 'Report a source error or broken official link',
  classification_appeal: 'Appeal an automated pathway, menu, or freshness classification',
});

export const APPEAL_TARGETS = Object.freeze([
  'authority_mapping',
  'meal_delivery_status',
  'menu_comparison_advice',
  'freshness_classification',
]);

export const APPEAL_TARGET_LABELS = Object.freeze({
  authority_mapping: 'Responsible authority / jurisdiction mapping',
  meal_delivery_status: 'Availability / conflicting-accounts classification',
  menu_comparison_advice: 'Menu comparison or hygiene guidance',
  freshness_classification: 'Source freshness / stale status assessment',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'needs_correction',
  'retire',
  'reopen',
]);

export const REVIEW_ACTION_LABELS = Object.freeze({
  approve: 'Approve source record',
  correct: 'Record correction & update metadata',
  needs_correction: 'Flag needs correction',
  retire: 'Retire source record (terminal)',
  reopen: 'Reopen for verification',
});

export const CORRECTION_RESOLUTIONS = Object.freeze([
  'resolved',
  'dismissed',
  'escalated',
]);

export const CORRECTION_RESOLUTION_LABELS = Object.freeze({
  resolved: 'Resolved — source or guidance updated',
  dismissed: 'Dismissed — unsupported by official source',
  escalated: 'Escalated for departmental re-verification',
});

export const EVIDENCE_POLICY = Object.freeze({
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
  maxFileBytes: 2 * 1024 * 1024, // 2 MB
  maxImageDimensionPx: 3000,
  maxFilesPerDraft: 6,
});

export const USER_JOURNEY_STEPS = Object.freeze([
  {
    step: 1,
    id: 'discover',
    title: 'Discover scheme scope & authority tier',
    summary:
      'Confirm school type (Government, Aided, or Private), select the State/UT, and map Central, State, District, Municipal, and School/SMC duties without guessing missing contacts.',
  },
  {
    step: 2,
    id: 'verify_sources',
    title: 'Check dated menu, calendar & source freshness',
    summary:
      'Review official PM POSHAN, FSSAI, and State grievance links with publication and last-verified dates. Stale or unverified records are flagged visibly.',
  },
  {
    step: 3,
    id: 'prepare_evidence',
    title: 'Prepare private local evidence & neutral observations',
    summary:
      'Compare one serving day and one menu item at a time, separate community and school accounts without assigning blame, and strip EXIF metadata from local photos (never identify children).',
  },
  {
    step: 4,
    id: 'review_handoff',
    title: 'Edit, review & take summary to the official channel',
    summary:
      'Review and confirm the editable summary before copying, downloading, or printing. Follow external links (leaving Civic Help Setu) for any formal submission.',
  },
  {
    step: 5,
    id: 'follow_up_appeal',
    title: 'Track follow-up & appeal wrong classifications',
    summary:
      'Record dates of school/SMC replies locally, or submit a zero-PII source correction or automated-classification appeal to Civic Help Setu maintainers.',
  },
]);

export const DEFAULT_CHECKLIST_TEMPLATE = Object.freeze([
  {
    id: 'chk-calendar-day',
    title: 'Confirm school calendar and serving-day status',
    detail: 'Verify the date was a scheduled school meal day rather than a declared holiday or local closure.',
    tier: 'institutional',
  },
  {
    id: 'chk-dated-menu',
    title: 'Compare one item from the dated school or state menu',
    detail: 'Check the notice-board menu effective date and ask whether a documented substitution applied.',
    tier: 'institutional',
  },
  {
    id: 'chk-school-account',
    title: 'Keep school and community accounts separate',
    detail: 'If accounts differ, record both neutrally as unresolved rather than presenting either as an audit finding.',
    tier: 'institutional',
  },
  {
    id: 'chk-hygiene-facts',
    title: 'Record factual hygiene observations without naming staff or children',
    detail: 'Note handwashing soap/water, food covering, or utensil condition objectively without faces, uniforms, or allegations.',
    tier: 'municipal',
  },
  {
    id: 'chk-local-authority',
    title: 'Confirm Block (BEO), District (DEO / FSO), or State portal contact',
    detail: 'Start with Headmaster/SMC; escalate unresolved or food-safety issues using official district/state directories.',
    tier: 'district',
  },
  {
    id: 'chk-privacy-redact',
    title: 'Remove all student, parent, and worker PII before exporting',
    detail: 'Ensure zero Aadhaar numbers, phone numbers, roll numbers, faces, or school IDs enter exports or follow-up requests.',
    tier: 'central',
  },
]);

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  noAutoFiling:
    'Civic Help Setu does NOT submit grievances, food-safety complaints, or RTI requests to any school, state portal, FSSAI, or CPGRAMS. Use the official destination links (which open outside Civic Help Setu) for final submission.',
  noPiiWarning:
    'Minimise personal information: NEVER enter student or staff names, class/roll numbers, faces, school uniforms, Aadhaar numbers, phone numbers, bank/UPI details, passwords, or OTPs.',
  evidenceRetentionNotice:
    'Privacy & retention notice before selecting files: Selected files are checked only inside your browser and are NEVER uploaded to Civic Help Setu servers or saved into browser storage. Canvas re-encoding strips EXIF/GPS/camera tags from JPEG/PNG/WebP images where supported, while visible pixels (faces, uniforms, signboards) remain visible until you redact them manually. PDF internal metadata cannot be stripped in-browser.',
  unverifiedObservationNotice:
    'A reported observation is NOT an independently verified inspection finding or legal determination. Differing school and community accounts remain unresolved until checked by the responsible authority.',
  translationNotice:
    'Official rules, circulars, and portal titles stay in their source English text and are never silently machine-translated. Interface labels adapt to your selected language.',
});

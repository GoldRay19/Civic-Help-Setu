/**
 * Versioned constants, enumerations, freshness policies, and privacy/non-evasion
 * boundaries for the Traffic E-Challan Evidence Review and Grievance Preparation
 * Workspace (#4299, extending the #4319 baseline and distinct from #1340
 * /traffic-echallan-workspace).
 *
 * Shared between browser components and the serverless API handler (Node ESM safe).
 */

export const CHALLAN_SCHEMA_VERSION = '1.0.0';
export const CHALLAN_DRAFT_SCHEMA_VERSION = 1;
export const CHALLAN_API_BASE = '/api/traffic-echallan-review';
export const CHALLAN_STORAGE_KEY = 'chs_traffic_challan_review_v1';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central government / MoRTH Parivahan & eCommittee Virtual Courts',
  state: 'State / UT Traffic Police & State Transport Department',
  district: 'District Traffic Court / Lok Adalat / Regional Transport Office (RTO)',
  municipal: 'Municipal Corporation / ULB (road signage, markings & civic zone context)',
  institutional: 'Campus / Cantonment / Port / Airport / Toll Plaza authority',
});

export const RECORD_CATEGORIES = Object.freeze([
  'grievance_redressal',
  'payment_verification',
  'virtual_court_contest',
  'vehicle_ownership_records',
  'signage_road_custodian',
  'state_transport_portal',
  'district_court_lok_adalat',
  'central_policy_boundary',
  'institutional_traffic_boundary',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  grievance_redressal: 'Official e-challan grievance & clarification portal',
  payment_verification: 'Pending or duplicate payment verification check',
  virtual_court_contest: 'Virtual Courts contest & summary disposal guidance',
  vehicle_ownership_records: 'Vehicle registration & ownership transfer verification',
  signage_road_custodian: 'Municipal / ULB road signage & lane-marking authority',
  state_transport_portal: 'State transport & traffic enforcement directory',
  district_court_lok_adalat: 'District court, RTO, or Lok Adalat registry',
  central_policy_boundary: 'Central policy framework & out-of-scope notice',
  institutional_traffic_boundary: 'Institutional / private-premise traffic rule boundary',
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
  verified: 'Verified official reference',
  partial: 'Partial data — confirm portal scope with issuer',
  conflicting: 'Conflicting / split notice boundary — verify issuer directly',
  unverified: 'Unverified — maintainer review required',
  unsupported: 'Outside state traffic e-challan scope',
  missing: 'Local directory unavailable',
  retired: 'Retired record',
});

export const FRESHNESS_TIERS = Object.freeze([
  'payment_portal',
  'grievance_channel',
  'court_guidance',
  'signage_road_authority',
  'statutory_framework',
]);

/**
 * Configurable maximum review age (in days) based on volatility of each info type.
 * Records past their threshold are flagged visibly and excluded from current verified claims.
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  payment_portal: 30,
  grievance_channel: 30,
  court_guidance: 60,
  signage_road_authority: 90,
  statutory_framework: 180,
});

export const FRESHNESS_TIER_LABELS = Object.freeze({
  payment_portal: 'Payment verification links (30-day review)',
  grievance_channel: 'Traffic police & Parivahan grievance links (30-day review)',
  court_guidance: 'Virtual Court & judicial contest guidance (60-day review)',
  signage_road_authority: 'Municipal road signage & RTO guidance (90-day review)',
  statutory_framework: 'Central MV Act / CMVR policy references (180-day review)',
});

export const CHALLAN_ISSUER_OPTIONS = Object.freeze([
  'unknown',
  'state_traffic_police',
  'national_highway_nextgen',
  'virtual_or_district_court',
  'municipal_road_signage',
  'institutional_campus_toll',
]);

export const CHALLAN_ISSUER_LABELS = Object.freeze({
  unknown: 'Unknown — verify the issuing authority printed on your challan notice first',
  state_traffic_police: 'State / City Traffic Police or State Transport Enforcement',
  national_highway_nextgen: 'National Highway / MoRTH NextGen Parivahan e-Challan',
  virtual_or_district_court: 'Virtual Courts / District Traffic Magistrate / Lok Adalat',
  municipal_road_signage: 'Municipal / ULB street signage, markings, or civic zone context',
  institutional_campus_toll: 'Institutional campus, cantonment, airport, port, or toll plaza',
});

export const CHALLAN_ISSUE_TYPES = Object.freeze([
  'not_selected',
  'wrong_vehicle_or_cloned_plate',
  'signage_or_location_context',
  'payment_pending_or_duplicate',
  'duplicate_challan_notice',
  'virtual_court_or_contest_route',
  'camera_or_notice_clarification',
]);

export const CHALLAN_ISSUE_LABELS = Object.freeze({
  not_selected: 'Select the issue observed on your e-challan notice',
  wrong_vehicle_or_cloned_plate: 'Vehicle mismatch, wrong owner, or post-sale notice',
  signage_or_location_context: 'Missing, obscured, or unclear road signage / location context',
  payment_pending_or_duplicate: 'Payment pending, deducted without receipt, or duplicate debit',
  duplicate_challan_notice: 'Duplicate e-challan notices for the same time and place',
  virtual_court_or_contest_route: 'Virtual Court listing or formal contest route clarification',
  camera_or_notice_clarification: 'Other factual clarification on notice details',
});

export const OFFENCE_CATEGORIES = Object.freeze([
  'not_recorded',
  'speed',
  'signal_red_light',
  'parking_no_entry',
  'helmet_seatbelt',
  'puc_insurance_document',
  'other',
]);

export const OFFENCE_CATEGORY_LABELS = Object.freeze({
  not_recorded: 'Not recorded / checking notice',
  speed: 'Speed limit / ANPR speed camera',
  signal_red_light: 'Traffic signal / stop-line violation',
  parking_no_entry: 'No-parking / no-entry / lane restriction',
  helmet_seatbelt: 'Helmet or seat-belt observation',
  puc_insurance_document: 'PUC / insurance / fitness / document check',
  other: 'Other traffic rule on notice',
});

export const OWNERSHIP_COMPARISON_OPTIONS = Object.freeze([
  'Not compared',
  'Matches registration record',
  'Vehicle make, class, or plate image differs',
  'Sold / transferred prior to notice date',
]);

export const LOCATION_COMPARISON_OPTIONS = Object.freeze([
  'Not compared',
  'Matches travel route and time',
  'Vehicle was elsewhere or different direction',
  'Location pin or stretch unclear on notice',
]);

export const SIGNAGE_VISIBILITY_OPTIONS = Object.freeze([
  'Not recorded',
  'Clear signage visible',
  'Signage obscured, faded, or missing',
  'No restriction sign seen on approach',
  'Conflicting signs or unclear markings',
]);

export const PAYMENT_STATUS_OPTIONS = Object.freeze([
  'Unknown',
  'Unpaid — reviewing before payment or contest',
  'Pending verification on portal',
  'Paid — receipt downloaded',
  'Deducted / duplicate debit without confirmed receipt',
]);

export const COURT_REFERRAL_OPTIONS = Object.freeze([
  'Unknown',
  'Not yet forwarded to court',
  'Listed on Virtual Courts (vcourts.gov.in)',
  'Summons / regular district magistrate court named',
]);

export const CHALLAN_PROGRESS_STAGES = Object.freeze([
  'Preparing evidence',
  'Payment check pending',
  'Grievance ticket drafted for portal',
  'Virtual Court contest checked',
  'Awaiting authority response',
  'Closed / resolved',
]);

export const EVIDENCE_CHECKLIST_TAGS = Object.freeze([
  'Challan notice copy and offence section',
  'Camera capture or timestamp detail',
  'Vehicle RC / registration comparison',
  'Sale / transfer / Form 29-30 record (if sold)',
  'Dated road signage and visibility photo',
  'Location, direction, or toll/parking context',
  'Masked payment receipt / transaction status',
  'Virtual Court / court acknowledgement',
]);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  { id: 'chk-issuer', label: 'Confirmed exact issuing state/authority printed on the e-challan notice' },
  { id: 'chk-plate', label: 'Compared captured vehicle image, class, and plate characters with RC details' },
  { id: 'chk-signage', label: 'Documented road signage, speed/no-parking boards, and direction of travel safely' },
  { id: 'chk-payment', label: 'Checked pending transaction or masked receipt before retrying any payment' },
  { id: 'chk-court', label: 'Verified whether the challan remains with Traffic Police or is listed in Virtual Courts' },
  { id: 'chk-redact', label: 'Masked Aadhaar, PAN, full phone, home address, and bank/UPI credentials from notes' },
]);

export const USER_JOURNEY_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Map Notice & Authority',
    description: 'Match state, issuer tier, vehicle/signage/payment details, and dates without inventing claims.',
  },
  {
    step: 2,
    title: 'Verify Official Channels',
    description: 'Search fresh central, state, municipal, district, and institutional portals; flag or appeal errors.',
  },
  {
    step: 3,
    title: 'Prepare Private Evidence',
    description: 'Tick checklist items, strip photo EXIF locally, and save isolated browser-local drafts.',
  },
  {
    step: 4,
    title: 'Review, Edit & Submit Outside',
    description: 'Inspect and edit your summary before copying or printing, then file only on official portals.',
  },
]);

export const CHALLAN_TERMINOLOGY_GLOSSARY = Object.freeze([
  {
    term: 'NextGen e-Challan (Parivahan)',
    plainMeaning: 'Central MoRTH digital platform used by most States/UTs for traffic violation notices, pending transaction verification, and grievance tickets.',
  },
  {
    term: 'Virtual Courts (vcourts.gov.in)',
    plainMeaning: 'Online court workflow operated under the eCommittee, Supreme Court of India, where listed traffic cases may allow payment or choosing to contest.',
  },
  {
    term: 'CMVR Rule 167A',
    plainMeaning: 'Central Motor Vehicles Rules standards governing electronic monitoring cameras, timestamp/plate clarity, and notice procedures.',
  },
  {
    term: 'Compounding vs Contesting',
    plainMeaning: 'Compounding settles an offence by paying the notified fine without trial; contesting asks the designated court to hear your factual evidence.',
  },
  {
    term: 'Municipal Road Signage Custodian',
    plainMeaning: 'Municipal corporations / ULBs or PWD bodies typically maintain street-level speed, no-parking, and lane signs separate from Traffic Police enforcement.',
  },
  {
    term: 'Stale Source',
    plainMeaning: 'A portal or policy record whose last-verified date has exceeded its review interval; verify directly with the authority before relying on it.',
  },
]);

export const SORT_OPTIONS = Object.freeze([
  'relevance',
  'authority_tier',
  'last_verified_desc',
  'id_asc',
]);

export const SORT_OPTION_LABELS = Object.freeze({
  relevance: 'Relevance (exact ID > title/authority > phrase match)',
  authority_tier: 'Authority level (Central -> State -> District -> Municipal -> Institutional)',
  last_verified_desc: 'Last verified date (newest first)',
  id_asc: 'Record ID (A-Z)',
});

export const SUBMISSION_KINDS = Object.freeze([
  'source_correction',
  'classification_appeal',
]);

export const SUBMISSION_KIND_LABELS = Object.freeze({
  source_correction: 'Report inaccurate, stale, or broken official source',
  classification_appeal: 'Appeal automated authority routing or date/discrepancy cue',
});

export const APPEAL_TARGETS = Object.freeze([
  'source_record',
  'authority_mapping',
  'timeline_or_payment_cue',
  'signage_or_evidence_cue',
]);

export const APPEAL_TARGET_LABELS = Object.freeze({
  source_record: 'Published catalog source details',
  authority_mapping: 'Jurisdiction / 5-tier authority mapping',
  timeline_or_payment_cue: 'Date conflict or payment discrepancy cue',
  signage_or_evidence_cue: 'Signage / vehicle mismatch observation cue',
});

export const CORRECTION_REASONS = Object.freeze([
  'broken_official_link',
  'wrong_jurisdiction_mapping',
  'outdated_portal_or_rule',
  'conflicting_official_notices',
  'missing_deadline_or_court_step',
  'unclear_plain_language',
  'classification_disagreement',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  broken_official_link: 'Broken or moved official link',
  wrong_jurisdiction_mapping: 'Wrong issuing authority or state mapping',
  outdated_portal_or_rule: 'Outdated portal procedure or rule note',
  conflicting_official_notices: 'Conflicting portal or court notices',
  missing_deadline_or_court_step: 'Missing court or payment follow-up step',
  unclear_plain_language: 'Unclear plain-language label or explanation',
  classification_disagreement: 'Automated timeline/authority cue seems inaccurate',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'needs_correction',
  'retire',
  'reopen',
]);

export const REVIEW_ACTION_LABELS = Object.freeze({
  approve: 'Approve / verify current source',
  correct: 'Correct record fields & mark verified',
  needs_correction: 'Flag needs correction (unverified)',
  retire: 'Retire outdated record',
  reopen: 'Reopen retired record for review',
});

export const CORRECTION_RESOLUTIONS = Object.freeze([
  'resolved',
  'dismissed',
  'escalated',
]);

export const CORRECTION_RESOLUTION_LABELS = Object.freeze({
  resolved: 'Resolved — catalog or guidance updated',
  dismissed: 'Dismissed — current authoritative record confirmed',
  escalated: 'Escalated — pending further state/court check',
});

export const EVIDENCE_POLICY = Object.freeze({
  maxFiles: 6,
  maxFileBytes: 5 * 1024 * 1024, // 5 MB
  maxImageDimensionPx: 4096,
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
});

export const FOLLOWUP_LIMITS = Object.freeze({
  maxNotesLength: 600,
  maxLocationLabelLength: 140,
  maxCorrectionReasonLength: 240,
  maxAppealNoteLength: 500,
});

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  nonEvasion:
    'Civic Help Setu helps you organise factual challan, vehicle, signage, and payment records for legitimate clarification or contest routes. It never advises evading lawful traffic penalties or fabricating claims.',
  nonSubmission:
    'Civic Help Setu prepares private checklists and draft summaries only. It does NOT submit any e-challan grievance, payment check, or court contest filing.',
  neutralObservation:
    'All checks and discrepancy cues shown here are unverified personal observations derived from the details you enter — never a legal ruling or official finding.',
  privacyMinimization:
    'Never enter Aadhaar numbers, PAN, full driving licence numbers, passwords, OTPs, CVVs, UPI PINs, bank credentials, full home addresses, or unredacted phone numbers.',
  evidenceRetention:
    'Checklists, drafts, and local image previews remain private in your browser (isolated per account or guest). No photo or PDF bytes are uploaded to Civic Help Setu servers.',
  translationBoundary:
    'Only interface labels are translated across languages. Authoritative portal rules and legal procedures stay in English and are never silently machine-translated.',
});

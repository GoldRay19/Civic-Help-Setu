/**
 * Versioned constants, enumerations, freshness policies, and privacy notices
 * for the Public Distribution System entitlement exception and dealer grievance
 * preparation workspace (#4307, #5444).
 *
 * Shared between browser components and the serverless API handler (Node ESM safe).
 */

export const PDS_EPOS_SCHEMA_VERSION = '1.0.0';
export const PDS_EPOS_DRAFT_SCHEMA_VERSION = 1;
export const PDS_EPOS_API_BASE = '/api/pds-epos-case-builder';
export const PDS_EPOS_DRAFT_STORAGE_PREFIX = 'civicbridge_pds_epos_draft_v1';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central government',
  state: 'State / UT government',
  district: 'District / statutory redressal',
  municipal: 'Local body / vigilance committee',
  institutional: 'Fair Price Shop (FPS) / operator',
});

export const RECORD_CATEGORIES = Object.freeze([
  'statutory_framework',
  'biometric_exception_rule',
  'food_security_allowance',
  'portability_onorc',
  'epos_transaction_portal',
  'state_grievance_portal',
  'helpline_directory',
  'dgro_redressal',
  'food_commission_appeal',
  'public_grievance_portal',
  'rti_records',
  'consumer_boundary',
  'vigilance_committee',
  'fps_operator_duty',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  statutory_framework: 'Statutory framework (NFSA / TPDS)',
  biometric_exception_rule: 'Biometric / OTP fallback rule',
  food_security_allowance: 'Food Security Allowance rules',
  portability_onorc: 'ONORC / portability portal',
  epos_transaction_portal: 'ePoS transaction & receipt portal',
  state_grievance_portal: 'State PDS grievance portal',
  helpline_directory: 'Toll-free helpline directory',
  dgro_redressal: 'District Grievance Redressal Officer (DGRO)',
  food_commission_appeal: 'State Food Commission appeal',
  public_grievance_portal: 'Central public grievance portal',
  rti_records: 'RTI / stock & ePoS log request',
  consumer_boundary: 'Scope boundary (non-applicable forum)',
  vigilance_committee: 'Ward / village vigilance committee',
  fps_operator_duty: 'FPS dealer obligations',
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
  partial: 'Partial data — verify locally',
  conflicting: 'Conflicting / transition notice',
  unverified: 'Unverified — needs review',
  unsupported: 'Outside scope / unsupported',
  missing: 'Local directory data missing',
  retired: 'Retired record',
});

export const FRESHNESS_TIERS = Object.freeze([
  'epos_portal_status',
  'state_grievance_portal',
  'helpline_directory',
  'statutory_rules',
]);

/**
 * Configurable maximum age (in days) before a source record is flagged stale
 * and blocked from appearing as a current verified fact.
 * Higher-volatility portal/helpline details use shorter verification cycles.
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  epos_portal_status: 30,
  state_grievance_portal: 60,
  helpline_directory: 90,
  statutory_rules: 180,
});

export const CASE_ISSUE_TYPES = Object.freeze([
  'not_selected',
  'biometric_auth_failure',
  'otp_or_iris_failure',
  'epos_connectivity_outage',
  'quantity_shortfall_or_weighment',
  'portability_onorc_failure',
  'missing_or_mismatched_receipt',
  'overcharge_above_applicable_price',
  'proxy_or_nominee_refusal',
  'request_epos_or_stock_records',
  'entitlement_category_or_quantity_dispute',
  'dealer_refusal_or_fallback_not_recorded',
  'stock_or_price_notice_not_displayed',
  'grievance_acknowledgement_or_response',
]);

export const CASE_ISSUE_LABELS = Object.freeze({
  not_selected: 'Select an issue category',
  biometric_auth_failure: 'Fingerprint / biometric authentication failed',
  otp_or_iris_failure: 'Aadhaar-linked OTP or iris authentication failed',
  epos_connectivity_outage: 'ePoS device offline / server timeout / outage',
  quantity_shortfall_or_weighment: 'Quantity shortfall or weighment discrepancy',
  portability_onorc_failure: 'ONORC inter-state / intra-state portability failure',
  missing_or_mismatched_receipt: 'Missing, unreadable, or mismatched ePoS receipt',
  overcharge_above_applicable_price: 'Charged above applicable / zero-rupee price',
  proxy_or_nominee_refusal: 'Authorized nominee / exception register refused',
  request_epos_or_stock_records: 'Need ePoS log or stock register copy (RTI)',
  entitlement_category_or_quantity_dispute: 'Entitlement category or quantity needs official confirmation',
  dealer_refusal_or_fallback_not_recorded: 'Dealer refusal or exception fallback not recorded',
  stock_or_price_notice_not_displayed: 'Stock, entitlement, or price information not displayed',
  grievance_acknowledgement_or_response: 'Track a grievance acknowledgement, notice, or response',
});

/**
 * User-entered chronology categories. These labels organise a preparation
 * record; they do not assert that a grievance was filed or an authority acted.
 */
export const PDS_PROCESS_STAGES = Object.freeze([
  'shop_visit_recorded',
  'enquiry_prepared',
  'submission_recorded_by_user',
  'acknowledgement_recorded_by_user',
  'notice_or_document_received',
  'review_or_inspection_recorded',
  'response_recorded_by_user',
  'follow_up_prepared',
  'escalation_prepared',
  'appeal_prepared',
]);

export const PDS_PROCESS_STAGE_LABELS = Object.freeze({
  shop_visit_recorded: 'Shop visit or counter interaction noted',
  enquiry_prepared: 'Enquiry prepared',
  submission_recorded_by_user: 'User recorded an external submission',
  acknowledgement_recorded_by_user: 'User recorded an acknowledgement',
  notice_or_document_received: 'Notice or document received',
  review_or_inspection_recorded: 'Review or inspection noted',
  response_recorded_by_user: 'User recorded a response',
  follow_up_prepared: 'Follow-up prepared',
  escalation_prepared: 'Escalation prepared',
  appeal_prepared: 'Appeal preparation noted',
});

export const PDS_PROCESS_ACTORS = Object.freeze([
  'resident_note',
  'fair_price_shop',
  'local_food_office',
  'district_supply_office',
  'district_grievance_officer',
  'state_food_department',
  'state_food_commission',
  'central_food_department',
  'other_public_authority',
]);

export const PDS_PROCESS_ACTOR_LABELS = Object.freeze({
  resident_note: 'Resident note',
  fair_price_shop: 'Fair Price Shop / dealer',
  local_food_office: 'Local food-supply office',
  district_supply_office: 'District food-supply office',
  district_grievance_officer: 'District Grievance Redressal Officer',
  state_food_department: 'State / UT Food Department',
  state_food_commission: 'State Food Commission',
  central_food_department: 'Central Department of Food and Public Distribution',
  other_public_authority: 'Other public authority',
});

export const PDS_PROCESS_EVENT_LIMITS = Object.freeze({
  maxEntries: 100,
  maxNoteCharacters: 300,
});

export const AUTH_FAILURE_MODES = Object.freeze([
  'not_applicable',
  'fingerprint_mismatch',
  'otp_not_received',
  'iris_unavailable',
  'network_or_server_timeout',
  'device_fault_or_absent',
  'aadhaar_seeding_mismatch',
  'nominee_refused',
]);

export const AUTH_FAILURE_MODE_LABELS = Object.freeze({
  not_applicable: 'Not an authentication issue',
  fingerprint_mismatch: 'Fingerprint mismatch / worn biometrics',
  otp_not_received: 'OTP not received on seeded mobile',
  iris_unavailable: 'Iris scanner unavailable or failed',
  network_or_server_timeout: 'Network / server timeout during ePoS call',
  device_fault_or_absent: 'ePoS device faulty, switched off, or absent',
  aadhaar_seeding_mismatch: 'Aadhaar seeding / member record mismatch',
  nominee_refused: 'Authorized nominee / proxy refused',
});

export const CARD_CATEGORIES = Object.freeze([
  'unsure',
  'PHH',
  'AAY',
  'state_non_nfsa',
]);

export const CARD_CATEGORY_LABELS = Object.freeze({
  unsure: 'Unsure / verify card category on state portal',
  PHH: 'Priority Household (PHH) — NFSA statutory category',
  AAY: 'Antyodaya Anna Yojana (AAY) — NFSA statutory category',
  state_non_nfsa: 'State / non-NFSA category (state rules apply)',
});

export const PORTABILITY_SCOPES = Object.freeze([
  'same_fps',
  'intra_state',
  'inter_state',
]);

export const PORTABILITY_SCOPE_LABELS = Object.freeze({
  same_fps: 'Assigned Fair Price Shop (no portability)',
  intra_state: 'Different shop in same State / UT (intra-state)',
  inter_state: 'Different State / UT (inter-state ONORC)',
});

export const FALLBACK_OFFERED_OPTIONS = Object.freeze([
  'unknown',
  'yes_completed',
  'yes_failed',
  'no_fallback_offered',
]);

export const FALLBACK_OFFERED_LABELS = Object.freeze({
  unknown: 'Not sure / not recorded',
  yes_completed: 'Fallback offered and ration issued',
  yes_failed: 'Fallback attempted but also failed',
  no_fallback_offered: 'No OTP, nominee, or manual register fallback offered',
});

export const SORT_OPTIONS = Object.freeze([
  'relevance',
  'authority_asc',
  'last_verified_desc',
  'title_asc',
  'id_asc',
]);

export const SORT_OPTION_LABELS = Object.freeze({
  relevance: 'Match relevance',
  authority_asc: 'Authority level (Central → Institutional)',
  last_verified_desc: 'Most recently verified',
  title_asc: 'Title (A–Z)',
  id_asc: 'Record ID (A–Z)',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'retire',
  'reopen',
]);

export const REVIEW_ACTION_LABELS = Object.freeze({
  approve: 'Approve as verified',
  correct: 'Mark needs correction',
  retire: 'Retire record',
  reopen: 'Reopen for review',
});

export const CORRECTION_REASONS = Object.freeze([
  'broken_or_redirected_url',
  'helpline_changed',
  'outdated_portal_process',
  'wrong_jurisdiction_or_authority',
  'missing_or_conflicting_rule',
  'duplicate_record',
  'other_factual_error',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  broken_or_redirected_url: 'Official URL is broken or redirected',
  helpline_changed: 'Helpline number changed or inactive',
  outdated_portal_process: 'Portal workflow or requirement changed',
  wrong_jurisdiction_or_authority: 'Wrong jurisdiction or authority mapped',
  missing_or_conflicting_rule: 'Missing or conflicting official source detail',
  duplicate_record: 'Duplicate record in catalog',
  other_factual_error: 'Other factual error (no personal data)',
});

export const DEFAULT_CHECKLIST_TEMPLATE = Object.freeze([
  {
    id: 'chk_date_time',
    label: 'Record exact date, approximate time, and FPS visit sequence (do not include names)',
    group: 'Timeline',
  },
  {
    id: 'chk_auth_mode',
    label: 'Note authentication method attempted (biometric, iris, OTP, nominee, manual register)',
    group: 'Transaction',
  },
  {
    id: 'chk_error_text',
    label: 'Capture the exact ePoS error wording or screen photo without personal numbers',
    group: 'Transaction',
  },
  {
    id: 'chk_receipt',
    label: 'Save receipt/slip photo or note explicitly that no receipt was issued',
    group: 'Receipt',
  },
  {
    id: 'chk_quantity_price',
    label: 'Note expected vs received weight/items and any amount requested or paid',
    group: 'Discrepancy',
  },
  {
    id: 'chk_fallback',
    label: 'Record whether an alternative fallback (OTP, nominee, exception register) was offered',
    group: 'Fallback',
  },
  {
    id: 'chk_portal_history',
    label: 'Check transaction history on Mera Ration / state ePoS portal using official destination',
    group: 'Verification',
  },
  {
    id: 'chk_redaction',
    label: 'Mask Aadhaar, ration card numbers, phone numbers, faces, and addresses before sharing',
    group: 'Privacy',
  },
  {
    id: 'chk_notice_or_display',
    label: 'Note the relevant entitlement, stock, or price notice; keep any photo private and redact people and identifiers before sharing.',
    group: 'Dealer interaction',
  },
  {
    id: 'chk_acknowledgement',
    label: 'Record whether an acknowledgement, notice, or written response was received; keep reference numbers private.',
    group: 'Follow-up',
  },
  {
    id: 'chk_followup_route',
    label: 'Check the issuing State/UT food department source and identify any designated district grievance office before escalation.',
    group: 'Authority route',
  },
]);

export const EVIDENCE_POLICY = Object.freeze({
  maxFileBytes: 5 * 1024 * 1024, // 5 MB
  maxFilesPerDraft: 6,
  maxImageDimensionPx: 4096,
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
});

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  nonSubmission:
    'Civic Help Setu is an independent case-preparation workspace. It does NOT submit grievances, appeals, or RTI requests to any government authority and never claims a government application was filed.',
  noSensitiveData:
    'Do not enter Aadhaar numbers, full ration card numbers, OTPs, passwords, PINs, bank account numbers, payment credentials, phone numbers, names, or residential addresses.',
  neutralObservation:
    'Discrepancy outputs and checklist notes are neutral reported observations based solely on user input — NOT verified legal findings, eligibility determinations, or proof of violation.',
  evidenceRetention:
    'Files stay strictly inside this browser tab memory during preparation. Raw file bytes are never uploaded to Civic Help Setu servers or saved in localStorage; only non-binary metadata (file name, type, size, EXIF status) is stored when you choose to save a draft.',
  evidenceExposure:
    'Raster images (JPEG/PNG/WebP) are redrawn locally to strip EXIF/GPS/camera metadata when supported by your browser. Visible pixels (faces, printed ration card numbers, Aadhaar digits, shop signage, QR codes, phone numbers) remain visible and must be masked before sharing. PDF internal metadata cannot be safely stripped client-side.',
  externalLinks:
    'Official filing and status checks happen on external government portals. Links below are marked (leaves Civic Help Setu).',
  translationBoundary:
    'Interface labels follow your selected language where translated. Official source descriptions, rules, and legal references remain in English and are not machine-translated as authoritative text.',
  eligibilityBoundary:
    'Search matches explain which catalog fields matched your query. A match does NOT imply household eligibility, entitlement amount, or grievance outcome.',
});

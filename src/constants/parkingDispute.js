/**
 * Versioned constants, enumerations, freshness policies, and privacy notices
 * for the Municipal Parking Fee Dispute and Digital Receipt Verification Assistant (#4318).
 *
 * Shared between browser components and the serverless API handler (Node ESM safe).
 */

export const PARKING_SCHEMA_VERSION = '1.0.0';
export const PARKING_DRAFT_SCHEMA_VERSION = 1;
export const PARKING_API_BASE = '/api/parking-fee-dispute';
export const PARKING_DRAFT_STORAGE_PREFIX = 'civicbridge_parking_dispute_draft_v1';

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
  district: 'District / Consumer forum',
  municipal: 'Municipal / local body',
  institutional: 'Operator / institutional',
});

export const RECORD_CATEGORIES = Object.freeze([
  'tariff_schedule',
  'regulatory_framework',
  'emergency_surge_rule',
  'commercial_parking_rule',
  'municipal_grievance',
  'consumer_redressal',
  'public_grievance_portal',
  'rti_records',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  tariff_schedule: 'Parking tariff schedule',
  regulatory_framework: 'Statutory parking rules',
  emergency_surge_rule: 'Air-quality / surge directive',
  commercial_parking_rule: 'Commercial complex rule',
  municipal_grievance: 'Municipal grievance channel',
  consumer_redressal: 'Consumer commission / helpline',
  public_grievance_portal: 'Public grievance portal',
  rti_records: 'RTI / tender record request',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'superseded',
  'incomplete',
  'unavailable',
  'unverified',
  'unsupported',
  'missing',
  'retired',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified public reference',
  partial: 'Partial data — check portal',
  conflicting: 'Conflicting / transition notice',
  superseded: 'Superseded by newer notice',
  incomplete: 'Incomplete — review needed',
  unavailable: 'Source unavailable',
  unverified: 'Unverified — needs review',
  unsupported: 'Not supported by this record',
  missing: 'Tariff data missing',
  retired: 'Retired record',
});

export const RULE_TIERS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const RULE_TIER_LABELS = Object.freeze({
  national: 'National / Central rules',
  state: 'State / UT rules',
  district: 'District / Consumer forum rules',
  municipal: 'Municipal / ULB rules',
  agency: 'Agency / operator-specific rules',
});

export const JOURNEY_STEPS = Object.freeze([
  {
    id: 'sources',
    step: 1,
    title: 'Find Schedule',
    plainHint: 'Match your city, authority level, and check if the source is fresh.',
  },
  {
    id: 'receipt',
    step: 2,
    title: 'Check Receipt',
    plainHint: 'Enter your receipt details and add any local photos safely.',
  },
  {
    id: 'reconcile',
    step: 3,
    title: 'Reconcile & Timeline',
    plainHint: 'Compare line by line, check required evidence, and log a timeline.',
  },
  {
    id: 'summary',
    step: 4,
    title: 'Review & Print',
    plainHint: 'Verify dates and print or save your private preparation summary.',
  },
]);

export const RECEIPT_REQUIRED_FIELDS = Object.freeze([
  { key: 'lotName', label: 'Parking lot name or landmark', required: true, hint: 'Identifies which site or zone issued the receipt.' },
  { key: 'entryDate', label: 'Date and entry/exit time', required: true, hint: 'Needed to verify hourly rounding and active surge dates.' },
  { key: 'vehicleType', label: 'Vehicle category (2W/4W/EV)', required: true, hint: 'Published slabs differ by vehicle class.' },
  { key: 'amountCharged', label: 'Amount charged (₹)', required: true, hint: 'Printed or digital fee paid or demanded.' },
  { key: 'receiptIdentifier', label: 'Receipt / slip / transaction ref', required: false, hint: 'Helps reference the payment without sharing card/UPI credentials.' },
  { key: 'operatorName', label: 'Authorized contractor / agency name', required: false, hint: 'Helps verify whether the collector matches the municipal tender.' },
  { key: 'postedRateVisible', label: 'Displayed tariff board matches slip', required: false, hint: 'Optional check comparing the site board with the amount charged.' },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'ev-receipt-copy',
    label: 'Receipt copy or payment observation note',
    requirement: 'required',
    plainExplanation: 'Printed slip, digital QR receipt, or neutral note if no receipt was issued (mask card/UPI digits first).',
  },
  {
    id: 'ev-date-duration',
    label: 'Parking date, entry time, and exit time',
    requirement: 'required',
    plainExplanation: 'Confirms duration billed and whether a time-bound air-quality/surge order applied.',
  },
  {
    id: 'ev-location-landmark',
    label: 'Lot landmark, zone, and municipal body',
    requirement: 'required',
    plainExplanation: 'Separates municipal lots (e.g. NDMC vs MCD) from private or commercial sites without sharing your home address.',
  },
  {
    id: 'ev-tariff-board',
    label: 'Photo of the posted parking rate board',
    requirement: 'optional',
    plainExplanation: 'Shows the displayed rate and contractor name at the entrance (EXIF metadata is stripped locally for images).',
  },
  {
    id: 'ev-pass-or-bill',
    label: 'Monthly pass, EV proof, or mall/movie bill (if relevant)',
    requirement: 'optional',
    plainExplanation: 'Supports checks for surge exemptions or commercial free-parking windows (redact payment details).',
  },
  {
    id: 'ev-active-order',
    label: 'Reference to active GRAP or revised circular notice',
    requirement: 'optional',
    plainExplanation: 'Useful when an operator cites a temporary surge or amended municipal fee order.',
  },
  {
    id: 'ev-written-request',
    label: 'Copy of prior note sent to site operator or helpline docket',
    requirement: 'optional',
    plainExplanation: 'Helpful when escalating to municipal portals, NCH, or a Consumer Commission.',
  },
]);

export const PARKING_TERMINOLOGY_GLOSSARY = Object.freeze([
  {
    term: 'Tariff Schedule',
    plainMeaning: 'The official fee chart approved by a municipality or agency showing maximum charges per hour, day, or pass.',
  },
  {
    term: 'MLCP',
    plainMeaning: 'Multi-Level Car Parking — an enclosed or stacked parking building whose rates are often higher than open surface lots.',
  },
  {
    term: 'GRAP',
    plainMeaning: 'Graded Response Action Plan — emergency air-pollution rules in Delhi-NCR that can temporarily raise parking fees during high pollution stages.',
  },
  {
    term: 'Area Parking Plan',
    plainMeaning: 'A local map and rule sheet notified by a city authority listing which streets or lots are authorized for paid parking.',
  },
  {
    term: 'Remunerative Project Cell',
    plainMeaning: 'The municipal wing (for example in MCD) that awards parking contracts and monitors authorized contractors.',
  },
  {
    term: 'Superseded Record',
    plainMeaning: 'An older circular or fee notice that has been replaced by a newer official notice and should no longer be used as current proof.',
  },
  {
    term: 'Stale Source',
    plainMeaning: 'A reference whose last-verified date is older than its allowed review window; confirm the live official portal before relying on it.',
  },
  {
    term: 'EV&DM',
    plainMeaning: 'Enforcement, Vigilance & Disaster Management wing (used by GHMC in Hyderabad for civic compliance and commercial parking orders).',
  },
  {
    term: 'NCH / e-Jagriti',
    plainMeaning: 'National Consumer Helpline (pre-litigation phone/portal support for paid commercial services) and the formal Consumer Commission filing platform (transitioning from e-Daakhil).',
  },
  {
    term: 'RTI',
    plainMeaning: 'Right to Information — a legal way to ask a public authority for certified copies of existing parking tenders, contractor lists, or fee orders.',
  },
]);

export const ORIGIN_LABELS = Object.freeze({
  user_entered: 'User-entered (unverified)',
  official_reference: 'Official published reference',
  reconciliation_check: 'Reconciliation check (observation only)',
});

export const TARIFF_DATA_STATUSES = Object.freeze([
  'published_base_rates',
  'variable_by_lot',
  'conditional',
  'missing',
  'unsupported',
  'not_applicable',
]);

export const FRESHNESS_TIERS = Object.freeze([
  'dynamic_tariff',
  'municipal_circular',
  'grievance_portal',
  'statutory_rules',
]);

/**
 * Configurable maximum age (in days) before a source record is flagged stale
 * and blocked from appearing as a current verified fact.
 * Higher volatility information uses shorter verification intervals.
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  dynamic_tariff: 30,
  municipal_circular: 90,
  grievance_portal: 90,
  statutory_rules: 180,
});

export const DISPUTE_ISSUE_TYPES = Object.freeze([
  'overcharge_above_posted',
  'no_receipt_or_invalid_receipt',
  'unposted_rate_board',
  'unauthorized_lot_or_attendant',
  'commercial_free_window_denied',
  'grap_surge_confusion',
  'vehicle_damage_or_service_deficiency',
  'request_tender_or_tariff_copy',
]);

export const DISPUTE_ISSUE_LABELS = Object.freeze({
  overcharge_above_posted: 'Charged above posted or published rate',
  no_receipt_or_invalid_receipt: 'No receipt or missing digital receipt details',
  unposted_rate_board: 'Missing or unreadable tariff display board',
  unauthorized_lot_or_attendant: 'Suspected unauthorized lot or attendant',
  commercial_free_window_denied: 'Commercial complex free window denied',
  grap_surge_confusion: 'Possible air-quality / surge fee confusion',
  vehicle_damage_or_service_deficiency: 'Service deficiency or damage at paid lot',
  request_tender_or_tariff_copy: 'Need certified tender or tariff schedule (RTI)',
});

export const VEHICLE_TYPES = Object.freeze([
  'two_wheeler',
  'four_wheeler',
  'commercial_vehicle',
  'electric_vehicle',
  'cycle',
  'other',
]);

export const VEHICLE_TYPE_LABELS = Object.freeze({
  two_wheeler: 'Two-wheeler',
  four_wheeler: 'Four-wheeler / Car',
  commercial_vehicle: 'Commercial vehicle',
  electric_vehicle: 'Electric vehicle (EV)',
  cycle: 'Bicycle',
  other: 'Other / unspecified',
});

export const RECEIPT_MODES = Object.freeze([
  'digital_qr_or_app',
  'printed_thermal',
  'handwritten_slip',
  'no_receipt',
]);

export const RECEIPT_MODE_LABELS = Object.freeze({
  digital_qr_or_app: 'Digital / QR / app receipt',
  printed_thermal: 'Printed machine slip',
  handwritten_slip: 'Handwritten slip',
  no_receipt: 'No receipt issued',
});

export const SORT_OPTIONS = Object.freeze([
  { value: 'relevance', label: 'Relevance (best match first)' },
  { value: 'authority_asc', label: 'Authority (A to Z)' },
  { value: 'verified_desc', label: 'Last verified (newest first)' },
  { value: 'id_asc', label: 'Record ID (A to Z)' },
]);

export const REVIEW_STATES = Object.freeze([
  'approved',
  'pending_review',
  'needs_correction',
  'retired',
]);

export const REVIEW_ACTIONS = Object.freeze({
  approve: 'approved',
  correct: 'needs_correction',
  retire: 'retired',
  reopen: 'approved',
});

export const CORRECTION_REASONS = Object.freeze([
  'outdated_tariff_rate',
  'broken_or_moved_url',
  'wrong_authority_mapping',
  'missing_circular_or_deadline',
  'conflicting_official_order',
  'language_or_clarity_issue',
  'other_record_error',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  outdated_tariff_rate: 'Tariff rate appears outdated',
  broken_or_moved_url: 'Official link moved or broken',
  wrong_authority_mapping: 'Wrong authority or jurisdiction',
  missing_circular_or_deadline: 'Missing circular, rule, or deadline',
  conflicting_official_order: 'Conflicting official orders',
  language_or_clarity_issue: 'Plain-language or label issue',
  other_record_error: 'Other factual error',
});

export const CORRECTION_SUBMISSION_KINDS = Object.freeze([
  'record_correction',
  'classification_appeal',
]);

export const CORRECTION_SUBMISSION_KIND_LABELS = Object.freeze({
  record_correction: 'Source record correction',
  classification_appeal: 'Appeal automated comparison or authority classification',
});

export const APPEAL_TARGETS = Object.freeze([
  'discrepancy_comparison',
  'authority_mapping',
  'source_classification',
  'other',
]);

export const APPEAL_TARGET_LABELS = Object.freeze({
  discrepancy_comparison: 'Fee discrepancy or GRAP/free-window classification',
  authority_mapping: 'Responsible authority or tier mapping',
  source_classification: 'Stale, conflicting, or superseded status',
  other: 'Other automated classification',
});

export const CORRECTION_RESOLUTION_STATES = Object.freeze([
  'pending_review',
  'resolved',
  'dismissed',
  'escalated',
]);

export const CORRECTION_RESOLUTION_ACTIONS = Object.freeze({
  resolve: 'resolved',
  dismiss: 'dismissed',
  escalate: 'escalated',
});

export const RANKING_FIELD_WEIGHTS = Object.freeze([
  { field: 'Record ID', weight: 6 },
  { field: 'Title', weight: 4 },
  { field: 'Issuing authority', weight: 4 },
  { field: 'Location', weight: 3 },
  { field: 'Keywords', weight: 3 },
  { field: 'Helpline', weight: 3 },
  { field: 'Source title', weight: 2 },
  { field: 'Category', weight: 2 },
  { field: 'Summary', weight: 2 },
]);

export const PARKING_ROUTE_PATHS = Object.freeze([
  '/parking-fee-dispute',
  '/parking-receipt-verification',
  '/services/parking-fee-dispute',
]);

export const EVIDENCE_POLICY = Object.freeze({
  maxBytes: 5 * 1024 * 1024, // 5 MB
  maxFiles: 6,
  maxImageDimensionPx: 4096,
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  retentionNotice:
    'Selected receipts and photos stay private in your browser memory or local draft storage. Nothing is uploaded to Civic Help Setu servers unless you choose an external official portal yourself. Do not keep files on a shared device; use Clear Draft when finished.',
  metadataNotice:
    'For JPEG, PNG, and WebP images, Civic Help Setu re-encodes the image locally on a canvas to strip EXIF, GPS, and camera metadata. Text printed inside the photo (timestamps, vehicle plates, QR codes, faces, UPI names) stays visible — crop or mask them before sharing. PDF metadata cannot be stripped safely inside the browser; inspect PDFs before sending to any authority.',
});

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  noSubmission:
    'Civic Help Setu prepares checklists and draft summaries only. It does NOT submit any complaint, refund request, or RTI to a parking operator, municipality, consumer commission, or government portal.',
  neutralObservation:
    'A discrepancy flagged here is a reported observation based on the figures you entered and the referenced public source. It is not a legal ruling or a verified finding against any operator.',
  noCredentials:
    'Never enter passwords, OTPs, card numbers, CVVs, UPI PINs, bank account numbers, Aadhaar, PAN, phone numbers, or full residential addresses.',
  matchDisclaimer:
    'Matching a record explains why it appeared in search results. A match does not confirm eligibility, fee violation, or jurisdiction for your specific parking site.',
  translationNotice:
    'Only interface labels are translated. Official portal references, statutory rules, and procedural text stay in English and are not machine-translated.',
});

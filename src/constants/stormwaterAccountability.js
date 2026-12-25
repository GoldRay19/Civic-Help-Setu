/**
 * Versioned constants, enumerations, freshness policies, authority mappings, and privacy notices
 * for the Urban Flooding and Stormwater Drainage Incident Accountability Network (#4306).
 *
 * Shared between browser components and the serverless API handler (Node ESM safe).
 */

export const STORMWATER_SCHEMA_VERSION = '1.0.0';
export const STORMWATER_DRAFT_SCHEMA_VERSION = 1;
export const STORMWATER_API_BASE = '/api/stormwater-accountability';
export const STORMWATER_DRAFT_STORAGE_PREFIX = 'civicbridge_stormwater_accountability_draft_v1';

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
  district: 'District administration / DDMA',
  municipal: 'Municipal / local body',
  institutional: 'Road, rail, or utility agency',
});

export const RECORD_CATEGORIES = Object.freeze([
  'rainfall_advisory',
  'flood_management_policy',
  'stormwater_drainage_ops',
  'desilting_work_order',
  'municipal_grievance',
  'public_grievance_portal',
  'rti_records',
  'road_drain_handoff',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  rainfall_advisory: 'Rainfall & weather advisory',
  flood_management_policy: 'Urban flood management policy',
  stormwater_drainage_ops: 'Stormwater drainage operations',
  desilting_work_order: 'Desilting & work order tracking',
  municipal_grievance: 'Municipal grievance channel',
  public_grievance_portal: 'Public grievance portal',
  rti_records: 'RTI / work-order record access',
  road_drain_handoff: 'Inter-agency road/drain handoff',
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
  partial: 'Partial data — confirm locally',
  conflicting: 'Conflicting / overlapping jurisdiction',
  unverified: 'Unverified — needs maintainer review',
  unsupported: 'Not supported by this record',
  missing: 'Source data missing',
  retired: 'Retired record',
});

export const DATA_COMPLETENESS_STATES = Object.freeze([
  'complete',
  'partial',
  'missing',
  'conflicting',
  'unsupported',
]);

export const FRESHNESS_TIERS = Object.freeze([
  'live_rainfall_alert',
  'work_order_status',
  'desilting_schedule',
  'municipal_grievance',
  'statutory_guideline',
]);

/**
 * Configurable maximum age (in days) before a source record is flagged stale
 * and prevented from appearing as a current verified fact.
 * Higher-volatility operational information uses shorter verification intervals.
 */
export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  live_rainfall_alert: 1,
  work_order_status: 7,
  desilting_schedule: 30,
  municipal_grievance: 90,
  statutory_guideline: 180,
});

export const INCIDENT_TYPES = Object.freeze([
  'waterlogging_road',
  'blocked_stormwater_drain',
  'missing_or_damaged_cover',
  'recurrent_underpass_flooding',
  'desilting_silt_left_uncollected',
  'overflow_network_unconfirmed',
]);

export const INCIDENT_TYPE_LABELS = Object.freeze({
  waterlogging_road: 'Road / corridor waterlogging',
  blocked_stormwater_drain: 'Blocked stormwater drain / culvert',
  missing_or_damaged_cover: 'Missing or damaged drain cover',
  recurrent_underpass_flooding: 'Recurring underpass flooding',
  desilting_silt_left_uncollected: 'Desilting silt left uncollected',
  overflow_network_unconfirmed: 'Drain overflow (stormwater vs sewer unconfirmed)',
});

export const ACCOUNTABILITY_STAGES = Object.freeze([
  'resident_observation',
  'rainfall_context_attached',
  'authority_mapping_pending',
  'complaint_filed_externally',
  'work_order_referenced',
  'resolution_evidence_pending',
  'verified_by_authority_externally',
]);

export const ACCOUNTABILITY_STAGE_LABELS = Object.freeze({
  resident_observation: '1. Resident observation recorded (unverified)',
  rainfall_context_attached: '2. Rainfall context noted (external check required)',
  authority_mapping_pending: '3. Responsible ward / agency being confirmed',
  complaint_filed_externally: '4. User reports filing on official portal (not verified by platform)',
  work_order_referenced: '5. Work order / desilting reference noted',
  resolution_evidence_pending: '6. Follow-up / after-work evidence pending',
  verified_by_authority_externally: '7. Resolution confirmed by authority record (user-noted)',
});

export const RAINFALL_CONTEXT_OPTIONS = Object.freeze([
  'unknown_check_imd',
  'light_rain_observed',
  'heavy_rain_observed',
  'post_rain_persistent_pooling',
  'dry_weather_blockage',
]);

export const RAINFALL_CONTEXT_LABELS = Object.freeze({
  unknown_check_imd: 'Not checked — confirm on official IMD portal',
  light_rain_observed: 'Light rain observed locally (resident note)',
  heavy_rain_observed: 'Heavy rain observed locally (resident note)',
  post_rain_persistent_pooling: 'Standing water persists after rain stopped (resident note)',
  dry_weather_blockage: 'Dry-weather blockage or overflow (check sewer vs stormwater)',
});

export const WORK_ORDER_STATES = Object.freeze([
  'not_available',
  'desilting_scheduled_reported',
  'inspection_pending',
  'work_order_issued_number_known',
  'partially_cleared',
  'claimed_complete_needs_check',
  'disputed_or_recurring',
]);

export const WORK_ORDER_STATE_LABELS = Object.freeze({
  not_available: 'No work order or schedule available',
  desilting_scheduled_reported: 'Desilting listed on local schedule (unverified)',
  inspection_pending: 'Inspection reported pending',
  work_order_issued_number_known: 'Work order reference noted',
  partially_cleared: 'Partially cleared (observation)',
  claimed_complete_needs_check: 'Marked closed externally — needs visual verification',
  disputed_or_recurring: 'Recurring waterlogging after prior work',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'retire',
  'reopen',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'broken_or_moved_url',
  'outdated_authority_or_ward',
  'conflicting_official_circular',
  'missing_deadline_or_fee',
  'misclassified_drainage_network',
  'stale_source_record',
  'privacy_concern',
  'other',
]);

export const CORRECTION_ISSUE_LABELS = Object.freeze({
  broken_or_moved_url: 'Broken or moved official URL',
  outdated_authority_or_ward: 'Outdated authority or ward mapping',
  conflicting_official_circular: 'Conflicting official circular or notice',
  missing_deadline_or_fee: 'Missing deadline, fee, or timeline',
  misclassified_drainage_network: 'Stormwater vs sewer network misclassified',
  stale_source_record: 'Stale source record needs re-verification',
  privacy_concern: 'Privacy exposure concern in a public record',
  other: 'Other factual issue',
});

export const EVIDENCE_CATEGORIES = Object.freeze([
  'waterlogging_photo',
  'blocked_drain_photo',
  'damaged_cover_photo',
  'before_after_comparison',
  'official_acknowledgement_pdf',
  'work_order_notice_copy',
]);

export const EVIDENCE_CATEGORY_LABELS = Object.freeze({
  waterlogging_photo: 'Waterlogging observation photo',
  blocked_drain_photo: 'Blocked drain / grate photo (taken safely)',
  damaged_cover_photo: 'Damaged / missing cover photo (taken safely)',
  before_after_comparison: 'Follow-up / after-work photo',
  official_acknowledgement_pdf: 'Complaint acknowledgement copy (PDF/image)',
  work_order_notice_copy: 'Public notice / work order copy (PDF/image)',
});

export const EVIDENCE_POLICY = Object.freeze({
  maxFileBytes: 5 * 1024 * 1024, // 5 MB per file
  maxFiles: 8,
  maxImageDimensionPx: 6000,
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
});

export const RELATED_INTERNAL_ROUTES = Object.freeze([
  {
    path: '/flood-board',
    label: 'UP Flood & Drain Response Board',
    description: 'Community board for Uttar Pradesh road flooding and blocked drains.',
  },
  {
    path: '/flood-depth-reports',
    label: 'Flood Depth Reporting Workspace',
    description: 'Structured depth observation and officer review workflow.',
  },
  {
    path: '/municipal-stormwater-reporting',
    label: 'Stormwater Blockage Guide',
    description: 'Safety checklist and plain-text draft template for stormwater complaints.',
  },
  {
    path: '/municipal-desilting-schedule',
    label: 'Drain Desilting Schedule Guide',
    description: 'Preparation checklist for checking pre-monsoon desilting records.',
  },
]);

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  nonSubmissionBanner:
    'This workspace does NOT submit complaints to any government portal, dispatch field teams, or generate official complaint reference numbers.',
  evidenceDefaultPrivate:
    'Evidence files stay private in your current browser session on this device. Nothing is uploaded to Civic Help Setu servers or published publicly.',
  evidenceRetention:
    'Closing or clearing this draft removes local references. Scoped per account ID (or "guest" when signed out) to avoid cross-user mix-ups on shared devices.',
  metadataNotice:
    'Raster images (JPEG, PNG, WebP) are redrawn onto a clean canvas to strip EXIF/GPS/camera metadata where the browser supports it. PDF metadata, visual faces, vehicle plates, house numbers, and text printed inside documents are NOT automatically removed — inspect every file before sharing externally.',
  piiWarning:
    'Do not enter personal names, phone numbers, email addresses, Aadhaar/PAN, passwords, OTPs, bank accounts, exact residential addresses, vehicle numbers, or allegations against named individuals.',
  neutralityNotice:
    'Resident reports and rainfall notes are labeled as unverified observations. Only authoritative public records or verified inspections establish official findings.',
  externalLinkNotice:
    'Opening an official destination leaves Civic Help Setu. Always confirm current jurisdiction, portal URL, and deadlines on the government site before submitting personal details.',
  translationNotice:
    'Interface labels follow the app language settings. Legal provisions, statutory requirements, and official source references remain in their published English form and are not presented as authoritative machine translations.',
  safetyNotice:
    'Safety first: never enter moving floodwater, open drains, or manholes, and stay clear of exposed electrical cables or submerged equipment. In immediate danger to life, contact your locally verified emergency service.',
  rankingExplanationNote:
    'Search matching uses keyword overlap, category, authority level, and jurisdiction filters. A match NEVER implies eligibility, live safety status, or confirmed agency responsibility.',
});

export const WORKSPACE_TAB_IDS = Object.freeze([
  'sources',
  'incident',
  'summary',
  'correction',
  'review',
]);

export const PROHIBITED_PII_PATTERNS = Object.freeze([
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { id: 'phone', label: 'Indian phone number', regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { id: 'email', label: 'Email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { id: 'secret', label: 'Password/OTP/PIN keyword with value', regex: /\b(?:password|passcode|otp|cvv|pin)\s*[:=]\s*\S+/i },
  { id: 'bank_ifsc', label: 'Bank IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { id: 'door_address', label: 'Exact house/flat/door number', regex: /\b(?:flat|door|house|plot|apartment|apt)\s*(?:no\.?|number|#)?\s*[a-z0-9/-]+\b/i },
  { id: 'vehicle_plate', label: 'Vehicle registration plate', regex: /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/i },
]);

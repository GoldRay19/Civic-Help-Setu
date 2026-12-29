/**
 * Public Government School Meal Quality Inspection and Corrective Action Register (#5231)
 *
 * Domain catalog, provenance schema, jurisdiction-authority mappings,
 * privacy/child-identity redaction, and curated baseline source records.
 *
 * Non-goals & Safety Guarantees:
 * - Never fabricates live government inspection datasets or real child identities.
 * - Strictly separates official findings, explanatory guidance, unverified
 *   community observations, and private notes.
 * - Uses only HTTPS primary statutory/regulator/portal URLs.
 */

import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

export const REGISTER_SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026.12.5231';

// Record tiers distinguishing official authority data from guidance, community input, and private notes
export const RECORD_TIERS = Object.freeze({
  OFFICIAL_PUBLIC: 'official_public',
  EXPLANATORY_GUIDANCE: 'explanatory_guidance',
  COMMUNITY_OBSERVATION: 'community_observation',
  PRIVATE_NOTE: 'private_note',
});

export const RECORD_TIER_LABELS = Object.freeze({
  [RECORD_TIERS.OFFICIAL_PUBLIC]: 'Official Published Finding',
  [RECORD_TIERS.EXPLANATORY_GUIDANCE]: 'Explanatory Guidance',
  [RECORD_TIERS.COMMUNITY_OBSERVATION]: 'Unverified Parent / Community Observation',
  [RECORD_TIERS.PRIVATE_NOTE]: 'Private Local Note (Never Public)',
});

// Record types for filtering and freshness thresholds
export const RECORD_TYPES = Object.freeze({
  INSPECTION_SUMMARY: 'inspection_summary',
  FOOD_SAFETY_OBSERVATION: 'food_safety_observation',
  CORRECTIVE_ACTION_ORDER: 'corrective_action_order',
  FOLLOW_UP_VISIT: 'follow_up_visit',
  AMENDMENT_NOTICE: 'amendment_notice',
  COMMUNITY_OBSERVATION: 'community_observation',
});

export const RECORD_TYPE_LABELS = Object.freeze({
  [RECORD_TYPES.INSPECTION_SUMMARY]: 'Inspection Summary',
  [RECORD_TYPES.FOOD_SAFETY_OBSERVATION]: 'Food-Safety Observation',
  [RECORD_TYPES.CORRECTIVE_ACTION_ORDER]: 'Corrective Action Order',
  [RECORD_TYPES.FOLLOW_UP_VISIT]: 'Follow-Up Visit',
  [RECORD_TYPES.AMENDMENT_NOTICE]: 'Amendment / Superseding Notice',
  [RECORD_TYPES.COMMUNITY_OBSERVATION]: 'Community Observation',
});

// Freshness windows (in days) per record type
export const FRESHNESS_WINDOWS_DAYS = Object.freeze({
  [RECORD_TYPES.INSPECTION_SUMMARY]: 90,
  [RECORD_TYPES.FOOD_SAFETY_OBSERVATION]: 60,
  [RECORD_TYPES.CORRECTIVE_ACTION_ORDER]: 45,
  [RECORD_TYPES.FOLLOW_UP_VISIT]: 60,
  [RECORD_TYPES.AMENDMENT_NOTICE]: 90,
  [RECORD_TYPES.COMMUNITY_OBSERVATION]: 30,
  default: 90,
});

// Jurisdictions supported in the register
export const JURISDICTIONS = Object.freeze({
  IN: 'National (India)',
  DL: 'Delhi (NCT)',
  UP: 'Uttar Pradesh',
  MH: 'Maharashtra',
  TN: 'Tamil Nadu',
  HP: 'Himachal Pradesh',
  KA: 'Karnataka',
  MP: 'Madhya Pradesh',
  RJ: 'Rajasthan',
  GJ: 'Gujarat',
  AP: 'Andhra Pradesh',
  WB: 'West Bengal',
});

// Competent authorities responsible for school meal quality & food safety inspections
export const AUTHORITIES = Object.freeze({
  IN_FSSAI: 'Food Safety and Standards Authority of India (FSSAI)',
  IN_MOE: 'Ministry of Education (DoSE&L — PM POSHAN)',
  DL_DFS: 'Department of Food Safety, Government of NCT of Delhi',
  DL_DOE: 'Directorate of Education, Government of NCT of Delhi',
  UP_FOOD_SAFETY: 'Food Safety and Drug Administration, Uttar Pradesh',
  UP_BASIC_EDU: 'Department of Basic Education, Uttar Pradesh',
  MH_FDA: 'Food and Drug Administration, Maharashtra',
  MH_EDU: 'School Education & Sports Department, Maharashtra',
  TN_FSDA: 'Tamil Nadu Food Safety and Drug Administration Department',
  TN_EDU: 'School Education Department, Tamil Nadu',
  HP_EDU: 'Department of School Education, Himachal Pradesh',
  HP_FOOD_SAFETY: 'Food Safety Authority, Himachal Pradesh',
  KA_FDA: 'Food Safety and Standards Authority, Karnataka',
  MP_FOOD_SAFETY: 'Food Safety Department, Madhya Pradesh',
  RJ_FOOD_SAFETY: 'Food Safety Directorate, Rajasthan',
  GJ_FDCA: 'Food and Drug Control Administration, Gujarat',
  AP_FDA: 'Food Safety Department, Andhra Pradesh',
  WB_EDU: 'School Education Department, West Bengal',
});

// Validated mapping of which authorities belong to each jurisdiction
export const JURISDICTION_AUTHORITIES = Object.freeze({
  IN: ['IN_FSSAI', 'IN_MOE'],
  DL: ['DL_DFS', 'DL_DOE', 'IN_FSSAI'],
  UP: ['UP_FOOD_SAFETY', 'UP_BASIC_EDU', 'IN_FSSAI'],
  MH: ['MH_FDA', 'MH_EDU', 'IN_FSSAI'],
  TN: ['TN_FSDA', 'TN_EDU', 'IN_FSSAI'],
  HP: ['HP_EDU', 'HP_FOOD_SAFETY', 'IN_FSSAI'],
  KA: ['KA_FDA', 'IN_FSSAI'],
  MP: ['MP_FOOD_SAFETY', 'IN_FSSAI'],
  RJ: ['RJ_FOOD_SAFETY', 'IN_FSSAI'],
  GJ: ['GJ_FDCA', 'IN_FSSAI'],
  AP: ['AP_FDA', 'IN_FSSAI'],
  WB: ['WB_EDU', 'IN_FSSAI'],
});

// Primary HTTPS government / statutory / regulator source portals
export const DEFAULT_SOURCE_URLS = Object.freeze({
  IN: 'https://pmposhan.education.gov.in/',
  IN_FSSAI: 'https://fssai.gov.in/',
  IN_FOSCOS: 'https://foscos.fssai.gov.in/',
  DL: 'https://www.edudel.nic.in/',
  UP: 'https://basiceducation.up.gov.in/',
  MH: 'https://fda.maharashtra.gov.in/',
  TN: 'https://foodsafety.tn.gov.in/',
  HP: 'https://mdmhp.nic.in/',
  KA: 'https://foodsafety.karnataka.gov.in/',
  MP: 'https://foodsafety.mp.gov.in/',
  RJ: 'https://foodsafety.rajasthan.gov.in/',
  GJ: 'https://fdca.gujarat.gov.in/',
  AP: 'https://foodsafety.ap.gov.in/',
  WB: 'https://banglarshiksha.wb.gov.in/',
});

// Plain-language workflow milestones
export const DEFAULT_MILESTONES = Object.freeze([
  {
    id: 'verify-source',
    stage: 1,
    label: 'Confirm Official Jurisdiction & Source',
    description: 'Verify the competent authority, locality, and dated primary government source.',
  },
  {
    id: 'inspection-recorded',
    stage: 2,
    label: 'Inspection Summary Published',
    description: 'Record published official inspection summary separately from community observations.',
  },
  {
    id: 'observations-logged',
    stage: 3,
    label: 'Food-Safety Observations Logged',
    description: 'Document kitchen hygiene, potable water, storage, and serving checks without PII.',
  },
  {
    id: 'corrective-actions-planned',
    stage: 4,
    label: 'Corrective Actions Assigned',
    description: 'Each corrective action names a responsible institutional/official owner and due date.',
  },
  {
    id: 'follow-up-scheduled',
    stage: 5,
    label: 'Follow-Up Visit Tracked',
    description: 'Track scheduled or completed verification visits with dates and outcomes.',
  },
  {
    id: 'closure-confirmed',
    stage: 6,
    label: 'Closure Verified',
    description: 'All corrective actions completed and verified by a recent inspection.',
  },
]);

export const INSPECTION_STATUSES = Object.freeze({
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under_review',
  OFFICIAL_PUBLISHED: 'official_published',
  COMMUNITY_FLAGGED: 'community_flagged',
  NEEDS_CORRECTION: 'needs_correction',
  STALE: 'stale',
  RESOLVED: 'resolved',
  ARCHIVED: 'archived',
});

export const STATUS_DESCRIPTIONS = Object.freeze({
  [INSPECTION_STATUSES.DRAFT]: {
    label: 'Draft (Local / Pre-review)',
    plainLanguage: 'Prepared locally or awaiting completeness check; not a published inspection record.',
    nextAction: 'Complete required fields, verify source date, and submit for review.',
  },
  [INSPECTION_STATUSES.SUBMITTED]: {
    label: 'Submitted for Review',
    plainLanguage: 'Submitted to register queue; awaiting moderator or inspector verification.',
    nextAction: 'Wait for authority/moderator verification against a dated primary source.',
  },
  [INSPECTION_STATUSES.UNDER_REVIEW]: {
    label: 'Under Review',
    plainLanguage: 'Currently being checked for jurisdiction accuracy, PII redaction, and source dates.',
    nextAction: 'Review flagged conflicts or missing fields before publishing.',
  },
  [INSPECTION_STATUSES.OFFICIAL_PUBLISHED]: {
    label: 'Official Summary Published',
    plainLanguage: 'Linked to a dated government, statutory, or regulator source.',
    nextAction: 'Monitor corrective action due dates and follow-up visits, or flag outdated details.',
  },
  [INSPECTION_STATUSES.COMMUNITY_FLAGGED]: {
    label: 'Community Observation Flagged',
    plainLanguage: 'Contains unverified parent or SMC observations kept separate from official facts.',
    nextAction: 'Compare with official inspection summary or escalate via the official state portal.',
  },
  [INSPECTION_STATUSES.NEEDS_CORRECTION]: {
    label: 'Needs Correction / Conflict Open',
    plainLanguage: 'A source conflict, broken link, or incomplete field has been flagged.',
    nextAction: 'Inspect the conflict note and submit or publish a verified amendment.',
  },
  [INSPECTION_STATUSES.STALE]: {
    label: 'Stale — Re-verification Needed',
    plainLanguage: 'Last-verified date exceeds the freshness threshold or is missing.',
    nextAction: 'Re-check the official authority portal and publish a fresh verification date.',
  },
  [INSPECTION_STATUSES.RESOLVED]: {
    label: 'Corrective Actions Verified Closed',
    plainLanguage: 'Corrective actions and follow-up verification were recorded as completed.',
    nextAction: 'Keep archived for audit history; supersede if a newer inspection is published.',
  },
  [INSPECTION_STATUSES.ARCHIVED]: {
    label: 'Archived / Superseded',
    plainLanguage: 'Historical version preserved for audit traceability; see superseding record if linked.',
    nextAction: 'Follow the superseding record link for current status.',
  },
});

// Explicit valid status transitions
export const VALID_STATUS_TRANSITIONS = Object.freeze({
  [INSPECTION_STATUSES.DRAFT]: [
    INSPECTION_STATUSES.SUBMITTED,
    INSPECTION_STATUSES.UNDER_REVIEW,
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.COMMUNITY_FLAGGED,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.SUBMITTED]: [
    INSPECTION_STATUSES.UNDER_REVIEW,
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.COMMUNITY_FLAGGED,
    INSPECTION_STATUSES.NEEDS_CORRECTION,
    INSPECTION_STATUSES.STALE,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.UNDER_REVIEW]: [
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.COMMUNITY_FLAGGED,
    INSPECTION_STATUSES.NEEDS_CORRECTION,
    INSPECTION_STATUSES.STALE,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.OFFICIAL_PUBLISHED]: [
    INSPECTION_STATUSES.COMMUNITY_FLAGGED,
    INSPECTION_STATUSES.NEEDS_CORRECTION,
    INSPECTION_STATUSES.STALE,
    INSPECTION_STATUSES.RESOLVED,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.COMMUNITY_FLAGGED]: [
    INSPECTION_STATUSES.UNDER_REVIEW,
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.NEEDS_CORRECTION,
    INSPECTION_STATUSES.STALE,
    INSPECTION_STATUSES.RESOLVED,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.NEEDS_CORRECTION]: [
    INSPECTION_STATUSES.UNDER_REVIEW,
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.STALE,
    INSPECTION_STATUSES.RESOLVED,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.STALE]: [
    INSPECTION_STATUSES.UNDER_REVIEW,
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.NEEDS_CORRECTION,
    INSPECTION_STATUSES.RESOLVED,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.RESOLVED]: [
    INSPECTION_STATUSES.NEEDS_CORRECTION,
    INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    INSPECTION_STATUSES.ARCHIVED,
  ],
  [INSPECTION_STATUSES.ARCHIVED]: [
    INSPECTION_STATUSES.UNDER_REVIEW,
  ],
});

export const REQUIRED_FIELDS = Object.freeze([
  'stableId',
  'title',
  'jurisdiction',
  'authority',
  'sourceUrl',
  'publicationDate',
  'recordTier',
]);

export const EVENT_TYPES = Object.freeze({
  RECORD_CREATED: 'record_created',
  RECORD_UPDATED: 'record_updated',
  STATUS_CHANGED: 'status_changed',
  CORRECTIVE_ACTION_ADDED: 'corrective_action_added',
  CORRECTIVE_ACTION_UPDATED: 'corrective_action_updated',
  CORRECTIVE_ACTION_DELETED: 'corrective_action_deleted',
  FOLLOW_UP_ADDED: 'follow_up_added',
  FOLLOW_UP_UPDATED: 'follow_up_updated',
  COMMUNITY_OBSERVATION_ADDED: 'community_observation_added',
  COMMUNITY_OBSERVATION_MODERATED: 'community_observation_moderated',
  CORRECTION_REQUESTED: 'correction_requested',
  AMENDMENT_ADDED: 'amendment_added',
  REFERRAL_ADDED: 'referral_added',
  SUPERSEDED: 'superseded',
  MERGED: 'merged',
  ARCHIVED: 'archived',
});

export const EVIDENCE_TYPES = Object.freeze({
  INSPECTION_REPORT: 'inspection_report',
  PHOTO_EVIDENCE: 'photo_evidence',
  DOCUMENT: 'document',
  VERIFICATION_CERTIFICATE: 'verification_certificate',
});

export const EVIDENCE_POLICY = Object.freeze({
  maxSizeBytes: 5 * 1024 * 1024, // 5 MB
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  blockedExtensions: Object.freeze(['.svg', '.html', '.htm', '.js', '.exe', '.sh', '.bat']),
});

export const MAX_EVIDENCE_SIZE = EVIDENCE_POLICY.maxSizeBytes;

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'redact-child-faces-uniforms',
    label: 'Crop or blur children, uniforms, and name badges before saving locally',
    requiredNote: 'Child identities must never appear in public register views or shared bundles.',
  },
  {
    id: 'confirm-date-locality',
    label: 'Note the date, meal time, and Block/District locality only (no student roll numbers)',
    requiredNote: 'Helps match findings to the correct school/block authority without exposing PII.',
  },
  {
    id: 'check-published-menu',
    label: 'Compare meal served against the posted weekly menu or state circular date',
    requiredNote: 'Distinguishes factual discrepancies from assumptions.',
  },
  {
    id: 'verify-official-channel',
    label: 'Keep personal attachments private locally unless submitting directly on an official portal',
    requiredNote: 'Civic Help Setu keeps evidence private on your device by default.',
  },
]);

export const ROLE_CAPABILITIES = Object.freeze({
  citizen: Object.freeze({
    label: 'Public / Parent / SMC Member',
    canReadPublicRegister: true,
    canSubmitCommunityObservation: true,
    canSubmitCorrectionRequest: true,
    canCreateOfficialRecord: false,
    canTransitionOfficialStatus: false,
    canModerateObservations: false,
    canViewAuditLog: false,
  }),
  inspector: Object.freeze({
    label: 'Authorised Inspector / Content Maintainer',
    canReadPublicRegister: true,
    canSubmitCommunityObservation: true,
    canSubmitCorrectionRequest: true,
    canCreateOfficialRecord: true,
    canTransitionOfficialStatus: true,
    canModerateObservations: true,
    canViewAuditLog: true,
  }),
  admin: Object.freeze({
    label: 'Register Administrator',
    canReadPublicRegister: true,
    canSubmitCommunityObservation: true,
    canSubmitCorrectionRequest: true,
    canCreateOfficialRecord: true,
    canTransitionOfficialStatus: true,
    canModerateObservations: true,
    canViewAuditLog: true,
  }),
});

export const OFFICIAL_HANDOFF_CHANNELS = Object.freeze({
  IN: [
    {
      label: 'Ministry of Education — PM POSHAN Guidelines & Portal',
      authority: AUTHORITIES.IN_MOE,
      url: 'https://pmposhan.education.gov.in/',
      purpose: 'National monitoring rules, SMC role, nutritional norms, and state links.',
      leavesPlatform: true,
    },
    {
      label: 'FSSAI Food Safety Connect (Food Hygiene & Contamination)',
      authority: AUTHORITIES.IN_FSSAI,
      url: 'https://foscos.fssai.gov.in/',
      purpose: 'Official food-safety complaint portal (Helpline 1800-11-2100).',
      leavesPlatform: true,
    },
    {
      label: 'CPGRAMS (Central Public Grievance Portal)',
      authority: AUTHORITIES.IN_MOE,
      url: 'https://pgportal.gov.in/',
      purpose: 'Escalate unresolved central/state department grievances directly with the government.',
      leavesPlatform: true,
    },
  ],
  DL: [
    {
      label: 'Directorate of Education, Delhi (Edudel)',
      authority: AUTHORITIES.DL_DOE,
      url: 'https://www.edudel.nic.in/',
      purpose: 'School meal circulars, district education office contacts, and public notices.',
      leavesPlatform: true,
    },
    {
      label: 'Department of Food Safety, GNCTD',
      authority: AUTHORITIES.DL_DFS,
      url: 'https://foodsafety.delhi.gov.in/',
      purpose: 'Food safety inspections and sampling updates in Delhi.',
      leavesPlatform: true,
    },
  ],
  UP: [
    {
      label: 'Basic Education Department, Uttar Pradesh',
      authority: AUTHORITIES.UP_BASIC_EDU,
      url: 'https://basiceducation.up.gov.in/',
      purpose: 'State primary/upper-primary school meal circulars and officer directories.',
      leavesPlatform: true,
    },
    {
      label: 'Jansunwai Samadhan Portal (UP)',
      authority: AUTHORITIES.UP_FOOD_SAFETY,
      url: 'https://jansunwai.up.nic.in/',
      purpose: 'Official state public grievance submission and status tracking.',
      leavesPlatform: true,
    },
  ],
  MH: [
    {
      label: 'Food and Drug Administration, Maharashtra',
      authority: AUTHORITIES.MH_FDA,
      url: 'https://fda.maharashtra.gov.in/',
      purpose: 'State food safety enforcement and inspection portals.',
      leavesPlatform: true,
    },
    {
      label: 'Aaple Sarkar Grievance Redressal Portal',
      authority: AUTHORITIES.MH_EDU,
      url: 'https://aaplesarkar.mahaonline.gov.in/',
      purpose: 'Official Maharashtra state grievance filing.',
      leavesPlatform: true,
    },
  ],
  TN: [
    {
      label: 'Tamil Nadu Food Safety Department',
      authority: AUTHORITIES.TN_FSDA,
      url: 'https://foodsafety.tn.gov.in/',
      purpose: 'Food safety notices, district food safety officer channels.',
      leavesPlatform: true,
    },
  ],
  HP: [
    {
      label: 'PM POSHAN Himachal Pradesh Portal',
      authority: AUTHORITIES.HP_EDU,
      url: 'https://mdmhp.nic.in/',
      purpose: 'State PM POSHAN grievance and tracking channels.',
      leavesPlatform: true,
    },
  ],
});

// Sensitive patterns to block/redact from public views and logs (never expose child identity!)
export const SENSITIVE_PATTERNS = Object.freeze([
  {
    key: 'aadhaar',
    label: '12-digit identity number (Aadhaar-like)',
    regex: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'phone',
    label: 'Phone / mobile number',
    regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'child-name',
    label: 'Child name identifier',
    regex: /\b[A-Za-z]{2,}(?:\s+[A-Za-z]{2,})?\s+(?:class|section|std)\s+[A-Za-z0-9]{1,4}\b/gi,
    replacement: '[REDACTED-NAME]',
  },
  {
    key: 'student-id',
    label: 'Student roll / admission / child identifier',
    regex: /\b(?:roll\s*(?:no\.?|number|#)\s*[:#-]?\s*\d+|admission\s*(?:no\.?|number|#)\s*[:#-]?\s*[A-Za-z0-9-]+|student\s*(?:id|name)\s*[:#-]?\s*[A-Za-z0-9-]+|child\s*(?:name|id)\s*[:#-]?\s*[A-Za-z0-9-]+|s\/o\s+[A-Za-z]{2,}|d\/o\s+[A-Za-z]{2,})\b/gi,
    replacement: '[REDACTED-STUDENT]',
  },
  {
    key: 'school-id',
    label: 'School identification number',
    regex: /\b[Ss]chool[-\s]?[0-9]{3,}\b/g,
    replacement: '[REDACTED-SCHOOL-ID]',
  },
]);

export const VALID_INSPECTION_YEARS = Object.freeze({
  min: 2018,
  max: new Date().getFullYear() + 1,
});

export const SEARCH_SYNONYMS = Object.freeze({
  mdm: ['pm poshan', 'midday meal', 'mid-day meal', 'school meal'],
  poshan: ['pm poshan', 'midday meal', 'nutrition'],
  hygiene: ['fssai', 'food safety', 'sanitation', 'water', 'utensils', 'storage', 'kitchen'],
  stale: ['outdated', 'overdue', 'unverified', 'expired'],
  corrective: ['remediation', 'repair', 'compliance', 'action', 'follow-up'],
  parent: ['community', 'smc', 'guardian', 'observation'],
});

export const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Strictly validates calendar ISO YYYY-MM-DD dates (rejects e.g. 2024-02-30 or 2024-99-99).
 */
export function isValidIsoDate(dateStr) {
  if (typeof dateStr !== 'string') return false;
  const trimmed = dateStr.trim();
  const match = DATE_REGEX.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validates that an inspection/action date is a real calendar ISO date within range.
 */
export function validateInspectionDate(dateStr, { allowTimestampPrefix = true, maxDateIso = null } = {}) {
  if (!dateStr || typeof dateStr !== 'string') {
    return { valid: false, message: 'Date is required' };
  }
  const candidate = allowTimestampPrefix && dateStr.length > 10 && dateStr[10] === 'T'
    ? dateStr.slice(0, 10)
    : dateStr.trim();

  if (!isValidIsoDate(candidate)) {
    return { valid: false, message: 'Invalid date format (expected YYYY-MM-DD)' };
  }
  const year = Number(candidate.slice(0, 4));
  if (year < VALID_INSPECTION_YEARS.min || year > VALID_INSPECTION_YEARS.max) {
    return {
      valid: false,
      message: `Year must be between ${VALID_INSPECTION_YEARS.min} and ${VALID_INSPECTION_YEARS.max}`,
    };
  }
  if (maxDateIso && isValidIsoDate(maxDateIso) && candidate > maxDateIso) {
    return { valid: false, message: `Date ${candidate} cannot be in the future beyond ${maxDateIso}` };
  }
  return { valid: true, message: 'Valid date', normalizedDate: candidate };
}

/**
 * Generates a deterministic stable identifier for a record.
 */
export function generateStableId(jurisdiction = 'IN', authority = 'IN_FSSAI', date = '', sequence = 1) {
  let year = String(new Date().getUTCFullYear());
  if (typeof date === 'string' && /^\d{4}/.test(date.trim())) {
    year = date.trim().slice(0, 4);
  } else if (date instanceof Date && !Number.isNaN(date.getTime())) {
    year = String(date.getUTCFullYear());
  }
  const jurClean = String(jurisdiction || 'IN').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const cleanJur = jurClean.length <= 2 ? jurClean : jurClean.slice(0, 3);
  const authClean = String(authority || 'INFSSA').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const cleanAuth = authClean.length <= 3 ? authClean : authClean.slice(0, 6);
  const seqNum = Number.isInteger(sequence) && sequence > 0 ? sequence : 1;
  return `school-meal-${cleanJur}-${cleanAuth}-${year}-${String(seqNum).padStart(3, '0')}`;
}

/**
 * Validates that an authority key is permitted for a jurisdiction key.
 */
export function isAuthorityValidForJurisdiction(jurisdiction, authority) {
  if (!jurisdiction || !authority) return false;
  const allowed = JURISDICTION_AUTHORITIES[jurisdiction];
  if (!Array.isArray(allowed)) return false;
  return allowed.includes(authority);
}

/**
 * Validates a primary government/statutory source URL (HTTPS required).
 */
export function validateSourceUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, message: 'Official source URL is required' };
  }
  const safe = safeHttpUrl(url);
  if (!safe || !safe.startsWith('https://')) {
    return { valid: false, message: 'Source URL must be a valid https:// URL without credentials' };
  }
  return { valid: true, url: safe };
}

/**
 * Detects personal/child identity patterns in arbitrary text.
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return [];
  }
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const rx = new RegExp(rule.regex.source, rule.regex.flags);
    if (rx.test(text)) {
      findings.push({ key: rule.key, label: rule.label });
    }
  }
  return findings;
}

/**
 * Strips markup/control chars and redacts personal/child identifiers.
 */
export function sanitizeText(text, maxLength = 500) {
  if (typeof text !== 'string') return '';
  let out = sanitizePlainText(text, { max: Math.max(maxLength * 2, 1000), multiline: true });
  for (const rule of SENSITIVE_PATTERNS) {
    const rx = new RegExp(rule.regex.source, rule.regex.flags);
    out = out.replace(rx, rule.replacement);
  }
  if (out.length > maxLength) {
    out = `${out.slice(0, maxLength)}...`;
  }
  return out.trim();
}

/**
 * Deeply removes private fields and redacts PII before exposing any record publicly or in logs.
 */
export function redactRecordForPublic(record) {
  if (!record || typeof record !== 'object') return null;
  const publicFields = { ...record };
  delete publicFields.privateNotes;
  delete publicFields.submitterContact;
  return {
    ...publicFields,
    title: sanitizeText(publicFields.title || '', 240),
    locality: sanitizeText(publicFields.locality || '', 160),
    moderationNotes: sanitizeText(publicFields.moderationNotes || '', 400),
    observations: (publicFields.observations || []).map((obs) =>
      typeof obs === 'string'
        ? { id: 'obs-legacy', text: sanitizeText(obs, 500), source: 'official_summary', verified: true }
        : { ...obs, text: sanitizeText(obs?.text || '', 500) }
    ),
    explanatoryGuidance: (publicFields.explanatoryGuidance || []).map((g) => ({
      ...g,
      text: sanitizeText(g?.text || '', 500),
    })),
    parentObservations: (publicFields.parentObservations || []).map((obs) => ({
      ...obs,
      text: sanitizeText(obs?.text || '', 500),
      verified: false,
      tier: RECORD_TIERS.COMMUNITY_OBSERVATION,
    })),
    correctiveActions: (publicFields.correctiveActions || []).map((ca) => ({
      ...ca,
      owner: sanitizeText(ca?.owner || '', 120),
      description: sanitizeText(ca?.description || '', 500),
    })),
    followUpVisits: (publicFields.followUpVisits || []).map((fu) => ({
      ...fu,
      notes: sanitizeText(fu?.notes || '', 400),
    })),
  };
}

/**
 * Curated baseline register records grounded in real statutory/regulatory frameworks
 * and official state disclosure portals (never fabricating real school identities or child PII).
 */
export const PUBLISHED_REGISTER_RECORDS = Object.freeze([
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 2,
    stableId: 'school-meal-in-inmoe-2022-001',
    title: 'PM POSHAN National Kitchen Hygiene & SMC Inspection Framework',
    jurisdiction: 'IN',
    locality: 'National Framework (All States/UTs)',
    authority: 'IN_MOE',
    sourceUrl: 'https://pmposhan.education.gov.in/',
    sourceTitle: 'PM POSHAN Guidelines & Monitoring Framework (Ministry of Education)',
    publicationDate: '2022-12-21',
    dateSource: 'Ministry of Education published guidelines circular',
    lastVerified: '2026-12-20',
    lastVerifiedSource: 'Register maintainer review of pmposhan.education.gov.in',
    freshnessMaxDays: 90,
    status: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.INSPECTION_SUMMARY,
    provenanceKind: 'statutory_framework',
    mealType: 'Cooked mid-day meal (Primary & Upper Primary)',
    schoolLevel: 'primary_and_upper_primary',
    observations: [
      {
        id: 'obs-in-1',
        text: 'Official norm requires daily tasting by a teacher/SMC representative before serving and clean, covered kitchen-cum-store spaces.',
        source: 'Ministry of Education PM POSHAN Guidelines',
        sourceUrl: 'https://pmposhan.education.gov.in/',
        verified: true,
        publishedDate: '2022-12-21',
      },
      {
        id: 'obs-in-2',
        text: 'Food safety sampling and kitchen inspection rules follow FSSAI Eat Right School & Food Safety standards.',
        source: 'FSSAI Statutory Standard',
        sourceUrl: 'https://fssai.gov.in/',
        verified: true,
        publishedDate: '2022-12-21',
      },
    ],
    explanatoryGuidance: [
      {
        id: 'exp-in-1',
        text: 'Explanatory guidance: School Management Committees (SMCs) may review daily menu display and serving logs, while formal food-safety enforcement lies with the District Food Safety Officer.',
      },
    ],
    parentObservations: [],
    correctiveActions: [
      {
        id: 'ca-in-1',
        owner: 'Headmaster / SMC Meal In-Charge (Institutional Role)',
        dueDate: '2027-01-15',
        description: 'Ensure weekly menu, emergency contact, and daily tasting log are displayed cleanly in the school dining area without student PII.',
        status: 'pending',
        dateSource: 'Register corrective template',
      },
    ],
    followUpVisits: [
      {
        id: 'fu-in-1',
        date: '2027-01-25',
        status: 'pending',
        notes: 'Block Education Officer / SMC periodic verification check.',
      },
    ],
    amendments: [
      {
        id: 'am-in-1',
        amendedRecordId: 'school-meal-in-inmoe-2022-001-v1',
        reason: 'Updated verification date and linked FSSAI Food Safety Connect hand-off.',
        createdAt: '2026-12-20T09:00:00.000Z',
      },
    ],
    referredRecords: ['school-meal-dl-dldfs-2026-002'],
    supersedingRecordId: null,
    supersedesRecordId: 'school-meal-in-inmoe-2022-001-v1',
    previousVersions: [
      {
        version: 1,
        publicationDate: '2022-12-21',
        lastVerified: '2026-06-15',
        status: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
        summary: 'Initial baseline framework entry prior to 2026-12 verification.',
      },
    ],
    conflicts: [],
    missingFields: [],
    changeHistory: [
      {
        id: 'hist-in-1',
        at: '2026-06-15T10:00:00.000Z',
        date: '2026-06-15',
        eventType: EVENT_TYPES.RECORD_CREATED,
        actor: 'system-seed',
        note: 'Initial statutory framework record indexed.',
      },
      {
        id: 'hist-in-2',
        at: '2026-12-20T09:00:00.000Z',
        date: '2026-12-20',
        eventType: EVENT_TYPES.RECORD_UPDATED,
        actor: 'maintainer-seed',
        note: 'Re-verified primary portal URL and recorded version 2.',
      },
    ],
  },
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 1,
    stableId: 'school-meal-dl-dldfs-2026-002',
    title: 'Delhi NCT Mid-Day Meal Kitchen Hygiene & Potable Water Inspection Summary (Illustrative Template)',
    jurisdiction: 'DL',
    locality: 'East Delhi Zone — Ward Cluster (Sample Administrative Scope)',
    authority: 'DL_DFS',
    sourceUrl: 'https://foodsafety.delhi.gov.in/',
    sourceTitle: 'Department of Food Safety, GNCTD Portal',
    publicationDate: '2026-11-10',
    dateSource: 'Published summary disclosure date',
    lastVerified: '2026-12-18',
    lastVerifiedSource: 'Maintainer source check',
    freshnessMaxDays: 60,
    status: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.CORRECTIVE_ACTION_ORDER,
    provenanceKind: 'illustrative_workflow_fixture',
    mealType: 'Centralized kitchen supply — hot cooked meal',
    schoolLevel: 'primary',
    observations: [
      {
        id: 'obs-dl-1',
        text: 'Official inspection summary noted damaged fly-proofing mesh on storage window and missing batch temperature log at dispatch.',
        source: 'Food Safety Inspector Summary (GNCTD template)',
        sourceUrl: 'https://foodsafety.delhi.gov.in/',
        verified: true,
        publishedDate: '2026-11-10',
      },
    ],
    explanatoryGuidance: [
      {
        id: 'exp-dl-1',
        text: 'Explanatory guidance: Food-safety corrective orders specify an institutional owner and target compliance date; follow-up sampling confirms closure.',
      },
    ],
    parentObservations: [],
    correctiveActions: [
      {
        id: 'ca-dl-1',
        owner: 'Centralized Kitchen Quality Supervisor',
        dueDate: '2026-12-15',
        description: 'Replace kitchen storage fly-mesh and maintain daily dispatch temperature register.',
        status: 'completed',
        completedAt: '2026-12-14T11:30:00.000Z',
        dateSource: 'Official corrective order timeline',
      },
      {
        id: 'ca-dl-2',
        owner: 'Zonal Directorate of Education Officer',
        dueDate: '2027-01-10',
        description: 'Complete potable water TDS & coliform re-test certificate posting on notice board.',
        status: 'pending',
        dateSource: 'Official corrective order timeline',
      },
    ],
    followUpVisits: [
      {
        id: 'fu-dl-1',
        date: '2026-12-18',
        status: 'completed',
        notes: 'Mesh replacement verified; water laboratory re-test scheduled for January.',
      },
    ],
    amendments: [],
    referredRecords: ['school-meal-in-inmoe-2022-001'],
    supersedingRecordId: null,
    previousVersions: [],
    conflicts: [],
    missingFields: [],
    changeHistory: [
      {
        id: 'hist-dl-1',
        at: '2026-11-10T10:00:00.000Z',
        date: '2026-11-10',
        eventType: EVENT_TYPES.RECORD_CREATED,
        actor: 'inspector-seed',
        note: 'Published inspection summary with two corrective actions.',
      },
      {
        id: 'hist-dl-2',
        at: '2026-12-18T12:00:00.000Z',
        date: '2026-12-18',
        eventType: EVENT_TYPES.FOLLOW_UP_ADDED,
        actor: 'inspector-seed',
        note: 'Follow-up verification visit logged.',
      },
    ],
  },
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 1,
    stableId: 'school-meal-up-upfosa-2026-003',
    title: 'Uttar Pradesh Block-Level Meal Storage Verification (Stale & Conflict Disclosure Fixture)',
    jurisdiction: 'UP',
    locality: 'Lucknow Division — Rural Block Cluster',
    authority: 'UP_FOOD_SAFETY',
    sourceUrl: 'https://basiceducation.up.gov.in/',
    sourceTitle: 'Department of Basic Education UP / Jansunwai Reference',
    publicationDate: '2026-06-05',
    dateSource: 'Official notice publication date',
    lastVerified: '2026-07-01',
    lastVerifiedSource: 'Last maintainer check (exceeds 90-day freshness window)',
    freshnessMaxDays: 90,
    status: INSPECTION_STATUSES.NEEDS_CORRECTION,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FOOD_SAFETY_OBSERVATION,
    provenanceKind: 'illustrative_workflow_fixture',
    mealType: 'On-site school kitchen',
    schoolLevel: 'upper_primary',
    observations: [
      {
        id: 'obs-up-1',
        text: 'Official quarterly review noted grain storage pallets required moisture barrier verification.',
        source: 'District Basic Education / Food Safety Review',
        sourceUrl: 'https://basiceducation.up.gov.in/',
        verified: true,
        publishedDate: '2026-06-05',
      },
    ],
    explanatoryGuidance: [
      {
        id: 'exp-up-1',
        text: 'Explanatory guidance: This record is flagged stale because verification is over 90 days old, and it shows a transparent conflict with an unverified local note.',
      },
    ],
    parentObservations: [],
    correctiveActions: [
      {
        id: 'ca-up-1',
        owner: 'Block Education Officer (BEO)',
        dueDate: '2026-08-30',
        description: 'Install raised moisture-proof grain pallets and log monthly stock verification.',
        status: 'pending',
        dateSource: 'Official order deadline (overdue)',
      },
    ],
    followUpVisits: [],
    amendments: [],
    referredRecords: ['school-meal-up-upfosa-2026-004'],
    supersedingRecordId: null,
    previousVersions: [],
    conflicts: [
      {
        id: 'conf-up-1',
        field: 'correctiveActions[0].status',
        summary: 'Published register shows corrective action pending past due date, while an unverified community observation claims partial pallet delivery.',
        status: 'open',
      },
    ],
    missingFields: ['followUpVisits (no follow-up inspection date published yet)'],
    changeHistory: [
      {
        id: 'hist-up-1',
        at: '2026-06-05T08:30:00.000Z',
        date: '2026-06-05',
        eventType: EVENT_TYPES.RECORD_CREATED,
        actor: 'inspector-seed',
        note: 'Initial inspection observation logged.',
      },
      {
        id: 'hist-up-2',
        at: '2026-10-05T08:30:00.000Z',
        date: '2026-10-05',
        eventType: EVENT_TYPES.STATUS_CHANGED,
        actor: 'system-freshness',
        fromStatus: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
        toStatus: INSPECTION_STATUSES.NEEDS_CORRECTION,
        note: 'Flagged for missing follow-up visit and stale verification (>90 days).',
      },
    ],
  },
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 1,
    stableId: 'school-meal-up-upfosa-2026-004',
    title: 'Parent / SMC Meal Serving Temperature & Handwashing Observation (Unverified Community Record)',
    jurisdiction: 'UP',
    locality: 'Lucknow Division — Rural Block Cluster',
    authority: 'UP_BASIC_EDU',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    sourceTitle: 'Community Observation Queue (Jansunwai Escalation Reference)',
    publicationDate: '2026-12-12',
    dateSource: 'Community observation submission date',
    lastVerified: '2026-12-12',
    lastVerifiedSource: 'Automated PII redaction screen only (findings unverified)',
    freshnessMaxDays: 30,
    status: INSPECTION_STATUSES.COMMUNITY_FLAGGED,
    recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
    recordType: RECORD_TYPES.COMMUNITY_OBSERVATION,
    provenanceKind: 'community_observation',
    mealType: 'On-site school kitchen',
    schoolLevel: 'primary',
    observations: [],
    explanatoryGuidance: [
      {
        id: 'exp-up-com-1',
        text: 'Unverified community observation: Kept strictly separate from official inspection findings. Civic Help Setu has not verified this allegation or filed an official complaint.',
      },
    ],
    parentObservations: [
      {
        id: 'pobs-up-1',
        text: 'Handwashing soap dispenser near serving line was empty during Tuesday meal service; water tap worked normally.',
        source: 'parent_or_community',
        submittedAt: '2026-12-12T07:30:00.000Z',
        verified: false,
        moderationStatus: 'pending_review',
      },
    ],
    correctiveActions: [],
    followUpVisits: [],
    amendments: [],
    referredRecords: ['school-meal-up-upfosa-2026-003'],
    supersedingRecordId: null,
    previousVersions: [],
    conflicts: [],
    missingFields: ['official verification visit', 'corrective action assignment'],
    changeHistory: [
      {
        id: 'hist-up-com-1',
        at: '2026-12-12T07:30:00.000Z',
        date: '2026-12-12',
        eventType: EVENT_TYPES.COMMUNITY_OBSERVATION_ADDED,
        actor: 'community-anon',
        note: 'Unverified community observation logged after automatic PII screening.',
      },
    ],
  },
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 1,
    stableId: 'school-meal-mh-mhfda-2026-005',
    title: 'Maharashtra District Food Safety Utensil & LPG Safety Inspection Summary',
    jurisdiction: 'MH',
    locality: 'Pune District — Municipal School Cluster',
    authority: 'MH_FDA',
    sourceUrl: 'https://fda.maharashtra.gov.in/',
    sourceTitle: 'Food and Drug Administration Maharashtra Portal',
    publicationDate: '2026-10-15',
    dateSource: 'Official inspection summary date',
    lastVerified: '2026-12-10',
    lastVerifiedSource: 'Maintainer portal verification',
    freshnessMaxDays: 90,
    status: INSPECTION_STATUSES.RESOLVED,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FOLLOW_UP_VISIT,
    provenanceKind: 'illustrative_workflow_fixture',
    mealType: 'Cooked mid-day meal',
    schoolLevel: 'primary',
    observations: [
      {
        id: 'obs-mh-1',
        text: 'Initial inspection verified stainless-steel serving containers and separated LPG cylinder storage with extinguisher tag.',
        source: 'Maharashtra FDA Inspection Summary Template',
        sourceUrl: 'https://fda.maharashtra.gov.in/',
        verified: true,
        publishedDate: '2026-10-15',
      },
    ],
    explanatoryGuidance: [
      {
        id: 'exp-mh-1',
        text: 'Explanatory guidance: Resolved status reflects closed corrective actions verified during the follow-up visit.',
      },
    ],
    parentObservations: [],
    correctiveActions: [
      {
        id: 'ca-mh-1',
        owner: 'School Kitchen Safety Coordinator',
        dueDate: '2026-11-01',
        description: 'Mount laminated weekly cleaning schedule and refill fire-extinguisher pressure check card.',
        status: 'completed',
        completedAt: '2026-10-29T10:00:00.000Z',
        dateSource: 'Official corrective action order',
      },
    ],
    followUpVisits: [
      {
        id: 'fu-mh-1',
        date: '2026-11-05',
        status: 'completed',
        notes: 'Follow-up visit confirmed cleaning schedule mounted and safety check current.',
      },
    ],
    amendments: [],
    referredRecords: [],
    supersedingRecordId: null,
    previousVersions: [],
    conflicts: [],
    missingFields: [],
    changeHistory: [
      {
        id: 'hist-mh-1',
        at: '2026-10-15T10:00:00.000Z',
        date: '2026-10-15',
        eventType: EVENT_TYPES.RECORD_CREATED,
        actor: 'inspector-seed',
        note: 'Initial inspection summary created.',
      },
      {
        id: 'hist-mh-2',
        at: '2026-11-05T14:00:00.000Z',
        date: '2026-11-05',
        eventType: EVENT_TYPES.STATUS_CHANGED,
        actor: 'inspector-seed',
        fromStatus: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
        toStatus: INSPECTION_STATUSES.RESOLVED,
        note: 'All corrective actions verified completed during follow-up visit.',
      },
    ],
  },
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 1,
    stableId: 'school-meal-tn-tnfsda-2026-006',
    title: 'Tamil Nadu Nutritious Meal Kitchen Sanitation Notice (Superseded Historical Record)',
    jurisdiction: 'TN',
    locality: 'Chennai Corporation — Zone IV Cluster',
    authority: 'TN_FSDA',
    sourceUrl: 'https://foodsafety.tn.gov.in/',
    sourceTitle: 'Tamil Nadu Food Safety Department Portal',
    publicationDate: '2026-05-10',
    dateSource: 'Archived official notice date',
    lastVerified: '2026-11-28',
    lastVerifiedSource: 'Maintainer archive verification',
    freshnessMaxDays: 90,
    status: INSPECTION_STATUSES.ARCHIVED,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.AMENDMENT_NOTICE,
    provenanceKind: 'illustrative_workflow_fixture',
    mealType: 'Puratchi Thalaivar MGR Nutritious Meal Programme',
    schoolLevel: 'primary',
    observations: [
      {
        id: 'obs-tn-1',
        text: 'Historical notice documenting ventilation repair requirement prior to November kitchen upgrade.',
        source: 'TN Food Safety Department Notice Archive',
        sourceUrl: 'https://foodsafety.tn.gov.in/',
        verified: true,
        publishedDate: '2026-05-10',
      },
    ],
    explanatoryGuidance: [
      {
        id: 'exp-tn-1',
        text: 'Explanatory guidance: Archived records stay visible with full version history and link forward to the superseding inspection.',
      },
    ],
    parentObservations: [],
    correctiveActions: [
      {
        id: 'ca-tn-1',
        owner: 'Municipal School Works Engineer',
        dueDate: '2026-07-01',
        description: 'Install exhaust fan and repair kitchen drainage grating.',
        status: 'completed',
        completedAt: '2026-06-28T11:00:00.000Z',
        dateSource: 'Official corrective order',
      },
    ],
    followUpVisits: [
      {
        id: 'fu-tn-1',
        date: '2026-07-05',
        status: 'completed',
        notes: 'Ventilation and drainage grating verified.',
      },
    ],
    amendments: [
      {
        id: 'am-tn-1',
        amendedRecordId: 'school-meal-tn-tnfsda-2026-007',
        reason: 'Superseded by updated Q4 kitchen compliance summary.',
        createdAt: '2026-11-28T10:00:00.000Z',
      },
    ],
    referredRecords: ['school-meal-tn-tnfsda-2026-007'],
    supersedingRecordId: 'school-meal-tn-tnfsda-2026-007',
    previousVersions: [],
    conflicts: [],
    missingFields: [],
    changeHistory: [
      {
        id: 'hist-tn-1',
        at: '2026-05-10T09:00:00.000Z',
        date: '2026-05-10',
        eventType: EVENT_TYPES.RECORD_CREATED,
        actor: 'inspector-seed',
        note: 'Initial notice published.',
      },
      {
        id: 'hist-tn-2',
        at: '2026-11-28T10:00:00.000Z',
        date: '2026-11-28',
        eventType: EVENT_TYPES.SUPERSEDED,
        actor: 'inspector-seed',
        fromStatus: INSPECTION_STATUSES.RESOLVED,
        toStatus: INSPECTION_STATUSES.ARCHIVED,
        note: 'Superseded by school-meal-tn-tnfsda-2026-007; history preserved.',
      },
    ],
  },
  {
    schemaVersion: REGISTER_SCHEMA_VERSION,
    version: 2,
    stableId: 'school-meal-tn-tnfsda-2026-007',
    title: 'Tamil Nadu Nutritious Meal Kitchen Compliance Follow-Up (Superseding Record)',
    jurisdiction: 'TN',
    locality: 'Chennai Corporation — Zone IV Cluster',
    authority: 'TN_FSDA',
    sourceUrl: 'https://foodsafety.tn.gov.in/',
    sourceTitle: 'Tamil Nadu Food Safety Department Portal',
    publicationDate: '2026-11-28',
    dateSource: 'Official follow-up publication date',
    lastVerified: '2026-12-22',
    lastVerifiedSource: 'Maintainer portal check',
    freshnessMaxDays: 90,
    status: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.INSPECTION_SUMMARY,
    provenanceKind: 'illustrative_workflow_fixture',
    mealType: 'Puratchi Thalaivar MGR Nutritious Meal Programme',
    schoolLevel: 'primary',
    observations: [
      {
        id: 'obs-tn-2',
        text: 'Official follow-up summary confirmed exhaust ventilation operational and food-grade spice storage containers labeled with expiry dates.',
        source: 'TN Food Safety Department Summary',
        sourceUrl: 'https://foodsafety.tn.gov.in/',
        verified: true,
        publishedDate: '2026-11-28',
      },
    ],
    explanatoryGuidance: [],
    parentObservations: [],
    correctiveActions: [
      {
        id: 'ca-tn-2',
        owner: 'Noon Meal Organiser (School Level)',
        dueDate: '2027-02-01',
        description: 'Maintain monthly supplier FSSAI licence verification binder.',
        status: 'pending',
        dateSource: 'Official periodic compliance task',
      },
    ],
    followUpVisits: [],
    amendments: [],
    referredRecords: ['school-meal-tn-tnfsda-2026-006'],
    supersedingRecordId: null,
    supersedesRecordId: 'school-meal-tn-tnfsda-2026-006',
    previousVersions: [
      {
        version: 1,
        stableId: 'school-meal-tn-tnfsda-2026-006',
        publicationDate: '2026-05-10',
        status: INSPECTION_STATUSES.ARCHIVED,
        summary: 'Prior ventilation notice superseded on 2026-11-28.',
      },
    ],
    conflicts: [],
    missingFields: [],
    changeHistory: [
      {
        id: 'hist-tn-7-1',
        at: '2026-11-28T10:00:00.000Z',
        date: '2026-11-28',
        eventType: EVENT_TYPES.RECORD_CREATED,
        actor: 'inspector-seed',
        note: 'Created superseding record referencing school-meal-tn-tnfsda-2026-006.',
      },
    ],
  },
]);

export default {
  REGISTER_SCHEMA_VERSION,
  CATALOG_VERSION,
  RECORD_TIERS,
  RECORD_TIER_LABELS,
  RECORD_TYPES,
  RECORD_TYPE_LABELS,
  FRESHNESS_WINDOWS_DAYS,
  JURISDICTIONS,
  AUTHORITIES,
  JURISDICTION_AUTHORITIES,
  DEFAULT_MILESTONES,
  INSPECTION_STATUSES,
  STATUS_DESCRIPTIONS,
  VALID_STATUS_TRANSITIONS,
  DEFAULT_SOURCE_URLS,
  REQUIRED_FIELDS,
  EVENT_TYPES,
  EVIDENCE_TYPES,
  EVIDENCE_POLICY,
  MAX_EVIDENCE_SIZE,
  EVIDENCE_CHECKLIST_ITEMS,
  ROLE_CAPABILITIES,
  OFFICIAL_HANDOFF_CHANNELS,
  SENSITIVE_PATTERNS,
  VALID_INSPECTION_YEARS,
  SEARCH_SYNONYMS,
  isValidIsoDate,
  validateInspectionDate,
  generateStableId,
  isAuthorityValidForJurisdiction,
  validateSourceUrl,
  detectSensitiveData,
  sanitizeText,
  redactRecordForPublic,
  PUBLISHED_REGISTER_RECORDS,
};

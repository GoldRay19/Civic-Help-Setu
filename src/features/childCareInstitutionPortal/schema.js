/**
 * @file schema.js
 * @description Versioned domain schemas and enumerations for the Child Care
 * Institution (CCI) Recognition, Inspection and Public Safeguarding Disclosure
 * Portal (Issue #6462).
 *
 * Statutory anchor: Juvenile Justice (Care and Protection of Children) Act, 2015
 * (Sections 41, 42, 54, 74) and JJ Model Rules, 2016 (amended 2022).
 *
 * NON-RATING & NON-SUBMISSION GUARANTEES:
 * - No unsupported facility scores, star ratings, rankings, or safety grades.
 * - Recognition, inspection, and corrective action are modeled separately so one
 *   published record never implies another.
 * - Zero identifying information about children or residents is permitted.
 */

export const SCHEMA_VERSION = '1.0.0';

export const DATA_LAYERS = Object.freeze({
  OFFICIAL_SOURCE: 'official_source',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  DERIVED: 'derived',
  LOCAL_NOTE: 'local_only',
});

export const INSTITUTION_TYPES = Object.freeze([
  {
    id: 'childrens_home',
    label: "Children's Home",
    categoryGroup: 'CNCP',
    plainDescription:
      'Long- or short-term residential care for Children in Need of Care and Protection (CNCP), registered under Section 41 of the JJ Act, 2015.',
  },
  {
    id: 'open_shelter',
    label: 'Open Shelter',
    categoryGroup: 'CNCP',
    plainDescription:
      'Community-based day- and night-care shelter providing bridge support for vulnerable children in urban or semi-urban areas.',
  },
  {
    id: 'observation_home',
    label: 'Observation Home',
    categoryGroup: 'CCL',
    plainDescription:
      'Temporary reception facility for Children in Conflict with Law (CCL) pending inquiry before the Juvenile Justice Board.',
  },
  {
    id: 'special_home',
    label: 'Special Home',
    categoryGroup: 'CCL',
    plainDescription:
      'Rehabilitative facility established or recognized for children found to be in conflict with law by order of the Juvenile Justice Board.',
  },
  {
    id: 'place_of_safety',
    label: 'Place of Safety',
    categoryGroup: 'CCL',
    plainDescription:
      'Specialized facility separate from an observation or special home for specific age and inquiry categories prescribed by the JJ Act.',
  },
  {
    id: 'specialised_adoption_agency',
    label: 'Specialised Adoption Agency (SAA)',
    categoryGroup: 'Adoption',
    plainDescription:
      'Recognized agency housing orphaned, abandoned, or surrendered children for lawful adoption processes overseen by CARA and State agencies.',
  },
]);

export const RECOGNITION_STATUSES = Object.freeze({
  registered: {
    id: 'registered',
    label: 'Registered (per sample notice)',
    tone: 'ok',
    summary: 'Sample record cites an active Form 28 registration window under Section 41. Always re-verify live on the official state WCD portal.',
  },
  renewal_pending: {
    id: 'renewal_pending',
    label: 'Renewal pending',
    tone: 'warn',
    summary: 'Prior registration period is nearing expiry or renewal application (Form 27) is marked awaiting authority review.',
  },
  conditional: {
    id: 'conditional',
    label: 'Conditional / under review',
    tone: 'warn',
    summary: 'Recognition is subject to documented follow-up conditions recorded by the District Magistrate or State department.',
  },
  unverified: {
    id: 'unverified',
    label: 'Unverified / source unavailable',
    tone: 'muted',
    summary: 'No accessible official recognition record could be confirmed for this entry. Do not assume registered or unregistered status.',
  },
});

export const INSPECTION_STATUSES = Object.freeze({
  published_summary: {
    id: 'published_summary',
    label: 'Summary published',
    tone: 'ok',
  },
  follow_up_awaited: {
    id: 'follow_up_awaited',
    label: 'Inspection recorded; follow-up awaited',
    tone: 'warn',
  },
  overdue_cycle: {
    id: 'overdue_cycle',
    label: 'Quarterly cycle review overdue',
    tone: 'alert',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Inspection record unavailable',
    tone: 'muted',
  },
});

export const CORRECTIVE_ACTION_STATUSES = Object.freeze({
  none_open: {
    id: 'none_open',
    label: 'No open items in published summary',
    tone: 'ok',
  },
  open: {
    id: 'open',
    label: 'Open corrective action',
    tone: 'warn',
  },
  closed: {
    id: 'closed',
    label: 'Closed per compliance memo',
    tone: 'ok',
  },
  conflicting_notices: {
    id: 'conflicting_notices',
    label: 'Conflicting official notices',
    tone: 'alert',
  },
  not_published: {
    id: 'not_published',
    label: 'Not published / unavailable',
    tone: 'muted',
  },
});

export const SOURCE_HEALTH_STATUSES = Object.freeze({
  healthy: {
    id: 'healthy',
    label: 'Recently verified',
    tone: 'ok',
    explanation: 'Verified against an official .gov.in / .nic.in reference within the last 120 days.',
  },
  review_due_soon: {
    id: 'review_due_soon',
    label: 'Review due soon',
    tone: 'warn',
    explanation: 'Last verified 121–180 days ago. Check the linked official portal before relying on time-sensitive claims.',
  },
  stale: {
    id: 'stale',
    label: 'Stale source (>180 days)',
    tone: 'alert',
    explanation: 'Last verified more than 180 days ago. Status, capacity, or committee contacts may have changed.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Source unavailable',
    tone: 'muted',
    explanation: 'Linked official disclosure could not be retrieved or is not published online. Status is never guessed.',
  },
  missing_provenance: {
    id: 'missing_provenance',
    label: 'Missing provenance',
    tone: 'alert',
    explanation: 'Required source URL, jurisdiction, or verification date is incomplete or invalid.',
  },
  conflicting: {
    id: 'conflicting',
    label: 'Conflicting disclosures',
    tone: 'alert',
    explanation: 'Two referenced notices report different values for capacity or corrective-action status. Shown side-by-side without auto-resolving.',
  },
});

export const STALE_THRESHOLD_DAYS = 180;
export const REVIEW_DUE_THRESHOLD_DAYS = 120;

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'childName',
  'child_name',
  'residentName',
  'resident_name',
  'minorName',
  'minor_name',
  'victimName',
  'victim_name',
  'survivorName',
  'survivor_name',
  'complainantName',
  'complainant_name',
  'childPhoto',
  'child_photo',
  'childDob',
  'child_dob',
  'dateOfBirth',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'phone',
  'mobile',
  'email',
  'guardianName',
  'caseFileNumber',
  'firNumber',
  'schoolOfChild',
  'medicalRecord',
]);

export const FORBIDDEN_RATING_KEYS = Object.freeze([
  'rating',
  'starRating',
  'safetyScore',
  'complianceScore',
  'grade',
  'rank',
  'ranking',
  'recommended',
  'isCertified',
  'verifiedSafe',
]);

export const LOCAL_REFERENCE_STAGES = Object.freeze([
  { id: 'draft_note', label: 'Drafting non-identifying note' },
  { id: 'authority_contacted', label: 'Authority contacted (e.g., 1098 / DCPU / CWC)' },
  { id: 'receipt_logged', label: 'Official acknowledgement number noted' },
  { id: 'follow_up_pending', label: 'Follow-up pending with jurisdiction office' },
  { id: 'closed_locally', label: 'Personal follow-up complete' },
]);

export function isIsoDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isOfficialIndianGovUrl(value) {
  if (typeof value !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return host.endsWith('.gov.in') || host.endsWith('.nic.in') || host === 'gov.in' || host === 'nic.in';
}

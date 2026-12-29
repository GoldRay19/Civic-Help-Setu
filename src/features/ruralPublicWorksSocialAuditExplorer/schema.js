/**
 * @file schema.js
 * @description Configurable domain enums, freshness thresholds, review states,
 * and structural validators for Issue #7494:
 * Rural Public Works Social Audit Document Explorer.
 */

export const FEATURE_ID = 'rural-public-works-social-audit-document-explorer';
export const ISSUE_NUMBER = 7494;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'block',
  'gram_panchayat',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central / Union Ministry & Audit Standards',
  state: 'State / UT Social Audit Unit (SAU) & RD Department',
  district: 'District Administration, DPC & Ombudsperson',
  block: 'Block / Mandal / Taluk Programme & Engineering Desk',
  gram_panchayat: 'Gram Panchayat & Gram Sabha',
});

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const DATA_QUALITY_LABELS = Object.freeze({
  verified: 'Verified & Current',
  aging: 'Aging (91-180 days)',
  stale: 'Stale (>180 days)',
  incomplete: 'Incomplete Metadata',
  conflicting: 'Conflicting Records',
  unavailable: 'Record Unavailable',
});

export const REVIEW_STATES = Object.freeze([
  'catalog_reviewed',
  'needs_verification',
  'conflict_flagged',
  'record_unavailable',
  'pending_state_confirmation',
  'unverified_community_report',
]);

export const REVIEW_STATE_LABELS = Object.freeze({
  catalog_reviewed: 'Catalog Reviewed (Official Reference)',
  needs_verification: 'Needs Portal Re-Verification',
  conflict_flagged: 'Conflict Flagged — Review Required',
  record_unavailable: 'Unavailable on Official Portal',
  pending_state_confirmation: 'Pending State Rule Confirmation',
  unverified_community_report: 'Unverified Community Report (Not Official)',
});

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  USER_CHECKLIST: 'user_checklist',
  COMMUNITY_UNVERIFIED: 'community_unverified',
});

export const PROVENANCE_LABELS = Object.freeze({
  official_directory: 'Official Source Directory',
  illustrative_sample: 'Illustrative Sample (Not a Live Record)',
  user_checklist: 'Local User Checklist',
  community_unverified: 'Unverified Community Observation',
});

export const WORK_TYPES = Object.freeze([
  { id: 'rural_road', label: 'Rural Road / Culvert / Connectivity' },
  { id: 'water_conservation', label: 'Check Dam / Pond / Watershed' },
  { id: 'drainage_sanitation', label: 'Drainage / Soak Pit / Sanitation' },
  { id: 'public_building', label: 'Anganwadi / Panchayat Bhawan / Asset' },
  { id: 'irrigation_channel', label: 'Canal / Field Channel Desilting' },
]);

export const DOCUMENT_AVAILABILITY = Object.freeze([
  'published',
  'partial',
  'missing',
  'conflicting',
  'unavailable',
]);

export const CONFLICT_SEVERITIES = Object.freeze(['high', 'medium', 'low']);

export const COMMUNITY_OBSERVATION_CATEGORIES = Object.freeze([
  { id: 'missing_display_board', label: 'Missing / unreadable work-site info board' },
  { id: 'document_not_uploaded', label: 'Referenced document not visible on portal' },
  { id: 'work_status_mismatch', label: 'Observed physical status differs from listed status' },
  { id: 'gram_sabha_notice_gap', label: 'Social audit Gram Sabha notice unclear or late' },
  { id: 'portal_broken_link', label: 'Official portal link broken or unreachable' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_url', label: 'Broken or redirected official URL' },
  { id: 'authority_change', label: 'Updated SAU, DPC, or nodal authority mapping' },
  { id: 'rule_change', label: 'Revised scheme/audit circular or rule version' },
  { id: 'missing_state', label: 'Missing state/UT jurisdiction rule entry' },
  { id: 'record_conflict', label: 'Conflicting records across official portals' },
]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(trimmed);
}

export function isNonNegativeFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing source authority.');
  }
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid governance tier: ${String(source.tier)}.`);
  }
  if (!source.geography || typeof source.geography !== 'string') {
    errors.push('Missing geography scope.');
  }
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (source.sourceUrl !== null && typeof source.sourceUrl !== 'string') {
    errors.push('sourceUrl must be a string or null.');
  }
  if (source.lastVerifiedDate !== null && !isIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (
    source.declaredStatus &&
    !['verified', 'stale', 'incomplete', 'conflicting', 'unavailable'].includes(
      source.declaredStatus,
    )
  ) {
    errors.push(`Invalid declaredStatus: ${String(source.declaredStatus)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateDocumentPacket(packet) {
  const errors = [];
  if (!packet || typeof packet !== 'object') {
    return { valid: false, errors: ['Document packet must be an object.'] };
  }
  if (!packet.id || typeof packet.id !== 'string') errors.push('Missing packet id.');
  if (!packet.maskedWorkRef || typeof packet.maskedWorkRef !== 'string') {
    errors.push('Missing maskedWorkRef.');
  }
  if (!packet.title || typeof packet.title !== 'string') errors.push('Missing packet title.');
  if (!packet.stateCode || typeof packet.stateCode !== 'string') {
    errors.push('Missing stateCode.');
  }
  if (!packet.schemeId || typeof packet.schemeId !== 'string') {
    errors.push('Missing schemeId.');
  }
  if (!WORK_TYPES.some((wt) => wt.id === packet.workType)) {
    errors.push(`Invalid workType: ${String(packet.workType)}.`);
  }
  if (packet.provenance !== PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE) {
    errors.push('Catalog sample packets must be tagged as illustrative_sample provenance.');
  }
  if (!REVIEW_STATES.includes(packet.reviewState)) {
    errors.push(`Invalid reviewState: ${String(packet.reviewState)}.`);
  }
  if (!Array.isArray(packet.documents) || packet.documents.length === 0) {
    errors.push('Packet must contain at least one document entry.');
  } else {
    packet.documents.forEach((doc, idx) => {
      if (!doc || typeof doc !== 'object') {
        errors.push(`Document at index ${idx} must be an object.`);
        return;
      }
      if (!doc.docTypeId) errors.push(`Document ${idx} missing docTypeId.`);
      if (!DOCUMENT_AVAILABILITY.includes(doc.availability)) {
        errors.push(`Document ${idx} has invalid availability: ${String(doc.availability)}.`);
      }
      if (doc.lastUpdatedDate !== null && !isIsoDate(doc.lastUpdatedDate)) {
        errors.push(`Document ${idx} has invalid lastUpdatedDate.`);
      }
      if (doc.amountInr !== null && doc.amountInr !== undefined && !isNonNegativeFiniteNumber(doc.amountInr)) {
        errors.push(`Document ${idx} has invalid amountInr.`);
      }
    });
  }
  if (packet.financials) {
    const { sanctionedInr, measuredInr, billedInr } = packet.financials;
    for (const [key, val] of Object.entries({ sanctionedInr, measuredInr, billedInr })) {
      if (val !== null && val !== undefined && !isNonNegativeFiniteNumber(val)) {
        errors.push(`Invalid financial value for ${key}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateCommunityReportInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Community report must be an object.'] };
  }
  if (!input.stateCode || typeof input.stateCode !== 'string') {
    errors.push('Select a state or UT.');
  }
  if (!COMMUNITY_OBSERVATION_CATEGORIES.some((c) => c.id === input.categoryId)) {
    errors.push('Select a valid observation category.');
  }
  if (!input.summary || typeof input.summary !== 'string' || input.summary.trim().length < 12) {
    errors.push('Provide a brief non-personal summary (at least 12 characters).');
  }
  if (input.observedDate && !isIsoDate(input.observedDate)) {
    errors.push('Observed date must be YYYY-MM-DD.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionDraftInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Correction draft must be an object.'] };
  }
  if (!CORRECTION_ISSUE_TYPES.some((t) => t.id === input.issueType)) {
    errors.push('Select a valid issue type.');
  }
  if (!input.description || typeof input.description !== 'string' || input.description.trim().length < 12) {
    errors.push('Describe the source issue in at least 12 characters.');
  }
  return { valid: errors.length === 0, errors };
}

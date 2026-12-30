import { safeHttpsUrl } from './privacy.js';

export const WORKSPACE_ID = 'municipal-property-tax-assessment-revision-evidence-workspace';
export const ISSUE_NUMBER = 5800;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 180;
export const REVIEW_DUE_SOON_DAYS = 30;
export const MS_PER_DAY = 86_400_000;

export const RECORD_TYPES = Object.freeze({
  ASSESSMENT_REVISION_RULE: 'assessment_revision_rule',
  OBJECTION_PROCEDURE: 'objection_procedure',
  NOTICE_TEMPLATE_GUIDE: 'notice_template_guide',
  HEARING_TIMELINE: 'hearing_timeline',
  EXEMPTION_POLICY: 'exemption_policy',
  ESCALATION_CHANNEL: 'escalation_channel',
});

export const VERIFICATION_STATES = Object.freeze({
  VERIFIED: 'verified',
  AWAITING_VERIFICATION: 'awaiting_verification',
  CONFLICTING: 'conflicting',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
});

export const DOCUMENT_STATES = Object.freeze({
  ACTIVE: 'active',
  SUPERSEDED: 'superseded',
  WITHDRAWN: 'withdrawn',
  DRAFT_GUIDANCE: 'draft_guidance',
});

export const FRESHNESS_STATES = Object.freeze({
  FRESH: 'fresh',
  DUE_SOON: 'due_soon',
  STALE: 'stale',
  UNVERIFIED: 'unverified',
});

export const EVENT_TYPES = Object.freeze({
  NOTICE_PUBLISHED: 'notice_published',
  REVISION_PROPOSED: 'revision_proposed',
  OBJECTION_WINDOW_NOTED: 'objection_window_noted',
  NOTICE_SUPERSEDED: 'notice_superseded',
  NOTICE_WITHDRAWN: 'notice_withdrawn',
  SOURCE_REVERIFIED: 'source_reverified',
  CONFLICT_FLAGGED: 'conflict_flagged',
  GUIDANCE_UPDATED: 'guidance_updated',
  REVIEW_SUBMITTED: 'review_submitted',
  REVIEW_APPROVED: 'review_approved',
  REVIEW_CLARIFICATION: 'review_clarification',
  REVIEW_REJECTED: 'review_rejected',
  DUPLICATE_FLAGGED: 'duplicate_flagged',
});

export const REVIEW_STATUSES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  NEEDS_CLARIFICATION: 'needs_clarification',
  APPROVED_GUIDANCE: 'approved_guidance',
  DUPLICATE_FLAGGED: 'duplicate_flagged',
  REJECTED: 'rejected',
});

export const WORKFLOW_STEPS = Object.freeze([
  'jurisdiction_context',
  'notice_review',
  'evidence_checklist',
  'grounds_summary',
  'review_export',
]);

const FORBIDDEN_CLAIM_PATTERNS = [
  /\b(?:civic\s+help\s+setu|this\s+portal)\s+(?:is\s+)?(?:an?\s+)?official\s+(?:government|municipal|authority)\b/i,
  /\bwe\s+(?:approve|reject|adjudicate|settle|decide)\s+(?:your\s+)?(?:objection|assessment|tax|application)\b/i,
  /\bguarantees?\s+(?:approval|reduction|refund|waiver|outcome|success)\b/i,
  /\blive\s+government\s+status\s+verified\b/i,
  /\bdirectly\s+submitted\s+to\s+(?:mcd|bbmp|bmc|lmc|municipality|government)\b/i,
];

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day
  );
}

export function isValidIsoDateTime(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (isValidIsoDate(trimmed)) return true;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return false;
  }
  const datePart = trimmed.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms);
}

export function parseDateMs(value) {
  if (!isValidIsoDateTime(value)) return null;
  const normalized = value.trim().length === 10 ? `${value.trim()}T00:00:00Z` : value.trim();
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

export function buildJurisdictionKey({ stateCode = '', districtCode = '', authorityId = '' } = {}) {
  return [
    String(stateCode || '').trim().toUpperCase(),
    String(districtCode || '').trim().toUpperCase(),
    String(authorityId || '').trim().toLowerCase(),
  ].join('::');
}

export function checkJurisdictionBoundary(record, filter = {}) {
  if (!record || typeof record !== 'object') {
    return { matches: false, reason: 'invalid_record' };
  }
  const reqState = String(filter.stateCode || '').trim().toUpperCase();
  const reqDistrict = String(filter.districtCode || '').trim().toUpperCase();
  const reqAuthority = String(filter.authorityId || '').trim().toLowerCase();

  const recState = String(record.stateCode || '').trim().toUpperCase();
  const recDistrict = String(record.districtCode || '').trim().toUpperCase();
  const recAuthority = String(record.authorityId || '').trim().toLowerCase();

  if (reqState && reqState !== 'ALL' && recState !== reqState) {
    return { matches: false, reason: 'state_mismatch' };
  }
  if (reqDistrict && reqDistrict !== 'ALL' && recDistrict !== reqDistrict) {
    return { matches: false, reason: 'district_mismatch' };
  }
  if (reqAuthority && reqAuthority !== 'all' && recAuthority !== reqAuthority) {
    return { matches: false, reason: 'authority_mismatch' };
  }
  return { matches: true, reason: 'within_boundary' };
}

export function assertNoForbiddenClaims(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: true, matches: [] };
  const matches = FORBIDDEN_CLAIM_PATTERNS
    .filter((pattern) => pattern.test(text))
    .map((pattern) => pattern.source);
  return { ok: matches.length === 0, matches };
}

export function getFreshnessStatus(
  lastVerifiedAt,
  referenceDate = CATALOG_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
) {
  const verifiedMs = parseDateMs(lastVerifiedAt);
  const refMs = parseDateMs(referenceDate);
  if (verifiedMs === null || refMs === null) {
    return { state: FRESHNESS_STATES.UNVERIFIED, ageDays: null, remainingDays: null };
  }
  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  const remainingDays = staleAfterDays - ageDays;
  if (ageDays > staleAfterDays) {
    return { state: FRESHNESS_STATES.STALE, ageDays, remainingDays };
  }
  if (remainingDays <= REVIEW_DUE_SOON_DAYS) {
    return { state: FRESHNESS_STATES.DUE_SOON, ageDays, remainingDays };
  }
  return { state: FRESHNESS_STATES.FRESH, ageDays, remainingDays };
}

export function computeCanonicalKey({ authorityId = '', noticeCode = '' } = {}) {
  const cleanAuthority = String(authorityId || '').trim().toLowerCase();
  const cleanCode = String(noticeCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleanAuthority || !cleanCode) return '';
  return `${cleanAuthority}::${cleanCode}`;
}

/**
 * Deterministic non-cryptographic FNV-1a 32-bit digest for duplicate checks.
 * Runs synchronously across browser, jsdom, and Node SSR without SubtleCrypto.
 */
export function computeRecordFingerprint(record = {}) {
  const normalized = [
    String(record.authorityId || '').trim().toLowerCase(),
    String(record.recordType || '').trim().toLowerCase(),
    String(record.title || '').trim().toLowerCase().replace(/\s+/g, ' '),
    String(record.publicationDate || '').trim(),
    String(record.noticeCode || '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, ''),
  ].join('|');
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function validateAuthority(authority) {
  const errors = [];
  if (!authority || typeof authority !== 'object') {
    return { valid: false, errors: ['Authority must be an object.'] };
  }
  if (!authority.id) errors.push('Authority id is required.');
  if (!authority.name) errors.push('Authority name is required.');
  if (!authority.stateCode || !authority.districtCode) {
    errors.push('Authority stateCode and districtCode are required.');
  }
  if (authority.officialPortalUrl && !safeHttpsUrl(authority.officialPortalUrl)) {
    errors.push('Authority officialPortalUrl must be a valid https URL.');
  }
  if (authority.lastVerifiedAt && !isValidIsoDateTime(authority.lastVerifiedAt)) {
    errors.push('Authority lastVerifiedAt must be a valid ISO date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateLocation(location) {
  const errors = [];
  if (!location || typeof location !== 'object') {
    return { valid: false, errors: ['Location must be an object.'] };
  }
  if (!location.id) errors.push('Location id is required.');
  if (!location.stateCode || !location.stateName) errors.push('Location state is required.');
  if (!location.districtCode || !location.districtName) errors.push('Location district is required.');
  if (!location.authorityId) errors.push('Location authorityId is required.');
  return { valid: errors.length === 0, errors };
}

export function validateOffice(office) {
  const errors = [];
  if (!office || typeof office !== 'object') {
    return { valid: false, errors: ['Office must be an object.'] };
  }
  if (!office.id) errors.push('Office id is required.');
  if (!office.authorityId) errors.push('Office authorityId is required.');
  if (!office.departmentName) errors.push('Office departmentName is required.');
  if (office.portalUrl && !safeHttpsUrl(office.portalUrl)) {
    errors.push('Office portalUrl must be a valid https URL.');
  }
  if (office.lastVerifiedAt && !isValidIsoDateTime(office.lastVerifiedAt)) {
    errors.push('Office lastVerifiedAt must be a valid ISO date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateSourceDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Source document must be an object.'] };
  }
  if (!doc.id) errors.push('Document id is required.');
  if (!doc.authorityId) errors.push('Document authorityId is required.');
  if (!doc.title) errors.push('Document title is required.');
  if (!Object.values(DOCUMENT_STATES).includes(doc.documentState)) {
    errors.push('Document documentState is invalid.');
  }
  if (doc.sourceUrl && !safeHttpsUrl(doc.sourceUrl)) {
    errors.push('Document sourceUrl must be a valid https URL.');
  }
  if (doc.publicationDate && !isValidIsoDateTime(doc.publicationDate)) {
    errors.push('Document publicationDate must be a valid ISO date.');
  }
  if (doc.effectiveDate && !isValidIsoDateTime(doc.effectiveDate)) {
    errors.push('Document effectiveDate must be a valid ISO date.');
  }
  if (doc.lastVerifiedAt && !isValidIsoDateTime(doc.lastVerifiedAt)) {
    errors.push('Document lastVerifiedAt must be a valid ISO date.');
  }
  if (doc.documentState === DOCUMENT_STATES.SUPERSEDED && !doc.supersededById) {
    errors.push('Superseded document must reference supersededById.');
  }
  if (doc.documentState === DOCUMENT_STATES.WITHDRAWN && !doc.withdrawnReason) {
    errors.push('Withdrawn document must include withdrawnReason.');
  }
  const claimCheck = assertNoForbiddenClaims(`${doc.title || ''} ${doc.summary || ''}`);
  if (!claimCheck.ok) {
    errors.push('Document text contains out-of-scope affiliation or outcome guarantee claims.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAssessmentRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (!record.id) errors.push('Record id is required.');
  if (!record.title) errors.push('Record title is required.');
  if (!record.authorityId || !record.stateCode || !record.districtCode) {
    errors.push('Record jurisdiction fields (stateCode, districtCode, authorityId) are required.');
  }
  if (!Object.values(RECORD_TYPES).includes(record.recordType)) {
    errors.push('Record recordType is invalid.');
  }
  if (!Object.values(VERIFICATION_STATES).includes(record.verificationState)) {
    errors.push('Record verificationState is invalid.');
  }
  if (record.publicationDate && !isValidIsoDateTime(record.publicationDate)) {
    errors.push('Record publicationDate must be a valid ISO date.');
  }
  if (record.lastVerifiedAt && !isValidIsoDateTime(record.lastVerifiedAt)) {
    errors.push('Record lastVerifiedAt must be a valid ISO date.');
  }
  const claimCheck = assertNoForbiddenClaims(`${record.title || ''} ${record.summary || ''}`);
  if (!claimCheck.ok) {
    errors.push('Record contains out-of-scope affiliation or outcome guarantee claims.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateStatusEvent(event) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Event must be an object.'] };
  }
  if (!event.id) errors.push('Event id is required.');
  if (!event.authorityId) errors.push('Event authorityId is required.');
  if (!Object.values(EVENT_TYPES).includes(event.eventType)) {
    errors.push('Event eventType is invalid.');
  }
  if (!isValidIsoDateTime(event.timestamp)) {
    errors.push('Event timestamp must be a valid ISO date or date-time.');
  }
  if (!event.sourceAttribution || typeof event.sourceAttribution !== 'string' || !event.sourceAttribution.trim()) {
    errors.push('Event sourceAttribution is required.');
  }
  if (event.isLiveGovernmentStatus !== false) {
    errors.push('Event must explicitly set isLiveGovernmentStatus to false (no fabricated live status).');
  }
  const claimCheck = assertNoForbiddenClaims(event.summary || '');
  if (!claimCheck.ok) {
    errors.push('Event summary contains out-of-scope claims.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkflowDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Draft must be an object.'] };
  }
  if (!draft.authorityId) errors.push('Select a municipal authority before finalizing.');
  if (!draft.journeyId) errors.push('Select a citizen journey.');
  if (!draft.boundaryAcknowledged) {
    errors.push('Acknowledge that Civic Help Setu is informational and does not file official objections.');
  }
  if (!draft.objectionGrounds || String(draft.objectionGrounds).trim().length < 20) {
    errors.push('Enter at least 20 characters of plain-language objection grounds.');
  }
  const claimCheck = assertNoForbiddenClaims(`${draft.objectionGrounds || ''} ${draft.requestedCorrection || ''}`);
  if (!claimCheck.ok) {
    errors.push('Draft text includes prohibited guarantee or official-submission claims.');
  }
  return { valid: errors.length === 0, errors };
}

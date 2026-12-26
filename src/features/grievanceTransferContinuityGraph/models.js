/**
 * Normalized data models, jurisdiction boundary helpers, provenance constants,
 * version/effective-date rules, and non-access/non-endorsement guards for the
 * Inter-Department Public Grievance Transfer and Ownership Continuity Graph (#5598).
 *
 * Out of scope: No automatic government submissions, no access to government
 * case systems, no legal determinations, and no claims of official endorsement.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_STALE_AFTER_DAYS = 90;

export const PROVENANCE_LAYERS = Object.freeze(['official', 'derived', 'community']);

export const PROVENANCE_META = Object.freeze({
  official: Object.freeze({
    id: 'official',
    label: 'Official Charter / Notice',
    shortLabel: 'Official',
    description:
      'Anchored to a published government department charter, citizen notice, or HTTPS .gov.in / .nic.in portal with last-verified date.',
  }),
  derived: Object.freeze({
    id: 'derived',
    label: 'Derived Graph Analysis',
    shortLabel: 'Derived',
    description:
      'Computed deterministically from user-maintained handoffs and department baselines (ownership continuity, duplicate evidence flags, dependency blockers, boundary checks).',
  }),
  community: Object.freeze({
    id: 'community',
    label: 'Community-Submitted Note',
    shortLabel: 'Community',
    description:
      'User or community-contributed observation kept strictly separate from official department rules (verifiedOfficial: false).',
  }),
});

export const DATA_STATES = Object.freeze([
  'current',
  'stale',
  'missing',
  'conflicting',
  'unavailable',
  'unverified',
]);

export const DATA_STATE_META = Object.freeze({
  current: Object.freeze({
    id: 'current',
    label: 'Current',
    description: 'Verified within the freshness window against the cited official source.',
  }),
  stale: Object.freeze({
    id: 'stale',
    label: 'Stale — Re-verify',
    description: 'Last verified date exceeds the 90-day freshness threshold; check the official portal before relying on this claim.',
  }),
  missing: Object.freeze({
    id: 'missing',
    label: 'Missing Provenance',
    description: 'Required source URL, effective date, or last-verified date is absent.',
  }),
  conflicting: Object.freeze({
    id: 'conflicting',
    label: 'Data Conflict',
    description: 'Two cited official orders or charters disagree on owning department, SLA, or jurisdiction boundary.',
  }),
  unavailable: Object.freeze({
    id: 'unavailable',
    label: 'Source Unavailable',
    description: 'Referenced portal notice or circular was unreachable or withdrawn at last check; prior baseline is preserved with timestamp.',
  }),
  unverified: Object.freeze({
    id: 'unverified',
    label: 'Unverified Submission',
    description: 'Community note or pending draft awaiting review against a primary official notice.',
  }),
});

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal_or_block',
  'ward_or_subdivision',
]);

export const BOUNDARY_PRECISION_LEVELS = Object.freeze([
  'exact_boundary',
  'cross_jurisdiction',
  'overlapping_ambiguous',
]);

export const DEPARTMENT_TIERS = Object.freeze([
  'field_office',
  'nodal_department',
  'appellate_authority',
  'ombudsman_or_commission',
]);

export const DOCUMENT_TYPES = Object.freeze([
  'citizen_charter',
  'transfer_protocol',
  'government_order',
  'portal_notice',
  'corrigendum',
]);

export const DEPENDENCY_STATUSES = Object.freeze([
  'satisfied',
  'pending_office_action',
  'blocking_handoff',
  'disputed',
]);

export const EDITORIAL_STATUSES = Object.freeze([
  'pending_review',
  'open_conflict',
  'stale_reverification_needed',
  'unavailable_source_flagged',
  'held_sensitive',
  'under_review',
  'resolved_verified',
  'referred_to_authority',
  'withdrawn',
]);

/**
 * Keys prohibited on any ingested or exported record so the module never claims
 * live government system access, automatic filing, official endorsement, or legal rulings.
 */
export const FORBIDDEN_CLAIM_KEYS = Object.freeze([
  'govSystemAccess',
  'livePortalSync',
  'liveGovernmentFeed',
  'officialEndorsement',
  'endorsedByGovernment',
  'legalDetermination',
  'legallyBinding',
  'autoSubmitEnabled',
  'automaticSubmission',
  'certifiedByAuthority',
  'portalApiToken',
  'govSessionCookie',
]);

/**
 * Phrases prohibited in descriptive fields so users are never misled about scope.
 */
export const FORBIDDEN_CLAIM_PATTERNS = Object.freeze([
  /\bdirect\s+access\s+to\s+government\s+case\s+systems?\b/i,
  /\blive\s+sync\s+with\s+(?:cpgrams|government|portal)\b/i,
  /\bautomatically\s+submits?\s+to\s+(?:the\s+)?government\b/i,
  /\bofficially\s+endorsed\s+by\b/i,
  /\blegally\s+binding\s+(?:determination|ruling|verdict)\b/i,
]);

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_TIMESTAMP_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
export const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;
export const SAFE_CASE_ALIAS_REGEX = /^[A-Za-z0-9][A-Za-z0-9/_-]{3,47}$/;

/**
 * Validate HTTPS URL syntax (disallows http:, javascript:, data:).
 */
export function isValidHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Check whether an HTTPS URL belongs to an official .gov.in or .nic.in domain.
 */
export function isOfficialGovDomain(url) {
  if (!isValidHttpsUrl(url)) return false;
  try {
    const { hostname } = new URL(url.trim());
    return /(^|\.)(gov\.in|nic\.in)$/i.test(hostname);
  } catch {
    return false;
  }
}

/**
 * Validate a real calendar ISO date (YYYY-MM-DD).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value.trim())) return false;
  const trimmed = value.trim();
  const date = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === trimmed;
}

/**
 * Validate an ISO-8601 timestamp with explicit timezone offset or Z.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_REGEX.test(value.trim())) return false;
  return !Number.isNaN(Date.parse(value.trim()));
}

/**
 * Normalize text segment into a deterministic lowercase slug.
 */
export function slugifySegment(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Build deterministic hierarchical jurisdiction key:
 * stateCode / district / zoneOrBlock / wardOrSubdivision
 */
export function buildJurisdictionKey({ stateCode, district, zoneOrBlock, wardOrSubdivision }) {
  return [stateCode, district, zoneOrBlock, wardOrSubdivision]
    .map((part) => slugifySegment(part || ''))
    .filter(Boolean)
    .join('/');
}

/**
 * Compute whole days elapsed between dateValue and referenceDate.
 */
export function daysSince(dateValue, referenceDate = new Date().toISOString().slice(0, 10)) {
  if (!dateValue) return null;
  const targetStr = String(dateValue).trim();
  const refStr = String(referenceDate).trim();
  const targetIso = ISO_DATE_REGEX.test(targetStr) ? `${targetStr}T00:00:00Z` : targetStr;
  const refIso = ISO_DATE_REGEX.test(refStr) ? `${refStr}T00:00:00Z` : refStr;
  const targetMs = Date.parse(targetIso);
  const refMs = Date.parse(refIso);
  if (Number.isNaN(targetMs) || Number.isNaN(refMs)) return null;
  return Math.floor((refMs - targetMs) / 86400000);
}

/**
 * Check if a versioned record is effective on a given ISO calendar date.
 */
export function isEffectiveOnDate(record, dateStr) {
  if (!record || !isValidIsoDate(dateStr)) return false;
  if (record.effectiveFrom && isValidIsoDate(record.effectiveFrom) && dateStr < record.effectiveFrom) {
    return false;
  }
  if (record.effectiveTo && isValidIsoDate(record.effectiveTo) && dateStr > record.effectiveTo) {
    return false;
  }
  return true;
}

/**
 * Compute effective data/source state while surfacing conflicts, unavailable sources,
 * missing metadata, community unverified status, and stale verification (> threshold).
 */
export function computeDataState(record, options = {}) {
  const {
    referenceDate = new Date().toISOString().slice(0, 10),
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  } = options;

  if (!record || typeof record !== 'object') return 'missing';
  if (
    record.hasConflict ||
    (Array.isArray(record.conflictIds) && record.conflictIds.length > 0) ||
    record.dataState === 'conflicting'
  ) {
    return 'conflicting';
  }
  if (
    record.sourceStatus === 'unavailable' ||
    record.isSourceUnavailable === true ||
    record.dataState === 'unavailable'
  ) {
    return 'unavailable';
  }
  if (
    record.dataState === 'missing' ||
    (Array.isArray(record.missingFields) && record.missingFields.length > 0)
  ) {
    return 'missing';
  }
  if (record.provenance === 'community' || record.dataState === 'unverified') {
    return 'unverified';
  }
  if (!record.lastVerifiedDate || !isValidIsoDate(record.lastVerifiedDate)) {
    return 'missing';
  }
  const age = daysSince(record.lastVerifiedDate, referenceDate);
  if (age === null) return 'missing';
  if (age > staleAfterDays) return 'stale';
  return 'current';
}

/**
 * Recursively detect prohibited claim keys on objects or nested arrays.
 */
export function findForbiddenClaimKeys(obj, path = '') {
  const hits = [];
  if (!obj || typeof obj !== 'object') return hits;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      hits.push(...findForbiddenClaimKeys(item, `${path}[${idx}]`));
    });
    return hits;
  }
  for (const [key, value] of Object.entries(obj)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_CLAIM_KEYS.includes(key)) {
      hits.push(nextPath);
    }
    if (value && typeof value === 'object') {
      hits.push(...findForbiddenClaimKeys(value, nextPath));
    }
  }
  return hits;
}

/**
 * Detect prohibited system-access, endorsement, or legal-determination wording.
 */
export function findForbiddenClaimPhrases(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  return FORBIDDEN_CLAIM_PATTERNS.filter((regex) => regex.test(text)).map((regex) => regex.source);
}

/**
 * Evaluate jurisdiction boundary relationship between two departments across a handoff edge.
 */
export function evaluateJurisdictionBoundary(fromDept, toDept, jurisdictionsById = new Map()) {
  if (!fromDept || !toDept) {
    return {
      status: 'ambiguous_boundary',
      boundaryCrossed: true,
      sameState: false,
      sameDistrict: false,
      verificationRequired: true,
      guidance:
        'Missing department jurisdiction metadata; confirm receiving office jurisdiction directly before re-filing.',
    };
  }

  const fromJur = jurisdictionsById.get(fromDept.jurisdictionId) || null;
  const toJur = jurisdictionsById.get(toDept.jurisdictionId) || null;

  if (!fromJur || !toJur) {
    return {
      status: 'ambiguous_boundary',
      boundaryCrossed: true,
      sameState: false,
      sameDistrict: false,
      verificationRequired: true,
      guidance:
        'One or both department jurisdictions are unmapped; confirm office competence via official portal.',
    };
  }

  const isAmbiguous =
    fromJur.boundaryPrecision === 'overlapping_ambiguous' ||
    toJur.boundaryPrecision === 'overlapping_ambiguous';

  const sameState = slugifySegment(fromJur.stateCode) === slugifySegment(toJur.stateCode);
  const sameDistrict =
    sameState && slugifySegment(fromJur.district) === slugifySegment(toJur.district);
  const sameJurisdiction = fromJur.id === toJur.id;

  if (isAmbiguous) {
    return {
      status: 'overlapping_ambiguous',
      boundaryCrossed: !sameJurisdiction,
      sameState,
      sameDistrict,
      verificationRequired: true,
      guidance: `Overlapping jurisdiction boundary (${fromJur.name} -> ${toJur.name}). Verify written ownership with the nodal authority before treating the handoff as final.`,
    };
  }

  if (!sameJurisdiction) {
    return {
      status: 'cross_jurisdiction',
      boundaryCrossed: true,
      sameState,
      sameDistrict,
      verificationRequired: true,
      guidance: sameDistrict
        ? `Cross-body handoff within ${toJur.district} (${fromJur.jurisdictionLevel} -> ${toJur.jurisdictionLevel}). Keep prior acknowledgement slips because portals may not share attachments.`
        : `Cross-jurisdiction handoff (${fromJur.district}, ${fromJur.stateCode} -> ${toJur.district}, ${toJur.stateCode}). Escalate to the receiving state/district nodal desk if status stalls.`,
    };
  }

  return {
    status: 'exact_boundary',
    boundaryCrossed: false,
    sameState: true,
    sameDistrict: true,
    verificationRequired: false,
    guidance: `Internal transfer within ${toJur.name} (${toJur.jurisdictionKey}).`,
  };
}

/**
 * Validate acceptance criterion AC-1: every handoff must be timestamped and user-confirmed.
 */
export function validateUserConfirmedHandoff(edge) {
  const errors = [];
  if (!edge || typeof edge !== 'object') {
    return { valid: false, errors: ['Handoff edge must be an object.'] };
  }
  if (!edge.fromDepartmentId || !edge.toDepartmentId) {
    errors.push('Both fromDepartmentId and toDepartmentId are required.');
  }
  if (!isValidIsoTimestamp(edge.transferredAt)) {
    errors.push('Handoff requires a valid ISO-8601 timestamp with timezone (transferredAt).');
  }
  if (edge.confirmedByUser !== true) {
    errors.push('Handoff must be explicitly confirmed by the user (confirmedByUser: true).');
  }
  if (!isValidIsoTimestamp(edge.confirmedAt)) {
    errors.push('Handoff requires an explicit user confirmation timestamp (confirmedAt).');
  }
  if (
    isValidIsoTimestamp(edge.transferredAt) &&
    isValidIsoTimestamp(edge.confirmedAt) &&
    Date.parse(edge.confirmedAt) < Date.parse(edge.transferredAt)
  ) {
    errors.push('User confirmation timestamp (confirmedAt) cannot precede transfer timestamp (transferredAt).');
  }
  if (edge.effectiveDate && !isValidIsoDate(edge.effectiveDate)) {
    errors.push('Handoff effectiveDate must be a valid YYYY-MM-DD date.');
  }
  if (edge.lastVerifiedDate && !isValidIsoDate(edge.lastVerifiedDate)) {
    errors.push('Handoff lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

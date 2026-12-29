/**
 * @file schemas.js
 * @description Normalized data models (v1.0.0), provenance/checksum contracts,
 * strict separation of published inspection recommendations vs. authority action
 * responses vs. independent follow-up verified closures, calendar/date validity,
 * schema migration (0.9.0 -> 1.0.0), district jurisdiction boundary validation,
 * and out-of-scope guards for the Public District Shelter Home Inspection
 * Recommendation Closure Tracker (#5614).
 *
 * Out-of-scope & safety guarantees:
 * - Civic Help Setu does NOT independently certify facility safety, grant
 *   automatic approvals, process payments, or issue legal determinations.
 * - Zero resident identities, case files, or personal contact details are
 *   collected, persisted, or exposed.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  LOCATION: 'location',
  EFFECTIVE_PERIOD: 'effective_period',
  DOCUMENT: 'document',
  RECOMMENDATION: 'recommendation',
  STATUS: 'status',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  PUBLIC_SUBMISSION: 'public_submission',
});

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: Object.freeze({
    id: DATA_LAYERS.OFFICIAL,
    label: 'Official Inspection / Authority Record',
    shortLabel: 'Official',
    description:
      'Published inspection summary, recommendation order, responsible authority action response, follow-up inspection report, or closure verification memo anchored to an official .gov.in / .nic.in portal.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Deterministically computed verification age, response lag, documentation completeness, and non-certifying tracking notes derived from official records. Never a safety certification or legal ruling.',
  }),
  [DATA_LAYERS.PUBLIC_SUBMISSION]: Object.freeze({
    id: DATA_LAYERS.PUBLIC_SUBMISSION,
    label: 'Public Submission (Unverified)',
    shortLabel: 'Public Submission',
    description:
      'De-identified civic observation or broken-link notice isolated in local editorial moderation storage; never alters official inspection or closure records.',
  }),
});

export const AUTHORITY_KINDS = Object.freeze({
  DISTRICT_INSPECTION_COMMITTEE: 'district_inspection_committee',
  STATE_SOCIAL_WELFARE_DEPT: 'state_social_welfare_dept',
  WOMEN_CHILD_DIRECTORATE: 'women_child_directorate',
  URBAN_LOCAL_BODY_NULM: 'urban_local_body_nulm',
  DISTRICT_LEGAL_SERVICES_PANEL: 'district_legal_services_panel',
});

export const AUTHORITY_KIND_LABELS = Object.freeze({
  [AUTHORITY_KINDS.DISTRICT_INSPECTION_COMMITTEE]: 'District Inspection & Monitoring Committee',
  [AUTHORITY_KINDS.STATE_SOCIAL_WELFARE_DEPT]: 'State Social Welfare / Social Justice Department',
  [AUTHORITY_KINDS.WOMEN_CHILD_DIRECTORATE]: 'Women & Child Development Directorate',
  [AUTHORITY_KINDS.URBAN_LOCAL_BODY_NULM]: 'Urban Local Body — DAY-NULM Shelter Cell',
  [AUTHORITY_KINDS.DISTRICT_LEGAL_SERVICES_PANEL]: 'District Legal Services / Oversight Panel',
});

export const HOME_CATEGORIES = Object.freeze({
  URBAN_HOMELESS_SHELTER: 'urban_homeless_shelter',
  WOMENS_SHELTER_HOME: 'womens_shelter_home',
  DESTITUTE_REHAB_HOME: 'destitute_rehab_home',
  SENIOR_CITIZEN_SHELTER_HOME: 'senior_citizen_shelter_home',
  TRANSIT_OBSERVATION_SHELTER: 'transit_observation_shelter',
});

export const HOME_CATEGORY_LABELS = Object.freeze({
  [HOME_CATEGORIES.URBAN_HOMELESS_SHELTER]: 'District Urban Homeless Shelter Home (DAY-NULM)',
  [HOME_CATEGORIES.WOMENS_SHELTER_HOME]: 'District Women Shelter & Rehabilitation Home',
  [HOME_CATEGORIES.DESTITUTE_REHAB_HOME]: 'District Destitute & Social Care Shelter Home',
  [HOME_CATEGORIES.SENIOR_CITIZEN_SHELTER_HOME]: 'District Senior Citizen Shelter Home',
  [HOME_CATEGORIES.TRANSIT_OBSERVATION_SHELTER]: 'District Transit / Short-Stay Shelter Home',
});

export const FINDING_CATEGORIES = Object.freeze({
  FIRE_AND_STRUCTURAL_SAFETY: 'fire_and_structural_safety',
  SANITATION_WATER_HYGIENE: 'sanitation_water_hygiene',
  MEDICAL_AND_NUTRITION_ACCESS: 'medical_and_nutrition_access',
  ACCESSIBILITY_AND_STAFFING: 'accessibility_and_staffing',
  GRIEVANCE_AND_RECORDKEEPING: 'grievance_and_recordkeeping',
});

export const FINDING_CATEGORY_LABELS = Object.freeze({
  [FINDING_CATEGORIES.FIRE_AND_STRUCTURAL_SAFETY]: 'Fire, Electrical & Structural Maintenance',
  [FINDING_CATEGORIES.SANITATION_WATER_HYGIENE]: 'Sanitation, Drinking Water & Hygiene',
  [FINDING_CATEGORIES.MEDICAL_AND_NUTRITION_ACCESS]: 'Visiting Medical Roster & Kitchen Nutrition',
  [FINDING_CATEGORIES.ACCESSIBILITY_AND_STAFFING]: 'Barrier-Free Access & Staff Coverage',
  [FINDING_CATEGORIES.GRIEVANCE_AND_RECORDKEEPING]: 'Grievance Box & Inspection Log Display',
});

export const SEVERITY_BANDS = Object.freeze({
  HIGH_PRIORITY: 'high_priority',
  MODERATE_PRIORITY: 'moderate_priority',
  PROCEDURAL: 'procedural',
});

export const SEVERITY_BAND_LABELS = Object.freeze({
  [SEVERITY_BANDS.HIGH_PRIORITY]: 'High-Priority Remedial Action',
  [SEVERITY_BANDS.MODERATE_PRIORITY]: 'Moderate Corrective Action',
  [SEVERITY_BANDS.PROCEDURAL]: 'Procedural / Documentation Improvement',
});

export const DOCUMENT_TYPES = Object.freeze({
  INITIAL_INSPECTION_SUMMARY: 'initial_inspection_summary',
  RECOMMENDATION_ORDER: 'recommendation_order',
  AUTHORITY_ACTION_RESPONSE: 'authority_action_response',
  FOLLOW_UP_INSPECTION_REPORT: 'follow_up_inspection_report',
  CLOSURE_VERIFICATION_MEMO: 'closure_verification_memo',
  CORRIGENDUM: 'corrigendum',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.INITIAL_INSPECTION_SUMMARY]: 'Published Inspection Summary',
  [DOCUMENT_TYPES.RECOMMENDATION_ORDER]: 'Corrective Recommendation Notice',
  [DOCUMENT_TYPES.AUTHORITY_ACTION_RESPONSE]: 'Responsible Authority Action Response (ATR)',
  [DOCUMENT_TYPES.FOLLOW_UP_INSPECTION_REPORT]: 'Subsequent Follow-Up Inspection Document',
  [DOCUMENT_TYPES.CLOSURE_VERIFICATION_MEMO]: 'Official Closure Verification Memo',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Official Corrigendum / Revision Notice',
});

export const FOLLOW_UP_CLOSURE_DOCUMENT_TYPES = Object.freeze([
  DOCUMENT_TYPES.FOLLOW_UP_INSPECTION_REPORT,
  DOCUMENT_TYPES.CLOSURE_VERIFICATION_MEMO,
]);

export const TRACKING_STATES = Object.freeze({
  RECOMMENDATION_PUBLISHED: 'recommendation_published',
  AUTHORITY_RESPONSE_RECORDED: 'authority_response_recorded',
  FOLLOW_UP_PENDING_VERIFICATION: 'follow_up_pending_verification',
  VERIFIED_CLOSURE: 'verified_closure',
  UNVERIFIED: 'unverified',
});

export const TRACKING_STATE_META = Object.freeze({
  [TRACKING_STATES.RECOMMENDATION_PUBLISHED]: Object.freeze({
    id: TRACKING_STATES.RECOMMENDATION_PUBLISHED,
    label: 'Recommendation Published (No Closure Recorded)',
    shortLabel: 'Recommendation Open',
    description:
      'Inspection recommendation published in official records; no responsible authority action response or subsequent inspection document linked yet.',
  }),
  [TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED]: Object.freeze({
    id: TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED,
    label: 'Authority Action Recorded (Awaiting Follow-Up Inspection)',
    shortLabel: 'Authority Response Recorded',
    description:
      'Responsible authority recorded corrective action and an action date, but no independent follow-up inspection document has verified closure yet.',
  }),
  [TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION]: Object.freeze({
    id: TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION,
    label: 'Follow-Up Inspected — Partial / Pending Closure',
    shortLabel: 'Follow-Up Pending Closure',
    description:
      'A subsequent inspection documented partial progress or further remedial work; closure remains unverified.',
  }),
  [TRACKING_STATES.VERIFIED_CLOSURE]: Object.freeze({
    id: TRACKING_STATES.VERIFIED_CLOSURE,
    label: 'Verified Closure (Linked Follow-Up Document)',
    shortLabel: 'Verified Closure',
    description:
      'A subsequent official follow-up inspection report or closure verification memo explicitly recorded completion of this recommendation. Does not independently certify overall facility safety.',
  }),
  [TRACKING_STATES.UNVERIFIED]: Object.freeze({
    id: TRACKING_STATES.UNVERIFIED,
    label: 'Unverified / Conflicting / Unavailable',
    shortLabel: 'Unverified',
    description:
      'Closure state cannot be verified because official disclosures conflict, source documents are unavailable, or provenance is missing.',
  }),
});

export const TRACKING_STATE_LIST = Object.freeze(Object.values(TRACKING_STATES));

export const HEALTH_STATES = Object.freeze({
  HEALTHY: 'healthy',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const HEALTH_STATE_LABELS = Object.freeze({
  [HEALTH_STATES.HEALTHY]: 'Verified & Current',
  [HEALTH_STATES.REVIEW_DUE_SOON]: 'Review Due Soon (61–90d)',
  [HEALTH_STATES.STALE]: 'Stale (>90d — Needs Re-verification)',
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Records',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Provenance / Data',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_provenance',
]);

export const REVIEW_CATEGORIES = Object.freeze([
  'conflict',
  'stale_record',
  'unavailable_source',
  'missing_provenance',
  'linkage_mismatch',
  'public_submission',
  'sensitive_redaction_hold',
]);

export const REVIEW_STATUSES = Object.freeze([
  'queued',
  'under_review',
  'needs_official_source',
  'conflict_unresolved',
  'held_sensitive',
  'verified_for_update',
  'resolved_applied',
  'rejected',
]);

export const OUT_OF_SCOPE_NOTICE =
  'Disclaimer & Out-of-Scope Notice: Civic Help Setu provides a source-linked public tracker of district shelter home inspection recommendations, responsible authority responses, action dates, and subsequent inspection documents. Published recommendations and authority action responses are kept strictly separate from verified closures, and NO resident identities are shown. Civic Help Setu does NOT independently certify facility safety, grant automatic approvals, process payments, or make legal determinations. Always verify official inspection and compliance records directly on the relevant district or state portal.';

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'facilitySafetyCertified',
  'safetyCertified',
  'safetyCertificateIssued',
  'safetyRatingCertified',
  'complianceCertified',
  'automaticApproval',
  'autoApproved',
  'officialCertification',
  'paymentTransactionId',
  'paymentStatus',
  'upiPaymentLink',
  'finePaid',
  'legalDetermination',
  'legalVerdict',
  'bindingRuling',
  'penaltyOrderIssued',
]);

const FORBIDDEN_CLAIM_PATTERNS = Object.freeze([
  /\bfacility\s+safety\s+certified\s+by\s+civic\s+help\s+setu\b/i,
  /\bsafety\s+certificate\s+(?:issued|granted)\s+by\s+civic\s+help\s+setu\b/i,
  /\bauto[-\s]?approved\s+by\s+civic\s+help\s+setu\b/i,
  /\bpayment\s+(?:processed|settled)\s+via\s+civic\s+help\s+setu\b/i,
  /\blegally\s+binding\s+(?:determination|ruling|verdict)\b/i,
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;
export const CHECKSUM_RE = /^sha256:[0-9a-f]{64}$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidIsoDateTime(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_RE.test(value)) return false;
  if (ISO_DATE_RE.test(value)) return isValidIsoDate(value);
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && isValidIsoDate(value.slice(0, 10));
}

export function parseTimestampMs(value) {
  if (!isValidIsoDateTime(value)) return Number.NaN;
  const iso = ISO_DATE_RE.test(value) ? `${value}T00:00:00.000Z` : value;
  return Date.parse(iso);
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value.trim());
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return null;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * Synchronous pure-JS FIPS 180-4 SHA-256 over UTF-8 strings (browser, SSR, and Vitest safe).
 */
export function sha256Hex(message) {
  const bytes = new TextEncoder().encode(String(message ?? ''));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (n, bits) => (n >>> bits) | (n << (32 - bits));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return Array.from(h)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

function stableSortValue(value, ignoredKeys) {
  if (Array.isArray(value)) return value.map((item) => stableSortValue(item, ignoredKeys));
  if (!value || typeof value !== 'object') return value;
  const sorted = {};
  for (const key of Object.keys(value).sort()) {
    if (ignoredKeys.has(key)) continue;
    sorted[key] = stableSortValue(value[key], ignoredKeys);
  }
  return sorted;
}

export function computeRecordHash(record) {
  const clone = structuredClone(record);
  if (clone.provenance && typeof clone.provenance === 'object') {
    clone.provenance = { ...clone.provenance };
    delete clone.provenance.checksum;
    delete clone.provenance.contentHash;
    delete clone.provenance.previousContentHash;
    delete clone.provenance.supersededBy;
    delete clone.provenance.retrievalStatus;
  }
  const canonical = stableSortValue(clone, new Set(['archivedHistory', 'migratedFromVersion']));
  return sha256Hex(JSON.stringify(canonical));
}

export function createProvenance({
  sourceName = '',
  sourceUrl = '',
  referenceNumber = '',
  publishedAt = '',
  retrievedAt = '',
  lastVerifiedDate = '',
  documentVersion = '1.0.0',
  retrievalStatus = 'verified',
  availabilityNote = '',
  checksum = '',
  checksumUnavailableReason = '',
  contentHash = '',
  previousContentHash = '',
  supersedesRecordId = null,
  supersededBy = null,
} = {}) {
  return {
    sourceName,
    sourceUrl,
    referenceNumber,
    publishedAt,
    retrievedAt,
    lastVerifiedDate: lastVerifiedDate || (retrievedAt ? String(retrievedAt).slice(0, 10) : ''),
    documentVersion,
    retrievalStatus,
    availabilityNote,
    checksum,
    checksumUnavailableReason,
    contentHash,
    previousContentHash,
    supersedesRecordId,
    supersededBy,
  };
}

/**
 * Seals an immutable record with deterministic SHA-256 contentHash and checksum,
 * unless checksumUnavailableReason explains why upstream checksum could not be fetched.
 */
export function sealRecord(record) {
  const clone = structuredClone(record);
  const hash = computeRecordHash(clone);
  clone.provenance = createProvenance(clone.provenance || {});
  clone.provenance.contentHash = hash;
  if (!clone.provenance.checksum && !clone.provenance.checksumUnavailableReason) {
    clone.provenance.checksum = `sha256:${hash}`;
  }
  return clone;
}

export function slugPart(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildJurisdictionKey({
  stateCode = '',
  district = '',
  facilityCode = '',
} = {}) {
  return [stateCode, district, facilityCode]
    .map(slugPart)
    .filter(Boolean)
    .join('/');
}

/**
 * Validates effective-period calendar dates and ordering (effectiveTo >= effectiveFrom).
 */
export function validateEffectivePeriodBounds({ effectiveFrom, effectiveTo } = {}) {
  const errors = [];
  if (!effectiveFrom || !isValidIsoDateTime(effectiveFrom)) {
    errors.push(`Invalid or missing effectiveFrom date "${String(effectiveFrom)}".`);
  }
  if (effectiveTo !== null && effectiveTo !== undefined && effectiveTo !== '') {
    if (!isValidIsoDateTime(effectiveTo)) {
      errors.push(`Invalid effectiveTo date "${String(effectiveTo)}".`);
    } else if (isValidIsoDateTime(effectiveFrom)) {
      const fromMs = parseTimestampMs(effectiveFrom);
      const toMs = parseTimestampMs(effectiveTo);
      if (toMs < fromMs) {
        errors.push(`effectiveTo (${effectiveTo}) cannot precede effectiveFrom (${effectiveFrom}).`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates provenance timestamp ordering (retrievedAt >= publishedAt and lastVerifiedDate >= publishedAt).
 */
export function validateProvenanceDates(provenance = {}) {
  const errors = [];
  const { publishedAt, retrievedAt, lastVerifiedDate, retrievalStatus } = provenance;

  if (publishedAt && !isValidIsoDateTime(publishedAt)) {
    errors.push(`Invalid provenance.publishedAt "${publishedAt}".`);
  }
  if (retrievedAt && !isValidIsoDateTime(retrievedAt)) {
    errors.push(`Invalid provenance.retrievedAt "${retrievedAt}".`);
  }
  if (lastVerifiedDate && !isValidIsoDateTime(lastVerifiedDate)) {
    errors.push(`Invalid provenance.lastVerifiedDate "${lastVerifiedDate}".`);
  }

  if (publishedAt && retrievedAt && isValidIsoDateTime(publishedAt) && isValidIsoDateTime(retrievedAt)) {
    if (parseTimestampMs(retrievedAt) < parseTimestampMs(publishedAt)) {
      errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
    }
  }

  if (
    publishedAt &&
    lastVerifiedDate &&
    isValidIsoDateTime(publishedAt) &&
    isValidIsoDateTime(lastVerifiedDate)
  ) {
    const pubDay = publishedAt.slice(0, 10);
    const verDay = lastVerifiedDate.slice(0, 10);
    if (verDay < pubDay) {
      errors.push('provenance.lastVerifiedDate cannot be earlier than provenance.publishedAt.');
    }
  }

  if (retrievalStatus === 'verified' && (!lastVerifiedDate || !isValidIsoDateTime(lastVerifiedDate))) {
    errors.push('Verified records require a valid provenance.lastVerifiedDate.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates district/state jurisdiction boundary between a shelter home location and an authority.
 */
export function checkDistrictJurisdictionBoundary({ location, authority } = {}) {
  if (!location || !authority) {
    return {
      withinBoundary: false,
      boundaryStatus: 'missing_link',
      reasons: ['Missing shelter location or authority record; jurisdiction boundary cannot be verified.'],
    };
  }

  const reasons = [];
  const scope = authority.jurisdictionScope || 'district';
  const authState = slugPart(authority.stateCode || authority.state);
  const locState = slugPart(location.stateCode || location.state);

  if (scope !== 'national' && authState && locState && authState !== locState) {
    reasons.push(
      `State mismatch: authority "${authority.name}" operates in "${authority.stateCode || authority.state}", but shelter home "${location.homeName}" is in "${location.stateCode || location.state}".`,
    );
  }

  const authDistrict = slugPart(authority.district);
  const locDistrict = slugPart(location.district);
  const allowsMultiDistrict = scope === 'statewide' || scope === 'national';
  const coveredDistricts = Array.isArray(authority.coveredDistricts)
    ? authority.coveredDistricts.map(slugPart)
    : [];

  if (
    !allowsMultiDistrict &&
    authDistrict &&
    locDistrict &&
    authDistrict !== locDistrict &&
    !coveredDistricts.includes(locDistrict)
  ) {
    reasons.push(
      `District boundary mismatch: authority "${authority.name}" covers district "${authority.district}", not "${location.district}".`,
    );
  }

  return {
    withinBoundary: reasons.length === 0,
    boundaryStatus: reasons.length === 0 ? 'aligned' : 'boundary_mismatch',
    reasons,
  };
}

/**
 * Rejects out-of-scope safety certification, automatic approval, payment, or legal determination claims.
 */
export function assertNoForbiddenOutOfScopeClaims(value, contextLabel = 'Payload') {
  const forbiddenKeySet = new Set(FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase()));

  function walk(node, path) {
    if (typeof node === 'string') {
      for (const pattern of FORBIDDEN_CLAIM_PATTERNS) {
        if (pattern.test(node)) {
          throw new Error(`${contextLabel}: Forbidden out-of-scope claim text at ${path}.`);
        }
      }
      return;
    }
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (forbiddenKeySet.has(key.toLowerCase())) {
        throw new Error(`${contextLabel}: Forbidden out-of-scope key "${key}" at ${path}.`);
      }
      walk(child, `${path}.${key}`);
    }
  }

  walk(value, contextLabel);
}

const ENTITY_REQUIRED_FIELDS = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: ['id', 'name', 'authorityKind', 'stateCode', 'district'],
  [ENTITY_TYPES.LOCATION]: [
    'id',
    'facilityCode',
    'homeName',
    'homeCategory',
    'stateCode',
    'district',
    'authorityId',
  ],
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: ['id', 'label', 'periodKind', 'effectiveFrom'],
  [ENTITY_TYPES.DOCUMENT]: [
    'id',
    'logicalSeriesId',
    'documentType',
    'title',
    'referenceNumber',
    'authorityId',
    'locationId',
    'effectivePeriodId',
  ],
  [ENTITY_TYPES.RECOMMENDATION]: [
    'id',
    'logicalSeriesId',
    'recommendationCode',
    'title',
    'findingCategory',
    'severityBand',
    'issuedDate',
    'sourceInspectionDocumentId',
    'responsibleAuthorityId',
    'oversightAuthorityId',
    'locationId',
    'effectivePeriodId',
  ],
  [ENTITY_TYPES.STATUS]: [
    'id',
    'logicalSeriesId',
    'recommendationId',
    'authorityId',
    'locationId',
    'effectivePeriodId',
    'trackingState',
    'recommendationDocumentId',
  ],
});

export function validateNormalizedEntity(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Entity record must be a non-null object.'] };
  }
  const required = ENTITY_REQUIRED_FIELDS[record.entityType];
  if (!required) {
    return { valid: false, errors: [`Unsupported entityType "${String(record.entityType)}".`] };
  }

  for (const field of required) {
    const val = record[field];
    if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
      errors.push(`Missing required field "${field}" on ${record.entityType}.`);
    }
  }

  if (record.dataLayer && !Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${String(record.dataLayer)}".`);
  }
  if (record.dataLayer === DATA_LAYERS.OFFICIAL && record.isOfficialFact === false) {
    errors.push('Official records cannot mark isOfficialFact: false.');
  }
  if (record.dataLayer && record.dataLayer !== DATA_LAYERS.OFFICIAL && record.isOfficialFact === true) {
    errors.push('Derived or public_submission records cannot mark isOfficialFact: true.');
  }

  if (record.entityType === ENTITY_TYPES.AUTHORITY) {
    if (record.authorityKind && !Object.values(AUTHORITY_KINDS).includes(record.authorityKind)) {
      errors.push(`Invalid authorityKind "${String(record.authorityKind)}".`);
    }
  }

  if (record.entityType === ENTITY_TYPES.LOCATION) {
    if (record.homeCategory && !Object.values(HOME_CATEGORIES).includes(record.homeCategory)) {
      errors.push(`Invalid homeCategory "${String(record.homeCategory)}".`);
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (record.documentType && !Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
      errors.push(`Unsupported documentType "${String(record.documentType)}".`);
    }
    if (record.inspectionDate && !isValidIsoDateTime(record.inspectionDate)) {
      errors.push(`Invalid inspectionDate "${record.inspectionDate}".`);
    }
    if (record.actionRecordedDate && !isValidIsoDateTime(record.actionRecordedDate)) {
      errors.push(`Invalid actionRecordedDate "${record.actionRecordedDate}".`);
    }
    if (record.followUpInspectionDate && !isValidIsoDateTime(record.followUpInspectionDate)) {
      errors.push(`Invalid followUpInspectionDate "${record.followUpInspectionDate}".`);
    }
  }

  if (record.entityType === ENTITY_TYPES.RECOMMENDATION) {
    if (
      record.findingCategory &&
      !Object.values(FINDING_CATEGORIES).includes(record.findingCategory)
    ) {
      errors.push(`Invalid findingCategory "${String(record.findingCategory)}".`);
    }
    if (record.severityBand && !Object.values(SEVERITY_BANDS).includes(record.severityBand)) {
      errors.push(`Invalid severityBand "${String(record.severityBand)}".`);
    }
    if (record.issuedDate && !isValidIsoDateTime(record.issuedDate)) {
      errors.push(`Invalid issuedDate "${record.issuedDate}".`);
    }
    if (record.targetActionDate && !isValidIsoDateTime(record.targetActionDate)) {
      errors.push(`Invalid targetActionDate "${record.targetActionDate}".`);
    }
    if (
      record.issuedDate &&
      record.targetActionDate &&
      isValidIsoDateTime(record.issuedDate) &&
      isValidIsoDateTime(record.targetActionDate) &&
      record.targetActionDate.slice(0, 10) < record.issuedDate.slice(0, 10)
    ) {
      errors.push('recommendation.targetActionDate cannot precede recommendation.issuedDate.');
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    if (!TRACKING_STATE_LIST.includes(record.trackingState)) {
      errors.push(
        `Invalid trackingState "${String(record.trackingState)}". Must be one of: ${TRACKING_STATE_LIST.join(', ')}.`,
      );
    }
    if (!Array.isArray(record.supportingDocumentIds)) {
      errors.push('supportingDocumentIds must be an array.');
    }
    if (record.authorityActionDate && !isValidIsoDateTime(record.authorityActionDate)) {
      errors.push(`Invalid authorityActionDate "${record.authorityActionDate}".`);
    }
    if (record.followUpInspectionDate && !isValidIsoDateTime(record.followUpInspectionDate)) {
      errors.push(`Invalid followUpInspectionDate "${record.followUpInspectionDate}".`);
    }

    // Enforce strict separation between recommendations / authority responses and verified closures.
    const isVerifiedClosureState = record.trackingState === TRACKING_STATES.VERIFIED_CLOSURE;
    if (isVerifiedClosureState && record.verifiedClosureRecorded !== true) {
      errors.push('status with trackingState "verified_closure" must set verifiedClosureRecorded: true.');
    }
    if (!isVerifiedClosureState && record.verifiedClosureRecorded === true) {
      errors.push(
        `status with trackingState "${record.trackingState}" cannot mark verifiedClosureRecorded: true.`,
      );
    }
    if (isVerifiedClosureState) {
      if (!record.followUpInspectionDocumentId) {
        errors.push(
          'verified_closure requires a distinct followUpInspectionDocumentId from a subsequent inspection or closure memo.',
        );
      } else if (record.followUpInspectionDocumentId === record.recommendationDocumentId) {
        errors.push(
          'followUpInspectionDocumentId cannot be the same document as recommendationDocumentId.',
        );
      }
      if (!record.followUpInspectionDate || !isValidIsoDateTime(record.followUpInspectionDate)) {
        errors.push('verified_closure requires a valid followUpInspectionDate.');
      }
    }
  }

  if (record.entityType === ENTITY_TYPES.EFFECTIVE_PERIOD || record.effectiveFrom !== undefined) {
    const bounds = validateEffectivePeriodBounds({
      effectiveFrom: record.effectiveFrom,
      effectiveTo: record.effectiveTo ?? null,
    });
    errors.push(...bounds.errors);
  }

  if (record.provenance) {
    const dateCheck = validateProvenanceDates(record.provenance);
    errors.push(...dateCheck.errors);
    if (record.provenance.documentVersion && !isValidSemver(record.provenance.documentVersion)) {
      errors.push(`Invalid documentVersion semver "${record.provenance.documentVersion}".`);
    }
    if (
      record.provenance.retrievalStatus &&
      !RETRIEVAL_STATUSES.includes(record.provenance.retrievalStatus)
    ) {
      errors.push(`Invalid retrievalStatus "${record.provenance.retrievalStatus}".`);
    }
    if (record.provenance.checksum && !CHECKSUM_RE.test(record.provenance.checksum)) {
      errors.push(`Invalid checksum format "${record.provenance.checksum}".`);
    }
  }

  try {
    assertNoForbiddenOutOfScopeClaims(record, `Entity(${record.id || record.entityType})`);
  } catch (err) {
    errors.push(err.message);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Upgrades legacy v0.9.0 flat records into normalized v1.0.0 entities without fabricating missing dates or URLs.
 */
export function migrateRecordToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    throw new Error('Cannot migrate empty or non-object record.');
  }
  const incomingVersion = rawRecord.schemaVersion || '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(incomingVersion)) {
    throw new Error(`Unsupported schemaVersion "${incomingVersion}".`);
  }
  if (incomingVersion === SCHEMA_VERSION && rawRecord.provenance) {
    return {
      record: { ...rawRecord, archivedHistory: rawRecord.archivedHistory || [] },
      migrated: false,
      fromVersion: SCHEMA_VERSION,
      toVersion: SCHEMA_VERSION,
    };
  }

  const provenance = createProvenance({
    sourceName: rawRecord.sourceName || rawRecord.provenance?.sourceName || '',
    sourceUrl: rawRecord.sourceUrl || rawRecord.provenance?.sourceUrl || '',
    referenceNumber: rawRecord.referenceNumber || rawRecord.provenance?.referenceNumber || '',
    publishedAt: rawRecord.publishedAt || rawRecord.provenance?.publishedAt || '',
    retrievedAt: rawRecord.retrievedAt || rawRecord.provenance?.retrievedAt || '',
    lastVerifiedDate: rawRecord.lastVerifiedDate || rawRecord.provenance?.lastVerifiedDate || '',
    documentVersion: rawRecord.documentVersion || rawRecord.provenance?.documentVersion || '1.0.0',
    retrievalStatus: rawRecord.retrievalStatus || rawRecord.provenance?.retrievalStatus || 'verified',
    availabilityNote: rawRecord.availabilityNote || rawRecord.provenance?.availabilityNote || '',
    checksum: rawRecord.checksum || rawRecord.provenance?.checksum || '',
    checksumUnavailableReason:
      rawRecord.checksumUnavailableReason || rawRecord.provenance?.checksumUnavailableReason || '',
  });

  const normalized = {
    ...rawRecord,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: incomingVersion,
    logicalSeriesId: rawRecord.logicalSeriesId || rawRecord.seriesId || rawRecord.id,
    dataLayer: rawRecord.dataLayer || DATA_LAYERS.OFFICIAL,
    provenance,
    archivedHistory: Array.isArray(rawRecord.archivedHistory) ? rawRecord.archivedHistory : [],
  };

  delete normalized.sourceName;
  delete normalized.sourceUrl;
  delete normalized.publishedAt;
  delete normalized.retrievedAt;
  delete normalized.lastVerifiedDate;
  delete normalized.documentVersion;
  delete normalized.retrievalStatus;
  delete normalized.checksum;
  delete normalized.checksumUnavailableReason;
  delete normalized.seriesId;

  if (normalized.entityType === ENTITY_TYPES.STATUS) {
    if (!normalized.trackingState && rawRecord.status) {
      normalized.trackingState = rawRecord.status;
      delete normalized.status;
    }
    if (normalized.verifiedClosureRecorded === undefined) {
      normalized.verifiedClosureRecorded =
        normalized.trackingState === TRACKING_STATES.VERIFIED_CLOSURE;
    }
    if (!Array.isArray(normalized.supportingDocumentIds)) {
      normalized.supportingDocumentIds = [];
    }
  }

  return {
    record: normalized,
    migrated: true,
    fromVersion: incomingVersion,
    toVersion: SCHEMA_VERSION,
  };
}

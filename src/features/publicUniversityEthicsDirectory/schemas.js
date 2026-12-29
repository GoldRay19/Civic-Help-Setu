/**
 * @file schemas.js
 * @description Normalized data models (v1.0.0), provenance/checksum contracts,
 * committee process and recognition status definitions, effective period and
 * date-validity checks, schema migration (0.9.0 -> 1.0.0), institutional boundary
 * validation, and out-of-scope guards for the Public University Research Ethics
 * Committee Process and Approval Status Information Directory (#5612).
 *
 * Out-of-scope guarantees:
 * - Information directory only: Civic Help Setu does NOT approve research,
 *   grant ethics clearance, certify committees, process fees, or issue legal
 *   determinations.
 * - Zero participant data or confidential study protocol data collected.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  LOCATION: 'location',
  COMMITTEE: 'committee',
  DOCUMENT: 'document',
  STATUS: 'status',
  EFFECTIVE_PERIOD: 'effective_period',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  PUBLIC_SUBMISSION: 'public_submission',
});

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: Object.freeze({
    id: DATA_LAYERS.OFFICIAL,
    label: 'Official Institutional Record',
    shortLabel: 'Official',
    description:
      'Committee profile, SOP, meeting notice, registration disclosure, or process contact anchored to an official public university or statutory ethics portal (.ac.in, .edu.in, .res.in, .gov.in, .nic.in).',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Deterministically computed verification age, completeness summary, or procedural routing note derived from official records. Never an ethics approval or certification.',
  }),
  [DATA_LAYERS.PUBLIC_SUBMISSION]: Object.freeze({
    id: DATA_LAYERS.PUBLIC_SUBMISSION,
    label: 'Public Submission (Unverified)',
    shortLabel: 'Public Submission',
    description:
      'De-identified procedural correction or broken-link notice submitted locally into editorial moderation; never alters official institutional disclosures.',
  }),
});

export const AUTHORITY_KINDS = Object.freeze({
  CENTRAL_UNIVERSITY: 'central_university',
  STATE_PUBLIC_UNIVERSITY: 'state_public_university',
  MEDICAL_RESEARCH_UNIVERSITY: 'medical_research_university',
  INSTITUTE_OF_NATIONAL_IMPORTANCE: 'institute_of_national_importance',
  STATUTORY_REGULATOR: 'statutory_regulator',
});

export const AUTHORITY_KIND_LABELS = Object.freeze({
  [AUTHORITY_KINDS.CENTRAL_UNIVERSITY]: 'Central Public University',
  [AUTHORITY_KINDS.STATE_PUBLIC_UNIVERSITY]: 'State Public University',
  [AUTHORITY_KINDS.MEDICAL_RESEARCH_UNIVERSITY]: 'Public Health / Medical University',
  [AUTHORITY_KINDS.INSTITUTE_OF_NATIONAL_IMPORTANCE]: 'Public Institute of National Importance',
  [AUTHORITY_KINDS.STATUTORY_REGULATOR]: 'Statutory Research Ethics Oversight Registry',
});

export const COMMITTEE_TYPES = Object.freeze({
  IEC_BIOMEDICAL: 'iec_biomedical',
  IRB_SOCIAL_BEHAVIORAL: 'irb_social_behavioral',
  IBSC_BIOSAFETY: 'ibsc_biosafety',
  IAEC_ANIMAL_ETHICS: 'iaec_animal_ethics',
  RESEARCH_INTEGRITY_BOARD: 'research_integrity_board',
});

export const COMMITTEE_TYPE_LABELS = Object.freeze({
  [COMMITTEE_TYPES.IEC_BIOMEDICAL]: 'Institutional Ethics Committee (IEC — Biomedical & Health)',
  [COMMITTEE_TYPES.IRB_SOCIAL_BEHAVIORAL]: 'Institutional Review Board (IRB — Social & Behavioral)',
  [COMMITTEE_TYPES.IBSC_BIOSAFETY]: 'Institutional Biosafety Committee (IBSC)',
  [COMMITTEE_TYPES.IAEC_ANIMAL_ETHICS]: 'Institutional Animal Ethics Committee (IAEC)',
  [COMMITTEE_TYPES.RESEARCH_INTEGRITY_BOARD]: 'Research Integrity & Academic Ethics Board',
});

export const STUDY_REVIEW_SCOPES = Object.freeze({
  HUMAN_BIOMEDICAL: 'human_biomedical',
  SOCIAL_BEHAVIORAL: 'social_behavioral',
  BIOSAFETY_RDNA: 'biosafety_rdna',
  ANIMAL_RESEARCH: 'animal_research',
  MULTICENTRE_ACADEMIC: 'multicentre_academic',
});

export const STUDY_REVIEW_SCOPE_LABELS = Object.freeze({
  [STUDY_REVIEW_SCOPES.HUMAN_BIOMEDICAL]: 'Human Biomedical & Clinical Studies',
  [STUDY_REVIEW_SCOPES.SOCIAL_BEHAVIORAL]: 'Social, Fieldwork & Behavioral Surveys',
  [STUDY_REVIEW_SCOPES.BIOSAFETY_RDNA]: 'Biosafety, rDNA & Containment Research',
  [STUDY_REVIEW_SCOPES.ANIMAL_RESEARCH]: 'Preclinical & Animal Research Protocols',
  [STUDY_REVIEW_SCOPES.MULTICENTRE_ACADEMIC]: 'Multi-Centre / Affiliated College Studies',
});

export const PROCESS_STATES = Object.freeze({
  ACCEPTING_SUBMISSIONS: 'accepting_submissions',
  SCHEDULED_REVIEW_CYCLE: 'scheduled_review_cycle',
  RECONSTITUTION_OR_PAUSED: 'reconstitution_or_paused',
  UNVERIFIED: 'unverified',
});

export const PROCESS_STATE_META = Object.freeze({
  [PROCESS_STATES.ACCEPTING_SUBMISSIONS]: Object.freeze({
    id: PROCESS_STATES.ACCEPTING_SUBMISSIONS,
    label: 'Accepting Submissions (Per Official SOP)',
    shortLabel: 'Accepting Submissions',
    description:
      'Committee is active and accepting protocol packets through its published institutional process within the current effective period.',
  }),
  [PROCESS_STATES.SCHEDULED_REVIEW_CYCLE]: Object.freeze({
    id: PROCESS_STATES.SCHEDULED_REVIEW_CYCLE,
    label: 'Scheduled Meeting Cycle Open',
    shortLabel: 'Scheduled Cycle',
    description:
      'Committee operates on published periodic meeting cutoffs; review the linked meeting notice for exact agenda submission dates.',
  }),
  [PROCESS_STATES.RECONSTITUTION_OR_PAUSED]: Object.freeze({
    id: PROCESS_STATES.RECONSTITUTION_OR_PAUSED,
    label: 'Reconstitution / Intake Paused',
    shortLabel: 'Reconstitution / Paused',
    description:
      'Committee is undergoing tenure reconstitution, DHR/CDSCO renewal, or a temporary submission pause per official university notice.',
  }),
  [PROCESS_STATES.UNVERIFIED]: Object.freeze({
    id: PROCESS_STATES.UNVERIFIED,
    label: 'Unverified / Conflicting / Unavailable',
    shortLabel: 'Unverified',
    description:
      'Current review-cycle status cannot be verified because official disclosures conflict, are missing provenance, or the source endpoint is unavailable.',
  }),
});

export const PROCESS_STATE_LIST = Object.freeze(Object.values(PROCESS_STATES));

export const RECOGNITION_STATUSES = Object.freeze({
  ACTIVE_REGISTERED: 'active_registered',
  PROVISIONAL_RECOGNIZED: 'provisional_recognized',
  RENEWAL_PENDING: 'renewal_pending',
  LAPSED_OR_SUSPENDED: 'lapsed_or_suspended',
  UNVERIFIED: 'unverified',
});

export const RECOGNITION_STATUS_LABELS = Object.freeze({
  [RECOGNITION_STATUSES.ACTIVE_REGISTERED]: 'Active Registered / University Approved',
  [RECOGNITION_STATUSES.PROVISIONAL_RECOGNIZED]: 'Provisional Registration Active',
  [RECOGNITION_STATUSES.RENEWAL_PENDING]: 'Registration / Tenure Renewal Pending',
  [RECOGNITION_STATUSES.LAPSED_OR_SUSPENDED]: 'Registration Lapsed / Suspended (Per Notice)',
  [RECOGNITION_STATUSES.UNVERIFIED]: 'Recognition Status Unverified',
});

export const DOCUMENT_TYPES = Object.freeze({
  SUBMISSION_SOP: 'submission_sop',
  MEETING_NOTICE: 'meeting_notice',
  SUBMISSION_CHECKLIST: 'submission_checklist',
  CONSENT_TEMPLATE_GUIDANCE: 'consent_template_guidance',
  FEE_WAIVER_CIRCULAR: 'fee_waiver_circular',
  CONSTITUTION_ROSTER_NOTICE: 'constitution_roster_notice',
  CORRIGENDUM: 'corrigendum',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.SUBMISSION_SOP]: 'Published Submission Guidance / SOP',
  [DOCUMENT_TYPES.MEETING_NOTICE]: 'Committee Meeting & Cutoff Notice',
  [DOCUMENT_TYPES.SUBMISSION_CHECKLIST]: 'Protocol Packet Checklist (Public)',
  [DOCUMENT_TYPES.CONSENT_TEMPLATE_GUIDANCE]: 'Participant Information & Consent Guidance',
  [DOCUMENT_TYPES.FEE_WAIVER_CIRCULAR]: 'Fee / Student Waiver Circular',
  [DOCUMENT_TYPES.CONSTITUTION_ROSTER_NOTICE]: 'Committee Constitution & Tenure Notice',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Official Corrigendum / Addendum',
});

export const CAMPUS_TYPES = Object.freeze({
  MAIN_CAMPUS: 'main_campus',
  MEDICAL_CAMPUS: 'medical_campus',
  AFFILIATED_CLUSTER: 'affiliated_cluster',
  REGIONAL_CENTRE: 'regional_centre',
});

export const CAMPUS_TYPE_LABELS = Object.freeze({
  [CAMPUS_TYPES.MAIN_CAMPUS]: 'Main University Campus',
  [CAMPUS_TYPES.MEDICAL_CAMPUS]: 'University Medical / Health Campus',
  [CAMPUS_TYPES.AFFILIATED_CLUSTER]: 'Affiliated Colleges Jurisdiction',
  [CAMPUS_TYPES.REGIONAL_CENTRE]: 'Regional Research Centre',
});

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
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Notices',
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
  'Disclaimer & Out-of-Scope Notice: Civic Help Setu provides a verified public information directory of university research ethics committees, published SOP guidance, meeting notices, committee registration statuses, and official process contacts. Civic Help Setu does NOT approve research, grant ethics clearance, certify committees, collect participant or confidential protocol data, process payments, or make legal determinations. Always verify live submission deadlines and regulatory requirements directly on the official institutional or DHR-NECRBHR/CDSCO portal.';

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'researchApproved',
  'studyApproved',
  'ethicsApprovalGranted',
  'ethicsClearanceCertificateId',
  'automaticApproval',
  'autoApproved',
  'officialCertification',
  'accreditationDecision',
  'paymentTransactionId',
  'paymentStatus',
  'upiPaymentLink',
  'processingFeePaid',
  'legalDetermination',
  'legalVerdict',
  'bindingRuling',
  'officialEndorsement',
]);

const FORBIDDEN_CLAIM_PATTERNS = Object.freeze([
  /\bstudy\s+approved\s+by\s+civic\s+help\s+setu\b/i,
  /\bauto[-\s]?approved\s+by\s+civic\s+help\s+setu\b/i,
  /\bethics\s+clearance\s+(?:issued|granted)\s+by\s+civic\s+help\s+setu\b/i,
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
 * Seals an immutable record with its deterministic SHA-256 contentHash and checksum,
 * unless checksumUnavailableReason explicitly documents why source checksum could not be fetched.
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

export function buildJurisdictionKey({ stateCode = '', district = '', institutionCode = '', campusCode = '' } = {}) {
  return [stateCode, district, institutionCode, campusCode]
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

  if (publishedAt && lastVerifiedDate && isValidIsoDateTime(publishedAt) && isValidIsoDateTime(lastVerifiedDate)) {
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
 * Verifies that campus/location jurisdiction aligns with the parent university/oversight authority.
 */
export function checkInstitutionBoundary({ location, authority } = {}) {
  if (!location || !authority) {
    return {
      withinBoundary: false,
      boundaryStatus: 'missing_link',
      reasons: ['Missing location or authority record; institutional boundary cannot be verified.'],
    };
  }

  const reasons = [];
  const scope = authority.jurisdictionScope || 'campus';
  const authState = slugPart(authority.stateCode || authority.state);
  const locState = slugPart(location.stateCode || location.state);

  if (scope !== 'national' && authState && locState && authState !== locState) {
    reasons.push(
      `State mismatch: authority "${authority.name}" operates in "${authority.stateCode || authority.state}", but campus "${location.campusOrUnitName}" is in "${location.stateCode || location.state}".`,
    );
  }

  const authDistrict = slugPart(authority.district);
  const locDistrict = slugPart(location.district);
  const allowsMultiDistrict = scope === 'affiliated_colleges' || scope === 'statewide' || scope === 'national';
  const coveredList = Array.isArray(authority.coveredCampuses)
    ? authority.coveredCampuses.map(slugPart)
    : [];

  if (
    !allowsMultiDistrict &&
    authDistrict &&
    locDistrict &&
    authDistrict !== locDistrict &&
    !coveredList.includes(slugPart(location.campusCode))
  ) {
    reasons.push(
      `Campus boundary mismatch: authority "${authority.name}" covers district "${authority.district}", not "${location.district}".`,
    );
  }

  return {
    withinBoundary: reasons.length === 0,
    boundaryStatus: reasons.length === 0 ? 'aligned' : 'boundary_mismatch',
    reasons,
  };
}

/**
 * Rejects out-of-scope approval, certification, payment, or legal determination claims anywhere in a payload.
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
  [ENTITY_TYPES.LOCATION]: ['id', 'campusCode', 'institutionName', 'campusOrUnitName', 'stateCode', 'district', 'authorityId'],
  [ENTITY_TYPES.COMMITTEE]: ['id', 'logicalSeriesId', 'committeeCode', 'committeeName', 'committeeType', 'authorityId', 'locationId', 'effectivePeriodId'],
  [ENTITY_TYPES.DOCUMENT]: ['id', 'logicalSeriesId', 'documentType', 'title', 'referenceNumber', 'authorityId', 'locationId', 'committeeId', 'effectivePeriodId'],
  [ENTITY_TYPES.STATUS]: ['id', 'logicalSeriesId', 'committeeId', 'authorityId', 'locationId', 'effectivePeriodId', 'processState', 'recognitionStatus'],
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: ['id', 'label', 'periodKind', 'effectiveFrom'],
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

  if (record.entityType === ENTITY_TYPES.COMMITTEE) {
    if (record.committeeType && !Object.values(COMMITTEE_TYPES).includes(record.committeeType)) {
      errors.push(`Invalid committeeType "${String(record.committeeType)}".`);
    }
    if (!Array.isArray(record.reviewScopes) || record.reviewScopes.length === 0) {
      errors.push('committee.reviewScopes must be a non-empty array.');
    } else {
      for (const scope of record.reviewScopes) {
        if (!Object.values(STUDY_REVIEW_SCOPES).includes(scope)) {
          errors.push(`Unsupported reviewScope "${String(scope)}".`);
        }
      }
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (record.documentType && !Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
      errors.push(`Unsupported documentType "${String(record.documentType)}".`);
    }
    if (record.meetingDate && !isValidIsoDateTime(record.meetingDate)) {
      errors.push(`Invalid meetingDate "${record.meetingDate}".`);
    }
    if (record.submissionCutoffDate && !isValidIsoDateTime(record.submissionCutoffDate)) {
      errors.push(`Invalid submissionCutoffDate "${record.submissionCutoffDate}".`);
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    if (!PROCESS_STATE_LIST.includes(record.processState)) {
      errors.push(
        `Invalid processState "${String(record.processState)}". Must be one of: ${PROCESS_STATE_LIST.join(', ')}.`,
      );
    }
    if (!Object.values(RECOGNITION_STATUSES).includes(record.recognitionStatus)) {
      errors.push(`Invalid recognitionStatus "${String(record.recognitionStatus)}".`);
    }
    if (!Array.isArray(record.supportingDocumentIds)) {
      errors.push('supportingDocumentIds must be an array.');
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
    if (!normalized.processState && rawRecord.status) {
      normalized.processState = rawRecord.status;
      delete normalized.status;
    }
    if (!normalized.recognitionStatus) {
      normalized.recognitionStatus = RECOGNITION_STATUSES.UNVERIFIED;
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

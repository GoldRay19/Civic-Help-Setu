/**
 * @file schemas.js
 * @description Reusable normalized schemas (v1.0.0) for municipal lake restoration
 * authorities, jurisdictions, programmes/facilities, documents, and statuses.
 * Tracks document versions, effective periods, source URLs, retrieval timestamps,
 * SHA-256 content hashes, jurisdiction matching, forward migration (0.9.0 -> 1.0.0),
 * deterministic version diffs, and strict out-of-scope guards (#5626).
 *
 * Out-of-scope guarantees:
 * - Civic Help Setu does NOT independently certify ecological recovery, decide
 *   legal rights, certify compliance, or submit official applications automatically.
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const OUT_OF_SCOPE_NOTICE =
  'Informational timeline only: Civic Help Setu does NOT independently certify ecological recovery, decide legal rights, certify compliance, or submit official applications automatically. Always verify live tenders, lab reports, and access notices on the issuing authority portal.';

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  JURISDICTION: 'jurisdiction',
  PROGRAMME: 'programme',
  DOCUMENT: 'document',
  STATUS: 'status',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  USER_OBSERVATION: 'user_observation',
});

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: Object.freeze({
    id: DATA_LAYERS.OFFICIAL,
    label: 'Authority-Published Record',
    shortLabel: 'Official',
    description:
      'Works contract, milestone certificate, water quality monitoring report, restoration notice, access restriction, or maintenance handover anchored to an official public portal.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Deterministically computed review age, timeline rollup, or version diff derived from official records. Never certifies ecological recovery or compliance.',
  }),
  [DATA_LAYERS.USER_OBSERVATION]: Object.freeze({
    id: DATA_LAYERS.USER_OBSERVATION,
    label: 'User-Submitted Observation (Unverified)',
    shortLabel: 'User Observation',
    description:
      'De-identified civic observation or correction note held separately for human editorial review; never alters authority-published records.',
  }),
});

export const AUTHORITY_KINDS = Object.freeze({
  MUNICIPAL_CORPORATION: 'municipal_corporation',
  LAKE_DEVELOPMENT_AUTHORITY: 'lake_development_authority',
  STATE_POLLUTION_CONTROL_BOARD: 'state_pollution_control_board',
  STATE_WETLAND_AUTHORITY: 'state_wetland_authority',
  PUBLIC_WORKS_AGENCY: 'public_works_agency',
});

export const AUTHORITY_KIND_LABELS = Object.freeze({
  [AUTHORITY_KINDS.MUNICIPAL_CORPORATION]: 'Municipal Corporation / Urban Local Body',
  [AUTHORITY_KINDS.LAKE_DEVELOPMENT_AUTHORITY]: 'Lake Development / Waterbody Authority',
  [AUTHORITY_KINDS.STATE_POLLUTION_CONTROL_BOARD]: 'State Pollution Control Board (SPCB)',
  [AUTHORITY_KINDS.STATE_WETLAND_AUTHORITY]: 'State Wetland Authority',
  [AUTHORITY_KINDS.PUBLIC_WORKS_AGENCY]: 'Public Works / Irrigation Agency',
});

export const JURISDICTION_SCOPE_LEVELS = Object.freeze({
  STATE: 'state',
  DISTRICT: 'district',
  MUNICIPAL: 'municipal',
  WARD_ZONE: 'ward_zone',
  BASIN: 'basin',
});

export const JURISDICTION_SCOPE_LABELS = Object.freeze({
  [JURISDICTION_SCOPE_LEVELS.STATE]: 'Statewide',
  [JURISDICTION_SCOPE_LEVELS.DISTRICT]: 'District',
  [JURISDICTION_SCOPE_LEVELS.MUNICIPAL]: 'Municipal / City',
  [JURISDICTION_SCOPE_LEVELS.WARD_ZONE]: 'Ward / Administrative Zone',
  [JURISDICTION_SCOPE_LEVELS.BASIN]: 'Watershed / Lake Basin',
});

export const FACILITY_KINDS = Object.freeze({
  MUNICIPAL_LAKE: 'municipal_lake',
  URBAN_WETLAND: 'urban_wetland',
  LAKE_REJUVENATION_PROGRAMME: 'lake_rejuvenation_programme',
});

export const FACILITY_KIND_LABELS = Object.freeze({
  [FACILITY_KINDS.MUNICIPAL_LAKE]: 'Municipal Lake',
  [FACILITY_KINDS.URBAN_WETLAND]: 'Urban Wetland / Buffer Lake',
  [FACILITY_KINDS.LAKE_REJUVENATION_PROGRAMME]: 'Lake Rejuvenation Programme',
});

export const DOCUMENT_TYPES = Object.freeze({
  WORKS_CONTRACT: 'works_contract',
  MILESTONE_CERTIFICATE: 'milestone_certificate',
  WATER_QUALITY_REPORT: 'water_quality_report',
  RESTORATION_NOTICE: 'restoration_notice',
  PUBLIC_ACCESS_NOTICE: 'public_access_notice',
  MAINTENANCE_HANDOVER: 'maintenance_handover',
  CORRIGENDUM: 'corrigendum',
  WITHDRAWAL_NOTICE: 'withdrawal_notice',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.WORKS_CONTRACT]: 'Works Contract',
  [DOCUMENT_TYPES.MILESTONE_CERTIFICATE]: 'Contract Milestone Record',
  [DOCUMENT_TYPES.WATER_QUALITY_REPORT]: 'Water Quality Report',
  [DOCUMENT_TYPES.RESTORATION_NOTICE]: 'Restoration Notice',
  [DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE]: 'Public Access Notice',
  [DOCUMENT_TYPES.MAINTENANCE_HANDOVER]: 'Maintenance Handover Document',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Corrigendum / Amendment',
  [DOCUMENT_TYPES.WITHDRAWAL_NOTICE]: 'Withdrawal / Suspension Notice',
});

export const STATUS_DOMAINS = Object.freeze({
  CONTRACT_MILESTONE: 'contract_milestone',
  WATER_QUALITY_DISCLOSURE: 'water_quality_disclosure',
  PUBLIC_ACCESS: 'public_access',
  MAINTENANCE_HANDOVER: 'maintenance_handover',
});

export const STATUS_DOMAIN_LABELS = Object.freeze({
  [STATUS_DOMAINS.CONTRACT_MILESTONE]: 'Contract Milestone Status',
  [STATUS_DOMAINS.WATER_QUALITY_DISCLOSURE]: 'Published Water Quality Disclosure',
  [STATUS_DOMAINS.PUBLIC_ACCESS]: 'Public Access Status',
  [STATUS_DOMAINS.MAINTENANCE_HANDOVER]: 'Maintenance Handover Status',
});

export const ACCESS_STATES = Object.freeze({
  OPEN: 'open',
  RESTRICTED: 'restricted',
  CLOSED: 'closed',
  SEASONAL_BUFFER: 'seasonal_buffer',
  UNVERIFIED: 'unverified',
});

export const ACCESS_STATE_META = Object.freeze({
  [ACCESS_STATES.OPEN]: Object.freeze({
    id: ACCESS_STATES.OPEN,
    label: 'Open (Per Official Access Notice)',
    shortLabel: 'Open Access',
    description: 'Walkways or designated zones reported open during the stated effective period.',
  }),
  [ACCESS_STATES.RESTRICTED]: Object.freeze({
    id: ACCESS_STATES.RESTRICTED,
    label: 'Partially Restricted',
    shortLabel: 'Restricted',
    description: 'Specific banks, inlets, or buffer zones restricted during restoration or ecological works.',
  }),
  [ACCESS_STATES.CLOSED]: Object.freeze({
    id: ACCESS_STATES.CLOSED,
    label: 'Closed to Public Entry',
    shortLabel: 'Closed',
    description: 'Public access suspended under an official notice for the specified effective period.',
  }),
  [ACCESS_STATES.SEASONAL_BUFFER]: Object.freeze({
    id: ACCESS_STATES.SEASONAL_BUFFER,
    label: 'Seasonal / Ecological Buffer Restriction',
    shortLabel: 'Seasonal Buffer',
    description: 'Access limited during monsoon overflow, desilting, or nesting buffer periods.',
  }),
  [ACCESS_STATES.UNVERIFIED]: Object.freeze({
    id: ACCESS_STATES.UNVERIFIED,
    label: 'Unverified / Pending Official Notice',
    shortLabel: 'Unverified',
    description: 'No current verified access notice is available; confirm directly with the municipal body.',
  }),
});

export const MILESTONE_STATES = Object.freeze({
  TENDERED: 'tendered',
  WORK_ORDER_ISSUED: 'work_order_issued',
  IN_PROGRESS: 'in_progress',
  COMPLETED_REPORTED: 'completed_reported',
  HANDOVER_PENDING: 'handover_pending',
  HANDED_OVER: 'handed_over',
  PAUSED: 'paused',
  UNVERIFIED: 'unverified',
});

export const MILESTONE_STATE_LABELS = Object.freeze({
  [MILESTONE_STATES.TENDERED]: 'Tender Published',
  [MILESTONE_STATES.WORK_ORDER_ISSUED]: 'Work Order Issued',
  [MILESTONE_STATES.IN_PROGRESS]: 'Works In Progress',
  [MILESTONE_STATES.COMPLETED_REPORTED]: 'Reported Complete (Not Certified by Platform)',
  [MILESTONE_STATES.HANDOVER_PENDING]: 'Handover Pending',
  [MILESTONE_STATES.HANDED_OVER]: 'Maintenance Handed Over (Per Document)',
  [MILESTONE_STATES.PAUSED]: 'Works Paused / Deferred',
  [MILESTONE_STATES.UNVERIFIED]: 'Unverified Milestone Status',
});

export const HEALTH_STATES = Object.freeze({
  HEALTHY: 'healthy',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  UNAVAILABLE: 'unavailable',
  CONFLICTING: 'conflicting',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const HEALTH_STATE_LABELS = Object.freeze({
  [HEALTH_STATES.HEALTHY]: 'Current (Reviewed <= 60d)',
  [HEALTH_STATES.REVIEW_DUE_SOON]: 'Review Due Soon (61-90d)',
  [HEALTH_STATES.STALE]: 'Stale (> 90d or Expired Active Notice)',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Records',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Provenance / Source Data',
});

export const REVIEW_CATEGORIES = Object.freeze({
  CONFLICT: 'conflict',
  SENSITIVE_CONTENT: 'sensitive_content',
  LEGAL_AMBIGUITY: 'legal_ambiguity',
  STALE_RECORD: 'stale_record',
  UNAVAILABLE_SOURCE: 'unavailable_source',
  USER_OBSERVATION: 'user_observation',
});

export const REVIEW_CATEGORY_LABELS = Object.freeze({
  [REVIEW_CATEGORIES.CONFLICT]: 'Official Record Conflict',
  [REVIEW_CATEGORIES.SENSITIVE_CONTENT]: 'Sensitive Content Hold',
  [REVIEW_CATEGORIES.LEGAL_AMBIGUITY]: 'Legal Ambiguity Review',
  [REVIEW_CATEGORIES.STALE_RECORD]: 'Stale Record Check',
  [REVIEW_CATEGORIES.UNAVAILABLE_SOURCE]: 'Unavailable Source Follow-up',
  [REVIEW_CATEGORIES.USER_OBSERVATION]: 'User-Submitted Observation',
});

export const REVIEW_STATUSES = Object.freeze({
  QUEUED: 'queued',
  UNDER_REVIEW: 'under_review',
  NEEDS_OFFICIAL_SOURCE: 'needs_official_source',
  CONFLICT_UNRESOLVED: 'conflict_unresolved',
  HELD_SENSITIVE: 'held_sensitive',
  LEGAL_REVIEW_REQUIRED: 'legal_review_required',
  VERIFIED_FOR_UPDATE: 'verified_for_update',
  RESOLVED_BY_CORRIGENDUM: 'resolved_by_corrigendum',
  REJECTED: 'rejected',
});

export const WATER_QUALITY_PARAMETERS = Object.freeze({
  ph: Object.freeze({ code: 'ph', label: 'pH', unit: 'unitless', min: 0, max: 14 }),
  dissolved_oxygen: Object.freeze({
    code: 'dissolved_oxygen',
    label: 'Dissolved Oxygen (DO)',
    unit: 'mg/L',
    min: 0,
    max: 30,
  }),
  bod: Object.freeze({ code: 'bod', label: 'BOD (5-day, 20°C)', unit: 'mg/L', min: 0, max: 5000 }),
  cod: Object.freeze({ code: 'cod', label: 'COD', unit: 'mg/L', min: 0, max: 10000 }),
  turbidity: Object.freeze({ code: 'turbidity', label: 'Turbidity', unit: 'NTU', min: 0, max: 5000 }),
  conductivity: Object.freeze({
    code: 'conductivity',
    label: 'Electrical Conductivity',
    unit: 'µS/cm',
    min: 0,
    max: 100000,
  }),
  fecal_coliform: Object.freeze({
    code: 'fecal_coliform',
    label: 'Fecal Coliform',
    unit: 'MPN/100mL',
    min: 0,
    max: 100000000,
  }),
  total_suspended_solids: Object.freeze({
    code: 'total_suspended_solids',
    label: 'Total Suspended Solids (TSS)',
    unit: 'mg/L',
    min: 0,
    max: 50000,
  }),
});

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'ecologicalRecoveryCertified',
  'recoveryCertified',
  'safeForSwimmingCertified',
  'potableWaterCertified',
  'legallyCompliant',
  'complianceCertified',
  'legalRightDecided',
  'rightsAdjudicated',
  'autoSubmitted',
  'officialApplicationSubmitted',
  'approvedByPlatform',
  'platformCertification',
]);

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

function rotr(value, bits) {
  return (value >>> bits) | (value << (32 - bits));
}

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const encoded = unescape(encodeURIComponent(str));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    bytes[i] = encoded.charCodeAt(i);
  }
  return bytes;
}

/**
 * Pure-JavaScript synchronous SHA-256 hex digest (FIPS 180-4) so checksums are
 * deterministic across Node, Vitest/jsdom, SSR, and browser environments.
 */
export function sha256Hex(input) {
  const bytes = utf8Bytes(String(input ?? ''));
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(padLen - 8, highBits, false);
  view.setUint32(padLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Strict calendar date validation (YYYY-MM-DD); rejects impossible dates such as 2026-02-30.
 */
export function isValidIsoDate(value) {
  if (!isNonEmptyString(value)) return false;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Accepts ISO YYYY-MM-DD or full ISO-8601 UTC/offset timestamps with valid calendar dates.
 */
export function isValidIsoDateTime(value) {
  if (!isNonEmptyString(value)) return false;
  const trimmed = value.trim();
  if (isValidIsoDate(trimmed)) return true;
  const match = trimmed.match(
    /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/,
  );
  if (!match || !isValidIsoDate(match[1])) return false;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  const second = Number(match[4]);
  if (hour > 23 || minute > 59 || second > 59) return false;
  return Number.isFinite(Date.parse(trimmed));
}

export function parseTimestampMs(value) {
  if (!isValidIsoDateTime(value)) return Number.NaN;
  const trimmed = value.trim();
  if (trimmed.length === 10) return Date.parse(`${trimmed}T00:00:00.000Z`);
  return Date.parse(trimmed);
}

export function isValidSemver(value) {
  return typeof value === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value.trim());
}

/**
 * Compares two strict semver strings (MAJOR.MINOR.PATCH). Returns -1, 0, or 1.
 */
export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) {
    throw new Error(`Invalid semver comparison: "${a}" vs "${b}".`);
  }
  const pa = a.trim().split('.').map(Number);
  const pb = b.trim().split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

/**
 * Compares two versioned records by provenance.documentVersion, returning structured ordering.
 */
export function compareRecordVersions(recordA, recordB) {
  const versionA = recordA?.provenance?.documentVersion || '';
  const versionB = recordB?.provenance?.documentVersion || '';
  if (!isValidSemver(versionA) || !isValidSemver(versionB)) {
    return {
      comparable: false,
      order: 0,
      relation: 'uncomparable_version',
      versionA,
      versionB,
    };
  }
  const order = compareSemver(versionA, versionB);
  const relation = order === 0 ? 'equal' : order < 0 ? 'older' : 'newer';
  return {
    comparable: true,
    order,
    relation,
    versionA,
    versionB,
  };
}

export function canonicalSerialize(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerialize(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalSerialize(value[key])}`).join(',')}}`;
}

export function computeContentHash(record) {
  const clone = { ...record };
  delete clone.archivedHistory;
  delete clone.supersededBy;
  if (clone.provenance && typeof clone.provenance === 'object') {
    const provClone = { ...clone.provenance };
    delete provClone.contentHash;
    delete provClone.previousContentHash;
    delete provClone.checksum;
    delete provClone.supersededBy;
    clone.provenance = provClone;
  }
  return `sha256:${sha256Hex(canonicalSerialize(clone))}`;
}

export function normalizeEffectivePeriod(input = {}) {
  const startDate = typeof input.startDate === 'string' ? input.startDate.trim() : '';
  const endDate = typeof input.endDate === 'string' ? input.endDate.trim() : '';
  const periodKind = isNonEmptyString(input.periodKind) ? input.periodKind.trim() : 'notice_window';
  const isOngoing = Boolean(input.isOngoing && !endDate);
  const label = isNonEmptyString(input.label)
    ? input.label.trim()
    : startDate
      ? endDate
        ? `${startDate} to ${endDate}`
        : `${startDate} onwards`
      : 'Period not published';
  return {
    startDate,
    endDate,
    periodKind,
    isOngoing,
    label,
  };
}

export function validateEffectivePeriod(period, { requireStart = false } = {}) {
  const errors = [];
  if (!period || typeof period !== 'object') {
    return requireStart ? ['Effective period is required.'] : [];
  }
  if (requireStart && !isNonEmptyString(period.startDate)) {
    errors.push('Effective period startDate is required.');
  }
  if (isNonEmptyString(period.startDate) && !isValidIsoDate(period.startDate)) {
    errors.push(`Invalid effectivePeriod.startDate: "${period.startDate}".`);
  }
  if (isNonEmptyString(period.endDate) && !isValidIsoDate(period.endDate)) {
    errors.push(`Invalid effectivePeriod.endDate: "${period.endDate}".`);
  }
  if (
    isValidIsoDate(period.startDate) &&
    isValidIsoDate(period.endDate) &&
    parseTimestampMs(period.endDate) < parseTimestampMs(period.startDate)
  ) {
    errors.push('effectivePeriod.endDate cannot precede effectivePeriod.startDate.');
  }
  return errors;
}

export function createProvenance(raw = {}) {
  const retrievalStatus = isNonEmptyString(raw.retrievalStatus)
    ? raw.retrievalStatus.trim()
    : 'verified';
  const checksum = isNonEmptyString(raw.checksum) ? raw.checksum.trim() : '';
  const checksumUnavailableReason = isNonEmptyString(raw.checksumUnavailableReason)
    ? raw.checksumUnavailableReason.trim()
    : '';
  return {
    sourceName: isNonEmptyString(raw.sourceName) ? raw.sourceName.trim() : '',
    sourceUrl: isNonEmptyString(raw.sourceUrl) ? raw.sourceUrl.trim() : '',
    referenceNumber: isNonEmptyString(raw.referenceNumber) ? raw.referenceNumber.trim() : '',
    publishedAt: isNonEmptyString(raw.publishedAt) ? raw.publishedAt.trim() : '',
    retrievedAt: isNonEmptyString(raw.retrievedAt) ? raw.retrievedAt.trim() : '',
    reviewDate: isNonEmptyString(raw.reviewDate || raw.lastVerifiedDate)
      ? (raw.reviewDate || raw.lastVerifiedDate).trim()
      : '',
    documentVersion: isNonEmptyString(raw.documentVersion) ? raw.documentVersion.trim() : '',
    retrievalStatus,
    availabilityNote: isNonEmptyString(raw.availabilityNote) ? raw.availabilityNote.trim() : '',
    checksum,
    checksumUnavailableReason,
    contentHash: isNonEmptyString(raw.contentHash) ? raw.contentHash.trim() : '',
    previousContentHash: isNonEmptyString(raw.previousContentHash)
      ? raw.previousContentHash.trim()
      : '',
    supersedesRecordId: isNonEmptyString(raw.supersedesRecordId)
      ? raw.supersedesRecordId.trim()
      : '',
    supersededBy: isNonEmptyString(raw.supersededBy) ? raw.supersededBy.trim() : '',
  };
}

/**
 * Stamps deterministic SHA-256 contentHash (and checksum if available and not explicitly unavailable).
 */
export function sealRecord(record) {
  const cloned = {
    ...record,
    provenance: createProvenance(record.provenance),
  };
  const contentHash = computeContentHash(cloned);
  const isUnavailable =
    cloned.provenance.retrievalStatus === 'unavailable' ||
    cloned.provenance.retrievalStatus === 'withdrawn';
  const checksum =
    cloned.provenance.checksum ||
    (isUnavailable || !cloned.provenance.sourceUrl ? '' : contentHash);
  const checksumUnavailableReason =
    !checksum && !cloned.provenance.checksumUnavailableReason
      ? isUnavailable
        ? 'Upstream source endpoint unavailable; checksum could not be verified.'
        : 'Source URL missing; checksum unavailable.'
      : cloned.provenance.checksumUnavailableReason;
  return {
    ...cloned,
    provenance: {
      ...cloned.provenance,
      contentHash,
      checksum,
      checksumUnavailableReason,
    },
  };
}

/**
 * Blocks forbidden out-of-scope claims anywhere inside a payload (no ecological recovery
 * certification, compliance certification, legal right determination, or auto-filing).
 */
export function assertNoForbiddenOutOfScopeClaims(value, path = 'root') {
  const found = [];
  function walk(node, currentPath, depth) {
    if (!node || typeof node !== 'object' || depth > 8) return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${currentPath}[${idx}]`, depth + 1));
      return;
    }
    for (const [key, entry] of Object.entries(node)) {
      if (FORBIDDEN_OUT_OF_SCOPE_KEYS.includes(key) && entry !== false && entry !== null) {
        found.push(`${currentPath}.${key}`);
      }
      if (key === 'doesNotCertifyEcologicalRecovery' && entry === false) {
        found.push(`${currentPath}.${key} (must remain true)`);
      }
      if (key === 'doesNotCertifyRecovery' && entry === false) {
        found.push(`${currentPath}.${key} (must remain true)`);
      }
      walk(entry, `${currentPath}.${key}`, depth + 1);
    }
  }
  walk(value, path, 0);
  return found;
}

/**
 * Matches whether an authority's jurisdiction covers a target lake/document jurisdiction.
 * Supports state, district, municipal, ward/zone, and basin scoping cleanly.
 */
export function matchJurisdictionScope(authorityJurisdiction, targetJurisdiction) {
  if (!authorityJurisdiction || !targetJurisdiction) {
    return {
      matches: false,
      matchLevel: 'none',
      reason: 'Authority or target jurisdiction record is missing.',
    };
  }
  const authState = (authorityJurisdiction.stateCode || '').trim().toUpperCase();
  const targetState = (targetJurisdiction.stateCode || '').trim().toUpperCase();
  if (!authState || !targetState) {
    return {
      matches: false,
      matchLevel: 'none',
      reason: 'State code missing in jurisdiction matching.',
    };
  }
  if (authState !== targetState) {
    return {
      matches: false,
      matchLevel: 'state_mismatch',
      reason: `State mismatch: authority covers "${authState}", target is in "${targetState}".`,
    };
  }

  const scope = authorityJurisdiction.scopeLevel || JURISDICTION_SCOPE_LEVELS.MUNICIPAL;
  if (scope === JURISDICTION_SCOPE_LEVELS.STATE) {
    return {
      matches: true,
      matchLevel: 'state',
      reason: `Statewide jurisdiction covers all lakes in ${authState}.`,
    };
  }

  const authDistrict = (authorityJurisdiction.district || '').trim().toLowerCase();
  const targetDistrict = (targetJurisdiction.district || '').trim().toLowerCase();
  if (scope === JURISDICTION_SCOPE_LEVELS.DISTRICT) {
    if (!authDistrict || authDistrict !== targetDistrict) {
      return {
        matches: false,
        matchLevel: 'district_mismatch',
        reason: `District mismatch: authority covers "${authorityJurisdiction.district}", target is in "${targetJurisdiction.district}".`,
      };
    }
    return {
      matches: true,
      matchLevel: 'district',
      reason: `District jurisdiction matches ${targetJurisdiction.district}, ${authState}.`,
    };
  }

  if (scope === JURISDICTION_SCOPE_LEVELS.BASIN) {
    const authBasin = (authorityJurisdiction.basinName || '').trim().toLowerCase();
    const targetBasin = (targetJurisdiction.basinName || '').trim().toLowerCase();
    if (!authBasin || authBasin !== targetBasin) {
      return {
        matches: false,
        matchLevel: 'basin_mismatch',
        reason: `Basin mismatch: authority covers "${authorityJurisdiction.basinName}", target basin is "${targetJurisdiction.basinName}".`,
      };
    }
    return {
      matches: true,
      matchLevel: 'basin',
      reason: `Watershed/basin jurisdiction matches ${targetJurisdiction.basinName}.`,
    };
  }

  const authMuni = (authorityJurisdiction.municipality || '').trim().toLowerCase();
  const targetMuni = (targetJurisdiction.municipality || '').trim().toLowerCase();
  if (!authMuni || authMuni !== targetMuni) {
    return {
      matches: false,
      matchLevel: 'municipality_mismatch',
      reason: `Municipality mismatch: authority covers "${authorityJurisdiction.municipality}", target is "${targetJurisdiction.municipality}".`,
    };
  }

  if (scope === JURISDICTION_SCOPE_LEVELS.WARD_ZONE) {
    const authWard = (authorityJurisdiction.wardOrZone || '').trim().toLowerCase();
    const targetWard = (targetJurisdiction.wardOrZone || '').trim().toLowerCase();
    if (!authWard || authWard !== targetWard) {
      return {
        matches: false,
        matchLevel: 'ward_mismatch',
        reason: `Ward/zone mismatch: authority covers "${authorityJurisdiction.wardOrZone}", target is "${targetJurisdiction.wardOrZone}".`,
      };
    }
    return {
      matches: true,
      matchLevel: 'ward_zone',
      reason: `Ward/zone jurisdiction matches ${targetJurisdiction.wardOrZone} (${targetJurisdiction.municipality}).`,
    };
  }

  return {
    matches: true,
    matchLevel: 'municipal',
    reason: `Municipal jurisdiction matches ${targetJurisdiction.municipality}, ${authState}.`,
  };
}

/**
 * Forward migration from legacy schema v0.9.0 flat records to v1.0.0 normalized entities
 * without fabricating missing dates, sample dates, or URLs.
 */
export function migrateRecordToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    throw new Error('Record to migrate must be a plain object.');
  }
  const fromVersion = isNonEmptyString(rawRecord.schemaVersion)
    ? rawRecord.schemaVersion.trim()
    : '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(fromVersion)) {
    throw new Error(`Unsupported schemaVersion "${fromVersion}".`);
  }

  if (fromVersion === SCHEMA_VERSION) {
    return {
      migrated: false,
      fromVersion,
      toVersion: SCHEMA_VERSION,
      record: {
        ...rawRecord,
        schemaVersion: SCHEMA_VERSION,
        dataLayer: rawRecord.dataLayer || DATA_LAYERS.OFFICIAL,
        provenance: createProvenance(rawRecord.provenance),
        effectivePeriod: rawRecord.effectivePeriod
          ? normalizeEffectivePeriod(rawRecord.effectivePeriod)
          : undefined,
      },
    };
  }

  const migratedRecord = {
    ...rawRecord,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: fromVersion,
    dataLayer:
      rawRecord.dataLayer ||
      (rawRecord.layer === 'community' ? DATA_LAYERS.USER_OBSERVATION : DATA_LAYERS.OFFICIAL),
    logicalSeriesId: rawRecord.logicalSeriesId || rawRecord.seriesId || rawRecord.id,
    provenance: createProvenance(
      rawRecord.provenance || {
        sourceName: rawRecord.sourceName,
        sourceUrl: rawRecord.sourceUrl,
        referenceNumber: rawRecord.referenceNumber,
        publishedAt: rawRecord.publishedAt,
        retrievedAt: rawRecord.retrievedAt,
        reviewDate: rawRecord.reviewDate || rawRecord.lastVerifiedDate,
        documentVersion: rawRecord.documentVersion || '1.0.0',
        retrievalStatus: rawRecord.retrievalStatus || 'verified',
      },
    ),
  };

  if (rawRecord.effectivePeriod || rawRecord.effectiveFrom || rawRecord.effectiveTo) {
    migratedRecord.effectivePeriod = normalizeEffectivePeriod(
      rawRecord.effectivePeriod || {
        startDate: rawRecord.effectiveFrom || '',
        endDate: rawRecord.effectiveTo || '',
        periodKind: rawRecord.periodKind || 'notice_window',
      },
    );
  }

  delete migratedRecord.layer;
  delete migratedRecord.sourceName;
  delete migratedRecord.sourceUrl;
  delete migratedRecord.publishedAt;
  delete migratedRecord.retrievedAt;
  delete migratedRecord.lastVerifiedDate;
  delete migratedRecord.effectiveFrom;
  delete migratedRecord.effectiveTo;

  return {
    migrated: true,
    fromVersion,
    toVersion: SCHEMA_VERSION,
    record: migratedRecord,
  };
}

function flattenForDiff(obj, prefix = '', out = {}) {
  if (!obj || typeof obj !== 'object') return out;
  const ignore = new Set([
    'archivedHistory',
    'supersededBy',
    'contentHash',
    'previousContentHash',
    'checksum',
  ]);
  for (const [key, val] of Object.entries(obj)) {
    if (ignore.has(key)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      flattenForDiff(val, path, out);
    } else if (Array.isArray(val) && key === 'parameters') {
      for (const param of val) {
        if (param && param.code) {
          out[`${path}.${param.code}`] = `${param.value} ${param.unit || ''}`.trim();
        }
      }
    } else {
      out[path] = val;
    }
  }
  return out;
}

/**
 * Computes deterministic field-level differences between two versions of the same record series.
 */
export function diffRecordVersions(older, newer) {
  const versionOrder = compareRecordVersions(older, newer);
  const flatOld = flattenForDiff(older);
  const flatNew = flattenForDiff(newer);
  const allKeys = Array.from(new Set([...Object.keys(flatOld), ...Object.keys(flatNew)])).sort();
  const changes = [];
  for (const field of allKeys) {
    const before = flatOld[field];
    const after = flatNew[field];
    if (canonicalSerialize(before) !== canonicalSerialize(after)) {
      changes.push({
        field,
        before: before === undefined ? null : before,
        after: after === undefined ? null : after,
      });
    }
  }
  return {
    logicalSeriesId: newer?.logicalSeriesId || older?.logicalSeriesId || '',
    fromVersion: older?.provenance?.documentVersion || 'unknown',
    toVersion: newer?.provenance?.documentVersion || 'unknown',
    versionOrder,
    changeCount: changes.length,
    changes,
  };
}

/**
 * Validates a normalized v1.0.0 entity for schema completeness, date validity,
 * effective period integrity, water quality metadata, and out-of-scope guards.
 */
export function validateNormalizedEntity(record, context = {}) {
  const errors = [];
  const warnings = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Entity must be a plain object.'], warnings };
  }

  const outOfScopeViolations = assertNoForbiddenOutOfScopeClaims(record);
  if (outOfScopeViolations.length > 0) {
    errors.push(`Forbidden out-of-scope claim(s): ${outOfScopeViolations.join(', ')}.`);
  }

  if (record.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`Expected schemaVersion "${SCHEMA_VERSION}", got "${record.schemaVersion}".`);
  }
  if (!Object.values(ENTITY_TYPES).includes(record.entityType)) {
    errors.push(`Unknown entityType "${record.entityType}".`);
  }
  if (!isNonEmptyString(record.id)) {
    errors.push('Entity id is required.');
  }
  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${record.dataLayer}".`);
  }

  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('provenance object is required.');
  } else {
    if (isNonEmptyString(prov.sourceUrl) && !safeHttpUrl(prov.sourceUrl)) {
      errors.push(`Invalid or unsafe sourceUrl: "${prov.sourceUrl}".`);
    }
    if (isNonEmptyString(prov.documentVersion) && !isValidSemver(prov.documentVersion)) {
      errors.push(`Invalid semver documentVersion: "${prov.documentVersion}".`);
    }
    if (isNonEmptyString(prov.publishedAt) && !isValidIsoDateTime(prov.publishedAt)) {
      errors.push(`Invalid provenance.publishedAt: "${prov.publishedAt}".`);
    }
    if (isNonEmptyString(prov.retrievedAt) && !isValidIsoDateTime(prov.retrievedAt)) {
      errors.push(`Invalid provenance.retrievedAt: "${prov.retrievedAt}".`);
    }
    if (isNonEmptyString(prov.reviewDate) && !isValidIsoDate(prov.reviewDate)) {
      errors.push(`Invalid provenance.reviewDate: "${prov.reviewDate}".`);
    }
    if (
      isValidIsoDateTime(prov.publishedAt) &&
      isValidIsoDateTime(prov.retrievedAt) &&
      parseTimestampMs(prov.retrievedAt) < parseTimestampMs(prov.publishedAt)
    ) {
      errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
    }
    if (
      isValidIsoDateTime(prov.publishedAt) &&
      isValidIsoDate(prov.reviewDate) &&
      parseTimestampMs(`${prov.reviewDate}T23:59:59Z`) < parseTimestampMs(prov.publishedAt)
    ) {
      errors.push('provenance.reviewDate cannot precede provenance.publishedAt.');
    }
    if (
      isNonEmptyString(prov.checksum) &&
      !/^sha256:[a-f0-9]{64}$/i.test(prov.checksum)
    ) {
      errors.push('provenance.checksum must be formatted as sha256:<64 hex chars>.');
    }
    if (!isNonEmptyString(prov.sourceUrl) || !isNonEmptyString(prov.reviewDate)) {
      warnings.push('Missing sourceUrl or reviewDate; record will be flagged missing_provenance.');
    }
  }

  const byId = context.byId || null;

  if (record.entityType === ENTITY_TYPES.JURISDICTION) {
    if (!isNonEmptyString(record.stateCode)) errors.push('jurisdiction.stateCode is required.');
    if (!isNonEmptyString(record.stateName)) errors.push('jurisdiction.stateName is required.');
    if (!isNonEmptyString(record.jurisdictionKey)) {
      errors.push('jurisdiction.jurisdictionKey is required.');
    }
    if (!Object.values(JURISDICTION_SCOPE_LEVELS).includes(record.scopeLevel)) {
      errors.push(`Invalid jurisdiction.scopeLevel "${record.scopeLevel}".`);
    }
  }

  if (record.entityType === ENTITY_TYPES.AUTHORITY) {
    if (!isNonEmptyString(record.name)) errors.push('authority.name is required.');
    if (!Object.values(AUTHORITY_KINDS).includes(record.authorityKind)) {
      errors.push(`Invalid authority.authorityKind "${record.authorityKind}".`);
    }
    if (!isNonEmptyString(record.jurisdictionId)) {
      errors.push('authority.jurisdictionId is required.');
    } else if (byId && !byId.has(record.jurisdictionId)) {
      errors.push(`Broken reference: jurisdictionId "${record.jurisdictionId}" not found.`);
    }
    if (isNonEmptyString(record.officialPortalUrl) && !safeHttpUrl(record.officialPortalUrl)) {
      errors.push(`Invalid authority.officialPortalUrl: "${record.officialPortalUrl}".`);
    }
  }

  if (record.entityType === ENTITY_TYPES.PROGRAMME) {
    if (!isNonEmptyString(record.facilityCode)) errors.push('programme.facilityCode is required.');
    if (!isNonEmptyString(record.name)) errors.push('programme.name is required.');
    if (!Object.values(FACILITY_KINDS).includes(record.facilityKind)) {
      errors.push(`Invalid programme.facilityKind "${record.facilityKind}".`);
    }
    if (!isNonEmptyString(record.authorityId)) {
      errors.push('programme.authorityId is required.');
    } else if (byId && !byId.has(record.authorityId)) {
      errors.push(`Broken reference: authorityId "${record.authorityId}" not found.`);
    }
    if (!isNonEmptyString(record.jurisdictionId)) {
      errors.push('programme.jurisdictionId is required.');
    } else if (byId && !byId.has(record.jurisdictionId)) {
      errors.push(`Broken reference: jurisdictionId "${record.jurisdictionId}" not found.`);
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (!Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
      errors.push(`Invalid document.documentType "${record.documentType}".`);
    }
    if (!isNonEmptyString(record.title)) errors.push('document.title is required.');
    if (!isNonEmptyString(record.logicalSeriesId)) {
      errors.push('document.logicalSeriesId is required.');
    }
    for (const fk of ['authorityId', 'programmeId', 'jurisdictionId']) {
      if (!isNonEmptyString(record[fk])) {
        errors.push(`document.${fk} is required.`);
      } else if (byId && !byId.has(record[fk])) {
        errors.push(`Broken reference: document.${fk} "${record[fk]}" not found.`);
      }
    }

    const requireEffectiveStart =
      record.documentType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE ||
      record.documentType === DOCUMENT_TYPES.RESTORATION_NOTICE;
    errors.push(...validateEffectivePeriod(record.effectivePeriod, { requireStart: requireEffectiveStart }));

    if (record.documentType === DOCUMENT_TYPES.WATER_QUALITY_REPORT) {
      const wq = record.waterQuality;
      if (!wq || typeof wq !== 'object') {
        errors.push('water_quality_report requires waterQuality metadata.');
      } else {
        if (!isValidIsoDate(wq.sampleDate)) {
          errors.push('water_quality_report requires a valid waterQuality.sampleDate.');
        }
        if (isNonEmptyString(wq.sampleWindowEnd) && !isValidIsoDate(wq.sampleWindowEnd)) {
          errors.push(`Invalid waterQuality.sampleWindowEnd: "${wq.sampleWindowEnd}".`);
        }
        if (
          isValidIsoDate(wq.sampleDate) &&
          isValidIsoDate(wq.sampleWindowEnd) &&
          parseTimestampMs(wq.sampleWindowEnd) < parseTimestampMs(wq.sampleDate)
        ) {
          errors.push('waterQuality.sampleWindowEnd cannot precede sampleDate.');
        }
        if (!isNonEmptyString(wq.samplingPointLabel)) {
          errors.push('waterQuality.samplingPointLabel is required.');
        }
        if (!Array.isArray(wq.parameters) || wq.parameters.length === 0) {
          errors.push('waterQuality.parameters must include at least one measurement.');
        } else {
          for (const param of wq.parameters) {
            const spec = WATER_QUALITY_PARAMETERS[param?.code];
            if (!spec) {
              errors.push(`Unknown water quality parameter code "${param?.code}".`);
              continue;
            }
            if (typeof param.value !== 'number' || !Number.isFinite(param.value)) {
              errors.push(`Water quality parameter "${param.code}" requires a finite numeric value.`);
            } else if (param.value < spec.min || param.value > spec.max) {
              errors.push(
                `Water quality parameter "${param.code}" value ${param.value} is outside bounds [${spec.min}, ${spec.max}].`,
              );
            }
            if (!isNonEmptyString(param.unit)) {
              errors.push(`Water quality parameter "${param.code}" requires unit.`);
            }
          }
        }
      }
    }

    if (record.documentType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE) {
      if (!record.accessDetails || !Object.values(ACCESS_STATES).includes(record.accessDetails.accessState)) {
        errors.push('public_access_notice requires a valid accessDetails.accessState.');
      }
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    if (!Object.values(STATUS_DOMAINS).includes(record.statusDomain)) {
      errors.push(`Invalid status.statusDomain "${record.statusDomain}".`);
    }
    if (!isNonEmptyString(record.statusCode)) errors.push('status.statusCode is required.');
    if (!isNonEmptyString(record.label)) errors.push('status.label is required.');
    if (!isNonEmptyString(record.logicalSeriesId)) errors.push('status.logicalSeriesId is required.');
    for (const fk of ['authorityId', 'programmeId', 'jurisdictionId']) {
      if (!isNonEmptyString(record[fk])) {
        errors.push(`status.${fk} is required.`);
      } else if (byId && !byId.has(record[fk])) {
        errors.push(`Broken reference: status.${fk} "${record[fk]}" not found.`);
      }
    }
    errors.push(...validateEffectivePeriod(record.effectivePeriod, { requireStart: false }));
    if (Array.isArray(record.supportingDocumentIds) && byId) {
      for (const docId of record.supportingDocumentIds) {
        if (!byId.has(docId)) {
          errors.push(`Broken reference: supportingDocumentId "${docId}" not found.`);
        }
      }
    }
  }

  if (byId && record.authorityId && record.jurisdictionId) {
    const authority = byId.get(record.authorityId);
    const targetJurisdiction = byId.get(record.jurisdictionId);
    const authorityJurisdiction = authority?.jurisdictionId
      ? byId.get(authority.jurisdictionId)
      : null;
    if (authorityJurisdiction && targetJurisdiction) {
      const check = matchJurisdictionScope(authorityJurisdiction, targetJurisdiction);
      if (!check.matches) {
        errors.push(`Jurisdiction mismatch: ${check.reason}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

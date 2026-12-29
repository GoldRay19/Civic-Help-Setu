/**
 * @file schemas.js
 * @description Normalized data models (v1.0.0), provenance/checksum contracts,
 * distinct equipment states (installed, operational, under_maintenance, unverified),
 * effective period and date validity helpers, schema migration (0.9.0 -> 1.0.0),
 * and out-of-scope guards for the District Public Health Facility Equipment
 * Availability and Maintenance Disclosure Portal (#5609).
 *
 * Out-of-scope guarantees:
 * - Civic transparency directory only; never grants automatic approvals,
 *   accreditation/certification, payment processing, or legal determinations.
 * - Never stores or exposes patient data or personal health information (PHI).
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  LOCATION: 'location',
  EQUIPMENT: 'equipment',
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
    label: 'Official Record',
    shortLabel: 'Official',
    description:
      'Published facility disclosure, maintenance notice, or procurement record anchored to an official .gov.in / .nic.in source with explicit verification date.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Deterministically computed readiness, freshness, or linkage indicator derived from official records. Never treated as an official facility certification.',
  }),
  [DATA_LAYERS.PUBLIC_SUBMISSION]: Object.freeze({
    id: DATA_LAYERS.PUBLIC_SUBMISSION,
    label: 'Public Submission (Unverified)',
    shortLabel: 'Public Submission',
    description:
      'De-identified civic or facility-observer report held separately in moderation queue; never overwrites official disclosures.',
  }),
});

/**
 * Four distinct equipment availability states required by #5609 acceptance criteria.
 * Installed never implies operational; under_maintenance and unverified are strictly separate.
 */
export const EQUIPMENT_STATES = Object.freeze({
  INSTALLED: 'installed',
  OPERATIONAL: 'operational',
  UNDER_MAINTENANCE: 'under_maintenance',
  UNVERIFIED: 'unverified',
});

export const EQUIPMENT_STATE_META = Object.freeze({
  [EQUIPMENT_STATES.INSTALLED]: Object.freeze({
    id: EQUIPMENT_STATES.INSTALLED,
    label: 'Installed (Not Yet Commissioned)',
    shortLabel: 'Installed',
    description:
      'Equipment delivered and physically installed at the facility; awaiting official commissioning, safety sign-off, or operational disclosure.',
  }),
  [EQUIPMENT_STATES.OPERATIONAL]: Object.freeze({
    id: EQUIPMENT_STATES.OPERATIONAL,
    label: 'Operational (Verified)',
    shortLabel: 'Operational',
    description:
      'Verified active and in routine service according to the latest official facility disclosure within its effective period.',
  }),
  [EQUIPMENT_STATES.UNDER_MAINTENANCE]: Object.freeze({
    id: EQUIPMENT_STATES.UNDER_MAINTENANCE,
    label: 'Under Maintenance',
    shortLabel: 'Under Maintenance',
    description:
      'Temporarily non-operational due to scheduled AMC, calibration, spare-part replacement, or repair notice.',
  }),
  [EQUIPMENT_STATES.UNVERIFIED]: Object.freeze({
    id: EQUIPMENT_STATES.UNVERIFIED,
    label: 'Unverified / Reported Unavailable',
    shortLabel: 'Unverified',
    description:
      'Availability cannot be verified due to missing/stale disclosure, unavailable source link, reported outage, or conflicting official notices.',
  }),
});

export const EQUIPMENT_STATE_LIST = Object.freeze(Object.values(EQUIPMENT_STATES));

export const EQUIPMENT_CATEGORIES = Object.freeze({
  IMAGING_RADIOLOGY: 'imaging_radiology',
  OXYGEN_CRITICAL_CARE: 'oxygen_critical_care',
  DIAGNOSTIC_LAB: 'diagnostic_lab',
  DIALYSIS_RENAL: 'dialysis_renal',
  COLD_CHAIN_IMMUNIZATION: 'cold_chain_immunization',
  MATERNAL_NEONATAL: 'maternal_neonatal',
});

export const EQUIPMENT_CATEGORY_LABELS = Object.freeze({
  [EQUIPMENT_CATEGORIES.IMAGING_RADIOLOGY]: 'Imaging & Radiology (CT / X-Ray / USG)',
  [EQUIPMENT_CATEGORIES.OXYGEN_CRITICAL_CARE]: 'Oxygen PSA & Critical Care (Ventilator / Monitor)',
  [EQUIPMENT_CATEGORIES.DIAGNOSTIC_LAB]: 'Diagnostic Lab (CBNAAT / Hematology / Biochemistry)',
  [EQUIPMENT_CATEGORIES.DIALYSIS_RENAL]: 'Dialysis & Renal Support',
  [EQUIPMENT_CATEGORIES.COLD_CHAIN_IMMUNIZATION]: 'Cold-Chain & Vaccine Storage (ILR / DF)',
  [EQUIPMENT_CATEGORIES.MATERNAL_NEONATAL]: 'Maternal & Neonatal Care (SNCU / Radiant Warmer)',
});

export const FACILITY_TYPES = Object.freeze({
  DISTRICT_HOSPITAL: 'district_hospital',
  SUB_DISTRICT_HOSPITAL: 'sub_district_hospital',
  CHC_FRU: 'chc_fru',
  PHC_AAM: 'phc_aam',
  DIAGNOSTIC_HUB: 'diagnostic_hub',
});

export const FACILITY_TYPE_LABELS = Object.freeze({
  [FACILITY_TYPES.DISTRICT_HOSPITAL]: 'District Hospital (DH)',
  [FACILITY_TYPES.SUB_DISTRICT_HOSPITAL]: 'Sub-District / Taluka Hospital (SDH)',
  [FACILITY_TYPES.CHC_FRU]: 'Community Health Centre / FRU (CHC)',
  [FACILITY_TYPES.PHC_AAM]: 'Primary Health Centre / Ayushman Arogya Mandir',
  [FACILITY_TYPES.DIAGNOSTIC_HUB]: 'Public Diagnostic Hub / Nodal Lab',
});

export const DOCUMENT_TYPES = Object.freeze({
  FACILITY_DISCLOSURE: 'facility_disclosure',
  MAINTENANCE_NOTICE: 'maintenance_notice',
  PROCUREMENT_RECORD: 'procurement_record',
  INSTALLATION_REPORT: 'installation_report',
  UPDATE_NOTICE: 'update_notice',
  CORRIGENDUM: 'corrigendum',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.FACILITY_DISCLOSURE]: 'Official Facility Disclosure',
  [DOCUMENT_TYPES.MAINTENANCE_NOTICE]: 'Maintenance / AMC Notice',
  [DOCUMENT_TYPES.PROCUREMENT_RECORD]: 'Procurement / Supply Order Record',
  [DOCUMENT_TYPES.INSTALLATION_REPORT]: 'Installation / Commissioning Report',
  [DOCUMENT_TYPES.UPDATE_NOTICE]: 'Status Update Notice',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Official Corrigendum',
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
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Disclosures',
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
  'Disclaimer & Out-of-Scope Notice: This portal aggregates official facility disclosures, maintenance notices, procurement records, and update history strictly for public service-planning transparency. Civic Help Setu performs NO automatic approval, NO official facility/equipment certification, NO payment processing, and NO legal determination. Sample facility records are illustrative reference data; always confirm urgent care and real-time clinical readiness directly with the public health facility.';

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'automaticApproval',
  'autoApproved',
  'autoApprovalResult',
  'certificationIssued',
  'officialCertification',
  'accreditationStatus',
  'complianceCertificateId',
  'paymentTransactionId',
  'paymentStatus',
  'upiPaymentLink',
  'invoiceSettlementId',
  'legalDetermination',
  'legalVerdict',
  'bindingRuling',
  'officialEndorsement',
  'fraudVerdict',
  'negligenceFinding',
]);

const FORBIDDEN_CLAIM_PATTERNS = Object.freeze([
  /\bauto[-\s]?approved\s+by\s+civic\s+help\s+setu\b/i,
  /\bofficially\s+certified\s+by\s+civic\s+help\s+setu\b/i,
  /\bpayment\s+(?:processed|settled)\s+via\s+civic\s+help\s+setu\b/i,
  /\blegally\s+binding\s+(?:determination|ruling|verdict)\b/i,
  /\bofficially\s+endorsed\s+by\s+government\b/i,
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
 * Synchronous deterministic SHA-256 over UTF-8 strings (browser, SSR, and Vitest compatible).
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

function stableSortValue(value) {
  if (Array.isArray(value)) return value.map(stableSortValue);
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        if (
          key === 'archivedHistory' ||
          key === 'contentHash' ||
          key === 'checksum' ||
          key === 'previousContentHash'
        ) {
          return acc;
        }
        acc[key] = stableSortValue(value[key]);
        return acc;
      }, {});
  }
  return value;
}

export function computeRecordHash(record) {
  const normalized = stableSortValue({
    ...record,
    provenance: record?.provenance
      ? {
          ...record.provenance,
          contentHash: undefined,
          checksum: undefined,
          previousContentHash: undefined,
          supersededBy: undefined,
        }
      : undefined,
  });
  return sha256Hex(JSON.stringify(normalized));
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
  contentHash = '',
  previousContentHash = null,
  supersedesRecordId = null,
  supersededBy = null,
} = {}) {
  return {
    sourceName,
    sourceUrl,
    referenceNumber,
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion,
    retrievalStatus,
    availabilityNote,
    checksum,
    contentHash,
    previousContentHash,
    supersedesRecordId,
    supersededBy,
  };
}

export function sealRecord(record) {
  const hash = computeRecordHash(record);
  const checksum = record?.provenance?.checksum && CHECKSUM_RE.test(record.provenance.checksum)
    ? record.provenance.checksum.toLowerCase()
    : `sha256:${hash}`;

  return {
    ...record,
    schemaVersion: record.schemaVersion || SCHEMA_VERSION,
    archivedHistory: Array.isArray(record.archivedHistory) ? record.archivedHistory : [],
    provenance: {
      ...(record.provenance || {}),
      contentHash: hash,
      checksum,
    },
  };
}

/**
 * Validates effective period dates (effectiveFrom required, effectiveTo optional >= effectiveFrom).
 */
export function validateEffectivePeriodBounds({ effectiveFrom, effectiveTo } = {}) {
  const errors = [];
  if (!effectiveFrom || !isValidIsoDateTime(effectiveFrom)) {
    errors.push('effectiveFrom must be a valid ISO calendar date or timestamp.');
  }
  if (effectiveTo !== null && effectiveTo !== undefined && effectiveTo !== '') {
    if (!isValidIsoDateTime(effectiveTo)) {
      errors.push('effectiveTo must be null or a valid ISO calendar date or timestamp.');
    } else if (
      isValidIsoDateTime(effectiveFrom) &&
      parseTimestampMs(effectiveTo) < parseTimestampMs(effectiveFrom)
    ) {
      errors.push('effectiveTo cannot precede effectiveFrom.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates publication, retrieval, and verification dates on provenance metadata.
 */
export function validateProvenanceDates(provenance = {}) {
  const errors = [];
  const { publishedAt, retrievedAt, lastVerifiedDate } = provenance;

  if (publishedAt && !isValidIsoDateTime(publishedAt)) {
    errors.push(`Invalid publishedAt date "${publishedAt}".`);
  }
  if (retrievedAt && !isValidIsoDateTime(retrievedAt)) {
    errors.push(`Invalid retrievedAt timestamp "${retrievedAt}".`);
  }
  if (lastVerifiedDate && !isValidIsoDate(lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate "${lastVerifiedDate}" (expected YYYY-MM-DD).`);
  }
  if (
    publishedAt &&
    retrievedAt &&
    isValidIsoDateTime(publishedAt) &&
    isValidIsoDateTime(retrievedAt) &&
    parseTimestampMs(retrievedAt) < parseTimestampMs(`${publishedAt.slice(0, 10)}T00:00:00.000Z`)
  ) {
    errors.push('retrievedAt cannot precede publishedAt.');
  }
  if (
    publishedAt &&
    lastVerifiedDate &&
    isValidIsoDateTime(publishedAt) &&
    isValidIsoDate(lastVerifiedDate) &&
    lastVerifiedDate < publishedAt.slice(0, 10)
  ) {
    errors.push('lastVerifiedDate cannot precede publishedAt.');
  }
  return { valid: errors.length === 0, errors };
}

export function buildJurisdictionKey({ stateCode = '', district = '', blockOrWard = '' } = {}) {
  const norm = (str) =>
    String(str || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  return [norm(stateCode), norm(district), norm(blockOrWard)].filter(Boolean).join('/');
}

export function checkJurisdictionBoundary({ location, authority } = {}) {
  if (!location || !authority) {
    return {
      withinBoundary: false,
      boundaryStatus: 'missing_jurisdiction_context',
      reasons: ['Missing facility location or governing authority metadata.'],
    };
  }
  const locState = String(location.stateCode || '').toUpperCase();
  const authState = String(authority.stateCode || '').toUpperCase();
  const locDistrict = String(location.district || '').trim().toLowerCase();
  const authDistrict = String(authority.district || '').trim().toLowerCase();
  const covered = Array.isArray(authority.coveredDistricts)
    ? authority.coveredDistricts.map((d) => String(d).trim().toLowerCase())
    : [];

  if (authority.jurisdictionScope !== 'union' && locState !== authState) {
    return {
      withinBoundary: false,
      boundaryStatus: 'cross_state_mismatch',
      reasons: [
        `Authority state (${authState || 'unknown'}) does not match facility state (${locState || 'unknown'}).`,
      ],
    };
  }

  if (
    ['district', 'block'].includes(authority.jurisdictionScope) &&
    authDistrict &&
    locDistrict &&
    authDistrict !== locDistrict &&
    !covered.includes(locDistrict)
  ) {
    return {
      withinBoundary: false,
      boundaryStatus: 'cross_district_mismatch',
      reasons: [
        `Authority district (${authority.district}) does not cover facility district (${location.district}).`,
      ],
    };
  }

  return {
    withinBoundary: true,
    boundaryStatus: 'within_jurisdiction',
    reasons: [`Verified under ${authority.name} (${location.stateCode}/${location.district}).`],
  };
}

export function assertNoForbiddenOutOfScopeClaims(value, label = 'Record') {
  const queue = [{ node: value, path: label }];
  const forbiddenSet = new Set(
    FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '')),
  );
  while (queue.length > 0) {
    const { node, path } = queue.shift();
    if (node === null || node === undefined) continue;
    if (typeof node === 'string') {
      for (const pattern of FORBIDDEN_CLAIM_PATTERNS) {
        if (pattern.test(node)) {
          throw new Error(`Out-of-scope claim pattern detected at ${path}.`);
        }
      }
      continue;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => queue.push({ node: item, path: `${path}[${idx}]` }));
      continue;
    }
    if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        const cleanKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (forbiddenSet.has(cleanKey) && v !== undefined && v !== null) {
          throw new Error(`Forbidden out-of-scope key "${k}" at ${path}.`);
        }
        queue.push({ node: v, path: `${path}.${k}` });
      }
    }
  }
}

export const ENTITY_REQUIRED_FIELDS = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: ['id', 'entityType', 'name', 'stateCode', 'jurisdictionScope', 'provenance'],
  [ENTITY_TYPES.LOCATION]: ['id', 'entityType', 'facilityCode', 'facilityName', 'facilityType', 'stateCode', 'district', 'authorityId', 'provenance'],
  [ENTITY_TYPES.EQUIPMENT]: ['id', 'logicalSeriesId', 'entityType', 'locationId', 'authorityId', 'equipmentName', 'equipmentCategory', 'provenance'],
  [ENTITY_TYPES.DOCUMENT]: ['id', 'logicalSeriesId', 'entityType', 'documentType', 'title', 'referenceNumber', 'authorityId', 'locationId', 'provenance'],
  [ENTITY_TYPES.STATUS]: ['id', 'logicalSeriesId', 'entityType', 'equipmentId', 'locationId', 'authorityId', 'operationalState', 'effectivePeriodId', 'supportingDocumentIds', 'provenance'],
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: ['id', 'entityType', 'label', 'periodKind', 'effectiveFrom', 'provenance'],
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
  if (record.entityType === ENTITY_TYPES.STATUS) {
    if (!EQUIPMENT_STATE_LIST.includes(record.operationalState)) {
      errors.push(
        `Invalid operationalState "${String(record.operationalState)}". Must be one of: ${EQUIPMENT_STATE_LIST.join(', ')}.`,
      );
    }
    if (!Array.isArray(record.supportingDocumentIds)) {
      errors.push('supportingDocumentIds must be an array.');
    }
  }
  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (!Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
      errors.push(`Unsupported documentType "${String(record.documentType)}".`);
    }
  }
  if (record.entityType === ENTITY_TYPES.EFFECTIVE_PERIOD) {
    const bounds = validateEffectivePeriodBounds(record);
    errors.push(...bounds.errors);
  }
  if (record.effectiveFrom !== undefined) {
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
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Upgrades legacy v0.9.0 flat records to normalized v1.0.0 records without fabricating missing dates or links.
 */
export function migrateRecordToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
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
  delete normalized.seriesId;

  if (normalized.entityType === ENTITY_TYPES.STATUS && !normalized.operationalState && rawRecord.status) {
    normalized.operationalState = rawRecord.status;
    delete normalized.status;
  }

  return {
    record: normalized,
    migrated: true,
    fromVersion: incomingVersion,
    toVersion: SCHEMA_VERSION,
  };
}

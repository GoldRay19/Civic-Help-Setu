/**
 * @file schemas.js
 * @description Normalized entities, jurisdiction boundary helpers, versioned records,
 * effective dates, immutable change history, provenance validation, and out-of-scope guards
 * for the Public School Infrastructure Repair Budget & Work Progress Traceability Portal (#5601).
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-28';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  JURISDICTION: 'jurisdiction',
  SCHOOL: 'school',
  SANCTIONED_WORK: 'sanctioned_work',
  PROCUREMENT_NOTICE: 'procurement_notice',
  CONTRACTOR_DISCLOSURE: 'contractor_disclosure',
  PROGRESS_CERTIFICATE: 'progress_certificate',
  COMPLETION_RECORD: 'completion_record',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
});

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: Object.freeze({
    id: DATA_LAYERS.OFFICIAL,
    label: 'Official Record',
    shortLabel: 'Official',
    description:
      'Anchored to a published school education, Samagra Shiksha, PWD, or e-procurement .gov.in/.nic.in record with explicit verification date.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Value / Graph Link',
    shortLabel: 'Derived',
    description:
      'Computed deterministically from official records (stage deltas, graph completeness, estimates). Never overrides an official record.',
  }),
  [DATA_LAYERS.COMMUNITY]: Object.freeze({
    id: DATA_LAYERS.COMMUNITY,
    label: 'Community Submission (Unverified)',
    shortLabel: 'Community',
    description:
      'Parent or community observation kept strictly separate from official disclosures until verified against a primary notice.',
  }),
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
  [HEALTH_STATES.CONFLICTING]: 'Data Conflict (Official Sources Disagree)',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Required Provenance',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_provenance',
]);

export const JURISDICTION_LEVELS = Object.freeze([
  'union',
  'state',
  'district',
  'municipal_or_block',
]);

export const WORK_CATEGORIES = Object.freeze({
  CLASSROOM_ROOF_REPAIR: 'classroom_roof_repair',
  SANITATION_TOILET_BLOCK: 'sanitation_toilet_block',
  DRINKING_WATER_PLUMBING: 'drinking_water_plumbing',
  ELECTRICAL_SAFETY_REWIRING: 'electrical_safety_rewiring',
  BOUNDARY_RAMP_ACCESSIBILITY: 'boundary_ramp_accessibility',
  SCIENCE_LAB_RENOVATION: 'science_lab_renovation',
});

export const WORK_CATEGORY_LABELS = Object.freeze({
  [WORK_CATEGORIES.CLASSROOM_ROOF_REPAIR]: 'Classroom & Roof Structural Repair',
  [WORK_CATEGORIES.SANITATION_TOILET_BLOCK]: 'Sanitation & Toilet Block Repair',
  [WORK_CATEGORIES.DRINKING_WATER_PLUMBING]: 'Drinking Water & Plumbing Upgrade',
  [WORK_CATEGORIES.ELECTRICAL_SAFETY_REWIRING]: 'Electrical Safety & Rewiring',
  [WORK_CATEGORIES.BOUNDARY_RAMP_ACCESSIBILITY]: 'Boundary Wall & Accessible Ramps',
  [WORK_CATEGORIES.SCIENCE_LAB_RENOVATION]: 'Science / Smart Lab Renovation',
});

export const WORK_STATUS_LABELS = Object.freeze({
  sanctioned: 'Sanctioned (Awaiting Tender)',
  tender_published: 'Tender Published',
  work_order_issued: 'Work Order Issued',
  in_progress: 'Repair Work In Progress',
  substantially_completed: 'Substantially Completed (Provisional)',
  completed_handed_over: 'Completed & Handed Over',
  suspended_or_re_tender: 'Suspended / Re-tendered',
  unavailable: 'Status Unavailable',
});

export const PROCUREMENT_STATUS_LABELS = Object.freeze({
  published: 'Notice Published',
  bids_under_evaluation: 'Bids Under Evaluation',
  awarded: 'Contract Awarded',
  cancelled: 'Tender Cancelled',
  unavailable: 'Procurement Notice Unavailable',
});

export const COMPLETION_TYPE_LABELS = Object.freeze({
  not_issued: 'Not Issued Yet (Not Proof of Irregularity)',
  partial: 'Partial Completion Certificate',
  provisional: 'Provisional Completion Certificate',
  substantive: 'Substantive Completion Certificate',
  final: 'Final Completion & Handover Record',
  unavailable: 'Completion Record Unavailable',
  withdrawn: 'Completion Record Withdrawn',
});

export const REVIEW_CATEGORIES = Object.freeze([
  'conflict',
  'stale_record',
  'unavailable_source',
  'jurisdiction_mismatch',
  'community_observation',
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
  'Out-of-Scope & Non-Endorsement Notice: This portal links published school repair sanctions, procurement notices, contractor disclosures, progress certificates, and completion records strictly for civic reference. It performs NO automatic government submissions, issues NO legal determinations or irregularity findings, and carries NO claim of official government endorsement.';

export const FORBIDDEN_DECISION_KEYS = Object.freeze([
  'legalDetermination',
  'legal_determination',
  'officialEndorsement',
  'official_endorsement',
  'endorsedByGovernment',
  'autoSubmit',
  'auto_submit',
  'automaticSubmission',
  'governmentSubmissionPayload',
  'fraudVerdict',
  'corruptionFinding',
  'bindingAuditRuling',
  'certifiedOutcome',
]);

const FORBIDDEN_CLAIM_PATTERNS = Object.freeze([
  /\bofficially\s+endorsed\s+by\b/i,
  /\blegally\s+binding\s+(?:determination|ruling|verdict)\b/i,
  /\bauto[-\s]?submitted\s+to\s+government\b/i,
  /\bproven\s+(?:fraud|embezzlement|corruption)\b/i,
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;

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

/**
 * Synchronous pure-JS SHA-256 over UTF-8 strings (works identically in browser, SSR, and Vitest).
 */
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

function sha256Hex(message) {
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
        if (key === 'archivedHistory' || key === 'contentHash' || key === 'previousContentHash') {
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
  supersedesRecordId = null,
  supersededBy = null,
  contentHash = '',
  previousContentHash = null,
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
    supersedesRecordId,
    supersededBy,
    contentHash,
    previousContentHash,
  };
}

export function sealRecord(record) {
  const hash = computeRecordHash(record);
  return {
    ...record,
    schemaVersion: record.schemaVersion || SCHEMA_VERSION,
    archivedHistory: Array.isArray(record.archivedHistory) ? record.archivedHistory : [],
    provenance: {
      ...(record.provenance || {}),
      contentHash: hash,
    },
  };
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

/**
 * Checks whether an authority and optional target jurisdiction cleanly govern a school's jurisdiction.
 */
export function checkJurisdictionBoundary({
  schoolJurisdiction,
  authority,
  targetJurisdiction = null,
  authorizedCrossDistrictTransfer = false,
} = {}) {
  const reasons = [];
  if (!schoolJurisdiction || !authority) {
    return {
      withinBoundary: false,
      boundaryStatus: 'missing_jurisdiction_context',
      reasons: ['Missing school jurisdiction or authority metadata.'],
    };
  }

  const schoolState = String(schoolJurisdiction.stateCode || '').toUpperCase();
  const authState = String(authority.stateCode || '').toUpperCase();
  const schoolDistrict = String(schoolJurisdiction.district || '').trim().toLowerCase();
  const authDistrict = String(authority.district || '').trim().toLowerCase();
  const coveredDistricts = Array.isArray(authority.coveredDistricts)
    ? authority.coveredDistricts.map((d) => String(d).trim().toLowerCase())
    : [];

  if (authority.jurisdictionScope !== 'union' && authState !== schoolState) {
    reasons.push(
      `Authority state (${authState || 'unknown'}) does not match school state (${schoolState || 'unknown'}).`,
    );
    return {
      withinBoundary: false,
      boundaryStatus: 'cross_state_authority_mismatch',
      reasons,
    };
  }

  if (
    ['district', 'municipal_or_block'].includes(authority.jurisdictionScope) &&
    authDistrict &&
    schoolDistrict &&
    authDistrict !== schoolDistrict &&
    !coveredDistricts.includes(schoolDistrict)
  ) {
    if (authorizedCrossDistrictTransfer) {
      reasons.push(
        `Authorized inter-district handover/supervision from ${authority.district} to ${schoolJurisdiction.district}.`,
      );
    } else {
      reasons.push(
        `Authority district (${authority.district}) differs from school district (${schoolJurisdiction.district}).`,
      );
      return {
        withinBoundary: false,
        boundaryStatus: 'cross_district_authority_mismatch',
        reasons,
      };
    }
  }

  if (targetJurisdiction) {
    const targetState = String(targetJurisdiction.stateCode || '').toUpperCase();
    const targetDistrict = String(targetJurisdiction.district || '').trim().toLowerCase();
    if (targetState !== schoolState || (targetDistrict && schoolDistrict && targetDistrict !== schoolDistrict)) {
      reasons.push(
        `Linked record jurisdiction (${targetJurisdiction.jurisdictionKey}) crosses boundary of school (${schoolJurisdiction.jurisdictionKey}).`,
      );
      return {
        withinBoundary: false,
        boundaryStatus: 'cross_jurisdiction_record_mismatch',
        reasons,
      };
    }
  }

  return {
    withinBoundary: true,
    boundaryStatus: authorizedCrossDistrictTransfer
      ? 'authorized_inter_district'
      : 'within_jurisdiction',
    reasons:
      reasons.length > 0
        ? reasons
        : [`Verified within ${schoolJurisdiction.stateCode}/${schoolJurisdiction.district}.`],
  };
}

export function assertNoForbiddenDecisionClaims(value, label = 'Record') {
  const queue = [{ node: value, path: label }];
  const forbiddenSet = new Set(FORBIDDEN_DECISION_KEYS.map((k) => k.toLowerCase()));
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
        if (forbiddenSet.has(k.toLowerCase())) {
          throw new Error(`Forbidden out-of-scope key "${k}" at ${path}.`);
        }
        queue.push({ node: v, path: `${path}.${k}` });
      }
    }
  }
}

/**
 * Upgrades legacy v0.9.0 flat records to normalized v1.0.0 records without inventing missing values.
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
  });

  const normalized = {
    ...rawRecord,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: incomingVersion,
    logicalSeriesId: rawRecord.logicalSeriesId || rawRecord.id,
    dataLayer: rawRecord.dataLayer || DATA_LAYERS.OFFICIAL,
    isOfficialFact: rawRecord.isOfficialFact !== false,
    effectiveFrom: rawRecord.effectiveFrom || rawRecord.effectiveDate || provenance.publishedAt || null,
    effectiveTo: rawRecord.effectiveTo || null,
    provenance,
    archivedHistory: Array.isArray(rawRecord.archivedHistory) ? rawRecord.archivedHistory : [],
  };
  return {
    record: normalized,
    migrated: true,
    fromVersion: incomingVersion,
    toVersion: SCHEMA_VERSION,
  };
}

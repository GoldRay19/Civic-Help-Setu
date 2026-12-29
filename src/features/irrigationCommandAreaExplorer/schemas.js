/**
 * @file schemas.js
 * @description Normalized, versioned data models for authority, location, document,
 * status, and effective_period (plus project linkage), canonical SHA-256 checksum
 * sealing, v0.9.0 -> v1.0.0 migration, date validity, jurisdiction boundary checks,
 * map layer source/scale descriptors, and out-of-scope guards (#5610).
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  LOCATION: 'location',
  DOCUMENT: 'document',
  STATUS: 'status',
  EFFECTIVE_PERIOD: 'effective_period',
  PROJECT: 'project',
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
      'Published by an irrigation, water-resources, CADA, or revenue public body with an HTTPS government URL, retrieval timestamp, version, checksum, and last-verified date.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Computed deterministically from linked official records (coverage counts, period status, staleness). Never an official determination and withheld on conflict or outage.',
  }),
  [DATA_LAYERS.PUBLIC_SUBMISSION]: Object.freeze({
    id: DATA_LAYERS.PUBLIC_SUBMISSION,
    label: 'Public Submission (Unverified)',
    shortLabel: 'Public Note',
    description:
      'Beneficiary, WUA, or civic discrepancy report kept separate from official disclosures and queued for editorial review.',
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
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Records',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Required Provenance',
});

export const RECONCILIATION_STATES = Object.freeze({
  RECONCILED: 'reconciled',
  CONFLICTING: 'conflicting',
  STALE_VERIFICATION: 'stale_verification',
  MISSING_SOURCE: 'missing_source',
  UNCERTAIN_PARCEL_REFER_AUTHORITY: 'uncertain_parcel_refer_authority',
});

export const RECONCILIATION_STATE_LABELS = Object.freeze({
  [RECONCILIATION_STATES.RECONCILED]: 'Reconciled (With Parcel Referral Boundary)',
  [RECONCILIATION_STATES.CONFLICTING]: 'Conflicting Official Notices',
  [RECONCILIATION_STATES.STALE_VERIFICATION]: 'Stale Verification / Expired Schedule',
  [RECONCILIATION_STATES.MISSING_SOURCE]: 'Source Unavailable / Incomplete Linkage',
  [RECONCILIATION_STATES.UNCERTAIN_PARCEL_REFER_AUTHORITY]:
    'Uncertain Parcel Applicability — Refer to Authority',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_provenance',
]);

export const DOCUMENT_CATEGORIES = Object.freeze({
  PROJECT_BOUNDARY_ORDER: 'project_boundary_order',
  COMMAND_AREA_MAP: 'command_area_map',
  COMMAND_AREA_REGISTER: 'command_area_register',
  ROTATION_NOTICE: 'rotation_notice',
  BENEFICIARY_NOTICE: 'beneficiary_notice',
  GRIEVANCE_CIRCULAR: 'grievance_circular',
  CORRIGENDUM: 'corrigendum',
  WITHDRAWAL_NOTICE: 'withdrawal_notice',
});

export const DOCUMENT_CATEGORY_LABELS = Object.freeze({
  [DOCUMENT_CATEGORIES.PROJECT_BOUNDARY_ORDER]: 'Project Boundary Order',
  [DOCUMENT_CATEGORIES.COMMAND_AREA_MAP]: 'Published Command-Area Map',
  [DOCUMENT_CATEGORIES.COMMAND_AREA_REGISTER]: 'Command-Area Register (CCA)',
  [DOCUMENT_CATEGORIES.ROTATION_NOTICE]: 'Rotation Schedule Notice (Warabandi / Turn Roster)',
  [DOCUMENT_CATEGORIES.BENEFICIARY_NOTICE]: 'Beneficiary & WUA Notice',
  [DOCUMENT_CATEGORIES.GRIEVANCE_CIRCULAR]: 'Grievance Channel & Escalation Circular',
  [DOCUMENT_CATEGORIES.CORRIGENDUM]: 'Official Corrigendum',
  [DOCUMENT_CATEGORIES.WITHDRAWAL_NOTICE]: 'Withdrawal / Suspension Notice',
});

export const PERIOD_TYPES = Object.freeze([
  'kharif_rotation',
  'rabi_rotation',
  'zaid_rotation',
  'annual_command',
  'corrigendum_window',
  'grievance_window',
]);

export const SEASONS = Object.freeze({
  KHARIF: 'Kharif',
  RABI: 'Rabi',
  ZAID: 'Zaid',
  ANNUAL: 'Annual / Multi-Season',
});

export const PARCEL_APPLICABILITY_MODES = Object.freeze({
  UNCERTAIN_REFER_AUTHORITY: 'uncertain_refer_authority',
  COMMAND_BOUNDARY_ONLY: 'command_boundary_only',
  OUTLET_ROSTER_PUBLISHED: 'outlet_roster_published',
});

export const PARCEL_APPLICABILITY_LABELS = Object.freeze({
  [PARCEL_APPLICABILITY_MODES.UNCERTAIN_REFER_AUTHORITY]:
    'Uncertain Parcel-Level Applicability — Refer to Jurisdictional Authority',
  [PARCEL_APPLICABILITY_MODES.COMMAND_BOUNDARY_ONLY]:
    'Macro Command Boundary Only (Refer Parcel Queries to Authority)',
  [PARCEL_APPLICABILITY_MODES.OUTLET_ROSTER_PUBLISHED]:
    'Outlet Roster Published (Confirm Parcel Eligibility with Authority)',
});

export const REVIEW_CATEGORIES = Object.freeze([
  'conflict',
  'stale_record',
  'unavailable_source',
  'uncertain_parcel_referral',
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
  'Out-of-Scope & Non-Determination Notice: Civic Help Setu links official irrigation project boundaries, published command-area map layers, rotation notices, beneficiary communications, and grievance channels for civic reference only. It performs NO automatic approval, certification, payment processing, or legal determination. Uncertain parcel-level applicability is referred to the jurisdictional irrigation or revenue authority.';

export const PARCEL_REFERRAL_NOTICE =
  'Uncertain Parcel-Level Applicability: Command-area map layers and published rotation notices do not adjudicate individual survey, gat, or khasra water rights. Refer parcel-specific applicability questions directly to the listed jurisdictional Irrigation / CADA / Revenue authority.';

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'automaticApproval',
  'automatic_approval',
  'autoApprove',
  'auto_approve',
  'certificationStatus',
  'certification_status',
  'certifiedEntitlement',
  'paymentProcessing',
  'payment_processing',
  'disbursementOrder',
  'legalDetermination',
  'legal_determination',
  'waterRightAdjudication',
  'bindingRuling',
  'officialEndorsement',
  'official_endorsement',
]);

const FORBIDDEN_OUT_OF_SCOPE_PATTERNS = Object.freeze([
  /\bofficially\s+endorsed\s+by\b/i,
  /\blegally\s+binding\s+(?:determination|adjudication|ruling|verdict)\b/i,
  /\bautomatically\s+approved\s+by\s+civic\s+help\s+setu\b/i,
  /\bpayment\s+processed\s+by\s+civic\s+help\s+setu\b/i,
  /\bcertified\s+parcel\s+entitlement\b/i,
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;
export const SHA256_HEX_RE = /^[a-f0-9]{64}$/;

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

export function isDateOrderValid(startDate, endDate) {
  const startMs = parseTimestampMs(startDate);
  const endMs = parseTimestampMs(endDate);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false;
  return endMs >= startMs;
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
 * Pure-JS synchronous SHA-256 hex digest (deterministic across Browser, SSR, and Node/Vitest).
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
          key === 'checksum' ||
          key === 'previousChecksum' ||
          key === 'supersededBy'
        ) {
          return acc;
        }
        acc[key] = stableSortValue(value[key]);
        return acc;
      }, {});
  }
  return value;
}

export function computeRecordChecksum(record) {
  const normalized = stableSortValue({
    ...record,
    provenance: record?.provenance
      ? {
          ...record.provenance,
          checksum: undefined,
          previousChecksum: undefined,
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
  checksum = null,
  previousChecksum = null,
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
    checksum,
    previousChecksum,
  };
}

/**
 * Seals a record with a deterministic SHA-256 checksum when retrieved/verified.
 * Unavailable or missing-provenance records preserve null checksum without fabrication.
 */
export function sealRecord(record) {
  const status = record?.provenance?.retrievalStatus || 'verified';
  const shouldSeal = status !== 'unavailable' && status !== 'missing_provenance';
  const checksum = shouldSeal
    ? computeRecordChecksum(record)
    : record?.provenance?.checksum ?? null;

  return {
    ...record,
    schemaVersion: record.schemaVersion || SCHEMA_VERSION,
    archivedHistory: Array.isArray(record.archivedHistory) ? record.archivedHistory : [],
    provenance: {
      ...(record.provenance || {}),
      checksum,
    },
  };
}

export function createEffectivePeriod({
  id = '',
  projectId = '',
  authorityId = '',
  periodType = 'rabi_rotation',
  season = SEASONS.RABI,
  irrigationYear = '',
  effectiveFrom = '',
  effectiveTo = null,
  timezone = 'Asia/Kolkata',
  label = '',
  dataLayer = DATA_LAYERS.OFFICIAL,
  isOfficialFact = true,
  provenance = null,
  archivedHistory = [],
} = {}) {
  return {
    id,
    logicalSeriesId: id,
    schemaVersion: SCHEMA_VERSION,
    entityType: ENTITY_TYPES.EFFECTIVE_PERIOD,
    dataLayer,
    isOfficialFact,
    projectId,
    authorityId,
    periodType,
    season,
    irrigationYear,
    effectiveFrom,
    effectiveTo,
    timezone,
    label,
    provenance: provenance || createProvenance(),
    archivedHistory,
  };
}

export function evaluateEffectivePeriod(period, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!period || !isValidIsoDateTime(period.effectiveFrom)) {
    return {
      status: 'missing_dates',
      isActive: false,
      isExpired: false,
      isFuture: false,
      daysRemaining: null,
      reason: 'Missing or invalid effectiveFrom date.',
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const startMs = parseTimestampMs(period.effectiveFrom);
  if (Number.isNaN(refMs) || Number.isNaN(startMs)) {
    return {
      status: 'missing_dates',
      isActive: false,
      isExpired: false,
      isFuture: false,
      daysRemaining: null,
      reason: 'Invalid reference or start date.',
    };
  }

  if (period.effectiveTo) {
    if (!isValidIsoDateTime(period.effectiveTo)) {
      return {
        status: 'invalid_range',
        isActive: false,
        isExpired: false,
        isFuture: false,
        daysRemaining: null,
        reason: 'Invalid effectiveTo date.',
      };
    }
    const endMs = parseTimestampMs(period.effectiveTo);
    if (endMs < startMs) {
      return {
        status: 'invalid_range',
        isActive: false,
        isExpired: false,
        isFuture: false,
        daysRemaining: null,
        reason: 'effectiveTo cannot precede effectiveFrom.',
      };
    }
    if (refMs < startMs) {
      return {
        status: 'upcoming',
        isActive: false,
        isExpired: false,
        isFuture: true,
        daysRemaining: Math.ceil((endMs - refMs) / 86_400_000),
        reason: `Scheduled to begin on ${period.effectiveFrom.slice(0, 10)}.`,
      };
    }
    if (refMs > endMs) {
      return {
        status: 'expired',
        isActive: false,
        isExpired: true,
        isFuture: false,
        daysRemaining: 0,
        reason: `Effective period ended on ${period.effectiveTo.slice(0, 10)}.`,
      };
    }
    return {
      status: 'active',
      isActive: true,
      isExpired: false,
      isFuture: false,
      daysRemaining: Math.ceil((endMs - refMs) / 86_400_000),
      reason: `Active through ${period.effectiveTo.slice(0, 10)}.`,
    };
  }

  if (refMs < startMs) {
    return {
      status: 'upcoming',
      isActive: false,
      isExpired: false,
      isFuture: true,
      daysRemaining: null,
      reason: `Effective from ${period.effectiveFrom.slice(0, 10)} (open-ended).`,
    };
  }

  return {
    status: 'active',
    isActive: true,
    isExpired: false,
    isFuture: false,
    daysRemaining: null,
    reason: `Open-ended effective period active since ${period.effectiveFrom.slice(0, 10)}.`,
  };
}

export function normalizeMapLayer(raw = {}) {
  return {
    layerId: raw.layerId || '',
    layerTitle: raw.layerTitle || '',
    sourceName: raw.sourceName || '',
    sourceUrl: raw.sourceUrl || '',
    referenceNumber: raw.referenceNumber || '',
    scale: raw.scale || '',
    lastVerifiedDate: raw.lastVerifiedDate || '',
    projectionOrBasis: raw.projectionOrBasis || 'Schematic command-area index',
    parcelApplicability:
      raw.parcelApplicability || PARCEL_APPLICABILITY_MODES.UNCERTAIN_REFER_AUTHORITY,
    parcelReferralNote: raw.parcelReferralNote || PARCEL_REFERRAL_NOTICE,
    referralAuthorityId: raw.referralAuthorityId || '',
    coverageZones: Array.isArray(raw.coverageZones) ? raw.coverageZones : [],
  };
}

export function buildJurisdictionKey({ stateCode = '', district = '', blockOrTaluka = '' } = {}) {
  const norm = (str) =>
    String(str || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  return [norm(stateCode), norm(district), norm(blockOrTaluka)].filter(Boolean).join('/');
}

/**
 * Validates that an authority cleanly governs a command-area location without silent cross-state
 * or unauthorized cross-district boundary overrides.
 */
export function checkJurisdictionBoundary({
  location,
  authority,
  authorizedCrossDistrict = false,
} = {}) {
  if (!location || !authority) {
    return {
      withinBoundary: false,
      boundaryStatus: 'missing_jurisdiction_link',
      reason: 'Both command-area location and authority records are required.',
    };
  }

  const locState = String(location.stateCode || '').trim().toUpperCase();
  const authState = String(authority.stateCode || '').trim().toUpperCase();
  if (!locState || !authState) {
    return {
      withinBoundary: false,
      boundaryStatus: 'incomplete_state_code',
      reason: 'State code missing on location or authority record.',
    };
  }

  if (authState !== 'IN' && locState !== authState) {
    return {
      withinBoundary: false,
      boundaryStatus: 'cross_state_authority_mismatch',
      reason: `Authority state (${authState}) does not govern command location state (${locState}).`,
    };
  }

  const scope = authority.jurisdictionScope || 'district';
  if (scope === 'union' || scope === 'state' || scope === 'basin') {
    return {
      withinBoundary: true,
      boundaryStatus: `governed_by_${scope}`,
      reason: `${scope} irrigation authority governs ${locState}/${location.district || 'command'}.`,
    };
  }

  const locDistrict = String(location.district || '').trim().toLowerCase();
  const covered = Array.isArray(authority.coveredDistricts)
    ? authority.coveredDistricts.map((d) => String(d).trim().toLowerCase())
    : [String(authority.district || '').trim().toLowerCase()].filter(Boolean);

  if (!locDistrict || covered.includes(locDistrict)) {
    return {
      withinBoundary: true,
      boundaryStatus: 'district_match',
      reason: `District command jurisdiction verified (${location.district}).`,
    };
  }

  if (authorizedCrossDistrict) {
    return {
      withinBoundary: true,
      boundaryStatus: 'authorized_inter_district',
      reason: `Authorized inter-district irrigation circle order covers ${location.district}.`,
    };
  }

  return {
    withinBoundary: false,
    boundaryStatus: 'cross_district_authority_mismatch',
    reason: `Authority (${covered.join(', ') || authority.district}) does not cover ${location.district}.`,
  };
}

/**
 * Migrates v0.9.0 legacy irrigation explorer payloads into normalized v1.0.0 entities
 * without fabricating missing dates, checksums, or map scales.
 */
export function migrateRecordToCurrentVersion(rawRecord = {}) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    throw new Error('Record must be an object.');
  }

  const fromVersion = rawRecord.schemaVersion || '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(fromVersion)) {
    throw new Error(`Unsupported schemaVersion "${fromVersion}".`);
  }

  if (fromVersion === SCHEMA_VERSION && rawRecord.provenance) {
    const normalized = {
      ...rawRecord,
      dataLayer: rawRecord.dataLayer || DATA_LAYERS.OFFICIAL,
      logicalSeriesId: rawRecord.logicalSeriesId || rawRecord.id,
      archivedHistory: Array.isArray(rawRecord.archivedHistory) ? rawRecord.archivedHistory : [],
    };
    return {
      record: sealRecord(normalized),
      migrated: false,
      fromVersion,
      toVersion: SCHEMA_VERSION,
    };
  }

  const layer =
    rawRecord.dataLayer ||
    (rawRecord.layer === 'community' ? DATA_LAYERS.PUBLIC_SUBMISSION : rawRecord.layer) ||
    DATA_LAYERS.OFFICIAL;

  const provenance =
    rawRecord.provenance ||
    createProvenance({
      sourceName: rawRecord.sourceName || '',
      sourceUrl: rawRecord.sourceUrl || '',
      referenceNumber: rawRecord.referenceNumber || '',
      publishedAt: rawRecord.publishedAt || '',
      retrievedAt: rawRecord.retrievedAt || rawRecord.lastVerifiedDate || '',
      lastVerifiedDate: rawRecord.lastVerifiedDate || '',
      documentVersion: rawRecord.documentVersion || '1.0.0',
      retrievalStatus: rawRecord.retrievalStatus || 'verified',
      availabilityNote: rawRecord.availabilityNote || '',
      checksum: rawRecord.checksum ?? null,
    });

  const effectivePeriod =
    rawRecord.effectivePeriod ||
    (rawRecord.effectiveFrom || rawRecord.effectiveTo || rawRecord.season
      ? {
          effectiveFrom: rawRecord.effectiveFrom || '',
          effectiveTo: rawRecord.effectiveTo ?? null,
          season: rawRecord.season || SEASONS.ANNUAL,
          irrigationYear: rawRecord.irrigationYear || '',
        }
      : undefined);

  const migrated = {
    ...rawRecord,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: fromVersion,
    logicalSeriesId: rawRecord.logicalSeriesId || rawRecord.id,
    dataLayer: layer,
    isOfficialFact: layer === DATA_LAYERS.OFFICIAL,
    provenance,
    ...(effectivePeriod ? { effectivePeriod } : {}),
    ...(rawRecord.mapLayer ? { mapLayer: normalizeMapLayer(rawRecord.mapLayer) } : {}),
    archivedHistory: Array.isArray(rawRecord.archivedHistory) ? rawRecord.archivedHistory : [],
  };

  [
    'layer',
    'sourceName',
    'sourceUrl',
    'referenceNumber',
    'publishedAt',
    'retrievedAt',
    'lastVerifiedDate',
    'documentVersion',
    'retrievalStatus',
    'availabilityNote',
    'checksum',
  ].forEach((legacyKey) => {
    delete migrated[legacyKey];
  });

  return {
    record: sealRecord(migrated),
    migrated: true,
    fromVersion,
    toVersion: SCHEMA_VERSION,
  };
}

function flattenForDiff(value, prefix = '', out = {}) {
  if (Array.isArray(value)) {
    out[prefix] = JSON.stringify(value);
    return out;
  }
  if (value && typeof value === 'object') {
    Object.keys(value)
      .sort()
      .forEach((key) => {
        if (key === 'archivedHistory') return;
        const nextPrefix = prefix ? `${prefix}.${key}` : key;
        flattenForDiff(value[key], nextPrefix, out);
      });
    return out;
  }
  out[prefix] = value;
  return out;
}

export function diffRecordVersions(previousRecord, currentRecord) {
  const prevFlat = flattenForDiff(previousRecord || {});
  const currFlat = flattenForDiff(currentRecord || {});
  const keys = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(currFlat)])).sort();
  return keys
    .filter((key) => prevFlat[key] !== currFlat[key])
    .map((key) => ({
      field: key,
      previous: prevFlat[key] ?? null,
      current: currFlat[key] ?? null,
    }));
}

export function assertNoForbiddenOutOfScopeClaims(payload) {
  const forbiddenSet = new Set(FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase()));

  function walk(node, path) {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      FORBIDDEN_OUT_OF_SCOPE_PATTERNS.forEach((pattern) => {
        if (pattern.test(node)) {
          throw new Error(`Out-of-scope claim pattern detected at ${path || 'root'}.`);
        }
      });
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      Object.entries(node).forEach(([key, val]) => {
        const nextPath = path ? `${path}.${key}` : key;
        if (forbiddenSet.has(key.toLowerCase())) {
          throw new Error(`Forbidden out-of-scope key "${nextPath}" is not permitted.`);
        }
        walk(val, nextPath);
      });
    }
  }

  walk(payload, '');
}

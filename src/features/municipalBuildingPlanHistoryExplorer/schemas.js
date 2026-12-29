/**
 * @file schemas.js
 * @description Normalized, versioned data models for municipal building plan approvals:
 * authority, location, document, status, and effective_period (plus plan_case linkage),
 * deterministic SHA-256 checksums, v0.9.0 -> v1.0.0 migration, date validity,
 * jurisdiction linkage validation, publication-permission guards, and out-of-scope guards (#5611).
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
  PLAN_CASE: 'plan_case',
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
      'Publicly disclosed by a municipal corporation, urban development authority, or town planning office with an HTTPS government URL, retrieval timestamp, document version, checksum, and last-verified date.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Computed deterministically from linked official records (revision count, effective period status, verification age). Never an official determination and withheld when records conflict or sources are unavailable.',
  }),
  [DATA_LAYERS.PUBLIC_SUBMISSION]: Object.freeze({
    id: DATA_LAYERS.PUBLIC_SUBMISSION,
    label: 'Public Submission (Unverified)',
    shortLabel: 'Public Note',
    description:
      'Resident or civic observation (e.g., broken link or notice-board discrepancy) stored separately from official records and queued for editorial moderation.',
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
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Disclosures',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Required Provenance',
});

export const LIFECYCLE_STATES = Object.freeze({
  ACTIVE_SANCTIONED: 'active_sanctioned',
  REVISED_ACTIVE: 'revised_active',
  RENEWED: 'renewed',
  SUPERSEDED: 'superseded',
  EXPIRED_UNRENEWED: 'expired_unrenewed',
  REVOKED_OR_STAYED: 'revoked_or_stayed',
  CONFLICTING_DISCLOSURES: 'conflicting_disclosures',
  UNAVAILABLE_SOURCE: 'unavailable_source',
  STALE_VERIFICATION: 'stale_verification',
});

export const LIFECYCLE_STATE_LABELS = Object.freeze({
  [LIFECYCLE_STATES.ACTIVE_SANCTIONED]: 'Active Initial Approval (Per Linked Notice)',
  [LIFECYCLE_STATES.REVISED_ACTIVE]: 'Revised Approval Active (Earlier Notice Superseded)',
  [LIFECYCLE_STATES.RENEWED]: 'Renewed / Revalidated',
  [LIFECYCLE_STATES.SUPERSEDED]: 'Superseded by Later Notice',
  [LIFECYCLE_STATES.EXPIRED_UNRENEWED]: 'Sanction Window Expired (No Linked Renewal)',
  [LIFECYCLE_STATES.REVOKED_OR_STAYED]: 'Revoked / Stayed by Authority Notice',
  [LIFECYCLE_STATES.CONFLICTING_DISCLOSURES]: 'Conflicting Official Disclosures',
  [LIFECYCLE_STATES.UNAVAILABLE_SOURCE]: 'Source Unavailable / Pending Verification',
  [LIFECYCLE_STATES.STALE_VERIFICATION]: 'Stale Verification (>90 Days)',
});

export const DOCUMENT_CATEGORIES = Object.freeze({
  INITIAL_PLAN_APPROVAL: 'initial_plan_approval',
  REVISED_PLAN_APPROVAL: 'revised_plan_approval',
  RENEWAL_EXTENSION: 'renewal_extension',
  COMMENCEMENT_CERTIFICATE: 'commencement_certificate',
  INSPECTION_SUMMARY: 'inspection_summary',
  AUTHORITY_CONDITION: 'authority_condition',
  OCCUPANCY_OR_COMPLETION_NOTICE: 'occupancy_or_completion_notice',
  SUPERSESSION_OR_REVOCATION_NOTICE: 'supersession_or_revocation_notice',
  CORRIGENDUM: 'corrigendum',
});

export const DOCUMENT_CATEGORY_LABELS = Object.freeze({
  [DOCUMENT_CATEGORIES.INITIAL_PLAN_APPROVAL]: 'Initial Building Plan Approval Notice',
  [DOCUMENT_CATEGORIES.REVISED_PLAN_APPROVAL]: 'Revised Building Plan Approval Notice',
  [DOCUMENT_CATEGORIES.RENEWAL_EXTENSION]: 'Plan Validity Renewal / Revalidation Notice',
  [DOCUMENT_CATEGORIES.COMMENCEMENT_CERTIFICATE]: 'Plinth / Commencement Certificate',
  [DOCUMENT_CATEGORIES.INSPECTION_SUMMARY]: 'Municipal Inspection Summary',
  [DOCUMENT_CATEGORIES.AUTHORITY_CONDITION]: 'Authority-Issued Conditions Schedule',
  [DOCUMENT_CATEGORIES.OCCUPANCY_OR_COMPLETION_NOTICE]: 'Occupancy / Completion Notice',
  [DOCUMENT_CATEGORIES.SUPERSESSION_OR_REVOCATION_NOTICE]: 'Supersession / Stay / Revocation Notice',
  [DOCUMENT_CATEGORIES.CORRIGENDUM]: 'Official Corrigendum',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_provenance',
]);

export const PERIOD_KINDS = Object.freeze([
  'initial_sanction_validity',
  'revised_sanction_validity',
  'renewal_period',
  'condition_compliance_window',
  'inspection_cycle',
]);

export const REVIEW_CATEGORIES = Object.freeze([
  'conflict',
  'stale_record',
  'unavailable_source',
  'publication_restriction_check',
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
  'Out-of-Scope & Non-Determination Notice: Civic Help Setu displays publicly disclosed municipal building plan approval notices, revision histories, inspection summaries, and permitted authority conditions for civic reference only. It performs NO automatic approval, certification, payment processing, or legal determination regarding building legality, structural safety, or unauthorized construction.';

export const PUBLICATION_PERMISSION_NOTICE =
  'Publication-Permitted Disclosure Boundary: Architectural blueprints, internal scrutiny files, or restricted annexures are omitted unless publication is permitted by the issuing municipal authority. Restricted items display provenance metadata and authority referral channels only.';

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'automaticApproval',
  'automatic_approval',
  'autoApprove',
  'auto_approve',
  'buildingLegality',
  'building_legality',
  'legalityStatus',
  'legality_status',
  'isLegalConstruction',
  'certificationStatus',
  'certification_status',
  'certifiedLegal',
  'paymentProcessing',
  'payment_processing',
  'feePaymentStatus',
  'legalDetermination',
  'legal_determination',
  'demolitionVerdict',
  'officialEndorsement',
  'official_endorsement',
]);

const FORBIDDEN_OUT_OF_SCOPE_PATTERNS = Object.freeze([
  /\bbuilding\s+is\s+(?:declared\s+)?(?:legal|illegal|unauthorized)\s+by\s+civic\s+help\s+setu\b/i,
  /\blegally\s+binding\s+(?:determination|ruling|verdict|certification)\b/i,
  /\bautomatically\s+approved\s+by\s+civic\s+help\s+setu\b/i,
  /\bpayment\s+processed\s+by\s+civic\s+help\s+setu\b/i,
  /\bcertified\s+compliant\s+by\s+civic\s+help\s+setu\b/i,
]);

export const RESTRICTED_CONTENT_KEYS = Object.freeze([
  'rawDrawingBytes',
  'restrictedBlueprintUrl',
  'internalOfficerMemo',
  'privateStructuralCalc',
  'fullRestrictedAnnexure',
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
 * Pure-JS synchronous SHA-256 hex digest (deterministic across Browser, SSR, and Node/Vitest).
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
          key === 'checksum' ||
          key === 'previousChecksum' ||
          key === 'supersededBy' ||
          key === 'supersededByDocumentId'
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
  return sha256Hex(JSON.stringify(stableSortValue(record)));
}

export function createProvenance(input = {}) {
  const retrievalStatus = RETRIEVAL_STATUSES.includes(input.retrievalStatus)
    ? input.retrievalStatus
    : 'verified';
  return {
    sourceName: typeof input.sourceName === 'string' ? input.sourceName.trim() : '',
    sourceUrl: typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '',
    referenceNumber: typeof input.referenceNumber === 'string' ? input.referenceNumber.trim() : '',
    publishedAt: typeof input.publishedAt === 'string' ? input.publishedAt.trim() : '',
    retrievedAt: typeof input.retrievedAt === 'string' ? input.retrievedAt.trim() : '',
    lastVerifiedDate:
      typeof input.lastVerifiedDate === 'string' ? input.lastVerifiedDate.trim() : '',
    documentVersion: isValidSemver(input.documentVersion) ? input.documentVersion.trim() : '1.0.0',
    checksum:
      retrievalStatus === 'unavailable' || retrievalStatus === 'missing_provenance'
        ? null
        : typeof input.checksum === 'string' && SHA256_HEX_RE.test(input.checksum)
          ? input.checksum
          : null,
    checksumUnavailableReason:
      typeof input.checksumUnavailableReason === 'string'
        ? input.checksumUnavailableReason.trim()
        : '',
    previousChecksum:
      typeof input.previousChecksum === 'string' && SHA256_HEX_RE.test(input.previousChecksum)
        ? input.previousChecksum
        : null,
    retrievalStatus,
    availabilityNote:
      typeof input.availabilityNote === 'string' ? input.availabilityNote.trim() : '',
    supersedesRecordId:
      typeof input.supersedesRecordId === 'string' ? input.supersedesRecordId.trim() : null,
    supersededBy: typeof input.supersededBy === 'string' ? input.supersededBy.trim() : null,
  };
}

export function sealRecord(record) {
  if (!record || typeof record !== 'object') return record;
  const prov = createProvenance(record.provenance || {});
  const keepNullChecksum =
    prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'missing_provenance';
  const sealed = {
    ...record,
    schemaVersion: record.schemaVersion || SCHEMA_VERSION,
    dataLayer: record.dataLayer || DATA_LAYERS.OFFICIAL,
    provenance: {
      ...prov,
      checksum: keepNullChecksum ? null : computeRecordChecksum({ ...record, provenance: prov }),
    },
  };
  return sealed;
}

export function createEffectivePeriod(input = {}) {
  return sealRecord({
    id: input.id || '',
    entityType: ENTITY_TYPES.EFFECTIVE_PERIOD,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.OFFICIAL,
    planCaseId: input.planCaseId || '',
    authorityId: input.authorityId || '',
    periodKind: PERIOD_KINDS.includes(input.periodKind)
      ? input.periodKind
      : 'initial_sanction_validity',
    effectiveFrom: input.effectiveFrom || '',
    effectiveTo: input.effectiveTo ?? null,
    timezone: input.timezone || 'Asia/Kolkata',
    extensionRef: typeof input.extensionRef === 'string' ? input.extensionRef.trim() : '',
    provenance: createProvenance(input.provenance),
  });
}

export function evaluateEffectivePeriod(period, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!period || !isValidIsoDate(period.effectiveFrom)) {
    return { status: 'invalid_range', isActive: false, isExpired: false, isUpcoming: false };
  }
  const hasEnd = period.effectiveTo !== null && period.effectiveTo !== undefined && period.effectiveTo !== '';
  if (hasEnd && (!isValidIsoDate(period.effectiveTo) || !isDateOrderValid(period.effectiveFrom, period.effectiveTo))) {
    return { status: 'invalid_range', isActive: false, isExpired: false, isUpcoming: false };
  }
  const refMs = parseTimestampMs(referenceDate);
  const startMs = parseTimestampMs(period.effectiveFrom);
  if (Number.isNaN(refMs) || Number.isNaN(startMs)) {
    return { status: 'invalid_range', isActive: false, isExpired: false, isUpcoming: false };
  }
  if (refMs < startMs) {
    return { status: 'upcoming', isActive: false, isExpired: false, isUpcoming: true };
  }
  if (hasEnd) {
    const endMs = parseTimestampMs(period.effectiveTo);
    if (refMs > endMs) {
      return { status: 'expired', isActive: false, isExpired: true, isUpcoming: false };
    }
  }
  return { status: 'active', isActive: true, isExpired: false, isUpcoming: false };
}

export function buildJurisdictionKey({ stateCode = '', district = '', ulbName = '', wardOrZone = '' }) {
  return [stateCode, district, ulbName, wardOrZone]
    .map((part) => String(part || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'))
    .filter(Boolean)
    .join(':');
}

export function checkJurisdictionBoundary(record, authority) {
  if (!record || !authority) {
    return { valid: false, reason: 'Missing linked municipal authority or target record.' };
  }
  if (record.stateCode && authority.stateCode && record.stateCode !== authority.stateCode) {
    return {
      valid: false,
      reason: `State mismatch: record specifies "${record.stateCode}" while authority "${authority.name}" belongs to "${authority.stateCode}".`,
    };
  }
  const scope = authority.jurisdictionScope || 'municipal';
  if (scope === 'statewide') {
    return { valid: true, reason: '' };
  }
  if (scope === 'regional') {
    const covered = Array.isArray(authority.coveredDistricts) ? authority.coveredDistricts : [];
    if (record.district && covered.length > 0 && !covered.includes(record.district)) {
      return {
        valid: false,
        reason: `District "${record.district}" is outside regional authority "${authority.name}" coverage.`,
      };
    }
    return { valid: true, reason: '' };
  }
  if (record.district && authority.district && record.district !== authority.district) {
    return {
      valid: false,
      reason: `District mismatch: "${record.district}" vs authority "${authority.district}".`,
    };
  }
  if (record.ulbName && authority.ulbName && record.ulbName !== authority.ulbName) {
    const coveredUlbs = Array.isArray(authority.coveredUlbs) ? authority.coveredUlbs : [];
    if (!coveredUlbs.includes(record.ulbName)) {
      return {
        valid: false,
        reason: `Municipality mismatch: "${record.ulbName}" is not governed by "${authority.ulbName}".`,
      };
    }
  }
  return { valid: true, reason: '' };
}

export function enforcePublicationBoundary(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const permitted = doc.publicationPermitted !== false;
  const sanitized = { ...doc, publicationPermitted: permitted };
  if (!permitted) {
    for (const key of RESTRICTED_CONTENT_KEYS) {
      delete sanitized[key];
    }
    sanitized.issuedConditions = Array.isArray(doc.issuedConditions)
      ? doc.issuedConditions.map((c) =>
          typeof c === 'string'
            ? c
            : { clauseRef: c?.clauseRef || 'Restricted', summary: c?.titleOnly || 'Summary restricted by authority' },
        )
      : [];
    sanitized.publicationRestrictionNote =
      doc.publicationRestrictionNote ||
      'Full annexures and detailed drawings are not published on the public portal; only authority-permitted notice metadata is shown.';
  }
  return sanitized;
}

export function findRestrictedContentKeys(value, prefix = '') {
  const hits = [];
  if (!value || typeof value !== 'object') return hits;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => hits.push(...findRestrictedContentKeys(item, `${prefix}[${idx}]`)));
    return hits;
  }
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (RESTRICTED_CONTENT_KEYS.includes(key)) hits.push(path);
    if (item && typeof item === 'object') hits.push(...findRestrictedContentKeys(item, path));
  }
  return hits;
}

export function assertNoForbiddenOutOfScopeClaims(payload, prefix = '') {
  const violations = [];
  function walk(node, path) {
    if (typeof node === 'string') {
      for (const re of FORBIDDEN_OUT_OF_SCOPE_PATTERNS) {
        if (re.test(node)) {
          violations.push(`Forbidden out-of-scope determination text at ${path || 'root'}`);
        }
      }
      return;
    }
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, i) => walk(item, `${path}[${i}]`));
      return;
    }
    for (const [key, val] of Object.entries(node)) {
      const nextPath = path ? `${path}.${key}` : key;
      if (FORBIDDEN_OUT_OF_SCOPE_KEYS.includes(key)) {
        violations.push(`Forbidden out-of-scope claim key "${nextPath}"`);
      }
      walk(val, nextPath);
    }
  }
  walk(payload, prefix);
  if (violations.length > 0) {
    throw new Error(violations.join('; '));
  }
  return true;
}

export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Cannot migrate null or non-object record.');
  }
  const sourceVersion = record.schemaVersion || '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(sourceVersion)) {
    throw new Error(`Unsupported schema version "${sourceVersion}".`);
  }
  if (sourceVersion === SCHEMA_VERSION) {
    return sealRecord(enforcePublicationBoundary(record));
  }
  const legacyProv = record.provenance || {};
  const migrated = {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    logicalSeriesId: record.logicalSeriesId || record.id,
    dataLayer: record.dataLayer || DATA_LAYERS.OFFICIAL,
    publicationPermitted: record.publicationPermitted !== false,
    archivedHistory: Array.isArray(record.archivedHistory) ? record.archivedHistory : [],
    provenance: createProvenance({
      sourceName: legacyProv.sourceName || record.sourceName || '',
      sourceUrl: legacyProv.sourceUrl || record.sourceUrl || '',
      referenceNumber: legacyProv.referenceNumber || record.approvalNumber || record.referenceNumber || '',
      publishedAt: legacyProv.publishedAt || record.publishedAt || '',
      retrievedAt: legacyProv.retrievedAt || record.retrievedAt || '',
      lastVerifiedDate: legacyProv.lastVerifiedDate || record.lastVerifiedDate || '',
      documentVersion: legacyProv.documentVersion || record.documentVersion || '1.0.0',
      retrievalStatus: legacyProv.retrievalStatus || record.retrievalStatus || 'verified',
      checksumUnavailableReason: legacyProv.checksumUnavailableReason || '',
      supersedesRecordId: legacyProv.supersedesRecordId || record.supersedesDocumentId || null,
      supersededBy: legacyProv.supersededBy || record.supersededByDocumentId || null,
    }),
  };
  delete migrated.sourceName;
  delete migrated.sourceUrl;
  delete migrated.publishedAt;
  delete migrated.retrievedAt;
  delete migrated.lastVerifiedDate;
  delete migrated.documentVersion;
  return sealRecord(enforcePublicationBoundary(migrated));
}

export function diffRecordVersions(previousRecord, nextRecord) {
  if (!previousRecord || !nextRecord) return [];
  const ignore = new Set(['archivedHistory', 'schemaVersion']);
  const keys = new Set([...Object.keys(previousRecord), ...Object.keys(nextRecord)]);
  const diffs = [];

  for (const key of Array.from(keys).sort()) {
    if (ignore.has(key)) continue;
    if (key === 'provenance') {
      const prevProv = previousRecord.provenance || {};
      const nextProv = nextRecord.provenance || {};
      const provKeys = ['documentVersion', 'lastVerifiedDate', 'retrievalStatus', 'sourceUrl', 'checksum'];
      for (const pk of provKeys) {
        if (JSON.stringify(prevProv[pk]) !== JSON.stringify(nextProv[pk])) {
          diffs.push({
            field: `provenance.${pk}`,
            before: prevProv[pk] ?? null,
            after: nextProv[pk] ?? null,
          });
        }
      }
      continue;
    }
    if (JSON.stringify(previousRecord[key]) !== JSON.stringify(nextRecord[key])) {
      diffs.push({
        field: key,
        before: previousRecord[key] ?? null,
        after: nextRecord[key] ?? null,
      });
    }
  }
  return diffs;
}

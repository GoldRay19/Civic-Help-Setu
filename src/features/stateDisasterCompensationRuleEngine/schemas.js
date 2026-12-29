/**
 * @file schemas.js
 * @description Reusable v1.0.0 schemas, provenance/versioning helpers, deterministic SHA-256
 * hashing, legacy migration (0.9.0 -> 1.0.0), and validators for the Public State Disaster
 * Compensation Rule Version and Appeal Route Comparison Engine (#5625).
 *
 * Out-of-scope guard: this module stores and validates published rule metadata only.
 * It does NOT determine an individual's entitlement, certify legal compliance, or
 * submit official applications automatically.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['1.0.0']);
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const CATALOG_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const OUT_OF_SCOPE_NOTICE =
  'Civic Help Setu does NOT determine individual entitlement, decide legal rights, certify compliance, or submit official disaster compensation applications automatically. All records are illustrative normalized references; verify current orders, forms, and appeal deadlines directly on the cited official government portal.';

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  JURISDICTION: 'jurisdiction',
  PROGRAMME: 'programme',
  DOCUMENT: 'document',
  STATUS: 'status',
  EFFECTIVE_PERIOD: 'effective_period',
  APPEAL_ROUTE: 'appeal_route',
  RULE_VERSION: 'rule_version',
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
    description:
      'Traceable to an official HTTPS .gov.in or .nic.in disaster management order, notification, or manual with retrieval and review dates.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Comparison / Health Signal',
    description:
      'Computed deterministically from official records (diffs, age, jurisdiction fallback, source health). Never overrides official orders or decides entitlement.',
  }),
  [DATA_LAYERS.USER_OBSERVATION]: Object.freeze({
    id: DATA_LAYERS.USER_OBSERVATION,
    label: 'User-Submitted Observation (Unverified)',
    description:
      'De-identified field note stored locally in the browser overlay only. Kept strictly separate from authority-published records until human review verifies an official order.',
  }),
});

export const JURISDICTION_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL: 'local',
});

export const PROGRAMME_KINDS = Object.freeze({
  PROGRAMME: 'programme',
  FACILITY: 'facility',
});

export const DISASTER_EVENT_TYPES = Object.freeze({
  FLOOD: 'flood',
  CYCLONE_STORM: 'cyclone_storm',
  DROUGHT: 'drought',
  EARTHQUAKE_LANDSLIDE: 'earthquake_landslide',
  FIRE: 'fire',
  HAILSTORM_CLOUDBURST: 'hailstorm_cloudburst',
  HEATWAVE: 'heatwave',
});

export const DISASTER_EVENT_LABELS = Object.freeze({
  [DISASTER_EVENT_TYPES.FLOOD]: 'Flood & Flash Flood',
  [DISASTER_EVENT_TYPES.CYCLONE_STORM]: 'Cyclone / Severe Storm',
  [DISASTER_EVENT_TYPES.DROUGHT]: 'Drought / Scarcity',
  [DISASTER_EVENT_TYPES.EARTHQUAKE_LANDSLIDE]: 'Earthquake / Landslide',
  [DISASTER_EVENT_TYPES.FIRE]: 'Fire Incident',
  [DISASTER_EVENT_TYPES.HAILSTORM_CLOUDBURST]: 'Hailstorm / Cloudburst',
  [DISASTER_EVENT_TYPES.HEATWAVE]: 'Heatwave',
});

export const LOSS_CATEGORIES = Object.freeze({
  EX_GRATIA_DEATH: 'ex_gratia_death',
  INJURY_HOSPITALIZATION: 'injury_hospitalization',
  HOUSE_DAMAGE: 'house_damage',
  CROP_INPUT_SUBSIDY: 'crop_input_subsidy',
  LIVELIHOOD_ARTISAN: 'livelihood_artisan',
  CLOTHING_UTENSILS: 'clothing_utensils',
  LIVESTOCK_LOSS: 'livestock_loss',
});

export const LOSS_CATEGORY_LABELS = Object.freeze({
  [LOSS_CATEGORIES.EX_GRATIA_DEATH]: 'Ex-Gratia (Loss of Life)',
  [LOSS_CATEGORIES.INJURY_HOSPITALIZATION]: 'Injury / Hospitalization Relief',
  [LOSS_CATEGORIES.HOUSE_DAMAGE]: 'House Damage & Reconstruction',
  [LOSS_CATEGORIES.CROP_INPUT_SUBSIDY]: 'Crop Input Subsidy (>=33% Loss)',
  [LOSS_CATEGORIES.LIVELIHOOD_ARTISAN]: 'Artisan / Livelihood Equipment',
  [LOSS_CATEGORIES.CLOTHING_UTENSILS]: 'Clothing & Household Utensils',
  [LOSS_CATEGORIES.LIVESTOCK_LOSS]: 'Livestock & Cattle Shed Loss',
});

export const DOCUMENT_TYPES = Object.freeze({
  GOVERNMENT_ORDER: 'government_order',
  AMENDMENT_CIRCULAR: 'amendment_circular',
  CORRIGENDUM: 'corrigendum',
  APPEAL_MANUAL: 'appeal_manual',
  FORM_TEMPLATE: 'form_template',
  SURVEY_SOP: 'survey_sop',
  RECONSTRUCTION_GUIDELINE: 'reconstruction_guideline',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.GOVERNMENT_ORDER]: 'Government Order / Norm Revision',
  [DOCUMENT_TYPES.AMENDMENT_CIRCULAR]: 'Amendment Circular',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Corrigendum / Clarification',
  [DOCUMENT_TYPES.APPEAL_MANUAL]: 'Grievance & Appeal Manual',
  [DOCUMENT_TYPES.FORM_TEMPLATE]: 'Official Claim / Review Form',
  [DOCUMENT_TYPES.SURVEY_SOP]: 'Damage Assessment SOP',
  [DOCUMENT_TYPES.RECONSTRUCTION_GUIDELINE]: 'Reconstruction Window Guideline',
});

export const OPERATIONAL_STATUSES = Object.freeze({
  IN_FORCE: 'in_force',
  SUPERSEDED: 'superseded',
  AMENDMENT_PENDING: 'amendment_pending',
  SUSPENDED: 'suspended',
  WITHDRAWN: 'withdrawn',
  UNVERIFIED: 'unverified',
});

export const OPERATIONAL_STATUS_LABELS = Object.freeze({
  [OPERATIONAL_STATUSES.IN_FORCE]: 'In Force',
  [OPERATIONAL_STATUSES.SUPERSEDED]: 'Superseded (Archived)',
  [OPERATIONAL_STATUSES.AMENDMENT_PENDING]: 'Amendment Pending Review',
  [OPERATIONAL_STATUSES.SUSPENDED]: 'Suspended',
  [OPERATIONAL_STATUSES.WITHDRAWN]: 'Withdrawn',
  [OPERATIONAL_STATUSES.UNVERIFIED]: 'Unverified',
});

export const RETRIEVAL_STATUSES = Object.freeze({
  AVAILABLE: 'available',
  ARCHIVED: 'archived',
  UNAVAILABLE: 'unavailable',
  WITHDRAWN: 'withdrawn',
});

export const PERIOD_KINDS = Object.freeze({
  OPEN_ENDED: 'open_ended',
  FIXED_WINDOW: 'fixed_window',
  TRANSITIONAL_GRACE: 'transitional_grace',
  RETROSPECTIVE_AMENDMENT: 'retrospective_amendment',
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
  [HEALTH_STATES.REVIEW_DUE_SOON]: 'Review Due Soon (61-90d)',
  [HEALTH_STATES.STALE]: 'Stale (>90d — Re-verify)',
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Orders',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Unavailable',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Provenance',
});

export const REVIEW_TRIGGERS = Object.freeze({
  CONFLICT: 'conflict',
  SENSITIVE_CONTENT: 'sensitive_content',
  LEGAL_AMBIGUITY: 'legal_ambiguity',
  STALE_OR_BROKEN_SOURCE: 'stale_or_broken_source',
  OBSERVATION_CORRECTION: 'observation_correction',
});

export const REVIEW_TRIGGER_LABELS = Object.freeze({
  [REVIEW_TRIGGERS.CONFLICT]: 'Order Conflict',
  [REVIEW_TRIGGERS.SENSITIVE_CONTENT]: 'Sensitive Content Held',
  [REVIEW_TRIGGERS.LEGAL_AMBIGUITY]: 'Legal Ambiguity',
  [REVIEW_TRIGGERS.STALE_OR_BROKEN_SOURCE]: 'Stale / Unavailable Source',
  [REVIEW_TRIGGERS.OBSERVATION_CORRECTION]: 'Observation Check',
});

export const REVIEW_STATUSES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  UNDER_REVIEW: 'under_review',
  HELD_SENSITIVE: 'held_sensitive',
  ESCALATED_LEGAL_AMBIGUITY: 'escalated_legal_ambiguity',
  CONFLICT_UNRESOLVED: 'conflict_unresolved',
  VERIFIED_FOR_UPDATE: 'verified_for_update',
  RESOLVED_APPLIED: 'resolved_applied',
  REJECTED_INSUFFICIENT_BASIS: 'rejected_insufficient_basis',
});

export const REVIEW_STATUS_LABELS = Object.freeze({
  [REVIEW_STATUSES.PENDING_REVIEW]: 'Pending Review',
  [REVIEW_STATUSES.UNDER_REVIEW]: 'Under Review',
  [REVIEW_STATUSES.HELD_SENSITIVE]: 'Held (Sensitive Redacted)',
  [REVIEW_STATUSES.ESCALATED_LEGAL_AMBIGUITY]: 'Escalated (Legal Ambiguity)',
  [REVIEW_STATUSES.CONFLICT_UNRESOLVED]: 'Conflict Unresolved (Side-by-Side)',
  [REVIEW_STATUSES.VERIFIED_FOR_UPDATE]: 'Verified for Update',
  [REVIEW_STATUSES.RESOLVED_APPLIED]: 'Resolved & Applied',
  [REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS]: 'Closed (Insufficient Basis)',
});

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'entitlementDecision',
  'individualEligibility',
  'approvedPayout',
  'autoSubmitApplication',
  'applicationSubmissionToken',
  'legalVerdict',
  'certifyCompliance',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'bankAccount',
  'bankAccountNumber',
  'ifsc',
  'ifscCode',
  'upiId',
  'phone',
  'mobile',
  'email',
  'applicantName',
  'claimantName',
  'beneficiaryName',
  'beneficiaryId',
  'claimId',
  'applicationId',
  'rationCardNumber',
  'passportNumber',
  'medicalRecord',
  'diagnosis',
  'abhaId',
  'uhid',
  'mrn',
  'homeAddress',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase()));

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value.trim());
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return NaN;
  const pa = a.trim().split('.').map(Number);
  const pb = b.trim().split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = value.trim().match(ISO_DATE_RE);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function isValidIsoDateTime(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (isValidIsoDate(trimmed)) return true;
  const match = trimmed.match(ISO_DATETIME_RE);
  if (!match) return false;
  const datePart = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidIsoDate(datePart)) return false;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (hour > 23 || minute > 59 || second > 59) return false;
  return Number.isFinite(Date.parse(trimmed));
}

export function parseTimestampMs(value) {
  if (typeof value !== 'string' || !value.trim()) return NaN;
  const trimmed = value.trim();
  if (isValidIsoDate(trimmed)) return Date.parse(`${trimmed}T00:00:00.000Z`);
  if (isValidIsoDateTime(trimmed)) return Date.parse(trimmed);
  return NaN;
}

export function daysBetweenIsoDates(olderDate, newerDate) {
  const a = parseTimestampMs(olderDate);
  const b = parseTimestampMs(newerDate);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const dayA = Math.floor(a / 86_400_000);
  const dayB = Math.floor(b / 86_400_000);
  return dayB - dayA;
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

function rotr(value, shift) {
  return (value >>> shift) | (value << (32 - shift));
}

/**
 * Pure-JS FIPS 180-4 SHA-256 hex digest (works identically in SSR, Node, jsdom, and browsers).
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

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h[0];
    let b = h[1];
    let c = h[2];
    let d = h[3];
    let e = h[4];
    let f = h[5];
    let g = h[6];
    let hh = h[7];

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

export function stableSerialize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(value[k])}`).join(',')}}`;
}

export function createProvenance(input = {}) {
  return {
    sourceName: typeof input.sourceName === 'string' ? input.sourceName.trim() : '',
    sourceUrl: typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '',
    referenceNumber: typeof input.referenceNumber === 'string' ? input.referenceNumber.trim() : '',
    publishedAt: typeof input.publishedAt === 'string' ? input.publishedAt.trim() : '',
    retrievedAt: typeof input.retrievedAt === 'string' ? input.retrievedAt.trim() : '',
    lastVerifiedDate: typeof input.lastVerifiedDate === 'string' ? input.lastVerifiedDate.trim() : '',
    documentVersion: typeof input.documentVersion === 'string' ? input.documentVersion.trim() : '',
    checksum: typeof input.checksum === 'string' ? input.checksum.trim() : '',
    checksumUnavailableReason:
      typeof input.checksumUnavailableReason === 'string'
        ? input.checksumUnavailableReason.trim()
        : '',
    contentHash: typeof input.contentHash === 'string' ? input.contentHash.trim() : '',
    previousContentHash:
      typeof input.previousContentHash === 'string' ? input.previousContentHash.trim() : '',
    retrievalStatus: input.retrievalStatus || RETRIEVAL_STATUSES.AVAILABLE,
    supersedesRecordId:
      typeof input.supersedesRecordId === 'string' ? input.supersedesRecordId.trim() : '',
    supersededBy: typeof input.supersededBy === 'string' ? input.supersededBy.trim() : '',
    isOfficialDomain: Boolean(input.isOfficialDomain),
    reviewNote: typeof input.reviewNote === 'string' ? input.reviewNote.trim() : '',
  };
}

export function computeRecordHash(record) {
  const clone = structuredClone(record || {});
  delete clone.archivedHistory;
  if (clone.provenance && typeof clone.provenance === 'object') {
    const cleanProv = { ...clone.provenance };
    delete cleanProv.contentHash;
    delete cleanProv.checksum;
    delete cleanProv.previousContentHash;
    delete cleanProv.supersededBy;
    delete cleanProv.supersedesRecordId;
    clone.provenance = cleanProv;
  }
  return sha256Hex(stableSerialize(clone));
}

export function sealRecord(record) {
  const clone = structuredClone(record);
  clone.schemaVersion = clone.schemaVersion || SCHEMA_VERSION;
  clone.dataLayer = clone.dataLayer || DATA_LAYERS.OFFICIAL;
  clone.provenance = createProvenance(clone.provenance || {});
  const hash = computeRecordHash(clone);
  clone.provenance.contentHash = hash;
  const unavailable =
    clone.provenance.retrievalStatus === RETRIEVAL_STATUSES.UNAVAILABLE ||
    clone.provenance.retrievalStatus === RETRIEVAL_STATUSES.WITHDRAWN;
  if (unavailable) {
    clone.provenance.checksum = '';
    if (!clone.provenance.checksumUnavailableReason) {
      clone.provenance.checksumUnavailableReason =
        'Upstream official endpoint was unreachable or withdrawn at retrieval time; checksum withheld rather than fabricated.';
    }
  } else if (!clone.provenance.checksum && !clone.provenance.checksumUnavailableReason) {
    clone.provenance.checksum = `sha256:${hash}`;
  }
  return clone;
}

export function assertNoForbiddenOutOfScopeClaims(obj, path = '') {
  const violations = [];
  if (!obj || typeof obj !== 'object') return violations;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      violations.push(...assertNoForbiddenOutOfScopeClaims(item, `${path}[${idx}]`));
    });
    return violations;
  }
  for (const [key, value] of Object.entries(obj)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      violations.push(`Forbidden personal/out-of-scope field "${nextPath}" is not permitted.`);
    }
    if (value && typeof value === 'object') {
      violations.push(...assertNoForbiddenOutOfScopeClaims(value, nextPath));
    }
  }
  return violations;
}

/**
 * Forward-migrates legacy v0.9.0 records to v1.0.0 without fabricating missing dates or URLs.
 */
export function migrateRecordToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    throw new Error('Cannot migrate non-object record.');
  }
  const fromVersion = rawRecord.schemaVersion || LEGACY_SCHEMA_VERSION;
  if (fromVersion === SCHEMA_VERSION) {
    return { record: structuredClone(rawRecord), migrated: false, fromVersion, toVersion: SCHEMA_VERSION };
  }
  if (fromVersion !== LEGACY_SCHEMA_VERSION) {
    throw new Error(`Unsupported schemaVersion "${fromVersion}". Supported: 0.9.0 -> 1.0.0.`);
  }
  const copy = structuredClone(rawRecord);
  const prov = copy.provenance || {};
  copy.schemaVersion = SCHEMA_VERSION;
  copy.dataLayer = copy.dataLayer || DATA_LAYERS.OFFICIAL;
  copy.provenance = createProvenance({
    sourceName: prov.sourceName || copy.sourceName || '',
    sourceUrl: prov.sourceUrl || copy.sourceUrl || '',
    referenceNumber: prov.referenceNumber || copy.orderRef || copy.referenceNumber || '',
    publishedAt: prov.publishedAt || copy.publishedDate || '',
    retrievedAt: prov.retrievedAt || copy.fetchedAt || '',
    lastVerifiedDate: prov.lastVerifiedDate || copy.verifiedDate || '',
    documentVersion: prov.documentVersion || copy.version || '1.0.0',
    checksum: prov.checksum || '',
    checksumUnavailableReason: prov.checksumUnavailableReason || '',
    retrievalStatus: prov.retrievalStatus || RETRIEVAL_STATUSES.AVAILABLE,
  });
  delete copy.sourceName;
  delete copy.sourceUrl;
  delete copy.orderRef;
  delete copy.publishedDate;
  delete copy.fetchedAt;
  delete copy.verifiedDate;
  delete copy.version;
  if (copy.entityType === ENTITY_TYPES.RULE_VERSION) {
    copy.coveredLossCategories = Array.isArray(copy.coveredLossCategories)
      ? copy.coveredLossCategories
      : [];
    copy.evidenceRequirements = Array.isArray(copy.evidenceRequirements)
      ? copy.evidenceRequirements
      : [];
    copy.formReferences = Array.isArray(copy.formReferences) ? copy.formReferences : [];
    copy.overlapFlags = Array.isArray(copy.overlapFlags) ? copy.overlapFlags : [];
    copy.documentIds = Array.isArray(copy.documentIds) ? copy.documentIds : [];
    copy.archivedHistory = Array.isArray(copy.archivedHistory) ? copy.archivedHistory : [];
  }
  return { record: copy, migrated: true, fromVersion, toVersion: SCHEMA_VERSION };
}

function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl.trim());
    if (url.protocol !== 'https:') return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function validateProvenance(provenance, { allowIncomplete = false } = {}) {
  const errors = [];
  if (!provenance || typeof provenance !== 'object') {
    return ['Missing provenance object.'];
  }
  if (!provenance.sourceName) errors.push('provenance.sourceName is required.');
  if (!allowIncomplete) {
    if (!provenance.sourceUrl) {
      errors.push('provenance.sourceUrl is required.');
    } else if (!isOfficialGovUrl(provenance.sourceUrl)) {
      errors.push('provenance.sourceUrl must use HTTPS on an official .gov.in or .nic.in domain.');
    }
    if (!provenance.referenceNumber) {
      errors.push('provenance.referenceNumber is required.');
    }
    if (!isValidSemver(provenance.documentVersion)) {
      errors.push('provenance.documentVersion must be a valid semver string (e.g. 1.0.0).');
    }
    if (!isValidIsoDateTime(provenance.publishedAt)) {
      errors.push('provenance.publishedAt must be a valid ISO date or timestamp.');
    }
    if (!isValidIsoDateTime(provenance.retrievedAt)) {
      errors.push('provenance.retrievedAt must be a valid ISO date or timestamp.');
    }
    if (!isValidIsoDate(provenance.lastVerifiedDate)) {
      errors.push('provenance.lastVerifiedDate must be a valid ISO date (YYYY-MM-DD).');
    }
    const pubMs = parseTimestampMs(provenance.publishedAt);
    const retMs = parseTimestampMs(provenance.retrievedAt);
    const verMs = parseTimestampMs(provenance.lastVerifiedDate);
    if (Number.isFinite(pubMs) && Number.isFinite(retMs) && retMs < pubMs) {
      errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
    }
    if (Number.isFinite(pubMs) && Number.isFinite(verMs) && verMs + 86_400_000 - 1 < pubMs) {
      errors.push('provenance.lastVerifiedDate cannot precede provenance.publishedAt.');
    }
    const unavailable =
      provenance.retrievalStatus === RETRIEVAL_STATUSES.UNAVAILABLE ||
      provenance.retrievalStatus === RETRIEVAL_STATUSES.WITHDRAWN;
    if (unavailable && !provenance.checksumUnavailableReason) {
      errors.push('Unavailable/withdrawn records require provenance.checksumUnavailableReason.');
    }
    if (!unavailable && !provenance.checksum && !provenance.checksumUnavailableReason) {
      errors.push('provenance.checksum or provenance.checksumUnavailableReason is required.');
    }
  } else {
    if (provenance.sourceUrl && !isOfficialGovUrl(provenance.sourceUrl)) {
      errors.push('provenance.sourceUrl must use HTTPS on an official .gov.in or .nic.in domain.');
    }
    if (provenance.publishedAt && !isValidIsoDateTime(provenance.publishedAt)) {
      errors.push('provenance.publishedAt is not a valid calendar date.');
    }
    if (provenance.retrievedAt && !isValidIsoDateTime(provenance.retrievedAt)) {
      errors.push('provenance.retrievedAt is not a valid calendar date.');
    }
    if (provenance.lastVerifiedDate && !isValidIsoDate(provenance.lastVerifiedDate)) {
      errors.push('provenance.lastVerifiedDate is not a valid calendar date.');
    }
  }
  if (!Object.values(RETRIEVAL_STATUSES).includes(provenance.retrievalStatus)) {
    errors.push(`Invalid provenance.retrievalStatus "${provenance.retrievalStatus}".`);
  }
  return errors;
}

/**
 * Validates any reusable entity defined in ENTITY_TYPES.
 */
export function validateEntity(record, { allowIncompleteProvenance = false } = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Entity must be an object.'] };
  }
  errors.push(...assertNoForbiddenOutOfScopeClaims(record));

  if (!SUPPORTED_SCHEMA_VERSIONS.includes(record.schemaVersion)) {
    errors.push(`Unsupported schemaVersion "${record.schemaVersion}". Expected ${SCHEMA_VERSION}.`);
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Entity id is required.');
  }
  if (!Object.values(ENTITY_TYPES).includes(record.entityType)) {
    errors.push(`Unsupported entityType "${record.entityType}".`);
    return { valid: false, errors };
  }
  if (record.dataLayer && record.dataLayer !== DATA_LAYERS.OFFICIAL) {
    errors.push('Normalized schema entities must declare dataLayer "official".');
  }

  errors.push(...validateProvenance(record.provenance, { allowIncomplete: allowIncompleteProvenance }));

  switch (record.entityType) {
    case ENTITY_TYPES.AUTHORITY:
      if (!record.name) errors.push('authority.name is required.');
      if (!record.jurisdictionLevel || !Object.values(JURISDICTION_LEVELS).includes(record.jurisdictionLevel)) {
        errors.push('authority.jurisdictionLevel is invalid.');
      }
      if (!record.officialPortalUrl || !isOfficialGovUrl(record.officialPortalUrl)) {
        errors.push('authority.officialPortalUrl must be an HTTPS .gov.in or .nic.in URL.');
      }
      break;

    case ENTITY_TYPES.JURISDICTION:
      if (!record.code || !record.name) errors.push('jurisdiction.code and name are required.');
      if (!Object.values(JURISDICTION_LEVELS).includes(record.level)) {
        errors.push('jurisdiction.level is invalid.');
      }
      if (record.level !== JURISDICTION_LEVELS.CENTRAL && !record.parentJurisdictionId) {
        errors.push('Non-central jurisdiction requires parentJurisdictionId.');
      }
      break;

    case ENTITY_TYPES.PROGRAMME:
      if (!record.code || !record.name) errors.push('programme.code and name are required.');
      if (!Object.values(PROGRAMME_KINDS).includes(record.kind)) {
        errors.push('programme.kind must be "programme" or "facility".');
      }
      if (!record.authorityId || !record.jurisdictionId) {
        errors.push('programme requires authorityId and jurisdictionId.');
      }
      break;

    case ENTITY_TYPES.EFFECTIVE_PERIOD:
      if (!record.label) errors.push('effective_period.label is required.');
      if (!Object.values(PERIOD_KINDS).includes(record.periodKind)) {
        errors.push('effective_period.periodKind is invalid.');
      }
      if (!isValidIsoDate(record.effectiveFrom)) {
        errors.push('effective_period.effectiveFrom must be a valid YYYY-MM-DD date.');
      }
      if (record.effectiveTo) {
        if (!isValidIsoDate(record.effectiveTo)) {
          errors.push('effective_period.effectiveTo must be a valid YYYY-MM-DD date.');
        } else if (
          isValidIsoDate(record.effectiveFrom) &&
          parseTimestampMs(record.effectiveTo) < parseTimestampMs(record.effectiveFrom)
        ) {
          errors.push('effective_period.effectiveTo cannot precede effectiveFrom.');
        }
      }
      if (record.graceEndDate && !isValidIsoDate(record.graceEndDate)) {
        errors.push('effective_period.graceEndDate must be a valid YYYY-MM-DD date.');
      }
      break;

    case ENTITY_TYPES.DOCUMENT:
      if (!record.logicalSeriesId || !record.title || !record.referenceNumber) {
        errors.push('document requires logicalSeriesId, title, and referenceNumber.');
      }
      if (!Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
        errors.push('document.documentType is invalid.');
      }
      if (!record.authorityId || !record.jurisdictionId || !record.programmeId || !record.effectivePeriodId) {
        errors.push('document requires authorityId, jurisdictionId, programmeId, and effectivePeriodId.');
      }
      break;

    case ENTITY_TYPES.STATUS:
      if (!record.logicalSeriesId || !record.subjectId) {
        errors.push('status requires logicalSeriesId and subjectId.');
      }
      if (!Object.values(OPERATIONAL_STATUSES).includes(record.operationalState)) {
        errors.push('status.operationalState is invalid.');
      }
      if (!record.authorityId || !record.jurisdictionId || !record.programmeId || !record.effectivePeriodId) {
        errors.push('status requires authorityId, jurisdictionId, programmeId, and effectivePeriodId.');
      }
      if (!Array.isArray(record.supportingDocumentIds) || record.supportingDocumentIds.length === 0) {
        errors.push('status.supportingDocumentIds must cite at least one document.');
      }
      break;

    case ENTITY_TYPES.APPEAL_ROUTE:
      if (!record.logicalSeriesId || !record.title) {
        errors.push('appeal_route requires logicalSeriesId and title.');
      }
      if (!record.authorityId || !record.jurisdictionId || !record.programmeId || !record.effectivePeriodId) {
        errors.push('appeal_route requires authorityId, jurisdictionId, programmeId, and effectivePeriodId.');
      }
      if (!Array.isArray(record.tiers) || record.tiers.length === 0) {
        errors.push('appeal_route.tiers must include at least one review/appeal channel.');
      } else {
        record.tiers.forEach((tier, idx) => {
          if (!tier?.deskTitle || !tier?.filingWindow) {
            errors.push(`appeal_route.tiers[${idx}] requires deskTitle and filingWindow.`);
          }
        });
      }
      if (!Array.isArray(record.supportingDocumentIds) || record.supportingDocumentIds.length === 0) {
        errors.push('appeal_route.supportingDocumentIds must cite at least one document.');
      }
      break;

    case ENTITY_TYPES.RULE_VERSION:
      if (!record.logicalSeriesId || !record.ruleCode || !record.title) {
        errors.push('rule_version requires logicalSeriesId, ruleCode, and title.');
      }
      if (!record.authorityId || !record.jurisdictionId || !record.programmeId || !record.effectivePeriodId) {
        errors.push('rule_version requires authorityId, jurisdictionId, programmeId, and effectivePeriodId.');
      }
      if (!record.appealRouteId || !record.statusId) {
        errors.push('rule_version requires appealRouteId and statusId.');
      }
      if (!Array.isArray(record.eventTypes) || record.eventTypes.length === 0) {
        errors.push('rule_version.eventTypes must be non-empty.');
      } else {
        record.eventTypes.forEach((evt) => {
          if (!Object.values(DISASTER_EVENT_TYPES).includes(evt)) {
            errors.push(`Invalid disaster event type "${evt}".`);
          }
        });
      }
      if (!Array.isArray(record.coveredLossCategories) || record.coveredLossCategories.length === 0) {
        errors.push('rule_version.coveredLossCategories must be non-empty.');
      } else {
        record.coveredLossCategories.forEach((cat) => {
          if (!Object.values(LOSS_CATEGORIES).includes(cat)) {
            errors.push(`Invalid loss category "${cat}".`);
          }
        });
      }
      if (!Array.isArray(record.evidenceRequirements) || record.evidenceRequirements.length === 0) {
        errors.push('rule_version.evidenceRequirements must list required evidence items.');
      }
      if (!Array.isArray(record.documentIds) || record.documentIds.length === 0) {
        errors.push('rule_version.documentIds must cite at least one official document.');
      }
      break;

    default:
      break;
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Checks whether a jurisdiction belongs inside an authority's covered jurisdiction boundary.
 */
export function checkJurisdictionBoundary(authority, jurisdiction, jurisdictionsById = new Map()) {
  if (!authority || !jurisdiction) {
    return { aligned: false, reason: 'Authority or jurisdiction record missing.' };
  }
  const covered = Array.isArray(authority.coveredJurisdictionIds)
    ? authority.coveredJurisdictionIds
    : [];
  if (authority.jurisdictionLevel === JURISDICTION_LEVELS.CENTRAL) {
    return { aligned: true, reason: 'Central authority covers Union framework nationwide.' };
  }
  let current = jurisdiction;
  const visited = new Set();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    if (covered.includes(current.id)) {
      return { aligned: true, reason: `Matched within ${authority.shortName || authority.name} scope.` };
    }
    current = current.parentJurisdictionId ? jurisdictionsById.get(current.parentJurisdictionId) : null;
  }
  return {
    aligned: false,
    reason: `Jurisdiction "${jurisdiction.name}" is outside ${authority.shortName || authority.name}'s covered boundary.`,
  };
}

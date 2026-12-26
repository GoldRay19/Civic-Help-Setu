/**
 * Normalized entities, jurisdiction relationships, versioned record contracts,
 * provenance helpers, and out-of-scope / PII guards for the
 * Public Works Completion Certificate & Defect Liability Period Disclosure Explorer (#5599).
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
});

export const DATA_LAYER_LABELS = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: 'Official Record',
  [DATA_LAYERS.DERIVED]: 'Derived Timeline / Analysis',
  [DATA_LAYERS.COMMUNITY]: 'Community Submission (Unverified)',
});

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'jurisdiction',
  'work_order',
  'completion_certificate',
  'inspection_record',
  'defect_liability_clause',
  'maintenance_handover',
  'derived_assessment',
]);

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_provenance',
]);

export const HEALTH_STATUSES = Object.freeze({
  MISSING_PROVENANCE: 'missing_provenance',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  STALE: 'stale',
  REVIEW_DUE_SOON: 'review_due_soon',
  CURRENT: 'current',
});

export const HEALTH_STATUS_LABELS = Object.freeze({
  [HEALTH_STATUSES.CURRENT]: 'Current',
  [HEALTH_STATUSES.REVIEW_DUE_SOON]: 'Review Due Soon',
  [HEALTH_STATUSES.STALE]: 'Stale (>90d)',
  [HEALTH_STATUSES.CONFLICTING]: 'Conflicting Official Claims',
  [HEALTH_STATUSES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATUSES.MISSING_PROVENANCE]: 'Missing Provenance',
});

export const WORK_CATEGORIES = Object.freeze([
  'road_resurfacing',
  'stormwater_drainage',
  'bridge_culvert',
  'public_building',
  'footpath_streetscape',
  'water_pipeline_restoration',
]);

export const WORK_CATEGORY_LABELS = Object.freeze({
  road_resurfacing: 'Road Resurfacing & Carriageway',
  stormwater_drainage: 'Stormwater Drainage & Nala',
  bridge_culvert: 'Bridge & Culvert Strengthening',
  public_building: 'Public Building Civil Works',
  footpath_streetscape: 'Footpath & Accessible Streetscape',
  water_pipeline_restoration: 'Trench & Road Restoration',
});

export const WORK_ORDER_STATUSES = Object.freeze([
  'issued',
  'in_progress',
  'substantially_completed',
  'completed_certified',
  'foreclosed',
  'unavailable',
]);

export const WORK_ORDER_STATUS_LABELS = Object.freeze({
  issued: 'Work Order Issued',
  in_progress: 'Execution In Progress',
  substantially_completed: 'Substantially Completed (Reported)',
  completed_certified: 'Completed & Certified',
  foreclosed: 'Foreclosed / Closed',
  unavailable: 'Status Unavailable',
});

export const COMPLETION_CERTIFICATE_STATUSES = Object.freeze([
  'not_issued',
  'provisional_issued',
  'final_issued',
  'withdrawn',
  'unavailable',
]);

export const COMPLETION_CERTIFICATE_LABELS = Object.freeze({
  not_issued: 'Not Issued / Pending (Not Proof of Irregularity)',
  provisional_issued: 'Provisional / Substantive CC Issued',
  final_issued: 'Final Completion Certificate Issued',
  withdrawn: 'Certificate Notice Withdrawn',
  unavailable: 'Certificate Record Unavailable',
});

export const CERTIFICATE_TYPES = Object.freeze([
  'provisional',
  'partial',
  'final',
  'substantive_completion',
]);

export const INSPECTION_STAGES = Object.freeze([
  'pre_completion',
  'final_completion_check',
  'dlp_periodic_audit',
  'monsoon_post_defect_check',
  'handover_joint_inspection',
]);

export const INSPECTION_OUTCOMES = Object.freeze([
  'satisfactory',
  'rectification_ordered',
  'defects_noted',
  're_inspection_pending',
  'inconclusive',
  'unavailable',
]);

export const INSPECTION_OUTCOME_LABELS = Object.freeze({
  satisfactory: 'Satisfactory (Per Inspection Record)',
  rectification_ordered: 'Rectification Ordered',
  defects_noted: 'Defects Noted During DLP',
  re_inspection_pending: 'Re-Inspection Pending',
  inconclusive: 'Inconclusive / Further Check Needed',
  unavailable: 'Inspection Record Unavailable',
});

export const DLP_CONTRACT_STATUSES = Object.freeze([
  'not_applicable_yet',
  'active_per_contract',
  'extended_per_order',
  'expired_per_contract',
  'disputed',
  'unavailable',
]);

export const DLP_CONTRACT_STATUS_LABELS = Object.freeze({
  not_applicable_yet: 'Not Active Yet (Awaiting Completion Date)',
  active_per_contract: 'Active Per Contract Clause',
  extended_per_order: 'Extended Per Official Order',
  expired_per_contract: 'Contractual DLP Term Completed',
  disputed: 'Conflicting / Disputed DLP Terms',
  unavailable: 'DLP Record Unavailable',
});

export const DLP_START_BASES = Object.freeze([
  'from_provisional_completion',
  'from_final_completion',
  'from_handover_date',
  'contract_date_fixed',
  'unspecified',
]);

export const HANDOVER_STATUSES = Object.freeze([
  'not_handed_over',
  'provisional_handover',
  'final_handover_completed',
  'handover_pending_rectification',
  'disputed',
  'unavailable',
]);

export const HANDOVER_STATUS_LABELS = Object.freeze({
  not_handed_over: 'Not Yet Handed Over',
  provisional_handover: 'Provisional Maintenance Transfer',
  final_handover_completed: 'Final Maintenance Handover Completed',
  handover_pending_rectification: 'Handover Pending Defect Rectification',
  disputed: 'Handover Responsibility Disputed',
  unavailable: 'Handover Record Unavailable',
});

export const HANDOVER_PHASES = Object.freeze([
  'provisional_maintenance_transfer',
  'post_dlp_permanent_handover',
  'inter_agency_transfer',
]);

export const REVIEW_CATEGORIES = Object.freeze([
  'conflict',
  'stale_record',
  'missing_or_unavailable_source',
  'jurisdiction_boundary_mismatch',
  'community_correction',
  'sensitive_redaction_hold',
]);

export const REVIEW_CATEGORY_LABELS = Object.freeze({
  conflict: 'Official Record Conflict',
  stale_record: 'Stale Record (>90d)',
  missing_or_unavailable_source: 'Missing / Unavailable Source',
  jurisdiction_boundary_mismatch: 'Jurisdiction Boundary Mismatch',
  community_correction: 'Community Observation / Correction',
  sensitive_redaction_hold: 'Sensitive Data Redaction Hold',
});

export const REVIEW_STATUSES = Object.freeze([
  'queued',
  'under_review',
  'needs_official_source',
  'held_sensitive',
  'conflict_unresolved',
  'verified_for_update',
  'resolved_applied',
  'rejected',
]);

export const REVIEW_STATUS_LABELS = Object.freeze({
  queued: 'Queued',
  under_review: 'Under Editorial Review',
  needs_official_source: 'Needs Official Source Link',
  held_sensitive: 'Held (Sensitive Info Redacted)',
  conflict_unresolved: 'Conflict Preserved Side-by-Side',
  verified_for_update: 'Verified for Official Update',
  resolved_applied: 'Resolved & Applied',
  rejected: 'Rejected',
});

export const OFFICIAL_GOVERNMENT_DOMAIN_PATTERN = /\.(gov\.in|nic\.in|gov|nic)$/i;
export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Keys strictly forbidden anywhere in records or exports to protect
 * engineer, resident, complainant, and worker privacy.
 */
export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'aadhaar_number',
  'pan',
  'panNumber',
  'pan_number',
  'phone',
  'phoneNumber',
  'phone_number',
  'mobile',
  'mobileNumber',
  'email',
  'emailAddress',
  'personalName',
  'personal_name',
  'engineerName',
  'engineer_name',
  'inspectorPersonalName',
  'complainantName',
  'complainant_name',
  'residentName',
  'resident_name',
  'homeAddress',
  'home_address',
  'houseNumber',
  'house_number',
  'exactCoordinates',
  'exact_coordinates',
  'bankAccount',
  'bank_account',
  'ifsc',
  'ifscCode',
  'upiId',
  'upi_id',
  'password',
  'authToken',
  'sessionToken',
]);

/**
 * Keys forbidden to enforce Issue #5599 out-of-scope rules:
 * no automatic government submissions, no legal determinations or
 * irregularity verdicts, and no claims of official endorsement.
 */
export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'legalDetermination',
  'legal_determination',
  'irregularityVerdict',
  'irregularity_verdict',
  'irregularityProof',
  'irregularity_proof',
  'corruptionVerdict',
  'corruption_verdict',
  'blacklistOrderDecision',
  'officialEndorsement',
  'official_endorsement',
  'autoSubmittedToGovernment',
  'auto_submitted_to_government',
  'governmentFilingReceipt',
]);

export const ALL_FORBIDDEN_KEYS = Object.freeze([
  ...FORBIDDEN_PII_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS,
]);

const FORBIDDEN_KEY_SET = new Set(ALL_FORBIDDEN_KEYS.map((k) => k.toLowerCase()));

/**
 * Pure JavaScript FIPS 180-4 SHA-256 implementation (browser + SSR safe, zero Node globals).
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

function utf8ToBytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const encoded = unescape(encodeURIComponent(str));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    out[i] = encoded.charCodeAt(i);
  }
  return out;
}

export function computeSha256Hex(input) {
  const bytes = utf8ToBytes(String(input ?? ''));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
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
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function canonicalJson(value, ignoredKeys = new Set(['archivedHistory', 'contentHash'])) {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalJson(item, ignoredKeys));
  }
  if (!value || typeof value !== 'object') return value;
  const out = {};
  Object.keys(value)
    .sort()
    .forEach((key) => {
      if (ignoredKeys.has(key)) return;
      out[key] = canonicalJson(value[key], ignoredKeys);
    });
  return out;
}

export function computeRecordHash(record) {
  return computeSha256Hex(JSON.stringify(canonicalJson(record)));
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_PATTERN.test(value.trim());
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return 0;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function isValidIsoDateTime(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_PATTERN.test(value.trim())) return false;
  const datePart = value.trim().slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() + 1 !== m ||
    parsed.getUTCDate() !== d
  ) {
    return false;
  }
  return !Number.isNaN(Date.parse(value.trim()));
}

export function parseTimestampMs(value) {
  if (!value || !isValidIsoDateTime(value)) return NaN;
  const trimmed = value.trim();
  const normalized = ISO_DATE_PATTERN.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed;
  return Date.parse(normalized);
}

export function isSafeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isOfficialGovernmentUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return (
      parsed.protocol === 'https:' &&
      OFFICIAL_GOVERNMENT_DOMAIN_PATTERN.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function findForbiddenKeys(obj, prefix = '') {
  if (!obj || typeof obj !== 'object') return [];
  const hits = [];
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      hits.push(...findForbiddenKeys(item, `${prefix}[${idx}]`));
    });
    return hits;
  }
  Object.keys(obj).forEach((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      hits.push(path);
    }
    const val = obj[key];
    if (val && typeof val === 'object') {
      hits.push(...findForbiddenKeys(val, path));
    }
  });
  return hits;
}

export function slugPart(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Deterministic hierarchical jurisdiction key: stateCode/district/ulbOrBlock/wardOrZone
 */
export function buildJurisdictionKey({
  stateCode = '',
  district = '',
  ulbOrBlock = '',
  wardOrZone = '',
} = {}) {
  return [stateCode, district, ulbOrBlock, wardOrZone]
    .map(slugPart)
    .filter(Boolean)
    .join('/');
}

/**
 * Verifies whether a candidate jurisdiction stays within a parent or authority boundary.
 * Used to catch cross-district/cross-state misattributions and flag inter-agency handovers.
 */
export function checkJurisdictionBoundary(authority, jurisdiction, options = {}) {
  const { allowCrossJurisdictionHandover = false, handoverToAuthority = null } = options;
  if (!authority || !jurisdiction) {
    return {
      withinBoundary: false,
      boundaryStatus: 'missing_link',
      reason: 'Missing authority or jurisdiction record; boundary cannot be verified.',
    };
  }

  const authState = slugPart(authority.stateCode || authority.state);
  const jurState = slugPart(jurisdiction.stateCode || jurisdiction.state);
  if (authState && jurState && authState !== jurState) {
    return {
      withinBoundary: false,
      boundaryStatus: 'state_mismatch',
      reason: `State boundary mismatch: authority operates in "${authority.stateCode || authority.state}" while location is in "${jurisdiction.stateCode || jurisdiction.state}".`,
    };
  }

  const authDistrict = slugPart(authority.district);
  const jurDistrict = slugPart(jurisdiction.district);
  const isStatewideAuthority =
    authority.jurisdictionScope === 'statewide' || authDistrict === 'statewide';

  if (!isStatewideAuthority && authDistrict && jurDistrict && authDistrict !== jurDistrict) {
    return {
      withinBoundary: false,
      boundaryStatus: 'district_mismatch',
      reason: `District boundary mismatch: authority "${authority.name}" covers "${authority.district}" but work site is mapped to "${jurisdiction.district}".`,
    };
  }

  if (
    handoverToAuthority &&
    slugPart(handoverToAuthority.id) !== slugPart(authority.id)
  ) {
    const toState = slugPart(handoverToAuthority.stateCode || handoverToAuthority.state);
    const toDistrict = slugPart(handoverToAuthority.district);
    const toStatewide =
      handoverToAuthority.jurisdictionScope === 'statewide' || toDistrict === 'statewide';
    if (toState && jurState && toState !== jurState) {
      return {
        withinBoundary: false,
        boundaryStatus: 'handover_state_mismatch',
        reason: `Handover authority "${handoverToAuthority.name}" is outside state "${jurisdiction.state}".`,
      };
    }
    if (!toStatewide && toDistrict && jurDistrict && toDistrict !== jurDistrict) {
      return {
        withinBoundary: false,
        boundaryStatus: 'handover_district_mismatch',
        reason: `Handover authority "${handoverToAuthority.name}" covers "${handoverToAuthority.district}", outside "${jurisdiction.district}".`,
      };
    }
    if (allowCrossJurisdictionHandover || isStatewideAuthority) {
      return {
        withinBoundary: true,
        boundaryStatus: 'inter_agency_handover',
        reason: `Inter-agency transfer verified within ${jurisdiction.district}, ${jurisdiction.state}.`,
      };
    }
  }

  return {
    withinBoundary: true,
    boundaryStatus: isStatewideAuthority ? 'state_to_local_aligned' : 'aligned',
    reason: `Aligned within ${jurisdiction.wardOrZone || jurisdiction.ulbOrBlock}, ${jurisdiction.district}.`,
  };
}

export function createProvenance({
  sourceName = '',
  sourceUrl = '',
  publishedAt = '',
  retrievedAt = '',
  lastVerifiedDate = '',
  documentVersion = '1.0.0',
  retrievalStatus = 'verified',
  checksum = '',
  checksumUnavailableReason = '',
  supersedesRecordId = null,
  supersededBy = null,
  notes = '',
} = {}) {
  return {
    sourceName,
    sourceUrl,
    publishedAt,
    retrievedAt,
    lastVerifiedDate: lastVerifiedDate || (retrievedAt ? String(retrievedAt).slice(0, 10) : ''),
    documentVersion,
    retrievalStatus,
    checksum: checksum || '',
    checksumUnavailableReason: checksumUnavailableReason || '',
    supersedesRecordId,
    supersededBy,
    notes,
  };
}

/**
 * Seals an immutable record snapshot with a deterministic SHA-256 contentHash
 * and provenance checksum if none is provided (unless unavailable reason is set).
 */
export function sealRecord(record) {
  const clone = structuredClone(record);
  const hash = computeRecordHash(clone);
  if (clone.provenance && !clone.provenance.checksum && !clone.provenance.checksumUnavailableReason) {
    clone.provenance.checksum = hash;
  }
  clone.contentHash = hash;
  return clone;
}

/**
 * Migrates legacy v0.9.0 records cleanly into v1.0.0 without inferring
 * missing completion certificates, DLP end dates, or maintenance handovers.
 */
export function migrateRecordToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    throw new Error('Cannot migrate non-object record.');
  }
  if (rawRecord.schemaVersion === SCHEMA_VERSION) {
    return { record: structuredClone(rawRecord), migrated: false, fromVersion: SCHEMA_VERSION, toVersion: SCHEMA_VERSION };
  }
  if (!SUPPORTED_LEGACY_VERSIONS.includes(rawRecord.schemaVersion)) {
    throw new Error(`Unsupported legacy schemaVersion: ${String(rawRecord.schemaVersion)}`);
  }

  const copy = structuredClone(rawRecord);
  const legacyTypeMap = {
    project: 'work_order',
    location: 'jurisdiction',
    status: 'derived_assessment',
  };
  const nextEntityType = legacyTypeMap[copy.entityType] || copy.entityType;
  const layerMap = {
    official: DATA_LAYERS.OFFICIAL,
    derived: DATA_LAYERS.DERIVED,
    public_submission: DATA_LAYERS.COMMUNITY,
    community: DATA_LAYERS.COMMUNITY,
  };
  const nextLayer = layerMap[copy.dataLayer || copy.layer] || DATA_LAYERS.OFFICIAL;

  const provenance = copy.provenance
    ? createProvenance(copy.provenance)
    : createProvenance({
        sourceName: copy.sourceName || '',
        sourceUrl: copy.sourceUrl || '',
        publishedAt: copy.publishedAt || '',
        retrievedAt: copy.retrievedAt || '',
        lastVerifiedDate: copy.lastVerifiedDate || copy.reviewedAt || '',
        documentVersion: copy.documentVersion || '1.0.0',
        retrievalStatus: copy.retrievalStatus || 'verified',
        checksum: copy.checksum || '',
      });

  const migrated = {
    ...copy,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: rawRecord.schemaVersion,
    entityType: nextEntityType,
    dataLayer: nextLayer,
    logicalSeriesId: copy.logicalSeriesId || copy.id,
    effectiveFrom: copy.effectiveFrom || provenance.publishedAt || null,
    effectiveTo: copy.effectiveTo ?? null,
    provenance,
    archivedHistory: Array.isArray(copy.archivedHistory) ? copy.archivedHistory : [],
  };

  if (nextEntityType === 'work_order') {
    migrated.completionCertificateStatus =
      copy.completionCertificateStatus || (copy.hasCompletionCertificate ? 'final_issued' : 'unavailable');
    migrated.dlpStatusContractFact = copy.dlpStatusContractFact || 'unavailable';
    migrated.handoverStatus = copy.handoverStatus || 'unavailable';
    migrated.jurisdictionId = copy.jurisdictionId || copy.locationId || '';
    delete migrated.hasCompletionCertificate;
    delete migrated.locationId;
  }

  delete migrated.layer;
  delete migrated.sourceName;
  delete migrated.sourceUrl;
  delete migrated.publishedAt;
  delete migrated.retrievedAt;
  delete migrated.reviewedAt;
  delete migrated.documentVersion;
  delete migrated.retrievalStatus;

  return {
    record: migrated,
    migrated: true,
    fromVersion: rawRecord.schemaVersion,
    toVersion: SCHEMA_VERSION,
  };
}

const IGNORED_DIFF_KEYS = new Set(['archivedHistory', 'contentHash', 'migratedFromVersion']);

function flattenForDiff(obj, prefix = '', out = {}) {
  if (!obj || typeof obj !== 'object') return out;
  Object.keys(obj)
    .sort()
    .forEach((key) => {
      if (IGNORED_DIFF_KEYS.has(key)) return;
      const path = prefix ? `${prefix}.${key}` : key;
      const val = obj[key];
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        flattenForDiff(val, path, out);
      } else {
        out[path] = val;
      }
    });
  return out;
}

/**
 * Deterministic field-level diff between an archived revision and the current record.
 */
export function diffRecordVersions(previousSnapshot, currentSnapshot) {
  const prevFlat = flattenForDiff(previousSnapshot || {});
  const currFlat = flattenForDiff(currentSnapshot || {});
  const allKeys = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(currFlat)])).sort();
  const changes = [];

  allKeys.forEach((field) => {
    const before = prevFlat[field];
    const after = currFlat[field];
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes.push({ field, before: before ?? null, after: after ?? null });
    }
  });

  return {
    previousVersion: previousSnapshot?.provenance?.documentVersion || '0.0.0',
    currentVersion: currentSnapshot?.provenance?.documentVersion || '0.0.0',
    previousEffectiveFrom: previousSnapshot?.effectiveFrom || null,
    currentEffectiveFrom: currentSnapshot?.effectiveFrom || null,
    hasChanges: changes.length > 0,
    changes,
  };
}

/**
 * @file ingestion.js
 * @description Ingestion validation, pure-JS FIPS 180-4 SHA-256 checksums, duplicate detection,
 * version superseding (archivedHistory), referential integrity checks, and source-health
 * monitoring for the Municipal Drainage Outfall & Maintenance Responsibility Directory (#5629).
 */

import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  FORBIDDEN_SENSITIVE_KEYS,
  JURISDICTION_BASES,
  MAINTENANCE_STATUSES,
  RETRIEVAL_STATUSES,
  ASSET_TYPES,
  hasOfficialResponsibilityBasis,
} from './schemas.js';

const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.maharashtra.gov.in',
  '.karnataka.gov.in',
  '.tn.gov.in',
  '.indianrailways.gov.in',
]);

const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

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

function encodeUtf8(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(String(str));
  }
  const utf8 = [];
  const text = String(str);
  for (let i = 0; i < text.length; i += 1) {
    let charCode = text.charCodeAt(i);
    if (charCode < 0x80) {
      utf8.push(charCode);
    } else if (charCode < 0x800) {
      utf8.push(0xc0 | (charCode >> 6), 0x80 | (charCode & 0x3f));
    } else if (charCode < 0xd800 || charCode >= 0xe000) {
      utf8.push(
        0xe0 | (charCode >> 12),
        0x80 | ((charCode >> 6) & 0x3f),
        0x80 | (charCode & 0x3f),
      );
    } else {
      i += 1;
      charCode = 0x10000 + (((charCode & 0x3ff) << 10) | (text.charCodeAt(i) & 0x3ff));
      utf8.push(
        0xf0 | (charCode >> 18),
        0x80 | ((charCode >> 12) & 0x3f),
        0x80 | ((charCode >> 6) & 0x3f),
        0x80 | (charCode & 0x3f),
      );
    }
  }
  return new Uint8Array(utf8);
}

/**
 * Pure-JavaScript FIPS 180-4 SHA-256 hex digest (browser + SSR safe, zero Node crypto dependency).
 */
export function sha256Hex(input) {
  const bytes = encodeUtf8(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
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
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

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
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(',')}}`;
}

/**
 * Computes a deterministic SHA-256 digest for a record while excluding mutable
 * provenance digest/history bookkeeping fields so verification is repeatable.
 */
export function computeRecordChecksum(record) {
  if (!record || typeof record !== 'object') {
    throw new TypeError('Record must be an object to compute checksum.');
  }
  const clone = { ...record };
  delete clone.archivedHistory;
  if (clone.provenance && typeof clone.provenance === 'object') {
    const provClone = { ...clone.provenance };
    delete provClone.checksumSha256;
    delete provClone.supersededBy;
    clone.provenance = provClone;
  }
  return sha256Hex(stableStringify(clone));
}

export function verifyDocumentChecksum(record) {
  const expected = record?.provenance?.checksumSha256;
  if (!expected) {
    return { valid: false, status: 'missing', expected: null, computed: null };
  }
  const computed = computeRecordChecksum(record);
  return {
    valid: expected === computed,
    status: expected === computed ? 'verified' : 'mismatch',
    expected,
    computed,
  };
}

export function isOfficialGovernmentUrl(urlString) {
  if (!urlString || typeof urlString !== 'string') return false;
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix) || host === suffix.slice(1));
  } catch {
    return false;
  }
}

export function isValidIsoDate(value) {
  if (!value || typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const ts = Date.parse(value.trim());
  return Number.isFinite(ts);
}

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function findForbiddenKeys(obj, prefix = '', hits = []) {
  if (!obj || typeof obj !== 'object') return hits;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => findForbiddenKeys(item, `${prefix}[${idx}]`, hits));
    return hits;
  }
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_SENSITIVE_KEYS.includes(key)) {
      hits.push(path);
    }
    if (value && typeof value === 'object') {
      findForbiddenKeys(value, path, hits);
    }
  }
  return hits;
}

/**
 * Validates a normalized record before ingestion. Returns `{ valid, errors, warnings }`.
 */
export function validateRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be a non-null object.'], warnings };
  }

  const forbiddenHits = findForbiddenKeys(record);
  if (forbiddenHits.length > 0) {
    errors.push(
      `Sensitive or out-of-scope fields are prohibited: ${forbiddenHits.join(', ')}.`,
    );
  }

  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Missing required field: id.');
  }
  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType: ${String(record.entityType)}.`);
  }
  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer: ${String(record.dataLayer)}.`);
  }

  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance object.');
  } else {
    if (!prov.sourceName || !String(prov.sourceName).trim()) {
      errors.push('provenance.sourceName is required.');
    }
    if (!SEMVER_RE.test(String(prov.documentVersion || ''))) {
      errors.push(`provenance.documentVersion must be semver (got ${prov.documentVersion}).`);
    }
    if (!RETRIEVAL_STATUSES.includes(prov.retrievalStatus)) {
      errors.push(`Invalid provenance.retrievalStatus: ${prov.retrievalStatus}.`);
    }
    if (prov.publishedAt && !isValidIsoDate(prov.publishedAt)) {
      errors.push(`Invalid provenance.publishedAt ISO date: ${prov.publishedAt}.`);
    }
    if (prov.retrievedAt && !isValidIsoDate(prov.retrievedAt)) {
      errors.push(`Invalid provenance.retrievedAt ISO date: ${prov.retrievedAt}.`);
    }
    if (prov.lastVerifiedAt && !isValidIsoDate(prov.lastVerifiedAt)) {
      errors.push(`Invalid provenance.lastVerifiedAt ISO date: ${prov.lastVerifiedAt}.`);
    }

    if (prov.publishedAt && prov.retrievedAt && isValidIsoDate(prov.publishedAt) && isValidIsoDate(prov.retrievedAt)) {
      if (Date.parse(prov.retrievedAt) < Date.parse(prov.publishedAt)) {
        errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
      }
    }
    if (prov.publishedAt && prov.lastVerifiedAt && isValidIsoDate(prov.publishedAt) && isValidIsoDate(prov.lastVerifiedAt)) {
      if (Date.parse(prov.lastVerifiedAt) < Date.parse(prov.publishedAt)) {
        errors.push('provenance.lastVerifiedAt cannot precede provenance.publishedAt.');
      }
    }

    if (record.dataLayer === DATA_LAYERS.OFFICIAL) {
      if (prov.sourceUrl && !isOfficialGovernmentUrl(prov.sourceUrl)) {
        errors.push(
          `Official records must reference an HTTPS .gov.in or .nic.in URL (got ${prov.sourceUrl}).`,
        );
      }
      if (!prov.sourceUrl && prov.retrievalStatus !== 'missing') {
        warnings.push('Official record has no sourceUrl; mark retrievalStatus as missing or attach an official link.');
      }
      if (!prov.lastVerifiedAt) {
        warnings.push('Official record is missing lastVerifiedAt date.');
      }
      if (!prov.checksumSha256) {
        warnings.push('Official record is missing checksumSha256 digest.');
      }
    }
  }

  if (record.entityType === 'authority') {
    if (!record.name) errors.push('authority.name is required.');
    if (!record.shortCode) errors.push('authority.shortCode is required.');
    if (record.officialPortalUrl && !isOfficialGovernmentUrl(record.officialPortalUrl)) {
      errors.push(`authority.officialPortalUrl must be HTTPS .gov.in/.nic.in (${record.officialPortalUrl}).`);
    }
  }

  if (record.entityType === 'asset') {
    if (!record.name) errors.push('asset.name is required.');
    if (!ASSET_TYPES.includes(record.assetType)) {
      errors.push(`Invalid asset.assetType: ${record.assetType}.`);
    }
    if (!JURISDICTION_BASES.includes(record.jurisdictionBasis)) {
      errors.push(`Invalid asset.jurisdictionBasis: ${record.jurisdictionBasis}.`);
    }
    if (!MAINTENANCE_STATUSES.includes(record.maintenanceStatus)) {
      errors.push(`Invalid asset.maintenanceStatus: ${record.maintenanceStatus}.`);
    }
    if (record.jurisdictionBasis === 'inferred_boundary' && record.managingAuthorityId) {
      errors.push(
        'Assets with inferred_boundary must not populate managingAuthorityId; use candidateAuthorityIds so inferred responsibility is not mislabelled as official.',
      );
    }
    if (record.jurisdictionBasis === 'inferred_boundary' && record.dataLayer === DATA_LAYERS.OFFICIAL) {
      errors.push('Assets with inferred_boundary must use dataLayer: "derived".');
    }
    if (record.statusUpdatedAt && !isValidIsoDate(record.statusUpdatedAt)) {
      errors.push(`Invalid asset.statusUpdatedAt ISO date: ${record.statusUpdatedAt}.`);
    }
    if (record.complaintChannel?.portalUrl && !isOfficialGovernmentUrl(record.complaintChannel.portalUrl)) {
      errors.push(
        `asset.complaintChannel.portalUrl must be HTTPS .gov.in/.nic.in (${record.complaintChannel.portalUrl}).`,
      );
    }
    if (
      (record.jurisdictionBasis === 'official_order' ||
        record.jurisdictionBasis === 'official_handover_notice') &&
      !hasOfficialResponsibilityBasis(record)
    ) {
      warnings.push(
        'Asset claims official jurisdiction basis but lacks managingAuthorityId, sourceUrl, or lastVerifiedAt.',
      );
    }
  }

  if (record.entityType === 'document') {
    if (!record.title) errors.push('document.title is required.');
    if (!DOCUMENT_TYPES.includes(record.documentType)) {
      errors.push(`Invalid document.documentType: ${record.documentType}.`);
    }
    if (!record.logicalSeriesId) {
      errors.push('document.logicalSeriesId is required for version history tracking.');
    }
    if (record.effectiveFrom && record.effectiveTo && isValidIsoDate(record.effectiveFrom) && isValidIsoDate(record.effectiveTo)) {
      if (Date.parse(record.effectiveTo) < Date.parse(record.effectiveFrom)) {
        errors.push('document.effectiveTo cannot precede document.effectiveFrom.');
      }
    }
  }

  if (record.entityType === 'location') {
    if (!record.name) errors.push('location.name is required.');
    if (!record.catchmentName) errors.push('location.catchmentName is required.');
    if (!Array.isArray(record.wardsCovered) || record.wardsCovered.length === 0) {
      errors.push('location.wardsCovered must contain at least one public ward label.');
    }
  }

  if (record.entityType === 'reportingPeriod') {
    if (!record.label) errors.push('reportingPeriod.label is required.');
    if (!isValidIsoDate(record.startDate) || !isValidIsoDate(record.endDate)) {
      errors.push('reportingPeriod.startDate and endDate must be valid ISO dates.');
    } else if (Date.parse(record.endDate) < Date.parse(record.startDate)) {
      errors.push('reportingPeriod.endDate cannot precede reportingPeriod.startDate.');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.entityType === 'document') {
    return `document::${String(record.logicalSeriesId || record.referenceNumber || record.id).toLowerCase()}`;
  }
  return `${record.entityType}::${String(record.code || record.id).toLowerCase()}`;
}

/**
 * Ingests a batch of candidate records against existing records with:
 * - Validation and sensitive-key rejection
 * - Automatic SHA-256 checksum attachment / mismatch rejection
 * - Exact duplicate skipping
 * - Version collision rejection (same version, mutated content)
 * - Superseding version promotion with archivedHistory preservation
 */
export function ingestRecords(existingRecords = [], incomingRecords = []) {
  const store = new Map();
  const dedupeIndex = new Map();

  for (const item of existingRecords) {
    store.set(item.id, item);
    dedupeIndex.set(computeRecordDedupeKey(item), item.id);
  }

  const report = {
    inserted: [],
    updated: [],
    skippedDuplicates: [],
    rejected: [],
    warnings: [],
    records: [],
  };

  for (const raw of incomingRecords) {
    const validation = validateRecord(raw);
    if (!validation.valid) {
      report.rejected.push({ id: raw?.id || '(unknown)', errors: validation.errors });
      continue;
    }
    if (validation.warnings.length > 0) {
      report.warnings.push({ id: raw.id, warnings: validation.warnings });
    }

    const computedHash = computeRecordChecksum(raw);
    if (raw.provenance?.checksumSha256 && raw.provenance.checksumSha256 !== computedHash) {
      report.rejected.push({
        id: raw.id,
        errors: [
          `Checksum mismatch: declared ${raw.provenance.checksumSha256.slice(0, 12)}…, computed ${computedHash.slice(0, 12)}….`,
        ],
      });
      continue;
    }

    const normalized = {
      ...raw,
      provenance: {
        ...raw.provenance,
        checksumSha256: computedHash,
      },
    };

    const dedupeKey = computeRecordDedupeKey(normalized);
    const existingId = dedupeIndex.get(dedupeKey);
    const existing = existingId ? store.get(existingId) : null;

    if (!existing) {
      store.set(normalized.id, normalized);
      dedupeIndex.set(dedupeKey, normalized.id);
      report.inserted.push(normalized.id);
      continue;
    }

    const existingHash = existing.provenance?.checksumSha256 || computeRecordChecksum(existing);
    if (existingHash === computedHash) {
      report.skippedDuplicates.push({ id: normalized.id, matchedId: existing.id, reason: 'identical_checksum' });
      continue;
    }

    const versionCmp = compareSemver(
      normalized.provenance?.documentVersion,
      existing.provenance?.documentVersion,
    );

    if (versionCmp <= 0) {
      report.rejected.push({
        id: normalized.id,
        errors: [
          `Version conflict on ${dedupeKey}: incoming v${normalized.provenance?.documentVersion} must be newer than existing v${existing.provenance?.documentVersion} when content differs.`,
        ],
      });
      continue;
    }

    const archivedSnapshot = {
      id: existing.id,
      documentVersion: existing.provenance?.documentVersion || '1.0.0',
      checksumSha256: existingHash,
      retrievedAt: existing.provenance?.retrievedAt || null,
      lastVerifiedAt: existing.provenance?.lastVerifiedAt || null,
      sourceUrl: existing.provenance?.sourceUrl || null,
      supersededBy: `${normalized.id}@${normalized.provenance?.documentVersion}`,
    };

    const priorHistory = Array.isArray(existing.archivedHistory) ? existing.archivedHistory : [];
    const updatedRecord = {
      ...normalized,
      archivedHistory: [...priorHistory, archivedSnapshot],
    };

    // Replace existing slot keyed by canonical dedupeKey.
    if (existing.id !== normalized.id) {
      store.delete(existing.id);
    }
    store.set(updatedRecord.id, updatedRecord);
    dedupeIndex.set(dedupeKey, updatedRecord.id);
    report.updated.push({
      id: updatedRecord.id,
      previousId: existing.id,
      fromVersion: archivedSnapshot.documentVersion,
      toVersion: updatedRecord.provenance.documentVersion,
    });
  }

  report.records = Array.from(store.values());
  return report;
}

/**
 * Evaluates source-health status for any normalized record relative to `referenceDateIso`.
 * Thresholds:
 * - broken: retrievalStatus === 'broken'
 * - missing: missing sourceUrl / retrievalStatus === 'missing' / missing lastVerifiedAt
 * - stale: retrievalStatus === 'stale' OR lastVerifiedAt older than 90 days
 * - aging: lastVerifiedAt older than 45 days (up to 90 days)
 * - healthy: verified within 45 days with valid HTTPS URL
 */
export function evaluateSourceHealth(record, referenceDateIso = '2026-12-26T00:00:00Z') {
  const prov = record?.provenance || {};
  const hasConflicts = Array.isArray(record?.conflictIds) && record.conflictIds.length > 0;
  const refMs = Date.parse(referenceDateIso);

  if (prov.retrievalStatus === 'broken') {
    return {
      status: 'broken',
      ageDays: null,
      hasConflicts,
      checksumStatus: verifyDocumentChecksum(record).status,
      reason: 'Official source link failed last availability check.',
    };
  }

  if (prov.retrievalStatus === 'missing' || !prov.sourceUrl || !prov.lastVerifiedAt) {
    return {
      status: 'missing',
      ageDays: null,
      hasConflicts,
      checksumStatus: verifyDocumentChecksum(record).status,
      reason: 'Source URL or last-verified date is missing.',
    };
  }

  const verifiedMs = Date.parse(prov.lastVerifiedAt);
  const ageDays = Number.isFinite(verifiedMs) && Number.isFinite(refMs)
    ? Math.max(0, Math.floor((refMs - verifiedMs) / (1000 * 60 * 60 * 24)))
    : null;

  const checksumStatus = verifyDocumentChecksum(record).status;

  if (prov.retrievalStatus === 'stale' || (ageDays !== null && ageDays > 90)) {
    return {
      status: 'stale',
      ageDays,
      hasConflicts,
      checksumStatus,
      reason:
        ageDays !== null
          ? `Last verified ${ageDays} days ago (exceeds 90-day freshness threshold).`
          : 'Marked stale by source-health monitor.',
    };
  }

  if (hasConflicts) {
    return {
      status: 'conflicting',
      ageDays,
      hasConflicts: true,
      checksumStatus,
      reason: 'Active contradiction recorded; awaiting editorial review.',
    };
  }

  if (ageDays !== null && ageDays > 45) {
    return {
      status: 'aging',
      ageDays,
      hasConflicts,
      checksumStatus,
      reason: `Last verified ${ageDays} days ago (re-verification recommended).`,
    };
  }

  return {
    status: 'healthy',
    ageDays,
    hasConflicts,
    checksumStatus,
    reason: 'Official source reachable and verified within 45 days.',
  };
}

/**
 * Checks referential integrity across authorities, assets, documents, locations, and reportingPeriods.
 */
export function runReferentialAudit(dataset = {}) {
  const authorities = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locations = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const documents = new Map((dataset.documents || []).map((d) => [d.id, d]));
  const periods = new Map((dataset.reportingPeriods || []).map((p) => [p.id, p]));
  const assets = new Map((dataset.assets || []).map((a) => [a.id, a]));

  const issues = [];

  for (const asset of dataset.assets || []) {
    if (asset.locationId && !locations.has(asset.locationId)) {
      issues.push({ entityId: asset.id, severity: 'error', message: `Unknown locationId: ${asset.locationId}` });
    }
    if (asset.managingAuthorityId && !authorities.has(asset.managingAuthorityId)) {
      issues.push({ entityId: asset.id, severity: 'error', message: `Unknown managingAuthorityId: ${asset.managingAuthorityId}` });
    }
    for (const hId of asset.handoffAuthorityIds || []) {
      if (!authorities.has(hId)) {
        issues.push({ entityId: asset.id, severity: 'error', message: `Unknown handoffAuthorityId: ${hId}` });
      }
    }
    for (const cId of asset.candidateAuthorityIds || []) {
      if (!authorities.has(cId)) {
        issues.push({ entityId: asset.id, severity: 'warning', message: `Unknown candidateAuthorityId: ${cId}` });
      }
    }
    if (asset.maintenancePlanId && !documents.has(asset.maintenancePlanId)) {
      issues.push({ entityId: asset.id, severity: 'warning', message: `Unknown maintenancePlanId: ${asset.maintenancePlanId}` });
    }
    for (const docId of asset.supportingDocumentIds || []) {
      if (!documents.has(docId)) {
        issues.push({ entityId: asset.id, severity: 'warning', message: `Unknown supportingDocumentId: ${docId}` });
      }
    }
    if (asset.reportingPeriodId && !periods.has(asset.reportingPeriodId)) {
      issues.push({ entityId: asset.id, severity: 'warning', message: `Unknown reportingPeriodId: ${asset.reportingPeriodId}` });
    }
  }

  for (const doc of dataset.documents || []) {
    if (doc.issuingAuthorityId && !authorities.has(doc.issuingAuthorityId)) {
      issues.push({ entityId: doc.id, severity: 'error', message: `Unknown issuingAuthorityId: ${doc.issuingAuthorityId}` });
    }
    if (doc.reportingPeriodId && !periods.has(doc.reportingPeriodId)) {
      issues.push({ entityId: doc.id, severity: 'warning', message: `Unknown reportingPeriodId: ${doc.reportingPeriodId}` });
    }
    for (const locId of doc.locationIds || []) {
      if (!locations.has(locId)) {
        issues.push({ entityId: doc.id, severity: 'warning', message: `Unknown locationId in document: ${locId}` });
      }
    }
    for (const assetId of doc.assetIds || []) {
      if (!assets.has(assetId)) {
        issues.push({ entityId: doc.id, severity: 'warning', message: `Unknown assetId in document: ${assetId}` });
      }
    }
  }

  return {
    ok: issues.filter((i) => i.severity === 'error').length === 0,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
    issues,
  };
}

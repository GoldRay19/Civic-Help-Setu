/**
 * @file ingestion.js
 * @description Pure-JS FIPS 180-4 SHA-256 checksums, ingestion validation, duplicate detection,
 * version archival, jurisdiction matching, cross-entity referential audits, conflict detection,
 * service-interruption freshness checks, and source-health monitoring (#5632).
 */

import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  FORBIDDEN_KEYS,
  JURISDICTION_LEVELS,
  RETRIEVAL_STATUSES,
  SEMVER_REGEX,
  SERVICE_STATUSES,
  SHA256_HEX_REGEX,
  UTILITY_CATEGORIES,
  compareSemver,
  diffRecordVersions,
  isOfficialGovUrl,
  isValidIsoDate,
  isValidIsoDateOrTimestamp,
  migrateRecordToCurrentVersion,
  parseComparableTime,
} from './schemas.js';

const MS_PER_DAY = 86_400_000;
export const DEFAULT_STALE_THRESHOLD_DAYS = 180;
export const DEFAULT_REVIEW_DUE_DAYS = 120;
export const DEFAULT_OUTAGE_STALE_DAYS = 7;

// FIPS 180-4 SHA-256 initial hash values and round constants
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

function encodeUtf8(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      i += 1;
      code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

/**
 * Pure-JS FIPS 180-4 SHA-256 returning lowercase 64-character hex string.
 * Works identically in browsers, SSR, and Node/Vitest.
 */
export function sha256Hex(message) {
  const bytes = encodeUtf8(String(message ?? ''));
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
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

export function canonicalizeForHash(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForHash(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeForHash(value[k])}`).join(',')}}`;
}

/**
 * Computes a deterministic SHA-256 checksum over the canonical record payload,
 * excluding mutable verification/archival fields (`provenance.checksumSha256`, `archivedHistory`).
 */
export function computeRecordChecksum(record) {
  if (!record || typeof record !== 'object') return sha256Hex('');
  const clone = { ...record };
  delete clone.archivedHistory;
  if (clone.provenance && typeof clone.provenance === 'object') {
    clone.provenance = { ...clone.provenance };
    delete clone.provenance.checksumSha256;
  }
  return sha256Hex(canonicalizeForHash(clone));
}

export function verifyDocumentChecksum(record) {
  const declared = record?.provenance?.checksumSha256;
  if (!declared) {
    return { status: 'missing', valid: false, expected: null, computed: computeRecordChecksum(record) };
  }
  if (!SHA256_HEX_REGEX.test(declared)) {
    return { status: 'invalid_format', valid: false, expected: declared, computed: computeRecordChecksum(record) };
  }
  const computed = computeRecordChecksum(record);
  const valid = declared.toLowerCase() === computed.toLowerCase();
  return { status: valid ? 'verified' : 'mismatch', valid, expected: declared.toLowerCase(), computed };
}

function findForbiddenKeys(obj, path = '', out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => findForbiddenKeys(item, `${path}[${idx}]`, out));
    return out;
  }
  const forbiddenSet = new Set(FORBIDDEN_KEYS);
  for (const [key, val] of Object.entries(obj)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (forbiddenSet.has(key)) {
      out.push(nextPath);
    }
    if (val && typeof val === 'object') {
      findForbiddenKeys(val, nextPath, out);
    }
  }
  return out;
}

export function computeRecordDedupeKey(record) {
  const entityType = record?.entityType || 'unknown';
  const idPart = record?.id || '';
  const seriesPart = record?.logicalSeriesId || idPart;
  const versionPart = record?.provenance?.documentVersion || '1.0.0';
  return `${entityType}:${seriesPart}:${versionPart}`;
}

/**
 * Validates a normalized or legacy v0.9.0 record against schema, provenance,
 * privacy (no private business data), chronological, and entity-specific rules.
 */
export function validateRecord(rawRecord, { allowChecksumMismatch = false } = {}) {
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { ok: false, errors: ['Record must be a plain JSON object.'], warnings, record: null };
  }

  const forbiddenPaths = findForbiddenKeys(rawRecord);
  if (forbiddenPaths.length > 0) {
    errors.push(`Forbidden private-business or out-of-scope field(s) rejected: ${forbiddenPaths.join(', ')}`);
  }

  let record;
  try {
    record = migrateRecordToCurrentVersion(rawRecord);
  } catch (err) {
    return { ok: false, errors: [err.message], warnings, record: null };
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType "${record.entityType}". Expected one of: ${ENTITY_TYPES.join(', ')}.`);
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Field "id" is required.');
  }
  if (!DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${record.dataLayer}".`);
  }

  // Provenance validation
  const p = record.provenance || {};
  if (!p.sourceName) errors.push('provenance.sourceName is required.');
  if (!p.sourceUrl) {
    errors.push('provenance.sourceUrl is required.');
  } else if (record.dataLayer === 'official' && !isOfficialGovUrl(p.sourceUrl)) {
    errors.push('Official records must cite an HTTPS .gov.in or .nic.in provenance.sourceUrl.');
  }
  if (!isValidIsoDateOrTimestamp(p.publishedAt)) {
    errors.push('provenance.publishedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateOrTimestamp(p.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateOrTimestamp(p.lastVerifiedAt)) {
    errors.push('provenance.lastVerifiedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!SEMVER_REGEX.test(p.documentVersion)) {
    errors.push(`provenance.documentVersion "${p.documentVersion}" must be semantic version x.y.z.`);
  }
  if (!RETRIEVAL_STATUSES.includes(p.retrievalStatus)) {
    errors.push(`Invalid provenance.retrievalStatus "${p.retrievalStatus}".`);
  }

  const pubTime = parseComparableTime(p.publishedAt);
  const retTime = parseComparableTime(p.retrievedAt);
  const verTime = parseComparableTime(p.lastVerifiedAt);
  if (pubTime !== null && retTime !== null && retTime < pubTime) {
    errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
  }
  if (pubTime !== null && verTime !== null && verTime < pubTime) {
    errors.push('provenance.lastVerifiedAt cannot be earlier than provenance.publishedAt.');
  }

  if (p.checksumSha256) {
    if (!SHA256_HEX_REGEX.test(p.checksumSha256)) {
      errors.push('provenance.checksumSha256 must be a 64-character hexadecimal SHA-256 digest.');
    } else if (!allowChecksumMismatch) {
      const check = verifyDocumentChecksum(record);
      if (!check.valid) {
        errors.push('provenance.checksumSha256 does not match the canonical payload digest.');
      }
    }
  } else {
    warnings.push('provenance.checksumSha256 missing; checksum will be computed on ingest.');
  }

  // Entity-specific validation
  if (record.entityType === 'authority') {
    if (!record.name) errors.push('authority.name is required.');
    if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
      errors.push(`authority.jurisdictionLevel must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
    }
    if (!record.jurisdictionCode) errors.push('authority.jurisdictionCode is required.');
    if (record.portalUrl && record.dataLayer === 'official' && !isOfficialGovUrl(record.portalUrl)) {
      errors.push('authority.portalUrl must be an HTTPS .gov.in or .nic.in URL.');
    }
    if (record.grievancePortalUrl && record.dataLayer === 'official' && !isOfficialGovUrl(record.grievancePortalUrl)) {
      errors.push('authority.grievancePortalUrl must be an HTTPS .gov.in or .nic.in URL.');
    }
    if (record.rtiPortalUrl && record.dataLayer === 'official' && !isOfficialGovUrl(record.rtiPortalUrl)) {
      errors.push('authority.rtiPortalUrl must be an HTTPS .gov.in or .nic.in URL.');
    }
  }

  if (record.entityType === 'location') {
    if (!record.name) errors.push('location.name is required.');
    if (!record.estateCode) errors.push('location.estateCode is required.');
    if (!record.state) errors.push('location.state is required.');
    if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
      errors.push(`location.jurisdictionLevel must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
    }
    if (!record.jurisdictionCode) errors.push('location.jurisdictionCode is required.');
  }

  if (record.entityType === 'reportingPeriod') {
    if (!record.label) errors.push('reportingPeriod.label is required.');
    if (!isValidIsoDate(record.startDate)) errors.push('reportingPeriod.startDate must be YYYY-MM-DD.');
    if (!isValidIsoDate(record.endDate)) errors.push('reportingPeriod.endDate must be YYYY-MM-DD.');
    const startT = parseComparableTime(record.startDate);
    const endT = parseComparableTime(record.endDate);
    if (startT !== null && endT !== null && endT < startT) {
      errors.push('reportingPeriod.endDate cannot precede startDate.');
    }
  }

  if (record.entityType === 'asset') {
    if (!record.name) errors.push('asset.name is required.');
    if (!UTILITY_CATEGORIES.includes(record.assetCategory)) {
      errors.push(`asset.assetCategory must be one of: ${UTILITY_CATEGORIES.join(', ')}.`);
    }
    if (!record.authorityId) errors.push('asset.authorityId is required (every asset must link to a managing authority source).');
    if (!record.locationId) errors.push('asset.locationId is required.');
    if (!SERVICE_STATUSES.includes(record.serviceStatus)) {
      errors.push(`asset.serviceStatus must be one of: ${SERVICE_STATUSES.join(', ')}.`);
    }
    if (!isValidIsoDateOrTimestamp(record.statusUpdatedAt)) {
      errors.push('asset.statusUpdatedAt must be a valid ISO-8601 date or timestamp (service status must be timestamped).');
    }
    if (!record.complaintRoute || !record.complaintRoute.portalUrl) {
      errors.push('asset.complaintRoute.portalUrl is required.');
    } else if (record.dataLayer === 'official' && !isOfficialGovUrl(record.complaintRoute.portalUrl)) {
      errors.push('asset.complaintRoute.portalUrl must be an HTTPS .gov.in or .nic.in URL for official records.');
    }
  }

  if (record.entityType === 'document') {
    if (!record.title) errors.push('document.title is required.');
    if (!DOCUMENT_TYPES.includes(record.documentType)) {
      errors.push(`document.documentType must be one of: ${DOCUMENT_TYPES.join(', ')}.`);
    }
    if (!record.authorityId) errors.push('document.authorityId is required.');
    if (!record.locationId) errors.push('document.locationId is required.');
    if (record.effectiveFrom && !isValidIsoDate(record.effectiveFrom)) {
      errors.push('document.effectiveFrom must be YYYY-MM-DD.');
    }
    if (record.effectiveTo && !isValidIsoDate(record.effectiveTo)) {
      errors.push('document.effectiveTo must be YYYY-MM-DD.');
    }
    if (record.effectiveFrom && record.effectiveTo) {
      const ef = parseComparableTime(record.effectiveFrom);
      const et = parseComparableTime(record.effectiveTo);
      if (ef !== null && et !== null && et < ef) {
        errors.push('document.effectiveTo cannot precede effectiveFrom.');
      }
    }
    if (record.outageSummary) {
      const o = record.outageSummary;
      if (!isValidIsoDateOrTimestamp(o.reportedAt)) {
        errors.push('document.outageSummary.reportedAt must be a valid ISO-8601 timestamp.');
      }
      if (o.expectedRestorationAt && !isValidIsoDateOrTimestamp(o.expectedRestorationAt)) {
        errors.push('document.outageSummary.expectedRestorationAt must be a valid ISO-8601 timestamp.');
      }
      if (o.restoredAt && !isValidIsoDateOrTimestamp(o.restoredAt)) {
        errors.push('document.outageSummary.restoredAt must be a valid ISO-8601 timestamp.');
      }
      const repT = parseComparableTime(o.reportedAt);
      const expT = parseComparableTime(o.expectedRestorationAt);
      const resT = parseComparableTime(o.restoredAt);
      if (repT !== null && expT !== null && expT < repT) {
        errors.push('document.outageSummary.expectedRestorationAt cannot precede reportedAt.');
      }
      if (repT !== null && resT !== null && resT < repT) {
        errors.push('document.outageSummary.restoredAt cannot precede reportedAt.');
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    record: errors.length === 0 ? record : null,
  };
}

/**
 * Matches an authority jurisdiction code against a location jurisdiction code.
 * Supports national (IN), state (IN-MH), district (IN-MH-PNQ), and estate (IN-MH-PNQ-CHAKAN2).
 */
export function matchJurisdiction(authorityCode, targetCode) {
  const auth = String(authorityCode || '').trim().toUpperCase();
  const target = String(targetCode || '').trim().toUpperCase();
  if (!auth || !target) return { matches: false, scope: 'invalid' };
  if (auth === target) return { matches: true, scope: 'exact' };
  if (auth === 'IN' && (target === 'IN' || target.startsWith('IN-'))) {
    return { matches: true, scope: 'national_covers_target' };
  }
  if (target.startsWith(`${auth}-`)) {
    return { matches: true, scope: 'parent_covers_child' };
  }
  return { matches: false, scope: 'mismatch' };
}

/**
 * Audits cross-entity foreign keys and jurisdiction alignment across the normalized catalog.
 */
export function validateCrossEntityReferences(catalog = {}) {
  const authorities = catalog.authorities || [];
  const locations = catalog.locations || [];
  const reportingPeriods = catalog.reportingPeriods || [];
  const documents = catalog.documents || [];
  const assets = catalog.assets || [];

  const authMap = new Map(authorities.map((a) => [a.id, a]));
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const periodMap = new Map(reportingPeriods.map((p) => [p.id, p]));
  const docMap = new Map(documents.map((d) => [d.id, d]));

  const issues = [];

  for (const asset of assets) {
    const auth = authMap.get(asset.authorityId);
    const loc = locMap.get(asset.locationId);
    if (!auth) {
      issues.push({ severity: 'error', entityId: asset.id, code: 'missing_authority', message: `Asset "${asset.id}" references missing authority "${asset.authorityId}".` });
    }
    if (asset.secondaryAuthorityId && !authMap.has(asset.secondaryAuthorityId)) {
      issues.push({ severity: 'error', entityId: asset.id, code: 'missing_secondary_authority', message: `Asset "${asset.id}" references missing secondary authority "${asset.secondaryAuthorityId}".` });
    }
    if (!loc) {
      issues.push({ severity: 'error', entityId: asset.id, code: 'missing_location', message: `Asset "${asset.id}" references missing location "${asset.locationId}".` });
    }
    if (auth && loc) {
      const jm = matchJurisdiction(auth.jurisdictionCode, loc.jurisdictionCode);
      if (!jm.matches) {
        issues.push({
          severity: 'error',
          entityId: asset.id,
          code: 'jurisdiction_mismatch',
          message: `Authority "${auth.shortCode}" (${auth.jurisdictionCode}) does not cover location "${loc.estateCode}" (${loc.jurisdictionCode}).`,
        });
      }
    }
    if (asset.maintenanceContractId && !docMap.has(asset.maintenanceContractId)) {
      issues.push({ severity: 'error', entityId: asset.id, code: 'missing_contract_doc', message: `Asset "${asset.id}" references missing maintenance contract "${asset.maintenanceContractId}".` });
    }
    for (const noticeId of asset.outageNoticeIds || []) {
      if (!docMap.has(noticeId)) {
        issues.push({ severity: 'error', entityId: asset.id, code: 'missing_outage_doc', message: `Asset "${asset.id}" references missing outage notice "${noticeId}".` });
      }
    }
    for (const pid of asset.reportingPeriodIds || []) {
      if (!periodMap.has(pid)) {
        issues.push({ severity: 'error', entityId: asset.id, code: 'missing_period', message: `Asset "${asset.id}" references missing reporting period "${pid}".` });
      }
    }
  }

  for (const doc of documents) {
    const auth = authMap.get(doc.authorityId);
    const loc = locMap.get(doc.locationId);
    if (!auth) {
      issues.push({ severity: 'error', entityId: doc.id, code: 'missing_authority', message: `Document "${doc.id}" references missing authority "${doc.authorityId}".` });
    }
    if (!loc) {
      issues.push({ severity: 'error', entityId: doc.id, code: 'missing_location', message: `Document "${doc.id}" references missing location "${doc.locationId}".` });
    }
    if (auth && loc) {
      const jm = matchJurisdiction(auth.jurisdictionCode, loc.jurisdictionCode);
      if (!jm.matches) {
        issues.push({
          severity: 'error',
          entityId: doc.id,
          code: 'jurisdiction_mismatch',
          message: `Document "${doc.id}" authority "${auth.shortCode}" (${auth.jurisdictionCode}) does not cover "${loc.estateCode}" (${loc.jurisdictionCode}).`,
        });
      }
    }
    for (const pid of doc.reportingPeriodIds || []) {
      if (!periodMap.has(pid)) {
        issues.push({ severity: 'error', entityId: doc.id, code: 'missing_period', message: `Document "${doc.id}" references missing reporting period "${pid}".` });
      }
    }
  }

  return {
    ok: issues.every((i) => i.severity !== 'error'),
    issues,
    summary: {
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      assetCount: assets.length,
      documentCount: documents.length,
    },
  };
}

/**
 * Detects contradictions between active official documents sharing a conflictGroupKey
 * or overlapping on the same asset/location with disagreeing authority, SLA, restoration time,
 * or contract end date.
 */
export function detectConflicts(documents = []) {
  const activeDocs = documents.filter(
    (d) =>
      d.dataLayer === 'official' &&
      d.provenance?.retrievalStatus !== 'archived' &&
      d.provenance?.retrievalStatus !== 'withdrawn',
  );

  const groups = new Map();
  for (const doc of activeDocs) {
    const key = doc.conflictGroupKey || null;
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(doc);
  }

  // Also detect asset-level outage restoration conflicts across active outage/corrigendum notices
  const byAssetOutage = new Map();
  for (const doc of activeDocs) {
    if (!doc.outageSummary || !doc.assetIds?.length) continue;
    if (doc.outageSummary.currentStatus === 'operational' || doc.outageSummary.restoredAt) continue;
    for (const assetId of doc.assetIds) {
      const k = `outage:${assetId}`;
      if (!byAssetOutage.has(k)) byAssetOutage.set(k, []);
      byAssetOutage.get(k).push(doc);
    }
  }
  for (const [k, docs] of byAssetOutage.entries()) {
    if (docs.length > 1) {
      groups.set(k, docs);
    }
  }

  const conflicts = [];
  for (const [groupKey, docs] of groups.entries()) {
    if (docs.length < 2) continue;
    const conflictingFields = [];

    const authValues = new Set(docs.map((d) => d.managingAuthorityId || d.authorityId).filter(Boolean));
    if (authValues.size > 1) conflictingFields.push({ field: 'managingAuthorityId', values: Array.from(authValues) });

    const slaValues = new Set(docs.map((d) => d.contractSummary?.slaHours).filter((v) => v !== undefined && v !== null));
    if (slaValues.size > 1) conflictingFields.push({ field: 'slaHours', values: Array.from(slaValues) });

    const endValues = new Set(docs.map((d) => d.contractSummary?.endDate).filter(Boolean));
    if (endValues.size > 1) conflictingFields.push({ field: 'contractEndDate', values: Array.from(endValues) });

    const restorationValues = new Set(docs.map((d) => d.outageSummary?.expectedRestorationAt).filter(Boolean));
    if (restorationValues.size > 1) {
      conflictingFields.push({ field: 'expectedRestorationAt', values: Array.from(restorationValues) });
    }

    if (conflictingFields.length > 0) {
      conflicts.push({
        groupKey,
        dataLayer: 'derived',
        isOfficialFinding: false,
        documentIds: docs.map((d) => d.id),
        assetIds: Array.from(new Set(docs.flatMap((d) => d.assetIds || []))),
        locationId: docs[0].locationId || '',
        fields: conflictingFields,
        summary: `Active official records disagree on ${conflictingFields.map((f) => f.field).join(', ')}.`,
      });
    }
  }

  return conflicts;
}

/**
 * Evaluates timestamp freshness of an asset's service interruption status.
 */
export function evaluateServiceInterruptionStatus(asset, relatedOutageDocs = [], asOfDate = '2026-12-25') {
  const asOfMs = parseComparableTime(asOfDate);
  const statusMs = parseComparableTime(asset?.statusUpdatedAt);

  if (!asset?.statusUpdatedAt || statusMs === null) {
    return {
      status: asset?.serviceStatus || 'unknown_stale',
      timestampValid: false,
      daysSinceUpdate: null,
      isStale: true,
      flag: 'missing_timestamp',
      note: 'Service status timestamp is missing; cannot confirm current operational state.',
    };
  }

  const daysSinceUpdate = asOfMs !== null ? Math.floor((asOfMs - statusMs) / MS_PER_DAY) : 0;
  const activeNotices = relatedOutageDocs.filter(
    (d) =>
      d.outageSummary &&
      !d.outageSummary.restoredAt &&
      (d.outageSummary.currentStatus === 'active_interruption' || d.outageSummary.currentStatus === 'planned_outage'),
  );

  if (daysSinceUpdate < 0) {
    return {
      status: asset.serviceStatus,
      timestampValid: true,
      daysSinceUpdate,
      isStale: false,
      flag: 'future_timestamp',
      note: 'Status timestamp is ahead of reference date; verify clock/timezone.',
    };
  }

  if (asset.serviceStatus === 'active_interruption' && daysSinceUpdate > DEFAULT_OUTAGE_STALE_DAYS) {
    return {
      status: 'active_interruption',
      timestampValid: true,
      daysSinceUpdate,
      isStale: true,
      flag: 'stale_outage_update',
      note: `Active interruption has not been refreshed in ${daysSinceUpdate} days.`,
    };
  }

  if (asset.serviceStatus === 'unknown_stale' || daysSinceUpdate > DEFAULT_STALE_THRESHOLD_DAYS) {
    return {
      status: asset.serviceStatus,
      timestampValid: true,
      daysSinceUpdate,
      isStale: true,
      flag: 'stale_status',
      note: `Service status last verified ${daysSinceUpdate} days ago.`,
    };
  }

  return {
    status: asset.serviceStatus,
    timestampValid: true,
    daysSinceUpdate,
    isStale: false,
    flag: activeNotices.length > 0 ? 'active_notice_linked' : 'current',
    activeNoticeCount: activeNotices.length,
    note: `Timestamp verified ${daysSinceUpdate} day(s) ago.`,
  };
}

/**
 * Priority-ordered source-health evaluation:
 * 1. missing_provenance
 * 2. checksum_mismatch
 * 3. conflicting
 * 4. unavailable
 * 5. stale
 * 6. review_due_soon
 * 7. healthy
 */
export function evaluateSourceHealth(record, {
  asOfDate = '2026-12-25',
  conflictingIds = new Set(),
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
  reviewDueDays = DEFAULT_REVIEW_DUE_DAYS,
} = {}) {
  const p = record?.provenance;
  if (!p || !p.sourceName || !p.sourceUrl || !p.lastVerifiedAt || !p.retrievedAt) {
    return {
      status: 'missing_provenance',
      daysSinceVerified: null,
      reason: 'One or more required provenance fields (sourceName, sourceUrl, retrievedAt, lastVerifiedAt) are missing.',
    };
  }

  if (p.checksumSha256) {
    const check = verifyDocumentChecksum(record);
    if (!check.valid) {
      return {
        status: 'checksum_mismatch',
        daysSinceVerified: null,
        reason: `Declared SHA-256 (${check.expected}) does not match computed digest (${check.computed}).`,
      };
    }
  }

  if (conflictingIds.has(record.id)) {
    return {
      status: 'conflicting',
      daysSinceVerified: null,
      reason: 'Active official records disagree on authority, SLA, contract end date, or expected restoration timestamp.',
    };
  }

  if (p.retrievalStatus === 'unavailable' || p.retrievalStatus === 'withdrawn') {
    return {
      status: 'unavailable',
      daysSinceVerified: null,
      reason: `Official source status is "${p.retrievalStatus}".`,
    };
  }

  const asOfMs = parseComparableTime(asOfDate);
  const verMs = parseComparableTime(p.lastVerifiedAt);
  if (asOfMs === null || verMs === null) {
    return {
      status: 'missing_provenance',
      daysSinceVerified: null,
      reason: 'Could not parse lastVerifiedAt date.',
    };
  }

  const daysSinceVerified = Math.floor((asOfMs - verMs) / MS_PER_DAY);
  if (daysSinceVerified > staleThresholdDays) {
    return {
      status: 'stale',
      daysSinceVerified,
      reason: `Last verified ${daysSinceVerified} days ago (exceeds ${staleThresholdDays}-day freshness threshold).`,
    };
  }

  if (daysSinceVerified > reviewDueDays || daysSinceVerified < 0) {
    return {
      status: 'review_due_soon',
      daysSinceVerified,
      reason:
        daysSinceVerified < 0
          ? 'Last-verified date is in the future relative to the reference date.'
          : `Last verified ${daysSinceVerified} days ago (review due before ${staleThresholdDays} days).`,
    };
  }

  return {
    status: 'healthy',
    daysSinceVerified,
    reason: `Verified ${daysSinceVerified} day(s) ago with intact provenance.`,
  };
}

/**
 * Ingests a batch of raw records into an existing catalog with validation,
 * checksum sealing, duplicate detection, and automatic version archival.
 */
export function ingestBatch(existingCatalog, incomingRecords = []) {
  const collectionMap = {
    authority: 'authorities',
    location: 'locations',
    reportingPeriod: 'reportingPeriods',
    document: 'documents',
    asset: 'assets',
  };

  const nextCatalog = {
    ...existingCatalog,
    authorities: [...(existingCatalog.authorities || [])],
    locations: [...(existingCatalog.locations || [])],
    reportingPeriods: [...(existingCatalog.reportingPeriods || [])],
    documents: [...(existingCatalog.documents || [])],
    assets: [...(existingCatalog.assets || [])],
    communitySubmissions: [...(existingCatalog.communitySubmissions || [])],
  };

  const report = {
    inserted: [],
    updated: [],
    skippedDuplicates: [],
    rejected: [],
    diffs: [],
  };

  for (let i = 0; i < incomingRecords.length; i += 1) {
    const raw = incomingRecords[i];
    const validation = validateRecord(raw);
    if (!validation.ok) {
      report.rejected.push({
        index: i,
        id: raw?.id || `row-${i}`,
        errors: validation.errors,
      });
      continue;
    }

    const candidate = { ...validation.record };
    if (!candidate.provenance.checksumSha256) {
      candidate.provenance = {
        ...candidate.provenance,
        checksumSha256: computeRecordChecksum(candidate),
      };
    }

    const colName = collectionMap[candidate.entityType];
    const list = nextCatalog[colName];
    const candidateKey = computeRecordDedupeKey(candidate);
    const candidateChecksum = candidate.provenance.checksumSha256;

    // 1. Exact dedupe key match
    const sameKeyIdx = list.findIndex((item) => computeRecordDedupeKey(item) === candidateKey);
    if (sameKeyIdx !== -1) {
      const existing = list[sameKeyIdx];
      const existingChecksum = existing.provenance?.checksumSha256 || computeRecordChecksum(existing);
      if (existingChecksum === candidateChecksum) {
        report.skippedDuplicates.push({
          id: candidate.id,
          reason: `Exact duplicate (${candidateKey}, identical SHA-256 checksum).`,
        });
      } else {
        report.rejected.push({
          index: i,
          id: candidate.id,
          errors: [
            `Version reuse rejected: "${candidateKey}" already exists with a different SHA-256 checksum. Bump provenance.documentVersion to publish an update.`,
          ],
        });
      }
      continue;
    }

    // 2. Document logicalSeriesId version progression -> archive prior version
    if (candidate.entityType === 'document' && candidate.logicalSeriesId) {
      const seriesIdx = list.findIndex((item) => item.logicalSeriesId === candidate.logicalSeriesId);
      if (seriesIdx !== -1) {
        const prior = list[seriesIdx];
        const cmp = compareSemver(candidate.provenance.documentVersion, prior.provenance.documentVersion);
        if (cmp <= 0) {
          report.rejected.push({
            index: i,
            id: candidate.id,
            errors: [
              `Incoming version ${candidate.provenance.documentVersion} must be greater than existing version ${prior.provenance.documentVersion} for series "${candidate.logicalSeriesId}".`,
            ],
          });
          continue;
        }
        const archivedEntry = {
          id: prior.id,
          documentVersion: prior.provenance.documentVersion,
          publishedAt: prior.provenance.publishedAt,
          retrievedAt: prior.provenance.retrievedAt,
          lastVerifiedAt: prior.provenance.lastVerifiedAt,
          retrievalStatus: 'archived',
          supersededBy: candidate.id,
          checksumSha256: prior.provenance.checksumSha256,
          summary: prior.title,
          contractSummary: prior.contractSummary || undefined,
          outageSummary: prior.outageSummary || undefined,
        };
        candidate.archivedHistory = [archivedEntry, ...(prior.archivedHistory || [])];
        const changes = diffRecordVersions(prior, candidate);
        list[seriesIdx] = candidate;
        report.updated.push({ id: candidate.id, supersededId: prior.id, version: candidate.provenance.documentVersion });
        report.diffs.push({ seriesId: candidate.logicalSeriesId, priorId: prior.id, nextId: candidate.id, changes });
        continue;
      }
    }

    // 3. Same ID update for non-document entities
    const sameIdIdx = list.findIndex((item) => item.id === candidate.id);
    if (sameIdIdx !== -1) {
      const prior = list[sameIdIdx];
      const cmp = compareSemver(candidate.provenance.documentVersion, prior.provenance.documentVersion);
      if (cmp <= 0) {
        report.rejected.push({
          index: i,
          id: candidate.id,
          errors: [
            `Record ID "${candidate.id}" already exists at version ${prior.provenance.documentVersion}. Bump documentVersion above it.`,
          ],
        });
        continue;
      }
      const changes = diffRecordVersions(prior, candidate);
      list[sameIdIdx] = candidate;
      report.updated.push({ id: candidate.id, supersededId: prior.id, version: candidate.provenance.documentVersion });
      report.diffs.push({ seriesId: candidate.id, priorId: prior.id, nextId: candidate.id, changes });
      continue;
    }

    list.push(candidate);
    report.inserted.push({ id: candidate.id, entityType: candidate.entityType });
  }

  return {
    catalog: nextCatalog,
    report,
    referentialAudit: validateCrossEntityReferences(nextCatalog),
  };
}

/**
 * @file ingestion.js
 * @description Validated ingestion pipeline, pure-JS SHA-256 checksumming, duplicate detection,
 * version-history archiving, jurisdiction matching, cross-entity integrity checks, and
 * source-health monitoring for Cultural Grant Explorer (#5633).
 */

import {
  DATA_LAYERS,
  DATA_LAYER_VALUES,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  FORBIDDEN_KEYS_SET,
  REQUIRED_PROVENANCE_FIELDS,
  RETRIEVAL_STATUSES,
  SCHEMA_VERSION,
  SOURCE_HEALTH_STATUSES,
  SUPPORTED_LEGACY_VERSIONS,
  compareSemver,
  isOfficialGovernmentUrl,
  isValidIsoDate,
  isValidSemver,
  isValidSha256,
  migrateRecordToCurrentVersion,
} from './schemas.js';

export const HEALTH_STALE_DAYS = 180;
export const HEALTH_REVIEW_DUE_DAYS = 120;

const VALID_DOC_TYPES = new Set(Object.values(DOCUMENT_TYPES));
const VALID_RETRIEVAL_STATUSES = new Set(Object.values(RETRIEVAL_STATUSES));

// Pure-JS FIPS 180-4 SHA-256 (synchronous across browser, jsdom, SSR, and Node without external deps).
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

function rightRotate(value, amount) {
  return (value >>> amount) | (value << (32 - amount));
}

function encodeUtf8(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    let code = str.charCodeAt(i);
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
      i += 1;
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return Uint8Array.from(bytes);
}

/**
 * Computes lowercase hex SHA-256 digest matching Node crypto.createHash('sha256').
 */
export function sha256Hex(input) {
  const bytes = encodeUtf8(String(input ?? ''));
  const bitLen = bytes.length * 8;
  const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(totalLen - 8, highBits, false);
  view.setUint32(totalLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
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
      const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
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

const VOLATILE_CHECKSUM_KEYS = new Set([
  'checksumSha256',
  'archivedHistory',
  'health',
  'migratedFromVersion',
]);

function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => !VOLATILE_CHECKSUM_KEYS.has(k))
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function computeRecordChecksum(record) {
  return sha256Hex(stableStringify(record || {}));
}

export function verifyDocumentChecksum(record) {
  const stored = record?.provenance?.checksumSha256;
  if (!stored) {
    return { status: 'missing', expected: null, computed: computeRecordChecksum(record) };
  }
  if (!isValidSha256(stored)) {
    return { status: 'invalid_format', expected: stored, computed: computeRecordChecksum(record) };
  }
  const computed = computeRecordChecksum(record);
  if (stored.toLowerCase() === computed) {
    return { status: 'verified', expected: stored.toLowerCase(), computed };
  }
  return { status: 'mismatch', expected: stored.toLowerCase(), computed };
}

export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return 'invalid';
  if (record.entityType === 'document') {
    const series =
      record.logicalSeriesId ||
      `${record.programmeId || 'na'}:${record.reportingPeriodId || 'na'}:${record.documentType || 'na'}`;
    return `document::${series}::${record.provenance?.documentVersion || '0.0.0'}`;
  }
  return `${record.entityType || 'unknown'}::${record.id || 'missing-id'}`;
}

export function computeContentFingerprint(record) {
  return computeRecordChecksum(record);
}

function findForbiddenKeys(value, path = '', hits = []) {
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenKeys(item, `${path}[${idx}]`, hits));
    return hits;
  }
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      const nextPath = path ? `${path}.${key}` : key;
      if (FORBIDDEN_KEYS_SET.has(key)) {
        hits.push(nextPath);
      }
      findForbiddenKeys(value[key], nextPath, hits);
    });
  }
  return hits;
}

const REQUIRED_FIELDS_BY_ENTITY = Object.freeze({
  authority: ['id', 'name', 'authorityType', 'jurisdictionCode', 'portalUrl'],
  programme: ['id', 'authorityId', 'title', 'category', 'locationIds', 'reportingPeriodIds'],
  document: ['id', 'authorityId', 'programmeId', 'reportingPeriodId', 'documentType', 'title', 'logicalSeriesId'],
  location: ['id', 'name', 'jurisdictionCode', 'stateName', 'coverageLevel'],
  reportingPeriod: ['id', 'label', 'financialYear', 'startDate', 'endDate'],
});

/**
 * Validates a single normalized or legacy (v0.9.0) record against schema, provenance,
 * checksum, privacy, and out-of-scope rules.
 */
export function validateIngestionRecord(rawRecord, options = {}) {
  const { verifyChecksum = false } = options;
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { valid: false, errors: ['Record must be a plain JSON object.'], warnings, record: null };
  }

  const forbiddenHits = findForbiddenKeys(rawRecord);
  if (forbiddenHits.length > 0) {
    errors.push(
      `Forbidden personal applicant or out-of-scope keys detected: ${forbiddenHits.join(', ')}`
    );
  }

  let record;
  try {
    const version = rawRecord.schemaVersion || '0.9.0';
    if (version !== SCHEMA_VERSION && !SUPPORTED_LEGACY_VERSIONS.includes(version)) {
      errors.push(`Unsupported schemaVersion "${version}". Expected "${SCHEMA_VERSION}" or legacy "${SUPPORTED_LEGACY_VERSIONS.join(', ')}".`);
      return { valid: false, errors, warnings, record: null };
    }
    record = migrateRecordToCurrentVersion(rawRecord);
  } catch (err) {
    errors.push(err.message);
    return { valid: false, errors, warnings, record: null };
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType "${record.entityType}". Allowed: ${ENTITY_TYPES.join(', ')}.`);
  }

  if (!DATA_LAYER_VALUES.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${record.dataLayer}". Allowed: ${DATA_LAYER_VALUES.join(', ')}.`);
  }

  const requiredFields = REQUIRED_FIELDS_BY_ENTITY[record.entityType] || [];
  requiredFields.forEach((field) => {
    const val = record[field];
    if (
      val === undefined ||
      val === null ||
      (typeof val === 'string' && !val.trim()) ||
      (Array.isArray(val) && val.length === 0)
    ) {
      errors.push(`Missing required field "${field}" for entityType "${record.entityType}".`);
    }
  });

  if (record.entityType === 'document' && record.documentType && !VALID_DOC_TYPES.has(record.documentType)) {
    errors.push(`Invalid documentType "${record.documentType}".`);
  }

  if (record.entityType === 'reportingPeriod') {
    if (record.startDate && !isValidIsoDate(record.startDate)) {
      errors.push(`Invalid reportingPeriod startDate "${record.startDate}".`);
    }
    if (record.endDate && !isValidIsoDate(record.endDate)) {
      errors.push(`Invalid reportingPeriod endDate "${record.endDate}".`);
    }
    if (
      record.startDate &&
      record.endDate &&
      isValidIsoDate(record.startDate) &&
      isValidIsoDate(record.endDate) &&
      Date.parse(record.endDate) < Date.parse(record.startDate)
    ) {
      errors.push('reportingPeriod endDate cannot precede startDate.');
    }
  }

  if (record.entityType === 'authority' && record.portalUrl && record.dataLayer === DATA_LAYERS.OFFICIAL) {
    if (!isOfficialGovernmentUrl(record.portalUrl)) {
      errors.push(`Authority portalUrl "${record.portalUrl}" must be an HTTPS .gov.in or .nic.in URL.`);
    }
  }

  // Provenance validation
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance object.');
  } else {
    REQUIRED_PROVENANCE_FIELDS.forEach((field) => {
      if (!prov[field] || (typeof prov[field] === 'string' && !prov[field].trim())) {
        errors.push(`Missing provenance.${field}.`);
      }
    });

    if (prov.documentVersion && !isValidSemver(prov.documentVersion)) {
      errors.push(`provenance.documentVersion "${prov.documentVersion}" must follow semver (e.g. 1.0.0).`);
    }

    if (prov.retrievalStatus && !VALID_RETRIEVAL_STATUSES.has(prov.retrievalStatus)) {
      errors.push(`Invalid provenance.retrievalStatus "${prov.retrievalStatus}".`);
    }

    if (record.dataLayer === DATA_LAYERS.OFFICIAL && prov.sourceUrl && !isOfficialGovernmentUrl(prov.sourceUrl)) {
      errors.push(`Official record provenance.sourceUrl "${prov.sourceUrl}" must be HTTPS .gov.in or .nic.in.`);
    }

    ['publishedAt', 'retrievedAt', 'lastVerifiedAt'].forEach((dateField) => {
      if (prov[dateField] && !isValidIsoDate(prov[dateField])) {
        errors.push(`Invalid ISO date/timestamp for provenance.${dateField}: "${prov[dateField]}".`);
      }
    });

    if (
      prov.publishedAt &&
      prov.retrievedAt &&
      isValidIsoDate(prov.publishedAt) &&
      isValidIsoDate(prov.retrievedAt) &&
      Date.parse(prov.retrievedAt) < Date.parse(prov.publishedAt)
    ) {
      errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
    }

    if (
      prov.publishedAt &&
      prov.lastVerifiedAt &&
      isValidIsoDate(prov.publishedAt) &&
      isValidIsoDate(prov.lastVerifiedAt) &&
      Date.parse(prov.lastVerifiedAt) < Date.parse(prov.publishedAt)
    ) {
      errors.push('provenance.lastVerifiedAt cannot precede provenance.publishedAt.');
    }

    if (prov.checksumSha256 !== null && prov.checksumSha256 !== undefined && prov.checksumSha256 !== '') {
      if (!isValidSha256(prov.checksumSha256)) {
        errors.push('provenance.checksumSha256 must be a 64-character lowercase/uppercase hex SHA-256 digest.');
      } else if (verifyChecksum) {
        const check = verifyDocumentChecksum(record);
        if (check.status === 'mismatch') {
          errors.push(`SHA-256 checksum mismatch (expected ${check.expected}, computed ${check.computed}).`);
        }
      }
    } else if (record.entityType === 'document' && record.dataLayer === DATA_LAYERS.OFFICIAL) {
      warnings.push('Document is missing provenance.checksumSha256; checksum verification is unavailable.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    record: errors.length === 0 ? record : null,
  };
}

/**
 * Matches a location entity against a target state/district/jurisdiction filter.
 */
export function matchJurisdiction(location, target = {}) {
  if (!location || !location.jurisdictionCode) {
    return { matched: false, level: 'unknown', reason: 'Location metadata is missing jurisdictionCode.' };
  }
  const locCode = String(location.jurisdictionCode).toUpperCase();
  const targetCode = String(target.jurisdictionCode || 'ALL').toUpperCase();
  const targetDistrict = String(target.district || '').trim().toLowerCase();
  const locDistrict = String(location.district || '').trim().toLowerCase();

  if (!targetCode || targetCode === 'ALL') {
    return { matched: true, level: 'all', reason: 'No jurisdiction filter applied.' };
  }

  // National coverage applies to all state/district queries when explicitly opted in.
  if (locCode === 'IN' && target.includeNational !== false) {
    return {
      matched: true,
      level: 'national_coverage',
      reason: 'Central/national programme applies across states and UTs.',
    };
  }

  const locState = locCode.split('-')[0];
  const targetState = targetCode.split('-')[0];

  if (locCode === targetCode) {
    if (targetDistrict && locDistrict && targetDistrict !== locDistrict) {
      return {
        matched: false,
        level: 'mismatch',
        reason: `State matches (${locCode}) but district "${location.district}" does not match "${target.district}".`,
      };
    }
    if (targetDistrict && !locDistrict) {
      return {
        matched: true,
        level: 'state_wide',
        reason: `State-wide programme (${locCode}) covers district "${target.district}".`,
      };
    }
    return {
      matched: true,
      level: locDistrict ? 'exact_district' : 'state_wide',
      reason: `Matched jurisdiction ${locCode}${locDistrict ? ` (${location.district})` : ''}.`,
    };
  }

  // Only treat sub-jurisdictions of the same non-national state (e.g. IN-MH-PUN vs IN-MH).
  if (
    locCode !== 'IN' &&
    targetCode !== 'IN' &&
    locState === targetState &&
    (targetCode.startsWith(`${locCode}-`) || locCode.startsWith(`${targetCode}-`))
  ) {
    return {
      matched: true,
      level: 'state_wide',
      reason: `Matched parent state code ${targetState}.`,
    };
  }

  return {
    matched: false,
    level: 'mismatch',
    reason: `Location "${locCode}" does not match requested jurisdiction "${targetCode}".`,
  };
}

/**
 * Validates foreign-key references and jurisdiction alignment across normalized entities.
 */
export function validateCrossEntityReferences(dataset = {}) {
  const authorities = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const programmes = new Map((dataset.programmes || []).map((p) => [p.id, p]));
  const locations = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const periods = new Map((dataset.reportingPeriods || []).map((r) => [r.id, r]));
  const issues = [];

  (dataset.programmes || []).forEach((prog) => {
    const auth = authorities.get(prog.authorityId);
    if (!auth) {
      issues.push({ entityType: 'programme', id: prog.id, severity: 'error', message: `Unknown authorityId "${prog.authorityId}".` });
    }
    (prog.locationIds || []).forEach((locId) => {
      const loc = locations.get(locId);
      if (!loc) {
        issues.push({ entityType: 'programme', id: prog.id, severity: 'error', message: `Unknown locationId "${locId}".` });
      } else if (auth && auth.jurisdictionCode !== 'IN' && loc.jurisdictionCode !== 'IN' && auth.jurisdictionCode !== loc.jurisdictionCode) {
        issues.push({
          entityType: 'programme',
          id: prog.id,
          severity: 'warning',
          message: `Jurisdiction mismatch between authority (${auth.jurisdictionCode}) and location (${loc.jurisdictionCode}).`,
        });
      }
    });
    (prog.reportingPeriodIds || []).forEach((periodId) => {
      if (!periods.has(periodId)) {
        issues.push({ entityType: 'programme', id: prog.id, severity: 'error', message: `Unknown reportingPeriodId "${periodId}".` });
      }
    });
  });

  (dataset.documents || []).forEach((doc) => {
    if (!authorities.has(doc.authorityId)) {
      issues.push({ entityType: 'document', id: doc.id, severity: 'error', message: `Unknown authorityId "${doc.authorityId}".` });
    }
    if (!programmes.has(doc.programmeId)) {
      issues.push({ entityType: 'document', id: doc.id, severity: 'error', message: `Unknown programmeId "${doc.programmeId}".` });
    }
    if (!periods.has(doc.reportingPeriodId)) {
      issues.push({ entityType: 'document', id: doc.id, severity: 'error', message: `Unknown reportingPeriodId "${doc.reportingPeriodId}".` });
    }
  });

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
  };
}

function daysBetween(olderIso, referenceIso) {
  const older = Date.parse(olderIso);
  const ref = Date.parse(referenceIso);
  if (Number.isNaN(older) || Number.isNaN(ref)) return null;
  return Math.floor((ref - older) / (1000 * 60 * 60 * 24));
}

/**
 * Finds active official documents in the same programme + period + type group
 * that publish conflicting values on material disclosed fields.
 */
export function detectDocumentConflicts(document, allDocuments = []) {
  if (!document || document.entityType !== 'document') return [];
  if (document.dataLayer !== DATA_LAYERS.OFFICIAL) return [];
  if (document.provenance?.retrievalStatus !== RETRIEVAL_STATUSES.ACTIVE) return [];

  const compareFields = [
    { key: 'totalWeightPercent', getter: (d) => d.criteriaSummary?.totalWeightPercent },
    { key: 'totalAwardAmountInr', getter: (d) => d.awardSummary?.totalAwardAmountInr },
    { key: 'awardedCount', getter: (d) => d.awardSummary?.awardedCount },
    { key: 'applicationDeadline', getter: (d) => d.applicationDeadline },
  ];

  const conflicts = [];
  allDocuments.forEach((other) => {
    if (!other || other.id === document.id) return;
    if (other.dataLayer !== DATA_LAYERS.OFFICIAL) return;
    if (other.provenance?.retrievalStatus !== RETRIEVAL_STATUSES.ACTIVE) return;
    if (other.programmeId !== document.programmeId) return;
    if (other.reportingPeriodId !== document.reportingPeriodId) return;
    // Direct comparison within same documentType or between application_notice and corrigendum.
    const sameSeriesGroup =
      other.documentType === document.documentType ||
      (document.documentType === DOCUMENT_TYPES.APPLICATION_NOTICE &&
        other.documentType === DOCUMENT_TYPES.CORRIGENDUM) ||
      (document.documentType === DOCUMENT_TYPES.CORRIGENDUM &&
        other.documentType === DOCUMENT_TYPES.APPLICATION_NOTICE) ||
      (document.documentType === DOCUMENT_TYPES.EVALUATION_CRITERIA &&
        other.documentType === DOCUMENT_TYPES.CORRIGENDUM) ||
      (document.documentType === DOCUMENT_TYPES.CORRIGENDUM &&
        other.documentType === DOCUMENT_TYPES.EVALUATION_CRITERIA);
    if (!sameSeriesGroup) return;

    compareFields.forEach(({ key, getter }) => {
      const a = getter(document);
      const b = getter(other);
      if (a !== undefined && a !== null && b !== undefined && b !== null && a !== b) {
        conflicts.push({
          field: key,
          thisValue: a,
          otherValue: b,
          conflictingDocumentId: other.id,
          conflictingTitle: other.title,
          conflictingVersion: other.provenance?.documentVersion || '',
          conflictingPublishedAt: other.provenance?.publishedAt || '',
        });
      }
    });
  });

  return conflicts;
}

/**
 * Priority-ordered source-health evaluation:
 * 1. missing_provenance
 * 2. checksum_mismatch
 * 3. conflicting
 * 4. unavailable
 * 5. stale (>180 days)
 * 6. review_due_soon (121-180 days or future date anomaly)
 * 7. healthy
 */
export function evaluateSourceHealth(record, allDocuments = [], referenceDate = new Date().toISOString()) {
  const prov = record?.provenance || {};
  const reasons = [];

  const hasMissingProvenance =
    !prov.sourceName ||
    !prov.sourceUrl ||
    (record?.dataLayer === DATA_LAYERS.OFFICIAL && !isOfficialGovernmentUrl(prov.sourceUrl)) ||
    !isValidIsoDate(prov.publishedAt) ||
    !isValidIsoDate(prov.retrievedAt) ||
    !isValidIsoDate(prov.lastVerifiedAt) ||
    !isValidSemver(prov.documentVersion);

  if (hasMissingProvenance) {
    reasons.push('One or more required provenance fields (HTTPS .gov.in/.nic.in URL, dates, or semver) are missing or invalid.');
    return { status: SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE, daysSinceVerified: null, conflicts: [], reasons };
  }

  const checksumCheck = verifyDocumentChecksum(record);
  if (checksumCheck.status === 'mismatch' || checksumCheck.status === 'invalid_format') {
    reasons.push(
      checksumCheck.status === 'mismatch'
        ? 'Stored SHA-256 checksum does not match canonical record contents.'
        : 'Stored SHA-256 checksum format is invalid.'
    );
    return {
      status: SOURCE_HEALTH_STATUSES.CHECKSUM_MISMATCH,
      daysSinceVerified: daysBetween(prov.lastVerifiedAt, referenceDate),
      conflicts: [],
      checksum: checksumCheck,
      reasons,
    };
  }

  const conflicts = record?.entityType === 'document' ? detectDocumentConflicts(record, allDocuments) : [];
  if (conflicts.length > 0) {
    reasons.push(`Active official records conflict on: ${Array.from(new Set(conflicts.map((c) => c.field))).join(', ')}.`);
    return {
      status: SOURCE_HEALTH_STATUSES.CONFLICTING,
      daysSinceVerified: daysBetween(prov.lastVerifiedAt, referenceDate),
      conflicts,
      checksum: checksumCheck,
      reasons,
    };
  }

  if (
    prov.retrievalStatus === RETRIEVAL_STATUSES.UNAVAILABLE ||
    prov.retrievalStatus === RETRIEVAL_STATUSES.WITHDRAWN
  ) {
    reasons.push(`Source document is marked "${prov.retrievalStatus}"; prior metadata is preserved without inferring missing contents.`);
    return {
      status: SOURCE_HEALTH_STATUSES.UNAVAILABLE,
      daysSinceVerified: daysBetween(prov.lastVerifiedAt, referenceDate),
      conflicts: [],
      checksum: checksumCheck,
      reasons,
    };
  }

  const ageDays = daysBetween(prov.lastVerifiedAt, referenceDate);
  if (ageDays !== null && ageDays > HEALTH_STALE_DAYS) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${HEALTH_STALE_DAYS}-day freshness window).`);
    return {
      status: SOURCE_HEALTH_STATUSES.STALE,
      daysSinceVerified: ageDays,
      conflicts: [],
      checksum: checksumCheck,
      reasons,
    };
  }

  if (ageDays !== null && (ageDays > HEALTH_REVIEW_DUE_DAYS || ageDays < 0)) {
    reasons.push(
      ageDays < 0
        ? `Future lastVerifiedAt anomaly (${ageDays} days relative to reference date).`
        : `Last verified ${ageDays} days ago (review due window: ${HEALTH_REVIEW_DUE_DAYS + 1}-${HEALTH_STALE_DAYS} days).`
    );
    return {
      status: SOURCE_HEALTH_STATUSES.REVIEW_DUE_SOON,
      daysSinceVerified: ageDays,
      conflicts: [],
      checksum: checksumCheck,
      reasons,
    };
  }

  return {
    status: SOURCE_HEALTH_STATUSES.HEALTHY,
    daysSinceVerified: ageDays,
    conflicts: [],
    checksum: checksumCheck,
    reasons: [`Verified within the ${HEALTH_REVIEW_DUE_DAYS}-day review window.`],
  };
}

export function summarizeSourceHealth(documents = [], referenceDate = new Date().toISOString()) {
  const counts = {
    total: documents.length,
    healthy: 0,
    review_due_soon: 0,
    stale: 0,
    missing_provenance: 0,
    conflicting: 0,
    unavailable: 0,
    checksum_mismatch: 0,
  };
  documents.forEach((doc) => {
    const result = evaluateSourceHealth(doc, documents, referenceDate);
    counts[result.status] = (counts[result.status] || 0) + 1;
  });
  return counts;
}

const COLLECTION_KEY_BY_ENTITY = Object.freeze({
  authority: 'authorities',
  programme: 'programmes',
  document: 'documents',
  location: 'locations',
  reportingPeriod: 'reportingPeriods',
});

/**
 * Ingests a batch of incoming records into a normalized dataset with:
 * - Validation (schema, provenance, official HTTPS domain, privacy, checksum)
 * - Exact duplicate detection via dedupe key + SHA-256 fingerprint
 * - Rejection of mutated payloads reusing an existing version string
 * - Automatic archiving of superseded prior document versions
 */
export function ingestBatch(existingDataset = {}, incomingRecords = [], options = {}) {
  const nextDataset = {
    authorities: structuredClone(existingDataset.authorities || []),
    programmes: structuredClone(existingDataset.programmes || []),
    documents: structuredClone(existingDataset.documents || []),
    locations: structuredClone(existingDataset.locations || []),
    reportingPeriods: structuredClone(existingDataset.reportingPeriods || []),
  };

  const accepted = [];
  const duplicates = [];
  const rejected = [];
  const superseded = [];

  incomingRecords.forEach((raw, index) => {
    const validation = validateIngestionRecord(raw, { verifyChecksum: options.verifyChecksum !== false });
    if (!validation.valid) {
      rejected.push({ index, id: raw?.id || null, errors: validation.errors });
      return;
    }

    const record = validation.record;
    const collectionKey = COLLECTION_KEY_BY_ENTITY[record.entityType];
    const list = nextDataset[collectionKey];
    const incomingDedupeKey = computeRecordDedupeKey(record);
    const incomingFingerprint = computeContentFingerprint(record);

    // Check exact ID or exact dedupe-key collision.
    const sameKeyIdx = list.findIndex((item) => computeRecordDedupeKey(item) === incomingDedupeKey);
    if (sameKeyIdx >= 0) {
      const existing = list[sameKeyIdx];
      const existingFingerprint = computeContentFingerprint(existing);
      if (existingFingerprint === incomingFingerprint) {
        duplicates.push({ index, id: record.id, dedupeKey: incomingDedupeKey, reason: 'Exact duplicate payload.' });
        return;
      }
      rejected.push({
        index,
        id: record.id,
        errors: [
          `Version reuse conflict: "${incomingDedupeKey}" already exists with a different content fingerprint. Publish a new semver version instead.`,
        ],
      });
      return;
    }

    // Stamp computed checksum if absent so ingested records remain auditable.
    if (!record.provenance.checksumSha256) {
      record.provenance.checksumSha256 = computeRecordChecksum(record);
    }

    // Handle document version superseding within same logicalSeriesId.
    if (record.entityType === 'document') {
      const seriesIdx = list.findIndex(
        (item) =>
          item.logicalSeriesId === record.logicalSeriesId &&
          item.provenance?.retrievalStatus === RETRIEVAL_STATUSES.ACTIVE
      );
      if (seriesIdx >= 0) {
        const previous = list[seriesIdx];
        const cmp = compareSemver(
          record.provenance.documentVersion,
          previous.provenance.documentVersion
        );
        if (cmp > 0) {
          const archivedPrev = {
            ...structuredClone(previous),
            archivedHistory: undefined,
            provenance: {
              ...previous.provenance,
              retrievalStatus: RETRIEVAL_STATUSES.ARCHIVED,
              supersededBy: record.id,
            },
          };
          delete archivedPrev.archivedHistory;
          record.archivedHistory = [...(previous.archivedHistory || []), archivedPrev];
          list[seriesIdx] = record;
          superseded.push({
            previousId: previous.id,
            previousVersion: previous.provenance.documentVersion,
            newId: record.id,
            newVersion: record.provenance.documentVersion,
            logicalSeriesId: record.logicalSeriesId,
          });
          accepted.push(record);
          return;
        }
      }
    }

    list.push(record);
    accepted.push(record);
  });

  const referenceAudit = validateCrossEntityReferences(nextDataset);
  const referenceDate = options.referenceDate || new Date().toISOString();
  const conflictCount = nextDataset.documents.filter(
    (doc) => evaluateSourceHealth(doc, nextDataset.documents, referenceDate).status === SOURCE_HEALTH_STATUSES.CONFLICTING
  ).length;

  return {
    accepted,
    duplicates,
    rejected,
    superseded,
    referenceAudit,
    dataset: nextDataset,
    summary: {
      totalIncoming: incomingRecords.length,
      acceptedCount: accepted.length,
      duplicateCount: duplicates.length,
      rejectedCount: rejected.length,
      supersededCount: superseded.length,
      conflictCount,
    },
  };
}

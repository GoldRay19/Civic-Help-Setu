/**
 * @file ingestion.js
 * @description Ingestion validation, schema migration, deterministic checksums, duplicate
 * detection, monotonic semver updates, jurisdiction matching, and source-health monitoring
 * for the Public District Government Health Programme Referral and Diagnostic Network Directory (#5630).
 */

import {
  HEALTH_STATUSES,
  LEGACY_SCHEMA_VERSION,
  PROVENANCE_TYPES,
  SOURCE_SCHEMA_VERSION,
  isOfficialHttpsUrl,
  isValidIsoDate,
  isValidSemver,
  validateEntityRecord,
} from './models.js';

export const REVIEW_DUE_DAYS = 120;
export const STALE_AFTER_DAYS = 180;

function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

/**
 * Deterministic synchronous 64-bit FNV-1a digest fallback (for environments without Web Crypto).
 */
export function computeContentDigestSync(payload) {
  const input = typeof payload === 'string' ? payload : stableStringify(payload);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `fnv1a64:${hex1}${hex2}`;
}

/**
 * Computes a SHA-256 document checksum using Web Crypto when available, otherwise falls
 * back to the deterministic synchronous fnv1a64 digest.
 */
export async function computeDocumentChecksum(payload) {
  const input = typeof payload === 'string' ? payload : stableStringify(payload);
  try {
    const subtle = globalThis?.crypto?.subtle;
    if (subtle && typeof TextEncoder !== 'undefined') {
      const bytes = new TextEncoder().encode(input);
      const buffer = await subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256:${hex}`;
    }
  } catch {
    // Fall back to deterministic synchronous digest.
  }
  return computeContentDigestSync(input);
}

/**
 * Upgrades a legacy v0.9.0 document record to the current v1.0.0 schema.
 */
export function migrateDocumentToCurrentVersion(doc) {
  if (!doc || typeof doc !== 'object') {
    throw new Error('Document record must be an object.');
  }
  const schemaVer = doc.schemaVersion || LEGACY_SCHEMA_VERSION;
  if (schemaVer === SOURCE_SCHEMA_VERSION && Array.isArray(doc.archivedHistory)) {
    return { ...doc, schemaVersion: SOURCE_SCHEMA_VERSION };
  }
  return {
    ...doc,
    schemaVersion: SOURCE_SCHEMA_VERSION,
    seriesId: doc.seriesId || `series-${doc.id || 'unknown'}`,
    sourceUrl: doc.sourceUrl || doc.officialUrl || '',
    lastVerifiedDate: doc.lastVerifiedDate || doc.verifiedOn || '',
    version: isValidSemver(doc.version) ? doc.version : doc.docVersion || '1.0.0',
    availability: doc.availability || 'reachable',
    provenance: doc.provenance || PROVENANCE_TYPES.OFFICIAL,
    checksum: doc.checksum || '',
    archivedHistory: Array.isArray(doc.archivedHistory) ? doc.archivedHistory : [],
  };
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return 0;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function computeRecordDedupeKey(record = {}) {
  return [
    record.seriesId || record.id || '',
    record.authorityId || '',
    record.locationId || '',
    record.reportingPeriodId || '',
  ]
    .map((part) => String(part).trim().toLowerCase())
    .join('::');
}

export function computePayloadFingerprint(record = {}) {
  const material = {
    title: record.title || '',
    summary: record.summary || '',
    sourceUrl: record.sourceUrl || '',
    publishedClaimValue: record.publishedClaimValue || '',
    availability: record.availability || '',
    documentType: record.documentType || '',
    checksum: record.checksum || '',
  };
  return computeContentDigestSync(material);
}

/**
 * Validates an incoming ingestion record, rejecting crowd-sourced records attempting
 * to enter the official layer.
 */
export function validateIngestionRecord(entityType, record) {
  const base = validateEntityRecord(entityType, record);
  const errors = [...base.errors];
  const warnings = [...base.warnings];

  if (
    entityType === 'document' &&
    record?.provenance === PROVENANCE_TYPES.COMMUNITY
  ) {
    errors.push('Community-submitted records cannot be ingested directly as official documents.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    dedupeKey: computeRecordDedupeKey(record),
    fingerprint: computePayloadFingerprint(record),
  };
}

/**
 * Ingests a document update into an existing collection with duplicate detection,
 * same-version mutation rejection, monotonic semver enforcement, and archival of
 * superseded snapshots in archivedHistory.
 */
export function ingestSourceUpdate(existingDocuments = [], rawIncoming) {
  const incoming = migrateDocumentToCurrentVersion(rawIncoming);
  const validation = validateIngestionRecord('document', incoming);
  if (!validation.valid) {
    return {
      status: 'rejected',
      reason: validation.errors.join(' '),
      errors: validation.errors,
      warnings: validation.warnings,
      documents: existingDocuments,
    };
  }

  const normalizedDoc = {
    ...incoming,
    checksum: incoming.checksum || computePayloadFingerprint(incoming),
    archivedHistory: Array.isArray(incoming.archivedHistory) ? [...incoming.archivedHistory] : [],
  };

  const matchIndex = existingDocuments.findIndex(
    (doc) =>
      doc.id === normalizedDoc.id ||
      (doc.seriesId &&
        normalizedDoc.seriesId &&
        doc.seriesId === normalizedDoc.seriesId &&
        doc.authorityId === normalizedDoc.authorityId &&
        doc.locationId === normalizedDoc.locationId),
  );

  if (matchIndex === -1) {
    return {
      status: 'inserted',
      record: normalizedDoc,
      warnings: validation.warnings,
      documents: [...existingDocuments, normalizedDoc],
    };
  }

  const current = existingDocuments[matchIndex];
  const currentFingerprint = computePayloadFingerprint(current);
  const incomingFingerprint = computePayloadFingerprint(normalizedDoc);

  if (current.version === normalizedDoc.version) {
    if (currentFingerprint === incomingFingerprint) {
      return {
        status: 'duplicate_skipped',
        record: current,
        warnings: validation.warnings,
        documents: existingDocuments,
      };
    }
    return {
      status: 'rejected',
      reason: `Version conflict: payload mutated while reusing existing version ${normalizedDoc.version}. Increment semantic version to publish an update.`,
      errors: [`Mutated payload reuses version ${normalizedDoc.version}.`],
      warnings: validation.warnings,
      documents: existingDocuments,
    };
  }

  if (compareSemver(normalizedDoc.version, current.version) < 0) {
    return {
      status: 'rejected',
      reason: `Non-monotonic version: incoming ${normalizedDoc.version} is older than active version ${current.version}.`,
      errors: [`Incoming version ${normalizedDoc.version} < active ${current.version}.`],
      warnings: validation.warnings,
      documents: existingDocuments,
    };
  }

  const archivedSnapshot = {
    version: current.version,
    publishedAt: current.publishedAt || '',
    retrievedAt: current.retrievedAt || '',
    lastVerifiedDate: current.lastVerifiedDate || '',
    sourceUrl: current.sourceUrl || '',
    checksum: current.checksum || currentFingerprint,
    changeNote: `Superseded by v${normalizedDoc.version} on ${normalizedDoc.lastVerifiedDate || 'update'}.`,
  };

  const mergedHistory = [archivedSnapshot, ...(current.archivedHistory || [])];
  const updatedDoc = {
    ...normalizedDoc,
    id: current.id,
    archivedHistory: mergedHistory,
  };

  const nextDocs = existingDocuments.map((doc, idx) => (idx === matchIndex ? updatedDoc : doc));
  return {
    status: 'updated',
    record: updatedDoc,
    supersededVersion: current.version,
    warnings: validation.warnings,
    documents: nextDocs,
  };
}

/**
 * Matches a candidate record/location/programme against user jurisdiction criteria.
 */
export function matchJurisdiction(target = {}, query = {}) {
  const mismatchReasons = [];
  const norm = (val) => String(val || '').trim().toLowerCase();

  if (query.state && norm(target.state) !== norm(query.state)) {
    mismatchReasons.push(`State mismatch: expected "${query.state}", found "${target.state || 'unspecified'}".`);
  }
  if (query.district && norm(target.district) !== norm(query.district)) {
    mismatchReasons.push(
      `District mismatch: expected "${query.district}", found "${target.district || 'unspecified'}".`,
    );
  }
  if (query.block && norm(target.block) !== norm(query.block)) {
    mismatchReasons.push(`Block mismatch: expected "${query.block}", found "${target.block || 'unspecified'}".`);
  }
  if (query.programmeType && norm(target.programmeType) !== norm(query.programmeType)) {
    mismatchReasons.push(
      `Programme mismatch: expected "${query.programmeType}", found "${target.programmeType || 'unspecified'}".`,
    );
  }

  return {
    matched: mismatchReasons.length === 0,
    mismatchReasons,
  };
}

function diffDaysUtc(fromIsoDate, referenceIsoDate) {
  const start = new Date(`${fromIsoDate}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceIsoDate}T00:00:00Z`).getTime();
  return Math.floor((ref - start) / 86400000);
}

/**
 * Detects active official records sharing the same logical seriesId (or conflictGroupId)
 * that publish disagreeing claim values or schedules without an explicit supersession link.
 */
export function detectSeriesConflicts(documents = []) {
  const groups = new Map();
  for (const doc of documents) {
    if (!doc || doc.provenance !== PROVENANCE_TYPES.OFFICIAL) continue;
    if (doc.documentType === 'withdrawal_notice' || doc.supersededById) continue;
    const key = doc.conflictGroupId || doc.seriesId;
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(doc);
  }

  const conflictingDocIds = new Set();
  const conflicts = [];

  for (const [groupKey, groupDocs] of groups.entries()) {
    if (groupDocs.length < 2) continue;
    const distinctClaims = new Set(
      groupDocs.map((d) => String(d.publishedClaimValue || d.summary || '').trim().toLowerCase()),
    );
    if (distinctClaims.size > 1) {
      const ids = groupDocs.map((d) => d.id);
      ids.forEach((id) => conflictingDocIds.add(id));
      conflicts.push({
        groupKey,
        seriesId: groupDocs[0].seriesId,
        documentIds: ids,
        claims: groupDocs.map((d) => ({
          documentId: d.id,
          title: d.title,
          version: d.version,
          lastVerifiedDate: d.lastVerifiedDate,
          value: d.publishedClaimValue || d.summary,
          sourceUrl: d.sourceUrl,
        })),
        provenance: PROVENANCE_TYPES.DERIVED,
        reason: 'Multiple active official documents in the same series report differing details without a supersession link.',
      });
    }
  }

  return { conflictingDocIds, conflicts };
}

/**
 * Classifies source health for a document according to priority:
 * missing_provenance -> conflicting -> unavailable -> stale -> review_due_soon -> healthy.
 */
export function classifySourceHealth(
  doc,
  { referenceDate = '2026-12-25', conflictingDocIds = new Set() } = {},
) {
  if (!doc || !doc.sourceUrl || !isOfficialHttpsUrl(doc.sourceUrl) || !doc.lastVerifiedDate || !isValidIsoDate(doc.lastVerifiedDate)) {
    return {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Missing valid official HTTPS sourceUrl or lastVerifiedDate.',
      provenance: PROVENANCE_TYPES.DERIVED,
    };
  }

  if (conflictingDocIds.has(doc.id)) {
    return {
      status: HEALTH_STATUSES.CONFLICTING,
      ageDays: diffDaysUtc(doc.lastVerifiedDate, referenceDate),
      reason: 'Conflicts with another active official source in the same logical series.',
      provenance: PROVENANCE_TYPES.DERIVED,
    };
  }

  if (doc.availability === 'unavailable') {
    return {
      status: HEALTH_STATUSES.UNAVAILABLE,
      ageDays: diffDaysUtc(doc.lastVerifiedDate, referenceDate),
      reason: 'Official source URL unreachable; prior verified snapshot preserved with retrieval timestamp.',
      provenance: PROVENANCE_TYPES.DERIVED,
    };
  }

  const ageDays = diffDaysUtc(doc.lastVerifiedDate, referenceDate);
  if (ageDays < 0) {
    return {
      status: HEALTH_STATUSES.REVIEW_DUE_SOON,
      ageDays,
      reason: 'Verification date is ahead of reference date; confirm clock/date metadata.',
      provenance: PROVENANCE_TYPES.DERIVED,
    };
  }

  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: HEALTH_STATUSES.STALE,
      ageDays,
      reason: `Last verified ${ageDays} days ago (threshold: >${STALE_AFTER_DAYS} days).`,
      provenance: PROVENANCE_TYPES.DERIVED,
    };
  }

  if (ageDays > REVIEW_DUE_DAYS) {
    return {
      status: HEALTH_STATUSES.REVIEW_DUE_SOON,
      ageDays,
      reason: `Last verified ${ageDays} days ago (review due between ${REVIEW_DUE_DAYS + 1} and ${STALE_AFTER_DAYS} days).`,
      provenance: PROVENANCE_TYPES.DERIVED,
    };
  }

  return {
    status: HEALTH_STATUSES.HEALTHY,
    ageDays,
    reason: `Verified ${ageDays} days ago with valid HTTPS official provenance.`,
    provenance: PROVENANCE_TYPES.DERIVED,
  };
}

/**
 * Generates an aggregated source-health monitoring report for all documents.
 */
export function buildSourceHealthReport(documents = [], referenceDate = '2026-12-25') {
  const { conflictingDocIds, conflicts } = detectSeriesConflicts(documents);
  const counts = {
    [HEALTH_STATUSES.HEALTHY]: 0,
    [HEALTH_STATUSES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATUSES.STALE]: 0,
    [HEALTH_STATUSES.CONFLICTING]: 0,
    [HEALTH_STATUSES.UNAVAILABLE]: 0,
    [HEALTH_STATUSES.MISSING_PROVENANCE]: 0,
  };

  const items = documents.map((doc) => {
    const health = classifySourceHealth(doc, { referenceDate, conflictingDocIds });
    counts[health.status] += 1;
    return {
      documentId: doc.id,
      title: doc.title,
      version: doc.version,
      sourceUrl: doc.sourceUrl || '',
      lastVerifiedDate: doc.lastVerifiedDate || '',
      retrievedAt: doc.retrievedAt || '',
      checksum: doc.checksum || '',
      ...health,
    };
  });

  return {
    referenceDate,
    totalDocuments: documents.length,
    counts,
    conflicts,
    items,
    provenance: PROVENANCE_TYPES.DERIVED,
  };
}

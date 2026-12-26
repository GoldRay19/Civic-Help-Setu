/**
 * Ingestion validation, deterministic checksums, duplicate detection,
 * source update & version superseding, schema migration, and source-health
 * monitoring for the Hostel Mess Contract & Food Service Inspection Explorer (#5631).
 */

import {
  DOCUMENT_TYPES,
  HEALTH_LABELS,
  HEALTH_STATUS,
  PROVENANCE,
  RETRIEVAL_STATUS,
  SCHEMA_VERSION,
  SUPPORTED_LEGACY_VERSIONS,
  detectForbiddenKeys,
  hasUnsupportedVerdictText,
  isOfficialSourceUrl,
  isSafeHttpsUrl,
  isValidChecksum,
  isValidIsoDate,
  isValidIsoTimestamp,
  isValidReportingPeriodId,
  isValidSemver,
} from './models.js';

export const STALE_THRESHOLD_DAYS = 180;
export const REVIEW_DUE_SOON_DAYS = 120;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Synchronous deterministic 64-bit FNV-1a content fingerprint used for
 * SSR-safe deduplication and version integrity checks when Web Crypto
 * is unavailable or synchronous evaluation is required.
 */
export function computeContentDigestSync(payload) {
  const canonical = canonicalizeForHash(payload);
  let h1 = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < canonical.length; i += 1) {
    h1 ^= BigInt(canonical.charCodeAt(i));
    h1 = (h1 * prime) & mask;
  }
  return `fnv1a64:${h1.toString(16).padStart(16, '0')}`;
}

/**
 * Async SHA-256 checksum via Web Crypto API when available; falls back
 * transparently to deterministic FNV-1a 64-bit digest in restricted contexts.
 */
export async function computeDocumentChecksum(payload) {
  const canonical = canonicalizeForHash(payload);
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
      const encoded = new TextEncoder().encode(canonical);
      const buffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256:${hex}`;
    }
  } catch {
    // Fallback below when subtle crypto is restricted.
  }
  return computeContentDigestSync(payload);
}

export function canonicalizeForHash(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForHash(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalizeForHash(value[k])}`)
    .join(',')}}`;
}

export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  const series = String(record.logicalSeriesId || record.id || '').trim().toLowerCase();
  const docType = String(record.documentType || record.entityType || 'record').trim().toLowerCase();
  const version = String(record.documentVersion || '1.0.0').trim().toLowerCase();
  const period = String(record.reportingPeriodId || '').trim().toLowerCase();
  const url = String(record.sourceUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  return [series, docType, version, period, url].join('|');
}

export function migrateDocumentToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    throw new Error('Cannot migrate non-object record.');
  }
  const version = rawRecord.schemaVersion || '0.9.0';
  if (version === SCHEMA_VERSION) {
    return { ...rawRecord, migratedFromVersion: rawRecord.migratedFromVersion || null };
  }
  if (!SUPPORTED_LEGACY_VERSIONS.includes(version)) {
    throw new Error(`Unsupported legacy schemaVersion "${version}".`);
  }
  return {
    id: rawRecord.id,
    logicalSeriesId: rawRecord.logicalSeriesId || rawRecord.seriesId || rawRecord.id,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: version,
    entityType: 'document',
    documentType: rawRecord.documentType || rawRecord.type || DOCUMENT_TYPES.INSPECTION_REPORT,
    title: rawRecord.title || 'Untitled Disclosure',
    assetId: rawRecord.assetId || rawRecord.hostelId || '',
    authorityId: rawRecord.authorityId || '',
    reportingPeriodId: rawRecord.reportingPeriodId || rawRecord.period || '',
    provenance: rawRecord.provenance || rawRecord.layer || PROVENANCE.OFFICIAL,
    sourceName: rawRecord.sourceName || rawRecord.publisher || '',
    sourceUrl: rawRecord.sourceUrl || rawRecord.url || '',
    publishedAt: rawRecord.publishedAt || rawRecord.publishDate || '',
    retrievedAt: rawRecord.retrievedAt || rawRecord.fetchedAt || '',
    lastVerifiedDate: rawRecord.lastVerifiedDate || rawRecord.verifiedDate || rawRecord.publishedAt || '',
    documentVersion: rawRecord.documentVersion || rawRecord.version || '1.0.0',
    retrievalStatus: rawRecord.retrievalStatus || rawRecord.status || RETRIEVAL_STATUS.VERIFIED,
    checksum: rawRecord.checksum || computeContentDigestSync({ title: rawRecord.title, url: rawRecord.sourceUrl }),
    summary: rawRecord.summary || '',
    reportedMealRateInr: rawRecord.reportedMealRateInr ?? null,
    reportedDailyMeals: rawRecord.reportedDailyMeals ?? null,
    reportedDeficienciesCount: rawRecord.reportedDeficienciesCount ?? null,
    supersededBy: rawRecord.supersededBy || null,
    archivedHistory: Array.isArray(rawRecord.archivedHistory) ? rawRecord.archivedHistory : [],
  };
}

export function validateIncomingDocument(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings };
  }

  const requiredFields = ['id', 'logicalSeriesId', 'documentType', 'title', 'provenance', 'assetId', 'authorityId'];
  requiredFields.forEach((field) => {
    if (!record[field] || (typeof record[field] === 'string' && !record[field].trim())) {
      errors.push(`Missing required field "${field}".`);
    }
  });

  if (record.documentType && !Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
    errors.push(`Unknown documentType "${record.documentType}".`);
  }

  if (record.provenance && !Object.values(PROVENANCE).includes(record.provenance)) {
    errors.push(`Invalid provenance "${record.provenance}".`);
  }

  if (record.reportingPeriodId && !isValidReportingPeriodId(record.reportingPeriodId)) {
    errors.push(`Invalid reportingPeriodId "${record.reportingPeriodId}". Expected YYYY-QN, YYYY-HN, YYYY-MM, or YYYY-FYYY.`);
  }

  if (record.documentVersion && !isValidSemver(record.documentVersion)) {
    errors.push(`Invalid documentVersion "${record.documentVersion}". Expected semantic version x.y.z.`);
  }

  if (record.checksum && !isValidChecksum(record.checksum)) {
    errors.push(`Invalid checksum "${record.checksum}". Expected sha256:<64 hex> or fnv1a64:<16 hex>.`);
  }

  if (record.publishedAt && !isValidIsoDate(record.publishedAt)) {
    errors.push(`Invalid publishedAt date "${record.publishedAt}".`);
  }

  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate "${record.lastVerifiedDate}".`);
  }

  if (record.retrievedAt && !isValidIsoTimestamp(record.retrievedAt)) {
    errors.push(`Invalid retrievedAt timestamp "${record.retrievedAt}".`);
  }

  if (
    record.publishedAt &&
    isValidIsoDate(record.publishedAt) &&
    record.retrievedAt &&
    isValidIsoTimestamp(record.retrievedAt)
  ) {
    const pubMs = new Date(`${record.publishedAt}T00:00:00Z`).getTime();
    const retMs = new Date(record.retrievedAt).getTime();
    if (retMs < pubMs) {
      errors.push('Timestamp ordering error: retrievedAt cannot be earlier than publishedAt.');
    }
  }

  if (record.provenance === PROVENANCE.OFFICIAL) {
    if (!record.sourceUrl) {
      errors.push('Official documents require an HTTPS sourceUrl.');
    } else if (!isSafeHttpsUrl(record.sourceUrl)) {
      errors.push('Official sourceUrl must use HTTPS.');
    } else if (!isOfficialSourceUrl(record.sourceUrl)) {
      warnings.push('sourceUrl is HTTPS but not on a recognized .gov.in / .nic.in / .ac.in / .edu.in domain.');
    }
    if (!record.sourceName) {
      warnings.push('Official document should include sourceName for clear attribution.');
    }
    if (!record.retrievedAt) {
      warnings.push('Official document is missing retrievedAt timestamp.');
    }
    if (!record.lastVerifiedDate) {
      warnings.push('Official document is missing lastVerifiedDate.');
    }
  }

  const forbidden = detectForbiddenKeys(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden PII or unsupported certification keys detected: ${forbidden.join(', ')}.`);
  }

  if (hasUnsupportedVerdictText(`${record.title || ''} ${record.summary || ''}`)) {
    errors.push('Text contains unsupported certification, legal entitlement, or star-rating verdict language.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function diffDocumentVersions(previousDoc, nextDoc) {
  const fields = [
    'title',
    'documentVersion',
    'publishedAt',
    'retrievedAt',
    'lastVerifiedDate',
    'retrievalStatus',
    'sourceUrl',
    'checksum',
    'summary',
    'reportedMealRateInr',
    'reportedDailyMeals',
    'reportedDeficienciesCount',
    'supersededBy',
  ];
  const changes = [];
  fields.forEach((field) => {
    const before = previousDoc ? previousDoc[field] ?? null : null;
    const after = nextDoc ? nextDoc[field] ?? null : null;
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes.push({ field, before, after });
    }
  });
  return changes;
}

/**
 * Ingests a batch of incoming documents against an existing collection:
 * - Migrates legacy 0.9.0 records to 1.0.0.
 * - Validates schema, URLs, timestamps, checksums, and zero-PII/no-verdict rules.
 * - Detects exact duplicates (same dedupe key & identical checksum/payload).
 * - Rejects conflicting mutated payloads reusing an existing version string.
 * - Supersedes older versions on the same logicalSeriesId while preserving
 *   prior snapshots in archivedHistory.
 */
export function ingestDocumentBatch(existingDocs, incomingDocs, options = {}) {
  const autoChecksum = options.autoChecksum !== false;
  const accepted = [];
  const superseded = [];
  const duplicates = [];
  const rejected = [];

  const working = (Array.isArray(existingDocs) ? existingDocs : []).map((doc) => ({
    ...doc,
    archivedHistory: Array.isArray(doc.archivedHistory) ? [...doc.archivedHistory] : [],
  }));

  const bySeries = new Map();
  const byDedupeKey = new Map();

  working.forEach((doc) => {
    byDedupeKey.set(computeRecordDedupeKey(doc), doc);
    if (doc.logicalSeriesId && doc.retrievalStatus !== RETRIEVAL_STATUS.ARCHIVED) {
      bySeries.set(doc.logicalSeriesId, doc);
    }
  });

  (Array.isArray(incomingDocs) ? incomingDocs : []).forEach((raw) => {
    let candidate;
    try {
      candidate = migrateDocumentToCurrentVersion(raw);
    } catch (err) {
      rejected.push({ id: raw?.id || 'unknown', reason: err.message, errors: [err.message] });
      return;
    }

    if (autoChecksum && !candidate.checksum) {
      candidate.checksum = computeContentDigestSync({
        title: candidate.title,
        summary: candidate.summary,
        sourceUrl: candidate.sourceUrl,
        reportedMealRateInr: candidate.reportedMealRateInr,
        reportedDailyMeals: candidate.reportedDailyMeals,
        reportedDeficienciesCount: candidate.reportedDeficienciesCount,
      });
    }

    const validation = validateIncomingDocument(candidate);
    if (!validation.valid) {
      rejected.push({
        id: candidate.id || 'unknown',
        reason: validation.errors.join(' '),
        errors: validation.errors,
        warnings: validation.warnings,
      });
      return;
    }

    const dedupeKey = computeRecordDedupeKey(candidate);
    if (byDedupeKey.has(dedupeKey)) {
      const existing = byDedupeKey.get(dedupeKey);
      if (existing.checksum === candidate.checksum) {
        duplicates.push({
          id: candidate.id,
          duplicateOf: existing.id,
          dedupeKey,
          reason: 'Exact duplicate record (matching series, version, period, URL, and checksum).',
        });
      } else {
        rejected.push({
          id: candidate.id,
          reason: `Checksum mismatch for existing version ${candidate.documentVersion} of series "${candidate.logicalSeriesId}". Increment documentVersion for updates.`,
          errors: ['Version reuse with mutated payload is not allowed.'],
        });
      }
      return;
    }

    const priorActive = bySeries.get(candidate.logicalSeriesId);
    if (priorActive) {
      const comparison = compareSemver(candidate.documentVersion, priorActive.documentVersion);
      if (comparison <= 0) {
        rejected.push({
          id: candidate.id,
          reason: `Incoming version ${candidate.documentVersion} must be newer than active version ${priorActive.documentVersion} for series "${candidate.logicalSeriesId}".`,
          errors: ['Non-monotonic version update rejected.'],
        });
        return;
      }

      const archivedSnapshot = {
        ...priorActive,
        retrievalStatus: RETRIEVAL_STATUS.ARCHIVED,
        supersededBy: candidate.id,
        archivedHistory: [],
      };

      const nextDoc = {
        ...candidate,
        archivedHistory: [...(priorActive.archivedHistory || []), archivedSnapshot],
      };

      const idx = working.findIndex((item) => item.id === priorActive.id);
      if (idx >= 0) {
        working[idx] = {
          ...priorActive,
          retrievalStatus: RETRIEVAL_STATUS.ARCHIVED,
          supersededBy: candidate.id,
        };
      }
      working.push(nextDoc);
      bySeries.set(nextDoc.logicalSeriesId, nextDoc);
      byDedupeKey.set(dedupeKey, nextDoc);

      const diffs = diffDocumentVersions(priorActive, nextDoc);
      superseded.push({
        previousId: priorActive.id,
        newId: nextDoc.id,
        logicalSeriesId: nextDoc.logicalSeriesId,
        changes: diffs,
      });
      accepted.push({ id: nextDoc.id, action: 'superseded', warnings: validation.warnings, record: nextDoc });
      return;
    }

    working.push(candidate);
    bySeries.set(candidate.logicalSeriesId, candidate);
    byDedupeKey.set(dedupeKey, candidate);
    accepted.push({ id: candidate.id, action: 'inserted', warnings: validation.warnings, record: candidate });
  });

  return {
    documents: working,
    accepted,
    superseded,
    duplicates,
    rejected,
  };
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/**
 * Detects conflicting active official disclosures for the same hostel asset
 * and reporting period (for example, disagreement on contracted meal rate
 * or reported inspection deficiency count).
 */
export function detectDocumentConflicts(documents) {
  const activeOfficial = (Array.isArray(documents) ? documents : []).filter(
    (doc) =>
      doc.provenance === PROVENANCE.OFFICIAL &&
      doc.retrievalStatus !== RETRIEVAL_STATUS.ARCHIVED &&
      doc.retrievalStatus !== RETRIEVAL_STATUS.WITHDRAWN,
  );

  const grouped = new Map();
  activeOfficial.forEach((doc) => {
    const key = `${doc.assetId}|${doc.reportingPeriodId || 'all'}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(doc);
  });

  const conflicts = [];
  grouped.forEach((group, key) => {
    if (group.length < 2) return;
    const mealRates = new Set(
      group
        .filter((d) => typeof d.reportedMealRateInr === 'number')
        .map((d) => d.reportedMealRateInr),
    );
    const deficiencies = new Set(
      group
        .filter((d) => typeof d.reportedDeficienciesCount === 'number')
        .map((d) => d.reportedDeficienciesCount),
    );

    if (mealRates.size > 1) {
      conflicts.push({
        id: `conflict-meal-${key}`,
        assetId: group[0].assetId,
        reportingPeriodId: group[0].reportingPeriodId,
        field: 'reportedMealRateInr',
        values: Array.from(mealRates),
        documentIds: group
          .filter((d) => typeof d.reportedMealRateInr === 'number')
          .map((d) => d.id),
        description: `Active official documents disagree on daily meal rate (₹${Array.from(mealRates).join(' vs ₹')}).`,
      });
    }

    if (deficiencies.size > 1) {
      conflicts.push({
        id: `conflict-def-${key}`,
        assetId: group[0].assetId,
        reportingPeriodId: group[0].reportingPeriodId,
        field: 'reportedDeficienciesCount',
        values: Array.from(deficiencies),
        documentIds: group
          .filter((d) => typeof d.reportedDeficienciesCount === 'number')
          .map((d) => d.id),
        description: `Active official documents report differing inspection deficiency counts (${Array.from(deficiencies).join(' vs ')}).`,
      });
    }
  });

  return conflicts;
}

/**
 * Evaluates source-health status in strict priority order:
 * missing_provenance > conflicting > unavailable > stale > review_due_soon > healthy.
 */
export function evaluateDocumentHealth(doc, conflicts = [], asOfDate = '2026-12-25') {
  if (!doc || typeof doc !== 'object') {
    return {
      status: HEALTH_STATUS.MISSING_PROVENANCE,
      label: HEALTH_LABELS.missing_provenance,
      ageDays: null,
      reasons: ['Record is missing or malformed.'],
    };
  }

  if (doc.provenance === PROVENANCE.OFFICIAL) {
    if (doc.retrievalStatus === RETRIEVAL_STATUS.MISSING_PROVENANCE) {
      return {
        status: HEALTH_STATUS.MISSING_PROVENANCE,
        label: HEALTH_LABELS.missing_provenance,
        ageDays: null,
        reasons: ['Official record explicitly flagged with missing provenance.'],
      };
    }
    if (!doc.sourceUrl || !isSafeHttpsUrl(doc.sourceUrl) || !doc.lastVerifiedDate || !isValidIsoDate(doc.lastVerifiedDate)) {
      return {
        status: HEALTH_STATUS.MISSING_PROVENANCE,
        label: HEALTH_LABELS.missing_provenance,
        ageDays: null,
        reasons: ['Official record lacks a valid HTTPS sourceUrl or lastVerifiedDate.'],
      };
    }
  }

  const conflictingHere = conflicts.filter((c) => c.documentIds.includes(doc.id));
  if (conflictingHere.length > 0) {
    return {
      status: HEALTH_STATUS.CONFLICTING,
      label: HEALTH_LABELS.conflicting,
      ageDays: computeAgeDays(doc.lastVerifiedDate, asOfDate),
      reasons: conflictingHere.map((c) => c.description),
    };
  }

  if (
    doc.retrievalStatus === RETRIEVAL_STATUS.UNAVAILABLE ||
    doc.retrievalStatus === RETRIEVAL_STATUS.WITHDRAWN
  ) {
    return {
      status: HEALTH_STATUS.UNAVAILABLE,
      label: HEALTH_LABELS.unavailable,
      ageDays: computeAgeDays(doc.lastVerifiedDate, asOfDate),
      reasons: [
        doc.retrievalStatus === RETRIEVAL_STATUS.WITHDRAWN
          ? 'Official notice was withdrawn; archived snapshot retained for transparency.'
          : 'Official source URL could not be retrieved; prior metadata retained.',
      ],
    };
  }

  const ageDays = computeAgeDays(doc.lastVerifiedDate, asOfDate);
  if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: HEALTH_STATUS.STALE,
      label: HEALTH_LABELS.stale,
      ageDays,
      reasons: [`Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day window).`],
    };
  }

  if (ageDays !== null && (ageDays > REVIEW_DUE_SOON_DAYS || ageDays < 0)) {
    return {
      status: HEALTH_STATUS.REVIEW_DUE_SOON,
      label: HEALTH_LABELS.review_due_soon,
      ageDays,
      reasons: [
        ageDays < 0
          ? 'lastVerifiedDate is ahead of the evaluation date; verify timestamp accuracy.'
          : `Last verified ${ageDays} days ago (approaching ${STALE_THRESHOLD_DAYS}-day staleness window).`,
      ],
    };
  }

  return {
    status: HEALTH_STATUS.HEALTHY,
    label: HEALTH_LABELS.healthy,
    ageDays,
    reasons: [
      ageDays !== null
        ? `Verified ${ageDays} days ago with complete provenance metadata.`
        : 'Source metadata complete.',
    ],
  };
}

function computeAgeDays(isoDate, asOfDate) {
  if (!isValidIsoDate(isoDate) || !isValidIsoDate(asOfDate)) return null;
  const fromMs = new Date(`${isoDate}T00:00:00Z`).getTime();
  const toMs = new Date(`${asOfDate}T00:00:00Z`).getTime();
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

export function buildSourceHealthSummary(documents, asOfDate = '2026-12-25') {
  const conflicts = detectDocumentConflicts(documents);
  const counts = {
    total: 0,
    healthy: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_provenance: 0,
    archived: 0,
  };
  const perDocument = [];

  (Array.isArray(documents) ? documents : []).forEach((doc) => {
    counts.total += 1;
    if (doc.retrievalStatus === RETRIEVAL_STATUS.ARCHIVED) {
      counts.archived += 1;
      perDocument.push({
        id: doc.id,
        status: 'archived',
        label: 'Archived Snapshot',
        ageDays: computeAgeDays(doc.lastVerifiedDate, asOfDate),
        reasons: [`Superseded by ${doc.supersededBy || 'a newer revision'}.`],
      });
      return;
    }
    const result = evaluateDocumentHealth(doc, conflicts, asOfDate);
    counts[result.status] = (counts[result.status] || 0) + 1;
    perDocument.push({ id: doc.id, ...result });
  });

  return {
    asOfDate,
    counts,
    conflicts,
    perDocument,
  };
}

/**
 * Validated ingestion pipeline, deduplication, revision history preservation,
 * source-health classification, conflict detection, and traceability audits (#5643).
 */

import {
  DATA_LAYERS,
  DOCUMENT_CATEGORIES,
  ENTITY_REQUIRED_FIELDS,
  ENTITY_TYPES,
  SOURCE_FRESHNESS_THRESHOLDS_DAYS,
  SUPPORTED_SCHEMA_VERSIONS,
  diffRecordVersions,
  findDisallowedKeys,
  isValidIsoDate,
  isValidSemver,
  migrateRecordToCurrentVersion,
} from './schemas.js';

const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.res.in',
  '.ernet.in',
]);

const OFFICIAL_DOMAIN_ALLOWLIST = Object.freeze([
  'dpl.gov.in',
  'opac.dpl.gov.in',
  'rrrlf.gov.in',
  'nationallibrary.gov.in',
  'annacentenarylibrary.org',
  'tnpubliclibraries.gov.in',
  'keralastatelibrary.gov.in',
  'indiaculture.gov.in',
]);

/**
 * Checks whether a URL is a valid HTTPS official public-library/government source.
 */
export function isOfficialGovernmentUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) return false;
  try {
    const parsed = new URL(urlString.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (OFFICIAL_DOMAIN_ALLOWLIST.includes(host)) return true;
    return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

function isSafeHttpsUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) return false;
  try {
    const parsed = new URL(urlString.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates a single record against versioned schema, provenance, URL trust,
 * reading-history/PII, and out-of-scope rules.
 */
export function validateRecord(rawRecord) {
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { valid: false, errors: ['Record must be a plain JSON object.'], warnings, record: null };
  }

  const version = rawRecord.schemaVersion || '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(version)) {
    errors.push(`Unsupported schemaVersion "${version}". Expected one of: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}.`);
    return { valid: false, errors, warnings, record: null };
  }

  let record;
  try {
    record = migrateRecordToCurrentVersion(rawRecord);
  } catch (err) {
    errors.push(err.message);
    return { valid: false, errors, warnings, record: null };
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType "${record.entityType}". Expected one of: ${ENTITY_TYPES.join(', ')}.`);
    return { valid: false, errors, warnings, record };
  }

  if (!DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${record.dataLayer}". Expected one of: ${DATA_LAYERS.join(', ')}.`);
  }

  const required = ENTITY_REQUIRED_FIELDS[record.entityType] || [];
  required.forEach((field) => {
    const val = record[field];
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '') ||
      (Array.isArray(val) && val.length === 0 && field !== 'supportingDocumentIds');
    if (isEmpty) {
      errors.push(`Missing required field "${field}" for entityType "${record.entityType}".`);
    }
  });

  if (record.entityType === 'document' && !DOCUMENT_CATEGORIES.includes(record.category)) {
    errors.push(`Invalid document category "${record.category}".`);
  }

  if (record.entityType === 'project') {
    if (typeof record.approvedBudgetInr !== 'number' || Number.isNaN(record.approvedBudgetInr) || record.approvedBudgetInr < 0) {
      errors.push('Field "approvedBudgetInr" must be a non-negative number.');
    }
    if (record.dataLayer === 'official' && record.isUserSuggestion === true) {
      errors.push('User suggestions cannot be stored in the official data layer as acquisition decisions.');
    }
  }

  if (record.entityType === 'status' && record.dataLayer === 'public_submission' && record.isOfficialDecision === true) {
    errors.push('Public submissions can never be flagged with isOfficialDecision=true.');
  }

  if (record.entityType === 'location' && record.facilityScope !== 'public_district_library') {
    errors.push('Location facilityScope must be "public_district_library".');
  }

  const disallowed = findDisallowedKeys(record);
  if (disallowed.patronKeys.length > 0) {
    errors.push(`Forbidden patron/reading-history key(s) detected: ${disallowed.patronKeys.join(', ')}.`);
  }
  if (disallowed.outOfScopeKeys.length > 0) {
    errors.push(`Out-of-scope certification/legal key(s) detected: ${disallowed.outOfScopeKeys.join(', ')}.`);
  }

  // Provenance validation
  const prov = record.provenance || {};
  if (!prov.sourceName) {
    errors.push('Missing provenance.sourceName.');
  }
  if (!prov.sourceUrl) {
    errors.push('Missing provenance.sourceUrl.');
  } else if (record.dataLayer === 'official' && !isOfficialGovernmentUrl(prov.sourceUrl)) {
    errors.push(`Official record provenance.sourceUrl must be an HTTPS government/statutory library domain: ${prov.sourceUrl}`);
  } else if (!isSafeHttpsUrl(prov.sourceUrl)) {
    errors.push(`provenance.sourceUrl must use HTTPS: ${prov.sourceUrl}`);
  }

  if (!isValidSemver(prov.documentVersion)) {
    errors.push(`provenance.documentVersion must be semantic version (x.y.z), got "${prov.documentVersion}".`);
  }

  if (!isValidIsoDate(prov.publishedAt)) {
    errors.push(`Invalid or missing provenance.publishedAt ISO date: "${prov.publishedAt}".`);
  }
  if (!isValidIsoDate(prov.retrievedAt)) {
    errors.push(`Invalid or missing provenance.retrievedAt ISO date: "${prov.retrievedAt}".`);
  }
  if (isValidIsoDate(prov.publishedAt) && isValidIsoDate(prov.retrievedAt)) {
    if (Date.parse(prov.retrievedAt) < Date.parse(prov.publishedAt)) {
      errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
    }
  }
  if (!isValidIsoDate(prov.reviewedAt)) {
    warnings.push('Missing or invalid provenance.reviewedAt; source health will flag missing_provenance.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    record,
  };
}

/**
 * Deterministic deduplication identity key for a record.
 */
export function computeRecordDedupeKey(record) {
  const series = record.logicalSeriesId || record.id || '';
  return [
    String(record.entityType || '').toLowerCase(),
    String(record.id || series).toLowerCase(),
    String(record.dataLayer || '').toLowerCase(),
  ].join('::');
}

/**
 * Deterministic content fingerprint used to distinguish exact duplicates from
 * substantive revisions of the same record.
 */
export function computeContentFingerprint(record) {
  const clone = { ...record };
  delete clone.archivedHistory;
  delete clone.migratedFromVersion;
  const canonical = JSON.stringify(clone, Object.keys(clone).sort());
  // Simple deterministic FNV-1a 32-bit hex digest (browser- and Node-safe)
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Calculates days elapsed between two ISO dates (clamped at 0 for future review dates).
 */
export function daysBetween(isoEarlier, isoLater) {
  const a = Date.parse(isoEarlier);
  const b = Date.parse(isoLater);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const diff = (b - a) / (1000 * 60 * 60 * 24);
  return Math.max(0, Math.floor(diff));
}

/**
 * Evaluates source health of a single record (excluding cross-source conflicts,
 * which are computed across the batch by detectSourceConflicts).
 */
export function evaluateRecordHealth(record, referenceDate = new Date().toISOString()) {
  if (!record || typeof record !== 'object') {
    return { status: 'missing_provenance', reason: 'Record missing.', daysSinceReview: null };
  }

  const prov = record.provenance || {};
  const hasCoreProv =
    Boolean(prov.sourceName) &&
    Boolean(prov.sourceUrl) &&
    isValidIsoDate(prov.publishedAt) &&
    isValidIsoDate(prov.retrievedAt) &&
    isValidIsoDate(prov.reviewedAt) &&
    isValidSemver(prov.documentVersion) &&
    (record.dataLayer !== 'official' || isOfficialGovernmentUrl(prov.sourceUrl));

  if (!hasCoreProv) {
    return {
      status: 'missing_provenance',
      reason: 'Missing required provenance dates, semantic version, or verified official URL.',
      daysSinceReview: null,
    };
  }

  if (record.availabilityStatus === 'unavailable' || record.availabilityStatus === 'withdrawn_link') {
    return {
      status: 'unavailable',
      reason: prov.archiveNote || 'Source URL unreachable or withdrawn at last health check; prior verified snapshot retained.',
      daysSinceReview: daysBetween(prov.reviewedAt, referenceDate),
    };
  }

  const daysSinceReview = daysBetween(prov.reviewedAt, referenceDate);
  if (daysSinceReview === null) {
    return {
      status: 'missing_provenance',
      reason: 'Unable to parse review timestamp.',
      daysSinceReview: null,
    };
  }

  if (daysSinceReview > SOURCE_FRESHNESS_THRESHOLDS_DAYS.staleAfterDays) {
    return {
      status: 'stale',
      reason: `Last reviewed ${daysSinceReview} days ago (exceeds ${SOURCE_FRESHNESS_THRESHOLDS_DAYS.staleAfterDays}-day stale threshold).`,
      daysSinceReview,
    };
  }

  if (daysSinceReview > SOURCE_FRESHNESS_THRESHOLDS_DAYS.warningAfterDays) {
    return {
      status: 'review_warning',
      reason: `Last reviewed ${daysSinceReview} days ago (within ${SOURCE_FRESHNESS_THRESHOLDS_DAYS.warningAfterDays}–${SOURCE_FRESHNESS_THRESHOLDS_DAYS.staleAfterDays}-day warning window).`,
      daysSinceReview,
    };
  }

  return {
    status: 'healthy',
    reason: `Verified ${daysSinceReview} days ago with complete provenance.`,
    daysSinceReview,
  };
}

/**
 * Detects cross-source conflicts among active official documents & projects:
 *  - Disagreement on approvedBudgetInr for the same locationId + fiscalYear
 *  - Disagreement on policyStatus/decisionStatus across active official documents in same logicalSeriesId
 *  - Disagreement on declaredBudgetInr across active approved_budget documents for same locationId + fiscalYear
 */
export function detectSourceConflicts(records = []) {
  const conflicts = [];
  const officialDocs = records.filter(
    (r) =>
      r &&
      r.entityType === 'document' &&
      r.dataLayer === 'official' &&
      r.availabilityStatus !== 'superseded' &&
      r.availabilityStatus !== 'archived'
  );

  // 1) Budget figure conflicts for same locationId + fiscalYear
  const budgetBuckets = new Map();
  officialDocs
    .filter((d) => d.category === 'approved_budget' && typeof d.declaredBudgetInr === 'number')
    .forEach((doc) => {
      const key = `${doc.locationId}::${doc.fiscalYear}`;
      if (!budgetBuckets.has(key)) budgetBuckets.set(key, []);
      budgetBuckets.get(key).push(doc);
    });

  budgetBuckets.forEach((docs, key) => {
    if (docs.length < 2) return;
    const amounts = new Set(docs.map((d) => d.declaredBudgetInr));
    if (amounts.size > 1) {
      const [locationId, fiscalYear] = key.split('::');
      conflicts.push({
        id: `conflict-budget-${locationId}-${fiscalYear}`.replace(/[^a-zA-Z0-9-]/g, '-'),
        conflictType: 'budget_mismatch',
        severity: 'high',
        locationId,
        fiscalYear,
        recordIds: docs.map((d) => d.id),
        summary: `Active official budget disclosures for ${locationId} (${fiscalYear}) report conflicting totals: ${[...amounts].map((a) => `₹${a.toLocaleString('en-IN')}`).join(' vs ')}.`,
      });
    }
  });

  // 2) Policy/acquisition notice status conflicts inside same logicalSeriesId
  const seriesBuckets = new Map();
  officialDocs.forEach((doc) => {
    const key = doc.logicalSeriesId || doc.id;
    if (!seriesBuckets.has(key)) seriesBuckets.set(key, []);
    seriesBuckets.get(key).push(doc);
  });

  seriesBuckets.forEach((docs, seriesId) => {
    if (docs.length < 2) return;
    const declaredDecisions = new Set(
      docs.map((d) => d.declaredDecisionStatus).filter(Boolean)
    );
    if (declaredDecisions.size > 1) {
      conflicts.push({
        id: `conflict-series-${seriesId}`.replace(/[^a-zA-Z0-9-]/g, '-'),
        conflictType: 'decision_status_mismatch',
        severity: 'high',
        locationId: docs[0].locationId,
        fiscalYear: docs[0].fiscalYear,
        recordIds: docs.map((d) => d.id),
        summary: `Active official notices in series "${seriesId}" disagree on decision status: ${[...declaredDecisions].join(' vs ')}.`,
      });
    }
  });

  // 3) Status records flagged as conflicting
  records
    .filter((r) => r && r.entityType === 'status' && r.sourceHealth === 'conflicting')
    .forEach((statusRec) => {
      const alreadyCovered = conflicts.some((c) => c.locationId === statusRec.locationId && c.recordIds.some((id) => (statusRec.supportingDocumentIds || []).includes(id)));
      if (!alreadyCovered) {
        conflicts.push({
          id: `conflict-status-${statusRec.id}`,
          conflictType: 'flagged_status_conflict',
          severity: 'medium',
          locationId: statusRec.locationId,
          fiscalYear: statusRec.fiscalYear || '',
          recordIds: [statusRec.id, ...(statusRec.supportingDocumentIds || [])],
          summary: statusRec.statementSummary || `Status record ${statusRec.id} marked conflicting.`,
        });
      }
    });

  return conflicts;
}

/**
 * Runs validated ingestion on a batch of raw records with deduplication,
 * archived version history preservation, conflict detection, and health checks.
 */
export function ingestRecords(rawRecords = [], { existingRecords = [], referenceDate = new Date().toISOString() } = {}) {
  const acceptedMap = new Map();
  const rejected = [];
  const duplicatesSkipped = [];
  const versionsUpdated = [];

  // Seed map with existing valid records
  existingRecords.forEach((rec) => {
    const key = computeRecordDedupeKey(rec);
    acceptedMap.set(key, {
      ...rec,
      archivedHistory: Array.isArray(rec.archivedHistory) ? [...rec.archivedHistory] : [],
    });
  });

  rawRecords.forEach((raw, index) => {
    const validation = validateRecord(raw);
    if (!validation.valid) {
      rejected.push({
        index,
        id: raw?.id || `row-${index}`,
        entityType: raw?.entityType || 'unknown',
        errors: validation.errors,
        warnings: validation.warnings,
      });
      return;
    }

    const record = validation.record;
    const key = computeRecordDedupeKey(record);
    const nextFingerprint = computeContentFingerprint(record);

    if (acceptedMap.has(key)) {
      const current = acceptedMap.get(key);
      const currentFingerprint = computeContentFingerprint(current);
      if (currentFingerprint === nextFingerprint) {
        duplicatesSkipped.push({
          id: record.id,
          entityType: record.entityType,
          reason: 'Exact duplicate content fingerprint.',
        });
        return;
      }

      const diff = diffRecordVersions(current, record);
      const snapshot = { ...current };
      delete snapshot.archivedHistory;
      const updated = {
        ...record,
        archivedHistory: [...(current.archivedHistory || []), snapshot],
      };
      acceptedMap.set(key, updated);
      versionsUpdated.push({
        id: record.id,
        entityType: record.entityType,
        previousVersion: diff.previousVersion,
        nextVersion: diff.nextVersion,
        changeCount: diff.changeCount,
        changes: diff.changes,
      });
      return;
    }

    acceptedMap.set(key, {
      ...record,
      archivedHistory: Array.isArray(record.archivedHistory) ? [...record.archivedHistory] : [],
    });
  });

  const mergedRecords = [...acceptedMap.values()];
  const conflicts = detectSourceConflicts(mergedRecords);
  const conflictingIds = new Set(conflicts.flatMap((c) => c.recordIds));

  const healthById = {};
  mergedRecords.forEach((rec) => {
    const baseHealth = evaluateRecordHealth(rec, referenceDate);
    if (conflictingIds.has(rec.id)) {
      healthById[rec.id] = {
        status: 'conflicting',
        reason: 'Cross-source conflict detected across active official disclosures.',
        daysSinceReview: baseHealth.daysSinceReview,
      };
    } else {
      healthById[rec.id] = baseHealth;
    }
  });

  return {
    records: mergedRecords,
    rejected,
    duplicatesSkipped,
    versionsUpdated,
    conflicts,
    healthById,
    summary: {
      totalInput: rawRecords.length,
      acceptedCount: mergedRecords.length,
      rejectedCount: rejected.length,
      duplicatesSkippedCount: duplicatesSkipped.length,
      versionsUpdatedCount: versionsUpdated.length,
      conflictCount: conflicts.length,
    },
  };
}

/**
 * Verifies that every material policy, budget, and status record is traceable
 * to an official source URL and review date.
 */
export function auditTraceability(records = []) {
  const materialRecords = records.filter(
    (r) =>
      r &&
      r.dataLayer === 'official' &&
      (r.entityType === 'document' || r.entityType === 'project' || r.entityType === 'status')
  );

  const untraced = [];
  materialRecords.forEach((rec) => {
    const prov = rec.provenance || {};
    const missing = [];
    if (!prov.sourceName) missing.push('sourceName');
    if (!isOfficialGovernmentUrl(prov.sourceUrl)) missing.push('officialSourceUrl');
    if (!isValidIsoDate(prov.publishedAt)) missing.push('publishedAt');
    if (!isValidIsoDate(prov.retrievedAt)) missing.push('retrievedAt');
    if (!isValidIsoDate(prov.reviewedAt)) missing.push('reviewedAt');
    if (!isValidSemver(prov.documentVersion)) missing.push('documentVersion');

    if (missing.length > 0) {
      untraced.push({
        id: rec.id,
        entityType: rec.entityType,
        missing,
      });
    }
  });

  return {
    totalMaterialRecords: materialRecords.length,
    tracedCount: materialRecords.length - untraced.length,
    untracedCount: untraced.length,
    traceabilityRate:
      materialRecords.length === 0
        ? 1
        : Number(((materialRecords.length - untraced.length) / materialRecords.length).toFixed(4)),
    untraced,
  };
}

/**
 * @file ingestion.js
 * @description Validated ingestion pipeline, deduplication, revision archival,
 * source-health checks, cross-source conflict detection, missing lifecycle document checks,
 * and traceability auditing for #5641.
 */

import {
  COMPLETION_STAGES,
  CURRENT_SCHEMA_VERSION,
  DATA_LAYERS,
  ENTITY_TYPES,
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  FORBIDDEN_PII_KEYS,
  FUNDING_STAGES,
  LIFECYCLE_DOCUMENT_TYPES,
  REQUIRED_LIFECYCLE_STAGES,
  REVIEW_WARNING_DAYS,
  SOURCE_HEALTH_LABELS,
  STALE_THRESHOLD_DAYS,
  SUPPORTED_SCHEMA_VERSIONS,
  findForbiddenKeys,
  isOfficialGovernmentUrl,
  isValidHttpsUrl,
  isValidIsoTimestamp,
  isValidSemver,
  migrateRecordToCurrentVersion,
} from './schemas.js';

const ENTITY_COLLECTION_MAP = Object.freeze({
  authority: 'authorities',
  service: 'services',
  location: 'locations',
  project: 'projects',
  document: 'documents',
  status: 'statuses',
});

const REQUIRED_FIELDS_BY_ENTITY = Object.freeze({
  authority: ['id', 'name', 'level', 'state', 'portalUrl'],
  service: ['id', 'name', 'category', 'owningAuthorityId'],
  location: ['id', 'marketName', 'district', 'state', 'facilityType'],
  project: ['id', 'title', 'district', 'state', 'locationId', 'serviceId', 'fundingStage', 'completionStage'],
  document: ['id', 'projectId', 'authorityId', 'documentType', 'title', 'referenceNumber'],
  status: ['id', 'projectId', 'fundingStage', 'completionStage', 'availabilityBasis'],
});

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBetween(earlierIso, laterIso) {
  const earlier = Date.parse(earlierIso);
  const later = Date.parse(laterIso);
  if (!Number.isFinite(earlier) || !Number.isFinite(later)) return null;
  return Math.floor((later - earlier) / MS_PER_DAY);
}

/**
 * Validates a single entity record against the versioned schema, provenance rules,
 * domain allowlist for official records, PII exclusions, and out-of-scope exclusions.
 *
 * @param {Record<string, any>} rawRecord
 * @param {{ autoMigrate?: boolean }} [options]
 * @returns {{ valid: boolean, errors: string[], warnings: string[], record: Record<string, any>|null }}
 */
export function validateEntityRecord(rawRecord, options = {}) {
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { valid: false, errors: ['Record must be a plain JSON object.'], warnings, record: null };
  }

  let record = rawRecord;
  const declaredVersion = rawRecord.schemaVersion || '';
  if (declaredVersion && !SUPPORTED_SCHEMA_VERSIONS.includes(declaredVersion)) {
    errors.push(`Unsupported schemaVersion "${declaredVersion}". Supported: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}.`);
  }

  if (options.autoMigrate && (!declaredVersion || declaredVersion === '0.9.0')) {
    try {
      record = migrateRecordToCurrentVersion({ ...rawRecord, schemaVersion: declaredVersion || '0.9.0' });
      warnings.push(`Migrated record from schemaVersion ${declaredVersion || '0.9.0'} to ${CURRENT_SCHEMA_VERSION}.`);
    } catch (err) {
      errors.push(err.message);
    }
  } else if (!declaredVersion) {
    errors.push('Missing required schemaVersion.');
  } else if (declaredVersion === '0.9.0') {
    warnings.push('Legacy schemaVersion 0.9.0 detected; migrate to 1.0.0 before publishing.');
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid or missing entityType "${record.entityType}". Expected one of: ${ENTITY_TYPES.join(', ')}.`);
  }

  const dataLayer = record.dataLayer;
  if (!DATA_LAYERS.includes(dataLayer)) {
    errors.push(`Invalid or missing dataLayer "${dataLayer}". Expected one of: ${DATA_LAYERS.join(', ')}.`);
  }

  // Reject out-of-scope accreditation/certification/legal-decision/transaction keys
  const outOfScopeFound = findForbiddenKeys(record, FORBIDDEN_OUT_OF_SCOPE_KEYS);
  if (outOfScopeFound.length > 0) {
    errors.push(`Out-of-scope fields forbidden by portal policy: ${outOfScopeFound.join(', ')}.`);
  }

  // Reject PII keys
  const piiFound = findForbiddenKeys(record, FORBIDDEN_PII_KEYS);
  if (piiFound.length > 0) {
    errors.push(`Personal/sensitive PII fields are forbidden: ${piiFound.join(', ')}.`);
  }

  // Entity-specific required fields
  if (ENTITY_TYPES.includes(record.entityType)) {
    const reqFields = REQUIRED_FIELDS_BY_ENTITY[record.entityType] || [];
    reqFields.forEach((field) => {
      const value = record[field];
      if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
        errors.push(`Missing required field "${field}" for entityType "${record.entityType}".`);
      }
    });
  }

  if (record.entityType === 'project') {
    if (record.fundingStage && !FUNDING_STAGES.includes(record.fundingStage)) {
      errors.push(`Invalid fundingStage "${record.fundingStage}".`);
    }
    if (record.completionStage && !COMPLETION_STAGES.includes(record.completionStage)) {
      errors.push(`Invalid completionStage "${record.completionStage}".`);
    }
    if (record.sanctionedAmountInr !== null && record.sanctionedAmountInr !== undefined) {
      if (typeof record.sanctionedAmountInr !== 'number' || !Number.isFinite(record.sanctionedAmountInr) || record.sanctionedAmountInr < 0) {
        errors.push('sanctionedAmountInr must be a non-negative number or null.');
      }
    }
  }

  if (record.entityType === 'status') {
    if (record.fundingStage && !FUNDING_STAGES.includes(record.fundingStage)) {
      errors.push(`Invalid fundingStage "${record.fundingStage}".`);
    }
    if (record.completionStage && !COMPLETION_STAGES.includes(record.completionStage)) {
      errors.push(`Invalid completionStage "${record.completionStage}".`);
    }
  }

  if (record.entityType === 'document' && record.documentType && !LIFECYCLE_DOCUMENT_TYPES.includes(record.documentType)) {
    errors.push(`Invalid documentType "${record.documentType}".`);
  }

  if (record.entityType === 'authority' && record.portalUrl) {
    if (dataLayer === 'official' && !isOfficialGovernmentUrl(record.portalUrl)) {
      errors.push('Official authority portalUrl must use HTTPS on a .gov.in or .nic.in domain.');
    } else if (!isValidHttpsUrl(record.portalUrl)) {
      errors.push('Authority portalUrl must be a valid HTTPS URL.');
    }
  }

  // Provenance validation
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing required provenance object.');
  } else {
    if (!prov.sourceName || typeof prov.sourceName !== 'string' || !prov.sourceName.trim()) {
      errors.push('provenance.sourceName is required.');
    }
    if (!prov.sourceUrl) {
      errors.push('provenance.sourceUrl is required.');
    } else if (dataLayer === 'official' && !isOfficialGovernmentUrl(prov.sourceUrl)) {
      errors.push('Official records require an HTTPS .gov.in or .nic.in provenance.sourceUrl.');
    } else if (!isValidHttpsUrl(prov.sourceUrl)) {
      errors.push('provenance.sourceUrl must be a valid HTTPS URL.');
    }

    if (!prov.documentVersion || !isValidSemver(prov.documentVersion)) {
      errors.push('provenance.documentVersion must be a valid semantic version (e.g. 1.0.0).');
    }

    if (!isValidIsoTimestamp(prov.publishedAt)) {
      errors.push('provenance.publishedAt must be a valid ISO-8601 date or timestamp.');
    }
    if (!isValidIsoTimestamp(prov.retrievedAt)) {
      errors.push('provenance.retrievedAt must be a valid ISO-8601 timestamp.');
    }
    if (!isValidIsoTimestamp(prov.reviewedAt)) {
      errors.push('provenance.reviewedAt must be a valid ISO-8601 date or timestamp.');
    }

    if (isValidIsoTimestamp(prov.publishedAt) && isValidIsoTimestamp(prov.retrievedAt)) {
      if (Date.parse(prov.retrievedAt) < Date.parse(prov.publishedAt)) {
        errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
      }
    }
  }

  if (dataLayer === 'public_submission' && record.isOfficialFinding === true) {
    errors.push('Public submissions cannot set isOfficialFinding to true.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    record: errors.length === 0 ? record : null,
  };
}

/**
 * Computes a deterministic deduplication key for a record's logical identity.
 * @param {Record<string, any>} record
 * @returns {string}
 */
export function computeRecordDedupeKey(record) {
  const type = record?.entityType || 'unknown';
  const series = record?.logicalSeriesId || record?.id || 'unknown';
  const layer = record?.dataLayer || 'official';
  return `${layer}::${type}::${String(series).trim().toLowerCase()}`;
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

/**
 * Computes a deterministic content fingerprint excluding archival history.
 * @param {Record<string, any>} record
 * @returns {string}
 */
export function computeContentFingerprint(record) {
  const clone = { ...(record || {}) };
  delete clone.archivedHistory;
  delete clone.migratedFromVersion;
  const serialized = stableStringify(clone);
  let hash = 2166136261;
  for (let i = 0; i < serialized.length; i += 1) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Validates and ingests a batch of incoming records with deduplication and version archival.
 *
 * - Exact duplicate (same dedupe key + same fingerprint) → skipped
 * - Same logicalSeriesId + different content → archives previous version into `archivedHistory`
 * - New record → inserted cleanly
 * - Invalid record → quarantined in `rejected` with clear validation errors
 *
 * @param {Record<string, any[]>} existingCatalog
 * @param {Array<Record<string, any>>} incomingRecords
 * @param {{ autoMigrate?: boolean, dryRun?: boolean }} [options]
 */
export function ingestRecordsWithDeduplication(existingCatalog, incomingRecords = [], options = {}) {
  const nextCatalog = {
    authorities: [...(existingCatalog?.authorities || [])],
    services: [...(existingCatalog?.services || [])],
    locations: [...(existingCatalog?.locations || [])],
    projects: [...(existingCatalog?.projects || [])],
    documents: [...(existingCatalog?.documents || [])],
    statuses: [...(existingCatalog?.statuses || [])],
    correctionQueue: [...(existingCatalog?.correctionQueue || [])],
    auditTrail: [...(existingCatalog?.auditTrail || [])],
  };

  const results = {
    added: [],
    updated: [],
    duplicates: [],
    rejected: [],
    warnings: [],
    dryRun: Boolean(options.dryRun),
    catalog: nextCatalog,
  };

  if (!Array.isArray(incomingRecords)) {
    results.rejected.push({ index: -1, errors: ['Ingestion payload must be a JSON array of records.'], raw: incomingRecords });
    return results;
  }

  const indexMap = new Map();
  Object.values(ENTITY_COLLECTION_MAP).forEach((collection) => {
    nextCatalog[collection].forEach((item, idx) => {
      indexMap.set(computeRecordDedupeKey(item), { collection, idx });
    });
  });

  incomingRecords.forEach((raw, index) => {
    const check = validateEntityRecord(raw, { autoMigrate: Boolean(options.autoMigrate) });
    if (check.warnings.length > 0) {
      results.warnings.push({ index, id: raw?.id || null, warnings: check.warnings });
    }
    if (!check.valid || !check.record) {
      results.rejected.push({ index, id: raw?.id || null, errors: check.errors, raw });
      return;
    }

    const candidate = check.record;
    const collection = ENTITY_COLLECTION_MAP[candidate.entityType];
    const key = computeRecordDedupeKey(candidate);
    const incomingFp = computeContentFingerprint(candidate);

    const existingLoc = indexMap.get(key);
    if (!existingLoc) {
      const stored = { ...candidate, logicalSeriesId: candidate.logicalSeriesId || candidate.id };
      if (!options.dryRun) {
        const newIdx = nextCatalog[collection].length;
        nextCatalog[collection].push(stored);
        indexMap.set(key, { collection, idx: newIdx });
      }
      results.added.push({ id: stored.id, entityType: stored.entityType, documentVersion: stored.provenance.documentVersion });
      return;
    }

    const current = nextCatalog[existingLoc.collection][existingLoc.idx];
    const currentFp = computeContentFingerprint(current);
    if (currentFp === incomingFp) {
      results.duplicates.push({ id: candidate.id, entityType: candidate.entityType, fingerprint: incomingFp });
      return;
    }

    const archivedEntry = {
      ...current,
      archivedHistory: undefined,
      provenance: {
        ...current.provenance,
        retrievalStatus: 'archived',
        supersededBy: candidate.id,
      },
    };
    delete archivedEntry.archivedHistory;

    const mergedHistory = [...(current.archivedHistory || []), archivedEntry];
    const updatedRecord = {
      ...candidate,
      logicalSeriesId: candidate.logicalSeriesId || current.logicalSeriesId || candidate.id,
      archivedHistory: mergedHistory,
    };

    if (!options.dryRun) {
      nextCatalog[existingLoc.collection][existingLoc.idx] = updatedRecord;
    }
    results.updated.push({
      id: updatedRecord.id,
      entityType: updatedRecord.entityType,
      previousVersion: current.provenance?.documentVersion || null,
      newVersion: updatedRecord.provenance?.documentVersion || null,
    });
  });

  return results;
}

/**
 * Checks active official documents attached to each project for cross-source conflicts.
 * Specifically flags:
 * - Disagreeing `reportedAmountInr` across active official documents.
 * - Disagreeing `reportedCompletionStage` between execution/completion/opening documents
 *   where a newer or co-active official record contradicts a completion claim.
 *
 * Conflicts are surfaced without automatic resolution.
 *
 * @param {Array<Record<string, any>>} documents
 * @param {Array<Record<string, any>>} projects
 * @returns {Array<{ projectId: string, projectTitle: string, conflictType: string, summary: string, documentIds: string[], values: any[] }>}
 */
export function detectCrossSourceConflicts(documents = [], projects = []) {
  const conflicts = [];
  const projectById = new Map(projects.map((p) => [p.id, p]));

  const docsByProject = new Map();
  documents.forEach((doc) => {
    if (!doc || doc.dataLayer !== 'official') return;
    if (doc.provenance?.retrievalStatus === 'archived' || doc.provenance?.retrievalStatus === 'withdrawn') return;
    const list = docsByProject.get(doc.projectId) || [];
    list.push(doc);
    docsByProject.set(doc.projectId, list);
  });

  docsByProject.forEach((docs, projectId) => {
    const project = projectById.get(projectId);
    const projectTitle = project?.title || projectId;

    // 1. Conflicting reported sanctioned amounts across official docs
    const amountDocs = docs.filter((d) => typeof d.reportedAmountInr === 'number' && Number.isFinite(d.reportedAmountInr));
    const distinctAmounts = Array.from(new Set(amountDocs.map((d) => d.reportedAmountInr)));
    if (distinctAmounts.length > 1) {
      conflicts.push({
        projectId,
        projectTitle,
        conflictType: 'amount_mismatch',
        summary: `Active official documents report conflicting sanctioned amounts (${distinctAmounts.map((n) => `INR ${n.toLocaleString('en-IN')}`).join(' vs ')}).`,
        documentIds: amountDocs.map((d) => d.id),
        values: distinctAmounts,
      });
    }

    // 2. Conflicting completion claims across milestone/completion/opening docs
    const progressDocs = docs.filter((d) =>
      ['work_milestone', 'completion_record', 'opening_notice', 'suspension_notice'].includes(d.documentType)
      && d.reportedCompletionStage
    );
    const claimsCompleted = progressDocs.filter((d) =>
      ['physically_completed', 'completion_certified', 'opened_for_public'].includes(d.reportedCompletionStage)
    );
    const claimsIncompleteOrSuspended = progressDocs.filter((d) =>
      ['in_progress', 'not_started', 'suspended'].includes(d.reportedCompletionStage)
    );

    if (claimsCompleted.length > 0 && claimsIncompleteOrSuspended.length > 0) {
      const latestCompleted = claimsCompleted
        .map((d) => Date.parse(d.provenance?.publishedAt || 0))
        .reduce((a, b) => Math.max(a, b), 0);
      const latestIncomplete = claimsIncompleteOrSuspended
        .map((d) => Date.parse(d.provenance?.publishedAt || 0))
        .reduce((a, b) => Math.max(a, b), 0);

      // Flag when an incomplete/suspended report is within 30 days of or newer than a completion claim
      const gapDays = Math.abs(latestCompleted - latestIncomplete) / MS_PER_DAY;
      if (latestIncomplete >= latestCompleted || gapDays <= 30) {
        const involved = [...claimsIncompleteOrSuspended, ...claimsCompleted];
        conflicts.push({
          projectId,
          projectTitle,
          conflictType: 'completion_status_mismatch',
          summary: `Official records disagree on completion evidence: ${claimsIncompleteOrSuspended.map((d) => `${d.referenceNumber} (${d.reportedCompletionStage})`).join(', ')} vs ${claimsCompleted.map((d) => `${d.referenceNumber} (${d.reportedCompletionStage})`).join(', ')}.`,
          documentIds: involved.map((d) => d.id),
          values: Array.from(new Set(involved.map((d) => d.reportedCompletionStage))),
        });
      }
    }
  });

  return conflicts;
}

/**
 * Checks all five required lifecycle document slots for a project.
 * Missing documents are explicitly marked `unavailable` (never fabricated or inferred).
 *
 * @param {Record<string, any>} project
 * @param {Array<Record<string, any>>} documents
 */
export function checkMissingLifecycleDocuments(project, documents = []) {
  const projectDocs = documents.filter((d) => d && d.projectId === project?.id && d.dataLayer === 'official');
  return REQUIRED_LIFECYCLE_STAGES.map((slot) => {
    const matches = projectDocs
      .filter((d) => d.documentType === slot.key)
      .sort((a, b) => Date.parse(b.provenance?.publishedAt || 0) - Date.parse(a.provenance?.publishedAt || 0));

    if (matches.length === 0) {
      return {
        stageKey: slot.key,
        label: slot.label,
        phase: slot.phase,
        availability: 'unavailable',
        document: null,
        note: 'No linked official document available.',
      };
    }

    const latest = matches[0];
    if (latest.provenance?.retrievalStatus === 'unavailable' || latest.provenance?.retrievalStatus === 'withdrawn') {
      return {
        stageKey: slot.key,
        label: slot.label,
        phase: slot.phase,
        availability: 'source_unreachable',
        document: latest,
        note: `Last snapshot captured ${latest.provenance?.retrievedAt || 'unknown'}; source link is currently ${latest.provenance.retrievalStatus}.`,
      };
    }

    return {
      stageKey: slot.key,
      label: slot.label,
      phase: slot.phase,
      availability: 'available',
      document: latest,
      note: `${latest.referenceNumber} (v${latest.provenance?.documentVersion || '1.0.0'})`,
    };
  });
}

/**
 * Evaluates source health for a record given an explicit reference date and optional
 * active conflict project IDs / unavailable document flags.
 *
 * Priority order:
 *   missing_provenance → conflicting → unavailable → stale → review_warning → healthy
 *
 * @param {Record<string, any>} record
 * @param {{ referenceDate?: string, conflictingProjectIds?: Set<string>, hasUnavailableDoc?: boolean }} [options]
 * @returns {{ state: string, label: string, ageDays: number|null, reasons: string[] }}
 */
export function evaluateSourceHealth(record, options = {}) {
  const referenceDate = options.referenceDate || new Date().toISOString().slice(0, 10);
  const reasons = [];
  const prov = record?.provenance;

  if (
    !prov
    || !prov.sourceName
    || !prov.sourceUrl
    || !isValidIsoTimestamp(prov.publishedAt)
    || !isValidIsoTimestamp(prov.retrievedAt)
    || !isValidIsoTimestamp(prov.reviewedAt)
    || !isValidSemver(prov.documentVersion)
    || (record.dataLayer === 'official' && !isOfficialGovernmentUrl(prov.sourceUrl))
  ) {
    reasons.push('One or more required provenance fields (dates, version, or official HTTPS URL) are missing or invalid.');
    return {
      state: 'missing_provenance',
      label: SOURCE_HEALTH_LABELS.missing_provenance,
      ageDays: null,
      reasons,
    };
  }

  const projectId = record.entityType === 'project' ? record.id : record.projectId;
  const ageDays = daysBetween(prov.reviewedAt, referenceDate);

  if (projectId && options.conflictingProjectIds instanceof Set && options.conflictingProjectIds.has(projectId)) {
    reasons.push('Active official documents for this project contain conflicting amount or completion evidence.');
    return {
      state: 'conflicting',
      label: SOURCE_HEALTH_LABELS.conflicting,
      ageDays,
      reasons,
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn' || options.hasUnavailableDoc) {
    reasons.push('At least one linked official source document is currently unavailable or withdrawn; prior snapshot retained.');
    return {
      state: 'unavailable',
      label: SOURCE_HEALTH_LABELS.unavailable,
      ageDays,
      reasons,
    };
  }

  if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    reasons.push(`Last reviewed ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day stale threshold).`);
    return {
      state: 'stale',
      label: SOURCE_HEALTH_LABELS.stale,
      ageDays,
      reasons,
    };
  }

  if (ageDays !== null && ageDays > REVIEW_WARNING_DAYS) {
    reasons.push(`Last reviewed ${ageDays} days ago (within ${REVIEW_WARNING_DAYS + 1}–${STALE_THRESHOLD_DAYS}-day review warning band).`);
    return {
      state: 'review_warning',
      label: SOURCE_HEALTH_LABELS.review_warning,
      ageDays,
      reasons,
    };
  }

  if (ageDays !== null && ageDays < 0) {
    reasons.push(`Review date (${prov.reviewedAt}) is ahead of reference date (${referenceDate}).`);
    return {
      state: 'review_warning',
      label: SOURCE_HEALTH_LABELS.review_warning,
      ageDays,
      reasons,
    };
  }

  reasons.push(`Verified within the ${REVIEW_WARNING_DAYS}-day healthy review window.`);
  return {
    state: 'healthy',
    label: SOURCE_HEALTH_LABELS.healthy,
    ageDays,
    reasons,
  };
}

/**
 * Produces a traceability audit across all projects confirming that every material
 * statement links to an official source URL and review date, and listing missing slots.
 *
 * @param {Record<string, any[]>} catalog
 */
export function buildTraceabilityAudit(catalog) {
  const projects = catalog?.projects || [];
  const documents = catalog?.documents || [];
  const conflicts = detectCrossSourceConflicts(documents, projects);
  const conflictingIds = new Set(conflicts.map((c) => c.projectId));

  const projectAudits = projects.map((project) => {
    const slots = checkMissingLifecycleDocuments(project, documents);
    const unavailableSlots = slots.filter((s) => s.availability !== 'available').map((s) => s.label);
    const hasOfficialUrl = isOfficialGovernmentUrl(project.provenance?.sourceUrl);
    const hasReviewDate = isValidIsoTimestamp(project.provenance?.reviewedAt);
    return {
      projectId: project.id,
      title: project.title,
      traceableToOfficialSource: hasOfficialUrl && hasReviewDate,
      sourceUrl: project.provenance?.sourceUrl || null,
      reviewedAt: project.provenance?.reviewedAt || null,
      linkedSlots: slots.length - unavailableSlots.length,
      totalSlots: slots.length,
      missingOrUnreachableSlots: unavailableSlots,
      hasActiveConflict: conflictingIds.has(project.id),
    };
  });

  const fullyTraceableCount = projectAudits.filter((a) => a.traceableToOfficialSource).length;
  return {
    totalProjects: projects.length,
    fullyTraceableCount,
    untraceableCount: projects.length - fullyTraceableCount,
    conflictCount: conflicts.length,
    projectAudits,
  };
}

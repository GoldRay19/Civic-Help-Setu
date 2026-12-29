/**
 * @file ingestion.js
 * @description Source ingestion pipeline with v0.9.0 -> v1.0.0 migration, schema/date/FK/boundary
 * validation, SHA-256 deduplication, immutable version collision & regression checks,
 * archivedHistory[] preservation, structured version diffs, and explicit source-health
 * detection (missing_provenance, conflicting, unavailable, stale, review_due_soon, healthy) (#5625).
 */

import {
  CATALOG_REFERENCE_DATE,
  ENTITY_TYPES,
  HEALTH_STATES,
  OPERATIONAL_STATUSES,
  RETRIEVAL_STATUSES,
  REVIEW_DUE_SOON_DAYS,
  STALE_AFTER_DAYS,
  checkJurisdictionBoundary,
  compareSemver,
  daysBetweenIsoDates,
  isValidIsoDate,
  isValidSemver,
  migrateRecordToCurrentVersion,
  sealRecord,
  validateEntity,
} from './schemas.js';
import {
  PERMISSIONS,
  assertPermission,
  isOfficialGovUrl,
  scanObjectForSensitiveText,
} from './privacy.js';

const COLLECTION_BY_TYPE = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.JURISDICTION]: 'jurisdictions',
  [ENTITY_TYPES.PROGRAMME]: 'programmes',
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: 'effectivePeriods',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.APPEAL_ROUTE]: 'appealRoutes',
  [ENTITY_TYPES.STATUS]: 'statuses',
  [ENTITY_TYPES.RULE_VERSION]: 'ruleVersions',
});

export function buildIndex(dataset) {
  return {
    authorities: new Map((dataset.authorities || []).map((r) => [r.id, r])),
    jurisdictions: new Map((dataset.jurisdictions || []).map((r) => [r.id, r])),
    programmes: new Map((dataset.programmes || []).map((r) => [r.id, r])),
    effectivePeriods: new Map((dataset.effectivePeriods || []).map((r) => [r.id, r])),
    documents: new Map((dataset.documents || []).map((r) => [r.id, r])),
    appealRoutes: new Map((dataset.appealRoutes || []).map((r) => [r.id, r])),
    statuses: new Map((dataset.statuses || []).map((r) => [r.id, r])),
    ruleVersions: new Map((dataset.ruleVersions || []).map((r) => [r.id, r])),
  };
}

function validateForeignKeys(record, index) {
  const errors = [];
  if (record.authorityId && !index.authorities.has(record.authorityId)) {
    errors.push(`Broken authorityId reference: "${record.authorityId}".`);
  }
  if (record.jurisdictionId && !index.jurisdictions.has(record.jurisdictionId)) {
    errors.push(`Broken jurisdictionId reference: "${record.jurisdictionId}".`);
  }
  if (record.programmeId && !index.programmes.has(record.programmeId)) {
    errors.push(`Broken programmeId reference: "${record.programmeId}".`);
  }
  if (record.effectivePeriodId && !index.effectivePeriods.has(record.effectivePeriodId)) {
    errors.push(`Broken effectivePeriodId reference: "${record.effectivePeriodId}".`);
  }
  if (record.appealRouteId && !index.appealRoutes.has(record.appealRouteId)) {
    errors.push(`Broken appealRouteId reference: "${record.appealRouteId}".`);
  }
  if (record.statusId && !index.statuses.has(record.statusId)) {
    errors.push(`Broken statusId reference: "${record.statusId}".`);
  }
  if (record.parentJurisdictionId && !index.jurisdictions.has(record.parentJurisdictionId)) {
    errors.push(`Broken parentJurisdictionId reference: "${record.parentJurisdictionId}".`);
  }
  if (Array.isArray(record.documentIds)) {
    record.documentIds.forEach((docId) => {
      if (!index.documents.has(docId)) errors.push(`Broken documentId reference: "${docId}".`);
    });
  }
  if (Array.isArray(record.supportingDocumentIds)) {
    record.supportingDocumentIds.forEach((docId) => {
      if (!index.documents.has(docId)) {
        errors.push(`Broken supportingDocumentId reference: "${docId}".`);
      }
    });
  }

  // Jurisdiction boundary check when both authority & jurisdiction exist.
  if (record.authorityId && record.jurisdictionId) {
    const auth = index.authorities.get(record.authorityId);
    const jur = index.jurisdictions.get(record.jurisdictionId);
    if (auth && jur) {
      const check = checkJurisdictionBoundary(auth, jur, index.jurisdictions);
      if (!check.aligned) errors.push(check.reason);
    }
  }
  return errors;
}

const DIFF_FIELDS = Object.freeze([
  'title',
  'normSummary',
  'eventTypes',
  'coveredLossCategories',
  'evidenceRequirements',
  'formReferences',
  'documentIds',
  'effectivePeriodId',
  'appealRouteId',
  'statusId',
  'overlapFlags',
]);

export function diffRuleVersions(older, newer) {
  if (!older || !newer) return [];
  const diffs = [];
  for (const field of DIFF_FIELDS) {
    const a = older[field];
    const b = newer[field];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      diffs.push({
        field,
        before: a,
        after: b,
      });
    }
  }
  if (older.provenance?.referenceNumber !== newer.provenance?.referenceNumber) {
    diffs.push({
      field: 'provenance.referenceNumber',
      before: older.provenance?.referenceNumber || '',
      after: newer.provenance?.referenceNumber || '',
    });
  }
  if (older.provenance?.sourceUrl !== newer.provenance?.sourceUrl) {
    diffs.push({
      field: 'provenance.sourceUrl',
      before: older.provenance?.sourceUrl || '',
      after: newer.provenance?.sourceUrl || '',
    });
  }
  if (older.provenance?.documentVersion !== newer.provenance?.documentVersion) {
    diffs.push({
      field: 'provenance.documentVersion',
      before: older.provenance?.documentVersion || '',
      after: newer.provenance?.documentVersion || '',
    });
  }
  return diffs;
}

function findNaturalKeyCollision(collection, candidate) {
  if (!candidate.ruleCode && !candidate.referenceNumber) return null;
  return collection.find((existing) => {
    if (existing.logicalSeriesId && existing.logicalSeriesId === candidate.logicalSeriesId) {
      return false;
    }
    if (
      candidate.entityType === ENTITY_TYPES.RULE_VERSION &&
      existing.authorityId === candidate.authorityId &&
      existing.ruleCode &&
      existing.ruleCode === candidate.ruleCode
    ) {
      return true;
    }
    if (
      candidate.entityType === ENTITY_TYPES.DOCUMENT &&
      existing.authorityId === candidate.authorityId &&
      existing.referenceNumber &&
      existing.referenceNumber === candidate.referenceNumber
    ) {
      return true;
    }
    return false;
  });
}

function isoDayBefore(isoDate) {
  if (!isValidIsoDate(isoDate)) return '';
  const ms = Date.parse(`${isoDate}T00:00:00.000Z`) - 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Detects active conflicting rule_version records sharing the exact same jurisdiction,
 * programme, overlapping event types, and overlapping loss categories with different norms/requirements.
 */
export function detectActiveConflicts(dataset) {
  const index = buildIndex(dataset);
  const rules = dataset.ruleVersions || [];
  const activeRules = rules.filter((r) => {
    const st = index.statuses.get(r.statusId);
    return !st || st.operationalState === OPERATIONAL_STATUSES.IN_FORCE;
  });

  const conflictMap = new Map();
  for (let i = 0; i < activeRules.length; i += 1) {
    for (let j = i + 1; j < activeRules.length; j += 1) {
      const a = activeRules[i];
      const b = activeRules[j];
      if (a.logicalSeriesId === b.logicalSeriesId) continue;
      if (a.jurisdictionId !== b.jurisdictionId || a.programmeId !== b.programmeId) continue;

      const sharedEvents = a.eventTypes.filter((e) => b.eventTypes.includes(e));
      const sharedLosses = a.coveredLossCategories.filter((c) =>
        b.coveredLossCategories.includes(c),
      );
      if (sharedEvents.length === 0 || sharedLosses.length === 0) continue;

      const differs =
        a.normSummary !== b.normSummary ||
        JSON.stringify(a.evidenceRequirements) !== JSON.stringify(b.evidenceRequirements) ||
        JSON.stringify(a.formReferences) !== JSON.stringify(b.formReferences);
      if (!differs) continue;

      const addConflict = (source, other) => {
        if (!conflictMap.has(source.id)) conflictMap.set(source.id, []);
        conflictMap.get(source.id).push({
          counterpartId: other.id,
          counterpartCode: other.ruleCode,
          counterpartReference: other.provenance?.referenceNumber || '',
          sharedEvents,
          sharedLosses,
        });
      };
      addConflict(a, b);
      addConflict(b, a);
    }
  }
  return conflictMap;
}

/**
 * Evaluates explicit source-health status for a rule_version record following strict priority:
 * 1. missing_provenance
 * 2. conflicting
 * 3. unavailable
 * 4. stale (>90d)
 * 5. review_due_soon (61-90d or future clock skew)
 * 6. healthy (0-60d)
 */
export function evaluateRuleHealth(
  rule,
  dataset,
  { referenceDate = CATALOG_REFERENCE_DATE, conflictsMap = null } = {},
) {
  const index = buildIndex(dataset);
  const prov = rule?.provenance || {};
  const docs = (rule?.documentIds || []).map((id) => index.documents.get(id)).filter(Boolean);
  const status = index.statuses.get(rule?.statusId);
  const reasons = [];

  // 1. Missing provenance
  const missingDocLink = (rule?.documentIds || []).some((id) => !index.documents.has(id));
  const hasValidUrl = isOfficialGovUrl(prov.sourceUrl);
  const hasValidVer = isValidSemver(prov.documentVersion);
  const hasValidDate = isValidIsoDate(prov.lastVerifiedDate);
  const hasChecksumOrReason = Boolean(prov.checksum || prov.checksumUnavailableReason);

  if (!hasValidUrl) reasons.push('Missing or non-official HTTPS .gov.in/.nic.in source URL.');
  if (!hasValidVer) reasons.push('Missing valid semver documentVersion.');
  if (!hasValidDate) reasons.push('Missing valid lastVerifiedDate.');
  if (!hasChecksumOrReason) reasons.push('Missing checksum or checksumUnavailableReason.');
  if (missingDocLink) reasons.push('One or more cited documentIds are missing from the catalog.');
  if (docs.length === 0) reasons.push('No cited official documents attached.');

  if (reasons.length > 0) {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: hasValidDate ? daysBetweenIsoDates(prov.lastVerifiedDate, referenceDate) : null,
      reasons,
      conflicts: [],
    };
  }

  // 2. Conflicting active official orders
  const effectiveConflicts = conflictsMap || detectActiveConflicts(dataset);
  const conflicts = effectiveConflicts.get(rule.id) || [];
  if (conflicts.length > 0) {
    return {
      healthState: HEALTH_STATES.CONFLICTING,
      ageDays: daysBetweenIsoDates(prov.lastVerifiedDate, referenceDate),
      reasons: conflicts.map(
        (c) =>
          `Conflicts with active record ${c.counterpartCode} (${c.counterpartReference}) for the same jurisdiction and loss category.`,
      ),
      conflicts,
    };
  }

  // 3. Unavailable / withdrawn upstream document or rule
  const anyDocUnavailable = docs.some(
    (d) =>
      d.provenance?.retrievalStatus === RETRIEVAL_STATUSES.UNAVAILABLE ||
      d.provenance?.retrievalStatus === RETRIEVAL_STATUSES.WITHDRAWN,
  );
  const ruleUnavailable =
    prov.retrievalStatus === RETRIEVAL_STATUSES.UNAVAILABLE ||
    prov.retrievalStatus === RETRIEVAL_STATUSES.WITHDRAWN ||
    status?.operationalState === OPERATIONAL_STATUSES.WITHDRAWN;
  if (ruleUnavailable || anyDocUnavailable) {
    return {
      healthState: HEALTH_STATES.UNAVAILABLE,
      ageDays: daysBetweenIsoDates(prov.lastVerifiedDate, referenceDate),
      reasons: [
        prov.checksumUnavailableReason ||
          'Supporting official source document is currently unavailable or withdrawn.',
      ],
      conflicts: [],
    };
  }

  // 4 & 5. Age / staleness checks
  const ageDays = daysBetweenIsoDates(prov.lastVerifiedDate, referenceDate);
  if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
    return {
      healthState: HEALTH_STATES.STALE,
      ageDays,
      reasons: [`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`],
      conflicts: [],
    };
  }
  if (ageDays !== null && (ageDays > REVIEW_DUE_SOON_DAYS || ageDays < 0)) {
    return {
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reasons: [
        ageDays < 0
          ? `Verification date is ${Math.abs(ageDays)} day(s) ahead of reference date (clock skew check).`
          : `Last verified ${ageDays} days ago (review due between ${REVIEW_DUE_SOON_DAYS + 1}-${STALE_AFTER_DAYS} days).`,
      ],
      conflicts: [],
    };
  }

  // 6. Healthy
  return {
    healthState: HEALTH_STATES.HEALTHY,
    ageDays,
    reasons: [`Verified ${ageDays} day(s) ago against official HTTPS portal.`],
    conflicts: [],
  };
}

/**
 * Ingests a batch of incoming records with RBAC check, schema migration, validation,
 * PII/out-of-scope rejection, deduplication, immutable collision protection, and archival history.
 */
export function runIngestionBatch(dataset, rawRecords, { role, referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION, 'run source ingestion batch');

  const next = structuredClone(dataset);
  const outcomes = [];
  const counts = {
    accepted: 0,
    superseded: 0,
    duplicatesSkipped: 0,
    rejected: 0,
  };

  for (const raw of rawRecords || []) {
    const idLabel = raw?.id || raw?.ruleCode || 'unknown';
    let migrated;
    try {
      migrated = migrateRecordToCurrentVersion(raw);
    } catch (err) {
      counts.rejected += 1;
      outcomes.push({ id: idLabel, outcome: 'rejected', code: 'migration_failed', reasons: [err.message] });
      continue;
    }

    const sealed = sealRecord(migrated.record);
    const schemaCheck = validateEntity(sealed);
    const index = buildIndex(next);
    const fkErrors = schemaCheck.valid ? validateForeignKeys(sealed, index) : [];
    const sensitiveFindings = scanObjectForSensitiveText(sealed);
    const sensitiveErrors = sensitiveFindings.map(
      (f) => `Sensitive/personal content detected at "${f.path}" (${f.detected.map((d) => d.id).join(', ')}).`,
    );

    const allErrors = [...schemaCheck.errors, ...fkErrors, ...sensitiveErrors];
    if (allErrors.length > 0) {
      counts.rejected += 1;
      outcomes.push({
        id: sealed.id || idLabel,
        outcome: 'rejected',
        code: sensitiveErrors.length > 0 ? 'sensitive_payload_rejected' : 'validation_failed',
        reasons: allErrors,
      });
      continue;
    }

    const collectionKey = COLLECTION_BY_TYPE[sealed.entityType];
    if (!collectionKey) {
      counts.rejected += 1;
      outcomes.push({ id: sealed.id, outcome: 'rejected', code: 'unsupported_entity', reasons: ['Unsupported entityType.'] });
      continue;
    }

    const collection = next[collectionKey];
    const collision = findNaturalKeyCollision(collection, sealed);
    if (collision) {
      counts.rejected += 1;
      outcomes.push({
        id: sealed.id,
        outcome: 'rejected',
        code: 'natural_key_collision',
        reasons: [
          `Natural key conflicts with existing series "${collision.logicalSeriesId}" (${collision.id}).`,
        ],
      });
      continue;
    }

    const existing = sealed.logicalSeriesId
      ? collection.find((item) => item.logicalSeriesId === sealed.logicalSeriesId)
      : collection.find((item) => item.id === sealed.id);

    if (!existing) {
      collection.push(sealed);
      counts.accepted += 1;
      outcomes.push({
        id: sealed.id,
        outcome: 'accepted',
        code: 'accepted_new',
        migrated: migrated.migrated,
        reasons: [`Accepted new ${sealed.entityType} v${sealed.provenance.documentVersion}.`],
      });
      continue;
    }

    const existingVer = existing.provenance?.documentVersion || '0.0.0';
    const nextVer = sealed.provenance?.documentVersion || '0.0.0';
    const cmp = compareSemver(nextVer, existingVer);

    if (cmp === 0) {
      if (existing.provenance?.contentHash === sealed.provenance?.contentHash) {
        counts.duplicatesSkipped += 1;
        outcomes.push({
          id: sealed.id,
          outcome: 'skipped',
          code: 'duplicate_identical_hash',
          reasons: [`Identical v${nextVer} and SHA-256 contentHash; skipped.`],
        });
      } else {
        counts.rejected += 1;
        outcomes.push({
          id: sealed.id,
          outcome: 'rejected',
          code: 'immutable_version_collision',
          reasons: [
            `Record already exists at v${existingVer} with a different SHA-256 hash. Increment semver instead of overwriting.`,
          ],
        });
      }
      continue;
    }

    if (cmp < 0) {
      counts.rejected += 1;
      outcomes.push({
        id: sealed.id,
        outcome: 'rejected',
        code: 'version_regression',
        reasons: [`Incoming v${nextVer} is older than active v${existingVer}.`],
      });
      continue;
    }

    // Higher semver -> archive existing record immutably and replace with superseded version
    const priorSnapshot = structuredClone(existing);
    delete priorSnapshot.archivedHistory;
    priorSnapshot.provenance = {
      ...priorSnapshot.provenance,
      retrievalStatus: RETRIEVAL_STATUSES.ARCHIVED,
      supersededBy: sealed.id,
      archivedUntil: isoDayBefore(sealed.provenance.publishedAt) || referenceDate,
    };

    const diffs =
      sealed.entityType === ENTITY_TYPES.RULE_VERSION
        ? diffRuleVersions(existing, sealed)
        : [];

    const replacement = {
      ...sealed,
      archivedHistory: [...(existing.archivedHistory || []), priorSnapshot],
      provenance: {
        ...sealed.provenance,
        supersedesRecordId: existing.id,
        previousContentHash: existing.provenance?.contentHash || '',
      },
    };

    const replaceIdx = collection.findIndex((item) => item.id === existing.id);
    collection[replaceIdx] = replacement;
    counts.superseded += 1;
    outcomes.push({
      id: sealed.id,
      outcome: 'superseded',
      code: 'superseded_updated',
      fromVersion: existingVer,
      toVersion: nextVer,
      diffs,
      reasons: [`Superseded v${existingVer} -> v${nextVer} and archived prior snapshot (${diffs.length} field change(s)).`],
    });
  }

  return {
    dataset: next,
    counts,
    outcomes,
    referenceDate,
  };
}

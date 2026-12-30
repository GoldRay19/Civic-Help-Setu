/**
 * @file ingestion.js
 * @description Source ingestion pipeline with schema validation, forward migration,
 * PII/out-of-scope blocking, jurisdiction matching, deduplication, immutable
 * version archival, conflict detection, and stale-record health evaluation (#5617).
 */

import {
  CURRENT_SCHEMA_VERSION,
  DATA_LAYERS,
  ENTITY_TYPES,
  REQUIRED_FIELDS_BY_ENTITY,
  SUPPORTED_SCHEMA_VERSIONS,
  compareSemver,
  isApprovedOfficialUrl,
  isValidDateOrTimestamp,
  isValidSemver,
  isValidSha256,
  matchesJurisdiction,
  migrateRecordToCurrentVersion,
  toUtcMs,
} from './schemas.js';
import { detectSensitiveContent, findForbiddenKeysDeep } from './privacy.js';

export const STALE_THRESHOLD_DAYS = 120;
export const REVIEW_DUE_SOON_DAYS = 90;
const DAY_MS = 86_400_000;

function canonicalSerialize(value) {
  if (value === null || value === undefined || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerialize(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => k !== 'archivedHistory' && k !== 'dedupeKey' && k !== 'ingestedAt')
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalSerialize(value[k])}`).join(',')}}`;
}

/**
 * Deterministic 64-bit-style dual FNV-1a content fingerprint over canonical fields.
 */
export function computeContentFingerprint(record) {
  const serialized = canonicalSerialize(record || {});
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < serialized.length; i += 1) {
    const ch = serialized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getLogicalRecordKey(record) {
  return record?.logicalSeriesId || record?.id || '';
}

export function computeRecordDedupeKey(record) {
  const entity = record?.entityType || 'unknown';
  const logical = getLogicalRecordKey(record) || 'unnamed';
  const version = record?.provenance?.documentVersion || 'unversioned';
  return `${entity}::${logical}::${version}`;
}

function collectFreeTextFields(record) {
  const texts = [];
  for (const field of ['name', 'title', 'summary', 'description', 'ruleText', 'notes', 'channelNote', 'label']) {
    if (typeof record?.[field] === 'string' && record[field].trim()) {
      texts.push([field, record[field]]);
    }
  }
  if (Array.isArray(record?.eligibilityRules)) {
    record.eligibilityRules.forEach((rule, index) => {
      if (typeof rule === 'string' && rule.trim()) {
        texts.push([`eligibilityRules[${index}]`, rule]);
      } else if (rule && typeof rule.ruleText === 'string') {
        texts.push([`eligibilityRules[${index}].ruleText`, rule.ruleText]);
      }
    });
  }
  return texts;
}

/**
 * Verifies that an authority's jurisdiction covers a target record's jurisdiction.
 */
export function verifyAuthorityJurisdiction(authority, targetRecord, jurisdictionMap) {
  if (!authority || !targetRecord || !jurisdictionMap) {
    return { matched: false, reason: 'Missing authority, target record, or jurisdiction map.' };
  }
  const authJur = jurisdictionMap.get(authority.jurisdictionId);
  const targetJur = jurisdictionMap.get(targetRecord.jurisdictionId);
  return matchesJurisdiction(authJur, targetJur);
}

/**
 * Validates and normalizes an incoming record (auto-migrating 0.9.0 -> 1.0.0).
 */
export function validateSourceRecord(
  rawRecord,
  { authoritiesById = null, jurisdictionsById = null, strictOfficialUrl = true } = {},
) {
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return {
      ok: false,
      errors: ['Record must be a plain JSON object.'],
      warnings: [],
      record: null,
      migrated: false,
    };
  }

  const forbiddenHits = findForbiddenKeysDeep(rawRecord);
  if (forbiddenHits.length > 0) {
    errors.push(
      `Forbidden personal-data or out-of-scope keys rejected: ${forbiddenHits.join(', ')}.`,
    );
  }

  const versionTag = rawRecord.schemaVersion || '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(versionTag)) {
    errors.push(
      `Unsupported schemaVersion "${versionTag}". Supported: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}.`,
    );
    return { ok: false, errors, warnings, record: null, migrated: false };
  }

  let record;
  let migrated;
  try {
    record = migrateRecordToCurrentVersion(rawRecord);
    migrated = versionTag !== CURRENT_SCHEMA_VERSION;
    if (migrated) {
      warnings.push(`Auto-migrated schemaVersion ${versionTag} -> ${CURRENT_SCHEMA_VERSION}.`);
    }
  } catch (err) {
    return { ok: false, errors: [err.message], warnings, record: null, migrated: false };
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(
      `Invalid entityType "${record.entityType}". Expected one of: ${ENTITY_TYPES.join(', ')}.`,
    );
    return { ok: false, errors, warnings, record: null, migrated };
  }

  if (record.dataLayer === DATA_LAYERS.COMMUNITY_SUBMITTED) {
    errors.push(
      'Community-submitted observations cannot be ingested into the official record store; use the observation queue instead.',
    );
  } else if (record.dataLayer !== DATA_LAYERS.OFFICIAL && record.dataLayer !== DATA_LAYERS.DERIVED) {
    errors.push(`Invalid dataLayer "${record.dataLayer}".`);
  }

  const requiredFields = REQUIRED_FIELDS_BY_ENTITY[record.entityType] || [];
  for (const field of requiredFields) {
    const val = record[field];
    if (val === undefined || val === null || val === '') {
      errors.push(`Missing required field "${field}" for entityType "${record.entityType}".`);
    }
  }

  const prov = record.provenance || {};
  if (!prov.sourceName) errors.push('Missing provenance.sourceName.');
  if (!prov.issuerAuthorityId) errors.push('Missing provenance.issuerAuthorityId.');

  if (!prov.sourceUrl) {
    errors.push('Missing provenance.sourceUrl.');
  } else if (strictOfficialUrl && !isApprovedOfficialUrl(prov.sourceUrl)) {
    errors.push(
      `provenance.sourceUrl must be an approved HTTPS official domain (.gov.in / .nic.in / .ac.in / .edu.in). Got: "${prov.sourceUrl}".`,
    );
  } else if (!strictOfficialUrl && !prov.sourceUrl.startsWith('https://')) {
    errors.push('provenance.sourceUrl must use https://.');
  }

  if (record.entityType === 'authority' && record.officialPortalUrl) {
    if (!isApprovedOfficialUrl(record.officialPortalUrl)) {
      errors.push('authority.officialPortalUrl must be an approved HTTPS official domain.');
    }
  }

  if (!isValidDateOrTimestamp(prov.publishedAt)) {
    errors.push('provenance.publishedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidDateOrTimestamp(prov.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidDateOrTimestamp(prov.reviewedAt)) {
    errors.push('provenance.reviewedAt must be a valid ISO-8601 date or timestamp.');
  }

  if (isValidDateOrTimestamp(prov.publishedAt) && isValidDateOrTimestamp(prov.retrievedAt)) {
    if (toUtcMs(prov.retrievedAt) < toUtcMs(prov.publishedAt)) {
      errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
    }
  }

  if (!isValidSemver(prov.documentVersion)) {
    errors.push('provenance.documentVersion must be a valid semantic version (e.g., 1.0.0).');
  }

  if (prov.checksumSha256) {
    if (!isValidSha256(prov.checksumSha256)) {
      errors.push('provenance.checksumSha256 must be a 64-character hexadecimal SHA-256 digest.');
    }
  } else if (prov.checksumStatus !== 'unavailable') {
    warnings.push('checksumSha256 is absent; checksumStatus should be explicitly "unavailable".');
  }

  if (record.effectivePeriod && typeof record.effectivePeriod === 'object') {
    const { startAt, endAt, originalEndAt, extendedEndAt } = record.effectivePeriod;
    for (const [label, dateVal] of [
      ['startAt', startAt],
      ['endAt', endAt],
      ['originalEndAt', originalEndAt],
      ['extendedEndAt', extendedEndAt],
    ]) {
      if (dateVal && !isValidDateOrTimestamp(dateVal)) {
        errors.push(`effectivePeriod.${label} must be a valid ISO-8601 date or timestamp.`);
      }
    }
    if (startAt && endAt && isValidDateOrTimestamp(startAt) && isValidDateOrTimestamp(endAt)) {
      if (toUtcMs(endAt) < toUtcMs(startAt)) {
        errors.push('effectivePeriod.endAt cannot be earlier than effectivePeriod.startAt.');
      }
    }
  }

  // Free-text PII scan blocks accidental candidate data ingestion.
  for (const [field, text] of collectFreeTextFields(record)) {
    const scan = detectSensitiveContent(text);
    if (scan.hasSensitive) {
      errors.push(
        `Potential personal or sensitive content detected in "${field}" (${scan.categories.join(', ')}).`,
      );
    }
  }

  if (
    authoritiesById &&
    jurisdictionsById &&
    (record.entityType === 'programme' || record.entityType === 'document')
  ) {
    const authority = authoritiesById.get(record.authorityId);
    if (!authority) {
      errors.push(`Referenced authorityId "${record.authorityId}" does not exist.`);
    } else if (!jurisdictionsById.has(record.jurisdictionId)) {
      errors.push(`Referenced jurisdictionId "${record.jurisdictionId}" does not exist.`);
    } else {
      const check = verifyAuthorityJurisdiction(authority, record, jurisdictionsById);
      if (!check.matched) {
        errors.push(`Jurisdiction boundary violation: ${check.reason}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    record: errors.length === 0 ? record : null,
    migrated,
  };
}

/**
 * Evaluates source health in strict priority order so missing provenance,
 * conflicts, unavailable feeds, and staleness are always explicit.
 */
export function evaluateSourceHealth(
  record,
  { referenceDate = '2026-12-30', hasConflict = false, activeDeadline = null, statusCode = null } = {},
) {
  const prov = record?.provenance || {};
  const reasons = [];

  const missingFields = [];
  if (!prov.sourceName) missingFields.push('sourceName');
  if (!prov.issuerAuthorityId) missingFields.push('issuerAuthorityId');
  if (!prov.sourceUrl) missingFields.push('sourceUrl');
  if (!isValidDateOrTimestamp(prov.publishedAt)) missingFields.push('publishedAt');
  if (!isValidDateOrTimestamp(prov.retrievedAt)) missingFields.push('retrievedAt');
  if (!isValidDateOrTimestamp(prov.reviewedAt)) missingFields.push('reviewedAt');
  if (!isValidSemver(prov.documentVersion)) missingFields.push('documentVersion');

  if (missingFields.length > 0 || (prov.sourceUrl && !isApprovedOfficialUrl(prov.sourceUrl))) {
    if (missingFields.length > 0) {
      reasons.push(`Missing/invalid provenance fields: ${missingFields.join(', ')}.`);
    }
    if (prov.sourceUrl && !isApprovedOfficialUrl(prov.sourceUrl)) {
      reasons.push('Source URL is not on an approved official HTTPS domain.');
    }
    return { status: 'missing_provenance', ageDays: null, reasons };
  }

  if (hasConflict || (Array.isArray(record?.conflictsWith) && record.conflictsWith.length > 0)) {
    reasons.push('Conflicting official or employer disclosures require human review.');
    return { status: 'conflicting', ageDays: null, reasons };
  }

  if (prov.retrievalStatus === 'unavailable' || statusCode === 'unavailable') {
    reasons.push('Official source or document retrieval is currently unavailable.');
    return { status: 'unavailable', ageDays: null, reasons };
  }

  const refMs = toUtcMs(referenceDate);
  const reviewedMs = toUtcMs(prov.reviewedAt);
  const ageDays = Number.isFinite(refMs) && Number.isFinite(reviewedMs)
    ? Math.floor((refMs - reviewedMs) / DAY_MS)
    : null;

  if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    reasons.push(`Last reviewed ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day freshness threshold).`);
    return { status: 'stale', ageDays, reasons };
  }

  const effectiveStatusCode = statusCode || record?.statusCode || '';
  const deadlineToCheck = activeDeadline || record?.effectivePeriod?.endAt || null;
  if (
    (effectiveStatusCode === 'open' || effectiveStatusCode === 'extended') &&
    deadlineToCheck &&
    isValidDateOrTimestamp(deadlineToCheck) &&
    Number.isFinite(refMs) &&
    toUtcMs(deadlineToCheck) < refMs
  ) {
    reasons.push(
      `Record is still marked "${effectiveStatusCode}" after effective deadline ${deadlineToCheck}.`,
    );
    return { status: 'stale', ageDays, reasons };
  }

  if (ageDays !== null && ageDays < 0) {
    reasons.push(`Review timestamp (${prov.reviewedAt}) is ahead of reference date (${referenceDate}).`);
    return { status: 'review_due_soon', ageDays, reasons };
  }

  if (ageDays !== null && ageDays > REVIEW_DUE_SOON_DAYS) {
    reasons.push(
      `Last reviewed ${ageDays} days ago (review due between ${REVIEW_DUE_SOON_DAYS + 1} and ${STALE_THRESHOLD_DAYS} days).`,
    );
    return { status: 'review_due_soon', ageDays, reasons };
  }

  reasons.push('Provenance complete, verified within freshness window, and no conflicts detected.');
  return { status: 'healthy', ageDays, reasons };
}

/**
 * Detects explicit conflicts and automatic contradictions across active official
 * documents within the same programme (e.g., opposing vacancy counts, deadlines,
 * or eligibility statuses between exchange notice and employer response).
 */
export function detectConflicts(documents = [], statusesById = new Map()) {
  const conflicts = [];
  const seenPairs = new Set();
  const activeDocs = documents.filter(
    (doc) => doc.provenance?.retrievalStatus !== 'archived' && !doc.provenance?.supersededBy,
  );

  const byId = new Map(documents.map((doc) => [doc.id, doc]));

  const addConflict = (docA, docB, conflictType, summary) => {
    const pairKey = [docA.id, docB.id].sort().join('::') + `::${conflictType}`;
    if (seenPairs.has(pairKey)) return;
    seenPairs.add(pairKey);
    conflicts.push({
      id: `conflict-${pairKey.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 64)}`,
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialDecision: false,
      programmeId: docA.programmeId,
      conflictType,
      documentIds: [docA.id, docB.id],
      summary,
      requiresHumanReview: true,
    });
  };

  for (const doc of activeDocs) {
    if (Array.isArray(doc.conflictsWith)) {
      for (const otherId of doc.conflictsWith) {
        const other = byId.get(otherId);
        if (other) {
          addConflict(
            doc,
            other,
            'declared_conflict',
            `${doc.title} explicitly flags a discrepancy with ${other.title}.`,
          );
        }
      }
    }
  }

  const byProgramme = new Map();
  for (const doc of activeDocs) {
    const list = byProgramme.get(doc.programmeId) || [];
    list.push(doc);
    byProgramme.set(doc.programmeId, list);
  }

  for (const list of byProgramme.values()) {
    const hasDeadlineAmendment = list.some(
      (doc) => doc.stageType === 'deadline_change' || doc.stageType === 'corrigendum',
    );
    const hasCorrigendum = list.some((doc) => doc.stageType === 'corrigendum');

    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];

        const statusA = statusesById.get(a.statusId)?.statusCode || a.statusCode;
        const statusB = statusesById.get(b.statusId)?.statusCode || b.statusCode;

        if (
          (statusA === 'open' || statusA === 'extended') &&
          (statusB === 'cancelled' || statusB === 'closed')
        ) {
          addConflict(
            a,
            b,
            'status_contradiction',
            `Active status "${statusA}" in ${a.id} conflicts with "${statusB}" in ${b.id}.`,
          );
        }

        const isVacancyVsEmployer =
          (a.stageType === 'vacancy_publication' && b.stageType === 'employer_response') ||
          (a.stageType === 'employer_response' && b.stageType === 'vacancy_publication');

        if (
          isVacancyVsEmployer &&
          !hasCorrigendum &&
          typeof a.aggregateCounts?.vacancies === 'number' &&
          typeof b.aggregateCounts?.vacancies === 'number' &&
          a.aggregateCounts.vacancies !== b.aggregateCounts.vacancies
        ) {
          addConflict(
            a,
            b,
            'vacancy_count_mismatch',
            `Vacancy count mismatch: ${a.id} reports ${a.aggregateCounts.vacancies} vs ${b.id} reports ${b.aggregateCounts.vacancies}.`,
          );
        }

        if (
          isVacancyVsEmployer &&
          !hasDeadlineAmendment &&
          a.effectivePeriod?.endAt &&
          b.effectivePeriod?.endAt &&
          a.effectivePeriod.endAt !== b.effectivePeriod.endAt
        ) {
          addConflict(
            a,
            b,
            'deadline_mismatch',
            `Effective deadline mismatch: ${a.id} states ${a.effectivePeriod.endAt} vs ${b.id} states ${b.effectivePeriod.endAt}.`,
          );
        }
      }
    }
  }

  return conflicts;
}

const ENTITY_COLLECTION_MAP = Object.freeze({
  authority: 'authorities',
  programme: 'programmes',
  document: 'documents',
  jurisdiction: 'jurisdictions',
  status: 'statuses',
});

/**
 * Ingests a batch of incoming records into a normalized state snapshot without
 * mutating inputs. Enforces validation, deduplication, version immutability,
 * and historical snapshot preservation on superseding updates.
 */
export function ingestBatch(
  incomingRecords = [],
  existingState = {},
  { strictOfficialUrl = true } = {},
) {
  const nextState = {
    authorities: [...(existingState.authorities || [])],
    programmes: [...(existingState.programmes || [])],
    documents: [...(existingState.documents || [])],
    jurisdictions: [...(existingState.jurisdictions || [])],
    statuses: [...(existingState.statuses || [])],
  };

  const accepted = [];
  const superseded = [];
  const archivedHistorical = [];
  const skippedDuplicates = [];
  const rejected = [];

  for (let index = 0; index < incomingRecords.length; index += 1) {
    const raw = incomingRecords[index];
    const authoritiesById = new Map(nextState.authorities.map((a) => [a.id, a]));
    const jurisdictionsById = new Map(nextState.jurisdictions.map((j) => [j.id, j]));

    const validation = validateSourceRecord(raw, {
      authoritiesById,
      jurisdictionsById,
      strictOfficialUrl,
    });

    if (!validation.ok) {
      rejected.push({
        index,
        id: raw?.id || null,
        errors: validation.errors,
        warnings: validation.warnings,
      });
      continue;
    }

    const record = validation.record;
    const collectionKey = ENTITY_COLLECTION_MAP[record.entityType];
    const list = nextState[collectionKey];
    const dedupeKey = computeRecordDedupeKey(record);
    const fingerprint = computeContentFingerprint(record);
    const logicalKey = getLogicalRecordKey(record);

    const exactVersionMatch = list.find(
      (item) =>
        computeRecordDedupeKey(item) === dedupeKey ||
        (Array.isArray(item.archivedHistory) &&
          item.archivedHistory.some((h) => computeRecordDedupeKey(h) === dedupeKey)),
    );

    if (exactVersionMatch) {
      const storedVersion =
        computeRecordDedupeKey(exactVersionMatch) === dedupeKey
          ? exactVersionMatch
          : exactVersionMatch.archivedHistory.find((h) => computeRecordDedupeKey(h) === dedupeKey);

      if (computeContentFingerprint(storedVersion) === fingerprint) {
        skippedDuplicates.push({
          id: record.id,
          dedupeKey,
          reason: 'Identical payload and version already stored.',
        });
      } else {
        rejected.push({
          index,
          id: record.id,
          errors: [
            `VERSION_MUTATION_CONFLICT: "${dedupeKey}" already exists with a different payload fingerprint. Bump documentVersion to publish an amendment.`,
          ],
          warnings: validation.warnings,
        });
      }
      continue;
    }

    const existingActiveIndex = list.findIndex(
      (item) =>
        getLogicalRecordKey(item) === logicalKey &&
        item.provenance?.retrievalStatus !== 'archived',
    );

    if (existingActiveIndex === -1) {
      list.push({
        ...record,
        dedupeKey,
        contentFingerprint: fingerprint,
        archivedHistory: record.archivedHistory || [],
      });
      accepted.push({
        id: record.id,
        entityType: record.entityType,
        version: record.provenance.documentVersion,
        warnings: validation.warnings,
      });
      continue;
    }

    const existingActive = list[existingActiveIndex];
    const cmp = compareSemver(
      record.provenance.documentVersion,
      existingActive.provenance.documentVersion,
    );

    if (cmp > 0) {
      const archivedSnapshot = {
        ...existingActive,
        provenance: {
          ...existingActive.provenance,
          retrievalStatus: 'archived',
          supersededBy: record.id,
        },
        archivedHistory: undefined,
      };
      delete archivedSnapshot.archivedHistory;

      const updatedActive = {
        ...record,
        dedupeKey,
        contentFingerprint: fingerprint,
        provenance: {
          ...record.provenance,
          supersedesDocumentId: existingActive.id,
        },
        archivedHistory: [...(existingActive.archivedHistory || []), archivedSnapshot],
      };

      list[existingActiveIndex] = updatedActive;
      superseded.push({
        previousId: existingActive.id,
        previousVersion: existingActive.provenance.documentVersion,
        nextId: record.id,
        nextVersion: record.provenance.documentVersion,
        warnings: validation.warnings,
      });
    } else if (cmp < 0) {
      const historicalSnapshot = {
        ...record,
        dedupeKey,
        contentFingerprint: fingerprint,
        provenance: {
          ...record.provenance,
          retrievalStatus: 'archived',
          supersededBy: existingActive.id,
        },
      };
      list[existingActiveIndex] = {
        ...existingActive,
        archivedHistory: [...(existingActive.archivedHistory || []), historicalSnapshot],
      };
      archivedHistorical.push({
        id: record.id,
        version: record.provenance.documentVersion,
        archivedUnderId: existingActive.id,
        warnings: validation.warnings,
      });
    } else {
      rejected.push({
        index,
        id: record.id,
        errors: [
          `VERSION_MUTATION_CONFLICT: Cannot store two active records for "${logicalKey}" at version ${record.provenance.documentVersion}.`,
        ],
        warnings: validation.warnings,
      });
    }
  }

  return {
    accepted,
    superseded,
    archivedHistorical,
    skippedDuplicates,
    rejected,
    nextState,
    summary: {
      totalIncoming: incomingRecords.length,
      acceptedCount: accepted.length,
      supersededCount: superseded.length,
      archivedHistoricalCount: archivedHistorical.length,
      skippedDuplicatesCount: skippedDuplicates.length,
      rejectedCount: rejected.length,
    },
  };
}

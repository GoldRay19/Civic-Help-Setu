/**
 * @file ingestion.js
 * @description Feed & extract adapters, schema/date/linkage validation, SHA-256
 * deduplication, immutable versioned update history, conflict & source-health checks,
 * PII/protocol-redacted public submission intake, and RBAC-enforced moderation (#5612).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CATALOG_REFERENCE_DATE,
  COMMITTEE_TYPES,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  HEALTH_STATES,
  PROCESS_STATES,
  RECOGNITION_STATUSES,
  REVIEW_DUE_SOON_DAYS,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  STUDY_REVIEW_SCOPES,
  assertNoForbiddenOutOfScopeClaims,
  checkInstitutionBoundary,
  compareSemver,
  createProvenance,
  isValidIsoDate,
  isValidIsoDateTime,
  isValidSemver,
  migrateRecordToCurrentVersion,
  parseTimestampMs,
  sealRecord,
  validateNormalizedEntity,
} from './schemas.js';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  canTransitionReview,
  findForbiddenSensitiveKeys,
  isOfficialInstitutionalUrl,
  redactSensitiveAndProtocolText,
  scanObjectForSensitiveText,
  validatePublicProcessContact,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

const COLLECTION_BY_ENTITY = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.LOCATION]: 'locations',
  [ENTITY_TYPES.COMMITTEE]: 'committees',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.STATUS]: 'statuses',
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: 'effectivePeriods',
});

/**
 * Normalizes DD/MM/YYYY or ISO YYYY-MM-DD strings without inventing invalid dates.
 */
export function normalizePortalDate(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (isValidIsoDateTime(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const candidate = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    return isValidIsoDate(candidate) ? candidate : '';
  }
  return '';
}

function isoDayBefore(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const ms = Date.parse(`${isoDate}T00:00:00.000Z`) - MS_PER_DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Adapter 1: Normalizes v0.9.0 / v1.0.0 JSON feed entries and seals SHA-256 digests.
 */
export function adaptNormalizedEthicsRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  return {
    adapter: 'normalized_ethics_feed',
    migrated,
    fromVersion,
    toVersion,
    record: sealRecord(record),
  };
}

/**
 * Adapter 2: Maps flat university ethics secretariat or DHR-NECRBHR circular extracts
 * into normalized v1.0.0 entities without inventing missing dates or URLs.
 */
export function adaptUniversityNoticeExtract(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
    throw new Error('University extract row must be an object.');
  }
  const kind = rawRow.recordKind || rawRow.entityType || ENTITY_TYPES.STATUS;
  const publishedAt = normalizePortalDate(rawRow.published_date || rawRow.publishedAt);
  const retrievedAt = normalizePortalDate(rawRow.retrieved_at || rawRow.retrievedAt);
  const lastVerifiedDate =
    normalizePortalDate(rawRow.last_verified_date || rawRow.lastVerifiedDate) ||
    (retrievedAt ? retrievedAt.slice(0, 10) : '');

  const provenance = createProvenance({
    sourceName: rawRow.source_name || rawRow.sourceName || '',
    sourceUrl: rawRow.portal_url || rawRow.sourceUrl || '',
    referenceNumber:
      rawRow.ref_no || rawRow.referenceNumber || rawRow.circular_no || rawRow.notice_no || '',
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus: rawRow.retrieval_status || rawRow.retrievalStatus || 'verified',
    availabilityNote: rawRow.availability_note || rawRow.availabilityNote || '',
    checksum: rawRow.checksum || '',
    checksumUnavailableReason:
      rawRow.checksum_unavailable_reason || rawRow.checksumUnavailableReason || '',
  });

  if (kind === ENTITY_TYPES.DOCUMENT) {
    const effectiveFrom = normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom);
    const hasEffectiveTo =
      rawRow.effective_to !== undefined || rawRow.effectiveTo !== undefined;
    const effectiveTo = normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo);
    const docRecord = {
      id: rawRow.id || `doc-${rawRow.ref_no || 'unknown'}`.toLowerCase(),
      logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `series-doc-${rawRow.ref_no}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: rawRow.document_type || rawRow.documentType || DOCUMENT_TYPES.MEETING_NOTICE,
      title: rawRow.title || '',
      referenceNumber: provenance.referenceNumber,
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      locationId: rawRow.location_id || rawRow.locationId || '',
      committeeId: rawRow.committee_id || rawRow.committeeId || '',
      effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
      summary: rawRow.summary || '',
      submissionChannel: rawRow.submission_channel || rawRow.submissionChannel || '',
      meetingDate: normalizePortalDate(rawRow.meeting_date || rawRow.meetingDate) || null,
      submissionCutoffDate:
        normalizePortalDate(rawRow.submission_cutoff_date || rawRow.submissionCutoffDate) || null,
      ...(effectiveFrom ? { effectiveFrom } : {}),
      ...(hasEffectiveTo ? { effectiveTo: effectiveTo || null } : {}),
      archivedHistory: [],
      provenance,
    };
    return {
      adapter: 'university_notice_extract',
      migrated: false,
      record: sealRecord(docRecord),
    };
  }

  if (kind === ENTITY_TYPES.COMMITTEE) {
    const scopesRaw = Array.isArray(rawRow.review_scopes)
      ? rawRow.review_scopes
      : Array.isArray(rawRow.reviewScopes)
        ? rawRow.reviewScopes
        : [STUDY_REVIEW_SCOPES.HUMAN_BIOMEDICAL];
    const committeeRecord = {
      id: rawRow.id || `comm-${rawRow.committee_code || 'unknown'}`.toLowerCase(),
      logicalSeriesId:
        rawRow.logicalSeriesId || rawRow.id || `series-comm-${rawRow.committee_code}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.COMMITTEE,
      dataLayer: DATA_LAYERS.OFFICIAL,
      committeeCode: rawRow.committee_code || rawRow.committeeCode || '',
      committeeName: rawRow.committee_name || rawRow.committeeName || '',
      committeeType: rawRow.committee_type || rawRow.committeeType || COMMITTEE_TYPES.IEC_BIOMEDICAL,
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      locationId: rawRow.location_id || rawRow.locationId || '',
      effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
      registrationReference: rawRow.registration_ref || rawRow.registrationReference || '',
      reviewScopes: scopesRaw,
      submissionWindowSummary:
        rawRow.submission_window || rawRow.submissionWindowSummary || '',
      publicProcessContact: rawRow.public_process_contact || rawRow.publicProcessContact || {},
      archivedHistory: [],
      provenance,
    };
    return {
      adapter: 'university_notice_extract',
      migrated: false,
      record: sealRecord(committeeRecord),
    };
  }

  const supportingDocs = Array.isArray(rawRow.supporting_document_ids)
    ? rawRow.supporting_document_ids
    : Array.isArray(rawRow.supportingDocumentIds)
      ? rawRow.supportingDocumentIds
      : rawRow.supporting_document_id
        ? [rawRow.supporting_document_id]
        : [];
  const effectiveFrom = normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom);
  const hasEffectiveTo =
    rawRow.effective_to !== undefined || rawRow.effectiveTo !== undefined;
  const effectiveTo = normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo);

  const statusRecord = {
    id: rawRow.id || `status-${rawRow.committee_id || 'unknown'}`.toLowerCase(),
    logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `series-status-${rawRow.committee_id}`,
    schemaVersion: SCHEMA_VERSION,
    entityType: ENTITY_TYPES.STATUS,
    dataLayer: DATA_LAYERS.OFFICIAL,
    committeeId: rawRow.committee_id || rawRow.committeeId || '',
    authorityId: rawRow.authority_id || rawRow.authorityId || '',
    locationId: rawRow.location_id || rawRow.locationId || '',
    effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
    processState: rawRow.process_state || rawRow.processState || PROCESS_STATES.UNVERIFIED,
    recognitionStatus:
      rawRow.recognition_status || rawRow.recognitionStatus || RECOGNITION_STATUSES.UNVERIFIED,
    stateSummary: rawRow.state_summary || rawRow.stateSummary || '',
    submissionPauseReason: rawRow.pause_reason || rawRow.submissionPauseReason || '',
    nextMeetingDate: normalizePortalDate(rawRow.next_meeting_date || rawRow.nextMeetingDate) || '',
    supportingDocumentIds: supportingDocs,
    ...(effectiveFrom ? { effectiveFrom } : {}),
    ...(hasEffectiveTo ? { effectiveTo: effectiveTo || null } : {}),
    archivedHistory: [],
    provenance,
  };

  return {
    adapter: 'university_notice_extract',
    migrated: false,
    record: sealRecord(statusRecord),
  };
}

/**
 * Validates foreign-key linkage and institutional boundaries across the normalized dataset.
 */
export function validateRecordLinkage(record, dataset) {
  const errors = [];
  const authMap = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locMap = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const commMap = new Map((dataset.committees || []).map((c) => [c.id, c]));
  const docMap = new Map((dataset.documents || []).map((d) => [d.id, d]));
  const epMap = new Map((dataset.effectivePeriods || []).map((p) => [p.id, p]));

  if (record.entityType === ENTITY_TYPES.LOCATION) {
    const auth = authMap.get(record.authorityId);
    if (!auth) {
      errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    } else {
      const boundary = checkInstitutionBoundary({ location: record, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.COMMITTEE) {
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    const ep = epMap.get(record.effectivePeriodId);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (!ep) errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    if (loc && auth) {
      if (loc.authorityId !== auth.id && auth.jurisdictionScope !== 'national') {
        errors.push(
          `Linkage mismatch: location "${loc.id}" belongs to authority "${loc.authorityId}", not "${auth.id}".`,
        );
      }
      const boundary = checkInstitutionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    const comm = commMap.get(record.committeeId);
    const ep = epMap.get(record.effectivePeriodId);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (!comm) errors.push(`Broken linkage: committeeId "${record.committeeId}" does not exist.`);
    if (!ep) errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    if (comm && loc && comm.locationId !== loc.id) {
      errors.push(
        `Linkage mismatch: document locationId (${loc.id}) differs from committee locationId (${comm.locationId}).`,
      );
    }
    if (loc && auth) {
      const boundary = checkInstitutionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    const comm = commMap.get(record.committeeId);
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    const ep = epMap.get(record.effectivePeriodId);
    if (!comm) errors.push(`Broken linkage: committeeId "${record.committeeId}" does not exist.`);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (!ep) errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    if (comm && loc && comm.locationId !== loc.id) {
      errors.push(
        `Linkage mismatch: status locationId (${loc.id}) differs from committee locationId (${comm.locationId}).`,
      );
    }
    if (loc && auth) {
      const boundary = checkInstitutionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
    for (const docId of record.supportingDocumentIds || []) {
      if (!docMap.has(docId)) {
        errors.push(`Broken linkage: supportingDocumentId "${docId}" does not exist.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes deterministic field-level and provenance diffs between two snapshots in a series.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  if (!previousRecord || !nextRecord) return [];
  const ignored = new Set(['archivedHistory', 'provenance', 'migratedFromVersion']);
  const keys = new Set([...Object.keys(previousRecord), ...Object.keys(nextRecord)]);
  const diffs = [];

  for (const key of keys) {
    if (ignored.has(key)) continue;
    const prevVal = previousRecord[key];
    const nextVal = nextRecord[key];
    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      diffs.push({
        field: key,
        previousValue: prevVal ?? null,
        currentValue: nextVal ?? null,
      });
    }
  }

  const prevProv = previousRecord.provenance || {};
  const nextProv = nextRecord.provenance || {};
  for (const pk of [
    'sourceUrl',
    'referenceNumber',
    'publishedAt',
    'lastVerifiedDate',
    'documentVersion',
    'checksum',
  ]) {
    if (JSON.stringify(prevProv[pk]) !== JSON.stringify(nextProv[pk])) {
      diffs.push({
        field: `provenance.${pk}`,
        previousValue: prevProv[pk] ?? null,
        currentValue: nextProv[pk] ?? null,
      });
    }
  }

  return diffs;
}

/**
 * Evaluates source-health state for a single record against a reference date.
 */
export function assessRecordHealth(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, hasConflict = false, linkageValid = true } = {},
) {
  const prov = record?.provenance;
  if (!prov || typeof prov !== 'object') {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Missing provenance metadata.',
    };
  }

  if (hasConflict) {
    return {
      healthState: HEALTH_STATES.CONFLICTING,
      ageDays: null,
      reason: 'Active official records for this committee report conflicting statuses or dates.',
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn') {
    return {
      healthState: HEALTH_STATES.UNAVAILABLE,
      ageDays: null,
      reason:
        prov.availabilityNote ||
        `Source endpoint marked "${prov.retrievalStatus}" (no status inferred).`,
    };
  }

  if (
    prov.retrievalStatus === 'missing_provenance' ||
    !isOfficialInstitutionalUrl(prov.sourceUrl) ||
    !isValidIsoDateTime(prov.lastVerifiedDate) ||
    !isValidSemver(prov.documentVersion) ||
    !linkageValid
  ) {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: !linkageValid
        ? 'Broken institutional or document linkage.'
        : 'Missing valid official .ac.in/.edu.in/.gov.in source URL, last-verified date, or document semver.',
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const verMs = parseTimestampMs(prov.lastVerifiedDate.slice(0, 10));
  if (Number.isNaN(refMs) || Number.isNaN(verMs)) {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Unparseable verification or reference date.',
    };
  }

  const ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reason: `Verification date (${prov.lastVerifiedDate}) is ahead of reference date (${referenceDate}).`,
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      healthState: HEALTH_STATES.STALE,
      ageDays,
      reason: `Last verified ${ageDays} days ago (> ${STALE_AFTER_DAYS} days threshold).`,
    };
  }
  if (ageDays > REVIEW_DUE_SOON_DAYS) {
    return {
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reason: `Last verified ${ageDays} days ago (due for periodic re-verification).`,
    };
  }

  return {
    healthState: HEALTH_STATES.HEALTHY,
    ageDays,
    reason: `Verified ${ageDays} days ago against ${prov.sourceName}.`,
  };
}

/**
 * Runs source-health checks, linkage checks, and side-by-side conflict detection across the dataset.
 */
export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const activeStatusesByCommittee = new Map();
  for (const status of dataset.statuses || []) {
    if (status.provenance?.supersededBy) continue;
    if (status.provenance?.retrievalStatus !== 'verified') continue;
    const list = activeStatusesByCommittee.get(status.committeeId) || [];
    list.push(status);
    activeStatusesByCommittee.set(status.committeeId, list);
  }

  const conflicts = [];
  const conflictingCommitteeIds = new Set();

  for (const [committeeId, activeList] of activeStatusesByCommittee.entries()) {
    if (activeList.length < 2) continue;
    const processSet = new Set(activeList.map((s) => s.processState));
    const recognitionSet = new Set(activeList.map((s) => s.recognitionStatus));
    if (processSet.size > 1 || recognitionSet.size > 1) {
      conflictingCommitteeIds.add(committeeId);
      conflicts.push({
        conflictId: `conflict-status-${committeeId}`,
        committeeId,
        field: processSet.size > 1 ? 'processState' : 'recognitionStatus',
        reason:
          'Multiple active official disclosures disagree on committee process or registration status; preserved side-by-side without choosing a winner.',
        claims: activeList.map((s) => ({
          recordId: s.id,
          processState: s.processState,
          recognitionStatus: s.recognitionStatus,
          stateSummary: s.stateSummary,
          sourceName: s.provenance?.sourceName || '',
          sourceUrl: s.provenance?.sourceUrl || '',
          referenceNumber: s.provenance?.referenceNumber || '',
          lastVerifiedDate: s.provenance?.lastVerifiedDate || '',
          documentVersion: s.provenance?.documentVersion || '',
          checksum: s.provenance?.checksum || '',
        })),
      });
    }
  }

  const healthByRecordId = {};
  const counts = {
    [HEALTH_STATES.HEALTHY]: 0,
    [HEALTH_STATES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATES.STALE]: 0,
    [HEALTH_STATES.CONFLICTING]: 0,
    [HEALTH_STATES.UNAVAILABLE]: 0,
    [HEALTH_STATES.MISSING_PROVENANCE]: 0,
  };
  const linkageFailures = [];

  const inspectedRecords = [
    ...(dataset.committees || []),
    ...(dataset.statuses || []),
    ...(dataset.documents || []),
  ];

  for (const rec of inspectedRecords) {
    if (rec.provenance?.supersededBy) continue;
    const linkage = validateRecordLinkage(rec, dataset);
    if (!linkage.valid) {
      linkageFailures.push({ recordId: rec.id, entityType: rec.entityType, errors: linkage.errors });
    }
    const isConflicting =
      rec.entityType === ENTITY_TYPES.STATUS && conflictingCommitteeIds.has(rec.committeeId);
    const assessment = assessRecordHealth(rec, {
      referenceDate,
      hasConflict: isConflicting,
      linkageValid: linkage.valid,
    });
    healthByRecordId[rec.id] = assessment;
    counts[assessment.healthState] += 1;
  }

  return {
    referenceDate,
    counts,
    healthByRecordId,
    conflicts,
    conflictingCommitteeIds: Array.from(conflictingCommitteeIds),
    linkageFailures,
  };
}

function getNaturalSeriesKey(record) {
  if (record.entityType === ENTITY_TYPES.COMMITTEE && record.committeeCode && record.authorityId) {
    return `committee::${record.authorityId.toLowerCase()}::${record.committeeCode.trim().toLowerCase()}`;
  }
  if (record.entityType === ENTITY_TYPES.DOCUMENT && record.referenceNumber && record.authorityId) {
    return `document::${record.authorityId.toLowerCase()}::${record.referenceNumber.trim().toLowerCase()}`;
  }
  return '';
}

/**
 * Validates, deduplicates, checks linkage/permissions, and ingests a batch with
 * immutable version archival (`archivedHistory[]`) and collision/regression protection.
 */
export function ingestEthicsBatch(
  dataset,
  incomingRecords = [],
  { role = ROLES.PUBLIC_VIEWER, referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = structuredClone(dataset);
  const accepted = [];
  const superseded = [];
  const duplicatesSkipped = [];
  const rejected = [];

  for (const rawInput of incomingRecords) {
    let adapted;
    try {
      adapted = adaptNormalizedEthicsRecord(rawInput);
    } catch (err) {
      rejected.push({ id: rawInput?.id || 'unknown', reason: err.message });
      continue;
    }

    const record = adapted.record;

    try {
      assertNoForbiddenOutOfScopeClaims(record, `Ingest(${record.id || 'unknown'})`);
    } catch (err) {
      rejected.push({ id: record.id || 'unknown', reason: err.message });
      continue;
    }

    const forbiddenKeys = findForbiddenSensitiveKeys(record);
    if (forbiddenKeys.length > 0) {
      rejected.push({
        id: record.id || 'unknown',
        reason: `Forbidden participant, protocol, or PII key(s) detected: ${forbiddenKeys.join(', ')}.`,
      });
      continue;
    }

    const sensitiveTextHits = scanObjectForSensitiveText(record);
    if (sensitiveTextHits.length > 0) {
      rejected.push({
        id: record.id || 'unknown',
        reason: `Sensitive personal or confidential protocol content detected at ${sensitiveTextHits.map((h) => h.path).join(', ')}.`,
      });
      continue;
    }

    const entityValidation = validateNormalizedEntity(record);
    if (!entityValidation.valid) {
      rejected.push({ id: record.id || 'unknown', reason: entityValidation.errors.join(' ') });
      continue;
    }

    if (record.entityType === ENTITY_TYPES.COMMITTEE && record.publicProcessContact) {
      const contactCheck = validatePublicProcessContact(record.publicProcessContact);
      if (!contactCheck.valid) {
        rejected.push({ id: record.id, reason: contactCheck.errors.join(' ') });
        continue;
      }
    }

    if (
      record.provenance?.retrievalStatus === 'verified' &&
      !isOfficialInstitutionalUrl(record.provenance?.sourceUrl)
    ) {
      rejected.push({
        id: record.id,
        reason:
          'Verified official records require an HTTPS institutional or statutory portal URL (.ac.in, .edu.in, .res.in, .gov.in, .nic.in).',
      });
      continue;
    }

    const linkage = validateRecordLinkage(record, nextDataset);
    if (!linkage.valid) {
      rejected.push({ id: record.id, reason: linkage.errors.join(' ') });
      continue;
    }

    const collectionName = COLLECTION_BY_ENTITY[record.entityType];
    const collection = nextDataset[collectionName];
    if (!Array.isArray(collection)) {
      rejected.push({ id: record.id, reason: `Unsupported collection for ${record.entityType}.` });
      continue;
    }

    const naturalKey = getNaturalSeriesKey(record);
    const naturalCollision = naturalKey
      ? collection.find(
          (item) =>
            getNaturalSeriesKey(item) === naturalKey &&
            item.logicalSeriesId !== record.logicalSeriesId,
        )
      : null;

    if (naturalCollision) {
      rejected.push({
        id: record.id,
        reason: `Natural-key collision with existing record "${naturalCollision.id}" (${naturalKey}).`,
      });
      continue;
    }

    const existingIdx = collection.findIndex(
      (item) => item.logicalSeriesId === record.logicalSeriesId && !item.provenance?.supersededBy,
    );

    if (existingIdx === -1) {
      collection.push(record);
      accepted.push({ id: record.id, entityType: record.entityType, logicalSeriesId: record.logicalSeriesId });
      continue;
    }

    const existing = collection[existingIdx];
    const existingVer = existing.provenance?.documentVersion || '1.0.0';
    const incomingVer = record.provenance?.documentVersion || '1.0.0';
    const cmp = compareSemver(incomingVer, existingVer);

    if (cmp === 0) {
      if (record.provenance?.contentHash === existing.provenance?.contentHash) {
        duplicatesSkipped.push({
          id: record.id,
          logicalSeriesId: record.logicalSeriesId,
          version: incomingVer,
          reason: 'duplicate_identical_hash',
        });
      } else {
        rejected.push({
          id: record.id,
          reason: `immutable_version_collision: logicalSeriesId "${record.logicalSeriesId}" already exists at v${existingVer} with different SHA-256 hash.`,
        });
      }
      continue;
    }

    if (cmp < 0) {
      rejected.push({
        id: record.id,
        reason: `version_regression: incoming v${incomingVer} is older than active v${existingVer}.`,
      });
      continue;
    }

    const archivedSnapshot = structuredClone(existing);
    archivedSnapshot.archivedHistory = [];
    archivedSnapshot.provenance = {
      ...archivedSnapshot.provenance,
      retrievalStatus: 'archived',
      supersededBy: record.id,
    };
    const newStart = record.effectiveFrom || referenceDate;
    if (
      newStart &&
      (!archivedSnapshot.effectiveTo ||
        (isValidIsoDate(archivedSnapshot.effectiveTo) &&
          isValidIsoDate(newStart) &&
          archivedSnapshot.effectiveTo >= newStart))
    ) {
      archivedSnapshot.effectiveTo = isoDayBefore(newStart) || referenceDate;
    }

    const upgraded = structuredClone(record);
    upgraded.archivedHistory = [...(existing.archivedHistory || []), archivedSnapshot];
    upgraded.provenance = {
      ...upgraded.provenance,
      supersedesRecordId: existing.id,
      previousContentHash: existing.provenance?.contentHash || '',
    };

    collection[existingIdx] = upgraded;
    superseded.push({
      previousId: existing.id,
      nextId: upgraded.id,
      logicalSeriesId: upgraded.logicalSeriesId,
      previousVersion: existingVer,
      nextVersion: incomingVer,
      diffs: diffRecordVersions(archivedSnapshot, upgraded),
    });
  }

  return {
    dataset: nextDataset,
    accepted,
    superseded,
    duplicatesSkipped,
    rejected,
  };
}

const OUT_OF_SCOPE_SUBMISSION_PATTERNS = [
  /approve\s+(?:my|this)\s+study/i,
  /grant\s+ethics\s+clearance/i,
  /certify\s+compliance/i,
  /process\s+review\s+fee/i,
  /legal\s+determination/i,
];

/**
 * Validates and redacts public procedural observations / broken-link reports.
 * Stored strictly in `dataLayer: 'public_submission'` with `verifiedOfficial: false`.
 */
export function createPublicSubmission({
  committeeId,
  locationId = '',
  category = 'public_submission',
  summary = '',
  details = '',
  referenceUrl = '',
  submittedAt = new Date().toISOString().slice(0, 10),
}) {
  const cleanCommitteeId = String(committeeId || '').trim();
  const rawSummary = String(summary || '').trim();
  const rawDetails = String(details || '').trim();
  const rawUrl = String(referenceUrl || '').trim();

  if (!cleanCommitteeId) {
    throw new Error('Select a target ethics committee before submitting a procedural note.');
  }
  if (rawSummary.length < 10) {
    throw new Error('Summary must be at least 10 characters.');
  }
  if (rawUrl && !safeHttpUrl(rawUrl)) {
    throw new Error('Reference URL must start with https:// or http://.');
  }
  const combined = `${rawSummary} ${rawDetails}`;
  if (OUT_OF_SCOPE_SUBMISSION_PATTERNS.some((pat) => pat.test(combined))) {
    throw new Error(
      'Civic Help Setu cannot approve studies, issue ethics clearance, process fees, or make legal determinations.',
    );
  }

  const summaryRedacted = redactSensitiveAndProtocolText(rawSummary);
  const detailsRedacted = redactSensitiveAndProtocolText(rawDetails);
  const hadSensitiveContent =
    summaryRedacted.hadSensitiveContent || detailsRedacted.hadSensitiveContent;
  const redactions = [...summaryRedacted.redactions, ...detailsRedacted.redactions];

  const safeTimestamp = isValidIsoDateTime(submittedAt)
    ? submittedAt
    : new Date().toISOString().slice(0, 10);

  return {
    id: `sub-${cleanCommitteeId}-${safeTimestamp.replace(/[^0-9]/g, '').slice(0, 8)}-${summaryRedacted.sanitizedText.slice(0, 8).replace(/[^a-z0-9]/gi, '').toLowerCase() || 'note'}`,
    dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
    verifiedOfficial: false,
    isOfficialFact: false,
    committeeId: cleanCommitteeId,
    locationId,
    category: hadSensitiveContent ? 'sensitive_redaction_hold' : category,
    status: hadSensitiveContent ? 'held_sensitive' : 'queued',
    summary: summaryRedacted.sanitizedText,
    details: detailsRedacted.sanitizedText,
    referenceUrl: safeHttpUrl(rawUrl),
    submittedAt: safeTimestamp,
    hadSensitiveContent,
    redactions,
  };
}

/**
 * Builds the editorial review queue combining source-health findings, conflicts,
 * linkage errors, and de-identified public submissions.
 */
export function buildEditorialReviewQueue(
  dataset,
  {
    referenceDate = CATALOG_REFERENCE_DATE,
    publicSubmissions = [],
    existingOverrides = [],
    healthReport = null,
  } = {},
) {
  const health = healthReport || runSourceHealthChecks(dataset, { referenceDate });
  const overrideMap = new Map(existingOverrides.map((item) => [item.id, item]));
  const items = [];

  for (const conflict of health.conflicts) {
    const id = `rev-${conflict.conflictId}`;
    const existing = overrideMap.get(id);
    items.push(
      existing || {
        id,
        category: 'conflict',
        committeeId: conflict.committeeId,
        targetRecordId: conflict.claims.map((c) => c.recordId).join(', '),
        summary: `Conflicting official claims on ${conflict.field} (${conflict.claims.length} active notices).`,
        status: 'conflict_unresolved',
        sourceDataLayer: DATA_LAYERS.OFFICIAL,
        updatedAt: referenceDate,
      },
    );
  }

  for (const [recordId, info] of Object.entries(health.healthByRecordId)) {
    if (info.healthState === HEALTH_STATES.STALE) {
      const id = `rev-stale-${recordId}`;
      items.push(
        overrideMap.get(id) || {
          id,
          category: 'stale_record',
          committeeId:
            dataset.statuses?.find((s) => s.id === recordId)?.committeeId ||
            dataset.documents?.find((d) => d.id === recordId)?.committeeId ||
            recordId,
          targetRecordId: recordId,
          summary: `Stale official disclosure (${info.ageDays} days old): ${info.reason}`,
          status: 'queued',
          sourceDataLayer: DATA_LAYERS.OFFICIAL,
          updatedAt: referenceDate,
        },
      );
    } else if (info.healthState === HEALTH_STATES.UNAVAILABLE) {
      const id = `rev-unavail-${recordId}`;
      items.push(
        overrideMap.get(id) || {
          id,
          category: 'unavailable_source',
          committeeId:
            dataset.statuses?.find((s) => s.id === recordId)?.committeeId ||
            dataset.documents?.find((d) => d.id === recordId)?.committeeId ||
            recordId,
          targetRecordId: recordId,
          summary: `Source unavailable/withdrawn: ${info.reason}`,
          status: 'needs_official_source',
          sourceDataLayer: DATA_LAYERS.OFFICIAL,
          updatedAt: referenceDate,
        },
      );
    } else if (info.healthState === HEALTH_STATES.MISSING_PROVENANCE) {
      const id = `rev-missing-${recordId}`;
      items.push(
        overrideMap.get(id) || {
          id,
          category: 'missing_provenance',
          committeeId:
            dataset.statuses?.find((s) => s.id === recordId)?.committeeId ||
            dataset.documents?.find((d) => d.id === recordId)?.committeeId ||
            recordId,
          targetRecordId: recordId,
          summary: `Missing provenance or verification date: ${info.reason}`,
          status: 'needs_official_source',
          sourceDataLayer: DATA_LAYERS.OFFICIAL,
          updatedAt: referenceDate,
        },
      );
    }
  }

  for (const sub of publicSubmissions) {
    const id = `rev-${sub.id}`;
    items.push(
      overrideMap.get(id) || {
        id,
        category: sub.category || 'public_submission',
        committeeId: sub.committeeId,
        targetRecordId: sub.id,
        summary: sub.summary,
        status: sub.status || 'queued',
        sourceDataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
        updatedAt: sub.submittedAt || referenceDate,
      },
    );
  }

  return items;
}

/**
 * Transitions a moderation item under RBAC and state-machine enforcement,
 * appending an immutable, PII-scrubbed audit trail entry.
 */
export function transitionEditorialReviewItem({
  reviewItems = [],
  auditTrail = [],
  itemId,
  nextStatus,
  role,
  reviewerNote = '',
  timestamp = new Date().toISOString(),
}) {
  if (!REVIEW_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid review status "${nextStatus}".`);
  }
  const idx = reviewItems.findIndex((item) => item.id === itemId);
  if (idx === -1) {
    throw new Error(`Review item "${itemId}" not found.`);
  }
  const current = reviewItems[idx];
  if (!canTransitionReview(role, current.status, nextStatus)) {
    throw new Error(
      `Permission denied or invalid transition: role "${role}" cannot move "${current.status}" -> "${nextStatus}".`,
    );
  }

  const scrubbed = redactSensitiveAndProtocolText(
    reviewerNote || `Status updated from ${current.status} to ${nextStatus}.`,
  );

  const updatedItem = {
    ...current,
    status: nextStatus,
    updatedAt: timestamp,
    lastNote: scrubbed.sanitizedText,
  };

  const nextItems = [...reviewItems];
  nextItems[idx] = updatedItem;

  const entry = {
    id: `aud-${itemId}-${String(auditTrail.length + 1)}`,
    itemId,
    actorRole: role,
    previousStatus: current.status,
    nextStatus,
    note: scrubbed.sanitizedText,
    timestamp,
  };

  return {
    reviewItems: nextItems,
    auditTrail: [entry, ...auditTrail],
  };
}

/**
 * @file ingestion.js
 * @description Validated ingestion pipeline, deterministic deduplication, archived
 * revision preservation, cross-source conflict detection, and source-health checks
 * for the Public State Government Scheme Helpline Quality and Contact Change History
 * Directory (#5642).
 */

import {
  CONTACT_STATUSES,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  REQUIRED_BASE_FIELDS,
  REQUIRED_FIELDS_BY_ENTITY,
  REQUIRED_PROVENANCE_FIELDS,
  SCHEMA_VERSION,
  SUPPORTED_LEGACY_VERSIONS,
  findForbiddenPiiKeys,
  findOutOfScopeKeys,
  isOfficialHttpsUrl,
  isSafeHttpsUrl,
  isValidHelplineFormat,
  isValidIsoDate,
  isValidSemver,
  migrateRecordToCurrentVersion,
  normalizeHelplineNumber,
  parseIsoTimestamp,
} from './schemas.js';

export const WARNING_AGE_DAYS = 120;
export const STALE_AGE_DAYS = 180;
const MS_PER_DAY = 86_400_000;

/**
 * Deterministic 32-bit FNV-1a hash encoded as 8-char hex string (runtime-agnostic).
 * @param {string} input
 * @returns {string}
 */
function fnv1aHex(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function stableStringify(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

/**
 * Computes a stable logical deduplication key for any entity record.
 * @param {Record<string, any>} record
 * @returns {string}
 */
export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return 'invalid';
  const type = record.entityType || 'unknown';
  const layer = record.dataLayer || 'unknown';
  const idPart = record.id || '';
  if (type === 'service') {
    const numberPart = normalizeHelplineNumber(record.helplineNumber);
    return `service:${layer}:${record.logicalSeriesId || idPart}:${numberPart}:${record.effectiveFrom || ''}`;
  }
  if (type === 'document') {
    return `document:${layer}:${record.documentNumber || idPart}:${record.provenance?.documentVersion || ''}`;
  }
  return `${type}:${layer}:${idPart}`;
}

/**
 * Computes a deterministic content fingerprint ignoring transient archival arrays.
 * @param {Record<string, any>} record
 * @returns {string}
 */
export function computeContentFingerprint(record) {
  if (!record || typeof record !== 'object') return '00000000';
  const copy = { ...record };
  delete copy.archivedHistory;
  delete copy.updatedAt;
  delete copy.migratedFromVersion;
  return fnv1aHex(stableStringify(copy));
}

/**
 * Validates a single record against schema v1.0.0, provenance rules, domain allowlists,
 * official-only contact rules, forbidden PII/credential keys, and out-of-scope guards.
 * @param {Record<string, any>} record
 * @param {{ referenceDate?: string }} [options]
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateRecord(record, options = {}) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings };
  }

  const piiHits = findForbiddenPiiKeys(record);
  if (piiHits.length > 0) {
    errors.push(`Forbidden personal/secret/upload keys detected: ${piiHits.join(', ')}.`);
  }

  const outOfScopeHits = findOutOfScopeKeys(record);
  if (outOfScopeHits.length > 0) {
    errors.push(`Forbidden out-of-scope accreditation/decision keys detected: ${outOfScopeHits.join(', ')}.`);
  }

  REQUIRED_BASE_FIELDS.forEach((field) => {
    if (record[field] === undefined || record[field] === null || record[field] === '') {
      errors.push(`Missing required base field: ${field}.`);
    }
  });

  if (record.entityType && !ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType: ${record.entityType}.`);
  }

  if (record.schemaVersion && record.schemaVersion !== SCHEMA_VERSION) {
    if (SUPPORTED_LEGACY_VERSIONS.includes(record.schemaVersion)) {
      warnings.push(`Legacy schemaVersion ${record.schemaVersion}; migrate to ${SCHEMA_VERSION} before ingestion.`);
    } else {
      errors.push(`Unsupported schemaVersion: ${record.schemaVersion} (expected ${SCHEMA_VERSION}).`);
    }
  }

  if (record.dataLayer && !DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer: ${record.dataLayer}.`);
  }

  if (record.dataLayer === 'official' && record.isCrowdSourced === true) {
    errors.push('Crowd-sourced records are strictly prohibited in the official data layer.');
  }

  if (record.dataLayer !== 'official' && record.isOfficialNumber === true) {
    errors.push('Non-official or public submission records cannot set isOfficialNumber: true.');
  }

  if (record.entityType && REQUIRED_FIELDS_BY_ENTITY[record.entityType]) {
    REQUIRED_FIELDS_BY_ENTITY[record.entityType].forEach((field) => {
      const val = record[field];
      if (val === undefined || val === null || val === '') {
        errors.push(`Missing required ${record.entityType} field: ${field}.`);
      }
    });
  }

  const prov = record.provenance;
  if (prov && typeof prov === 'object' && !Array.isArray(prov)) {
    REQUIRED_PROVENANCE_FIELDS.forEach((field) => {
      if (!prov[field] || (typeof prov[field] === 'string' && !prov[field].trim())) {
        errors.push(`Missing required provenance.${field}.`);
      }
    });

    if (prov.sourceUrl) {
      if (record.dataLayer === 'official' && !isOfficialHttpsUrl(prov.sourceUrl)) {
        errors.push(`Official record sourceUrl must be an HTTPS .gov.in/.nic.in URL: ${prov.sourceUrl}.`);
      } else if (record.dataLayer !== 'official' && !isSafeHttpsUrl(prov.sourceUrl)) {
        errors.push(`provenance.sourceUrl must use HTTPS: ${prov.sourceUrl}.`);
      }
    }

    ['publishedAt', 'retrievedAt', 'reviewedAt'].forEach((dateField) => {
      if (prov[dateField] && !isValidIsoDate(prov[dateField])) {
        errors.push(`Invalid ISO date/timestamp for provenance.${dateField}: ${prov[dateField]}.`);
      }
    });

    const pubMs = parseIsoTimestamp(prov.publishedAt);
    const retMs = parseIsoTimestamp(prov.retrievedAt);
    const revMs = parseIsoTimestamp(prov.reviewedAt);

    if (pubMs !== null && retMs !== null && retMs < pubMs) {
      errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
    }
    if (pubMs !== null && revMs !== null && revMs < pubMs) {
      warnings.push('provenance.reviewedAt is earlier than provenance.publishedAt.');
    }

    if (options.referenceDate) {
      const refMs = parseIsoTimestamp(options.referenceDate);
      if (refMs !== null && revMs !== null && revMs > refMs + MS_PER_DAY) {
        warnings.push('provenance.reviewedAt is in the future relative to referenceDate.');
      }
    }

    if (prov.documentVersion && !isValidSemver(prov.documentVersion)) {
      errors.push(`provenance.documentVersion must be semantic version MAJOR.MINOR.PATCH: ${prov.documentVersion}.`);
    }
  } else if (record.provenance !== undefined) {
    errors.push('provenance must be an object.');
  }

  if (record.entityType === 'authority') {
    if (record.portalUrl && record.dataLayer === 'official' && !isOfficialHttpsUrl(record.portalUrl)) {
      errors.push(`authority.portalUrl must be an HTTPS official domain: ${record.portalUrl}.`);
    }
    if (record.grievancePortalUrl && !isSafeHttpsUrl(record.grievancePortalUrl)) {
      errors.push(`authority.grievancePortalUrl must use HTTPS: ${record.grievancePortalUrl}.`);
    }
  }

  if (record.entityType === 'service') {
    if (record.helplineNumber && !isValidHelplineFormat(record.helplineNumber)) {
      errors.push(`Invalid helplineNumber format: ${record.helplineNumber}.`);
    }
    if (record.contactStatus && !CONTACT_STATUSES.includes(record.contactStatus)) {
      errors.push(`Invalid contactStatus: ${record.contactStatus}.`);
    }
    if (record.effectiveFrom && !isValidIsoDate(record.effectiveFrom)) {
      errors.push(`Invalid effectiveFrom date: ${record.effectiveFrom}.`);
    }
    if (record.effectiveTo && !isValidIsoDate(record.effectiveTo)) {
      errors.push(`Invalid effectiveTo date: ${record.effectiveTo}.`);
    }
    if (record.effectiveFrom && record.effectiveTo) {
      const fromMs = parseIsoTimestamp(record.effectiveFrom);
      const toMs = parseIsoTimestamp(record.effectiveTo);
      if (fromMs !== null && toMs !== null && toMs < fromMs) {
        errors.push('service.effectiveTo cannot precede service.effectiveFrom.');
      }
    }
    if (!Array.isArray(record.supportingDocumentIds) || record.supportingDocumentIds.length === 0) {
      errors.push('service.supportingDocumentIds must be a non-empty array linking official provenance documents.');
    }
    if (record.dataLayer === 'official' && record.isOfficialNumber !== true) {
      errors.push('Official service listings must explicitly set isOfficialNumber: true after validation.');
    }
  }

  if (record.entityType === 'document') {
    if (record.documentType && !DOCUMENT_TYPES.includes(record.documentType)) {
      errors.push(`Invalid documentType: ${record.documentType}.`);
    }
    if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
      errors.push(`Invalid document.effectiveDate: ${record.effectiveDate}.`);
    }
    if (record.announcedHelplineNumber && !isValidHelplineFormat(record.announcedHelplineNumber)) {
      errors.push(`Invalid document.announcedHelplineNumber format: ${record.announcedHelplineNumber}.`);
    }
    if (record.previousHelplineNumber && !isValidHelplineFormat(record.previousHelplineNumber)) {
      errors.push(`Invalid document.previousHelplineNumber format: ${record.previousHelplineNumber}.`);
    }
  }

  if (record.entityType === 'status') {
    if (record.contactStatus && !CONTACT_STATUSES.includes(record.contactStatus)) {
      errors.push(`Invalid status.contactStatus: ${record.contactStatus}.`);
    }
    if (record.asOfDate && !isValidIsoDate(record.asOfDate)) {
      errors.push(`Invalid status.asOfDate: ${record.asOfDate}.`);
    }
    if (!Array.isArray(record.supportingDocumentIds) || record.supportingDocumentIds.length === 0) {
      errors.push('status.supportingDocumentIds must contain at least one supporting official document ID.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Detects cross-source conflicts among active official helpline records and official
 * documents within the same logical series.
 * @param {Array<Record<string, any>>} services
 * @param {Array<Record<string, any>>} [documents]
 * @returns {Array<{
 *   id: string,
 *   logicalSeriesId: string,
 *   conflictType: string,
 *   severity: 'high'|'medium',
 *   summary: string,
 *   recordIds: string[],
 *   values: string[]
 * }>}
 */
export function detectOfficialConflicts(services = [], documents = []) {
  const conflicts = [];
  const activeBySeries = new Map();

  services.forEach((svc) => {
    if (!svc || svc.dataLayer !== 'official' || svc.contactStatus !== 'active') return;
    if (svc.replacedByServiceId) return;
    const key = svc.logicalSeriesId || `${svc.authorityId}:${svc.locationId}:${svc.serviceCode}`;
    if (!activeBySeries.has(key)) activeBySeries.set(key, []);
    activeBySeries.get(key).push(svc);
  });

  activeBySeries.forEach((group, seriesId) => {
    if (group.length < 2) return;
    const distinctNumbers = Array.from(
      new Set(group.map((s) => normalizeHelplineNumber(s.helplineNumber)).filter(Boolean)),
    );
    if (distinctNumbers.length > 1) {
      conflicts.push({
        id: `conflict-num-${seriesId}`,
        logicalSeriesId: seriesId,
        conflictType: 'different_active_numbers',
        severity: 'high',
        summary: `Multiple active official listings for ${seriesId} report conflicting helpline numbers without a supersession link.`,
        recordIds: group.map((s) => s.id),
        values: group.map((s) => s.helplineNumber),
      });
    } else {
      const distinctTollFree = Array.from(new Set(group.map((s) => String(Boolean(s.tollFree)))));
      const distinctHours = Array.from(new Set(group.map((s) => (s.operatingHours || '').trim())));
      if (distinctTollFree.length > 1 || distinctHours.length > 1) {
        conflicts.push({
          id: `conflict-meta-${seriesId}`,
          logicalSeriesId: seriesId,
          conflictType: 'metadata_mismatch',
          severity: 'medium',
          summary: `Active official listings for ${seriesId} agree on the number but disagree on toll-free status or operating hours.`,
          recordIds: group.map((s) => s.id),
          values: group.map((s) => `${s.tollFree ? 'Toll-free' : 'Standard'} | ${s.operatingHours}`),
        });
      }
    }
  });

  // Also flag official documents with the same logicalSeriesId & effectiveDate citing different numbers.
  const docsBySeriesAndDate = new Map();
  documents.forEach((doc) => {
    if (!doc || doc.dataLayer !== 'official' || !doc.announcedHelplineNumber) return;
    if (doc.documentType === 'withdrawal_notice') return;
    const key = `${doc.logicalSeriesId}::${doc.effectiveDate}`;
    if (!docsBySeriesAndDate.has(key)) docsBySeriesAndDate.set(key, []);
    docsBySeriesAndDate.get(key).push(doc);
  });

  docsBySeriesAndDate.forEach((group, compositeKey) => {
    if (group.length < 2) return;
    const distinct = Array.from(
      new Set(group.map((d) => normalizeHelplineNumber(d.announcedHelplineNumber)).filter(Boolean)),
    );
    if (distinct.length > 1) {
      const [seriesId, effectiveDate] = compositeKey.split('::');
      conflicts.push({
        id: `conflict-doc-${seriesId}-${effectiveDate}`,
        logicalSeriesId: seriesId,
        conflictType: 'conflicting_same_date_documents',
        severity: 'high',
        summary: `Official documents effective ${effectiveDate} in series ${seriesId} announce different helpline numbers.`,
        recordIds: group.map((d) => d.id),
        values: group.map((d) => `${d.documentNumber}: ${d.announcedHelplineNumber}`),
      });
    }
  });

  return conflicts;
}

/**
 * Evaluates source health for a single record relative to `referenceDate`.
 * Priority: missing_provenance > unavailable > conflicting > stale > warning > healthy.
 * @param {Record<string, any>} record
 * @param {{
 *   referenceDate?: string,
 *   conflictingRecordIds?: Set<string>,
 *   linkedDocuments?: Array<Record<string, any>>
 * }} [options]
 * @returns {{
 *   state: 'healthy'|'warning'|'stale'|'conflicting'|'unavailable'|'missing_provenance',
 *   ageDays: number|null,
 *   reasons: string[]
 * }}
 */
export function evaluateRecordHealth(record, options = {}) {
  const referenceDate = options.referenceDate || '2026-12-25';
  const conflictingIds = options.conflictingRecordIds || new Set();
  const linkedDocs = Array.isArray(options.linkedDocuments) ? options.linkedDocuments : [];
  const reasons = [];

  const prov = record?.provenance;
  const hasCompleteProv =
    prov &&
    typeof prov === 'object' &&
    Boolean(prov.sourceName) &&
    Boolean(prov.sourceUrl) &&
    isValidIsoDate(prov.publishedAt) &&
    isValidIsoDate(prov.retrievedAt) &&
    isValidIsoDate(prov.reviewedAt) &&
    isValidSemver(prov.documentVersion) &&
    (record.dataLayer !== 'official' || isOfficialHttpsUrl(prov.sourceUrl));

  if (!hasCompleteProv) {
    reasons.push('Missing required provenance dates, semantic version, or verified official HTTPS URL.');
    return { state: 'missing_provenance', ageDays: null, reasons };
  }

  const refMs = parseIsoTimestamp(referenceDate);
  const revMs = parseIsoTimestamp(prov.reviewedAt);
  const ageDays =
    refMs !== null && revMs !== null ? Math.max(0, Math.floor((refMs - revMs) / MS_PER_DAY)) : null;

  const docUnavailable = linkedDocs.some((d) => d && d.availabilityState === 'unavailable');
  if (record.availabilityState === 'unavailable' || docUnavailable) {
    reasons.push('Linked official source document was unreachable during latest check; prior snapshot preserved.');
    return { state: 'unavailable', ageDays, reasons };
  }

  if (conflictingIds.has(record.id)) {
    reasons.push('Active official sources in this logical series disagree without an explicit supersession notice.');
    return { state: 'conflicting', ageDays, reasons };
  }

  if (ageDays !== null && ageDays > STALE_AGE_DAYS) {
    reasons.push(`Last reviewed ${ageDays} days ago (exceeds ${STALE_AGE_DAYS}-day stale threshold).`);
    return { state: 'stale', ageDays, reasons };
  }

  if (ageDays !== null && ageDays > WARNING_AGE_DAYS) {
    reasons.push(`Last reviewed ${ageDays} days ago (inside ${WARNING_AGE_DAYS + 1}–${STALE_AGE_DAYS} day review warning window).`);
    return { state: 'warning', ageDays, reasons };
  }

  reasons.push(
    ageDays !== null
      ? `Verified ${ageDays} days ago against official HTTPS source.`
      : 'Verified against official HTTPS source.',
  );
  return { state: 'healthy', ageDays, reasons };
}

/**
 * Runs source-health evaluation across all services and returns summary counts
 * plus a lookup map from `service.id` -> health object.
 * @param {Record<string, any>} dataset
 * @param {string} [referenceDate]
 */
export function runSourceHealthChecks(dataset, referenceDate = '2026-12-25') {
  const services = Array.isArray(dataset?.services) ? dataset.services : [];
  const documents = Array.isArray(dataset?.documents) ? dataset.documents : [];
  const docById = new Map(documents.map((d) => [d.id, d]));

  const conflicts = detectOfficialConflicts(services, documents);
  const conflictingIds = new Set();
  conflicts.forEach((c) => {
    if (c.conflictType !== 'conflicting_same_date_documents') {
      c.recordIds.forEach((id) => conflictingIds.add(id));
    }
  });

  const byServiceId = new Map();
  const counts = {
    healthy: 0,
    warning: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missing_provenance: 0,
  };

  services.forEach((svc) => {
    const linkedDocuments = (svc.supportingDocumentIds || [])
      .map((id) => docById.get(id))
      .filter(Boolean);
    const health = evaluateRecordHealth(svc, {
      referenceDate,
      conflictingRecordIds: conflictingIds,
      linkedDocuments,
    });
    byServiceId.set(svc.id, health);
    counts[health.state] = (counts[health.state] || 0) + 1;
  });

  return {
    checkedAt: referenceDate,
    totalChecked: services.length,
    counts,
    conflicts,
    byServiceId,
  };
}

/**
 * Validates, optionally migrates, deduplicates, and ingests a batch of records while
 * archiving superseded/changed versions inside `archivedHistory` (never silently deleted).
 * @param {Array<Record<string, any>>} existingRecords
 * @param {Array<Record<string, any>>} incomingRecords
 * @param {{ referenceDate?: string, allowMigration?: boolean }} [options]
 */
export function ingestBatch(existingRecords = [], incomingRecords = [], options = {}) {
  const referenceDate = options.referenceDate || '2026-12-25';
  const allowMigration = options.allowMigration !== false;

  const byId = new Map();
  const fingerprintSet = new Set();
  const dedupeKeyToId = new Map();

  existingRecords.forEach((rec) => {
    byId.set(rec.id, {
      ...rec,
      archivedHistory: Array.isArray(rec.archivedHistory) ? rec.archivedHistory.map((h) => ({ ...h })) : [],
      provenance: rec.provenance ? { ...rec.provenance } : undefined,
    });
    fingerprintSet.add(computeContentFingerprint(rec));
    dedupeKeyToId.set(computeRecordDedupeKey(rec), rec.id);
  });

  const accepted = [];
  const rejected = [];
  const skippedDuplicates = [];
  const archivedUpdates = [];
  let migratedCount = 0;

  incomingRecords.forEach((rawRecord, index) => {
    let candidate = rawRecord;
    try {
      if (
        allowMigration &&
        candidate &&
        typeof candidate === 'object' &&
        SUPPORTED_LEGACY_VERSIONS.includes(candidate.schemaVersion)
      ) {
        candidate = migrateRecordToCurrentVersion(candidate);
        migratedCount += 1;
      }
    } catch (err) {
      rejected.push({
        index,
        id: rawRecord?.id || `incoming-${index}`,
        errors: [err.message || 'Schema migration failed.'],
      });
      return;
    }

    const validation = validateRecord(candidate, { referenceDate });
    if (!validation.valid) {
      rejected.push({
        index,
        id: candidate?.id || `incoming-${index}`,
        errors: validation.errors,
        warnings: validation.warnings,
      });
      return;
    }

    const fingerprint = computeContentFingerprint(candidate);
    if (fingerprintSet.has(fingerprint)) {
      skippedDuplicates.push({
        id: candidate.id,
        dedupeKey: computeRecordDedupeKey(candidate),
        reason: 'Exact content duplicate already present in registry.',
      });
      return;
    }

    const dedupeKey = computeRecordDedupeKey(candidate);
    const existing = byId.get(candidate.id) || (dedupeKeyToId.has(dedupeKey) ? byId.get(dedupeKeyToId.get(dedupeKey)) : null);

    if (existing) {
      const historyEntry = {
        archivedAt: referenceDate,
        version: existing.provenance?.documentVersion || '1.0.0',
        previousHelplineNumber: existing.helplineNumber || null,
        previousContactStatus: existing.contactStatus || null,
        reason: `Superseded during validated ingestion by version ${candidate.provenance?.documentVersion}`,
        sourceDocumentId: existing.supportingDocumentIds?.[0] || null,
      };
      const merged = {
        ...candidate,
        id: existing.id,
        archivedHistory: [...(existing.archivedHistory || []), historyEntry],
        provenance: { ...candidate.provenance },
      };
      byId.set(existing.id, merged);
      fingerprintSet.add(fingerprint);
      archivedUpdates.push({
        id: existing.id,
        previousVersion: historyEntry.version,
        newVersion: candidate.provenance?.documentVersion,
        previousHelplineNumber: historyEntry.previousHelplineNumber,
        newHelplineNumber: candidate.helplineNumber || null,
      });
      accepted.push(merged);
      return;
    }

    const stored = {
      ...candidate,
      archivedHistory: Array.isArray(candidate.archivedHistory) ? [...candidate.archivedHistory] : [],
      provenance: { ...candidate.provenance },
    };
    byId.set(stored.id, stored);
    fingerprintSet.add(fingerprint);
    dedupeKeyToId.set(dedupeKey, stored.id);
    accepted.push(stored);
  });

  return {
    records: Array.from(byId.values()),
    accepted,
    rejected,
    skippedDuplicates,
    archivedUpdates,
    migratedCount,
    summary: {
      totalIncoming: incomingRecords.length,
      acceptedCount: accepted.length,
      rejectedCount: rejected.length,
      duplicateCount: skippedDuplicates.length,
      archivedUpdateCount: archivedUpdates.length,
      migratedCount,
    },
  };
}

/**
 * Sample ingestion batch for interactive UI preview demonstrating:
 * 1) exact duplicate skipped
 * 2) legacy v0.9.0 record rejected when missing official domain
 * 3) crowd-sourced record rejected from official layer
 * 4) valid official circular update archived cleanly
 */
export function buildDemoIngestionBatch() {
  return [
    {
      id: 'svc-ka-health-active',
      entityType: 'service',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: 'official',
      schemeName: 'Arogya Sahayavani & Maternal Health Scheme Desk',
      serviceCode: 'KA-HFW-104',
      category: 'Health & Maternal Welfare',
      helplineNumber: '104',
      tollFree: true,
      operatingHours: '24x7',
      languages: ['Kannada', 'English', 'Hindi'],
      contactStatus: 'active',
      isOfficialNumber: true,
      isCrowdSourced: false,
      authorityId: 'auth-ka-health',
      locationId: 'loc-ka-state',
      projectId: 'proj-ka-arogya',
      logicalSeriesId: 'series-ka-health-104',
      effectiveFrom: '2026-02-15',
      effectiveTo: null,
      replacesServiceId: null,
      replacedByServiceId: null,
      withdrawalCircularId: null,
      supportingDocumentIds: ['doc-ka-health-2026'],
      availabilityState: 'available',
      changeSummary: 'Verified 24x7 state public health and maternal scheme helpline.',
      archivedHistory: [],
      provenance: {
        sourceName: 'Karnataka Health & Family Welfare Portal',
        sourceUrl: 'https://karunadu.karnataka.gov.in/hfw/helpline-104',
        publishedAt: '2026-02-05',
        retrievedAt: '2026-12-08T06:40:00Z',
        reviewedAt: '2026-12-08',
        documentVersion: '1.4.0',
        retrievalMethod: 'official_portal_snapshot',
        isIllustrativeSeed: true,
      },
    },
    {
      id: 'svc-up-pds-stale',
      entityType: 'service',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: 'official',
      schemeName: 'UP Ration Card & NFSA Grievance Helpline',
      serviceCode: 'UP-PDS-1967',
      category: 'Food Security & PDS',
      helplineNumber: '1967',
      tollFree: true,
      operatingHours: 'Daily, 08:00–20:00 IST',
      languages: ['Hindi', 'English'],
      contactStatus: 'active',
      isOfficialNumber: true,
      isCrowdSourced: false,
      authorityId: 'auth-up-pds',
      locationId: 'loc-up-state',
      projectId: 'proj-up-nfsa',
      logicalSeriesId: 'series-up-pds',
      effectiveFrom: '2025-05-15',
      effectiveTo: null,
      replacesServiceId: null,
      replacedByServiceId: null,
      withdrawalCircularId: null,
      supportingDocumentIds: ['doc-up-pds-2025'],
      availabilityState: 'available',
      changeSummary: 'Re-verified against UP FCS portal; previous snapshot archived.',
      archivedHistory: [],
      provenance: {
        sourceName: 'UP Food & Civil Supplies Portal',
        sourceUrl: 'https://fcs.up.gov.in/helpline-1967',
        publishedAt: '2025-05-10',
        retrievedAt: '2026-12-25T08:00:00Z',
        reviewedAt: '2026-12-25',
        documentVersion: '1.2.0',
        retrievalMethod: 'official_portal_snapshot',
        isIllustrativeSeed: true,
      },
    },
    {
      id: 'svc-crowd-rejected',
      entityType: 'service',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: 'official',
      schemeName: 'Unverified Blog Helpline Claim',
      serviceCode: 'BLOG-HL-01',
      category: 'Agriculture & Farmer Support',
      helplineNumber: '1800-000-0000',
      tollFree: true,
      operatingHours: 'Unknown',
      languages: ['Hindi'],
      contactStatus: 'active',
      isOfficialNumber: true,
      isCrowdSourced: true,
      authorityId: 'auth-mh-agri',
      locationId: 'loc-mh-state',
      projectId: 'proj-mh-mahadbt',
      logicalSeriesId: 'series-crowd-test',
      effectiveFrom: '2026-12-20',
      effectiveTo: null,
      supportingDocumentIds: ['doc-mh-agri-circ-2026'],
      provenance: {
        sourceName: 'Community Forum Post',
        sourceUrl: 'https://example.com/forum-post',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-25T09:00:00Z',
        reviewedAt: '2026-12-25',
        documentVersion: '1.0.0',
      },
    },
  ];
}

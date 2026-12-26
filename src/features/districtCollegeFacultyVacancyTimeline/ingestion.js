/**
 * @file ingestion.js
 * @description Ingestion validation, PII/out-of-scope blocking, jurisdiction alignment,
 * checksum verification, duplicate detection, version archival, contradiction detection,
 * and source-health monitoring for #5628.
 */

import {
  ALL_FORBIDDEN_KEYS,
  CHECKSUM_STATUSES,
  CURRENT_SCHEMA_VERSION,
  CYCLE_STATUSES,
  DATA_LAYERS,
  DATA_LAYER_LIST,
  ENTITY_TYPES,
  JURISDICTION_SCOPES,
  NOTICE_STAGE_TYPES,
  POST_CATEGORIES,
  RETRIEVAL_STATUSES,
  SUPPORTED_SCHEMA_VERSIONS,
  compareSemver,
  isOfficialHttpsUrl,
  isValidIsoDate,
  isValidIsoTimestamp,
  isValidSemver,
  isValidSha256Hex,
  migrateRecordToCurrentVersion,
  sumReservationBreakdown,
} from './schemas.js';

export const HEALTH_STALE_DAYS = 120;
export const HEALTH_REVIEW_SOON_DAYS = 90;

const SENSITIVE_TEXT_RULES = [
  { kind: 'email', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { kind: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { kind: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { kind: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  { kind: 'phone', regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/ },
  { kind: 'roll_number', regex: /\b(?:roll|reg|registration|app|application|prn)(?:\s*(?:no|num|number|id)\.?\s*[:#-]?\s*|\s*[:#-]\s*)(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{5,}\b/i },
  { kind: 'candidate_identity', regex: /\b(?:candidate|applicant|selected\s+candidate)\s*(?:name)?\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{2,40}/i },
];

/**
 * Deterministic 32-bit FNV-1a fingerprint (hex) for deduplication and tamper checks.
 * Note: For actual official notice PDFs, store the verified SHA-256 checksum in
 * provenance.checksumSha256.
 */
export function computeContentFingerprint(record) {
  const canonical = canonicalizeForHash(record);
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function canonicalizeForHash(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForHash(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => k !== 'archivedHistory')
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeForHash(value[k])}`).join(',')}}`;
}

export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  const series = record.logicalSeriesId || record.documentNumber || record.id || '';
  const version = record.provenance?.documentVersion || '0.0.0';
  return `${record.entityType || 'unknown'}::${series}::${version}`.toLowerCase();
}

export function findForbiddenKeys(obj, prefix = '') {
  const hits = [];
  if (!obj || typeof obj !== 'object') return hits;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      hits.push(...findForbiddenKeys(item, `${prefix}[${idx}]`));
    });
    return hits;
  }
  const forbiddenSet = new Set(ALL_FORBIDDEN_KEYS.map((k) => k.toLowerCase()));
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (forbiddenSet.has(key.toLowerCase())) {
      hits.push(path);
    }
    if (value && typeof value === 'object') {
      hits.push(...findForbiddenKeys(value, path));
    }
  }
  return hits;
}

export function scanRecordForSensitiveText(record, fieldsToSkip = new Set(['sourceUrl', 'officialPortalUrl', 'noticesUrl', 'checksumSha256'])) {
  const findings = [];
  function walk(node, path) {
    if (typeof node === 'string') {
      const leaf = path.split('.').pop();
      if (fieldsToSkip.has(leaf)) return;
      for (const rule of SENSITIVE_TEXT_RULES) {
        if (rule.regex.test(node)) {
          findings.push({ path, kind: rule.kind });
        }
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === 'archivedHistory') continue;
        walk(v, path ? `${path}.${k}` : k);
      }
    }
  }
  walk(record, '');
  return findings;
}

/**
 * Validates a single normalized record against schema v1.0.0 rules, provenance rules,
 * checksum format, PII/out-of-scope blocking, and date ordering.
 */
export function validateRecord(rawRecord, context = {}) {
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings, record: null };
  }

  let record;
  try {
    record = SUPPORTED_SCHEMA_VERSIONS.includes(rawRecord.schemaVersion)
      ? migrateRecordToCurrentVersion(rawRecord)
      : { ...rawRecord };
  } catch (err) {
    return { valid: false, errors: [err.message], warnings, record: null };
  }

  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Missing required string field: id.');
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType "${record.entityType}". Expected one of: ${ENTITY_TYPES.join(', ')}.`);
  }

  if (record.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion "${record.schemaVersion}". Expected "${CURRENT_SCHEMA_VERSION}".`);
  }

  if (!DATA_LAYER_LIST.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${record.dataLayer}". Expected one of: ${DATA_LAYER_LIST.join(', ')}.`);
  }

  // Strictly block personal candidate data and out-of-scope certification keys.
  const forbiddenHits = findForbiddenKeys(record);
  if (forbiddenHits.length > 0) {
    errors.push(`Forbidden PII or out-of-scope keys detected: ${forbiddenHits.join(', ')}.`);
  }

  const piiTextHits = scanRecordForSensitiveText(record);
  if (piiTextHits.length > 0) {
    errors.push(
      `Potential personal candidate data detected in text (${piiTextHits.map((h) => `${h.path}:${h.kind}`).join(', ')}).`
    );
  }

  // Provenance checks
  const p = record.provenance;
  if (!p || typeof p !== 'object') {
    errors.push('Missing required provenance object.');
  } else {
    if (!p.sourceName || typeof p.sourceName !== 'string' || !p.sourceName.trim()) {
      errors.push('provenance.sourceName is required.');
    }
    if (record.dataLayer === DATA_LAYERS.OFFICIAL) {
      if (!p.sourceUrl || !isOfficialHttpsUrl(p.sourceUrl)) {
        errors.push(`Official record requires an HTTPS official domain URL (got "${p.sourceUrl || ''}").`);
      }
    }
    if (p.publishedAt && !isValidIsoDate(p.publishedAt)) {
      errors.push(`Invalid provenance.publishedAt ISO date: "${p.publishedAt}".`);
    }
    if (p.retrievedAt && !isValidIsoTimestamp(p.retrievedAt)) {
      errors.push(`Invalid provenance.retrievedAt ISO timestamp: "${p.retrievedAt}".`);
    }
    if (p.reviewedAt && !isValidIsoDate(p.reviewedAt)) {
      errors.push(`Invalid provenance.reviewedAt ISO date: "${p.reviewedAt}".`);
    }
    if (p.publishedAt && p.retrievedAt && isValidIsoDate(p.publishedAt) && isValidIsoTimestamp(p.retrievedAt)) {
      if (Date.parse(p.retrievedAt) < Date.parse(`${p.publishedAt}T00:00:00Z`)) {
        errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
      }
    }
    if (!isValidSemver(p.documentVersion)) {
      errors.push(`Invalid provenance.documentVersion semver: "${p.documentVersion}".`);
    }
    if (!RETRIEVAL_STATUSES.includes(p.retrievalStatus)) {
      errors.push(`Invalid provenance.retrievalStatus: "${p.retrievalStatus}".`);
    }
    if (p.checksumSha256 !== null && p.checksumSha256 !== undefined && p.checksumSha256 !== '') {
      if (!isValidSha256Hex(p.checksumSha256)) {
        errors.push('provenance.checksumSha256 must be a valid 64-character hex SHA-256 digest.');
      }
    } else if (record.entityType === 'document' && record.dataLayer === DATA_LAYERS.OFFICIAL) {
      warnings.push('Official document does not include a SHA-256 checksum; checksumStatus should be "unavailable".');
    }
    if (p.checksumStatus && !CHECKSUM_STATUSES.includes(p.checksumStatus)) {
      errors.push(`Invalid provenance.checksumStatus: "${p.checksumStatus}".`);
    }
  }

  // Entity-specific validation
  if (record.entityType === 'authority') {
    if (!record.name || !record.name.trim()) errors.push('authority.name is required.');
    if (!record.state || !record.state.trim()) errors.push('authority.state is required.');
    if (!JURISDICTION_SCOPES.includes(record.jurisdictionScope)) {
      errors.push(`Invalid authority.jurisdictionScope: "${record.jurisdictionScope}".`);
    }
    if (record.officialPortalUrl && !isOfficialHttpsUrl(record.officialPortalUrl)) {
      errors.push('authority.officialPortalUrl must be an HTTPS official domain URL.');
    }
    if (record.noticesUrl && !isOfficialHttpsUrl(record.noticesUrl)) {
      errors.push('authority.noticesUrl must be an HTTPS official domain URL.');
    }
  }

  if (record.entityType === 'location') {
    if (!record.collegeName || !record.collegeName.trim()) errors.push('location.collegeName is required.');
    if (!record.district || !record.district.trim()) errors.push('location.district is required.');
    if (!record.state || !record.state.trim()) errors.push('location.state is required.');
  }

  if (record.entityType === 'reporting_period') {
    if (!record.periodLabel || !record.periodLabel.trim()) errors.push('reporting_period.periodLabel is required.');
    if (!CYCLE_STATUSES.includes(record.cycleStatus)) {
      errors.push(`Invalid reporting_period.cycleStatus: "${record.cycleStatus}".`);
    }
    if (record.applicationOpenAt && !isValidIsoDate(record.applicationOpenAt)) {
      errors.push('Invalid reporting_period.applicationOpenAt date.');
    }
    if (record.applicationCloseAt && !isValidIsoDate(record.applicationCloseAt)) {
      errors.push('Invalid reporting_period.applicationCloseAt date.');
    }
    if (
      record.applicationOpenAt &&
      record.applicationCloseAt &&
      isValidIsoDate(record.applicationOpenAt) &&
      isValidIsoDate(record.applicationCloseAt) &&
      record.applicationCloseAt < record.applicationOpenAt
    ) {
      errors.push('reporting_period.applicationCloseAt cannot precede applicationOpenAt.');
    }
    if (
      record.originalCloseAt &&
      record.extendedCloseAt &&
      isValidIsoDate(record.originalCloseAt) &&
      isValidIsoDate(record.extendedCloseAt) &&
      record.extendedCloseAt < record.originalCloseAt
    ) {
      errors.push('reporting_period.extendedCloseAt cannot precede originalCloseAt.');
    }
  }

  if (record.entityType === 'programme') {
    if (!record.title || !record.title.trim()) errors.push('programme.title is required.');
    if (!record.authorityId) errors.push('programme.authorityId is required.');
    if (!record.locationId) errors.push('programme.locationId is required.');
    if (!record.reportingPeriodId) errors.push('programme.reportingPeriodId is required.');
    if (!POST_CATEGORIES.includes(record.postCategory)) {
      errors.push(`Invalid programme.postCategory: "${record.postCategory}".`);
    }
    if (record.vacantPostsReported !== null && record.vacantPostsReported !== undefined) {
      if (!Number.isInteger(record.vacantPostsReported) || record.vacantPostsReported < 0) {
        errors.push('programme.vacantPostsReported must be a non-negative integer.');
      }
    }
    if (record.reservationBreakdown) {
      const rosterTotal = sumReservationBreakdown(record.reservationBreakdown);
      if (
        Number.isInteger(record.vacantPostsReported) &&
        rosterTotal > 0 &&
        rosterTotal !== record.vacantPostsReported
      ) {
        warnings.push(
          `Reservation breakdown total (${rosterTotal}) differs from vacantPostsReported (${record.vacantPostsReported}).`
        );
      }
    }
  }

  if (record.entityType === 'document') {
    if (!record.title || !record.title.trim()) errors.push('document.title is required.');
    if (!record.issuerAuthorityId) errors.push('document.issuerAuthorityId is required.');
    if (!NOTICE_STAGE_TYPES.includes(record.stageType)) {
      errors.push(`Invalid document.stageType: "${record.stageType}".`);
    }
    if (!record.documentNumber || !record.documentNumber.trim()) {
      errors.push('document.documentNumber is required.');
    }
    if (
      record.reportedVacancies !== null &&
      record.reportedVacancies !== undefined &&
      (!Number.isInteger(record.reportedVacancies) || record.reportedVacancies < 0)
    ) {
      errors.push('document.reportedVacancies must be a non-negative integer.');
    }
    if (record.reportedCloseDate && !isValidIsoDate(record.reportedCloseDate)) {
      errors.push('Invalid document.reportedCloseDate ISO date.');
    }
  }

  // Optional cross-entity jurisdiction check when maps are passed in context
  if (context.authorityMap && context.locationMap && record.entityType === 'document') {
    const auth = context.authorityMap.get(record.issuerAuthorityId);
    const loc = record.locationId ? context.locationMap.get(record.locationId) : null;
    if (auth && loc) {
      const jCheck = verifyAuthorityJurisdiction(auth, loc);
      if (!jCheck.valid) {
        errors.push(jCheck.reason);
      }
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
 * Verifies that an issuing authority actually covers the state/district of a location.
 */
export function verifyAuthorityJurisdiction(authority, location) {
  if (!authority || !location) {
    return { valid: false, status: 'missing_jurisdiction', reason: 'Authority or location missing for jurisdiction check.' };
  }
  const authState = (authority.state || '').trim().toLowerCase();
  const locState = (location.state || '').trim().toLowerCase();
  if (!authState || !locState) {
    return { valid: false, status: 'missing_jurisdiction', reason: 'State metadata missing for jurisdiction verification.' };
  }
  if (authState !== locState) {
    return {
      valid: false,
      status: 'mismatch_state',
      reason: `Issuer "${authority.name}" (${authority.state}) does not have jurisdiction over "${location.collegeName}" (${location.state}).`,
    };
  }
  if (authority.jurisdictionScope === 'district') {
    const covered = Array.isArray(authority.districtsCovered)
      ? authority.districtsCovered.map((d) => d.trim().toLowerCase())
      : [];
    const locDistrict = (location.district || '').trim().toLowerCase();
    if (!covered.includes(locDistrict)) {
      return {
        valid: false,
        status: 'mismatch_district',
        reason: `District authority "${authority.name}" does not cover district "${location.district}".`,
      };
    }
  }
  return { valid: true, status: 'match', reason: 'Authority jurisdiction covers location.' };
}

/**
 * Runs a validated, deduplicating, version-preserving ingestion batch.
 * Never mutates input arrays.
 */
export function ingestBatch(existingRecords = [], incomingRecords = [], context = {}) {
  const byId = new Map();
  const byDedupeKey = new Map();
  const bySeries = new Map();

  const records = existingRecords.map((r) => {
    const copy = structuredCloneSafe(r);
    byId.set(copy.id, copy);
    byDedupeKey.set(computeRecordDedupeKey(copy), {
      record: copy,
      fingerprint: computeContentFingerprint(copy),
    });
    const seriesKey = `${copy.entityType}::${copy.logicalSeriesId || copy.id}`;
    bySeries.set(seriesKey, copy);
    return copy;
  });

  const report = {
    inserted: [],
    updated: [],
    duplicates: [],
    rejected: [],
    warnings: [],
  };

  for (const incoming of incomingRecords) {
    const validation = validateRecord(incoming, context);
    if (!validation.valid) {
      report.rejected.push({
        id: incoming?.id || 'unknown',
        errors: validation.errors,
      });
      continue;
    }

    const candidate = validation.record;
    if (validation.warnings.length > 0) {
      report.warnings.push({ id: candidate.id, warnings: validation.warnings });
    }

    const dedupeKey = computeRecordDedupeKey(candidate);
    const fingerprint = computeContentFingerprint(candidate);

    if (byDedupeKey.has(dedupeKey)) {
      const existingEntry = byDedupeKey.get(dedupeKey);
      if (existingEntry.fingerprint === fingerprint) {
        report.duplicates.push({
          id: candidate.id,
          dedupeKey,
          reason: 'Exact duplicate payload already present.',
        });
        continue;
      }
      report.rejected.push({
        id: candidate.id,
        errors: [
          `Version "${candidate.provenance.documentVersion}" already exists with different content. Bump documentVersion to preserve history.`,
        ],
      });
      continue;
    }

    const seriesKey = `${candidate.entityType}::${candidate.logicalSeriesId || candidate.id}`;
    const prior = bySeries.get(seriesKey);

    if (prior) {
      const cmp = compareSemver(candidate.provenance.documentVersion, prior.provenance.documentVersion);
      if (cmp <= 0) {
        report.rejected.push({
          id: candidate.id,
          errors: [
            `Incoming version "${candidate.provenance.documentVersion}" must exceed active version "${prior.provenance.documentVersion}".`,
          ],
        });
        continue;
      }

      const archivedSnapshot = {
        ...structuredCloneSafe(prior),
        archivedHistory: undefined,
        provenance: {
          ...prior.provenance,
          retrievalStatus: 'archived',
          supersededBy: `${candidate.id}@${candidate.provenance.documentVersion}`,
        },
      };

      const nextRecord = {
        ...candidate,
        archivedHistory: [
          archivedSnapshot,
          ...(Array.isArray(prior.archivedHistory) ? prior.archivedHistory : []),
        ],
      };

      const idx = records.findIndex((r) => r.id === prior.id);
      if (idx >= 0) records[idx] = nextRecord;
      byId.set(nextRecord.id, nextRecord);
      bySeries.set(seriesKey, nextRecord);
      byDedupeKey.set(dedupeKey, { record: nextRecord, fingerprint });
      report.updated.push({
        id: nextRecord.id,
        fromVersion: prior.provenance.documentVersion,
        toVersion: nextRecord.provenance.documentVersion,
      });
      continue;
    }

    records.push(candidate);
    byId.set(candidate.id, candidate);
    bySeries.set(seriesKey, candidate);
    byDedupeKey.set(dedupeKey, { record: candidate, fingerprint });
    report.inserted.push({ id: candidate.id, version: candidate.provenance.documentVersion });
  }

  return { records, report };
}

function daysBetween(olderIsoDate, newerIsoDate) {
  const older = Date.parse(`${olderIsoDate}T00:00:00Z`);
  const newer = Date.parse(`${newerIsoDate}T00:00:00Z`);
  if (!Number.isFinite(older) || !Number.isFinite(newer)) return null;
  return Math.floor((newer - older) / 86400000);
}

/**
 * Evaluates source health in strict priority order:
 * missing_provenance -> conflicting -> unavailable -> stale -> review_due_soon -> healthy
 */
export function evaluateSourceHealth(record, options = {}) {
  const {
    referenceDate = '2026-12-26',
    hasConflict = false,
    conflictSummary = null,
    reportingPeriod = null,
  } = options;

  const p = record?.provenance;
  const reasons = [];

  if (!p || !p.sourceName || !isValidSemver(p.documentVersion) || !p.reviewedAt || !isValidIsoDate(p.reviewedAt)) {
    return {
      status: 'missing_provenance',
      ageDays: null,
      reasons: ['Missing issuer source name, valid review date, or semantic document version.'],
    };
  }

  if (record.dataLayer === DATA_LAYERS.OFFICIAL && !isOfficialHttpsUrl(p.sourceUrl)) {
    return {
      status: 'missing_provenance',
      ageDays: null,
      reasons: ['Official source URL is missing or does not use an approved HTTPS public domain.'],
    };
  }

  if (hasConflict) {
    return {
      status: 'conflicting',
      ageDays: daysBetween(p.reviewedAt, referenceDate),
      reasons: [conflictSummary || 'Active official notices contain conflicting values; review side-by-side.'],
    };
  }

  if (p.retrievalStatus === 'unavailable' || p.retrievalStatus === 'withdrawn') {
    return {
      status: 'unavailable',
      ageDays: daysBetween(p.reviewedAt, referenceDate),
      reasons: [`Official source is currently marked "${p.retrievalStatus}". Prior snapshot retained where available.`],
    };
  }

  if (p.retrievalStatus === 'archived') {
    return {
      status: 'healthy',
      ageDays: daysBetween(p.reviewedAt, referenceDate),
      reasons: ['Archived historical snapshot preserved for version lineage.'],
    };
  }

  const ageDays = daysBetween(p.reviewedAt, referenceDate);
  if (ageDays !== null && ageDays > HEALTH_STALE_DAYS) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${HEALTH_STALE_DAYS}-day freshness window).`);
    return { status: 'stale', ageDays, reasons };
  }

  if (
    reportingPeriod?.applicationCloseAt &&
    isValidIsoDate(reportingPeriod.applicationCloseAt) &&
    reportingPeriod.cycleStatus === 'open' &&
    referenceDate > reportingPeriod.applicationCloseAt
  ) {
    return {
      status: 'stale',
      ageDays,
      reasons: [
        `Application window closed on ${reportingPeriod.applicationCloseAt}, but cycle status is still marked "open".`,
      ],
    };
  }

  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'review_due_soon',
      ageDays,
      reasons: ['Review date is in the future relative to reference date; verify timestamp.'],
    };
  }

  if (ageDays !== null && ageDays > HEALTH_REVIEW_SOON_DAYS) {
    return {
      status: 'review_due_soon',
      ageDays,
      reasons: [`Last verified ${ageDays} days ago; scheduled verification due soon.`],
    };
  }

  if (p.checksumStatus === 'unavailable' && record.entityType === 'document') {
    reasons.push('SHA-256 document checksum unavailable for this notice.');
  }

  return {
    status: 'healthy',
    ageDays,
    reasons: reasons.length > 0 ? reasons : ['Verified within freshness window with valid issuer provenance.'],
  };
}

/**
 * Detects factual contradictions across active official documents for the same
 * recruitment programme (e.g., differing vacant post counts or closing dates, or
 * jurisdiction mismatches) WITHOUT auto-resolving them.
 */
export function detectContradictions({
  programmes = [],
  documents = [],
  authorities = [],
  locations = [],
  reportingPeriods = [],
} = {}) {
  const authorityMap = new Map(authorities.map((a) => [a.id, a]));
  const locationMap = new Map(locations.map((l) => [l.id, l]));
  const periodMap = new Map(reportingPeriods.map((rp) => [rp.id, rp]));
  const contradictions = [];

  const docsByProgramme = new Map();
  for (const doc of documents) {
    if (doc.dataLayer !== DATA_LAYERS.OFFICIAL) continue;
    if (doc.provenance?.retrievalStatus === 'archived') continue;
    if (!doc.programmeId) continue;
    if (!docsByProgramme.has(doc.programmeId)) docsByProgramme.set(doc.programmeId, []);
    docsByProgramme.get(doc.programmeId).push(doc);
  }

  for (const prog of programmes) {
    const activeDocs = docsByProgramme.get(prog.id) || [];
    const loc = locationMap.get(prog.locationId);
    const period = periodMap.get(prog.reportingPeriodId);

    // 1. Jurisdiction mismatch check
    for (const doc of activeDocs) {
      const issuer = authorityMap.get(doc.issuerAuthorityId);
      if (issuer && loc) {
        const jCheck = verifyAuthorityJurisdiction(issuer, loc);
        if (!jCheck.valid) {
          contradictions.push({
            id: `conflict-jurisdiction-${prog.id}-${doc.id}`,
            dataLayer: DATA_LAYERS.DERIVED,
            isOfficialDecision: false,
            programmeId: prog.id,
            programmeTitle: prog.title,
            category: 'jurisdiction_mismatch',
            severity: 'high',
            summary: jCheck.reason,
            documentIds: [doc.id],
            values: [
              { documentId: doc.id, documentNumber: doc.documentNumber, label: 'Issuer', value: `${issuer.name} (${issuer.state})` },
              { documentId: null, documentNumber: 'Programme Location', label: 'College', value: `${loc.collegeName} (${loc.district}, ${loc.state})` },
            ],
            resolutionState: 'unresolved_side_by_side',
          });
        }
      }
    }

    // Ignore superseded documents when comparing numeric vacancy counts or closing dates
    const supersededIds = new Set(activeDocs.map((d) => d.supersedesDocumentId).filter(Boolean));
    const currentDocs = activeDocs.filter((d) => !supersededIds.has(d.id));

    // 2. Conflicting vacancy counts across active non-superseded official notices
    const vacancyClaims = currentDocs.filter((d) => Number.isInteger(d.reportedVacancies));
    const distinctVacancies = new Set(vacancyClaims.map((d) => d.reportedVacancies));
    if (distinctVacancies.size > 1) {
      contradictions.push({
        id: `conflict-vacancy-${prog.id}`,
        dataLayer: DATA_LAYERS.DERIVED,
        isOfficialDecision: false,
        programmeId: prog.id,
        programmeTitle: prog.title,
        category: 'vacancy_count_conflict',
        severity: 'high',
        summary: `Active official notices report differing vacancy counts (${Array.from(distinctVacancies).join(' vs ')}). Kept side-by-side pending official clarification.`,
        documentIds: vacancyClaims.map((d) => d.id),
        values: vacancyClaims.map((d) => ({
          documentId: d.id,
          documentNumber: d.documentNumber,
          label: d.stageType,
          value: `${d.reportedVacancies} posts`,
        })),
        resolutionState: 'unresolved_side_by_side',
      });
    }

    // 3. Conflicting application closing dates across active non-superseded official notices
    const closeDateClaims = currentDocs.filter((d) => d.reportedCloseDate && isValidIsoDate(d.reportedCloseDate));
    const distinctCloseDates = new Set(closeDateClaims.map((d) => d.reportedCloseDate));
    if (distinctCloseDates.size > 1) {
      contradictions.push({
        id: `conflict-close-date-${prog.id}`,
        dataLayer: DATA_LAYERS.DERIVED,
        isOfficialDecision: false,
        programmeId: prog.id,
        programmeTitle: prog.title,
        category: 'application_window_conflict',
        severity: 'medium',
        summary: `Active notices cite differing application deadlines (${Array.from(distinctCloseDates).join(' vs ')}). Verify directly with the issuing portal.`,
        documentIds: closeDateClaims.map((d) => d.id),
        values: closeDateClaims.map((d) => ({
          documentId: d.id,
          documentNumber: d.documentNumber,
          label: d.stageType,
          value: d.reportedCloseDate,
        })),
        resolutionState: 'unresolved_side_by_side',
      });
    }

    // 4. Roster vs programme total check
    if (prog.reservationBreakdown && Number.isInteger(prog.vacantPostsReported)) {
      const rosterSum = sumReservationBreakdown(prog.reservationBreakdown);
      if (rosterSum > 0 && rosterSum !== prog.vacantPostsReported) {
        contradictions.push({
          id: `conflict-roster-${prog.id}`,
          dataLayer: DATA_LAYERS.DERIVED,
          isOfficialDecision: false,
          programmeId: prog.id,
          programmeTitle: prog.title,
          category: 'reservation_roster_mismatch',
          severity: 'medium',
          summary: `Reservation roster sum (${rosterSum}) differs from reported vacant posts (${prog.vacantPostsReported}) for cycle ${period?.periodLabel || prog.reportingPeriodId}.`,
          documentIds: currentDocs.filter((d) => d.stageType === 'reservation_roster').map((d) => d.id),
          values: [
            { documentId: null, documentNumber: prog.id, label: 'Reported total', value: `${prog.vacantPostsReported} posts` },
            { documentId: null, documentNumber: 'Reservation roster', label: 'Roster sum', value: `${rosterSum} posts` },
          ],
          resolutionState: 'unresolved_side_by_side',
        });
      }
    }
  }

  return contradictions;
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

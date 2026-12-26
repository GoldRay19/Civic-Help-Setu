/**
 * @file schemas.js
 * @description Versioned entity schemas (v1.0.0), provenance rules, privacy boundary checks,
 * data-layer separation, and schema-version migration/diff utilities for the Public Municipal
 * Public Housing Common Area Repair Contract and Resident Notice Tracker (#5645).
 *
 * Out-of-scope guarantees:
 * - No official accreditation, compliance certification, legal decision, or automatic
 *   government transaction.
 * - Only public facility / common-area records are permitted. Resident identities and private
 *   unit details are rejected structurally.
 * - Reported defects (public_submission) are never treated as verified official findings.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'service',
  'project',
  'location',
  'document',
  'status',
]);

export const DATA_LAYERS = Object.freeze([
  'official',
  'derived',
  'public_submission',
]);

export const DOCUMENT_KINDS = Object.freeze([
  'resident_notice',
  'repair_contract',
  'work_order',
  'inspection_record',
  'completion_record',
  'service_update',
  'grievance_circular',
  'contract_amendment',
]);

export const COMMON_AREA_CATEGORIES = Object.freeze([
  'lift_vertical_transport',
  'stairwell_lighting',
  'water_supply_overhead_tank',
  'terrace_waterproofing',
  'fire_safety_riser',
  'electrical_riser_panel',
  'drainage_stormwater',
  'accessibility_ramp',
  'courtyard_boundary',
  'structural_facade',
]);

export const HEALTH_STATES = Object.freeze([
  'healthy',
  'stale',
  'conflicting',
  'unavailable',
  'missing_provenance',
]);

export const LIFECYCLE_STATUSES = Object.freeze([
  'noticed',
  'approved',
  'contract_awarded',
  'in_progress',
  'under_inspection',
  'completed',
  'delayed',
  'superseded',
  'withdrawn',
]);

export const PROVENANCE_REQUIRED_FIELDS = Object.freeze([
  'sourceName',
  'sourceUrl',
  'publishedAt',
  'retrievedAt',
  'reviewedAt',
  'documentVersion',
]);

export const ENTITY_REQUIRED_FIELDS = Object.freeze({
  authority: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'name',
    'jurisdiction',
    'authorityType',
    'officialPortalUrl',
    'grievanceChannel',
    'provenance',
  ],
  service: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'serviceName',
    'category',
    'grievanceRoute',
    'escalationOffice',
    'publicNoticeStandard',
    'provenance',
  ],
  project: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'locationId',
    'serviceId',
    'title',
    'category',
    'logicalSeriesId',
    'scopeSummary',
    'contractorName',
    'contractorRegId',
    'approvedBudgetInr',
    'plannedStartDate',
    'plannedCompletionDate',
    'lifecycleStatus',
    'recordVersion',
    'provenance',
  ],
  location: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'estateName',
    'housingBlock',
    'wardName',
    'city',
    'state',
    'facilityScope',
    'commonAreas',
    'provenance',
  ],
  document: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'projectId',
    'locationId',
    'logicalSeriesId',
    'documentKind',
    'referenceNumber',
    'title',
    'summary',
    'documentVersion',
    'effectiveDate',
    'isCurrent',
    'provenance',
  ],
  status: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'targetEntityId',
    'targetEntityType',
    'lifecycleStatus',
    'healthState',
    'isOfficialFinding',
    'statusNote',
    'asOfDate',
    'provenance',
  ],
});

/**
 * Keys forbidden anywhere inside public facility records to enforce privacy boundaries
 * (no resident identities, no private unit details) and prevent unauthorized file uploads
 * or credential leakage.
 */
export const FORBIDDEN_PRIVACY_KEYS = Object.freeze([
  'residentName',
  'tenantName',
  'allotteeName',
  'ownerName',
  'occupantName',
  'flatNumber',
  'unitNumber',
  'apartmentNumber',
  'doorNumber',
  'roomNumber',
  'houseNumber',
  'unitId',
  'aadhaar',
  'pan',
  'phone',
  'mobile',
  'email',
  'password',
  'otp',
  'token',
  'secret',
  'apiKey',
  'privateKey',
  'fileUpload',
  'attachmentData',
  'base64Payload',
]);

/**
 * Keys forbidden because this tool must never issue official accreditation,
 * compliance certification, legal determinations, or inferred compliance grades.
 */
export const FORBIDDEN_CERTIFICATION_KEYS = Object.freeze([
  'accreditationStatus',
  'complianceScore',
  'complianceGrade',
  'complianceRating',
  'certifiedCompliant',
  'legalDecision',
  'verdict',
  'govtTransactionId',
  'autoDisbursement',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;
const SEMVER_RE = /^v?\d+\.\d+\.\d+$/;
const OFFICIAL_HOST_RE = /\.(gov|nic)\.in$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_RE.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value.trim());
}

export function isOfficialGovernmentUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    return OFFICIAL_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function normalizeVersion(version) {
  if (typeof version !== 'string') return '';
  return version.trim().replace(/^v/i, '');
}

/**
 * Compares two semantic version strings (returns -1, 0, or 1).
 */
export function compareSchemaVersions(versionA, versionB) {
  const a = normalizeVersion(versionA).split('.').map(Number);
  const b = normalizeVersion(versionB).split('.').map(Number);
  if (a.length !== 3 || b.length !== 3 || a.some(Number.isNaN) || b.some(Number.isNaN)) {
    return 0;
  }
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

function collectMatchingKeys(value, blockedSet, path = '', hits = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectMatchingKeys(item, blockedSet, `${path}[${index}]`, hits));
    return hits;
  }
  if (!value || typeof value !== 'object') return hits;

  for (const [key, nested] of Object.entries(value)) {
    const normalized = key.toLowerCase();
    const currentPath = path ? `${path}.${key}` : key;
    if (blockedSet.has(normalized)) {
      hits.push(currentPath);
    }
    collectMatchingKeys(nested, blockedSet, currentPath, hits);
  }
  return hits;
}

const PRIVACY_KEY_SET = new Set(FORBIDDEN_PRIVACY_KEYS.map((k) => k.toLowerCase()));
const CERTIFICATION_KEY_SET = new Set(FORBIDDEN_CERTIFICATION_KEYS.map((k) => k.toLowerCase()));

export function findForbiddenPrivacyKeys(record) {
  return collectMatchingKeys(record, PRIVACY_KEY_SET);
}

export function findForbiddenCertificationKeys(record) {
  return collectMatchingKeys(record, CERTIFICATION_KEY_SET);
}

/**
 * Ensures reported defects (public_submission) can never be marked as verified official findings.
 */
export function assertPublicSubmissionBoundary(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return ['Record must be an object.'];
  }
  if (record.dataLayer === 'public_submission') {
    if (record.isOfficialFinding === true) {
      errors.push('Public submissions cannot be marked with isOfficialFinding: true.');
    }
    if (record.verifiedFinding === true) {
      errors.push('Public submissions cannot be treated as verified findings.');
    }
  }
  return errors;
}

/**
 * Migrates legacy v0.9.0 records forward to SCHEMA_VERSION (1.0.0) without mutating the input.
 * Preserves legacy origin metadata so version upgrades remain auditable.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    return { ok: false, error: 'Record must be a plain object.', record: null, migrated: false };
  }
  const sourceVersion = normalizeVersion(record.schemaVersion || '');
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(sourceVersion)) {
    return {
      ok: false,
      error: `Unsupported schemaVersion "${record.schemaVersion || 'missing'}". Supported: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}.`,
      record: null,
      migrated: false,
    };
  }
  if (sourceVersion === SCHEMA_VERSION) {
    return { ok: true, error: null, record: structuredCloneSafe(record), migrated: false };
  }

  const migrated = structuredCloneSafe(record);
  const prov = migrated.provenance && typeof migrated.provenance === 'object' ? migrated.provenance : {};

  if (sourceVersion === '0.9.0') {
    migrated.provenance = {
      sourceName: prov.sourceName || migrated.sourceName || '',
      sourceUrl: prov.sourceUrl || migrated.sourceUrl || '',
      publishedAt: prov.publishedAt || migrated.publishedAt || '',
      retrievedAt: prov.retrievedAt || migrated.retrievedAt || prov.publishedAt || '',
      reviewedAt: prov.reviewedAt || migrated.reviewedAt || '',
      documentVersion: prov.documentVersion || migrated.documentVersion || '1.0.0',
      availability: prov.availability || 'available',
      verificationNote: prov.verificationNote || 'Migrated from schema v0.9.0 to v1.0.0',
    };
    if (!migrated.dataLayer) {
      migrated.dataLayer = 'official';
    }
    if (migrated.entityType === 'location' && !migrated.facilityScope) {
      migrated.facilityScope = 'public_common_area';
    }
    if (migrated.entityType === 'project' && !migrated.recordVersion) {
      migrated.recordVersion = migrated.provenance.documentVersion || '1.0.0';
    }
    if (migrated.entityType === 'status' && typeof migrated.isOfficialFinding !== 'boolean') {
      migrated.isOfficialFinding = migrated.dataLayer === 'official';
    }
    migrated.schemaVersion = SCHEMA_VERSION;
    migrated.migratedFromVersion = sourceVersion;
  }

  return { ok: true, error: null, record: migrated, migrated: true };
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Computes field-level differences between two record versions.
 */
export function diffRecordVersions(previousRecord, nextRecord, ignoreKeys = ['provenance']) {
  const prev = previousRecord && typeof previousRecord === 'object' ? previousRecord : {};
  const next = nextRecord && typeof nextRecord === 'object' ? nextRecord : {};
  const ignored = new Set(ignoreKeys);
  const keys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)])).sort();
  const changes = [];

  for (const key of keys) {
    if (ignored.has(key)) continue;
    const beforeVal = prev[key];
    const afterVal = next[key];
    if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
      changes.push({
        field: key,
        before: beforeVal === undefined ? null : beforeVal,
        after: afterVal === undefined ? null : afterVal,
        changeType:
          beforeVal === undefined ? 'added' : afterVal === undefined ? 'removed' : 'modified',
      });
    }
  }

  if (!ignored.has('provenance')) {
    return changes;
  }

  const prevProv = prev.provenance || {};
  const nextProv = next.provenance || {};
  const provKeys = Array.from(new Set([...Object.keys(prevProv), ...Object.keys(nextProv)])).sort();
  for (const key of provKeys) {
    if (JSON.stringify(prevProv[key]) !== JSON.stringify(nextProv[key])) {
      changes.push({
        field: `provenance.${key}`,
        before: prevProv[key] ?? null,
        after: nextProv[key] ?? null,
        changeType:
          prevProv[key] === undefined
            ? 'added'
            : nextProv[key] === undefined
              ? 'removed'
              : 'modified',
      });
    }
  }

  return changes;
}

/**
 * Validates provenance block on a record.
 */
export function validateProvenance(provenance, dataLayer = 'official') {
  const errors = [];
  const warnings = [];

  if (!provenance || typeof provenance !== 'object') {
    errors.push('Missing provenance object.');
    return { valid: false, errors, warnings };
  }

  for (const field of PROVENANCE_REQUIRED_FIELDS) {
    const val = provenance[field];
    if (typeof val !== 'string' || !val.trim()) {
      errors.push(`provenance.${field} is required.`);
    }
  }

  if (provenance.publishedAt && !isValidIsoDate(provenance.publishedAt) && !isValidIsoTimestamp(provenance.publishedAt)) {
    errors.push(`provenance.publishedAt must be a valid ISO date or timestamp.`);
  }
  if (provenance.retrievedAt && !isValidIsoTimestamp(provenance.retrievedAt)) {
    errors.push(`provenance.retrievedAt must be a valid ISO timestamp.`);
  }
  if (provenance.reviewedAt && !isValidIsoDate(provenance.reviewedAt) && !isValidIsoTimestamp(provenance.reviewedAt)) {
    errors.push(`provenance.reviewedAt must be a valid ISO date or timestamp.`);
  }
  if (provenance.documentVersion && !isValidSemver(provenance.documentVersion)) {
    errors.push(`provenance.documentVersion must be a semantic version (e.g. 1.0.0).`);
  }

  if (provenance.publishedAt && provenance.retrievedAt) {
    const pubMs = Date.parse(provenance.publishedAt);
    const retMs = Date.parse(provenance.retrievedAt);
    if (!Number.isNaN(pubMs) && !Number.isNaN(retMs) && retMs < pubMs) {
      errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
    }
  }

  if (dataLayer === 'official' && provenance.sourceUrl) {
    if (!isOfficialGovernmentUrl(provenance.sourceUrl)) {
      errors.push('Official records must cite an HTTPS .gov.in or .nic.in provenance.sourceUrl.');
    }
  }

  if (provenance.availability === 'unavailable') {
    warnings.push('Source document was unavailable at last retrieval; showing last preserved snapshot.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validates a single entity record against the versioned schema contract.
 */
export function validateEntityRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings };
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType "${record.entityType}". Expected one of: ${ENTITY_TYPES.join(', ')}.`);
  }

  if (!SUPPORTED_SCHEMA_VERSIONS.includes(normalizeVersion(record.schemaVersion || ''))) {
    errors.push(`Unsupported schemaVersion "${record.schemaVersion}".`);
  }

  if (!DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${record.dataLayer}". Expected one of: ${DATA_LAYERS.join(', ')}.`);
  }

  const required =
    record.dataLayer === 'public_submission'
      ? ['id', 'entityType', 'schemaVersion', 'dataLayer', 'summary', 'housingBlock']
      : ENTITY_REQUIRED_FIELDS[record.entityType] || [];
  for (const field of required) {
    const value = record[field];
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
      errors.push(`Missing required field "${field}" for entity "${record.entityType}".`);
    }
  }

  const privacyHits = findForbiddenPrivacyKeys(record);
  if (privacyHits.length > 0) {
    errors.push(
      `Privacy boundary violation: forbidden personal/private-unit field(s): ${privacyHits.join(', ')}.`
    );
  }

  const certHits = findForbiddenCertificationKeys(record);
  if (certHits.length > 0) {
    errors.push(
      `Out-of-scope field(s) rejected (no accreditation/compliance certification/legal decision): ${certHits.join(', ')}.`
    );
  }

  errors.push(...assertPublicSubmissionBoundary(record));

  if (record.entityType === 'authority' && record.officialPortalUrl) {
    if (!isOfficialGovernmentUrl(record.officialPortalUrl)) {
      errors.push('authority.officialPortalUrl must be an HTTPS .gov.in or .nic.in URL.');
    }
  }

  if (record.entityType === 'location') {
    if (record.facilityScope !== 'public_common_area') {
      errors.push('location.facilityScope must be "public_common_area". Private unit locations are excluded.');
    }
    if (!Array.isArray(record.commonAreas) || record.commonAreas.length === 0) {
      errors.push('location.commonAreas must be a non-empty array of public common-area labels.');
    }
  }

  if (record.entityType === 'project') {
    if (typeof record.approvedBudgetInr !== 'number' || Number.isNaN(record.approvedBudgetInr) || record.approvedBudgetInr < 0) {
      errors.push('project.approvedBudgetInr must be a non-negative number.');
    }
    if (record.plannedStartDate && !isValidIsoDate(record.plannedStartDate)) {
      errors.push('project.plannedStartDate must be a valid YYYY-MM-DD date.');
    }
    if (record.plannedCompletionDate && !isValidIsoDate(record.plannedCompletionDate)) {
      errors.push('project.plannedCompletionDate must be a valid YYYY-MM-DD date.');
    }
    if (
      record.plannedStartDate &&
      record.plannedCompletionDate &&
      isValidIsoDate(record.plannedStartDate) &&
      isValidIsoDate(record.plannedCompletionDate) &&
      record.plannedCompletionDate < record.plannedStartDate
    ) {
      errors.push('project.plannedCompletionDate cannot precede project.plannedStartDate.');
    }
    if (record.category && !COMMON_AREA_CATEGORIES.includes(record.category)) {
      errors.push(`Invalid project.category "${record.category}".`);
    }
    if (record.lifecycleStatus && !LIFECYCLE_STATUSES.includes(record.lifecycleStatus)) {
      errors.push(`Invalid project.lifecycleStatus "${record.lifecycleStatus}".`);
    }
    if (record.recordVersion && !isValidSemver(record.recordVersion)) {
      errors.push('project.recordVersion must be a semantic version (e.g. 1.0.0).');
    }
  }

  if (record.entityType === 'document') {
    if (record.documentKind && !DOCUMENT_KINDS.includes(record.documentKind)) {
      errors.push(`Invalid document.documentKind "${record.documentKind}".`);
    }
    if (record.documentVersion && !isValidSemver(record.documentVersion)) {
      errors.push('document.documentVersion must be a semantic version (e.g. 1.0.0).');
    }
    if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
      errors.push('document.effectiveDate must be a valid YYYY-MM-DD date.');
    }
  }

  if (record.entityType === 'status') {
    if (record.healthState && !HEALTH_STATES.includes(record.healthState)) {
      errors.push(`Invalid status.healthState "${record.healthState}".`);
    }
    if (record.lifecycleStatus && !LIFECYCLE_STATUSES.includes(record.lifecycleStatus)) {
      errors.push(`Invalid status.lifecycleStatus "${record.lifecycleStatus}".`);
    }
    if (record.asOfDate && !isValidIsoDate(record.asOfDate)) {
      errors.push('status.asOfDate must be a valid YYYY-MM-DD date.');
    }
  }

  if (record.dataLayer === 'official' || record.dataLayer === 'derived') {
    const provCheck = validateProvenance(record.provenance, record.dataLayer);
    errors.push(...provCheck.errors);
    warnings.push(...provCheck.warnings);
  } else if (record.provenance) {
    // Public submissions store retrieval/submission metadata without requiring .gov.in URL
    if (!record.provenance.retrievedAt || !isValidIsoTimestamp(record.provenance.retrievedAt)) {
      errors.push('public_submission requires a valid provenance.retrievedAt timestamp.');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

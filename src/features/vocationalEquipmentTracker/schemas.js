/**
 * @file schemas.js
 * @description Versioned schemas (v1.0.0) for the Public Government Vocational Training
 * Equipment Procurement and Commissioning Tracker (#5644).
 *
 * Covers the six required entities:
 *   authority, service, project, location, document, status
 *
 * Guarantees:
 *   - Clear separation between official, derived, and public_submission layers
 *   - Explicit separation between procurementStatus and operationalStatus
 *   - Provenance metadata (sourceName, sourceUrl, publishedAt, retrievedAt, reviewedAt, documentVersion)
 *   - Forward schema migration (0.9.0 -> 1.0.0) and field-level version diffing
 *   - Zero learner personal data and zero accreditation / compliance certification claims
 */

export const CURRENT_SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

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

export const DATA_LAYER_LABELS = Object.freeze({
  official: 'Official Source',
  derived: 'Derived Analysis',
  public_submission: 'Public Submission (Unverified)',
});

/**
 * Distinct procurement lifecycle states.
 * Procurement progress never implies equipment is operational for learner use.
 */
export const PROCUREMENT_STATUSES = Object.freeze([
  'announced',
  'tendered',
  'awarded',
  'delivered',
  'amended',
  'cancelled',
]);

export const PROCUREMENT_STATUS_LABELS = Object.freeze({
  announced: 'Announced',
  tendered: 'Tender Issued',
  awarded: 'Contract Awarded',
  delivered: 'Delivered to Site',
  amended: 'Award Amended',
  cancelled: 'Cancelled',
});

/**
 * Distinct operational / lab-readiness lifecycle states backed by installation,
 * commissioning, maintenance, or course-lab availability notices.
 */
export const OPERATIONAL_STATUSES = Object.freeze([
  'not_installed',
  'installation_pending_cert',
  'installed_not_commissioned',
  'commissioned_available',
  'partially_available',
  'temporarily_unavailable',
  'decommissioned',
  'unverified',
]);

export const OPERATIONAL_STATUS_LABELS = Object.freeze({
  not_installed: 'Not Installed',
  installation_pending_cert: 'Installed (Certificate Pending)',
  installed_not_commissioned: 'Installed (Not Commissioned)',
  commissioned_available: 'Commissioned & Lab Available',
  partially_available: 'Partially Available',
  temporarily_unavailable: 'Temporarily Unavailable (Maintenance/Hold)',
  decommissioned: 'Decommissioned',
  unverified: 'Availability Unverified',
});

export const DOCUMENT_TYPES = Object.freeze([
  'procurement_award',
  'delivery_record',
  'installation_certificate',
  'commissioning_record',
  'maintenance_schedule',
  'lab_availability_notice',
  'amendment',
  'corrigendum',
]);

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  procurement_award: 'Procurement Award',
  delivery_record: 'Delivery Record',
  installation_certificate: 'Installation Certificate',
  commissioning_record: 'Commissioning Record',
  maintenance_schedule: 'Maintenance / AMC Schedule',
  lab_availability_notice: 'Course-Lab Availability Notice',
  amendment: 'Contract Amendment',
  corrigendum: 'Official Corrigendum',
});

export const SOURCE_HEALTH_STATES = Object.freeze([
  'healthy',
  'review_warning',
  'stale',
  'conflicting',
  'unavailable',
  'missing_provenance',
]);

export const SOURCE_HEALTH_LABELS = Object.freeze({
  healthy: 'Healthy',
  review_warning: 'Review Warning',
  stale: 'Stale',
  conflicting: 'Conflicting Sources',
  unavailable: 'Source Unavailable',
  missing_provenance: 'Missing Provenance',
});

export const CORRECTION_STATES = Object.freeze([
  'queued',
  'under_review',
  'needs_evidence',
  'verified_for_draft',
  'published_overlay',
  'rejected',
]);

export const CORRECTION_STATE_LABELS = Object.freeze({
  queued: 'Queued',
  under_review: 'Under Review',
  needs_evidence: 'Needs Evidence',
  verified_for_draft: 'Verified for Draft',
  published_overlay: 'Published Overlay',
  rejected: 'Rejected',
});

/**
 * Required fields for each of the 6 versioned entities in v1.0.0.
 */
export const ENTITY_REQUIRED_FIELDS = Object.freeze({
  authority: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'name',
    'jurisdiction',
    'portalUrl',
    'grievanceChannel',
    'provenance',
  ],
  service: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'title',
    'tradeCluster',
    'noticeStandard',
    'escalationOffice',
    'provenance',
  ],
  project: [
    'id',
    'logicalSeriesId',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'serviceId',
    'locationId',
    'title',
    'trade',
    'equipmentSummary',
    'sanctionedQuantity',
    'awardValueInr',
    'vendorName',
    'procurementStatus',
    'operationalStatus',
    'provenance',
  ],
  location: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'authorityId',
    'centreName',
    'labName',
    'state',
    'district',
    'facilityScope',
    'workstationCapacity',
    'provenance',
  ],
  document: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'projectId',
    'logicalSeriesId',
    'documentType',
    'title',
    'referenceNumber',
    'summary',
    'sourceAvailability',
    'provenance',
  ],
  status: [
    'id',
    'entityType',
    'schemaVersion',
    'dataLayer',
    'projectId',
    'logicalSeriesId',
    'procurementStatus',
    'operationalStatus',
    'sourceHealth',
    'availabilityBasis',
    'supportingDocumentIds',
    'isOfficialFinding',
    'provenance',
  ],
});

export const PROVENANCE_REQUIRED_FIELDS = Object.freeze([
  'sourceName',
  'sourceUrl',
  'publishedAt',
  'retrievedAt',
  'reviewedAt',
  'documentVersion',
]);

/**
 * Keys that would imply out-of-scope accreditation, compliance certification,
 * legal adjudication, or automatic government transactions.
 */
export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'accreditationStatus',
  'isAccredited',
  'complianceCertificateId',
  'complianceCertification',
  'complianceScore',
  'legalDecision',
  'courtOrderDetermination',
  'autoTransactionId',
  'disbursementExecuted',
  'learnerCertificationIssued',
]);

/**
 * Keys that would introduce learner personal data into the public tracker.
 */
export const FORBIDDEN_LEARNER_PII_KEYS = Object.freeze([
  'learnerName',
  'studentName',
  'traineeName',
  'rollNumber',
  'enrollmentNumber',
  'traineeId',
  'aadhaar',
  'aadhaarNumber',
  'panNumber',
  'phone',
  'mobile',
  'email',
  'dateOfBirth',
  'homeAddress',
  'guardianName',
  'attendanceRecords',
  'assessmentMarks',
]);

export const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/;

/**
 * Detects whether a record carries forbidden out-of-scope keys implying
 * accreditation, compliance certification, legal decisions, or auto transactions.
 */
export function findOutOfScopeKeys(record) {
  if (!record || typeof record !== 'object') return [];
  return FORBIDDEN_OUT_OF_SCOPE_KEYS.filter(
    (key) => Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined && record[key] !== null
  );
}

/**
 * Detects whether a record contains forbidden learner PII keys.
 */
export function findForbiddenLearnerPiiKeys(record) {
  if (!record || typeof record !== 'object') return [];
  return FORBIDDEN_LEARNER_PII_KEYS.filter(
    (key) => Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined && record[key] !== null
  );
}

/**
 * Forward-migrates a legacy 0.9.0 record into the canonical 1.0.0 schema while
 * preserving the original version in `migratedFromVersion`.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new TypeError('Record must be a non-null object.');
  }
  const version = record.schemaVersion;
  if (version === CURRENT_SCHEMA_VERSION) {
    return { ...record };
  }
  if (!SUPPORTED_LEGACY_VERSIONS.includes(version)) {
    throw new Error(`Unsupported schemaVersion "${String(version)}". Expected ${CURRENT_SCHEMA_VERSION} or ${SUPPORTED_LEGACY_VERSIONS.join(', ')}.`);
  }

  const legacyProv = record.provenance || {
    sourceName: record.sourceTitle || record.source || 'Legacy Source',
    sourceUrl: record.sourceLink || record.url || '',
    publishedAt: record.publishedDate || record.publishedAt || '',
    retrievedAt: record.fetchedAt || record.retrievedAt || '',
    reviewedAt: record.verifiedDate || record.reviewedAt || '',
    documentVersion: record.docVersion || record.documentVersion || '1.0.0',
  };

  const base = {
    ...record,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    migratedFromVersion: version,
    dataLayer: record.dataLayer || (record.isPublicSubmission ? 'public_submission' : 'official'),
    provenance: {
      sourceName: legacyProv.sourceName || '',
      sourceUrl: legacyProv.sourceUrl || '',
      publishedAt: legacyProv.publishedAt || '',
      retrievedAt: legacyProv.retrievedAt || '',
      reviewedAt: legacyProv.reviewedAt || '',
      documentVersion: legacyProv.documentVersion || '1.0.0',
    },
  };

  // Strip renamed legacy keys so migrated objects stay normalized.
  delete base.sourceTitle;
  delete base.sourceLink;
  delete base.publishedDate;
  delete base.fetchedAt;
  delete base.verifiedDate;
  delete base.docVersion;
  delete base.isPublicSubmission;

  if (base.entityType === 'project') {
    const legacyStatus = base.status || base.procurementStatus || 'announced';
    base.logicalSeriesId = base.logicalSeriesId || base.seriesId || base.id;
    base.procurementStatus = base.procurementStatus || (PROCUREMENT_STATUSES.includes(legacyStatus) ? legacyStatus : 'awarded');
    base.operationalStatus = base.operationalStatus || 'unverified';
    base.sanctionedQuantity = Number.isFinite(base.sanctionedQuantity) ? base.sanctionedQuantity : Number(base.quantity || 0);
    base.awardValueInr = Number.isFinite(base.awardValueInr) ? base.awardValueInr : Number(base.contractValue || 0);
    delete base.seriesId;
    delete base.status;
    delete base.quantity;
    delete base.contractValue;
  }

  if (base.entityType === 'location') {
    base.facilityScope = base.facilityScope || 'public_training_lab';
    base.workstationCapacity = Number.isFinite(base.workstationCapacity) ? base.workstationCapacity : Number(base.capacity || 0);
    delete base.capacity;
  }

  if (base.entityType === 'document') {
    base.logicalSeriesId = base.logicalSeriesId || base.projectId || base.id;
    base.sourceAvailability = base.sourceAvailability || 'available';
  }

  if (base.entityType === 'status') {
    base.logicalSeriesId = base.logicalSeriesId || base.projectId || base.id;
    base.procurementStatus = base.procurementStatus || 'announced';
    base.operationalStatus = base.operationalStatus || 'unverified';
    base.sourceHealth = base.sourceHealth || 'missing_provenance';
    base.supportingDocumentIds = Array.isArray(base.supportingDocumentIds) ? base.supportingDocumentIds : [];
    base.isOfficialFinding = base.dataLayer === 'official' ? Boolean(base.isOfficialFinding) : false;
  }

  return base;
}

/**
 * Computes field-level changes between two versions of the same logical record,
 * including nested `provenance.*` fields.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  if (!previousRecord || !nextRecord || typeof previousRecord !== 'object' || typeof nextRecord !== 'object') {
    return [];
  }

  const ignored = new Set(['provenance', 'migratedFromVersion']);
  const keys = new Set([
    ...Object.keys(previousRecord),
    ...Object.keys(nextRecord),
  ]);
  const changes = [];

  for (const key of keys) {
    if (ignored.has(key)) continue;
    const before = previousRecord[key];
    const after = nextRecord[key];
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes.push({ field: key, before: before ?? null, after: after ?? null });
    }
  }

  const prevProv = previousRecord.provenance || {};
  const nextProv = nextRecord.provenance || {};
  const provKeys = new Set([...Object.keys(prevProv), ...Object.keys(nextProv)]);
  for (const pk of provKeys) {
    if (JSON.stringify(prevProv[pk]) !== JSON.stringify(nextProv[pk])) {
      changes.push({
        field: `provenance.${pk}`,
        before: prevProv[pk] ?? null,
        after: nextProv[pk] ?? null,
      });
    }
  }

  return changes.sort((a, b) => a.field.localeCompare(b.field));
}

/**
 * Checks whether a URL is a valid HTTPS official government domain
 * (.gov.in or .nic.in).
 */
export function isOfficialGovernmentUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host === 'gov.in' || host.endsWith('.nic.in') || host === 'nic.in';
  } catch {
    return false;
  }
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value.trim())) return false;
  const date = new Date(value.trim());
  return !Number.isNaN(date.getTime());
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_REGEX.test(value.trim());
}

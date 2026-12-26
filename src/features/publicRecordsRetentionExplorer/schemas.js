/**
 * Normalized data schemas, jurisdiction boundary rules, provenance metadata,
 * version migration helpers, and out-of-scope / PII guards for the
 * Public Government Records Retention Schedule and Destruction Notice
 * Transparency Explorer (#5597).
 *
 * Out of scope: No automatic government submissions, legal determinations,
 * or claims of official endorsement.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
});

export const DATA_LAYER_LABELS = Object.freeze({
  official: 'Official Record',
  derived: 'Derived Comparison / Health Signal',
  community: 'Community Submission (Unverified)',
});

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'jurisdiction',
  'record_class',
  'retention_schedule',
  'authority_order',
  'archival_transfer_rule',
  'destruction_notice',
  'document',
]);

export const JURISDICTION_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'department_unit',
]);

export const SCHEDULE_STATUSES = Object.freeze(['known', 'unknown']);

/**
 * Proposed disposal (pending/open to appraisal or objection) and completed
 * disposal (executed destruction certificate) are strictly separated.
 */
export const DISPOSAL_STAGES = Object.freeze([
  'none',
  'proposed',
  'stayed',
  'completed',
  'transferred_to_archives',
  'unknown',
]);

export const DISPOSAL_STAGE_LABELS = Object.freeze({
  none: 'No Destruction Notice Published',
  proposed: 'Proposed Disposal Notice (Not Yet Destroyed)',
  stayed: 'Disposal Stayed / Suspended Pending Review',
  completed: 'Completed Disposal (Destroyed / Weeded Out)',
  transferred_to_archives: 'Transferred to Public Archives',
  unknown: 'Unknown Disposal Status',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_provenance',
]);

export const HEALTH_STATUSES = Object.freeze({
  MISSING_PROVENANCE: 'missing_provenance',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  STALE: 'stale',
  REVIEW_DUE_SOON: 'review_due_soon',
  HEALTHY: 'healthy',
});

export const HEALTH_STATUS_LABELS = Object.freeze({
  missing_provenance: 'Unknown / Missing Schedule or Provenance',
  conflicting: 'Conflicting Official Schedules',
  unavailable: 'Source Unavailable',
  stale: 'Stale — Verification Needed',
  review_due_soon: 'Review Due Soon',
  healthy: 'Verified / Current',
});

export const SENSITIVITY_TIERS = Object.freeze([
  'public_non_personal',
  'redacted_metadata_only',
  'restricted_personal',
]);

export const REVIEW_STATUSES = Object.freeze([
  'queued',
  'under_review',
  'needs_evidence',
  'escalated_conflict',
  'referred_to_authority',
  'verified_for_update',
  'rejected',
  'resolved',
]);

export const REVIEW_ISSUE_TYPES = Object.freeze([
  'schedule_conflict',
  'stale_verification',
  'missing_schedule',
  'unavailable_source',
  'disposal_stage_discrepancy',
  'jurisdiction_boundary_question',
  'sensitive_data_hold',
]);

export const OFFICIAL_GOVERNMENT_DOMAIN_PATTERN = /\.(gov\.in|nic\.in|gov|nic)$/i;
export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;
export const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

/**
 * Forbidden keys to protect personal and sensitive citizen/staff data by default.
 */
export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'aadhaar_number',
  'pan',
  'panNumber',
  'pan_number',
  'passportNumber',
  'passport_number',
  'voterId',
  'voter_id',
  'citizenName',
  'citizen_name',
  'applicantName',
  'applicant_name',
  'patientName',
  'patient_name',
  'taxpayerName',
  'taxpayer_name',
  'studentName',
  'student_name',
  'complainantName',
  'complainant_name',
  'phone',
  'phoneNumber',
  'phone_number',
  'mobile',
  'mobileNumber',
  'email',
  'emailAddress',
  'homeAddress',
  'home_address',
  'bankAccount',
  'bank_account',
  'ifsc',
  'upiId',
  'upi_id',
  'medicalDiagnosis',
  'medical_diagnosis',
  'biometricHash',
]);

/**
 * Forbidden keys and phrases enforcing out-of-scope guarantees:
 * no automatic government submissions, legal determinations, or official endorsement.
 */
export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'officialEndorsement',
  'isOfficiallyEndorsed',
  'legalDetermination',
  'bindingLegalRuling',
  'legallyBindingVerdict',
  'autoSubmittedToGovernment',
  'governmentSubmissionReceipt',
  'automaticGovernmentFiling',
  'certifiedCompliant',
  'rtiFilingStatus',
]);

export const FORBIDDEN_OUT_OF_SCOPE_PHRASES = Object.freeze([
  /\bofficially\s+endorsed\s+by\s+(?:the\s+)?government\b/i,
  /\blegally\s+binding\s+(?:determination|ruling|verdict)\b/i,
  /\bautomatically\s+submitted\s+to\s+(?:the\s+)?(?:government|department|archives)\b/i,
  /\bcertified\s+legal\s+clearance\b/i,
]);

export const ALL_FORBIDDEN_KEYS = Object.freeze([
  ...FORBIDDEN_PII_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS,
]);

const FORBIDDEN_KEY_SET = new Set(ALL_FORBIDDEN_KEYS.map((key) => key.toLowerCase()));

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isOfficialGovernmentUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      Boolean(parsed.hostname) &&
      OFFICIAL_GOVERNMENT_DOMAIN_PATTERN.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_PATTERN.test(value.trim());
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return 0;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function isValidIsoDateTime(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  if (!ISO_DATETIME_PATTERN.test(trimmed)) return false;
  const normalized = ISO_DATE_PATTERN.test(trimmed) ? `${trimmed}T00:00:00.000Z` : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return false;
  if (ISO_DATE_PATTERN.test(trimmed)) {
    return parsed.toISOString().slice(0, 10) === trimmed;
  }
  return true;
}

export function parseTimestampMs(value) {
  if (!isValidIsoDateTime(value)) return NaN;
  const trimmed = value.trim();
  const normalized = ISO_DATE_PATTERN.test(trimmed) ? `${trimmed}T00:00:00.000Z` : trimmed;
  return Date.parse(normalized);
}

export function slugifySegment(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Deterministic jurisdiction hierarchy key:
 * level / stateCode / district / bodyOrUnit
 */
export function buildJurisdictionKey({ level = 'state', stateCode = 'in', district = '', unit = '' }) {
  const safeLevel = slugifySegment(level);
  const safeState = slugifySegment(stateCode);
  const parts = [safeLevel === 'central' ? 'in-central' : safeState, slugifySegment(district), slugifySegment(unit)]
    .filter(Boolean);
  return parts.join('/');
}

/**
 * Create a standardized provenance metadata block.
 */
export function createProvenance({
  sourceName,
  sourceUrl,
  publishedAt,
  retrievedAt,
  lastVerifiedDate,
  documentVersion = '1.0.0',
  checksum = null,
  checksumUnavailableReason = null,
  retrievalStatus = 'verified',
  unavailableReason = null,
  supersededBy = null,
}) {
  return {
    sourceName: sourceName || '',
    sourceUrl: sourceUrl || '',
    publishedAt: publishedAt || '',
    retrievedAt: retrievedAt || '',
    lastVerifiedDate: lastVerifiedDate || '',
    documentVersion,
    checksum,
    checksumUnavailableReason,
    retrievalStatus,
    unavailableReason,
    supersededBy,
  };
}

/**
 * Recursively scan an object for forbidden PII or out-of-scope keys.
 */
export function findForbiddenKeys(obj, prefix = '') {
  const hits = [];
  if (!obj || typeof obj !== 'object') return hits;
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, `${prefix}[${index}]`));
    });
    return hits;
  }
  Object.entries(obj).forEach(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      hits.push(path);
    }
    if (value && typeof value === 'object') {
      hits.push(...findForbiddenKeys(value, path));
    }
  });
  return hits;
}

export function findForbiddenOutOfScopePhrases(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  return FORBIDDEN_OUT_OF_SCOPE_PHRASES.filter((pattern) => pattern.test(text)).map(
    (pattern) => pattern.source
  );
}

/**
 * Check whether an official retention schedule or order governs a target
 * jurisdiction without silently crossing state/municipal boundaries.
 * Central rules only apply to state/district/municipal targets when an
 * explicit adoptionOrderId is declared on the target jurisdiction.
 */
export function isScheduleApplicableToJurisdiction(schedule, targetJurisdiction) {
  if (!schedule || !targetJurisdiction) return { applicable: false, reason: 'missing_context' };
  if (schedule.jurisdictionId === targetJurisdiction.id) {
    return { applicable: true, reason: 'exact_jurisdiction_match' };
  }
  const allowedTargets = Array.isArray(schedule.applicableJurisdictionIds)
    ? schedule.applicableJurisdictionIds
    : [];
  if (allowedTargets.includes(targetJurisdiction.id)) {
    return { applicable: true, reason: 'explicit_multi_jurisdiction_scope' };
  }
  const adoptedIds = Array.isArray(targetJurisdiction.adoptedScheduleIds)
    ? targetJurisdiction.adoptedScheduleIds
    : [];
  if (adoptedIds.includes(schedule.id)) {
    return { applicable: true, reason: 'explicit_adoption_order' };
  }
  if (
    targetJurisdiction.parentJurisdictionId &&
    schedule.jurisdictionId === targetJurisdiction.parentJurisdictionId &&
    schedule.inheritsToChildUnits === true
  ) {
    return { applicable: true, reason: 'parent_department_inheritance' };
  }
  return {
    applicable: false,
    reason: 'jurisdiction_boundary_mismatch',
  };
}

/**
 * Upgrade legacy v0.9.0 records into normalized v1.0.0 shape without guessing
 * missing schedules or conflating proposed vs completed destruction notices.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Cannot migrate null or non-object record.');
  }
  if (record.schemaVersion === SCHEMA_VERSION) {
    return record;
  }
  if (record.schemaVersion !== '0.9.0') {
    throw new Error(`Unsupported legacy schemaVersion: ${String(record.schemaVersion)}`);
  }

  const provenance =
    record.provenance && typeof record.provenance === 'object'
      ? {
          ...record.provenance,
          lastVerifiedDate:
            record.provenance.lastVerifiedDate || record.provenance.reviewedAt || '',
        }
      : createProvenance({
          sourceName: record.sourceName || 'Legacy Migrated Record',
          sourceUrl: record.sourceUrl || '',
          publishedAt: record.publishedAt || '',
          retrievedAt: record.retrievedAt || '',
          lastVerifiedDate: record.lastVerifiedDate || record.reviewedAt || '',
          documentVersion: record.version || '1.0.0',
          retrievalStatus: record.retrievalStatus || 'verified',
        });

  const dataLayer =
    record.dataLayer ||
    (record.layer === 'public_submission' ? DATA_LAYERS.COMMUNITY : record.layer) ||
    DATA_LAYERS.OFFICIAL;

  const migrated = {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: '0.9.0',
    dataLayer,
    provenance,
  };

  if (record.entityType === 'destruction_notice') {
    const legacyStage = String(record.disposalStatus || record.disposalStage || '').toLowerCase();
    let disposalStage = 'unknown';
    if (legacyStage === 'proposed' || legacyStage === 'scheduled' || legacyStage === 'pending') {
      disposalStage = 'proposed';
    } else if (legacyStage === 'destroyed' || legacyStage === 'completed' || legacyStage === 'executed') {
      disposalStage = 'completed';
    } else if (legacyStage === 'stayed' || legacyStage === 'suspended') {
      disposalStage = 'stayed';
    } else if (legacyStage === 'transferred' || legacyStage === 'transferred_to_archives') {
      disposalStage = 'transferred_to_archives';
    }
    migrated.disposalStage = disposalStage;
    delete migrated.disposalStatus;
  }

  if (record.entityType === 'retention_schedule' && !migrated.scheduleStatus) {
    migrated.scheduleStatus =
      migrated.retentionYears !== undefined && migrated.retentionYears !== null
        ? 'known'
        : 'unknown';
  }

  return migrated;
}

/**
 * Compute deterministic field-level differences between two record versions.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  if (!previousRecord || !nextRecord) return [];
  const changes = [];
  const keys = new Set([
    ...Object.keys(previousRecord),
    ...Object.keys(nextRecord),
  ]);
  const skipKeys = new Set(['versionHistory', 'contentFingerprint']);

  keys.forEach((key) => {
    if (skipKeys.has(key)) return;
    const prevVal = previousRecord[key];
    const nextVal = nextRecord[key];

    if (
      key === 'provenance' &&
      prevVal &&
      nextVal &&
      typeof prevVal === 'object' &&
      typeof nextVal === 'object'
    ) {
      const provKeys = new Set([...Object.keys(prevVal), ...Object.keys(nextVal)]);
      provKeys.forEach((pKey) => {
        if (JSON.stringify(prevVal[pKey]) !== JSON.stringify(nextVal[pKey])) {
          changes.push({
            field: `provenance.${pKey}`,
            before: prevVal[pKey] ?? null,
            after: nextVal[pKey] ?? null,
          });
        }
      });
      return;
    }

    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      changes.push({
        field: key,
        before: prevVal ?? null,
        after: nextVal ?? null,
      });
    }
  });

  return changes;
}

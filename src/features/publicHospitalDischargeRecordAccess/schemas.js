/**
 * @file schemas.js
 * @description Domain constants, schema validation, forward migration (0.9.0 -> 1.0.0),
 * and source-health / freshness precedence rules for the Public Hospital Patient Discharge
 * Summary, Referral and Record Access Guide (#6441).
 */

import { detectProhibitedPayloads, inspectReferencePrivacy, isVerifiedOfficialUrl, validateReferenceAlias } from './privacy.js';

export const SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const STALE_AFTER_DAYS = 90;
export const REVIEW_DUE_AFTER_DAYS = 60;

export const SERVICE_TYPE_IDS = Object.freeze([
  'discharge_summary',
  'investigation_report',
  'referral_note',
  'demographic_correction',
]);

export const FACILITY_TIER_IDS = Object.freeze([
  'central_autonomous',
  'state_medical_college',
  'district_hospital',
  'chc_phc',
  'municipal_hospital',
]);

export const DEPARTMENT_IDS = Object.freeze([
  'general_inpatient',
  'surgery_ortho',
  'maternity_paediatrics',
  'emergency_trauma',
  'laboratory_pathology',
  'radiology_imaging',
  'opd_registration',
  'mrd',
]);

export const REQUESTER_ROLE_IDS = Object.freeze([
  'patient_self',
  'minor_parent_guardian',
  'authorized_representative',
  'deceased_next_of_kin',
]);

export const DRAFT_STATUS_IDS = Object.freeze([
  'preparing',
  'submitted_offline',
  'awaiting_ack',
  'partial_copy_received',
  'delayed',
  'escalated',
  'resolved',
]);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL_SOURCE: 'official_source',
  DERIVED_INDICATOR: 'derived_indicator',
  LOCAL_DRAFT: 'local_draft',
  SYNTHETIC_SAMPLE: 'synthetic_sample',
});

export const SOURCE_HEALTH_STATES = Object.freeze([
  'missing_provenance',
  'conflicting',
  'unavailable',
  'stale',
  'review_due_soon',
  'healthy',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const LEGACY_SERVICE_MAP = {
  discharge: 'discharge_summary',
  medical_records: 'discharge_summary',
  lab_reports: 'investigation_report',
  reports: 'investigation_report',
  referral: 'referral_note',
  transfer: 'referral_note',
  name_correction: 'demographic_correction',
  demographic: 'demographic_correction',
};

/**
 * Validates strict YYYY-MM-DD calendar dates (rejecting overflow like 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns today's ISO date in UTC/local safe form. Accepts an optional clock override for tests.
 */
export function todayIsoDate(clock = null) {
  const dt = clock instanceof Date ? clock : new Date();
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes signed whole-day difference (toIso - fromIso). Returns null if either is invalid.
 */
export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.trim().split('-').map(Number);
  const [ty, tm, td] = toIso.trim().split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
}

/**
 * Evaluates source provenance and freshness using strict safety precedence:
 * missing_provenance > conflicting > unavailable > stale > review_due_soon > healthy.
 */
export function evaluateSourceHealth(source, referenceDate = todayIsoDate()) {
  if (!source || typeof source !== 'object') {
    return {
      state: 'missing_provenance',
      label: 'Missing provenance',
      ageDays: null,
      isTrustworthyForAction: false,
      reason: 'Source record is missing or malformed.',
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  const hasValidUrl = isVerifiedOfficialUrl(source.canonicalUrl);
  const hasValidDate = isValidIsoDate(source.lastVerifiedDate);
  const hasJurisdiction =
    typeof source.jurisdiction === 'string' && source.jurisdiction.trim().length > 0;

  if (!hasValidUrl || !hasValidDate || !hasJurisdiction) {
    const missing = [];
    if (!hasValidUrl) missing.push('verified official HTTPS URL');
    if (!hasValidDate) missing.push('valid last-verified date');
    if (!hasJurisdiction) missing.push('jurisdiction');
    return {
      state: 'missing_provenance',
      label: 'Missing provenance',
      ageDays: hasValidDate ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate) : null,
      isTrustworthyForAction: false,
      reason: `Incomplete source metadata: missing ${missing.join(', ')}.`,
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);

  if (
    source.status === 'conflicting' ||
    (Array.isArray(source.conflicts) && source.conflicts.length > 0)
  ) {
    return {
      state: 'conflicting',
      label: 'Conflicting disclosures',
      ageDays,
      isTrustworthyForAction: false,
      reason:
        source.conflictNote ||
        'Conflicting official disclosures detected; verify directly with the responsible authority before acting.',
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  if (source.status === 'unavailable' || source.status === 'withdrawn') {
    return {
      state: 'unavailable',
      label: source.status === 'withdrawn' ? 'Withdrawn' : 'Unavailable',
      ageDays,
      isTrustworthyForAction: false,
      reason:
        source.statusNote ||
        'Source endpoint or document could not be confirmed available at the last check.',
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  if (ageDays === null || ageDays > STALE_AFTER_DAYS) {
    return {
      state: 'stale',
      label: 'Stale',
      ageDays,
      isTrustworthyForAction: false,
      reason: `Last verified ${ageDays ?? 'unknown'} days ago (over ${STALE_AFTER_DAYS} days). Re-verify on the official portal.`,
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  if (ageDays < 0) {
    return {
      state: 'review_due_soon',
      label: 'Date review needed',
      ageDays,
      isTrustworthyForAction: false,
      reason: `Last-verified date (${source.lastVerifiedDate}) is ahead of reference date (${referenceDate}).`,
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  if (ageDays > REVIEW_DUE_AFTER_DAYS) {
    return {
      state: 'review_due_soon',
      label: 'Review due soon',
      ageDays,
      isTrustworthyForAction: true,
      reason: `Verified ${ageDays} days ago. Re-check if rules or portals have been updated.`,
      isOfficialFact: false,
      dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
    };
  }

  return {
    state: 'healthy',
    label: 'Fresh',
    ageDays,
    isTrustworthyForAction: true,
    reason: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago against an official HTTPS source.`,
    isOfficialFact: false,
    dataLayer: DATA_LAYERS.DERIVED_INDICATOR,
  };
}

/**
 * Validates an official source entry against required provenance fields.
 */
export function validateSourceRecord(source, referenceDate = todayIsoDate()) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return {
      valid: false,
      errors: ['Source entry must be an object.'],
      health: evaluateSourceHealth(null, referenceDate),
    };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.issuingAuthority || typeof source.issuingAuthority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!isVerifiedOfficialUrl(source.canonicalUrl)) {
    errors.push('Canonical URL must be an HTTPS .gov.in, .nic.in, or allowlisted statutory health host.');
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  const health = evaluateSourceHealth(source, referenceDate);
  return {
    valid: errors.length === 0,
    errors,
    health,
  };
}

/**
 * Validates a local-only request checklist draft before saving or exporting.
 * Never accepts clinical payloads, file uploads, credentials, or invalid date ranges.
 */
export function validateDraftRecord(draft, referenceDate = todayIsoDate()) {
  const errors = [];
  const warnings = [];

  if (!draft || typeof draft !== 'object') {
    return {
      valid: false,
      errors: ['Draft must be an object.'],
      warnings: [],
      privacyReport: null,
    };
  }

  const payloadCheck = detectProhibitedPayloads(draft);
  if (!payloadCheck.allowed) {
    errors.push(...payloadCheck.violations);
  }

  if (!SERVICE_TYPE_IDS.includes(draft.serviceTypeId)) {
    errors.push('Select a valid service type.');
  }
  if (!REQUESTER_ROLE_IDS.includes(draft.requesterRoleId)) {
    errors.push('Select a valid requester role.');
  }
  if (draft.facilityTierId && !FACILITY_TIER_IDS.includes(draft.facilityTierId)) {
    errors.push('Select a valid facility tier.');
  }
  if (draft.departmentId && !DEPARTMENT_IDS.includes(draft.departmentId)) {
    errors.push('Select a valid department.');
  }
  if (draft.statusId && !DRAFT_STATUS_IDS.includes(draft.statusId)) {
    errors.push('Select a valid local tracking status.');
  }

  const aliasCheck = validateReferenceAlias(draft.referenceAlias || '');
  errors.push(...aliasCheck.errors);
  warnings.push(...aliasCheck.warnings);

  const notePrivacy = inspectReferencePrivacy(draft.localNote || '');
  if (notePrivacy.hasCredentials || notePrivacy.hasFileData) {
    errors.push('Local notes cannot contain passwords, OTPs, tokens, or uploaded file data.');
  }
  if (notePrivacy.hasClinicalContent) {
    warnings.push(
      'Possible clinical details detected in note; clinical terms are automatically masked before saving locally.',
    );
  }
  if (notePrivacy.hasSensitiveIdentifiers || notePrivacy.hasNamesOrFamilyDetails) {
    warnings.push(
      'Possible personal identifiers or names detected in note; they will be masked in local saves and exports.',
    );
  }

  const facilityPrivacy = inspectReferencePrivacy(draft.facilityLabel || '');
  if (facilityPrivacy.hasCredentials || facilityPrivacy.hasFileData) {
    errors.push('Facility label cannot contain credentials or file data.');
  }

  if (draft.eventDate && !isValidIsoDate(draft.eventDate)) {
    errors.push('Visit / discharge / referral date must be a valid YYYY-MM-DD date.');
  }
  if (draft.requestDate && !isValidIsoDate(draft.requestDate)) {
    errors.push('Request date must be a valid YYYY-MM-DD date.');
  }
  if (
    draft.eventDate &&
    draft.requestDate &&
    isValidIsoDate(draft.eventDate) &&
    isValidIsoDate(draft.requestDate)
  ) {
    const gap = daysBetweenIsoDates(draft.eventDate, draft.requestDate);
    if (gap !== null && gap < 0) {
      errors.push('Request date cannot be earlier than the visit, discharge, or referral date.');
    }
  }
  if (draft.requestDate && isValidIsoDate(draft.requestDate)) {
    const futureDays = daysBetweenIsoDates(referenceDate, draft.requestDate);
    if (futureDays !== null && futureDays > 0) {
      warnings.push('Request date is in the future. Confirm whether this is a planned visit date.');
    }
  }
  if (draft.eventDate && isValidIsoDate(draft.eventDate)) {
    const futureEventDays = daysBetweenIsoDates(referenceDate, draft.eventDate);
    if (futureEventDays !== null && futureEventDays > 0) {
      warnings.push('Visit / discharge date is in the future.');
    }
  }

  return {
    valid: errors.length === 0,
    errors: Array.from(new Set(errors)),
    warnings: Array.from(new Set(warnings)),
    privacyReport: {
      alias: aliasCheck.privacy || null,
      note: notePrivacy,
      facility: facilityPrivacy,
    },
  };
}

/**
 * Forward-migrates persisted local drafts from schema 0.9.0 (or unversioned objects)
 * to 1.0.0 without fabricating missing official URLs, verification dates, or approvals.
 */
export function migrateStoragePayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      schemaVersion: SCHEMA_VERSION,
      drafts: [],
      migrated: false,
      droppedCount: 0,
      warnings: ['Stored data was empty or invalid and was reset safely.'],
    };
  }

  const incomingVersion = typeof raw.schemaVersion === 'string' ? raw.schemaVersion : LEGACY_SCHEMA_VERSION;
  const rawDrafts = Array.isArray(raw.drafts) ? raw.drafts : [];
  const warnings = [];
  let droppedCount = 0;
  let migrated = incomingVersion !== SCHEMA_VERSION;

  const drafts = [];
  for (const item of rawDrafts) {
    if (!item || typeof item !== 'object') {
      droppedCount += 1;
      continue;
    }
    const rawService = item.serviceTypeId || item.serviceType || '';
    const mappedService = SERVICE_TYPE_IDS.includes(rawService)
      ? rawService
      : LEGACY_SERVICE_MAP[String(rawService).toLowerCase()] || null;
    if (!mappedService) {
      droppedCount += 1;
      continue;
    }
    if (mappedService !== item.serviceTypeId) migrated = true;

    const rawRole = item.requesterRoleId || item.requesterRole || 'patient_self';
    const requesterRoleId = REQUESTER_ROLE_IDS.includes(rawRole) ? rawRole : 'patient_self';
    const rawTier = item.facilityTierId || item.facilityTier || 'district_hospital';
    const facilityTierId = FACILITY_TIER_IDS.includes(rawTier) ? rawTier : 'district_hospital';
    const rawDept = item.departmentId || item.department || 'mrd';
    const departmentId = DEPARTMENT_IDS.includes(rawDept) ? rawDept : 'mrd';
    const rawStatus = item.statusId || item.status || 'preparing';
    const statusId = DRAFT_STATUS_IDS.includes(rawStatus) ? rawStatus : 'preparing';

    drafts.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `DRAFT-${drafts.length + 1}`,
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.LOCAL_DRAFT,
      serviceTypeId: mappedService,
      stateId: typeof item.stateId === 'string' && item.stateId.trim() ? item.stateId.trim() : 'all_india',
      districtId:
        typeof item.districtId === 'string' && item.districtId.trim()
          ? item.districtId.trim()
          : 'general_district',
      facilityTierId,
      departmentId,
      requesterRoleId,
      statusId,
      referenceAlias: typeof item.referenceAlias === 'string' ? item.referenceAlias : '',
      facilityLabel: typeof item.facilityLabel === 'string' ? item.facilityLabel : '',
      eventDate: isValidIsoDate(item.eventDate) ? item.eventDate : '',
      requestDate: isValidIsoDate(item.requestDate) ? item.requestDate : '',
      correctionFieldId: typeof item.correctionFieldId === 'string' ? item.correctionFieldId : '',
      correctionFieldNote: typeof item.correctionFieldNote === 'string' ? item.correctionFieldNote : '',
      checkedFieldIds: Array.isArray(item.checkedFieldIds)
        ? item.checkedFieldIds.filter((v) => typeof v === 'string')
        : [],
      localNote: typeof item.localNote === 'string' ? item.localNote : '',
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
      containsClinicalRecords: false,
      submittedToGovernment: false,
      verifiedOfficial: false,
    });
  }

  if (droppedCount > 0) {
    warnings.push(`Skipped ${droppedCount} unreadable local draft entr${droppedCount === 1 ? 'y' : 'ies'}.`);
  }
  if (migrated && drafts.length > 0) {
    warnings.push(`Migrated local drafts from schema ${incomingVersion} to ${SCHEMA_VERSION}.`);
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    drafts,
    migrated,
    droppedCount,
    warnings,
  };
}

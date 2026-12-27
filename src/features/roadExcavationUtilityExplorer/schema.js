/**
 * Validated Data Model & Provenance Schema (v1.0.0) for the
 * Road Excavation Permission & Utility Restoration Coordination Explorer (#6109).
 *
 * Reuses canonicalStringify and sha256Hex from privacyIntegrityService.
 */

import { canonicalStringify, sha256Hex } from '../../services/privacyIntegrityService.js';
import { findForbiddenKeys, isOfficialGovDomain, isSafeHttpsUrl } from './privacy.js';

export const SCHEMA_VERSION = '1.0.0';

export const JURISDICTION_TIERS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_TIER_META = Object.freeze({
  national: {
    label: 'National',
    shortLabel: 'National Policy',
    description: 'Central ministry policy frameworks and statutory guidelines. Does not issue local road-cut permits on municipal streets.',
  },
  state: {
    label: 'State',
    shortLabel: 'State Rules',
    description: 'State-level road restoration standards, public works rules, and state highway permissions.',
  },
  district: {
    label: 'District',
    shortLabel: 'District Coordination',
    description: 'District administration oversight, collector-level coordination, and inter-department dispute routing.',
  },
  municipal: {
    label: 'Municipal',
    shortLabel: 'Municipal Permit',
    description: 'City/town corporation road-cutting permits, trench policies, local inspections, and ward grievance channels.',
  },
  agency: {
    label: 'Agency-Specific',
    shortLabel: 'Utility / Agency Rule',
    description: 'Utility owner obligations (water, sewer, power, gas, telecom) and sector-specific coordination notices. Never replaces the road owner’s permit.',
  },
});

export const UTILITY_TYPES = Object.freeze([
  'water',
  'sewerage',
  'electricity',
  'gas',
  'telecom',
  'stormwater',
  'multi_utility',
  'unspecified',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'superseded',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const DATA_ORIGIN_LAYERS = Object.freeze([
  'official_published',
  'illustrative_demo',
  'general_guidance',
  'user_entered',
]);

export const STALE_THRESHOLD_DAYS = 90;
export const REVIEW_SOON_DAYS = 60;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function isValidSemver(value) {
  return typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);
}

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').split('.').map(Number);
  const pb = String(b || '0.0.0').split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Computes a deterministic SHA-256 content hash over the substantive fields of a record.
 */
export function computeRecordHash(record) {
  const {
    id,
    seriesId,
    version,
    recordKind,
    title,
    issuingAuthority,
    jurisdictionTier,
    jurisdictionScope,
    utilityOwner,
    utilityType,
    roadCorridor,
    workPeriod,
    restorationObligation,
    complaintChannel,
    sourceUrl,
    publicationDate,
    effectiveDate,
    verificationStatus,
    dataOrigin,
    sourceUnavailable,
    summary,
  } = record || {};

  return sha256Hex(
    canonicalStringify({
      id: id ?? null,
      seriesId: seriesId ?? null,
      version: version ?? null,
      recordKind: recordKind ?? null,
      title: title ?? null,
      issuingAuthority: issuingAuthority ?? null,
      jurisdictionTier: jurisdictionTier ?? null,
      jurisdictionScope: jurisdictionScope ?? null,
      utilityOwner: utilityOwner ?? null,
      utilityType: utilityType ?? null,
      roadCorridor: roadCorridor ?? null,
      workPeriod: workPeriod ?? null,
      restorationObligation: restorationObligation ?? null,
      complaintChannel: complaintChannel ?? null,
      sourceUrl: sourceUrl ?? null,
      publicationDate: publicationDate ?? null,
      effectiveDate: effectiveDate ?? null,
      verificationStatus: verificationStatus ?? null,
      dataOrigin: dataOrigin ?? null,
      sourceUnavailable: Boolean(sourceUnavailable),
      summary: summary ?? null,
    }),
  );
}

/**
 * Validates a coordination/permit/rule record against schema v1.0.0.
 * Returns { valid, errors, warnings, completenessIssues }.
 */
export function validateCoordinationRecord(record) {
  const errors = [];
  const warnings = [];
  const completenessIssues = [];

  if (!record || typeof record !== 'object') {
    return {
      valid: false,
      errors: ['Record must be an object.'],
      warnings,
      completenessIssues,
    };
  }

  // Reject any forbidden sensitive identity / credential fields
  const forbiddenHits = findForbiddenKeys(record);
  if (forbiddenHits.length > 0) {
    errors.push(`Forbidden sensitive fields rejected: ${forbiddenHits.join(', ')}`);
  }

  if (record.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion "${record.schemaVersion}"; expected "${SCHEMA_VERSION}".`);
  }

  for (const field of ['id', 'seriesId', 'title', 'issuingAuthority']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required text field "${field}".`);
    }
  }

  if (!isValidSemver(record.version)) {
    errors.push(`Invalid semver version "${record.version}".`);
  }

  if (!JURISDICTION_TIERS.includes(record.jurisdictionTier)) {
    errors.push(`Invalid jurisdictionTier "${record.jurisdictionTier}".`);
  }

  if (!['permit', 'rule', 'coordination_notice', 'complaint_channel'].includes(record.recordKind)) {
    errors.push(`Invalid recordKind "${record.recordKind}".`);
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus "${record.verificationStatus}".`);
  }

  if (!DATA_ORIGIN_LAYERS.includes(record.dataOrigin)) {
    errors.push(`Invalid dataOrigin "${record.dataOrigin}".`);
  }

  if (record.dataOrigin === 'user_entered' && record.verificationStatus === 'verified') {
    errors.push('User-entered records can never be marked as officially verified.');
  }

  if (!record.jurisdictionScope || typeof record.jurisdictionScope !== 'object') {
    errors.push('jurisdictionScope object is required.');
  } else {
    if (typeof record.jurisdictionScope.label !== 'string' || !record.jurisdictionScope.label.trim()) {
      errors.push('jurisdictionScope.label is required.');
    }
    if (
      record.jurisdictionTier !== 'national' &&
      (!record.jurisdictionScope.stateCode || typeof record.jurisdictionScope.stateCode !== 'string')
    ) {
      completenessIssues.push('Missing stateCode on non-national jurisdiction scope.');
    }
  }

  if (!UTILITY_TYPES.includes(record.utilityType || 'unspecified')) {
    errors.push(`Invalid utilityType "${record.utilityType}".`);
  }

  // Source URL validation
  if (record.sourceUrl !== null && record.sourceUrl !== undefined && record.sourceUrl !== '') {
    if (!isSafeHttpsUrl(record.sourceUrl)) {
      errors.push('sourceUrl must be a safe HTTPS URL with no embedded credentials.');
    } else if (!isOfficialGovDomain(record.sourceUrl)) {
      warnings.push('sourceUrl is not on an official .gov.in or .nic.in domain; treat as unverified.');
    }
  } else if (!record.sourceUnavailable) {
    completenessIssues.push('Missing authoritative sourceUrl.');
  }

  // Date & provenance checks
  if (record.publicationDate !== null && record.publicationDate !== undefined && record.publicationDate !== '') {
    if (!isValidIsoDate(record.publicationDate)) {
      errors.push(`Invalid publicationDate "${record.publicationDate}".`);
    }
  } else {
    completenessIssues.push('Publication date unavailable.');
  }

  if (record.effectiveDate !== null && record.effectiveDate !== undefined && record.effectiveDate !== '') {
    if (!isValidIsoDate(record.effectiveDate)) {
      errors.push(`Invalid effectiveDate "${record.effectiveDate}".`);
    }
  } else if (record.recordKind === 'permit' || record.recordKind === 'rule') {
    completenessIssues.push('Effective date unavailable.');
  }

  if (record.publicationDate && record.effectiveDate && isValidIsoDate(record.publicationDate) && isValidIsoDate(record.effectiveDate)) {
    if (record.effectiveDate < record.publicationDate) {
      warnings.push('effectiveDate precedes publicationDate; verify if retroactive.');
    }
  }

  if (!isValidIsoTimestamp(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt timestamp "${record.lastVerifiedAt}".`);
  }

  // Work period checks (for permits)
  if (record.workPeriod) {
    const { startDate, endDate, extendedEndDate } = record.workPeriod;
    if (startDate && !isValidIsoDate(startDate)) {
      errors.push(`Invalid workPeriod.startDate "${startDate}".`);
    }
    if (endDate && !isValidIsoDate(endDate)) {
      errors.push(`Invalid workPeriod.endDate "${endDate}".`);
    }
    if (extendedEndDate && !isValidIsoDate(extendedEndDate)) {
      errors.push(`Invalid workPeriod.extendedEndDate "${extendedEndDate}".`);
    }
    if (startDate && endDate && isValidIsoDate(startDate) && isValidIsoDate(endDate) && endDate < startDate) {
      errors.push('workPeriod.endDate cannot precede workPeriod.startDate.');
    }
    if (record.recordKind === 'permit' && (!startDate || !endDate)) {
      completenessIssues.push('Permit work period start or end date is missing.');
    }
  } else if (record.recordKind === 'permit') {
    completenessIssues.push('Permit work period details are missing.');
  }

  // Restoration obligation checks
  if (record.recordKind === 'permit') {
    const rest = record.restorationObligation;
    if (!rest || !rest.standard || !rest.responsibleParty) {
      completenessIssues.push('Restoration obligation standard or responsible party missing.');
    } else if (!rest.deadlineDate) {
      completenessIssues.push('Restoration deadline not published.');
    } else if (!isValidIsoDate(rest.deadlineDate)) {
      errors.push(`Invalid restorationObligation.deadlineDate "${rest.deadlineDate}".`);
    }
  }

  // Complaint channel check
  if (record.complaintChannel?.url && !isSafeHttpsUrl(record.complaintChannel.url)) {
    errors.push('complaintChannel.url must be a safe HTTPS URL.');
  }

  // Amendment history array validation
  if (record.amendmentHistory !== undefined && !Array.isArray(record.amendmentHistory)) {
    errors.push('amendmentHistory must be an array.');
  }

  // Supersession integrity
  if (record.verificationStatus === 'superseded' && !record.supersededBy) {
    warnings.push('Superseded record does not reference a superseding record ID.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    completenessIssues,
  };
}

/**
 * Ensures a record carries a verified contentHash and immutable amendmentHistory array.
 */
export function sealRecord(record) {
  const normalized = {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    amendmentHistory: Array.isArray(record.amendmentHistory) ? [...record.amendmentHistory] : [],
    reviewerNotes: Array.isArray(record.reviewerNotes) ? [...record.reviewerNotes] : [],
  };
  return {
    ...normalized,
    contentHash: computeRecordHash(normalized),
  };
}

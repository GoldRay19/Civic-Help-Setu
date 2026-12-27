import { safeHttpUrl } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';
export const STALE_THRESHOLD_DAYS = 90;
export const REVIEW_SOON_THRESHOLD_DAYS = 60;
const MS_PER_DAY = 86_400_000;

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_META = Object.freeze({
  national: Object.freeze({
    label: 'National',
    scope: 'Central statutes, framework rules, and national permit portals (MoRTH / Parivahan).',
  }),
  state: Object.freeze({
    label: 'State',
    scope: 'State Transport Department notifications, STA orders, and reciprocal inter-state agreements.',
  }),
  district: Object.freeze({
    label: 'District',
    scope: 'Regional Transport Authority (RTA) route permit proposals, modifications, and hearing notices.',
  }),
  municipal: Object.freeze({
    label: 'Municipal',
    scope: 'City corporation transport committee proposals, urban stop rationalization, and civic consultations.',
  }),
  agency: Object.freeze({
    label: 'Agency-Specific',
    scope: 'SRTU / city bus undertaking route schedules, draft service changes, and passenger feedback notices.',
  }),
});

export const PERMIT_CHANGE_TYPES = Object.freeze([
  'new_route_permit',
  'route_extension',
  'route_curtailment',
  'frequency_timetable_change',
  'stop_rationalization',
  'permit_renewal_condition',
  'reciprocal_interstate_variation',
]);

export const PERMIT_CHANGE_LABELS = Object.freeze({
  new_route_permit: 'New Route Permit Proposal',
  route_extension: 'Route Extension',
  route_curtailment: 'Route Curtailment / Withdrawal',
  frequency_timetable_change: 'Frequency & Timetable Change',
  stop_rationalization: 'Stop Rationalization',
  permit_renewal_condition: 'Permit Renewal Condition',
  reciprocal_interstate_variation: 'Inter-State Agreement Variation',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'pending_review',
  'unverified',
  'superseded',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const VERIFICATION_LABELS = Object.freeze({
  verified: 'Verified Source Reference',
  pending_review: 'Pending Review',
  unverified: 'Unverified — Check Official Portal',
  superseded: 'Superseded by Newer Version',
  conflicting: 'Conflicting Sources — Flagged',
  incomplete: 'Incomplete Record — Missing Fields',
  unavailable: 'Source Unavailable',
});

export const CONSULTATION_STATUSES = Object.freeze([
  'open_window',
  'scheduled',
  'closed_window',
  'authority_response_published',
  'expired',
  'not_specified',
]);

export const CONSULTATION_LABELS = Object.freeze({
  open_window: 'Window Listed (Verify Live)',
  scheduled: 'Scheduled Consultation',
  closed_window: 'Window Closed',
  authority_response_published: 'Authority Response Published',
  expired: 'Window Expired',
  not_specified: 'No Consultation Date Published',
});

export const RECORD_ORIGINS = Object.freeze([
  'official_reference',
  'illustrative_sample',
  'general_guidance',
  'user_entered',
]);

export const RECORD_ORIGIN_LABELS = Object.freeze({
  official_reference: 'Official Portal Reference',
  illustrative_sample: 'Illustrative Example (Not Live)',
  general_guidance: 'General Civic Guidance',
  user_entered: 'User-Entered Note (Not Official)',
});

export const HEALTH_FLAGS = Object.freeze([
  'fresh',
  'review_soon',
  'stale',
  'superseded',
  'conflicting',
  'incomplete',
  'unavailable',
  'expired_window',
]);

export const HEALTH_FLAG_LABELS = Object.freeze({
  fresh: 'Fresh Verification',
  review_soon: 'Review Due Soon',
  stale: 'Stale (>90 Days)',
  superseded: 'Superseded',
  conflicting: 'Conflicting',
  incomplete: 'Incomplete',
  unavailable: 'Unavailable',
  expired_window: 'Window Expired',
});

export const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'guaranteedApproval',
  'officialDecision',
  'liveBusLocation',
  'liveStatusFeed',
  'liveEta',
  'eligibilityDetermination',
  'legalRuling',
  'autoSubmitted',
  'officialContactOverride',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const parsed = Date.parse(`${trimmed}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().startsWith(trimmed);
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_RE.test(value.trim())) return false;
  const parsed = Date.parse(value.trim());
  return Number.isFinite(parsed);
}

export function parseDateOrTimestamp(value) {
  if (isValidIsoDate(value)) return Date.parse(`${value.trim()}T00:00:00Z`);
  if (isValidIsoTimestamp(value)) return Date.parse(value.trim());
  return null;
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value.trim());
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

/**
 * Validates that a source URL uses HTTPS and belongs to an official .gov.in or .nic.in domain.
 */
export function validateOfficialSourceUrl(rawUrl) {
  if (!isNonEmptyString(rawUrl)) {
    return { valid: false, reason: 'Source URL is missing.', normalizedUrl: '' };
  }
  const safe = safeHttpUrl(rawUrl);
  if (!safe) {
    return {
      valid: false,
      reason: 'Source URL must be a valid HTTP(S) link without embedded credentials.',
      normalizedUrl: '',
    };
  }
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return { valid: false, reason: 'Source URL could not be parsed.', normalizedUrl: '' };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      reason: 'Official source URL must use HTTPS.',
      normalizedUrl: '',
    };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    return {
      valid: false,
      reason: 'Official source URL must use a government domain name, not an IP address.',
      normalizedUrl: '',
    };
  }
  const isOfficial = OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length,
  );
  if (!isOfficial) {
    return {
      valid: false,
      reason: 'Official source URL must belong to a .gov.in or .nic.in domain.',
      normalizedUrl: '',
    };
  }
  return { valid: true, reason: '', normalizedUrl: parsed.href, hostname };
}

/**
 * Validates a public route permit change / passenger consultation notice record.
 * Never fabricates missing fields; returns explicit errors and warnings.
 */
export function validateNoticeRecord(record, options = {}) {
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const errors = [];
  const warnings = [];
  const missingFields = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return {
      valid: false,
      errors: ['Record must be a plain object.'],
      warnings: [],
      missingFields: ['record'],
    };
  }

  for (const key of FORBIDDEN_OUT_OF_SCOPE_KEYS) {
    if (Object.hasOwn(record, key)) {
      errors.push(`Out-of-scope field "${key}" is not allowed on notice records.`);
    }
  }

  if (!isNonEmptyString(record.id)) {
    errors.push('Record ID is required.');
    missingFields.push('id');
  }
  if (!isNonEmptyString(record.seriesId)) {
    errors.push('Logical series ID is required to link amendments.');
    missingFields.push('seriesId');
  }
  if (!isNonEmptyString(record.referenceCode)) {
    errors.push('Official or draft reference code is required.');
    missingFields.push('referenceCode');
  }
  if (!isNonEmptyString(record.title)) {
    errors.push('Notice title is required.');
    missingFields.push('title');
  }
  if (!isNonEmptyString(record.routeCorridor)) {
    errors.push('Route number or corridor label is required.');
    missingFields.push('routeCorridor');
  }
  if (!isNonEmptyString(record.issuingAuthority)) {
    errors.push('Issuing authority is required.');
    missingFields.push('issuingAuthority');
  }
  if (!isNonEmptyString(record.jurisdictionLabel)) {
    errors.push('Specific jurisdiction label (state, district, city, or corridor) is required.');
    missingFields.push('jurisdictionLabel');
  }
  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push(
      `Jurisdiction level must be one of: ${JURISDICTION_LEVELS.join(', ')}.`,
    );
  }
  if (!PERMIT_CHANGE_TYPES.includes(record.changeType)) {
    errors.push(
      `Permit change type must be one of: ${PERMIT_CHANGE_TYPES.join(', ')}.`,
    );
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(
      `Verification status must be one of: ${VERIFICATION_STATUSES.join(', ')}.`,
    );
  }
  if (!CONSULTATION_STATUSES.includes(record.consultationStatus)) {
    errors.push(
      `Consultation status must be one of: ${CONSULTATION_STATUSES.join(', ')}.`,
    );
  }
  if (!RECORD_ORIGINS.includes(record.recordOrigin)) {
    errors.push(`Record origin must be one of: ${RECORD_ORIGINS.join(', ')}.`);
  }
  if (record.recordOrigin === 'user_entered') {
    errors.push('User-entered notes cannot be stored as official notice records.');
  }
  if (!isValidSemver(record.version)) {
    errors.push('Version must follow semantic versioning (e.g., 1.0.0).');
  }

  // Official source provenance checks
  if (record.sourceUnavailable) {
    warnings.push('Source document is marked unavailable; verify directly with the authority.');
  } else {
    const urlCheck = validateOfficialSourceUrl(record.sourceUrl);
    if (!urlCheck.valid) {
      if (record.verificationStatus === 'incomplete') {
        missingFields.push('sourceUrl');
        warnings.push(urlCheck.reason);
      } else {
        errors.push(urlCheck.reason);
      }
    }
  }

  // Date provenance checks
  const publishedMs = record.publishedDate ? parseDateOrTimestamp(record.publishedDate) : null;
  if (!record.publishedDate) {
    missingFields.push('publishedDate');
    warnings.push('Publication date is not published.');
  } else if (publishedMs === null) {
    errors.push('Publication date must be a valid ISO date (YYYY-MM-DD).');
  } else if (publishedMs > now + MS_PER_DAY) {
    errors.push('Publication date cannot be in the future.');
  }

  const effectiveMs = record.effectiveDate ? parseDateOrTimestamp(record.effectiveDate) : null;
  if (record.effectiveDate && effectiveMs === null) {
    errors.push('Effective date must be a valid ISO date (YYYY-MM-DD).');
  }
  if (publishedMs !== null && effectiveMs !== null && effectiveMs < publishedMs) {
    warnings.push('Effective date precedes publication date — flagged for reviewer check.');
  }

  const verifiedMs = record.lastVerifiedAt ? parseDateOrTimestamp(record.lastVerifiedAt) : null;
  if (!record.lastVerifiedAt) {
    missingFields.push('lastVerifiedAt');
    warnings.push('Last-verified timestamp is missing.');
  } else if (verifiedMs === null) {
    errors.push('Last-verified timestamp must be a valid ISO date or UTC timestamp.');
  } else if (verifiedMs > now + MS_PER_DAY) {
    errors.push('Last-verified timestamp cannot be in the future.');
  }

  // Consultation window checks
  const openMs = record.consultationOpenDate
    ? parseDateOrTimestamp(record.consultationOpenDate)
    : null;
  const closeMs = record.consultationCloseDate
    ? parseDateOrTimestamp(record.consultationCloseDate)
    : null;
  if (record.consultationOpenDate && openMs === null) {
    errors.push('Consultation open date must be a valid ISO date (YYYY-MM-DD).');
  }
  if (record.consultationCloseDate && closeMs === null) {
    errors.push('Consultation close date must be a valid ISO date (YYYY-MM-DD).');
  }
  if (openMs !== null && closeMs !== null && closeMs < openMs) {
    errors.push('Consultation close date cannot be earlier than the open date.');
  }

  if (record.verificationStatus === 'incomplete' && missingFields.length === 0) {
    warnings.push('Record is flagged incomplete pending authority details.');
  }
  if (record.hasConflict && !isNonEmptyString(record.conflictSummary)) {
    warnings.push('Conflicting flag is set without a conflict summary.');
  }
  if (record.supersededById && record.verificationStatus !== 'superseded') {
    warnings.push('Record references supersededById but verification status is not "superseded".');
  }

  // Enforce jurisdiction boundary: agency/municipal/district records cannot claim national-only statutory scope
  if (
    record.jurisdictionLevel === 'national' &&
    isNonEmptyString(record.districtOrCity) &&
    record.districtOrCity.trim().toLowerCase() !== 'all india'
  ) {
    warnings.push(
      'National-level rule specifies a single city/district; verify it is not a local order mislabelled as national.',
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields: Array.from(new Set(missingFields)),
  };
}

/**
 * Evaluates record freshness, expiry, conflict, incomplete, superseded, and unavailable flags.
 */
export function evaluateRecordHealth(record, now = Date.now()) {
  const flags = [];
  const reasons = [];

  if (!record || typeof record !== 'object') {
    return { primaryFlag: 'incomplete', flags: ['incomplete'], reasons: ['Invalid record.'], ageDays: null };
  }

  if (record.sourceUnavailable || record.verificationStatus === 'unavailable') {
    flags.push('unavailable');
    reasons.push('Official source document is currently marked unavailable.');
  }
  if (record.verificationStatus === 'superseded' || Boolean(record.supersededById)) {
    flags.push('superseded');
    reasons.push(
      record.supersededById
        ? `Superseded by record ${record.supersededById}.`
        : 'Superseded by a newer notice version.',
    );
  }
  if (record.hasConflict || record.verificationStatus === 'conflicting') {
    flags.push('conflicting');
    reasons.push(
      record.conflictSummary || 'Conflicting dates, stops, or terms reported across published notices.',
    );
  }

  const missingCore = [];
  if (!record.sourceUrl && !record.sourceUnavailable) missingCore.push('source URL');
  if (!record.publishedDate) missingCore.push('publication date');
  if (!record.lastVerifiedAt) missingCore.push('last-verified timestamp');
  if (!record.effectiveDate && record.changeType !== 'new_route_permit') {
    missingCore.push('effective date');
  }

  if (record.verificationStatus === 'incomplete' || missingCore.length > 0) {
    flags.push('incomplete');
    reasons.push(
      missingCore.length > 0
        ? `Missing published metadata: ${missingCore.join(', ')}.`
        : 'Record marked incomplete pending reviewer verification.',
    );
  }

  const closeMs = record.consultationCloseDate
    ? parseDateOrTimestamp(record.consultationCloseDate)
    : null;
  if (closeMs !== null && now > closeMs + MS_PER_DAY) {
    flags.push('expired_window');
    reasons.push(`Published consultation window ended on ${record.consultationCloseDate}.`);
  }

  const verifiedMs = record.lastVerifiedAt ? parseDateOrTimestamp(record.lastVerifiedAt) : null;
  const ageDays =
    verifiedMs === null ? null : Math.max(0, Math.floor((now - verifiedMs) / MS_PER_DAY));

  if (ageDays !== null) {
    if (ageDays > STALE_THRESHOLD_DAYS) {
      flags.push('stale');
      reasons.push(
        `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day freshness threshold).`,
      );
    } else if (ageDays > REVIEW_SOON_THRESHOLD_DAYS) {
      flags.push('review_soon');
      reasons.push(`Last verified ${ageDays} days ago — re-verification due soon.`);
    }
  }

  if (flags.length === 0) {
    flags.push('fresh');
    reasons.push('Source metadata is complete and verified within the freshness window.');
  }

  const priorityOrder = [
    'conflicting',
    'unavailable',
    'superseded',
    'incomplete',
    'stale',
    'expired_window',
    'review_soon',
    'fresh',
  ];
  const primaryFlag = priorityOrder.find((item) => flags.includes(item)) || 'fresh';

  return { primaryFlag, flags, reasons, ageDays };
}

/**
 * Computes field-level differences between two versions of a notice record.
 */
export function diffNoticeVersions(previousRecord, nextRecord) {
  const fields = [
    ['referenceCode', 'Reference Code'],
    ['version', 'Version'],
    ['title', 'Title'],
    ['routeCorridor', 'Route / Corridor'],
    ['jurisdictionLevel', 'Jurisdiction Level'],
    ['issuingAuthority', 'Issuing Authority'],
    ['changeType', 'Change Type'],
    ['publishedDate', 'Published Date'],
    ['effectiveDate', 'Effective Date'],
    ['consultationOpenDate', 'Consultation Opens'],
    ['consultationCloseDate', 'Consultation Closes'],
    ['consultationStatus', 'Consultation Status'],
    ['verificationStatus', 'Verification Status'],
    ['summary', 'Summary'],
    ['authorityResponseSummary', 'Authority Response'],
    ['sourceUrl', 'Source URL'],
    ['lastVerifiedAt', 'Last Verified'],
  ];

  const diffs = [];
  for (const [key, label] of fields) {
    const before = previousRecord?.[key] ?? null;
    const after = nextRecord?.[key] ?? null;
    if (String(before ?? '') !== String(after ?? '')) {
      diffs.push({
        field: key,
        label,
        before: before === null || before === '' ? 'Not published' : String(before),
        after: after === null || after === '' ? 'Not published' : String(after),
      });
    }
  }
  return diffs;
}

/**
 * Normalized key used to assist duplicate detection.
 */
export function normalizeComparisonText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function buildDuplicateSignature(record) {
  return [
    normalizeComparisonText(record?.jurisdictionLevel),
    normalizeComparisonText(record?.issuingAuthority),
    normalizeComparisonText(record?.routeCorridor),
    normalizeComparisonText(record?.publishedDate),
  ].join('|');
}

/**
 * @file schema.js
 * @description Domain constants, thresholds, tab definitions, strict date/timestamp
 * parsers, and boundary validators for Issue #8032:
 * Landslide Advisory and Road Closure Public Information Tracker.
 *
 * Safety invariants:
 * - No hazard predictions or unverified route recommendations.
 * - Time-bounded notices require explicit effectiveFrom / validUntil windows.
 * - Resident flags never mutate official notice status and never store PII.
 */

import {
  detectHazardPredictionClaim,
  detectSensitiveData,
  detectUnverifiedRouteClaim,
  detectVictimOrCasualtyContent,
  isSafeHttpUrl,
  isSafeOfficialUrl,
} from './privacy.js';

export const FEATURE_ID = 'landslide-advisory-road-closure-tracker';
export const ROUTE_PATH = '/learn/landslide-advisory-road-closure-tracker';
export const CATALOG_VERSION = '2026-12-30.1';
export const STORAGE_KEY = 'chs_landslide_advisory_tracker_8032_v1';

export const DEFAULT_AS_OF_ISO = '2026-12-30T13:30:00Z';
export const DEFAULT_AS_OF_DATE = '2026-12-30';

export const VIEW_TABS = Object.freeze([
  Object.freeze({ key: 'advisories', label: 'Advisories & Closures' }),
  Object.freeze({ key: 'control_relief', label: 'Control Rooms & Relief' }),
  Object.freeze({ key: 'publish', label: 'Publish Notice (Authority Demo)' }),
  Object.freeze({ key: 'flags', label: 'Flag Missing / Conflicting Info' }),
  Object.freeze({ key: 'sources', label: 'Sources & Ownership' }),
]);

export const RECORD_TYPES = Object.freeze(['landslide_advisory', 'road_closure']);

export const CLOSURE_STATUSES = Object.freeze([
  'active_advisory',
  'closed',
  'restricted_single_lane',
  'reopened_official',
  'superseded',
  'unavailable',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'superseded',
  'unavailable',
  'unverified_date',
  'local_demo',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
  'authority_local_draft',
  'resident_flag',
]);

export const JURISDICTION_TIERS = Object.freeze(['national', 'state', 'district']);

export const CONTROL_RELIEF_CATEGORIES = Object.freeze([
  'control_room',
  'emergency_service',
  'relief_information',
  'shelter_status',
  'support_helpline',
]);

export const FLAG_CATEGORIES = Object.freeze([
  Object.freeze({ value: 'missing_closure', label: 'Missing official closure notice' }),
  Object.freeze({ value: 'contradictory_advisory', label: 'Contradictory advisories across sources' }),
  Object.freeze({ value: 'stale_reopening_info', label: 'Outdated closure or reopening status' }),
  Object.freeze({ value: 'missing_control_room', label: 'Missing or changed control-room detail' }),
  Object.freeze({ value: 'relief_info_gap', label: 'Missing or unclear relief information' }),
  Object.freeze({ value: 'other_info_gap', label: 'Other public information gap' }),
]);

export const STALENESS_THRESHOLDS = Object.freeze({
  landslide_advisory: Object.freeze({ agingHours: 12, staleHours: 48 }),
  road_closure: Object.freeze({ agingHours: 24, staleHours: 72 }),
  control_room_days: Object.freeze({ agingDays: 45, staleDays: 90 }),
  relief_days: Object.freeze({ agingDays: 7, staleDays: 30 }),
  reference_days: Object.freeze({ agingDays: 90, staleDays: 180 }),
});

export const MAX_TIME_BOUND_DAYS = 90;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

export function parseIsoDateStrict(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function parseIsoTimestampStrict(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_TIMESTAMP_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || '0');
  if (hour > 23 || minute > 59 || second > 59) return null;
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  return new Date(ms);
}

/**
 * Converts an HTML datetime-local value (treated as IST +05:30 if no offset)
 * or full ISO string into a normalized UTC ISO string, or null if invalid.
 */
export function normalizeNoticeTimestampInput(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (ISO_TIMESTAMP_RE.test(trimmed)) {
    const parsed = parseIsoTimestampStrict(trimmed);
    return parsed ? parsed.toISOString() : null;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const parsed = parseIsoTimestampStrict(`${trimmed}:00+05:30`);
    return parsed ? parsed.toISOString() : null;
  }
  return null;
}

export function normalizeAsOfIso(value) {
  const parsed = parseIsoTimestampStrict(value);
  return parsed ? parsed.toISOString() : DEFAULT_AS_OF_ISO;
}

export function normalizeAsOfDate(value) {
  const parsed = parseIsoDateStrict(value);
  if (parsed) return value.trim();
  return DEFAULT_AS_OF_DATE;
}

export function normalizeCorridorKey(district, corridor) {
  const d = String(district || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const c = String(corridor || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${d}::${c}`;
}

export function validateOfficialSource(source = {}) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!String(source.id || '').trim()) errors.push('Missing source id.');
  if (!String(source.title || '').trim()) errors.push('Missing source title.');
  if (!String(source.issuingAuthority || '').trim()) errors.push('Missing issuingAuthority.');
  if (!JURISDICTION_TIERS.includes(source.jurisdiction)) {
    errors.push(`Invalid jurisdiction "${source.jurisdiction}".`);
  }
  if (source.sourceUrl !== null && !isSafeOfficialUrl(source.sourceUrl)) {
    errors.push('sourceUrl must be null or an allowlisted official HTTPS URL.');
  }
  if (source.lastVerifiedDate !== null && !parseIsoDateStrict(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be null or YYYY-MM-DD.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateNoticeRecord(notice = {}) {
  const errors = [];
  const warnings = [];

  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'], warnings: [] };
  }
  if (!String(notice.id || '').trim()) errors.push('Missing notice id.');
  if (!String(notice.noticeCode || '').trim()) errors.push('Missing noticeCode.');
  if (!RECORD_TYPES.includes(notice.recordType)) {
    errors.push(`Invalid recordType "${notice.recordType}".`);
  }
  if (!String(notice.title || '').trim()) errors.push('Missing notice title.');
  if (!String(notice.state || '').trim()) errors.push('Missing state.');
  if (!String(notice.district || '').trim()) errors.push('Missing district.');
  if (!String(notice.issuingAuthority || '').trim()) errors.push('Missing issuingAuthority.');
  if (!JURISDICTION_TIERS.includes(notice.jurisdiction)) {
    errors.push(`Invalid jurisdiction "${notice.jurisdiction}".`);
  }
  if (!CLOSURE_STATUSES.includes(notice.status)) {
    errors.push(`Invalid status "${notice.status}".`);
  }
  if (!VERIFICATION_STATUSES.includes(notice.verificationStatus)) {
    errors.push(`Invalid verificationStatus "${notice.verificationStatus}".`);
  }
  if (!DATA_KINDS.includes(notice.dataKind)) {
    errors.push(`Invalid dataKind "${notice.dataKind}".`);
  }
  if (notice.liveFeedStatus && notice.liveFeedStatus !== 'not_connected') {
    errors.push('Unverified liveFeedStatus is not allowed without an official integration.');
  }
  if (notice.sourceUrl !== null && !isSafeOfficialUrl(notice.sourceUrl)) {
    errors.push('sourceUrl must be null or an allowlisted official HTTPS URL.');
  }
  if (notice.secondarySourceUrl && !isSafeOfficialUrl(notice.secondarySourceUrl)) {
    errors.push('secondarySourceUrl must be an allowlisted official HTTPS URL.');
  }

  const effective = parseIsoTimestampStrict(notice.effectiveFrom);
  const expires = parseIsoTimestampStrict(notice.validUntil);
  if (notice.effectiveFrom && !effective) {
    errors.push('effectiveFrom must be a valid ISO timestamp.');
  }
  if (notice.validUntil && !expires) {
    errors.push('validUntil must be a valid ISO timestamp.');
  }
  if (effective && expires && expires.getTime() <= effective.getTime()) {
    errors.push('validUntil must be later than effectiveFrom.');
  }
  if (notice.lastVerifiedAt !== null && notice.lastVerifiedAt !== undefined) {
    if (!parseIsoTimestampStrict(notice.lastVerifiedAt)) {
      warnings.push('lastVerifiedAt is not a valid ISO timestamp.');
    }
  } else {
    warnings.push('Missing lastVerifiedAt; notice must be flagged as unverified/unavailable.');
  }

  const combinedText = [notice.title, notice.summary, notice.uncertaintyNote]
    .filter(Boolean)
    .join(' ');
  if (detectHazardPredictionClaim(combinedText).blocked) {
    errors.push('Notice must not contain hazard prediction claims.');
  }
  if (detectUnverifiedRouteClaim(combinedText).blocked) {
    errors.push('Notice must not recommend routes from unverified observations.');
  }

  if (!Array.isArray(notice.versions) || notice.versions.length === 0) {
    errors.push('Notice must preserve at least one version history entry.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateAuthorityNoticeDraft(draft = {}) {
  const errors = [];
  const warnings = [];

  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Draft must be an object.'], warnings: [] };
  }
  if (draft.authorityRoleConfirmed !== true) {
    errors.push('Confirm that this entry is an authorized local demo notice before publishing.');
  }
  if (!RECORD_TYPES.includes(draft.recordType)) {
    errors.push('Select whether this notice is a landslide advisory or a road closure.');
  }
  if (!CLOSURE_STATUSES.includes(draft.status) || draft.status === 'superseded') {
    errors.push('Select a valid active notice status (not superseded).');
  }
  if (!String(draft.state || '').trim()) errors.push('State is required.');
  if (!String(draft.district || '').trim()) errors.push('District is required.');
  if (String(draft.corridor || '').trim().length < 4) {
    errors.push('Enter the affected corridor or area (at least 4 characters).');
  }
  if (String(draft.issuingAuthority || '').trim().length < 4) {
    errors.push('Enter the issuing authority office name (at least 4 characters).');
  }
  if (String(draft.title || '').trim().length < 8) {
    errors.push('Enter a clear plain-language notice title (at least 8 characters).');
  }
  if (String(draft.summary || '').trim().length < 15) {
    errors.push('Enter a plain-language notice summary (at least 15 characters).');
  }

  const effectiveIso = normalizeNoticeTimestampInput(draft.effectiveFrom);
  const expiresIso = normalizeNoticeTimestampInput(draft.validUntil);
  if (!effectiveIso) {
    errors.push('Provide a valid start time (effectiveFrom) for this time-bounded notice.');
  }
  if (!expiresIso) {
    errors.push('Provide a valid expiry time (validUntil) so this notice cannot stay active indefinitely.');
  }
  if (effectiveIso && expiresIso) {
    const startMs = Date.parse(effectiveIso);
    const endMs = Date.parse(expiresIso);
    if (endMs <= startMs) {
      errors.push('Expiry time (validUntil) must be later than the start time (effectiveFrom).');
    } else if (endMs - startMs > MAX_TIME_BOUND_DAYS * 24 * 60 * 60 * 1000) {
      errors.push(`Time-bounded notices cannot exceed ${MAX_TIME_BOUND_DAYS} days without re-issue.`);
    }
  }

  const sourceUrl = String(draft.sourceUrl || '').trim();
  if (!sourceUrl || !isSafeOfficialUrl(sourceUrl)) {
    errors.push('Provide an allowlisted official HTTPS source URL (.gov.in / .nic.in).');
  }

  const combinedText = [draft.title, draft.summary, draft.uncertaintyNote, draft.corridor]
    .filter(Boolean)
    .join(' ');

  if (detectHazardPredictionClaim(combinedText).blocked) {
    errors.push('Hazard predictions are not allowed. State only verified official observations and source advisories.');
  }
  if (detectUnverifiedRouteClaim(combinedText).blocked) {
    errors.push('Unverified route recommendations are not allowed. Only link official traffic-police or DDMA orders.');
  }
  if (detectVictimOrCasualtyContent(combinedText).blocked) {
    errors.push('Do not include victim identities or unverified casualty counts in public notices.');
  }

  const sensitivity = detectSensitiveData(combinedText);
  if (!sensitivity.safe) {
    warnings.push(
      `Personal or sensitive details detected and will be redacted before saving: ${sensitivity.findings.join(', ')}.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalizedEffectiveFrom: effectiveIso,
    normalizedValidUntil: expiresIso,
  };
}

export function validateResidentFlagDraft(draft = {}) {
  const errors = [];
  const warnings = [];
  const validCategories = FLAG_CATEGORIES.map((item) => item.value);

  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Flag submission must be an object.'], warnings: [] };
  }
  if (!validCategories.includes(draft.flagCategory)) {
    errors.push('Select what type of information gap you are flagging.');
  }
  if (!String(draft.state || '').trim()) errors.push('Select a state.');
  if (!String(draft.district || '').trim()) errors.push('Select a district.');
  if (String(draft.corridorOrTopic || '').trim().length < 4) {
    errors.push('Enter the affected road stretch or topic (at least 4 characters).');
  }
  const description = String(draft.description || '').trim();
  if (description.length < 12) {
    errors.push('Describe what is missing or contradictory (at least 12 characters).');
  }
  if (description.length > 600) {
    errors.push('Keep the description concise (maximum 600 characters).');
  }
  const refUrl = String(draft.sourceReferenceUrl || '').trim();
  if (refUrl && !isSafeHttpUrl(refUrl)) {
    errors.push('Reference URL must be a valid http:// or https:// link without embedded credentials.');
  }

  const combinedText = [
    draft.corridorOrTopic,
    draft.description,
    draft.conflictingNoticeRef,
  ]
    .filter(Boolean)
    .join(' ');

  if (detectVictimOrCasualtyContent(combinedText).blocked) {
    errors.push('Sensitive victim names, missing-person details, or unverified casualty counts are blocked.');
  }
  if (detectHazardPredictionClaim(combinedText).blocked) {
    errors.push('Do not submit hazard predictions. Flag only missing, outdated, or contradictory public information.');
  }
  if (detectUnverifiedRouteClaim(combinedText).blocked) {
    errors.push('Do not propose alternate routes from unverified observations.');
  }

  const sensitivity = detectSensitiveData(combinedText);
  if (!sensitivity.safe) {
    warnings.push(
      `Personal or sensitive identifiers detected and redacted before local saving: ${sensitivity.findings.join(', ')}.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitivityFindings: sensitivity.findings,
  };
}

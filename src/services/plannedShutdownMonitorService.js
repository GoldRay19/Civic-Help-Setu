/**
 * plannedShutdownMonitorService.js
 *
 * Domain service for Issue #6125:
 * Public Utility Planned Shutdown Notice Accuracy and Restoration Timeline Monitor
 *
 * Design principles:
 * - Reuses existing repo utilities: validateJurisdiction, safeHttpUrl, sanitizePlainText,
 *   isOfficialSource, redactPersonalData, redactSecrets, minimizeForExternal, requirePermission.
 * - Keeps national, state, district, municipal, and agency-specific rules strictly separate.
 * - Never presents user-entered updates or notes as official confirmed status.
 * - Flags stale, incomplete, unavailable, superseded, conflicting, and duplicate records.
 * - Preserves immutable version/amendment history and auditable reviewer change logs.
 * - Minimizes personal data and rejects/redacts credentials, OTPs, and full ID numbers.
 */

import { validateJurisdiction } from './jurisdictionService.js';
import { isOfficialSource } from './correctionBannerService.js';
import { requirePermission } from './accessControl.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import { redactSecrets, minimizeForExternal } from '../utils/dataMinimization.js';
import {
  ILLUSTRATIVE_SHUTDOWN_NOTICES,
  SHUTDOWN_UTILITY_TYPES,
  AUTHORITY_LEVEL_OPTIONS,
} from '../data/plannedShutdownMonitorData.js';

export const DEFAULT_NOTICE_STALE_DAYS = 30;
export const DEFAULT_RULE_STALE_DAYS = 90;

export const ALLOWED_UTILITY_IDS = Object.freeze(SHUTDOWN_UTILITY_TYPES.map((u) => u.id));
export const ALLOWED_AUTHORITY_LEVELS = Object.freeze(AUTHORITY_LEVEL_OPTIONS.map((a) => a.id));
export const ALLOWED_VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'unverified',
  'stale',
  'conflicting',
  'superseded',
  'incomplete',
  'unavailable',
]);
export const ALLOWED_RECORD_ORIGINS = Object.freeze([
  'official_published',
  'general_guidance',
  'user_entered',
]);
export const ALLOWED_MODERATION_DECISIONS = Object.freeze([
  'approved',
  'needs_correction',
  'rejected',
  'retired',
]);

// Extra sensitive patterns beyond dataMinimization.js for civic utility forms
const SENSITIVE_FIELD_RE = /\b(?:otp|one[- ]time[- ]password|password|passcode|pin|cvv|ifsc|bank\s*account|acct|account\s*no|consumer\s*no|ca\s*no|kno|biometric|fingerprint|iris)\b/i;
const HOUSE_ADDRESS_RE = /\b(?:house|flat|plot|door|apt|apartment)\s*(?:no\.?|#)?\s*[A-Z0-9/-]{1,10}\b/gi;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const BANK_LONG_DIGITS_RE = /\b\d{9,18}\b/g;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_RE = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether input text or object contains prohibited personal data or credentials.
 */
export function hasForbiddenShutdownPII(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  return (
    AADHAAR_RE.test(text) ||
    PAN_RE.test(text) ||
    EMAIL_RE.test(text) ||
    PHONE_RE.test(text) ||
    IFSC_RE.test(text) ||
    SENSITIVE_FIELD_RE.test(text) ||
    /\b(?:eyJ[A-Za-z0-9_-]{6,}|Bearer\s+\S+)\b/i.test(text)
  );
}

/**
 * Redacts personal identifiers, secrets, bank/IFSC values, and street-level house/flat numbers.
 */
export function redactShutdownText(value, maxLength = 600) {
  const cleaned = sanitizePlainText(value, { max: maxLength, multiline: true });
  if (!cleaned) return '';
  return minimizeForExternal(cleaned)
    .replace(IFSC_RE, '[REDACTED_IFSC]')
    .replace(BANK_LONG_DIGITS_RE, '[REDACTED_NUMBER]')
    .replace(HOUSE_ADDRESS_RE, '[REDACTED_ADDRESS]')
    .replace(SENSITIVE_FIELD_RE, '[REDACTED_SENSITIVE]');
}

function parseTimestamp(value) {
  if (!value || typeof value !== 'string') return NaN;
  const trimmed = value.trim();
  if (DATE_ONLY_RE.test(trimmed)) return Date.parse(`${trimmed}T00:00:00Z`);
  return Date.parse(trimmed);
}

function daysBetween(olderMs, newerMs) {
  return (newerMs - olderMs) / (1000 * 60 * 60 * 24);
}

function normalizeScopeToken(value) {
  return sanitizePlainText(String(value ?? ''), { max: 200, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function jurisdictionKey(j) {
  if (!j || typeof j !== 'object') return 'unknown';
  const level = String(j.level || 'unknown').toLowerCase();
  const states = Array.isArray(j.states) ? [...j.states].sort().join(',') : '';
  const districts = Array.isArray(j.districts) ? [...j.districts].sort().join(',') : '';
  const localBody = String(j.localBody || '').trim().toLowerCase();
  return `${level}|${states.toLowerCase()}|${districts.toLowerCase()}|${localBody}`;
}

/**
 * Validates a planned shutdown notice record and separates blocking errors from quality warnings.
 */
export function validateShutdownRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be a valid object.'], warnings };
  }

  if (!record.id || !String(record.id).trim()) {
    errors.push('Record ID is required.');
  }
  if (!ALLOWED_UTILITY_IDS.includes(record.utilityType)) {
    errors.push(`Unsupported utility type: "${record.utilityType ?? ''}".`);
  }
  if (!ALLOWED_AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`Unsupported authority level: "${record.authorityLevel ?? ''}".`);
  }
  if (!record.issuingAuthority || !String(record.issuingAuthority).trim()) {
    errors.push('Issuing authority is required.');
  }

  const jurisdictionErrors = validateJurisdiction(record.jurisdiction);
  if (jurisdictionErrors.length > 0) {
    errors.push(...jurisdictionErrors);
  }

  if (!record.areaScope || !String(record.areaScope).trim()) {
    warnings.push('Affected area corridor or ward scope is missing.');
  }

  const safeUrl = safeHttpUrl(record.sourceUrl);
  if (!record.sourceUrl || !safeUrl) {
    errors.push('A valid http(s) source URL is required for verifiable records.');
  } else if (!isOfficialSource(safeUrl)) {
    warnings.push('Source URL is outside .gov.in/.nic.in; verify directly that it belongs to the licensed utility.');
  }

  const pubMs = parseTimestamp(record.publicationDate);
  const effMs = parseTimestamp(record.effectiveDate);
  if (Number.isNaN(pubMs)) errors.push('Valid publicationDate is required.');
  if (Number.isNaN(effMs)) errors.push('Valid effectiveDate is required.');
  if (!Number.isNaN(pubMs) && !Number.isNaN(effMs) && effMs < pubMs) {
    warnings.push('effectiveDate is earlier than publicationDate.');
  }

  const startMs = parseTimestamp(record.plannedStart);
  const endMs = parseTimestamp(record.plannedEnd);
  if (Number.isNaN(startMs)) errors.push('Valid plannedStart timestamp is required.');
  if (Number.isNaN(endMs)) errors.push('Valid plannedEnd timestamp is required.');
  if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs) {
    errors.push('plannedEnd must be later than plannedStart.');
  }

  const verifiedMs = parseTimestamp(record.lastVerifiedAt);
  if (Number.isNaN(verifiedMs)) {
    warnings.push('lastVerifiedAt timestamp is missing; freshness cannot be confirmed.');
  }

  if (record.verificationStatus && !ALLOWED_VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: "${record.verificationStatus}".`);
  }

  if (record.recordOrigin && !ALLOWED_RECORD_ORIGINS.includes(record.recordOrigin)) {
    errors.push(`Invalid recordOrigin: "${record.recordOrigin}".`);
  }

  if (hasForbiddenShutdownPII({
    title: record.title,
    reasonSummary: record.reasonSummary,
    areaScope: record.areaScope,
    restorationUpdates: record.restorationUpdates,
  })) {
    errors.push('Record contains prohibited personal data or credentials.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Checks whether two planned time windows overlap.
 */
function windowsOverlap(aStartMs, aEndMs, bStartMs, bEndMs) {
  if ([aStartMs, aEndMs, bStartMs, bEndMs].some(Number.isNaN)) return false;
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

/**
 * Detects duplicate notices (exact window match or overlapping corridor/window).
 * Superseded versions of the same noticeGroupId are not flagged as duplicates.
 */
export function detectDuplicateNotices(records = []) {
  const duplicates = [];
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const a = records[i];
      const b = records[j];
      if (!a || !b) continue;
      if (a.noticeGroupId && b.noticeGroupId && a.noticeGroupId === b.noticeGroupId) {
        if (a.verificationStatus === 'superseded' || b.verificationStatus === 'superseded') continue;
      }

      const sameBucket =
        a.utilityType === b.utilityType &&
        jurisdictionKey(a.jurisdiction) === jurisdictionKey(b.jurisdiction) &&
        normalizeScopeToken(a.issuingAuthority) === normalizeScopeToken(b.issuingAuthority) &&
        normalizeScopeToken(a.areaScope) === normalizeScopeToken(b.areaScope);

      if (!sameBucket) continue;

      const aStart = parseTimestamp(a.plannedStart);
      const aEnd = parseTimestamp(a.plannedEnd);
      const bStart = parseTimestamp(b.plannedStart);
      const bEnd = parseTimestamp(b.plannedEnd);

      if (aStart === bStart && aEnd === bEnd && !Number.isNaN(aStart)) {
        duplicates.push({
          type: 'exact_duplicate',
          firstId: a.id,
          secondId: b.id,
          reason: 'Identical utility, authority, jurisdiction, area scope, and planned window.',
        });
      } else if (windowsOverlap(aStart, aEnd, bStart, bEnd)) {
        duplicates.push({
          type: 'possible_duplicate',
          firstId: a.id,
          secondId: b.id,
          reason: 'Overlapping planned window for the same authority, jurisdiction, and area scope.',
        });
      }
    }
  }
  return duplicates;
}

/**
 * Detects conflicting active official notices with overlapping windows but mismatched end times.
 */
export function detectConflictingNotices(records = []) {
  const conflicts = [];
  const active = records.filter((r) => r && r.verificationStatus !== 'superseded');
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      const sameTarget =
        a.utilityType === b.utilityType &&
        jurisdictionKey(a.jurisdiction) === jurisdictionKey(b.jurisdiction) &&
        normalizeScopeToken(a.areaScope) === normalizeScopeToken(b.areaScope);
      if (!sameTarget) continue;

      const aStart = parseTimestamp(a.plannedStart);
      const aEnd = parseTimestamp(a.plannedEnd);
      const bStart = parseTimestamp(b.plannedStart);
      const bEnd = parseTimestamp(b.plannedEnd);
      if (!windowsOverlap(aStart, aEnd, bStart, bEnd)) continue;

      if (aStart !== bStart || aEnd !== bEnd) {
        conflicts.push({
          firstId: a.id,
          secondId: b.id,
          reason: 'Overlapping notices list mismatched shutdown start or restoration end timestamps.',
        });
      }
    }
  }
  return conflicts;
}

/**
 * Evaluates freshness and data-quality flags for a single notice or rule record.
 */
export function evaluateNoticeFreshnessAndFlags(
  record,
  { now = '2026-12-26T09:00:00Z', staleDays = DEFAULT_NOTICE_STALE_DAYS, conflictedIds = new Set() } = {}
) {
  const flags = [];
  const nowMs = typeof now === 'number' ? now : parseTimestamp(now);
  const safeUrl = safeHttpUrl(record?.sourceUrl);
  const verifiedMs = parseTimestamp(record?.lastVerifiedAt);
  const endMs = parseTimestamp(record?.plannedEnd);
  const validation = validateShutdownRecord(record);

  const isStale =
    record?.verificationStatus === 'stale' ||
    Number.isNaN(verifiedMs) ||
    (!Number.isNaN(nowMs) && daysBetween(verifiedMs, nowMs) > staleDays);

  if (record?.verificationStatus === 'superseded') flags.push('superseded');
  if (record?.verificationStatus === 'unavailable') flags.push('unavailable');
  if (record?.verificationStatus === 'conflicting' || conflictedIds.has(record?.id)) flags.push('conflicting');
  if (record?.verificationStatus === 'incomplete' || !validation.valid) flags.push('incomplete');
  if (isStale && record?.verificationStatus !== 'superseded') flags.push('stale');
  if (record?.verificationStatus === 'unverified') flags.push('unverified');
  if (!safeUrl) flags.push('missing_source_url');
  else if (!isOfficialSource(safeUrl)) flags.push('external_utility_domain');
  if (!Number.isNaN(endMs) && !Number.isNaN(nowMs) && endMs < nowMs) flags.push('window_elapsed');
  if (record?.isIllustrativeFixture) flags.push('illustrative_fixture');

  const ageDays = Number.isNaN(verifiedMs) || Number.isNaN(nowMs)
    ? null
    : Math.max(0, Math.floor(daysBetween(verifiedMs, nowMs)));

  const uniqueFlags = [...new Set(flags)];

  let effectiveStatus = record?.verificationStatus || 'unverified';
  if (uniqueFlags.includes('superseded')) effectiveStatus = 'superseded';
  else if (uniqueFlags.includes('conflicting')) effectiveStatus = 'conflicting';
  else if (uniqueFlags.includes('unavailable')) effectiveStatus = 'unavailable';
  else if (uniqueFlags.includes('incomplete')) effectiveStatus = 'incomplete';
  else if (uniqueFlags.includes('stale')) effectiveStatus = 'stale';

  return {
    effectiveStatus,
    flags: uniqueFlags,
    ageDays,
    isStale,
    isOfficialGovDomain: Boolean(safeUrl && isOfficialSource(safeUrl)),
    safeSourceUrl: safeUrl,
    validation,
  };
}

/**
 * Compares a planned shutdown notice against official restoration updates ONLY.
 * User-entered observations are returned in a separate field and NEVER alter official status.
 */
export function compareNoticeWithRestoration(notice, userObservations = []) {
  const startMs = parseTimestamp(notice?.plannedStart);
  const endMs = parseTimestamp(notice?.plannedEnd);
  const plannedDurationMinutes =
    !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs
      ? Math.round((endMs - startMs) / 60000)
      : null;

  const officialUpdates = (Array.isArray(notice?.restorationUpdates) ? notice.restorationUpdates : [])
    .filter((u) => u && u.sourceType === 'official_published')
    .slice()
    .sort((a, b) => parseTimestamp(a.timestamp) - parseTimestamp(b.timestamp));

  const latestOfficial = officialUpdates.at(-1) || null;
  const restoredOfficial = officialUpdates
    .slice()
    .reverse()
    .find((u) => u.status === 'restored');

  let officialOutcome = 'no_official_update';
  let varianceMinutes = null;
  let outcomeSummary = 'No official restoration confirmation is recorded. Check the issuing authority portal.';

  if (notice?.verificationStatus === 'conflicting') {
    officialOutcome = 'conflicting_updates';
    outcomeSummary = 'Conflicting overlapping notices prevent a reliable timeline comparison until verified.';
  } else if (notice?.verificationStatus === 'unavailable') {
    officialOutcome = 'source_unavailable';
    outcomeSummary = 'Official source was unavailable during last check; live restoration status is unknown.';
  } else if (notice?.verificationStatus === 'superseded') {
    officialOutcome = 'superseded';
    outcomeSummary = 'This version was superseded by a newer amendment. Compare against the latest version.';
  } else if (restoredOfficial && !Number.isNaN(endMs)) {
    const restoredMs = parseTimestamp(restoredOfficial.timestamp);
    if (!Number.isNaN(restoredMs)) {
      varianceMinutes = Math.round((restoredMs - endMs) / 60000);
      if (varianceMinutes > 15) {
        officialOutcome = 'delayed';
        outcomeSummary = `Official restoration update was ${varianceMinutes} minutes after the published end time.`;
      } else if (varianceMinutes < -15) {
        officialOutcome = 'restored_early';
        outcomeSummary = `Official restoration update was ${Math.abs(varianceMinutes)} minutes before the published end time.`;
      } else {
        officialOutcome = 'on_time';
        outcomeSummary = 'Official restoration update fell within ±15 minutes of the published end time.';
      }
    }
  } else if (latestOfficial?.status === 'extended') {
    officialOutcome = 'extended_by_amendment';
    outcomeSummary = 'Official update extended the planned maintenance window.';
  } else if (latestOfficial?.status === 'cancelled') {
    officialOutcome = 'cancelled';
    outcomeSummary = 'Official update marked this planned shutdown as cancelled.';
  }

  const scopedUserNotes = (Array.isArray(userObservations) ? userObservations : [])
    .filter((obs) => obs && (!obs.noticeId || obs.noticeId === notice?.id))
    .map((obs) => ({
      ...obs,
      recordOrigin: 'user_entered',
      isOfficialStatus: false,
      note: redactShutdownText(obs.note, 400),
      areaCorridor: redactShutdownText(obs.areaCorridor, 120),
    }));

  return {
    noticeId: notice?.id || '',
    plannedDurationMinutes,
    officialOutcome,
    varianceMinutes,
    outcomeSummary,
    officialUpdates,
    hasOfficialConfirmation: Boolean(restoredOfficial),
    userEnteredObservations: scopedUserNotes,
    separationNotice:
      'User-entered notes are personal observations only and never represent official utility restoration status.',
  };
}

/**
 * Creates a new immutable version of a shutdown notice, preserving the previous version as superseded.
 */
export function preserveAmendmentVersion(existing, patch, { changedAt = new Date().toISOString(), reason = '' } = {}) {
  if (!existing || typeof existing !== 'object') {
    throw new Error('Existing notice record is required to create an amendment.');
  }
  const cleanReason = redactShutdownText(reason, 280);
  if (!cleanReason) {
    throw new Error('An amendment reason is required to preserve version history.');
  }

  const nextVersionNumber = (Number(existing.version) || 1) + 1;
  const newId = `${existing.noticeGroupId || existing.id}-v${nextVersionNumber}`;

  const supersededPrevious = {
    ...existing,
    verificationStatus: 'superseded',
    supersededById: newId,
  };

  const historyEntry = {
    version: existing.version || 1,
    noticeId: existing.id,
    changedAt,
    summary: `Superseded by version ${nextVersionNumber}: planned end changed from ${existing.plannedEnd || 'unspecified'} to ${patch.plannedEnd || existing.plannedEnd || 'unspecified'}.`,
    reason: cleanReason,
  };

  const nextNotice = {
    ...existing,
    ...patch,
    id: newId,
    noticeGroupId: existing.noticeGroupId || existing.id,
    version: nextVersionNumber,
    supersedesId: existing.id,
    supersededById: undefined,
    verificationStatus: patch.verificationStatus || 'unverified',
    amendmentHistory: [...(existing.amendmentHistory || []), historyEntry],
  };

  return { previous: supersededPrevious, next: nextNotice };
}

/**
 * Returns rules strictly separated by authority level for the selected utility & state.
 * Never mixes rules from a different state or silently promotes a local rule to national.
 */
export function getJurisdictionSeparatedRules(rules = [], { utilityType = 'all', state = 'all' } = {}) {
  const buckets = {
    national: [],
    state: [],
    district: [],
    municipal: [],
    agency: [],
  };

  for (const rule of rules) {
    if (!rule) continue;
    if (utilityType !== 'all' && rule.utilityType !== utilityType) continue;
    const ruleStates = Array.isArray(rule.jurisdiction?.states) ? rule.jurisdiction.states : [];
    const isNational = rule.authorityLevel === 'national' || rule.jurisdiction?.level === 'national';
    if (state !== 'all' && !isNational && !ruleStates.includes(state)) continue;

    if (Object.hasOwn(buckets, rule.authorityLevel)) {
      buckets[rule.authorityLevel].push(rule);
    }
  }

  return buckets;
}

/**
 * Filters shutdown notices without silently merging different states or authorities.
 */
export function filterShutdownRecords(
  records = [],
  { utilityType = 'all', state = 'all', authorityLevel = 'all', status = 'all', search = '', includeSuperseded = true, now = '2026-12-26T09:00:00Z' } = {}
) {
  const query = normalizeScopeToken(search);
  const conflicts = detectConflictingNotices(records);
  const conflictedIds = new Set(conflicts.flatMap((c) => [c.firstId, c.secondId]));

  return records
    .map((record) => ({
      record,
      meta: evaluateNoticeFreshnessAndFlags(record, { now, conflictedIds }),
    }))
    .filter(({ record, meta }) => {
      if (!includeSuperseded && meta.effectiveStatus === 'superseded') return false;
      if (utilityType !== 'all' && record.utilityType !== utilityType) return false;
      if (authorityLevel !== 'all' && record.authorityLevel !== authorityLevel) return false;
      if (state !== 'all' && !(record.jurisdiction?.states || []).includes(state)) return false;
      if (status !== 'all' && meta.effectiveStatus !== status) return false;
      if (query) {
        const haystack = normalizeScopeToken(
          [
            record.title,
            record.issuingAuthority,
            record.areaScope,
            record.reasonSummary,
            ...(record.jurisdiction?.states || []),
            ...(record.jurisdiction?.districts || []),
            record.jurisdiction?.localBody,
          ].join(' ')
        );
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

/**
 * Returns jurisdiction-scoped official complaint routing tiers.
 * National escalation is always clearly marked as a separate Tier 3 reference.
 */
export function getOfficialComplaintRoutes(
  routes = [],
  { utilityType = 'all', state = 'all', now = '2026-12-26T09:00:00Z' } = {}
) {
  const scoped = [];
  const nationalFallback = [];

  for (const route of routes) {
    if (!route) continue;
    const isNational = route.authorityLevel === 'national' || route.jurisdiction?.level === 'national';
    const matchesUtility = utilityType === 'all' || route.utilityType === 'all' || route.utilityType === utilityType;
    if (!matchesUtility) continue;

    const evaluated = {
      ...route,
      safeSourceUrl: safeHttpUrl(route.sourceUrl),
      freshness: evaluateNoticeFreshnessAndFlags(
        {
          ...route,
          plannedStart: '2026-01-01T00:00:00Z',
          plannedEnd: '2026-12-31T23:59:59Z',
          publicationDate: '2026-01-01',
          effectiveDate: '2026-01-01',
          recordOrigin: 'official_published',
        },
        { now, staleDays: DEFAULT_RULE_STALE_DAYS }
      ),
    };

    if (isNational) {
      nationalFallback.push(evaluated);
    } else if (state === 'all' || (route.jurisdiction?.states || []).includes(state)) {
      scoped.push(evaluated);
    }
  }

  return {
    jurisdictionRoutes: scoped.sort((a, b) => (a.tier || 9) - (b.tier || 9)),
    nationalReferenceRoutes: nationalFallback,
    hasLocalVerifiedRoute: scoped.some((r) => !r.freshness.isStale && r.safeSourceUrl),
  };
}

/**
 * Computes checklist completion separately for required vs optional items.
 */
export function computeChecklistProgress(items = [], checkedMap = {}) {
  const requiredItems = items.filter((item) => item.required);
  const optionalItems = items.filter((item) => !item.required);
  const requiredDone = requiredItems.filter((item) => Boolean(checkedMap[item.id])).length;
  const optionalDone = optionalItems.filter((item) => Boolean(checkedMap[item.id])).length;
  const totalDone = requiredDone + optionalDone;
  const totalCount = items.length;

  return {
    requiredTotal: requiredItems.length,
    requiredDone,
    requiredPercent: requiredItems.length ? Math.round((requiredDone / requiredItems.length) * 100) : 100,
    optionalTotal: optionalItems.length,
    optionalDone,
    totalCount,
    totalDone,
    totalPercent: totalCount ? Math.round((totalDone / totalCount) * 100) : 100,
  };
}

/**
 * Builds a privacy-safe, printable Markdown summary distinguishing official facts from user notes.
 */
export function buildMarkdownSummary({
  generatedAt = new Date().toISOString(),
  utilityType = 'electricity',
  selectedState = 'all',
  selectedNotice = null,
  comparison = null,
  checklistItems = [],
  checkedMap = {},
  userObservations = [],
  privateNotes = '',
  routes = [],
} = {}) {
  const safeNotes = redactShutdownText(privateNotes, 1200);
  const lines = [
    '# Public Utility Planned Shutdown Summary (Citizen Preparation Packet)',
    '',
    '> **Independent Civic Information Notice:** Civic Help Setu is NOT a government authority or utility operator.',
    '> This summary is not an official complaint, live outage certificate, legal finding, or guarantee of compensation/resolution.',
    '',
    `- **Generated:** ${generatedAt}`,
    `- **Utility:** ${utilityType}`,
    `- **Jurisdiction filter:** ${selectedState === 'all' ? 'All states (view rules separately by level)' : selectedState}`,
    '',
    '## 1. Selected Official / Illustrative Notice',
  ];

  if (selectedNotice) {
    lines.push(
      `- **Notice ID:** ${selectedNotice.id} (v${selectedNotice.version || 1})`,
      `- **Label:** ${selectedNotice.isIllustrativeFixture ? 'ILLUSTRATIVE SAMPLE FIXTURE (NOT A LIVE OUTAGE ALERT)' : 'Recorded notice'}`,
      `- **Title:** ${redactShutdownText(selectedNotice.title, 200)}`,
      `- **Issuing Authority:** ${redactShutdownText(selectedNotice.issuingAuthority, 200)} (${selectedNotice.authorityLevel})`,
      `- **Area Scope:** ${redactShutdownText(selectedNotice.areaScope, 160)}`,
      `- **Planned Window:** ${selectedNotice.plannedStart || 'Missing'} to ${selectedNotice.plannedEnd || 'Missing'}`,
      `- **Verification Status:** ${selectedNotice.verificationStatus}`,
      `- **Last Verified:** ${selectedNotice.lastVerifiedAt || 'Unknown'}`,
      `- **Official Source URL:** ${safeHttpUrl(selectedNotice.sourceUrl) || 'Unavailable / missing'}`
    );
    if (comparison) {
      lines.push(
        `- **Official Restoration Outcome:** ${comparison.officialOutcome} — ${redactShutdownText(comparison.outcomeSummary, 240)}`
      );
    }
  } else {
    lines.push('No specific notice selected.');
  }

  lines.push('', '## 2. Evidence Checklist');
  for (const item of checklistItems) {
    const tag = item.required ? '[Required]' : '[Optional]';
    const mark = checkedMap[item.id] ? 'x' : ' ';
    lines.push(`- [${mark}] ${tag} ${item.label}`);
  }

  lines.push('', '## 3. User-Entered Observations (NOT Official Status)');
  if (userObservations.length === 0) {
    lines.push('- None recorded.');
  } else {
    for (const obs of userObservations) {
      lines.push(
        `- ${obs.observedAt || 'No date'} | ${redactShutdownText(obs.areaCorridor, 120) || 'General corridor'} | ${redactShutdownText(obs.note, 300)} (User-entered; not officially confirmed)`
      );
    }
  }

  lines.push('', '## 4. Private Preparation Notes (NOT Official Status)');
  lines.push(safeNotes || 'None.');

  lines.push('', '## 5. Official Complaint Routing References');
  if (routes.length === 0) {
    lines.push('- No matching local route found. Verify directly with your local utility authority.');
  } else {
    for (const route of routes) {
      lines.push(
        `- Tier ${route.tier || '-'}: ${route.channelName} — ${safeHttpUrl(route.sourceUrl) || 'URL unavailable'} (Last verified: ${route.lastVerifiedAt || 'Unknown'})`
      );
    }
  }

  lines.push(
    '',
    '---',
    'Privacy reminder: Never share passwords, OTPs, bank/IFSC details, full Aadhaar/PAN numbers, or unnecessary identity documents.'
  );
  return lines.join('\n');
}

/**
 * Builds a structured, redacted JSON export distinguishing official notices from user observations.
 */
export function buildJsonExport(payload = {}) {
  const {
    generatedAt = new Date().toISOString(),
    utilityType = 'electricity',
    selectedState = 'all',
    selectedNotice = null,
    comparison = null,
    checklistItems = [],
    checkedMap = {},
    userObservations = [],
    privateNotes = '',
    routes = [],
  } = payload;

  return JSON.stringify(
    {
      schemaVersion: 1,
      disclaimer:
        'Independent civic-information preparation packet. Not an official status certificate, submission, or legal determination.',
      generatedAt,
      utilityType,
      selectedState,
      officialNotice: selectedNotice
        ? {
            id: selectedNotice.id,
            version: selectedNotice.version || 1,
            isIllustrativeFixture: Boolean(selectedNotice.isIllustrativeFixture),
            title: redactShutdownText(selectedNotice.title, 200),
            issuingAuthority: redactShutdownText(selectedNotice.issuingAuthority, 200),
            authorityLevel: selectedNotice.authorityLevel,
            jurisdiction: selectedNotice.jurisdiction,
            areaScope: redactShutdownText(selectedNotice.areaScope, 160),
            plannedStart: selectedNotice.plannedStart,
            plannedEnd: selectedNotice.plannedEnd,
            verificationStatus: selectedNotice.verificationStatus,
            lastVerifiedAt: selectedNotice.lastVerifiedAt,
            sourceUrl: safeHttpUrl(selectedNotice.sourceUrl),
            recordOrigin: selectedNotice.recordOrigin || 'official_published',
          }
        : null,
      officialComparison: comparison
        ? {
            officialOutcome: comparison.officialOutcome,
            varianceMinutes: comparison.varianceMinutes,
            plannedDurationMinutes: comparison.plannedDurationMinutes,
            outcomeSummary: redactShutdownText(comparison.outcomeSummary, 240),
            hasOfficialConfirmation: comparison.hasOfficialConfirmation,
          }
        : null,
      userEnteredObservations: (Array.isArray(userObservations) ? userObservations : []).map((obs) => ({
        id: obs.id,
        noticeId: obs.noticeId || null,
        observedAt: obs.observedAt || '',
        areaCorridor: redactShutdownText(obs.areaCorridor, 120),
        note: redactShutdownText(obs.note, 300),
        recordOrigin: 'user_entered',
        isOfficialStatus: false,
      })),
      privateNotes: redactShutdownText(privateNotes, 1200),
      checklist: checklistItems.map((item) => ({
        id: item.id,
        required: Boolean(item.required),
        checked: Boolean(checkedMap[item.id]),
        label: item.label,
      })),
      officialComplaintRoutes: routes.map((r) => ({
        id: r.id,
        tier: r.tier,
        channelName: r.channelName,
        authorityLevel: r.authorityLevel,
        sourceUrl: safeHttpUrl(r.sourceUrl),
        lastVerifiedAt: r.lastVerifiedAt,
        verificationStatus: r.verificationStatus,
      })),
    },
    null,
    2
  );
}

/**
 * Reviewer governance engine with permission enforcement and auditable append-only change history.
 * Enforces `plannedShutdown.review` and `plannedShutdown.audit` via accessControl.js.
 */
export function createPlannedShutdownGovernanceEngine({
  initialRecords = ILLUSTRATIVE_SHUTDOWN_NOTICES,
  enforceClientPermission = true,
  nowFn = () => new Date().toISOString(),
} = {}) {
  let records = initialRecords.map((r) => ({ ...r }));
  let auditLog = [];

  return {
    getRecords() {
      return records.map((r) => ({ ...r }));
    },

    getReviewQueue() {
      if (enforceClientPermission) requirePermission('plannedShutdown.review');
      const duplicates = detectDuplicateNotices(records);
      const conflicts = detectConflictingNotices(records);
      const conflictedIds = new Set(conflicts.flatMap((c) => [c.firstId, c.secondId]));

      return records
        .map((record) => ({
          record,
          evaluation: evaluateNoticeFreshnessAndFlags(record, { now: nowFn(), conflictedIds }),
        }))
        .filter(({ record, evaluation }) =>
          ['stale', 'conflicting', 'incomplete', 'unavailable', 'unverified'].includes(evaluation.effectiveStatus) ||
          duplicates.some((d) => d.firstId === record.id || d.secondId === record.id)
        );
    },

    moderateItem(actor, { targetKind = 'notice', targetId, decision, reason = '', reviewerNotes = '' } = {}) {
      if (enforceClientPermission) requirePermission('plannedShutdown.review');

      if (!ALLOWED_MODERATION_DECISIONS.includes(decision)) {
        throw new Error(`Unsupported moderation decision: "${decision}".`);
      }
      const cleanReason = redactShutdownText(reason, 300);
      if (!cleanReason) {
        throw new Error('A reviewer reason is required for auditable moderation.');
      }

      const index = records.findIndex((r) => r.id === targetId);
      if (index === -1) {
        throw new Error(`Target record "${targetId}" was not found.`);
      }

      const previous = records[index];
      const nextStatusMap = {
        approved: 'verified',
        needs_correction: 'incomplete',
        rejected: 'unverified',
        retired: 'superseded',
      };
      const nextStatus = nextStatusMap[decision];
      const timestamp = nowFn();
      const safeNote = redactShutdownText(reviewerNotes, 500);

      const updated = {
        ...previous,
        verificationStatus: nextStatus,
        lastVerifiedAt: decision === 'approved' ? timestamp : previous.lastVerifiedAt,
        reviewerNotes: safeNote || previous.reviewerNotes || '',
      };

      records = records.map((r, i) => (i === index ? updated : r));

      const auditEntry = {
        id: `aud-psn-${auditLog.length + 1}`,
        at: timestamp,
        actorId: redactSecrets(actor?.id || 'verified-admin'),
        actorRole: actor?.role || 'admin',
        targetKind,
        targetId,
        decision,
        previousStatus: previous.verificationStatus,
        nextStatus,
        reason: cleanReason,
        reviewerNotes: safeNote,
      };
      auditLog = [...auditLog, auditEntry];

      return { record: updated, auditEntry };
    },

    getAuditLog() {
      if (enforceClientPermission) requirePermission('plannedShutdown.audit');
      return auditLog.map((entry) => ({ ...entry }));
    },
  };
}

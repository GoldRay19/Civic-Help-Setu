/**
 * Pure domain helpers for the Road Crash Victim Assistance and Emergency
 * Response Information Hub (#8038):
 * - Source freshness & unavailable-source assessment
 * - Strict HTTPS-only URL gating & safe tel: links (reusing safeContent.js)
 * - PII/plate/case-ID redaction for local-only factual note helper (reusing dataMinimization.js)
 * - Jurisdiction lookup with honest stale/unavailable fallback signaling
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import {
  HUB_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  POLICE_REPORTING_STEPS,
  PUBLIC_HOSPITAL_GUIDANCE,
  READINESS_CHECKLIST,
  VICTIM_ASSISTANCE_SERVICES,
} from './catalog.js';

const EXTRA_SENSITIVE_PATTERNS = [
  [/\b[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{7}\b/gi, '[REDACTED_DL]'],
  [/\b[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{4}\b/gi, '[REDACTED_VEHICLE_NO]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, '[REDACTED_UPI]'],
  [
    /\b(?:fir|mlc|edar|tms|dar|claim|policy|account|acct|a\/c|otp|pin|uhid|abha)\s*(?:no\.?|number|id|#|:)?\s*[:=-]?\s*[A-Z0-9/-]{4,24}\b/gi,
    '[REDACTED_CASE_ID]',
  ],
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function safeOfficialHttpsUrl(value) {
  const checked = safeHttpUrl(value);
  if (!checked || !checked.startsWith('https://')) return '';
  return checked;
}

export function safeHelplineHref(value) {
  return safeTelHref(value);
}

export function redactSensitiveNote(value, { max = 800 } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline: true });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

export function hasRedactedTokens(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return false;
  const cleaned = sanitizePlainText(rawValue, { max: 1200, multiline: true });
  return redactSensitiveNote(cleaned, { max: 1200 }) !== cleaned;
}

export function parseIsoDateUtc(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Evaluates an official source's live status against referenceDate & staleAfterDays.
 * Never invents URLs or treats missing/non-HTTPS/inaccessible entries as verified.
 */
export function assessSourceRecord(
  source,
  referenceDate = HUB_META.referenceDate,
  staleAfterDays = HUB_META.staleAfterDays,
) {
  if (!source) {
    return {
      status: 'unavailable',
      badgeLabel: 'Unavailable source',
      isAccessible: false,
      isStale: false,
      daysSinceVerified: null,
      safeUrl: '',
      warning: 'Source record is missing. Rely only on verified Pan-India emergency channels (112/108/1033).',
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.url);
  if (source.dataStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      badgeLabel: 'Source unavailable',
      isAccessible: false,
      isStale: false,
      daysSinceVerified: null,
      safeUrl: '',
      warning:
        source.note ||
        'Official source URL is unavailable or failed HTTPS validation. Do not rely on guessed links; use Pan-India channels (112 / 108 / 14555 / 15100).',
    };
  }

  const ref = parseIsoDateUtc(referenceDate);
  const verified = parseIsoDateUtc(source.lastVerifiedDate);
  const daysSinceVerified =
    ref && verified ? Math.floor((ref.getTime() - verified.getTime()) / MS_PER_DAY) : null;

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      badgeLabel: 'Conflicting / evolving',
      isAccessible: true,
      isStale: daysSinceVerified !== null && daysSinceVerified > staleAfterDays,
      daysSinceVerified,
      safeUrl,
      warning:
        'Official rules or judicial review status are evolving. Confirm current status with DLSA (15100) or the issuing authority.',
    };
  }

  const isStale =
    source.dataStatus === 'stale' ||
    daysSinceVerified === null ||
    daysSinceVerified > staleAfterDays;

  if (isStale) {
    return {
      status: 'stale',
      badgeLabel: daysSinceVerified !== null ? `Stale (${daysSinceVerified}d old)` : 'Stale / unverified date',
      isAccessible: true,
      isStale: true,
      daysSinceVerified,
      safeUrl,
      warning:
        'Last verification date exceeded the review window (180 days) or is missing. Re-verify directly on the official portal or via 112 / 14555 / 15100.',
    };
  }

  return {
    status: 'verified',
    badgeLabel: 'Verified',
    isAccessible: true,
    isStale: false,
    daysSinceVerified,
    safeUrl,
    warning: '',
  };
}

export function getJurisdictionSummary(code = 'ALL', sources = OFFICIAL_SOURCES, referenceDate = HUB_META.referenceDate) {
  const matched =
    JURISDICTIONS.find((j) => j.code === code) ||
    JURISDICTIONS.find((j) => j.code === 'ALL');

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const assessedSources = matched.sourceIds.map((id) => {
    const record = sourceMap.get(id) || null;
    return {
      source: record,
      assessment: assessSourceRecord(record, referenceDate),
    };
  });

  const hasUnavailable = assessedSources.some((entry) => entry.assessment.status === 'unavailable');
  const hasStale = assessedSources.some((entry) => entry.assessment.status === 'stale');
  const hasConflicting = assessedSources.some((entry) => entry.assessment.status === 'conflicting');

  let overallState = 'verified';
  if (hasUnavailable) overallState = 'unavailable';
  else if (hasStale) overallState = 'stale';
  else if (hasConflicting) overallState = 'conflicting';

  return {
    jurisdiction: matched,
    assessedSources,
    overallState,
    hasUnavailable,
    hasStale,
    hasConflicting,
    fallbackSources:
      hasUnavailable || hasStale
        ? ['src-erss-112', 'src-nha-pmrahat', 'src-nalsa']
            .map((id) => sourceMap.get(id))
            .filter(Boolean)
            .map((source) => ({ source, assessment: assessSourceRecord(source, referenceDate) }))
        : [],
  };
}

export function filterGuidanceByAudience(items, audience) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => {
    const list = item.audiences || item.audience || [];
    return list.length === 0 || list.includes(audience);
  });
}

export function filterSources({
  sources = OFFICIAL_SOURCES,
  query = '',
  jurisdictionCode = 'ALL',
  statusFilter = 'all',
  categoryFilter = 'all',
  referenceDate = HUB_META.referenceDate,
} = {}) {
  const q = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();

  return sources
    .map((source) => ({
      source,
      assessment: assessSourceRecord(source, referenceDate),
    }))
    .filter(({ source, assessment }) => {
      if (
        jurisdictionCode !== 'ALL' &&
        source.jurisdictionCode !== 'ALL' &&
        source.jurisdictionCode !== jurisdictionCode
      ) {
        return false;
      }
      if (statusFilter !== 'all' && assessment.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && source.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = `${source.title} ${source.authority} ${source.jurisdiction} ${source.note} ${source.category}`.toLowerCase();
      return haystack.includes(q);
    });
}

export function summarizeSourceHealth(sources = OFFICIAL_SOURCES, referenceDate = HUB_META.referenceDate) {
  return sources.reduce(
    (acc, source) => {
      const { status } = assessSourceRecord(source, referenceDate);
      acc.total += 1;
      if (status === 'verified') acc.verified += 1;
      else if (status === 'stale') acc.stale += 1;
      else if (status === 'conflicting') acc.conflicting += 1;
      else if (status === 'unavailable') acc.unavailable += 1;
      return acc;
    },
    { total: 0, verified: 0, stale: 0, conflicting: 0, unavailable: 0 },
  );
}

export function getScopedWorkflowData(audience = 'witness', jurisdictionCode = 'ALL', referenceDate = HUB_META.referenceDate) {
  return {
    jurisdictionSummary: getJurisdictionSummary(jurisdictionCode, OFFICIAL_SOURCES, referenceDate),
    hospitalGuidance: filterGuidanceByAudience(PUBLIC_HOSPITAL_GUIDANCE, audience),
    policeSteps: filterGuidanceByAudience(POLICE_REPORTING_STEPS, audience),
    assistanceServices: filterGuidanceByAudience(VICTIM_ASSISTANCE_SERVICES, audience),
    checklist: filterGuidanceByAudience(READINESS_CHECKLIST, audience),
  };
}

export function buildRedactedObservationSummary({
  audience = 'witness',
  jurisdictionCode = 'ALL',
  roadType = '',
  generalLocation = '',
  timeWindow = '',
  note = '',
} = {}) {
  const safeLocation = redactSensitiveNote(generalLocation, { max: 180 });
  const safeTime = redactSensitiveNote(timeWindow, { max: 100 });
  const safeNote = redactSensitiveNote(note, { max: 500 });
  const safeRoadType = sanitizePlainText(roadType, { max: 60, multiline: false });
  const jName = JURISDICTIONS.find((j) => j.code === jurisdictionCode)?.name || 'Pan-India (National Baseline)';

  return [
    'Road Crash Factual Reminder (LOCAL DRAFT — NOT SUBMITTED)',
    `Role: ${audience === 'family' ? 'Affected Family / Caregiver' : 'Witness / Good Samaritan'}`,
    `Jurisdiction: ${jName}`,
    `Road type: ${safeRoadType || 'Not specified'}`,
    `General public landmark: ${safeLocation || 'Not provided'}`,
    `Approximate time window: ${safeTime || 'Not provided'}`,
    `Factual note (redacted): ${safeNote || 'None'}`,
    'Safety & privacy check: No victim photos, faces, plates, personal IDs, or medical instructions included.',
  ].join('\n');
}

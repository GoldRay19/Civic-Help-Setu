/**
 * @file waterbodySafetyService.js
 * @description Pure domain engine for Public Waterbody Recreation Safety Notice
 * and Seasonal Access Restriction Directory (#4903).
 *
 * Works identically in browser (Vite) and plain Node ESM (api/[...path].js).
 * All relative imports carry explicit `.js` extensions and zero Node-only modules are used.
 */

import {
  ACTIVITY_TYPES,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_AUTHORITY_CONTACTS,
  FEATURE_SPEC,
  FRESHNESS_THRESHOLDS_DAYS,
  GLOSSARY_TERMS,
  INITIAL_COMMUNITY_OBSERVATIONS,
  MANAGING_AUTHORITIES,
  NON_OFFICIAL_OBSERVATION_DISCLAIMER,
  NOTICE_TYPES,
  OBSERVATION_CATEGORIES,
  REVIEW_STATES,
  SAFETY_PREPARATION_CHECKLIST,
  SCHEMA_VERSION,
  SENSITIVE_LOCATION_POLICY_NOTE,
  SENSITIVITY_CLASSIFICATIONS,
  SEVERITY_LEVELS,
  SEVERITY_PRIORITY,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  WATERBODY_SITES,
  WATERBODY_TYPES,
  OFFICIAL_NOTICES,
} from '../data/waterbodySafetyData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export {
  ACTIVITY_TYPES,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_AUTHORITY_CONTACTS,
  FEATURE_SPEC,
  FRESHNESS_THRESHOLDS_DAYS,
  GLOSSARY_TERMS,
  INITIAL_COMMUNITY_OBSERVATIONS,
  MANAGING_AUTHORITIES,
  NON_OFFICIAL_OBSERVATION_DISCLAIMER,
  NOTICE_TYPES,
  OBSERVATION_CATEGORIES,
  OFFICIAL_NOTICES,
  REVIEW_STATES,
  SAFETY_PREPARATION_CHECKLIST,
  SCHEMA_VERSION,
  SENSITIVE_LOCATION_POLICY_NOTE,
  SENSITIVITY_CLASSIFICATIONS,
  SEVERITY_LEVELS,
  SEVERITY_PRIORITY,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  WATERBODY_SITES,
  WATERBODY_TYPES,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const DECIMAL_COORD_RE = /(?<!\d)-?(?:[0-8]?\d(?:\.\d{3,})|90(?:\.0{3,})?)\s*,\s*-?(?:1[0-7]\d|[0-9]?\d)(?:\.\d{3,})/;
const DMS_COORD_RE = /\b\d{1,3}\s*°\s*\d{1,2}\s*['′]\s*\d{1,2}(?:\.\d+)?\s*["″]?\s*[NS]\b/i;
const SENSITIVE_LOCATION_PHRASE_RE = /\b(?:nesting\s+(?:site|island|bank|burrow|colony)\s+(?:gps|coord|pin|lat)|breeding\s+(?:shoal|ground)\s+(?:gps|coord)|intake\s+(?:tower|shaft)\s+(?:gps|coord|code)|spillway\s+gate\s+(?:code|pin|coord)|exact\s+(?:gps|coordinates?))\b/i;
const SENSITIVE_KEY_RE = /^(?:aadhaar|pan|otp|password|token|secret|phone|mobile|email|ifsc|bankaccount|bytes|buffer|filedata|rawbytes)$/i;
const RAW_COORDINATE_KEYS = new Set([
  'latitude',
  'longitude',
  'lat',
  'lng',
  'exactCoordinates',
  'gpsPin',
  'nestingSiteCoords',
  'restrictedPerimeterCoords',
]);
const RAW_DATA_URL_RE = /^data:[a-z0-9/+.-]+;base64,/i;
const PII_TEXT_PATTERNS = Object.freeze([
  /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/,
  /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
  /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/,
  /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/,
]);

const VALID_ACTIVITIES = new Set(ACTIVITY_TYPES.map((a) => a.id));
const VALID_NOTICE_TYPES = new Set(Object.values(NOTICE_TYPES));
const VALID_SEVERITIES = new Set(Object.values(SEVERITY_LEVELS));
const VALID_REVIEW_STATES = new Set(Object.values(REVIEW_STATES));
const VALID_OBSERVATION_CATEGORIES = new Set(OBSERVATION_CATEGORIES.map((c) => c.id));
const ALLOWED_MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);
const HIGH_AUTHORITY_TYPES = new Set(['irrigation_dam', 'disaster_management', 'emergency_rescue']);

function parseIsoDayMs(dayStr) {
  if (typeof dayStr !== 'string') return NaN;
  const trimmed = dayStr.trim().slice(0, 10);
  const match = ISO_DAY_RE.exec(trimmed);
  if (!match) return NaN;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return NaN;
  }
  return ms;
}

export function daysBetweenIso(earlierIso, laterIso) {
  const startMs = parseIsoDayMs(earlierIso);
  const endMs = parseIsoDayMs(laterIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return NaN;
  return Math.round((endMs - startMs) / 86400000);
}

export function computeStableId(prefix, value) {
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${prefix}-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function computeRecordFingerprint(record) {
  return computeStableId('fp', JSON.stringify(record)).replace(/^fp-/, '');
}

export function validateOfficialSourceUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, normalized: '', reason: 'Official source URL is required.' };
  }
  const trimmed = url.trim();
  // eslint-disable-next-line no-control-regex
  if (trimmed.length > 2048 || /[\s\u0000-\u001f]/.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Source URL contains invalid characters.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, normalized: '', reason: 'Official source URL must use https://.' };
    }
    if (parsed.username || parsed.password || !parsed.hostname) {
      return { valid: false, normalized: '', reason: 'Source URL must not embed credentials.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || IPV4_RE.test(host) || SHORTENER_HOST_RE.test(host)) {
      return { valid: false, normalized: '', reason: 'Shortened, local, or raw IP source URLs are rejected.' };
    }
    return { valid: true, normalized: parsed.href, reason: '' };
  } catch {
    return { valid: false, normalized: '', reason: 'Invalid source URL format.' };
  }
}

export function detectSensitiveLocationExposure(payload) {
  const findings = [];
  function walk(node, path) {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      if (DECIMAL_COORD_RE.test(node) || DMS_COORD_RE.test(node)) {
        findings.push(`${path}: exact GPS coordinates must not be included`);
      }
      if (SENSITIVE_LOCATION_PHRASE_RE.test(node)) {
        findings.push(`${path}: sensitive ecological or restricted micro-location detail must not be exposed`);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (RAW_COORDINATE_KEYS.has(k) && v !== null && v !== undefined && v !== '') {
          findings.push(`${path}.${k}: raw coordinate field prohibited`);
        }
        walk(v, `${path}.${k}`);
      }
    }
  }
  walk(payload, 'payload');
  return {
    exposed: findings.length > 0,
    findings,
  };
}

export function hasForbiddenWaterbodyPII(payload) {
  let detected = false;
  function walk(node, keyName = '') {
    if (detected || node === null || node === undefined) return;
    if (keyName && SENSITIVE_KEY_RE.test(keyName.trim())) {
      if (typeof node === 'string' && node.trim().length > 0) {
        detected = true;
        return;
      }
      if (Array.isArray(node) || (typeof node === 'object' && Object.keys(node).length > 0)) {
        detected = true;
        return;
      }
    }
    if (typeof node === 'string') {
      if (RAW_DATA_URL_RE.test(node.trim())) {
        detected = true;
        return;
      }
      for (const pat of PII_TEXT_PATTERNS) {
        if (pat.test(node)) {
          detected = true;
          return;
        }
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node === 'object') {
      if (typeof Uint8Array !== 'undefined' && node instanceof Uint8Array) {
        detected = true;
        return;
      }
      for (const [k, v] of Object.entries(node)) walk(v, k);
    }
  }
  walk(payload);
  return detected;
}

export function hasRawBinaryFields(payload) {
  if (!payload || typeof payload !== 'object') return false;
  let found = false;
  function walk(node, key = '') {
    if (found || node === null || node === undefined) return;
    if (/^(?:bytes|buffer|rawBytes|fileData|binary)$/i.test(key)) {
      found = true;
      return;
    }
    if (typeof node === 'string' && RAW_DATA_URL_RE.test(node.trim())) {
      found = true;
      return;
    }
    if (typeof Uint8Array !== 'undefined' && node instanceof Uint8Array) {
      found = true;
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item));
      return;
    }
    if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, k);
    }
  }
  walk(payload);
  return found;
}

/**
 * Projects a waterbody record for public consumption, enforcing redaction of
 * exact GPS coordinates for ecologically sensitive and restricted zones.
 */
export function sanitizePublicWaterbodyProjection(site, authorities = MANAGING_AUTHORITIES) {
  if (!site || typeof site !== 'object') return null;
  const authMap = new Map(authorities.map((a) => [a.id, a]));
  const isSensitive =
    site.coordinatesRedacted === true ||
    site.sensitivityClassification === SENSITIVITY_CLASSIFICATIONS.ECOLOGICALLY_SENSITIVE ||
    site.sensitivityClassification === SENSITIVITY_CLASSIFICATIONS.RESTRICTED_SECURITY_ZONE;

  const clean = {
    id: sanitizePlainText(site.id || '', { max: 80, multiline: false }),
    name: sanitizePlainText(site.name || '', { max: 180, multiline: false }),
    waterbodyType: sanitizePlainText(site.waterbodyType || 'urban_lake', { max: 40, multiline: false }),
    jurisdiction: sanitizePlainText(site.jurisdiction || '', { max: 80, multiline: false }),
    stateCode: sanitizePlainText(site.stateCode || '', { max: 16, multiline: false }),
    district: sanitizePlainText(site.district || '', { max: 80, multiline: false }),
    publicAccessZone: sanitizePlainText(site.publicAccessZone || '', { max: 220, multiline: false }),
    sensitivityClassification: site.sensitivityClassification || SENSITIVITY_CLASSIFICATIONS.PUBLIC_OPEN,
    coordinatesRedacted: isSensitive,
    geoPrecision: isSensitive ? 'zone_only' : site.geoPrecision || 'public_access_gate',
    withheldLocationNotice: isSensitive
      ? sanitizePlainText(site.withheldLocationNotice || SENSITIVE_LOCATION_POLICY_NOTE, { max: 400 })
      : '',
    managingAuthorities: (site.managingAuthorityIds || [])
      .map((id) => authMap.get(id))
      .filter(Boolean)
      .map((a) => ({ ...a })),
    managingAuthorityIds: [...(site.managingAuthorityIds || [])],
    supportedActivities: (site.supportedActivities || []).filter((a) => VALID_ACTIVITIES.has(a)),
    accessibility: site.accessibility || { verified: false, features: [] },
    publicFacilities: site.publicFacilities || { verified: false, items: [] },
    emergencyContacts: Array.isArray(site.emergencyContacts) ? site.emergencyContacts.map((c) => ({ ...c })) : [],
  };

  // Defense in depth: ensure no coordinate-like property survives projection.
  for (const rawKey of RAW_COORDINATE_KEYS) {
    if (rawKey in clean) delete clean[rawKey];
  }
  return clean;
}

/**
 * Evaluates notice freshness & staleness.
 * Stale notices are explicitly flagged and never silently treated as current.
 */
export function evaluateNoticeFreshness(notice, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!notice || typeof notice !== 'object') {
    return {
      stale: true,
      expired: false,
      upcoming: false,
      freshnessStatus: 'unverified_source',
      reason: 'Missing notice metadata.',
      ageDays: null,
      thresholdDays: 30,
    };
  }

  const refDate = ISO_DAY_RE.test(String(referenceDate || '').slice(0, 10))
    ? String(referenceDate).slice(0, 10)
    : DEFAULT_REFERENCE_DATE;

  const urlCheck = validateOfficialSourceUrl(notice.sourceUrl);
  const hasIssuer = typeof notice.issuerName === 'string' && notice.issuerName.trim().length > 0;
  const effectiveFromMs = parseIsoDayMs(notice.effectiveFrom);
  const effectiveUntilMs = notice.effectiveUntil ? parseIsoDayMs(notice.effectiveUntil) : NaN;
  const lastVerifiedMs = parseIsoDayMs(notice.lastVerifiedAt);
  const refMs = parseIsoDayMs(refDate);

  const thresholdDays =
    Number.isFinite(Number(notice.stalenessWindowDays)) && Number(notice.stalenessWindowDays) > 0
      ? Number(notice.stalenessWindowDays)
      : FRESHNESS_THRESHOLDS_DAYS[notice.severity] ||
        FRESHNESS_THRESHOLDS_DAYS[notice.noticeType] ||
        30;

  if (!hasIssuer || !urlCheck.valid || !Number.isFinite(effectiveFromMs)) {
    return {
      stale: true,
      expired: false,
      upcoming: false,
      freshnessStatus: 'unverified_source',
      reason: 'Missing issuer, effective date, or valid HTTPS official source URL.',
      ageDays: null,
      thresholdDays,
    };
  }

  if (Number.isFinite(effectiveUntilMs) && refMs > effectiveUntilMs) {
    const expiredByDays = daysBetweenIso(notice.effectiveUntil, refDate);
    return {
      stale: true,
      expired: true,
      upcoming: false,
      freshnessStatus: 'expired_stale',
      reason: `Notice effective period ended on ${notice.effectiveUntil} (${expiredByDays} day(s) ago). Flagged stale — verify current order with issuing authority.`,
      ageDays: Number.isFinite(lastVerifiedMs) ? daysBetweenIso(notice.lastVerifiedAt, refDate) : null,
      thresholdDays,
    };
  }

  if (refMs < effectiveFromMs) {
    return {
      stale: false,
      expired: false,
      upcoming: true,
      freshnessStatus: 'scheduled_upcoming',
      reason: `Scheduled to take effect on ${notice.effectiveFrom}.`,
      ageDays: Number.isFinite(lastVerifiedMs) ? daysBetweenIso(notice.lastVerifiedAt, refDate) : 0,
      thresholdDays,
    };
  }

  if (!Number.isFinite(lastVerifiedMs)) {
    return {
      stale: true,
      expired: false,
      upcoming: false,
      freshnessStatus: 'verification_stale',
      reason: 'Last source verification date is missing; cannot treat notice as confirmed current.',
      ageDays: null,
      thresholdDays,
    };
  }

  const ageDays = daysBetweenIso(notice.lastVerifiedAt, refDate);
  if (ageDays > thresholdDays) {
    return {
      stale: true,
      expired: false,
      upcoming: false,
      freshnessStatus: 'verification_stale',
      reason: `Source last verified ${ageDays} day(s) ago (exceeds ${thresholdDays}-day freshness window). Verify with authority before relying on it.`,
      ageDays,
      thresholdDays,
    };
  }

  return {
    stale: false,
    expired: false,
    upcoming: false,
    freshnessStatus: 'current',
    reason: `Verified within ${thresholdDays}-day window (${Math.max(0, ageDays)} day(s) old).`,
    ageDays: Math.max(0, ageDays),
    thresholdDays,
  };
}

function noticeSortKey(n) {
  return `${String(n.effectiveFrom || '0000-00-00')}|${String(n.issuedAt || '0000-00-00')}|${String(n.id || '')}`;
}

function isProtectedImmediateDanger(notice, authoritiesMap) {
  if (notice.severity !== SEVERITY_LEVELS.IMMEDIATE_DANGER) return false;
  const auth = authoritiesMap.get(notice.authorityId);
  return !auth || HIGH_AUTHORITY_TYPES.has(auth.authorityType);
}

/**
 * Detects superseded notices without deleting historical records.
 * Returns annotated notices sorted chronologically (newest first) with full lineage.
 */
export function detectSupersededNotices(
  notices = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  authorities = MANAGING_AUTHORITIES
) {
  const authoritiesMap = new Map(authorities.map((a) => [a.id, a]));
  const eligible = notices.filter(
    (n) =>
      n &&
      (n.verificationStatus === REVIEW_STATES.VERIFIED ||
        n.verificationStatus === REVIEW_STATES.APPROVED ||
        !n.verificationStatus)
  );
  const chronological = [...eligible].sort((a, b) => noticeSortKey(a).localeCompare(noticeSortKey(b)));
  const annotations = new Map();

  for (const notice of chronological) {
    annotations.set(notice.id, {
      superseded: false,
      supersededBy: null,
      supersededAt: null,
      supersededReason: '',
    });
  }

  const byId = new Map(chronological.map((n) => [n.id, n]));

  // Pass 1: Explicit supersession links (`supersedesNoticeId`)
  for (const newer of chronological) {
    if (!newer.supersedesNoticeId) continue;
    const target = byId.get(newer.supersedesNoticeId);
    if (!target || target.id === newer.id || target.waterbodyId !== newer.waterbodyId) continue;
    if (noticeSortKey(newer) >= noticeSortKey(target)) {
      annotations.set(target.id, {
        superseded: true,
        supersededBy: newer.id,
        supersededAt: newer.effectiveFrom || newer.issuedAt || referenceDate,
        supersededReason: `Explicitly superseded by ${newer.title} (${newer.sourceRefNumber || newer.id}).`,
      });
    }
  }

  // Pass 2: Contextual lifecycle supersession (e.g., newer reopening or replacement order for overlapping activities)
  for (let i = 0; i < chronological.length; i += 1) {
    const older = chronological[i];
    if (annotations.get(older.id)?.superseded) continue;

    const olderActivities = new Set(older.affectedActivities || []);
    for (let j = i + 1; j < chronological.length; j += 1) {
      const newer = chronological[j];
      if (newer.waterbodyId !== older.waterbodyId) continue;

      const newerActs = newer.affectedActivities || [];
      const coversAllOlder =
        olderActivities.size > 0 && [...olderActivities].every((act) => newerActs.includes(act));
      if (!coversAllOlder) continue;

      const sameAuthority = newer.authorityId && newer.authorityId === older.authorityId;
      const newerStartsAfterOlder =
        parseIsoDayMs(newer.effectiveFrom) > parseIsoDayMs(older.effectiveFrom) ||
        parseIsoDayMs(newer.issuedAt) > parseIsoDayMs(older.issuedAt);

      if (!newerStartsAfterOlder) continue;

      // Safety invariant: a non-dam/non-disaster agency's routine reopening never silently supersedes an active immediate_danger order.
      if (isProtectedImmediateDanger(older, authoritiesMap) && !sameAuthority) {
        continue;
      }

      const isReopeningSupersedingRestriction =
        newer.noticeType === NOTICE_TYPES.REOPENING &&
        (older.noticeType === NOTICE_TYPES.CLOSURE ||
          older.noticeType === NOTICE_TYPES.WARNING ||
          older.noticeType === NOTICE_TYPES.SEASONAL_RESTRICTION);

      const isSameAuthorityReplacement =
        sameAuthority &&
        (newer.noticeType === NOTICE_TYPES.CLOSURE ||
          newer.noticeType === NOTICE_TYPES.REOPENING ||
          newer.noticeType === older.noticeType);

      if (isReopeningSupersedingRestriction || isSameAuthorityReplacement) {
        annotations.set(older.id, {
          superseded: true,
          supersededBy: newer.id,
          supersededAt: newer.effectiveFrom || newer.issuedAt || referenceDate,
          supersededReason: `Superseded by subsequent ${newer.noticeType.replace('_', ' ')} notice from ${newer.issuerName}.`,
        });
        break;
      }
    }
  }

  return notices
    .map((notice) => {
      const sup = annotations.get(notice.id) || {
        superseded: false,
        supersededBy: null,
        supersededAt: null,
        supersededReason: '',
      };
      const freshness = evaluateNoticeFreshness(notice, referenceDate);
      return {
        ...notice,
        ...sup,
        freshness,
        effectivePeriodLabel: notice.effectiveUntil
          ? `${notice.effectiveFrom} to ${notice.effectiveUntil}`
          : `From ${notice.effectiveFrom} (until further notice)`,
        lifecycleState: sup.superseded
          ? 'superseded'
          : freshness.upcoming
            ? 'upcoming'
            : freshness.stale
              ? 'stale_flagged'
              : 'current_active',
      };
    })
    .sort((a, b) => noticeSortKey(b).localeCompare(noticeSortKey(a)));
}

/**
 * Evaluates activity-specific restrictions for a selected waterbody.
 * Enforces multi-authority conservative safety resolution and guarantees
 * stale notices are flagged and NEVER silently treated as current.
 */
export function evaluateActivityRestrictions(
  site,
  notices = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  authorities = MANAGING_AUTHORITIES
) {
  if (!site) return {};
  const siteNotices = detectSupersededNotices(
    notices.filter((n) => n.waterbodyId === site.id),
    referenceDate,
    authorities
  );

  const result = {};
  const activities = site.supportedActivities?.length
    ? site.supportedActivities
    : ACTIVITY_TYPES.map((a) => a.id);

  for (const activityId of activities) {
    const meta = ACTIVITY_TYPES.find((a) => a.id === activityId) || { id: activityId, label: activityId };
    const relevant = siteNotices.filter((n) => (n.affectedActivities || []).includes(activityId));
    const superseded = relevant.filter((n) => n.superseded);
    const nonSuperseded = relevant.filter((n) => !n.superseded);

    const currentActive = nonSuperseded.filter((n) => n.freshness.freshnessStatus === 'current');
    const staleNotices = nonSuperseded.filter((n) => n.freshness.stale);
    const upcomingNotices = nonSuperseded.filter((n) => n.freshness.upcoming);

    if (currentActive.length > 0) {
      const sortedBySeverity = [...currentActive].sort(
        (a, b) => (SEVERITY_PRIORITY[b.severity] || 0) - (SEVERITY_PRIORITY[a.severity] || 0)
      );
      const controlling = sortedBySeverity[0];
      const severities = new Set(currentActive.map((n) => n.severity));
      const authorityConflict =
        severities.size > 1 &&
        (severities.has(SEVERITY_LEVELS.OPEN) || severities.has(SEVERITY_LEVELS.CAUTION)) &&
        (severities.has(SEVERITY_LEVELS.CLOSED) ||
          severities.has(SEVERITY_LEVELS.RESTRICTED) ||
          severities.has(SEVERITY_LEVELS.IMMEDIATE_DANGER));

      result[activityId] = {
        activityId,
        label: meta.label,
        status: controlling.severity,
        staleFlagged: staleNotices.length > 0,
        authorityConflict,
        immediateDanger: controlling.severity === SEVERITY_LEVELS.IMMEDIATE_DANGER,
        controllingNotice: controlling,
        activeNotices: sortedBySeverity,
        staleNotices,
        upcomingNotices,
        supersededNotices: superseded,
        issuers: [...new Set(sortedBySeverity.map((n) => n.issuerName))],
        summaryReason: authorityConflict
          ? `Multiple authorities have overlapping notices; most protective restriction (${controlling.severity.replace('_', ' ')}) from ${controlling.issuerName} applies.`
          : controlling.summary,
      };
    } else if (staleNotices.length > 0) {
      // NEVER silently treat stale/expired notices as current or open!
      const latestStale = staleNotices[0];
      result[activityId] = {
        activityId,
        label: meta.label,
        status: 'unconfirmed_stale',
        staleFlagged: true,
        authorityConflict: false,
        immediateDanger: false,
        controllingNotice: latestStale,
        activeNotices: [],
        staleNotices,
        upcomingNotices,
        supersededNotices: superseded,
        issuers: [...new Set(staleNotices.map((n) => n.issuerName))],
        summaryReason: `Stale notice warning: ${latestStale.freshness.reason}`,
      };
    } else {
      result[activityId] = {
        activityId,
        label: meta.label,
        status: 'unconfirmed_stale',
        staleFlagged: true,
        authorityConflict: false,
        immediateDanger: false,
        controllingNotice: null,
        activeNotices: [],
        staleNotices: [],
        upcomingNotices,
        supersededNotices: superseded,
        issuers: [],
        summaryReason:
          upcomingNotices.length > 0
            ? `No active current notice; upcoming order takes effect ${upcomingNotices[0].effectiveFrom}. Verify on-site signage before entry.`
            : 'No verified current notice on record for this activity. Do not assume safe access without verifying official local signage.',
      };
    }
  }

  return result;
}

/**
 * Evaluates whether a site or selected activity has an active immediate-danger notice
 * and assembles direct emergency authority guidance.
 */
export function evaluateImmediateDanger(
  site,
  activityRestrictions = {},
  notices = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const siteNotices = detectSupersededNotices(
    notices.filter((n) => n.waterbodyId === site?.id),
    referenceDate
  );
  const dangerNotices = siteNotices.filter(
    (n) =>
      !n.superseded &&
      !n.freshness.upcoming &&
      n.severity === SEVERITY_LEVELS.IMMEDIATE_DANGER
  );

  const affectedActivities = new Set();
  for (const act of Object.values(activityRestrictions)) {
    if (act.immediateDanger) affectedActivities.add(act.activityId);
  }
  for (const dn of dangerNotices) {
    for (const act of dn.affectedActivities || []) affectedActivities.add(act);
  }

  const active = dangerNotices.length > 0 || affectedActivities.size > 0;
  const siteContacts = Array.isArray(site?.emergencyContacts) ? site.emergencyContacts : [];

  return {
    active,
    dangerNotices,
    affectedActivities: [...affectedActivities],
    guidance: active
      ? 'IMMEDIATE DANGER: Stay out of the water and clear of shoreline embankments. Follow emergency sirens and contact disaster/rescue authorities immediately.'
      : '',
    emergencyAuthorities: [...EMERGENCY_AUTHORITY_CONTACTS, ...siteContacts],
  };
}

/**
 * Filters public observations strictly retaining non-official framing.
 */
export function projectPublicObservations(observations = [], waterbodyId = null, includePending = false) {
  return observations
    .filter((o) => {
      if (!o || (waterbodyId && o.waterbodyId !== waterbodyId)) return false;
      if (includePending) return o.moderationStatus !== REVIEW_STATES.REJECTED && o.moderationStatus !== REVIEW_STATES.RETIRED;
      return o.moderationStatus === REVIEW_STATES.APPROVED || o.moderationStatus === REVIEW_STATES.VERIFIED;
    })
    .map((o) => ({
      ...o,
      origin: 'community_observation',
      official: false,
      nonOfficialBanner: NON_OFFICIAL_OBSERVATION_DISCLAIMER,
    }))
    .sort((a, b) => String(b.observedDate || b.submittedAt || '').localeCompare(String(a.observedDate || a.submittedAt || '')));
}

/**
 * Main directory search, multi-authority projection, and restriction evaluation helper.
 */
export function searchAndFilterWaterbodyDirectory({
  sites = WATERBODY_SITES,
  notices = OFFICIAL_NOTICES,
  authorities = MANAGING_AUTHORITIES,
  observations = INITIAL_COMMUNITY_OBSERVATIONS,
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const query = sanitizePlainText(filters.query || '', { max: 120, multiline: false }).toLowerCase();
  const jurisdiction = filters.jurisdiction || 'All';
  const authorityId = filters.authorityId || 'All';
  const activityType = filters.activityType || 'All';
  const accessStatus = filters.accessStatus || 'All';
  const waterbodyType = filters.waterbodyType || 'All';

  const evaluatedSites = sites
    .map((rawSite) => {
      const site = sanitizePublicWaterbodyProjection(rawSite, authorities);
      const noticeHistory = detectSupersededNotices(
        notices.filter((n) => n.waterbodyId === site.id),
        referenceDate,
        authorities
      );
      const activityRestrictions = evaluateActivityRestrictions(site, noticeHistory, referenceDate, authorities);
      const immediateDanger = evaluateImmediateDanger(site, activityRestrictions, noticeHistory, referenceDate);
      const approvedObservations = projectPublicObservations(observations, site.id, false);
      const staleNoticeCount = noticeHistory.filter((n) => !n.superseded && n.freshness.stale).length;
      const supersededNoticeCount = noticeHistory.filter((n) => n.superseded).length;
      const activeNoticeCount = noticeHistory.filter((n) => !n.superseded && n.freshness.freshnessStatus === 'current').length;

      return {
        ...site,
        noticeHistory,
        activityRestrictions,
        immediateDanger,
        approvedObservations,
        stats: {
          activeNoticeCount,
          staleNoticeCount,
          supersededNoticeCount,
          observationCount: approvedObservations.length,
        },
      };
    })
    .filter((entry) => {
      if (jurisdiction !== 'All' && entry.jurisdiction !== jurisdiction) return false;
      if (waterbodyType !== 'All' && entry.waterbodyType !== waterbodyType) return false;
      if (authorityId !== 'All' && !entry.managingAuthorityIds.includes(authorityId)) return false;
      if (activityType !== 'All' && !entry.supportedActivities.includes(activityType)) return false;
      if (accessStatus !== 'All') {
        if (accessStatus === 'immediate_danger' && !entry.immediateDanger.active) return false;
        if (accessStatus === 'stale_flagged' && entry.stats.staleNoticeCount === 0) return false;
        if (
          accessStatus !== 'immediate_danger' &&
          accessStatus !== 'stale_flagged' &&
          !Object.values(entry.activityRestrictions).some((r) => r.status === accessStatus)
        ) {
          return false;
        }
      }
      if (query) {
        const haystack = [
          entry.name,
          entry.jurisdiction,
          entry.district,
          entry.publicAccessZone,
          ...entry.managingAuthorities.map((a) => a.name),
          ...entry.noticeHistory.map((n) => `${n.title} ${n.summary} ${n.sourceRefNumber || ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

  return {
    referenceDate,
    totalSites: sites.length,
    filteredSites: evaluatedSites,
    authorities: authorities.map((a) => ({ ...a })),
  };
}

export function validateNoticeSubmission(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, code: 'invalid_payload', errors: ['Notice submission payload is required.'] };
  }
  if (hasRawBinaryFields(input)) {
    return { valid: false, code: 'raw_file_rejected', errors: ['Raw binary files or base64 blobs are not allowed.'] };
  }
  if (hasForbiddenWaterbodyPII(input)) {
    return { valid: false, code: 'personal_data_rejected', errors: ['Personal identifiers (Aadhaar, PAN, phone, email, tokens) are strictly prohibited.'] };
  }
  const locCheck = detectSensitiveLocationExposure(input);
  if (locCheck.exposed) {
    return { valid: false, code: 'sensitive_location_rejected', errors: locCheck.findings };
  }

  const waterbodyId = sanitizePlainText(input.waterbodyId || '', { max: 80, multiline: false });
  const issuerName = sanitizePlainText(input.issuerName || '', { max: 160, multiline: false });
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 80, multiline: false });
  const noticeType = sanitizePlainText(input.noticeType || '', { max: 40, multiline: false });
  const severity = sanitizePlainText(input.severity || '', { max: 40, multiline: false });
  const title = sanitizePlainText(input.title || '', { max: 180, multiline: false });
  const summary = sanitizePlainText(input.summary || '', { max: 600 });
  const effectiveFrom = sanitizePlainText(input.effectiveFrom || '', { max: 20, multiline: false });
  const effectiveUntil = input.effectiveUntil
    ? sanitizePlainText(input.effectiveUntil, { max: 20, multiline: false })
    : '';
  const sourceTitle = sanitizePlainText(input.sourceTitle || '', { max: 200, multiline: false });
  const sourceRefNumber = sanitizePlainText(input.sourceRefNumber || '', { max: 80, multiline: false });

  if (!waterbodyId) errors.push('waterbodyId is required.');
  if (issuerName.length < 3) errors.push('Issuer authority name is required.');
  if (!jurisdiction) errors.push('Jurisdiction is required.');
  if (!VALID_NOTICE_TYPES.has(noticeType)) errors.push('Invalid noticeType.');
  if (!VALID_SEVERITIES.has(severity)) errors.push('Invalid severity.');
  if (title.length < 6) errors.push('Notice title must be at least 6 characters.');
  if (summary.length < 10) errors.push('Notice summary must be at least 10 characters.');
  if (!Number.isFinite(parseIsoDayMs(effectiveFrom))) errors.push('Valid effectiveFrom date (YYYY-MM-DD) is required.');
  if (effectiveUntil && !Number.isFinite(parseIsoDayMs(effectiveUntil))) {
    errors.push('effectiveUntil must be YYYY-MM-DD when provided.');
  }
  if (
    effectiveUntil &&
    Number.isFinite(parseIsoDayMs(effectiveFrom)) &&
    Number.isFinite(parseIsoDayMs(effectiveUntil)) &&
    parseIsoDayMs(effectiveUntil) < parseIsoDayMs(effectiveFrom)
  ) {
    errors.push('effectiveUntil cannot precede effectiveFrom.');
  }
  const activities = Array.isArray(input.affectedActivities)
    ? input.affectedActivities.filter((a) => VALID_ACTIVITIES.has(a))
    : [];
  if (activities.length === 0) errors.push('At least one valid affected activity type is required.');

  const urlCheck = validateOfficialSourceUrl(input.sourceUrl);
  if (!urlCheck.valid) errors.push(urlCheck.reason);

  if (errors.length > 0) {
    return { valid: false, code: 'validation_error', errors };
  }

  return {
    valid: true,
    code: 'ok',
    errors: [],
    normalized: {
      waterbodyId,
      authorityId: sanitizePlainText(input.authorityId || 'auth-community-lead', { max: 80, multiline: false }),
      issuerName,
      jurisdiction,
      noticeType,
      severity,
      title,
      summary,
      affectedActivities: [...new Set(activities)],
      effectiveFrom,
      effectiveUntil: effectiveUntil || null,
      issuedAt: sanitizePlainText(input.issuedAt || effectiveFrom, { max: 20, multiline: false }),
      lastVerifiedAt: sanitizePlainText(input.lastVerifiedAt || effectiveFrom, { max: 20, multiline: false }),
      stalenessWindowDays: FRESHNESS_THRESHOLDS_DAYS[severity] || FRESHNESS_THRESHOLDS_DAYS[noticeType] || 30,
      sourceTitle: sourceTitle || `${issuerName} Notice`,
      sourceRefNumber,
      sourceUrl: urlCheck.normalized,
      supersedesNoticeId: input.supersedesNoticeId
        ? sanitizePlainText(input.supersedesNoticeId, { max: 80, multiline: false })
        : null,
    },
  };
}

export function validateCommunityObservationSubmission(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, code: 'invalid_payload', errors: ['Observation payload is required.'] };
  }
  if (hasRawBinaryFields(input)) {
    return { valid: false, code: 'raw_file_rejected', errors: ['Raw binary files or base64 uploads are not allowed.'] };
  }
  if (hasForbiddenWaterbodyPII(input)) {
    return { valid: false, code: 'personal_data_rejected', errors: ['Personal data (names, phone numbers, emails, Aadhaar, PAN) must not be submitted.'] };
  }
  const locCheck = detectSensitiveLocationExposure(input);
  if (locCheck.exposed) {
    return {
      valid: false,
      code: 'sensitive_location_rejected',
      errors: [
        'Exact GPS coordinates or sensitive ecological/restricted micro-location details are blocked. Describe only the public gate or landmark.',
      ],
    };
  }

  const waterbodyId = sanitizePlainText(input.waterbodyId || '', { max: 80, multiline: false });
  const category = sanitizePlainText(input.category || '', { max: 64, multiline: false });
  const coarseZone = sanitizePlainText(input.coarseZone || '', { max: 140, multiline: false });
  const observedDate = sanitizePlainText(input.observedDate || DEFAULT_REFERENCE_DATE, { max: 20, multiline: false });
  const note = sanitizePlainText(input.note || '', { max: 500 });
  const evidenceRef = sanitizePlainText(input.evidenceRef || '', { max: 160, multiline: false });

  if (!waterbodyId) errors.push('waterbodyId is required.');
  if (!VALID_OBSERVATION_CATEGORIES.has(category)) errors.push('Valid observation category is required.');
  if (coarseZone.length < 3) errors.push('Coarse public zone/landmark (no exact GPS) is required.');
  if (!Number.isFinite(parseIsoDayMs(observedDate))) errors.push('Valid observedDate (YYYY-MM-DD) is required.');
  if (note.length < 10) errors.push('Observation note must be at least 10 characters.');

  if (errors.length > 0) {
    return { valid: false, code: 'validation_error', errors };
  }

  return {
    valid: true,
    code: 'ok',
    errors: [],
    normalized: {
      waterbodyId,
      origin: 'community_observation',
      official: false,
      category,
      coarseZone,
      observedDate,
      note,
      evidenceRef,
    },
  };
}

function normalizeAuditRole(actor) {
  const role = typeof actor?.role === 'string' ? actor.role.trim().toLowerCase() : '';
  return ALLOWED_MODERATION_ROLES.has(role) ? role : '';
}

function computeAuditHash(entry, prevHash) {
  return computeStableId('aud', `${prevHash}|${JSON.stringify(entry)}`).replace(/^aud-/, '');
}

/**
 * Governance engine managing unverified notice submissions, community observations,
 * duplicate suppression, RBAC moderation, appeals, and hash-chained audit logs.
 */
export function createWaterbodySafetyGovernanceEngine({
  initialNotices = OFFICIAL_NOTICES,
  initialObservations = INITIAL_COMMUNITY_OBSERVATIONS,
  initialAudit = [],
  enforceClientPermission = false,
} = {}) {
  const notices = new Map(initialNotices.map((n) => [n.id, structuredClone(n)]));
  const observations = new Map(initialObservations.map((o) => [o.id, structuredClone(o)]));
  const auditLog = [...initialAudit.map((a) => structuredClone(a))];

  function appendAudit(actor, action, targetKind, targetId, detail = '') {
    const prevHash = auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const base = {
      id: computeStableId('audit', `${Date.now()}-${auditLog.length}-${targetId}-${action}`),
      at: new Date().toISOString(),
      actorId: sanitizePlainText(actor?.id || actor?.actorId || 'system', { max: 64, multiline: false }),
      actorRole: normalizeAuditRole(actor) || 'system',
      action,
      targetKind,
      targetId,
      detail: minimizeForExternal(sanitizePlainText(detail, { max: 240 })),
      prevHash,
    };
    const entryHash = computeAuditHash(base, prevHash);
    const full = { ...base, entryHash };
    auditLog.push(full);
    return structuredClone(full);
  }

  return {
    listNotices() {
      return Array.from(notices.values()).map((n) => structuredClone(n));
    },

    listObservations() {
      return Array.from(observations.values()).map((o) => structuredClone(o));
    },

    submitNoticeLead(input, actor = null) {
      const check = validateNoticeSubmission(input);
      if (!check.valid) return { ok: false, code: check.code, errors: check.errors };
      const fp = computeRecordFingerprint({
        kind: 'notice',
        waterbodyId: check.normalized.waterbodyId,
        sourceRefNumber: check.normalized.sourceRefNumber,
        effectiveFrom: check.normalized.effectiveFrom,
        title: check.normalized.title.toLowerCase(),
      });
      for (const existing of notices.values()) {
        if (existing.fingerprint === fp) {
          return { ok: false, code: 'duplicate_submission', errors: ['A matching notice submission already exists.'] };
        }
      }
      const id = computeStableId('ntc', fp);
      const record = {
        ...check.normalized,
        id,
        fingerprint: fp,
        verificationStatus: REVIEW_STATES.AWAITING_VERIFICATION,
        submittedAt: new Date().toISOString(),
        submittedByRef: actor?.actorId ? computeStableId('sub', actor.actorId) : 'public-anonymous',
      };
      notices.set(id, record);
      return { ok: true, notice: structuredClone(record) };
    },

    submitCommunityObservation(input, actor = null) {
      const check = validateCommunityObservationSubmission(input);
      if (!check.valid) return { ok: false, code: check.code, errors: check.errors };
      const fp = computeRecordFingerprint({
        kind: 'observation',
        waterbodyId: check.normalized.waterbodyId,
        category: check.normalized.category,
        observedDate: check.normalized.observedDate,
        note: check.normalized.note.toLowerCase(),
      });
      for (const existing of observations.values()) {
        if (existing.fingerprint === fp) {
          return { ok: false, code: 'duplicate_submission', errors: ['A matching community observation already exists.'] };
        }
      }
      const id = computeStableId('obs', fp);
      const record = {
        ...check.normalized,
        id,
        fingerprint: fp,
        moderationStatus: REVIEW_STATES.AWAITING_VERIFICATION,
        submittedAt: new Date().toISOString(),
        submittedByRef: actor?.actorId ? computeStableId('obsref', actor.actorId) : 'public-anonymous',
      };
      observations.set(id, record);
      return { ok: true, observation: structuredClone(record) };
    },

    getReviewQueue(actor) {
      if (enforceClientPermission) requirePermission('waterbodySafetyDirectory.review');
      if (!normalizeAuditRole(actor)) {
        const err = new Error('Forbidden: moderator role required.');
        err.code = 'FORBIDDEN';
        throw err;
      }
      return {
        notices: Array.from(notices.values())
          .filter((n) => n.verificationStatus !== REVIEW_STATES.VERIFIED)
          .map((n) => structuredClone(n)),
        observations: Array.from(observations.values()).map((o) => structuredClone(o)),
      };
    },

    moderateItem(actor, { targetKind, targetId, decision, reason = '' } = {}) {
      if (enforceClientPermission) requirePermission('waterbodySafetyDirectory.review');
      if (!normalizeAuditRole(actor)) {
        const err = new Error('Forbidden: moderator role required.');
        err.code = 'FORBIDDEN';
        throw err;
      }
      if (!VALID_REVIEW_STATES.has(decision)) {
        return { ok: false, code: 'invalid_decision', error: 'Invalid moderation decision.' };
      }
      const cleanReason = sanitizePlainText(reason, { max: 300 });
      if (cleanReason.length < 4) {
        return { ok: false, code: 'reason_required', error: 'Moderation reason (min 4 chars) is required.' };
      }

      if (targetKind === 'notice') {
        const item = notices.get(targetId);
        if (!item) return { ok: false, code: 'not_found', error: 'Notice not found.' };
        const updated = {
          ...item,
          verificationStatus: decision,
          moderatorNote: cleanReason,
          moderatedAt: new Date().toISOString(),
        };
        notices.set(targetId, updated);
        const audit = appendAudit(actor, `moderate_notice_${decision}`, 'notice', targetId, cleanReason);
        return { ok: true, item: structuredClone(updated), audit };
      }

      if (targetKind === 'observation') {
        const item = observations.get(targetId);
        if (!item) return { ok: false, code: 'not_found', error: 'Observation not found.' };
        const updated = {
          ...item,
          moderationStatus: decision,
          moderatorNote: cleanReason,
          moderatedAt: new Date().toISOString(),
        };
        observations.set(targetId, updated);
        const audit = appendAudit(actor, `moderate_observation_${decision}`, 'observation', targetId, cleanReason);
        return { ok: true, item: structuredClone(updated), audit };
      }

      return { ok: false, code: 'invalid_target_kind', error: 'targetKind must be notice or observation.' };
    },

    getAuditLog(actor) {
      if (enforceClientPermission) requirePermission('waterbodySafetyDirectory.audit');
      if (!normalizeAuditRole(actor)) {
        const err = new Error('Forbidden: audit role required.');
        err.code = 'FORBIDDEN';
        throw err;
      }
      return auditLog.map((a) => structuredClone(a));
    },
  };
}

export function createDefaultFilters() {
  return {
    query: '',
    jurisdiction: 'All',
    authorityId: 'All',
    waterbodyType: 'All',
    activityType: 'All',
    accessStatus: 'All',
  };
}

export function createDefaultWaterbodySafetyState(actorId = null) {
  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: actorId || null,
    consentGranted: false,
    selectedWaterbodyId: WATERBODY_SITES[0].id,
    selectedActivityId: 'boating_kayaking',
    watchlistSiteIds: [],
    checkedItems: {},
    privateVisitNote: '',
    legacySnapshot: null,
    updatedAt: '',
  };
}

export function migrateWaterbodySafetyState(raw) {
  const base = createDefaultWaterbodySafetyState(raw?.actorId || null);
  if (!raw || typeof raw !== 'object') return base;

  const isLegacyV0 = !raw.schemaVersion || raw.schemaVersion === '0.9.0';
  const legacySnapshot = isLegacyV0
    ? {
        schemaVersion: '0.9.0',
        selectedSite: raw.selectedSite || raw.selectedWaterbodyId || base.selectedWaterbodyId,
        watchlist: Array.isArray(raw.watchlist) ? [...raw.watchlist] : Array.isArray(raw.watchlistSiteIds) ? [...raw.watchlistSiteIds] : [],
        checkedItems: raw.checkedItems && typeof raw.checkedItems === 'object' ? { ...raw.checkedItems } : {},
      }
    : raw.legacySnapshot || null;

  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: raw.actorId || null,
    consentGranted: Boolean(raw.consentGranted),
    selectedWaterbodyId: sanitizePlainText(
      raw.selectedWaterbodyId || raw.selectedSite || base.selectedWaterbodyId,
      { max: 80, multiline: false }
    ),
    selectedActivityId: VALID_ACTIVITIES.has(raw.selectedActivityId)
      ? raw.selectedActivityId
      : base.selectedActivityId,
    watchlistSiteIds: Array.isArray(raw.watchlistSiteIds || raw.watchlist)
      ? [...new Set((raw.watchlistSiteIds || raw.watchlist).map((id) => sanitizePlainText(id, { max: 80, multiline: false })).filter(Boolean))]
      : [],
    checkedItems:
      raw.checkedItems && typeof raw.checkedItems === 'object' && !Array.isArray(raw.checkedItems)
        ? Object.fromEntries(Object.entries(raw.checkedItems).map(([k, v]) => [sanitizePlainText(k, { max: 60, multiline: false }), Boolean(v)]))
        : {},
    privateVisitNote: sanitizePlainText(raw.privateVisitNote || '', { max: 400 }),
    legacySnapshot,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function rollbackWaterbodySafetyState(state) {
  const migrated = migrateWaterbodySafetyState(state);
  return {
    schemaVersion: '0.9.0',
    actorId: migrated.actorId,
    consentGranted: migrated.consentGranted,
    selectedSite: migrated.selectedWaterbodyId,
    watchlist: [...migrated.watchlistSiteIds],
    checkedItems: { ...migrated.checkedItems },
    privateVisitNote: migrated.privateVisitNote,
    rolledBackFrom: SCHEMA_VERSION,
  };
}

export function buildWaterbodySafetyBrief({
  site,
  activityRestrictions = {},
  noticeHistory = [],
  approvedObservations = [],
  immediateDanger = { active: false, emergencyAuthorities: EMERGENCY_AUTHORITY_CONTACTS },
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  if (!site) return '';
  const lines = [
    `PUBLIC WATERBODY RECREATION SAFETY BRIEF (${referenceDate})`,
    `Waterbody: ${site.name} (${site.jurisdiction} / ${site.district})`,
    `Public Access Zone: ${site.publicAccessZone}`,
    `Geo Precision: ${site.geoPrecision}${site.coordinatesRedacted ? ' [SENSITIVE COORDINATES REDACTED]' : ''}`,
    `Managing Authorities: ${(site.managingAuthorities || []).map((a) => `${a.name} (${a.officialPortalUrl})`).join('; ')}`,
    '',
  ];

  if (immediateDanger.active) {
    lines.push('!!! IMMEDIATE DANGER ALERT !!!');
    lines.push(immediateDanger.guidance);
    lines.push('');
  }

  lines.push('ACTIVITY-SPECIFIC RESTRICTIONS:');
  for (const act of Object.values(activityRestrictions)) {
    const staleTag = act.staleFlagged ? ' [STALE / VERIFY WITH AUTHORITY]' : '';
    const issuerText = act.issuers?.length ? ` | Issuer: ${act.issuers.join(', ')}` : '';
    lines.push(`- ${act.label}: ${act.status.toUpperCase()}${staleTag}${issuerText} — ${act.summaryReason}`);
  }

  lines.push('');
  lines.push('OFFICIAL NOTICES (INCLUDING SUPERSEDED & STALE HISTORY):');
  for (const n of noticeHistory) {
    const flags = [
      n.superseded ? `SUPERSEDED BY ${n.supersededBy}` : null,
      n.freshness?.stale ? `STALE (${n.freshness.freshnessStatus})` : 'CURRENT',
    ]
      .filter(Boolean)
      .join(' | ');
    lines.push(
      `- [${flags}] ${n.title} | Issuer: ${n.issuerName} | Effective: ${n.effectivePeriodLabel} | Source: ${n.sourceTitle} (${n.sourceUrl})`
    );
  }

  lines.push('');
  lines.push('COMMUNITY OBSERVATIONS (NON-OFFICIAL / CITIZEN-SUBMITTED):');
  if (approvedObservations.length === 0) {
    lines.push('- None on record.');
  } else {
    for (const obs of approvedObservations) {
      lines.push(`- [NON-OFFICIAL] (${obs.observedDate}, ${obs.coarseZone}): ${obs.note}`);
    }
  }

  lines.push('');
  lines.push('VERIFIED EMERGENCY CONTACTS:');
  for (const ec of immediateDanger.emergencyAuthorities || EMERGENCY_AUTHORITY_CONTACTS) {
    lines.push(`- ${ec.name || ec.label}: ${ec.phone} (${ec.availability})`);
  }

  lines.push('');
  lines.push('Disclaimer: Community observations are non-official. Always follow on-site barriers, sirens, and official orders.');
  return minimizeForExternal(lines.join('\n'));
}

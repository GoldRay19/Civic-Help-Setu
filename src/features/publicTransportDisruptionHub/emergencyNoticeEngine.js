import { AUTHORITIES, OFFICIAL_SOURCES } from './catalog.js';
import { redactSensitiveText, sanitizeOfficialUrl } from './privacy.js';

export const EMERGENCY_NOTICE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const EMERGENCY_NOTICE_STATUSES = Object.freeze(['active', 'withdrawn', 'superseded']);
export const CURATED_EMERGENCY_NOTICES = Object.freeze([]);

const authorities = new Map(AUTHORITIES.map((item) => [item.id, item]));
const sources = new Map(OFFICIAL_SOURCES.map((item) => [item.id, item]));

function validInstant(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) && value.includes('T');
}

function safeText(value, maxLength = 240) {
  return redactSensitiveText(typeof value === 'string' ? value : '', maxLength).text.trim();
}

export function validateEmergencyNotice(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['Notice must be a record.'] };
  }
  const authority = authorities.get(input.authorityId);
  const source = sources.get(input.sourceId);
  if (!authority || !['central', 'state', 'municipal_operator', 'metro_spv'].includes(authority.tier)) {
    errors.push('Choose a listed transport operator.');
  }
  if (!source || source.dataOrigin !== 'official_reference' || source.authorityId !== input.authorityId || !sanitizeOfficialUrl(source.url)) {
    errors.push('Notice must cite a matching official operator source.');
  }
  if (!/^[a-z0-9][a-z0-9-]{2,79}$/i.test(input.id || '')) errors.push('Notice ID is invalid.');
  if (!safeText(input.serviceArea, 100)) errors.push('Service area is required.');
  if (!safeText(input.operatorName, 120)) errors.push('Operator name is required.');
  if (!safeText(input.routeSummary, 320)) errors.push('A plain-language route or service summary is required.');
  if (!['city_bus', 'metro_rail', 'suburban_rail', 'long_distance_rail', 'intercity_bus'].includes(input.mode)) {
    errors.push('Choose a listed transport mode.');
  }
  if (!['temporary_route', 'suspension', 'pickup_point', 'accessibility_advisory'].includes(input.noticeType)) {
    errors.push('Choose a listed notice category.');
  }
  if (!EMERGENCY_NOTICE_STATUSES.includes(input.status)) errors.push('Choose a valid notice state.');
  if (!validInstant(input.publishedAt) || !validInstant(input.lastVerifiedAt)) {
    errors.push('Publication and last-verified timestamps are required.');
  }
  if (input.effectiveFrom && !validInstant(input.effectiveFrom)) errors.push('Effective-from time is invalid.');
  if (input.effectiveUntil && !validInstant(input.effectiveUntil)) errors.push('Effective-until time is invalid.');
  if (input.effectiveFrom && input.effectiveUntil && Date.parse(input.effectiveFrom) > Date.parse(input.effectiveUntil)) {
    errors.push('Effective-until time must follow effective-from time.');
  }
  if (input.dataOrigin !== 'official_notice' || input.verificationStatus !== 'verified') {
    errors.push('Only verified official notices may appear in this feed.');
  }
  if (input.supersedesId && input.supersedesId === input.id) errors.push('A notice cannot supersede itself.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    notice: {
      id: input.id,
      authorityId: input.authorityId,
      authorityName: authority.name,
      sourceId: source.id,
      sourceTitle: source.title,
      sourceUrl: sanitizeOfficialUrl(source.url),
      serviceArea: safeText(input.serviceArea, 100),
      operatorName: authority.name,
      mode: input.mode,
      noticeType: input.noticeType,
      routeSummary: safeText(input.routeSummary, 320),
      pickupPoint: safeText(input.pickupPoint, 180),
      accessibilitySummary: safeText(input.accessibilitySummary, 180),
      status: input.status,
      publishedAt: input.publishedAt,
      lastVerifiedAt: input.lastVerifiedAt,
      effectiveFrom: input.effectiveFrom || '',
      effectiveUntil: input.effectiveUntil || '',
      supersedesId: input.supersedesId || '',
      dataOrigin: 'official_notice',
      verificationStatus: 'verified',
    },
  };
}

export function emergencyNoticeFreshness(notice, now = new Date().toISOString()) {
  if (!validInstant(notice?.lastVerifiedAt) || !validInstant(now)) return 'unknown';
  const age = Date.parse(now) - Date.parse(notice.lastVerifiedAt);
  if (age < 0) return 'unknown';
  return age > EMERGENCY_NOTICE_MAX_AGE_MS ? 'stale' : 'current';
}

export function selectEmergencyNotices(notices, { operatorId = 'all', serviceArea = 'all', now } = {}) {
  const rows = Array.isArray(notices) ? notices : [];
  const supersededIds = new Set(rows.map((item) => item.supersedesId).filter(Boolean));
  const matches = rows.filter((item) =>
    (operatorId === 'all' || item.authorityId === operatorId) &&
    (serviceArea === 'all' || item.serviceArea === serviceArea),
  );
  const active = [];
  const stale = [];
  const history = [];
  const upcoming = [];
  for (const item of matches) {
    const nowMs = validInstant(now) ? Date.parse(now) : NaN;
    const startsLater = item.effectiveFrom && Number.isFinite(nowMs) && Date.parse(item.effectiveFrom) > nowMs;
    const alreadyEnded = item.effectiveUntil && Number.isFinite(nowMs) && Date.parse(item.effectiveUntil) <= nowMs;
    const freshness = emergencyNoticeFreshness(item, now);
    const state = item.status === 'withdrawn' || item.status === 'superseded' || supersededIds.has(item.id)
      ? (item.status === 'withdrawn' ? 'withdrawn' : 'superseded')
      : alreadyEnded ? 'expired' : startsLater ? 'upcoming' : freshness !== 'current' ? 'stale' : 'active';
    if (state === 'active') active.push(item);
    else if (state === 'upcoming') upcoming.push(item);
    else if (state === 'stale') stale.push(item);
    else history.push({ ...item, displayStatus: state });
  }
  return { active, stale, history, upcoming };
}

export function findNoticeOverlaps(notices) {
  const active = (Array.isArray(notices) ? notices : []).filter((item) => item.status === 'active');
  const overlaps = [];
  for (let leftIndex = 0; leftIndex < active.length; leftIndex += 1) {
    const left = active[leftIndex];
    for (let rightIndex = leftIndex + 1; rightIndex < active.length; rightIndex += 1) {
      const right = active[rightIndex];
      if (left.serviceArea !== right.serviceArea || left.authorityId === right.authorityId) continue;
      const leftStart = left.effectiveFrom ? Date.parse(left.effectiveFrom) : -Infinity;
      const leftEnd = left.effectiveUntil ? Date.parse(left.effectiveUntil) : Infinity;
      const rightStart = right.effectiveFrom ? Date.parse(right.effectiveFrom) : -Infinity;
      const rightEnd = right.effectiveUntil ? Date.parse(right.effectiveUntil) : Infinity;
      if (leftStart <= rightEnd && rightStart <= leftEnd) overlaps.push([left.id, right.id]);
    }
  }
  return overlaps;
}

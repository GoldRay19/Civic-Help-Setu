/**
 * Pure domain engine for the Bridge Inspection Closure Notice &
 * Alternative Crossing Information Hub (#6229).
 *
 * Handles:
 *  - Parsing, normalization, PII/structural redaction & schema validation
 *  - Date boundary evaluation, overlap checks & staleness detection
 *  - Indexing & filtering by bridge, road/issuing authority, district,
 *    jurisdiction, restriction type, status, travel mode, and flag state
 *  - Approved-only detour separation (never shows unpublished/unofficial routes)
 *  - Contradictory notice conflict detection (including multi-agency roads)
 *  - Notice supersession chains & timestamped history aggregation
 *  - Plain-text printable diversion summary with full source citations
 *  - Async source retrieval wrapper with explicit error/recovery contract
 */

import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  EMERGENCY_CONTACTS,
  SAMPLE_BRIDGE_NOTICES,
} from './catalog.js';
import {
  isShortPublicEmergencyNumber,
  sanitizePublicText,
  validateOfficialUrl,
} from './privacy.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const VALID_STATUSES = Object.freeze([
  'active',
  'scheduled',
  'phased',
  'extended',
  'reopened',
  'cancelled',
  'amended',
  'superseded',
]);

export const VALID_MODE_STATUSES = Object.freeze([
  'allowed',
  'restricted',
  'prohibited',
  'not_specified',
]);

export const TRAVEL_MODES = Object.freeze([
  'pedestrian',
  'twoWheeler',
  'lightMotorVehicle',
  'heavyVehicle',
]);

const ACTIVE_CLOSURE_STATUSES = new Set(['active', 'phased', 'extended', 'amended']);
const OPEN_OR_CANCELLED_STATUSES = new Set(['reopened', 'cancelled']);

/**
 * Parses an ISO date string (YYYY-MM-DD or full timestamp) into a UTC midnight Date.
 * Returns null for invalid or empty inputs.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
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
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

/**
 * Whole UTC days from `fromDate` to `toDate` (to - from).
 */
export function daysBetween(fromDate, toDate) {
  const start = parseIsoDate(fromDate);
  const end = parseIsoDate(toDate);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

/**
 * Determines whether a notice's effective window includes `referenceDate`.
 * If `effectiveTo` is omitted/null, the notice is treated as open-ended.
 */
export function isNoticeEffectiveOn(notice, referenceDate = DEFAULT_REFERENCE_DATE) {
  const ref = parseIsoDate(referenceDate);
  const from = parseIsoDate(notice?.effectiveFrom);
  const to = notice?.effectiveTo ? parseIsoDate(notice.effectiveTo) : null;
  if (!ref || !from) return false;
  if (ref.getTime() < from.getTime()) return false;
  if (to && ref.getTime() > to.getTime()) return false;
  return true;
}

/**
 * Returns true if two notices have overlapping effective windows.
 * Open-ended windows (missing `effectiveTo`) are treated as continuing indefinitely.
 */
export function dateRangesOverlap(a, b) {
  const aStart = parseIsoDate(a?.effectiveFrom);
  const bStart = parseIsoDate(b?.effectiveFrom);
  if (!aStart || !bStart) return false;
  const aEnd = a?.effectiveTo ? parseIsoDate(a.effectiveTo) : null;
  const bEnd = b?.effectiveTo ? parseIsoDate(b.effectiveTo) : null;

  if (aEnd && aEnd.getTime() < bStart.getTime()) return false;
  if (bEnd && bEnd.getTime() < aStart.getTime()) return false;
  return true;
}

/**
 * Computes staleness status for a notice against `referenceDate`.
 * Closed/reopened/cancelled/superseded historical records are not flagged stale
 * unless they have no verification date at all.
 */
export function evaluateStaleness(
  notice,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
) {
  if (!notice?.lastVerifiedDate) {
    return { isStale: true, ageDays: null, reason: 'missing_verification_date' };
  }
  const ageDays = daysBetween(notice.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return { isStale: true, ageDays: null, reason: 'invalid_verification_date' };
  }
  const threshold = Number.isFinite(staleAfterDays) && staleAfterDays > 0
    ? staleAfterDays
    : DEFAULT_STALE_AFTER_DAYS;

  if (['superseded', 'cancelled', 'reopened'].includes(notice.status)) {
    return { isStale: false, ageDays, reason: 'historical_terminal_status' };
  }

  return {
    isStale: ageDays > threshold,
    ageDays,
    reason: ageDays > threshold ? 'verification_overdue' : 'fresh',
  };
}

/**
 * Normalizes vehicle mode restriction entries, ensuring missing modes never
 * fabricate permissions or prohibitions.
 */
function normalizeModeEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return { status: 'not_specified', limit: 'Not specified in notice', note: '' };
  }
  const status = VALID_MODE_STATUSES.includes(entry.status) ? entry.status : 'not_specified';
  return {
    status,
    limit: sanitizePublicText(entry.limit || 'Not specified in notice', 120).text,
    note: sanitizePublicText(entry.note || '', 220).text,
  };
}

/**
 * Validates and sanitizes a raw notice record into the canonical hub shape.
 */
export function normalizeNotice(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const urlCheck = validateOfficialUrl(raw.officialSourceUrl);
  const sourceAvailability =
    raw.sourceAvailability === 'unavailable' || !urlCheck.valid ? 'unavailable' : 'available';

  const sanitizedSummary = sanitizePublicText(raw.summary || '', 420);
  const roadAuthorities = Array.isArray(raw.roadAuthorities) && raw.roadAuthorities.length > 0
    ? Array.from(new Set(raw.roadAuthorities.map((a) => sanitizePublicText(a, 120).text).filter(Boolean)))
    : raw.issuingAuthority
      ? [sanitizePublicText(raw.issuingAuthority, 120).text]
      : [];

  const detours = Array.isArray(raw.detours)
    ? raw.detours
        .filter((d) => d && typeof d === 'object')
        .map((d) => ({
          id: String(d.id || 'detour-unknown'),
          title: sanitizePublicText(d.title || 'Unnamed diversion', 140).text,
          approvalStatus: ['approved_by_authority', 'superseded', 'not_published'].includes(d.approvalStatus)
            ? d.approvalStatus
            : 'not_published',
          publishedBy: d.publishedBy ? sanitizePublicText(d.publishedBy, 120).text : null,
          sourceRef: d.sourceRef ? sanitizePublicText(d.sourceRef, 80).text : null,
          routeSummary: sanitizePublicText(d.routeSummary || '', 260).text,
          distanceNote: sanitizePublicText(d.distanceNote || '', 160).text,
          vehicleNote: sanitizePublicText(d.vehicleNote || '', 160).text,
        }))
    : [];

  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((h) => h && typeof h === 'object' && h.timestamp)
        .map((h) => ({
          timestamp: String(h.timestamp),
          eventType: String(h.eventType || 'updated'),
          agency: sanitizePublicText(h.agency || raw.issuingAuthority || 'Unknown agency', 120).text,
          summary: sanitizePublicText(h.summary || '', 280).text,
          sourceRef: h.sourceRef ? sanitizePublicText(h.sourceRef, 80).text : '',
        }))
        .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    : [];

  const accessibility = raw.accessibility && typeof raw.accessibility === 'object'
    ? {
        stepFreeAccess: sanitizePublicText(raw.accessibility.stepFreeAccess || 'Not confirmed in notice', 180).text,
        surfaceNote: sanitizePublicText(raw.accessibility.surfaceNote || 'Not confirmed in notice', 180).text,
        tactileNote: sanitizePublicText(raw.accessibility.tactileNote || 'Not confirmed in notice', 180).text,
        nearestAccessibleCrossing: sanitizePublicText(
          raw.accessibility.nearestAccessibleCrossing || 'Not published in notice',
          180,
        ).text,
        transitAssist: sanitizePublicText(raw.accessibility.transitAssist || 'Not confirmed in notice', 180).text,
      }
    : {
        stepFreeAccess: 'Not confirmed in notice',
        surfaceNote: 'Not confirmed in notice',
        tactileNote: 'Not confirmed in notice',
        nearestAccessibleCrossing: 'Not published in notice',
        transitAssist: 'Not confirmed in notice',
      };

  const vehicleRestrictions = {};
  for (const mode of TRAVEL_MODES) {
    vehicleRestrictions[mode] = normalizeModeEntry(raw.vehicleRestrictions?.[mode]);
  }

  return {
    id: String(raw.id || '').trim(),
    bridgeId: String(raw.bridgeId || raw.id || '').trim(),
    bridgeName: sanitizePublicText(raw.bridgeName || 'Unnamed bridge', 140).text,
    localNames: raw.localNames && typeof raw.localNames === 'object' ? { ...raw.localNames } : {},
    district: sanitizePublicText(raw.district || 'Unknown district', 80).text,
    jurisdiction: sanitizePublicText(raw.jurisdiction || 'Unspecified jurisdiction', 120).text,
    issuingAuthority: sanitizePublicText(raw.issuingAuthority || 'Unspecified authority', 120).text,
    roadAuthorities,
    multiAgency: Boolean(raw.multiAgency) || roadAuthorities.length > 1,
    restrictionType: String(raw.restrictionType || 'partial_closure'),
    status: VALID_STATUSES.includes(raw.status) ? raw.status : 'active',
    officialNoticeRef: sanitizePublicText(raw.officialNoticeRef || 'Not published', 80).text,
    officialSourceUrl: urlCheck.valid ? urlCheck.url : null,
    officialSourceLabel: raw.officialSourceLabel
      ? sanitizePublicText(raw.officialSourceLabel, 120).text
      : null,
    sourceAvailability,
    publicationDate: raw.publicationDate || null,
    effectiveFrom: raw.effectiveFrom || null,
    effectiveTo: raw.effectiveTo || null,
    originalEffectiveTo: raw.originalEffectiveTo || null,
    lastVerifiedDate: raw.lastVerifiedDate || null,
    summary: sanitizedSummary.text,
    wasSanitized: sanitizedSummary.piiRedacted || sanitizedSummary.structuralRedacted,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    supersedesNoticeId: raw.supersedesNoticeId || null,
    supersededByNoticeId: raw.supersededByNoticeId || null,
    relatedNoticeIds: Array.isArray(raw.relatedNoticeIds) ? [...raw.relatedNoticeIds] : [],
    phases: Array.isArray(raw.phases)
      ? raw.phases.map((p) => ({
          id: String(p.id || p.label || 'phase'),
          label: sanitizePublicText(p.label || 'Phase', 40).text,
          window: sanitizePublicText(p.window || '', 80).text,
          detail: sanitizePublicText(p.detail || '', 220).text,
        }))
      : [],
    vehicleRestrictions,
    detours,
    accessibility,
    schematicNodes: Array.isArray(raw.schematicNodes)
      ? raw.schematicNodes.map((n) => ({
          id: String(n.id || n.label || 'node'),
          label: sanitizePublicText(n.label || 'Crossing point', 80).text,
          status: ['open', 'restricted', 'closed', 'detour'].includes(n.status) ? n.status : 'restricted',
          note: sanitizePublicText(n.note || '', 160).text,
        }))
      : [],
    history,
  };
}

/**
 * Validates required metadata fields and date boundaries on a notice.
 */
export function validateNotice(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'] };
  }
  if (!notice.id) errors.push('Missing notice id.');
  if (!notice.bridgeName) errors.push('Missing bridge name.');
  if (!notice.district) errors.push('Missing district.');
  if (!notice.jurisdiction) errors.push('Missing jurisdiction.');
  if (!notice.issuingAuthority) errors.push('Missing issuing authority.');
  if (!parseIsoDate(notice.publicationDate)) errors.push('Invalid or missing publicationDate.');
  if (!parseIsoDate(notice.effectiveFrom)) errors.push('Invalid or missing effectiveFrom.');

  if (notice.effectiveTo && !parseIsoDate(notice.effectiveTo)) {
    errors.push('Invalid effectiveTo date.');
  }
  const effStart = parseIsoDate(notice.effectiveFrom);
  const effEnd = notice.effectiveTo ? parseIsoDate(notice.effectiveTo) : null;
  if (effStart && effEnd && effEnd.getTime() < effStart.getTime()) {
    errors.push('effectiveTo cannot precede effectiveFrom.');
  }
  if (notice.officialSourceUrl && !validateOfficialUrl(notice.officialSourceUrl).valid) {
    errors.push('officialSourceUrl must be a valid HTTPS URL.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Returns ONLY detours explicitly approved and published by a responsible authority.
 */
export function getApprovedDetours(notice) {
  if (!notice || !Array.isArray(notice.detours)) return [];
  return notice.detours.filter(
    (d) =>
      d.approvalStatus === 'approved_by_authority' &&
      Boolean(d.publishedBy) &&
      Boolean(d.routeSummary),
  );
}

/**
 * Returns previously published detours that have been superseded by a newer order.
 */
export function getSupersededDetours(notice) {
  if (!notice || !Array.isArray(notice.detours)) return [];
  return notice.detours.filter((d) => d.approvalStatus === 'superseded');
}

/**
 * Detects contradictory public traffic notices on the same bridge whose
 * effective windows overlap without an explicit supersession link.
 */
export function detectNoticeConflicts(notices = []) {
  const conflicts = [];
  const list = Array.isArray(notices) ? notices : [];

  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      if (!a || !b || a.bridgeId !== b.bridgeId) continue;
      // Ignore superseded notices when properly linked.
      if (a.status === 'superseded' || b.status === 'superseded') continue;
      if (a.supersedesNoticeId === b.id || b.supersedesNoticeId === a.id) continue;
      if (!dateRangesOverlap(a, b)) continue;

      const reasons = [];

      const aClosure = ACTIVE_CLOSURE_STATUSES.has(a.status);
      const bClosure = ACTIVE_CLOSURE_STATUSES.has(b.status);
      const aOpenOrCancelled = OPEN_OR_CANCELLED_STATUSES.has(a.status);
      const bOpenOrCancelled = OPEN_OR_CANCELLED_STATUSES.has(b.status);

      if ((aClosure && bOpenOrCancelled) || (bClosure && aOpenOrCancelled)) {
        reasons.push({
          type: 'status_contradiction',
          detail: `${a.id} reports "${a.status}" while ${b.id} reports "${b.status}" for overlapping dates.`,
        });
      }

      for (const mode of TRAVEL_MODES) {
        const statusA = a.vehicleRestrictions?.[mode]?.status;
        const statusB = b.vehicleRestrictions?.[mode]?.status;
        if (
          (statusA === 'allowed' && statusB === 'prohibited') ||
          (statusA === 'prohibited' && statusB === 'allowed')
        ) {
          reasons.push({
            type: 'mode_contradiction',
            mode,
            detail: `Contradictory ${mode} rule: ${a.id} says "${statusA}" while ${b.id} says "${statusB}".`,
          });
        }
      }

      const detoursA = getApprovedDetours(a).map((d) => d.id).sort().join(',');
      const detoursB = getApprovedDetours(b).map((d) => d.id).sort().join(',');
      if (a.issuingAuthority !== b.issuingAuthority && detoursA && detoursB && detoursA !== detoursB) {
        reasons.push({
          type: 'multi_agency_detour_mismatch',
          detail: `Different approved detours published by ${a.issuingAuthority} (${a.id}) and ${b.issuingAuthority} (${b.id}).`,
        });
      }

      if (reasons.length > 0) {
        conflicts.push({
          id: `conflict:${[a.id, b.id].sort().join('::')}`,
          bridgeId: a.bridgeId,
          bridgeName: a.bridgeName,
          noticeIds: [a.id, b.id],
          agencies: Array.from(new Set([a.issuingAuthority, b.issuingAuthority])),
          reasons,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Returns conflict records involving a given notice ID.
 */
export function getConflictsForNotice(noticeId, conflicts = []) {
  return conflicts.filter((c) => c.noticeIds.includes(noticeId));
}

/**
 * Extracts sorted unique filter facets from normalized notices.
 */
export function buildFilterOptions(notices = []) {
  const bridges = new Set();
  const authorities = new Set();
  const districts = new Set();
  const jurisdictions = new Set();
  const statuses = new Set();
  const restrictions = new Set();

  for (const n of notices) {
    if (n.bridgeName) bridges.add(n.bridgeName);
    if (n.issuingAuthority) authorities.add(n.issuingAuthority);
    for (const a of n.roadAuthorities || []) authorities.add(a);
    if (n.district) districts.add(n.district);
    if (n.jurisdiction) jurisdictions.add(n.jurisdiction);
    if (n.status) statuses.add(n.status);
    if (n.restrictionType) restrictions.add(n.restrictionType);
  }

  const sortAlpha = (set) => Array.from(set).sort((x, y) => x.localeCompare(y));
  return {
    bridges: sortAlpha(bridges),
    authorities: sortAlpha(authorities),
    districts: sortAlpha(districts),
    jurisdictions: sortAlpha(jurisdictions),
    statuses: sortAlpha(statuses),
    restrictions: sortAlpha(restrictions),
  };
}

/**
 * Filters notices by search term, bridge, authority, district, jurisdiction,
 * status, restriction type, travel mode (shows notices where mode is restricted
 * or prohibited), and flagged-only state.
 */
export function filterNotices(
  notices = [],
  filters = {},
  { conflicts = [], referenceDate = DEFAULT_REFERENCE_DATE, staleAfterDays = DEFAULT_STALE_AFTER_DAYS } = {},
) {
  const query = (filters.query || '').trim().toLowerCase();

  return notices.filter((notice) => {
    if (filters.bridge && filters.bridge !== 'all' && notice.bridgeName !== filters.bridge) {
      return false;
    }
    if (filters.authority && filters.authority !== 'all') {
      const matchesIssuing = notice.issuingAuthority === filters.authority;
      const matchesRoad = (notice.roadAuthorities || []).includes(filters.authority);
      if (!matchesIssuing && !matchesRoad) return false;
    }
    if (filters.district && filters.district !== 'all' && notice.district !== filters.district) {
      return false;
    }
    if (
      filters.jurisdiction &&
      filters.jurisdiction !== 'all' &&
      notice.jurisdiction !== filters.jurisdiction
    ) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && notice.status !== filters.status) {
      return false;
    }
    if (
      filters.restriction &&
      filters.restriction !== 'all' &&
      notice.restrictionType !== filters.restriction
    ) {
      return false;
    }
    if (filters.mode && filters.mode !== 'all') {
      const modeStatus = notice.vehicleRestrictions?.[filters.mode]?.status;
      if (modeStatus !== 'restricted' && modeStatus !== 'prohibited') return false;
    }
    if (filters.flagsOnly) {
      const hasConflict = getConflictsForNotice(notice.id, conflicts).length > 0;
      const stale = evaluateStaleness(notice, referenceDate, staleAfterDays).isStale;
      const unavailable = notice.sourceAvailability === 'unavailable';
      if (!hasConflict && !stale && !unavailable) return false;
    }
    if (query) {
      const haystack = [
        notice.id,
        notice.bridgeName,
        ...Object.values(notice.localNames || {}),
        notice.district,
        notice.jurisdiction,
        notice.issuingAuthority,
        ...(notice.roadAuthorities || []),
        notice.officialNoticeRef,
        notice.summary,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Returns all notices tied to the same bridge ordered from newest publication
 * date to oldest.
 */
export function buildNoticeChain(notice, allNotices = []) {
  if (!notice) return [];
  return allNotices
    .filter((n) => n.bridgeId === notice.bridgeId)
    .sort((a, b) => {
      const da = parseIsoDate(a.publicationDate)?.getTime() || 0;
      const db = parseIsoDate(b.publicationDate)?.getTime() || 0;
      return db - da;
    });
}

/**
 * Aggregates timestamped history events for a bridge across linked notices,
 * newest first.
 */
export function buildTimestampedHistory(notice, allNotices = []) {
  const chain = buildNoticeChain(notice, allNotices);
  const events = [];
  for (const item of chain) {
    for (const h of item.history || []) {
      events.push({
        ...h,
        noticeId: item.id,
        noticeStatus: item.status,
      });
    }
  }
  return events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

/**
 * Returns verified public emergency contacts filtered for safe HTTPS URLs and
 * valid short emergency numbers only.
 */
export function getVerifiedEmergencyContacts(contacts = EMERGENCY_CONTACTS) {
  return contacts.filter((c) => {
    const urlValid = validateOfficialUrl(c.officialUrl).valid;
    const numValid = c.shortNumber === null || isShortPublicEmergencyNumber(c.shortNumber);
    return urlValid && numValid;
  });
}

/**
 * Returns the localized bridge display name with fallback to primary name.
 */
export function getLocalizedBridgeName(notice, language = 'en') {
  if (!notice) return '';
  if (language !== 'en' && notice.localNames?.[language]) {
    return `${notice.localNames[language]} — ${notice.bridgeName}`;
  }
  return notice.bridgeName;
}

/**
 * Computes hub summary counters.
 */
export function computeSummaryMetrics(
  notices = [],
  { conflicts = [], referenceDate = DEFAULT_REFERENCE_DATE, staleAfterDays = DEFAULT_STALE_AFTER_DAYS } = {},
) {
  let activeClosures = 0;
  let staleCount = 0;
  for (const n of notices) {
    if (ACTIVE_CLOSURE_STATUSES.has(n.status)) activeClosures += 1;
    if (evaluateStaleness(n, referenceDate, staleAfterDays).isStale) staleCount += 1;
  }
  return {
    total: notices.length,
    activeClosures,
    conflictsCount: conflicts.length,
    staleCount,
  };
}

/**
 * Builds a clean plain-text printable diversion summary & citation block.
 */
export function buildPrintableSummary({
  notice,
  conflicts = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
}) {
  if (!notice) return '';
  const staleness = evaluateStaleness(notice, referenceDate, staleAfterDays);
  const approvedDetours = getApprovedDetours(notice);
  const noticeConflicts = getConflictsForNotice(notice.id, conflicts);

  const lines = [
    'BRIDGE INSPECTION CLOSURE & ALTERNATIVE CROSSING SUMMARY',
    '========================================================',
    notice.isIllustrativeSample
      ? 'WARNING: Illustrative sample record — verify live status with the responsible road authority.'
      : 'Verify active restrictions on the official portal before travelling.',
    '',
    `Notice ID: ${notice.id}`,
    `Bridge: ${notice.bridgeName}`,
    `District: ${notice.district}`,
    `Jurisdiction: ${notice.jurisdiction}`,
    `Issuing authority: ${notice.issuingAuthority}`,
    `Road authorities: ${(notice.roadAuthorities || []).join(', ')}`,
    `Status: ${notice.status}`,
    `Restriction type: ${notice.restrictionType}`,
    `Official reference: ${notice.officialNoticeRef}`,
    `Publication date: ${notice.publicationDate || 'Not specified'}`,
    `Effective period: ${notice.effectiveFrom || 'Not specified'} to ${notice.effectiveTo || 'Until further notice'}`,
    `Last verified: ${notice.lastVerifiedDate || 'Not verified'}`,
    `Official source URL: ${notice.officialSourceUrl || 'Not publicly available'}`,
    '',
    `Summary: ${notice.summary}`,
  ];

  if (noticeConflicts.length > 0) {
    lines.push('', 'CONFLICT WARNING (FLAGGED FOR EDITORIAL REVIEW):');
    for (const c of noticeConflicts) {
      for (const r of c.reasons) lines.push(`- ${r.detail}`);
    }
  }
  if (staleness.isStale) {
    lines.push('', `STALE WARNING: Last verified ${staleness.ageDays ?? 'unknown'} days ago relative to ${referenceDate}.`);
  }
  if (notice.sourceAvailability === 'unavailable') {
    lines.push('', 'SOURCE UNAVAILABLE: Official notice link is not publicly available.');
  }

  lines.push('', 'TRAVEL MODE RESTRICTIONS:');
  for (const mode of TRAVEL_MODES) {
    const r = notice.vehicleRestrictions[mode];
    lines.push(`- ${mode}: ${r.status} | ${r.limit}${r.note ? ` (${r.note})` : ''}`);
  }

  lines.push('', 'APPROVED ALTERNATIVE CROSSINGS:');
  if (approvedDetours.length === 0) {
    lines.push('- No authority-published detour available. Verify directly with traffic police / road authority.');
  } else {
    for (const d of approvedDetours) {
      lines.push(`- ${d.title} (Published by: ${d.publishedBy}, Ref: ${d.sourceRef || 'N/A'})`);
      lines.push(`  Route: ${d.routeSummary}`);
    }
  }

  lines.push(
    '',
    'ACCESSIBLE WALKING & MOBILITY-AID GUIDANCE:',
    `- Step-free access: ${notice.accessibility.stepFreeAccess}`,
    `- Surface & width: ${notice.accessibility.surfaceNote}`,
    `- Tactile / curb-cut: ${notice.accessibility.tactileNote}`,
    `- Published accessible crossing: ${notice.accessibility.nearestAccessibleCrossing}`,
    '',
    'EMERGENCY ROAD-HAZARD CONTACT:',
    '- ERSS 112 (https://112.gov.in/) — Police, fire, ambulance & immediate danger',
    `- Generated for reference date: ${referenceDate}`,
  );

  return lines.join('\n');
}

/**
 * Simulated async feed loader matching real API recovery semantics.
 */
export async function fetchBridgeNotices({
  seedNotices = SAMPLE_BRIDGE_NOTICES,
  simulateFailure = false,
  delayMs = 0,
} = {}) {
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  if (simulateFailure) {
    throw new Error('Bridge notice feed is temporarily unavailable. Check the official road authority portal directly.');
  }
  return seedNotices.map(normalizeNotice).filter(Boolean);
}

/**
 * Pure domain engine for Community Water Supply Tanker Schedule & Quality
 * Complaint System (#7811).
 *
 * Guarantees:
 * - Strictly separates officially published schedules from real-time vehicle tracking.
 *   Live status is never implied unless a verified HTTPS telemetry feed and fresh
 *   timestamp are explicitly present.
 * - Tracks schedule revisions, source timestamps, and conflicts without silent overwrites.
 * - Groups schedules by ward or village cleanly.
 * - Detects duplicate missed-delivery and water-quality reports using normalized fingerprints.
 * - Redacts personal data and strips unsafe markup before local storage or display.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DEFAULT_FRESHNESS_MAX_DAYS,
  LIVE_FEED_MAX_AGE_MINUTES,
  QUALITY_AUTHORITIES,
} from './catalog.js';

export const COMPLAINT_STORAGE_KEY = 'civic_help_setu_cwt_complaints_v1';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

const ALLOWED_SCHEDULE_STATUSES = Object.freeze([
  'scheduled',
  'rescheduled',
  'cancelled',
  'suspended',
  'unavailable',
]);

const ALLOWED_LOCALITY_TYPES = Object.freeze(['ward', 'village']);

const ALLOWED_COMPLAINT_STATUSES = Object.freeze([
  'logged_locally',
  'submitted_externally',
  'duplicate_linked',
  'resolved_locally',
  'reopened',
]);

const STATUS_TRANSITIONS = Object.freeze({
  logged_locally: ['submitted_externally', 'duplicate_linked', 'resolved_locally'],
  submitted_externally: ['resolved_locally', 'reopened'],
  duplicate_linked: ['submitted_externally', 'resolved_locally'],
  resolved_locally: ['reopened'],
  reopened: ['submitted_externally', 'resolved_locally'],
});

const UNVERIFIED_LIVE_KEYS = Object.freeze([
  'liveStatus',
  'liveLocation',
  'gpsCoordinates',
  'etaMinutes',
  'vehicleSpeedKmh',
  'currentDriverStatus',
]);

export function parseIsoTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return false;
  }
  const dateStr = value.trim();
  const parsed = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === dateStr;
}

/**
 * Strips any unverified live-tracking claims from a schedule object and returns
 * an explicit tracking status descriptor.
 */
export function getTrackingStatus(schedule, referenceNow = new Date().toISOString()) {
  const nowMs = parseIsoTimestamp(
    referenceNow instanceof Date ? referenceNow.toISOString() : referenceNow,
  );
  const verifiedFlag = schedule?.liveTelemetryFeedVerified === true;
  const feedUrl = safeHttpUrl(schedule?.liveFeedUrl || '');
  const isHttpsFeed = feedUrl.startsWith('https://');
  const telemetryMs = parseIsoTimestamp(schedule?.lastTelemetryAt);

  if (verifiedFlag && isHttpsFeed && telemetryMs !== null && nowMs !== null) {
    const ageMinutes = (nowMs - telemetryMs) / MS_PER_MINUTE;
    if (ageMinutes >= -1 && ageMinutes <= LIVE_FEED_MAX_AGE_MINUTES) {
      return {
        mode: 'live-verified',
        isLive: true,
        label: 'Verified live feed active',
        detail: `Telemetry verified from official feed (${schedule.lastTelemetryAt}).`,
        feedUrl,
      };
    }
    if (ageMinutes > LIVE_FEED_MAX_AGE_MINUTES) {
      return {
        mode: 'scheduled-only',
        isLive: false,
        label: 'Scheduled supply only — feed stale',
        detail: `Last telemetry (${schedule.lastTelemetryAt}) exceeded ${LIVE_FEED_MAX_AGE_MINUTES} min; live status withheld.`,
        feedUrl: '',
      };
    }
  }

  return {
    mode: 'scheduled-only',
    isLive: false,
    label: 'Scheduled supply only — no live vehicle tracking',
    detail:
      'Officially published timetable only. Do not assume dispatch or ETA without a verified live municipal feed.',
    feedUrl: '',
  };
}

/**
 * Returns a copy of a schedule record with any unverified live-tracking fields removed.
 */
export function sanitizeScheduleRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const cleaned = { ...record };
  const hasVerifiedFeed =
    cleaned.liveTelemetryFeedVerified === true &&
    safeHttpUrl(cleaned.liveFeedUrl || '').startsWith('https://') &&
    parseIsoTimestamp(cleaned.lastTelemetryAt) !== null;

  if (!hasVerifiedFeed) {
    cleaned.liveTelemetryFeedVerified = false;
    cleaned.liveFeedUrl = null;
    cleaned.lastTelemetryAt = null;
    for (const key of UNVERIFIED_LIVE_KEYS) {
      delete cleaned[key];
    }
  }
  cleaned.sourceUrl = safeHttpUrl(cleaned.sourceUrl || '');
  cleaned.localityName = sanitizePlainText(cleaned.localityName || '', { max: 140, multiline: false });
  cleaned.localityCode = sanitizePlainText(cleaned.localityCode || '', { max: 60, multiline: false });
  cleaned.fillingPoint = sanitizePlainText(cleaned.fillingPoint || '', { max: 160, multiline: false });
  cleaned.scheduleWindow = sanitizePlainText(cleaned.scheduleWindow || '', { max: 80, multiline: false });
  return cleaned;
}

/**
 * Evaluates source timestamp freshness for a tanker schedule.
 */
export function evaluateScheduleFreshness(
  schedule,
  referenceNow = new Date().toISOString(),
  maxAgeDays = DEFAULT_FRESHNESS_MAX_DAYS,
) {
  if (!schedule || typeof schedule !== 'object') {
    return { status: 'unverified', ageDays: null, label: 'Unverified source' };
  }
  if (schedule.status === 'cancelled' || schedule.status === 'suspended') {
    return {
      status: schedule.status,
      ageDays: null,
      label: schedule.status === 'cancelled' ? 'Trip cancelled by notice' : 'Schedule suspended',
    };
  }
  const nowMs = parseIsoTimestamp(
    referenceNow instanceof Date ? referenceNow.toISOString() : referenceNow,
  );
  const checkedMs = parseIsoTimestamp(schedule.sourceCheckedAt);
  const publishedMs = parseIsoTimestamp(schedule.sourcePublishedAt);

  if (checkedMs === null || nowMs === null) {
    return { status: 'unverified', ageDays: null, label: 'Source timestamp missing — verify officially' };
  }
  if (checkedMs > nowMs + MS_PER_DAY) {
    return { status: 'unverified', ageDays: null, label: 'Invalid future verification timestamp' };
  }
  if (publishedMs !== null && publishedMs > checkedMs + MS_PER_DAY) {
    return { status: 'unverified', ageDays: null, label: 'Publication date follows check date — verify' };
  }

  const ageDays = Math.max(0, Math.floor((nowMs - checkedMs) / MS_PER_DAY));
  if (ageDays > maxAgeDays) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays}d since check; max ${maxAgeDays}d)`,
    };
  }
  return {
    status: 'current',
    ageDays,
    label: `Checked ${ageDays}d ago`,
  };
}

/**
 * Filters published tanker schedules deterministically.
 */
export function filterSchedules(schedules = [], filters = {}) {
  const term = String(filters.search || '').trim().toLowerCase();
  const localityType = filters.localityType || 'all';
  const state = filters.state || 'All';
  const status = filters.status || 'all';

  return schedules
    .map(sanitizeScheduleRecord)
    .filter(Boolean)
    .filter((item) => {
      if (localityType !== 'all' && item.localityType !== localityType) return false;
      if (state !== 'All' && item.state !== state) return false;
      if (status !== 'all' && item.status !== status) return false;
      if (!term) return true;
      const haystack = [
        item.id,
        item.localityCode,
        item.localityName,
        item.state,
        item.district,
        item.authorityName,
        item.fillingPoint,
        item.scheduleWindow,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    })
    .sort(
      (a, b) =>
        a.localityType.localeCompare(b.localityType, 'en') ||
        a.localityCode.localeCompare(b.localityCode, 'en') ||
        a.scheduleWindow.localeCompare(b.scheduleWindow, 'en'),
    );
}

/**
 * Groups schedules by ward or village locality key.
 */
export function groupSchedulesByLocality(schedules = []) {
  const groups = new Map();
  for (const raw of schedules) {
    const item = sanitizeScheduleRecord(raw);
    if (!item) continue;
    const type = ALLOWED_LOCALITY_TYPES.includes(item.localityType) ? item.localityType : 'ward';
    const key = `${type}:${item.state}:${item.district}:${item.localityCode}`.toLowerCase();
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        localityType: type,
        localityCode: item.localityCode,
        localityName: item.localityName,
        state: item.state,
        district: item.district,
        schedules: [],
      });
    }
    groups.get(key).schedules.push(item);
  }
  return [...groups.values()].sort(
    (a, b) =>
      a.localityType.localeCompare(b.localityType, 'en') ||
      a.state.localeCompare(b.state, 'en') ||
      a.localityCode.localeCompare(b.localityCode, 'en'),
  );
}

/**
 * Computes field-level changes between two versions of the same schedule.
 */
export function diffScheduleChanges(previous, next) {
  if (!previous || !next) return [];
  const fields = [
    ['scheduleWindow', 'Delivery window'],
    ['fillingPoint', 'Filling point'],
    ['status', 'Schedule status'],
    ['capacityLitres', 'Tanker capacity'],
    ['supplyMode', 'Supply mode'],
  ];
  const changes = [];
  for (const [field, label] of fields) {
    if (String(previous[field] ?? '') !== String(next[field] ?? '')) {
      changes.push({
        field,
        label,
        before: previous[field] ?? 'Not listed',
        after: next[field] ?? 'Not listed',
      });
    }
  }
  const prevDays = Array.isArray(previous.days) ? previous.days.join(', ') : '';
  const nextDays = Array.isArray(next.days) ? next.days.join(', ') : '';
  if (prevDays !== nextDays) {
    changes.push({
      field: 'days',
      label: 'Scheduled days',
      before: prevDays || 'Not listed',
      after: nextDays || 'Not listed',
    });
  }
  return changes;
}

/**
 * Detects duplicate/conflicting active schedules for the same locality, window, and days.
 */
export function detectScheduleConflicts(schedules = []) {
  const buckets = new Map();
  const conflicts = [];
  for (const raw of schedules) {
    const item = sanitizeScheduleRecord(raw);
    if (!item || item.status === 'cancelled' || item.status === 'suspended') continue;
    const daysKey = Array.isArray(item.days)
      ? [...item.days].map((d) => String(d).trim().toLowerCase()).sort().join(',')
      : '';
    const slotKey = `${item.localityType}:${item.state}:${item.district}:${item.localityCode}:${item.scheduleWindow}:${daysKey}`.toLowerCase();
    const prior = buckets.get(slotKey);
    if (prior && prior.id !== item.id) {
      conflicts.push({
        slotKey,
        scheduleIds: [prior.id, item.id],
        locality: `${item.localityCode} (${item.localityName})`,
        reason: 'Two active published schedules overlap the same locality, window, and days.',
      });
    } else {
      buckets.set(slotKey, item);
    }
  }
  return conflicts;
}

/**
 * Applies a published schedule update safely:
 * - Rejects unknown schedule IDs, invalid statuses, invalid timestamps, or unsafe URLs.
 * - Ignores stale/out-of-order updates whose sourcePublishedAt precedes the current version.
 * - Treats identical content as a no-op without duplicating revision history.
 * - Increments version and appends changeHistory on genuine modifications.
 */
export function applyScheduleUpdate(schedules = [], update = {}) {
  const index = schedules.findIndex((item) => item.id === update?.id);
  if (index === -1) {
    return {
      ok: false,
      code: 'schedule-not-found',
      message: 'No existing schedule matches that ID.',
      schedules,
      changes: [],
    };
  }
  const current = schedules[index];
  const nextStatus = update.status ?? current.status;
  if (!ALLOWED_SCHEDULE_STATUSES.includes(nextStatus)) {
    return {
      ok: false,
      code: 'invalid-status',
      message: 'Unsupported schedule status.',
      schedules,
      changes: [],
    };
  }
  const nextSourceUrl = safeHttpUrl(update.sourceUrl || current.sourceUrl || '');
  if (!nextSourceUrl.startsWith('https://')) {
    return {
      ok: false,
      code: 'unsafe-source-url',
      message: 'Schedule updates require a valid HTTPS official source URL.',
      schedules,
      changes: [],
    };
  }
  const updatedAtMs = parseIsoTimestamp(update.sourcePublishedAt);
  if (updatedAtMs === null) {
    return {
      ok: false,
      code: 'invalid-timestamp',
      message: 'Schedule updates require a valid sourcePublishedAt ISO timestamp.',
      schedules,
      changes: [],
    };
  }
  const currentPublishedMs = parseIsoTimestamp(current.sourcePublishedAt);
  if (currentPublishedMs !== null && updatedAtMs < currentPublishedMs) {
    return {
      ok: false,
      code: 'stale-update-ignored',
      message: 'Incoming schedule notice is older than the currently stored publication timestamp.',
      schedules,
      changes: [],
    };
  }

  const candidate = sanitizeScheduleRecord({
    ...current,
    scheduleWindow: update.scheduleWindow ?? current.scheduleWindow,
    fillingPoint: update.fillingPoint ?? current.fillingPoint,
    days: Array.isArray(update.days) ? update.days.map((d) => sanitizePlainText(d, { max: 16, multiline: false })) : current.days,
    capacityLitres: update.capacityLitres ?? current.capacityLitres,
    supplyMode: update.supplyMode ?? current.supplyMode,
    status: nextStatus,
    sourceUrl: nextSourceUrl,
    sourcePublishedAt: update.sourcePublishedAt,
    sourceCheckedAt: update.sourceCheckedAt || update.sourcePublishedAt,
    liveTelemetryFeedVerified: false,
    liveFeedUrl: null,
    lastTelemetryAt: null,
  });

  const changes = diffScheduleChanges(current, candidate);
  if (changes.length === 0) {
    return {
      ok: true,
      code: 'unchanged',
      message: 'Schedule matches the current published version; no revision added.',
      schedules,
      changes: [],
    };
  }

  const nextVersion = (current.version || 1) + 1;
  const summary =
    sanitizePlainText(update.changeSummary || '', { max: 240, multiline: false }) ||
    changes.map((c) => `${c.label}: ${c.before} → ${c.after}`).join('; ');

  const updatedRecord = {
    ...candidate,
    version: nextVersion,
    previousVersionId: `${current.id}@v${current.version || 1}`,
    changeHistory: [
      ...(Array.isArray(current.changeHistory) ? current.changeHistory : []),
      {
        version: nextVersion,
        changedAt: update.sourcePublishedAt,
        summary,
        sourceUrl: nextSourceUrl,
      },
    ],
  };

  const nextSchedules = schedules.slice();
  nextSchedules[index] = updatedRecord;

  return {
    ok: true,
    code: 'updated',
    message: `Schedule updated to v${nextVersion} with ${changes.length} change(s).`,
    schedules: nextSchedules,
    changes,
    updatedRecord,
    conflicts: detectScheduleConflicts(nextSchedules),
  };
}

/**
 * Deterministic routing of water-quality complaints to primary & escalation authorities.
 */
export function routeWaterQualityComplaint({
  localityType = 'ward',
  issueCategory = 'turbidity_colour',
  severity = 'standard',
  waterSource = 'municipal_tanker',
} = {}) {
  const byId = Object.fromEntries(QUALITY_AUTHORITIES.map((a) => [a.id, a]));
  const isUrgent = severity === 'urgent' || issueCategory === 'suspected_contamination';

  let primary = byId['municipal-water-lab'];
  let escalation = byId['state-pollution-cpcb'];
  let rationale = 'Standard urban water-quality complaints route to the municipal water board laboratory and zonal engineer.';
  let urgency = isUrgent ? 'urgent' : 'standard';

  if (localityType === 'village') {
    if (isUrgent) {
      primary = byId['municipal-emergency-health'];
      escalation = byId['rural-phed-jjm'];
      rationale =
        'Urgent suspected contamination in a rural village routes immediately to emergency water/public health officers alongside the Block PHED & Gram Panchayat committee.';
    } else {
      primary = byId['rural-phed-jjm'];
      escalation = byId['state-pollution-cpcb'];
      rationale =
        'Rural village tanker and piped water-quality issues route to the Gram Panchayat water committee, Block PHED, and Jal Jeevan Mission testing desk.';
    }
  } else if (isUrgent) {
    primary = byId['municipal-emergency-health'];
    escalation = byId['municipal-water-lab'];
    rationale =
      'Suspected contamination or urgent health-risk reports route to the 24x7 water emergency control room and District Health Officer, backed by the municipal testing lab.';
  } else if (issueCategory === 'seal_hygiene' || waterSource === 'unknown_vendor') {
    primary = byId['tanker-licensing-desk'];
    escalation = byId['municipal-water-lab'];
    rationale =
      'Tanker hatch hygiene, broken seals, or unverified private vendors route to the municipal tanker licensing & health-safety desk.';
  }

  return {
    urgency,
    primary,
    escalation,
    rationale,
    bisReference: 'Reference standard: BIS IS 10500 (drinking water specifications). Verify lab limits directly with the official testing authority.',
    externalFilingNotice:
      'Routing does not submit an official complaint. File directly on the linked government portal to obtain an official docket number.',
  };
}

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stableShortHash(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
}

/**
 * Generates a normalized deduplication fingerprint for missed-delivery and
 * water-quality complaint reports.
 */
export function buildComplaintFingerprint(report = {}) {
  const kind = normalizeToken(report.kind);
  const locality = normalizeToken(report.localityKey || report.localityCode);
  const date = String(report.incidentDate || '').trim();
  const scope =
    kind === 'missed_delivery'
      ? normalizeToken(report.scheduleId || report.scheduleWindow)
      : normalizeToken(report.issueCategory);
  return `${kind}|${locality}|${date}|${scope}`;
}

export function generateComplaintReferenceId(incidentDate, fingerprint, sequence = 1) {
  const compactDate = String(incidentDate || '0000-00-00').replace(/-/g, '').slice(0, 8);
  const suffix = stableShortHash(`${fingerprint}|${sequence}`);
  return `CWT-${compactDate}-${suffix}`;
}

/**
 * Validates, minimizes/sanitizes, deduplicates, and records a local complaint observation.
 */
export function submitComplaintReport(
  existingReports = [],
  input = {},
  { now = new Date().toISOString() } = {},
) {
  const today = String(now instanceof Date ? now.toISOString() : now).slice(0, 10);
  const errors = [];

  if (!['missed_delivery', 'water_quality'].includes(input.kind)) {
    errors.push('Choose a valid complaint type (missed delivery or water quality).');
  }
  if (!input.localityCode || !String(input.localityCode).trim()) {
    errors.push('Select a ward or village.');
  }
  if (!isValidIsoDate(input.incidentDate)) {
    errors.push('Enter a valid incident date (YYYY-MM-DD).');
  } else if (input.incidentDate > today) {
    errors.push('Incident date cannot be in the future.');
  }
  if (input.kind === 'missed_delivery' && !String(input.scheduleId || '').trim()) {
    errors.push('Select the published tanker schedule slot for the missed delivery.');
  }
  if (input.kind === 'water_quality' && !String(input.issueCategory || '').trim()) {
    errors.push('Select the observed water-quality issue category.');
  }

  const sanitizedSummary = minimizeForExternal(
    sanitizePlainText(input.summary || '', { max: 320, multiline: false }),
  );
  if (sanitizedSummary.length < 10) {
    errors.push('Add a brief factual description (at least 10 characters) without personal IDs or phone numbers.');
  }

  if (errors.length > 0) {
    return { ok: false, duplicate: false, errors, reports: existingReports };
  }

  const localityType = ALLOWED_LOCALITY_TYPES.includes(input.localityType) ? input.localityType : 'ward';
  const localityCode = sanitizePlainText(input.localityCode, { max: 60, multiline: false });
  const localityName = sanitizePlainText(input.localityName || localityCode, { max: 140, multiline: false });
  const fingerprint = buildComplaintFingerprint({
    kind: input.kind,
    localityCode,
    incidentDate: input.incidentDate,
    scheduleId: input.scheduleId,
    scheduleWindow: input.scheduleWindow,
    issueCategory: input.issueCategory,
  });

  const duplicateMatch = existingReports.find(
    (entry) => entry.fingerprint === fingerprint && entry.status !== 'resolved_locally',
  );
  if (duplicateMatch) {
    return {
      ok: false,
      duplicate: true,
      existingReferenceId: duplicateMatch.referenceId,
      message: `Duplicate report detected for this locality, date, and ${
        input.kind === 'missed_delivery' ? 'schedule slot' : 'issue category'
      }. Track existing reference ${duplicateMatch.referenceId} instead.`,
      reports: existingReports,
    };
  }

  const routed =
    input.kind === 'water_quality'
      ? routeWaterQualityComplaint({
          localityType,
          issueCategory: input.issueCategory,
          severity: input.severity,
          waterSource: input.waterSource,
        })
      : null;

  const timestamp = now instanceof Date ? now.toISOString() : String(now);
  const referenceId = generateComplaintReferenceId(
    input.incidentDate,
    fingerprint,
    existingReports.length + 1,
  );

  const record = {
    referenceId,
    fingerprint,
    kind: input.kind,
    localityType,
    localityCode,
    localityName,
    scheduleId: input.kind === 'missed_delivery' ? sanitizePlainText(input.scheduleId, { max: 80, multiline: false }) : null,
    scheduleWindow: input.kind === 'missed_delivery' ? sanitizePlainText(input.scheduleWindow || '', { max: 80, multiline: false }) : null,
    issueCategory: input.kind === 'water_quality' ? sanitizePlainText(input.issueCategory, { max: 60, multiline: false }) : null,
    severity: input.kind === 'water_quality' ? (input.severity === 'urgent' ? 'urgent' : 'standard') : null,
    routedAuthorityName: routed
      ? routed.primary.name
      : sanitizePlainText(input.authorityName || 'Responsible municipal/rural water board', { max: 160, multiline: false }),
    routedAuthorityUrl: safeHttpUrl(routed ? routed.primary.grievanceUrl : input.authorityUrl || ''),
    incidentDate: input.incidentDate,
    summary: sanitizedSummary,
    recordOrigin: 'local-citizen-observation',
    status: 'logged_locally',
    createdAt: timestamp,
    updatedAt: timestamp,
    history: [
      {
        status: 'logged_locally',
        at: timestamp,
        note: 'Logged locally on this device. Not submitted to an external government portal.',
      },
    ],
  };

  return {
    ok: true,
    duplicate: false,
    record,
    reports: [record, ...existingReports],
    message: `Local reference ${referenceId} created. File on the official authority portal for a government docket.`,
  };
}

/**
 * Case-insensitive lookup by local complaint reference ID.
 */
export function lookupComplaintByReference(reports = [], referenceId = '') {
  const normalized = String(referenceId || '').trim().toUpperCase();
  if (!normalized) return null;
  return reports.find((item) => String(item.referenceId || '').toUpperCase() === normalized) || null;
}

/**
 * Transitions a tracked complaint's local status with strict state validation.
 */
export function transitionComplaintStatus(
  reports = [],
  referenceId,
  nextStatus,
  note = '',
  now = new Date().toISOString(),
) {
  if (!ALLOWED_COMPLAINT_STATUSES.includes(nextStatus)) {
    return { ok: false, message: 'Unsupported tracking status.', reports };
  }
  const normalizedRef = String(referenceId || '').trim().toUpperCase();
  const idx = reports.findIndex((item) => String(item.referenceId || '').toUpperCase() === normalizedRef);
  if (idx === -1) {
    return { ok: false, message: `Reference ${normalizedRef || '(empty)'} not found.`, reports };
  }
  const current = reports[idx];
  const allowed = STATUS_TRANSITIONS[current.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      message: `Cannot move from ${current.status} to ${nextStatus}.`,
      reports,
    };
  }
  const timestamp = now instanceof Date ? now.toISOString() : String(now);
  const safeNote = minimizeForExternal(sanitizePlainText(note || '', { max: 240, multiline: false }));
  const updated = {
    ...current,
    status: nextStatus,
    updatedAt: timestamp,
    history: [
      ...(Array.isArray(current.history) ? current.history : []),
      {
        status: nextStatus,
        at: timestamp,
        note: safeNote || `Local tracking status updated to ${nextStatus}.`,
      },
    ],
  };
  const nextReports = reports.slice();
  nextReports[idx] = updated;
  return { ok: true, record: updated, reports: nextReports, message: `Updated ${updated.referenceId} to ${nextStatus}.` };
}

export function loadLocalComplaints(storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    if (!store) return [];
    const raw = store.getItem(COMPLAINT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalComplaints(storage, reports) {
  try {
    const store = storage ?? globalThis.localStorage;
    if (!store) return false;
    store.setItem(COMPLAINT_STORAGE_KEY, JSON.stringify(reports));
    return true;
  } catch {
    return false;
  }
}

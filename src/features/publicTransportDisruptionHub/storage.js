/**
 * @file storage.js
 * @description Versioned localStorage persistence for the Public Transport
 * Disruption and Passenger Rights Hub (#7484) with pre-save PII sanitization,
 * corrupt-payload recovery, and SSR / blocked-storage in-memory fallback.
 */

import {
  ALLOWED_CONFLICT_TRANSITIONS,
  CONFLICT_REVIEW_STATUSES,
  MAX_AUDIT_ENTRIES,
  MAX_LOCAL_REPORTS,
  SCHEMA_VERSION,
} from './schema.js';
import { sanitizeReportForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs.public_transport_disruption_hub.v1';

let memoryStore = null;

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getDefaultHubState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    jurisdictionId: 'maharashtra',
    mode: 'city_bus',
    disruptionType: 'route_diversion',
    hasAccessibilityImpact: false,
    priorGrievanceFiled: false,
    passengerReports: [],
    conflictReviews: {},
    auditLog: [],
    checkedChecklistIds: [],
  };
}

function sanitizeConflictReviews(rawReviews) {
  if (!rawReviews || typeof rawReviews !== 'object' || Array.isArray(rawReviews)) {
    return {};
  }
  const safe = {};
  for (const [conflictId, entry] of Object.entries(rawReviews)) {
    if (!entry || typeof entry !== 'object') continue;
    const status = CONFLICT_REVIEW_STATUSES.includes(entry.status) ? entry.status : 'open';
    safe[String(conflictId).slice(0, 80)] = {
      status,
      updatedAt: String(entry.updatedAt || '').slice(0, 30),
      lastNote: String(entry.lastNote || '').slice(0, 500),
      reviewerRole: String(entry.reviewerRole || 'citizen_reviewer').slice(0, 40),
      allowedNext: [...(ALLOWED_CONFLICT_TRANSITIONS[status] || [])],
    };
  }
  return safe;
}

function sanitizeAuditLog(rawLog) {
  if (!Array.isArray(rawLog)) return [];
  return rawLog
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.hash === 'string')
    .slice(-MAX_AUDIT_ENTRIES)
    .map((entry) => ({
      index: Number.isInteger(entry.index) ? entry.index : 0,
      timestamp: String(entry.timestamp || '').slice(0, 30),
      action: String(entry.action || '').slice(0, 64),
      targetId: String(entry.targetId || '').slice(0, 80),
      fromStatus: entry.fromStatus ? String(entry.fromStatus).slice(0, 40) : null,
      toStatus: entry.toStatus ? String(entry.toStatus).slice(0, 40) : null,
      note: String(entry.note || '').slice(0, 500),
      redactedCount: Number.isFinite(entry.redactedCount) ? entry.redactedCount : 0,
      prevHash: String(entry.prevHash || ''),
      hash: String(entry.hash || ''),
    }));
}

export function loadHubState() {
  const defaults = getDefaultHubState();
  const storage = getSafeLocalStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return defaults;
    }

    const reports = Array.isArray(parsed.passengerReports)
      ? parsed.passengerReports
          .slice(0, MAX_LOCAL_REPORTS)
          .map(sanitizeReportForStorage)
          .filter(Boolean)
      : [];

    const checkedIds = Array.isArray(parsed.checkedChecklistIds)
      ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [];

    return {
      schemaVersion: SCHEMA_VERSION,
      jurisdictionId: typeof parsed.jurisdictionId === 'string' ? parsed.jurisdictionId : defaults.jurisdictionId,
      mode: typeof parsed.mode === 'string' ? parsed.mode : defaults.mode,
      disruptionType: typeof parsed.disruptionType === 'string' ? parsed.disruptionType : defaults.disruptionType,
      hasAccessibilityImpact: Boolean(parsed.hasAccessibilityImpact),
      priorGrievanceFiled: Boolean(parsed.priorGrievanceFiled),
      passengerReports: reports,
      conflictReviews: sanitizeConflictReviews(parsed.conflictReviews),
      auditLog: sanitizeAuditLog(parsed.auditLog),
      checkedChecklistIds: checkedIds,
    };
  } catch {
    return defaults;
  }
}

export function saveHubState(state) {
  const defaults = getDefaultHubState();
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    jurisdictionId: typeof state?.jurisdictionId === 'string' ? state.jurisdictionId : defaults.jurisdictionId,
    mode: typeof state?.mode === 'string' ? state.mode : defaults.mode,
    disruptionType: typeof state?.disruptionType === 'string' ? state.disruptionType : defaults.disruptionType,
    hasAccessibilityImpact: Boolean(state?.hasAccessibilityImpact),
    priorGrievanceFiled: Boolean(state?.priorGrievanceFiled),
    passengerReports: Array.isArray(state?.passengerReports)
      ? state.passengerReports
          .slice(0, MAX_LOCAL_REPORTS)
          .map(sanitizeReportForStorage)
          .filter(Boolean)
      : [],
    conflictReviews: sanitizeConflictReviews(state?.conflictReviews),
    auditLog: sanitizeAuditLog(state?.auditLog),
    checkedChecklistIds: Array.isArray(state?.checkedChecklistIds)
      ? state.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
  };

  const serialized = JSON.stringify(payload);
  const storage = getSafeLocalStorage();
  if (storage) {
    storage.setItem(STORAGE_KEY, serialized);
  } else {
    memoryStore = serialized;
  }
  return payload;
}

export function clearHubState() {
  const storage = getSafeLocalStorage();
  if (storage) {
    storage.removeItem(STORAGE_KEY);
  }
  memoryStore = null;
  return getDefaultHubState();
}

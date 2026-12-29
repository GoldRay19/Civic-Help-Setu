/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * privacy redaction and safe in-memory fallback when browser storage is blocked
 * or quota-exceeded (#7488).
 */

import { CONFLICT_CLUSTERS, SEED_USER_REPORTS } from './catalog.js';
import {
  sanitizeConflictReviewRecord,
  sanitizeUserReportForStorage,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  MAX_CHECKLIST_ITEMS,
  MAX_LOCAL_REPORTS,
  SCHEMA_VERSION,
} from './schema.js';

export const STORAGE_KEY = 'chs_consumer_recall_agg_v1';

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getDefaultConflictDecisions() {
  const initial = {};
  for (const cluster of CONFLICT_CLUSTERS) {
    initial[cluster.id] = {
      conflictId: cluster.id,
      reviewDecision: 'pending_review',
      selectedNoticeId: null,
      rationale: '',
      referenceUrl: '',
      updatedDate: '',
      auditHistory: [
        {
          id: `aud_init_${cluster.id}`,
          timestampDate: DEFAULT_REFERENCE_DATE,
          actorRole: 'system_intake',
          action: 'conflict_detected',
          fromDecision: null,
          toDecision: 'pending_review',
          rationale: 'Conflicting regulator and voluntary notices flagged for human review.',
          referenceUrl: '',
        },
      ],
    };
  }
  return initial;
}

export function getDefaultWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'all',
    categoryId: 'all',
    includeSuperseded: false,
    includeUnknownJurisdiction: false,
    isAcuteHazard: false,
    isSellerRefusingRemedy: false,
    compactMode: false,
    checkedChecklistIds: [],
    userReports: SEED_USER_REPORTS.map(sanitizeUserReportForStorage),
    conflictDecisions: getDefaultConflictDecisions(),
    referenceDate: DEFAULT_REFERENCE_DATE,
  };
}

function normalizeStatePayload(raw) {
  const defaults = getDefaultWorkspaceState();
  const safe = raw && typeof raw === 'object' ? raw : {};

  const checkedChecklistIds = Array.isArray(safe.checkedChecklistIds)
    ? Array.from(new Set(safe.checkedChecklistIds.filter((id) => typeof id === 'string'))).slice(
        0,
        MAX_CHECKLIST_ITEMS
      )
    : [];

  const userReports = Array.isArray(safe.userReports)
    ? safe.userReports.slice(0, MAX_LOCAL_REPORTS).map(sanitizeUserReportForStorage)
    : defaults.userReports;

  const conflictDecisions = { ...getDefaultConflictDecisions() };
  if (safe.conflictDecisions && typeof safe.conflictDecisions === 'object') {
    for (const [key, value] of Object.entries(safe.conflictDecisions)) {
      if (conflictDecisions[key]) {
        conflictDecisions[key] = sanitizeConflictReviewRecord({
          ...conflictDecisions[key],
          ...value,
          conflictId: key,
        });
      }
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: typeof safe.stateId === 'string' ? safe.stateId : defaults.stateId,
    categoryId: typeof safe.categoryId === 'string' ? safe.categoryId : defaults.categoryId,
    includeSuperseded: Boolean(safe.includeSuperseded),
    includeUnknownJurisdiction: Boolean(safe.includeUnknownJurisdiction),
    isAcuteHazard: Boolean(safe.isAcuteHazard),
    isSellerRefusingRemedy: Boolean(safe.isSellerRefusingRemedy),
    compactMode: Boolean(safe.compactMode),
    checkedChecklistIds,
    userReports,
    conflictDecisions,
    referenceDate: isValidIsoDate(safe.referenceDate)
      ? safe.referenceDate
      : DEFAULT_REFERENCE_DATE,
  };
}

export function loadWorkspaceState() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return getDefaultWorkspaceState();
    const parsed = JSON.parse(raw);
    return normalizeStatePayload(parsed);
  } catch {
    return getDefaultWorkspaceState();
  }
}

export function saveWorkspaceState(state) {
  const safePayload = normalizeStatePayload(state);
  const serialized = JSON.stringify(safePayload);
  const storage = getSafeStorage();

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage' };
    } catch {
      memoryFallback = serialized;
      return { persisted: false, backend: 'memory' };
    }
  }

  memoryFallback = serialized;
  return { persisted: false, backend: 'memory' };
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal failures in restricted contexts.
    }
  }
  return getDefaultWorkspaceState();
}

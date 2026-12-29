/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction and safe in-memory fallback when storage is unavailable (#7311).
 */

import { sanitizeFollowUpForStorage } from './privacy.js';
import { MAX_LOCAL_RECORDS, SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs_rera_project_monitor_v1';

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

export function getDefaultMonitorState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'maharashtra',
    haryanaBench: 'unspecified',
    complaintCategory: 'missing_or_inaccurate_qpr',
    landAreaSqm: '',
    apartmentCount: '',
    hasPreReraCc: false,
    isRenovationOnly: false,
    checkedChecklistIds: [],
    followUpEntries: [],
  };
}

export function loadMonitorState() {
  const defaults = getDefaultMonitorState();
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const entries = Array.isArray(parsed.followUpEntries)
      ? parsed.followUpEntries.slice(0, MAX_LOCAL_RECORDS).map(sanitizeFollowUpForStorage)
      : [];

    const checkedIds = Array.isArray(parsed.checkedChecklistIds)
      ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [];

    return {
      schemaVersion: SCHEMA_VERSION,
      stateId: typeof parsed.stateId === 'string' ? parsed.stateId : defaults.stateId,
      haryanaBench: typeof parsed.haryanaBench === 'string' ? parsed.haryanaBench : defaults.haryanaBench,
      complaintCategory:
        typeof parsed.complaintCategory === 'string'
          ? parsed.complaintCategory
          : defaults.complaintCategory,
      landAreaSqm: typeof parsed.landAreaSqm === 'string' ? parsed.landAreaSqm : '',
      apartmentCount: typeof parsed.apartmentCount === 'string' ? parsed.apartmentCount : '',
      hasPreReraCc: Boolean(parsed.hasPreReraCc),
      isRenovationOnly: Boolean(parsed.isRenovationOnly),
      checkedChecklistIds: checkedIds,
      followUpEntries: entries,
    };
  } catch {
    return defaults;
  }
}

export function saveMonitorState(state) {
  const defaults = getDefaultMonitorState();
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    stateId: typeof state?.stateId === 'string' ? state.stateId : defaults.stateId,
    haryanaBench: typeof state?.haryanaBench === 'string' ? state.haryanaBench : defaults.haryanaBench,
    complaintCategory:
      typeof state?.complaintCategory === 'string'
        ? state.complaintCategory
        : defaults.complaintCategory,
    landAreaSqm: typeof state?.landAreaSqm === 'string' ? state.landAreaSqm.slice(0, 20) : '',
    apartmentCount: typeof state?.apartmentCount === 'string' ? state.apartmentCount.slice(0, 12) : '',
    hasPreReraCc: Boolean(state?.hasPreReraCc),
    isRenovationOnly: Boolean(state?.isRenovationOnly),
    checkedChecklistIds: Array.isArray(state?.checkedChecklistIds)
      ? state.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    followUpEntries: Array.isArray(state?.followUpEntries)
      ? state.followUpEntries.slice(0, MAX_LOCAL_RECORDS).map(sanitizeFollowUpForStorage)
      : [],
  };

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

export function clearMonitorState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
}

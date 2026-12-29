/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction and safe in-memory fallback when browser storage is blocked (#7316).
 */

import { MAX_LOCAL_RECORDS, SCHEMA_VERSION } from './schema.js';
import { sanitizeFollowUpForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs_air_emission_guide_v1';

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

export function getDefaultGuideState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'maharashtra',
    emissionCategory: 'stack_plume',
    facilityScale: 'unknown_facility',
    inNcrZone: false,
    hasAcuteSymptoms: false,
    checkedChecklistIds: [],
    followUpEntries: [],
  };
}

export function loadGuideState() {
  const defaults = getDefaultGuideState();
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
      emissionCategory: typeof parsed.emissionCategory === 'string' ? parsed.emissionCategory : defaults.emissionCategory,
      facilityScale: typeof parsed.facilityScale === 'string' ? parsed.facilityScale : defaults.facilityScale,
      inNcrZone: Boolean(parsed.inNcrZone),
      hasAcuteSymptoms: Boolean(parsed.hasAcuteSymptoms),
      checkedChecklistIds: checkedIds,
      followUpEntries: entries,
    };
  } catch {
    return defaults;
  }
}

export function saveGuideState(state) {
  const defaults = getDefaultGuideState();
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    stateId: typeof state?.stateId === 'string' ? state.stateId : defaults.stateId,
    emissionCategory: typeof state?.emissionCategory === 'string' ? state.emissionCategory : defaults.emissionCategory,
    facilityScale: typeof state?.facilityScale === 'string' ? state.facilityScale : defaults.facilityScale,
    inNcrZone: Boolean(state?.inNcrZone),
    hasAcuteSymptoms: Boolean(state?.hasAcuteSymptoms),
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

export function clearGuideState() {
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

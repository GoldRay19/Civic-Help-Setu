/**
 * @file storage.js
 * @description SSR-safe localStorage persistence with automatic in-memory fallback
 * for the EV Charging Station Explorer (#5508). Only stores local directory
 * workflow state — never payment credentials, vehicle registration numbers,
 * or user travel histories.
 */

export const STORAGE_KEY = 'chs_ev_charging_station_explorer_v1';

const memoryStore = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadExplorerState(fallbackState) {
  const storage = getBrowserStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore.get(STORAGE_KEY);
    if (!raw) return fallbackState;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallbackState;
    return {
      stations: Array.isArray(parsed.stations) ? parsed.stations : fallbackState.stations,
      notices: Array.isArray(parsed.notices) ? parsed.notices : fallbackState.notices,
      corrections: Array.isArray(parsed.corrections)
        ? parsed.corrections
        : fallbackState.corrections,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallbackState.auditLog,
      lowBandwidth: Boolean(parsed.lowBandwidth),
      selectedCompareIds: Array.isArray(parsed.selectedCompareIds)
        ? parsed.selectedCompareIds
        : fallbackState.selectedCompareIds,
    };
  } catch {
    return fallbackState;
  }
}

export function saveExplorerState(state) {
  const payload = JSON.stringify({
    savedAt: new Date().toISOString(),
    stations: state.stations,
    notices: state.notices,
    corrections: state.corrections,
    auditLog: state.auditLog,
    lowBandwidth: Boolean(state.lowBandwidth),
    selectedCompareIds: state.selectedCompareIds || [],
  });
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, payload);
      return true;
    } catch {
      memoryStore.set(STORAGE_KEY, payload);
      return false;
    }
  }
  memoryStore.set(STORAGE_KEY, payload);
  return true;
}

export function clearExplorerState() {
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  memoryStore.delete(STORAGE_KEY);
}

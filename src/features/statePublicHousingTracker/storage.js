/**
 * @file storage.js
 * @description Offline-first local browser persistence for the State Public Housing
 * Allotment Waiting List & Grievance Process Transparency Tracker (#5458), with a
 * safe in-memory fallback when localStorage is unavailable (SSR, private mode, sandbox).
 */

const STORAGE_PREFIX = 'civic_state_public_housing_tracker_v1_';
const memoryFallback = new Map();

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_PREFIX}__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fall back to in-memory storage when localStorage is unavailable or blocked.
  }
  return { driver: null, mode: 'memory' };
}

export function loadTrackerState(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    return { state: JSON.parse(raw), storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveTrackerState(keySuffix = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const serialized = JSON.stringify(state);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(key, JSON.stringify(state));
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearTrackerState(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore storage removal errors.
    }
  }
}

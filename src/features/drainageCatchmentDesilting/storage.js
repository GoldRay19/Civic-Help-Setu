/**
 * @file storage.js
 * @description Local-only browser persistence for the Drainage Catchment Maintenance Plan &
 * Ward-Level Desilting Accountability Explorer (#5450), with safe in-memory fallback for
 * SSR, private mode, or restricted storage contexts.
 */

const STORAGE_PREFIX = 'civic_drainage_catchment_explorer_v1_';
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
    // Fall back to in-memory storage when localStorage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function loadExplorerState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: null, storageMode: mode };
    }
    return { state: parsed, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveExplorerState(workspaceKey = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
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
    try {
      memoryFallback.set(key, JSON.stringify(state));
    } catch {
      // Ignore serialization failure.
    }
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearExplorerState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore removal error.
    }
  }
}

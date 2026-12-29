/**
 * @file storage.js
 * @description Local-only browser storage for checklists, local complaint preparation drafts,
 * and filter preferences (#6449), with safe in-memory fallback for SSR and blocked storage.
 */

const STORAGE_PREFIX = 'civic_seed_fert_dealer_v1_';
const memoryFallback = new Map();

function resolveStorageDriver() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_PREFIX}__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fall back to in-memory cache when localStorage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function loadWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorageDriver();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return {
      state: parsed && typeof parsed === 'object' ? parsed : null,
      storageMode: mode,
    };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveWorkspaceState(workspaceKey = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorageDriver();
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
      // Ignore fallback serialization failure.
    }
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorageDriver();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore removal error.
    }
  }
}

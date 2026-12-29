/**
 * @file storage.js
 * @description Local-only browser storage for checklist progress, vaccination prep bookmarks,
 * local inaccurate/inaccessible report drafts, and masked acknowledgement references (#6450),
 * with safe in-memory fallback for SSR and restricted storage environments.
 */

const STORAGE_PREFIX = 'civic_state_vet_calendar_v1_';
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
    // Fall back to in-memory storage when localStorage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function loadCalendarState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorageDriver();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return { state: parsed && typeof parsed === 'object' ? parsed : null, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveCalendarState(workspaceKey = 'default', state = {}) {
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
      // Ignore serialization error in fallback cache.
    }
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearCalendarState(workspaceKey = 'default') {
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

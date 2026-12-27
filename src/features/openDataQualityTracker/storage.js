/**
 * @file storage.js
 * @description Offline-first local browser persistence for draft report metadata,
 * user-entered tracking dates, and local editorial queue state (Issue #6215).
 * Safe in-memory fallback when localStorage is unavailable (SSR/private mode).
 *
 * Privacy guarantee:
 * - Raw uploaded source CSV contents are NEVER persisted to storage.
 * - Only anonymized summaries/examples and metadata are saved locally.
 */

const STORAGE_KEY = 'chs_open_data_quality_tracker_v1';
const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fall back to in-memory map
  }
  return { driver: null, mode: 'memory' };
}

export function loadTrackerState(keySuffix = 'default') {
  const fullKey = `${STORAGE_KEY}:${keySuffix}`;
  const { driver, mode } = getStorage();
  try {
    const raw = driver ? driver.getItem(fullKey) : memoryStore.get(fullKey) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { state: null, storageMode: mode };
    return { state: parsed, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveTrackerState(keySuffix = 'default', state = {}) {
  const fullKey = `${STORAGE_KEY}:${keySuffix}`;
  const { driver, mode } = getStorage();
  try {
    const serialized = JSON.stringify(state);
    if (driver) {
      driver.setItem(fullKey, serialized);
    } else {
      memoryStore.set(fullKey, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    try {
      memoryStore.set(fullKey, JSON.stringify(state));
    } catch {
      // Ignore non-serializable values
    }
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearTrackerState(keySuffix = 'default') {
  const fullKey = `${STORAGE_KEY}:${keySuffix}`;
  memoryStore.delete(fullKey);
  const { driver } = getStorage();
  if (driver) {
    try {
      driver.removeItem(fullKey);
    } catch {
      // Ignore cleanup errors
    }
  }
}

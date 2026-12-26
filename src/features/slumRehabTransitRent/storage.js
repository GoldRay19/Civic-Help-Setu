/**
 * @file storage.js
 * @description Offline-first local draft & tracker state storage with schema-version
 * validation, corrupted-draft recovery, and in-memory fallback for SSR / private browsing (#6132).
 */

export const STORAGE_SCHEMA_VERSION = 1;
const STORAGE_PREFIX = 'civic_slum_rehab_tracker_v1_';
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
    // Storage may be blocked in private browsing or unavailable during SSR.
  }
  return { driver: null, mode: 'memory' };
}

/**
 * Loads saved workspace state with corrupted-draft detection and safe recovery.
 * @param {string} [workspaceKey='default']
 * @returns {{ state: object | null, storageMode: 'localStorage' | 'memory', recovered: boolean, error: string | null }}
 */
export function loadTrackerState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) {
      return { state: null, storageMode: mode, recovered: false, error: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return {
        state: null,
        storageMode: mode,
        recovered: true,
        error: 'Stored draft used an incompatible schema version and was safely reset.',
      };
    }
    return { state: parsed.data || null, storageMode: mode, recovered: false, error: null };
  } catch {
    return {
      state: null,
      storageMode: mode,
      recovered: true,
      error: 'Stored draft could not be read and was safely reset so you can continue.',
    };
  }
}

/**
 * Persists tracker state locally (never transmitted to a server).
 * @param {object} data
 * @param {string} [workspaceKey='default']
 * @returns {{ ok: boolean, storageMode: 'localStorage' | 'memory', error: string | null }}
 */
export function saveTrackerState(data, workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const payload = JSON.stringify({
    schemaVersion: STORAGE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    data,
  });
  const { driver, mode } = resolveStorage();
  try {
    if (driver) {
      driver.setItem(key, payload);
    } else {
      memoryFallback.set(key, payload);
    }
    return { ok: true, storageMode: mode, error: null };
  } catch {
    memoryFallback.set(key, payload);
    return {
      ok: false,
      storageMode: 'memory',
      error: 'Browser storage is full or restricted. Changes are kept in memory for this session.',
    };
  }
}

/**
 * Clears saved tracker state from both browser storage and in-memory fallback.
 * @param {string} [workspaceKey='default']
 */
export function clearTrackerState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore deletion errors in restricted storage modes.
    }
  }
}

/**
 * @file storage.js
 * @description Local device-only persistence for private notes, checklist progress,
 * milestone tracking, and unverified user observations (#5456).
 *
 * Official verified records are strictly read-only from catalog.js and are never stored
 * or overwritten here. Uses safe in-memory fallback when localStorage is unavailable.
 */

const STORAGE_PREFIX = 'civic_school_scholarship_fee_waiver_v1_';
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
    // Fallback to session memory in restricted contexts or SSR.
  }
  return { driver: null, mode: 'memory' };
}

/**
 * Load persisted workspace state safely, returning any parse/storage error explicitly.
 * @param {string} [workspaceKey='default']
 * @returns {{ state: object | null, storageMode: 'localStorage' | 'memory', error: string | null }}
 */
export function loadWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) {
      return { state: null, storageMode: mode, error: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        state: null,
        storageMode: mode,
        error: 'Saved workspace data had an unexpected format and was not loaded.',
      };
    }
    return { state: parsed, storageMode: mode, error: null };
  } catch {
    return {
      state: null,
      storageMode: mode,
      error: 'Saved local workspace data could not be read. You can continue with defaults or reset local storage.',
    };
  }
}

/**
 * Persist workspace state locally on the user's device.
 * @param {string} [workspaceKey='default']
 * @param {object} [state={}]
 * @returns {{ ok: boolean, storageMode: 'localStorage' | 'memory', error: string | null }}
 */
export function saveWorkspaceState(workspaceKey = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const serialized = JSON.stringify(state);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode, error: null };
  } catch {
    try {
      memoryFallback.set(key, JSON.stringify(state));
    } catch {
      // Ignore fallback serialization failure.
    }
    return {
      ok: false,
      storageMode: 'memory',
      error: 'Local browser storage is full or unavailable. Changes are kept for this session only.',
    };
  }
}

/**
 * Remove persisted workspace state from both localStorage and memory fallback.
 * @param {string} [workspaceKey='default']
 */
export function clearWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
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

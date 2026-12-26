/**
 * @file storage.js
 * @description Local-only browser storage for user-submitted observations, correction reports,
 * private notes, checklist state, and follow-up milestone tracking in the District Public
 * Cremation and Burial Facility Service Standards Disclosure Monitor (#5455).
 *
 * Uses an in-memory fallback when localStorage is unavailable (SSR, private mode, sandboxed tests).
 * Nothing stored here is transmitted to any server or authority.
 */

const STORAGE_PREFIX = 'chs_cremation_burial_standards_monitor_v1_';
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
    // Fall back safely to in-memory storage when localStorage is blocked.
  }
  return { driver: null, mode: 'memory' };
}

/**
 * Loads saved monitor user-layer state (observations, private notes, reports, checklist, milestones).
 * @param {string} workspaceKey
 * @returns {{ state: object | null, storageMode: 'localStorage' | 'memory' }}
 */
export function loadMonitorState(workspaceKey = 'default') {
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

/**
 * Persists monitor user-layer state locally.
 * @param {string} workspaceKey
 * @param {object} state
 * @returns {{ ok: boolean, storageMode: 'localStorage' | 'memory' }}
 */
export function saveMonitorState(workspaceKey = 'default', state = {}) {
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
    memoryFallback.set(key, JSON.stringify(state));
    return { ok: false, storageMode: 'memory' };
  }
}

/**
 * Clears saved monitor user-layer state.
 * @param {string} workspaceKey
 */
export function clearMonitorState(workspaceKey = 'default') {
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

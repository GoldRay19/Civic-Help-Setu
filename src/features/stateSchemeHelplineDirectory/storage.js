/**
 * @file storage.js
 * @description Offline-first browser persistence for the Public State Government Scheme
 * Helpline Quality and Contact Change History Directory (#5642) with safe in-memory
 * fallback when localStorage is unavailable (SSR, private mode, restricted contexts).
 */

const STORAGE_PREFIX = 'civic_scheme_helpline_dir_v1_';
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
    // Fallback to session memory when localStorage is unavailable or blocked.
  }
  return { driver: null, mode: 'memory' };
}

/**
 * Loads saved directory workflow state (public correction queue, audit trail,
 * ingested records) from localStorage or in-memory fallback.
 * @param {string} [namespace]
 * @returns {{ state: Record<string, any>|null, storageMode: 'localStorage'|'memory' }}
 */
export function loadDirectoryState(namespace = 'default') {
  const key = `${STORAGE_PREFIX}${namespace}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return { state: parsed && typeof parsed === 'object' ? parsed : null, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

/**
 * Persists directory workflow state safely. Never transmits data remotely.
 * @param {string} namespace
 * @param {Record<string, any>} state
 * @returns {{ ok: boolean, storageMode: 'localStorage'|'memory' }}
 */
export function saveDirectoryState(namespace = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${namespace}`;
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
 * Clears persisted workflow state for the given namespace.
 * @param {string} [namespace]
 */
export function clearDirectoryState(namespace = 'default') {
  const key = `${STORAGE_PREFIX}${namespace}`;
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

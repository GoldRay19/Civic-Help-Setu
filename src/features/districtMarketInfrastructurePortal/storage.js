/**
 * @file storage.js
 * @description Safe browser persistence for the District Agricultural Market Infrastructure
 * Grant and Completion Verification Portal (#5641), with automatic in-memory fallback
 * when `localStorage` is unavailable (SSR, private browsing, restricted contexts).
 *
 * Nothing stored here is transmitted remotely.
 */

const STORAGE_PREFIX = 'civic_district_market_infra_portal_v1_';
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
    // Fall back to session memory if localStorage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

/**
 * Loads saved portal state (correction queue, audit trail, ingested records).
 * @param {string} [namespace]
 * @returns {{ state: Record<string, any>|null, storageMode: 'localStorage'|'memory' }}
 */
export function loadPortalState(namespace = 'default') {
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
 * Saves portal state locally. Never transmits data to any external server.
 * @param {string} namespace
 * @param {Record<string, any>} state
 * @returns {{ ok: boolean, storageMode: 'localStorage'|'memory' }}
 */
export function savePortalState(namespace = 'default', state = {}) {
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
    try {
      memoryFallback.set(key, JSON.stringify(state));
    } catch {
      // Ignore unserializable fallback payloads.
    }
    return { ok: false, storageMode: 'memory' };
  }
}

/**
 * Clears saved portal state for the given namespace.
 * @param {string} [namespace]
 */
export function clearPortalState(namespace = 'default') {
  const key = `${STORAGE_PREFIX}${namespace}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore removal errors.
    }
  }
}

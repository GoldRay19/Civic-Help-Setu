/**
 * @file storage.js
 * @description Privacy-safe local browser draft storage for the Industrial Hazardous-Waste
 * Authorization & Annual-Return Disclosure Explorer (#3315). Falls back to an in-memory
 * map when localStorage is unavailable (SSR, private mode, or restricted test contexts).
 */

const STORAGE_PREFIX = 'chs_hw_disclosure_explorer_v1:';
const memoryFallback = new Map();

function getLocalStorageSafe() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_PREFIX}__probe__`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Loads local-only workspace state (checklist + correction drafts) without remote upload.
 * @param {string} scopeKey
 * @returns {{ state: object | null, persistedToDisk: boolean }}
 */
export function loadExplorerState(scopeKey = 'default') {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  const storage = getLocalStorageSafe();
  if (!storage) {
    return { state: memoryFallback.get(key) || null, persistedToDisk: false };
  }
  try {
    const raw = storage.getItem(key);
    return { state: raw ? JSON.parse(raw) : null, persistedToDisk: true };
  } catch {
    return { state: memoryFallback.get(key) || null, persistedToDisk: false };
  }
}

/**
 * Saves local-only workspace state safely.
 * @param {string} scopeKey
 * @param {object} state
 * @returns {{ saved: boolean, persistedToDisk: boolean }}
 */
export function saveExplorerState(scopeKey = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  memoryFallback.set(key, state);
  const storage = getLocalStorageSafe();
  if (!storage) {
    return { saved: true, persistedToDisk: false };
  }
  try {
    storage.setItem(key, JSON.stringify(state));
    return { saved: true, persistedToDisk: true };
  } catch {
    return { saved: true, persistedToDisk: false };
  }
}

/**
 * Clears local-only workspace state.
 * @param {string} scopeKey
 */
export function clearExplorerState(scopeKey = 'default') {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  memoryFallback.delete(key);
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

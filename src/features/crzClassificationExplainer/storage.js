/**
 * @file storage.js
 * @description Privacy-safe local-only persistence for the CRZ Classification and
 * Development-Notice Explainer (#3312). Uses localStorage only after explicit user action
 * and falls back cleanly to in-memory storage in SSR or restricted environments.
 */

const STORAGE_PREFIX = 'chs_crz_classification_explainer_v1:';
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
 * Reads local workspace state without network transmission.
 * @param {string} [scopeKey]
 * @returns {{ state: object | null, persistedToDisk: boolean }}
 */
export function loadExplainerState(scopeKey = 'default') {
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
 * Saves local workspace state safely.
 * @param {string} [scopeKey]
 * @param {object} [state]
 * @returns {{ saved: boolean, persistedToDisk: boolean }}
 */
export function saveExplainerState(scopeKey = 'default', state = {}) {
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
 * Clears saved local workspace state.
 * @param {string} [scopeKey]
 */
export function clearExplainerState(scopeKey = 'default') {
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

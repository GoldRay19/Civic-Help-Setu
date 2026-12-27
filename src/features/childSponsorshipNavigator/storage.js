/**
 * @file storage.js
 * @description Strictly local-only, opt-in browser persistence for Issue #3299 with
 * SSR-safe in-memory fallback. Never writes to localStorage on initial render,
 * never uploads child or caregiver data, and clears immediately on user request.
 */

const STORAGE_PREFIX = 'civic-help-setu:child-sponsorship-navigator:v1:';
const memoryStore = new Map();

function getReadableLocalStorage() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.localStorage ||
      typeof window.localStorage.getItem !== 'function'
    ) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function getWritableLocalStorage() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.localStorage ||
      typeof window.localStorage.setItem !== 'function' ||
      typeof window.localStorage.removeItem !== 'function'
    ) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Reads opt-in local preparation checklist & non-identifying notes without writing.
 * @param {string} [scopeKey]
 * @returns {{ state: object | null, backend: 'localStorage' | 'memory' }}
 */
export function loadLocalPrepState(scopeKey = 'prep-workspace') {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  const storage = getReadableLocalStorage();
  if (!storage) {
    return { state: memoryStore.get(key) ?? null, backend: 'memory' };
  }
  try {
    const raw = storage.getItem(key);
    return { state: raw ? JSON.parse(raw) : null, backend: 'localStorage' };
  } catch {
    return { state: memoryStore.get(key) ?? null, backend: 'memory' };
  }
}

/**
 * Saves preparation state strictly to the local browser after explicit opt-in.
 * @param {string} [scopeKey]
 * @param {object} [value]
 * @returns {{ saved: boolean, backend: 'localStorage' | 'memory' }}
 */
export function saveLocalPrepState(scopeKey = 'prep-workspace', value = {}) {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  memoryStore.set(key, value);
  const storage = getWritableLocalStorage();
  if (!storage) {
    return { saved: true, backend: 'memory' };
  }
  try {
    storage.setItem(key, JSON.stringify(value));
    return { saved: true, backend: 'localStorage' };
  } catch {
    return { saved: true, backend: 'memory' };
  }
}

/**
 * Immediately clears preparation checklist and draft notes from memory & localStorage.
 * @param {string} [scopeKey]
 * @returns {{ cleared: boolean }}
 */
export function clearLocalPrepState(scopeKey = 'prep-workspace') {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  memoryStore.delete(key);
  const storage = getWritableLocalStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage removal errors in restricted environments
    }
  }
  return { cleared: true };
}

/**
 * Versioned local-only storage for the Municipal Budget, Ward Works and
 * Expenditure Tracking Explorer (#6951) with corrupt-payload recovery and
 * SSR/private-mode in-memory fallback.
 */

import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs.municipal_budget_ward_works_explorer.v1';

const DEFAULT_STATE = Object.freeze({
  version: SCHEMA_VERSION,
  checkedDocs: {},
  entries: [],
  showSamples: true,
});

let memoryFallback = null;

function safeCloneDefault() {
  return {
    version: DEFAULT_STATE.version,
    checkedDocs: {},
    entries: [],
    showSamples: true,
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizePersisted(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return safeCloneDefault();
  }
  const checkedDocs = {};
  if (raw.checkedDocs && typeof raw.checkedDocs === 'object' && !Array.isArray(raw.checkedDocs)) {
    for (const [key, val] of Object.entries(raw.checkedDocs)) {
      if (typeof key === 'string' && key.length < 80) {
        checkedDocs[key] = Boolean(val);
      }
    }
  }
  const entries = Array.isArray(raw.entries)
    ? raw.entries
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item) => ({
          ...item,
          provenance: 'user_entered',
          officiallyConfirmed: false,
        }))
    : [];

  return {
    version: SCHEMA_VERSION,
    checkedDocs,
    entries,
    showSamples: typeof raw.showSamples === 'boolean' ? raw.showSamples : true,
  };
}

/**
 * Loads saved state from localStorage or falls back cleanly when corrupt/unavailable.
 */
export function loadExplorerState() {
  const store = getStorage();
  if (!store) {
    return memoryFallback ? sanitizePersisted(memoryFallback) : safeCloneDefault();
  }
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return safeCloneDefault();
    const parsed = JSON.parse(raw);
    return sanitizePersisted(parsed);
  } catch {
    return safeCloneDefault();
  }
}

/**
 * Persists state to localStorage (or memory fallback in SSR/private mode).
 * @returns {{ mode: 'localStorage' | 'memory', ok: boolean }}
 */
export function saveExplorerState(nextState) {
  const sanitized = sanitizePersisted(nextState);
  const store = getStorage();
  if (!store) {
    memoryFallback = sanitized;
    return { mode: 'memory', ok: true };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { mode: 'localStorage', ok: true };
  } catch {
    memoryFallback = sanitized;
    return { mode: 'memory', ok: true };
  }
}

/**
 * Clears saved explorer state from both localStorage and memory fallback.
 */
export function clearExplorerState() {
  memoryFallback = null;
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
  return safeCloneDefault();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}

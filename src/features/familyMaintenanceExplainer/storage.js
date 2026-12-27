/**
 * @file storage.js
 * @description Local-only browser persistence for Issue #3303 with SSR-safe in-memory
 * fallback. Never transmits data over a network and never writes before explicit user action.
 */

const STORAGE_PREFIX = 'civic-help-setu:family-maintenance-explainer:v1:';
const memoryStore = new Map();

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
 * Reads saved explainer state from localStorage (or memory fallback).
 * @param {string} [scopeKey]
 * @returns {{ state: object | null, backend: 'localStorage' | 'memory' }}
 */
export function loadExplainerState(scopeKey = 'workspace') {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  const storage = getLocalStorageSafe();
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
 * Saves explainer state locally after explicit user action.
 * @param {string} [scopeKey]
 * @param {object} [value]
 * @returns {{ saved: boolean, backend: 'localStorage' | 'memory' }}
 */
export function saveExplainerState(scopeKey = 'workspace', value = {}) {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  memoryStore.set(key, value);
  const storage = getLocalStorageSafe();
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
 * Clears local explainer state (for privacy or shared-device safety).
 * @param {string} [scopeKey]
 * @returns {{ cleared: boolean }}
 */
export function clearExplainerState(scopeKey = 'workspace') {
  const key = `${STORAGE_PREFIX}${scopeKey}`;
  memoryStore.delete(key);
  const storage = getLocalStorageSafe();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage removal errors in restricted environments
    }
  }
  return { cleared: true };
}

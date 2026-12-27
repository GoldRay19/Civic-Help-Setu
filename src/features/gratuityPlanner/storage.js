/**
 * @file storage.js
 * @description Local-only browser persistence for Issue #3307 with SSR-safe in-memory
 * fallback. Never reads or transmits data remotely and never writes before user action.
 */

const STORAGE_PREFIX = 'civic-help-setu:gratuity-planner:v1:';
const memoryStore = new Map();

function hasWorkingLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probeKey = `${STORAGE_PREFIX}__probe__`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads saved planner state from localStorage (or memory fallback).
 * @param {string} key
 * @returns {{ state: object | null, backend: 'localStorage' | 'memory' }}
 */
export function loadPlannerState(key = 'workspace') {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  if (hasWorkingLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(fullKey);
      return { state: raw ? JSON.parse(raw) : null, backend: 'localStorage' };
    } catch {
      return { state: memoryStore.get(fullKey) ?? null, backend: 'memory' };
    }
  }
  return { state: memoryStore.get(fullKey) ?? null, backend: 'memory' };
}

/**
 * Persists planner state locally in browser storage (or memory fallback).
 * @param {string} key
 * @param {object} value
 * @returns {{ saved: boolean, backend: 'localStorage' | 'memory' }}
 */
export function savePlannerState(key = 'workspace', value = {}) {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  if (hasWorkingLocalStorage()) {
    try {
      window.localStorage.setItem(fullKey, JSON.stringify(value));
      return { saved: true, backend: 'localStorage' };
    } catch {
      memoryStore.set(fullKey, value);
      return { saved: true, backend: 'memory' };
    }
  }
  memoryStore.set(fullKey, value);
  return { saved: true, backend: 'memory' };
}

/**
 * Clears saved planner state from localStorage and memory fallback.
 * @param {string} key
 * @returns {{ cleared: boolean }}
 */
export function clearPlannerState(key = 'workspace') {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  memoryStore.delete(fullKey);
  if (hasWorkingLocalStorage()) {
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // ignore storage removal errors in restricted environments
    }
  }
  return { cleared: true };
}

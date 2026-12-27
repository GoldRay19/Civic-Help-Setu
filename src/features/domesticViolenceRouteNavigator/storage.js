/**
 * @file storage.js
 * @description Strictly local-only browser persistence for Issue #3302 with SSR-safe
 * in-memory fallback. Opt-in only: never writes to localStorage on initial render,
 * never creates shared/public incident records, and never transmits data over a network.
 */

const STORAGE_PREFIX = 'civic-help-setu:dv-route-navigator:v1:';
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
 * Reads opt-in local safety checklist & notes from localStorage (or memory fallback).
 * Never performs any localStorage write during read.
 * @param {string} [scopeKey]
 * @returns {{ state: object | null, backend: 'localStorage' | 'memory' }}
 */
export function loadLocalSafetyState(scopeKey = 'safety-plan') {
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
 * Persists safety checklist & draft questions strictly on the user's local browser
 * only after explicit user opt-in/action. Never uploads or shares records.
 * @param {string} [scopeKey]
 * @param {object} [value]
 * @returns {{ saved: boolean, backend: 'localStorage' | 'memory' }}
 */
export function saveLocalSafetyState(scopeKey = 'safety-plan', value = {}) {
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
 * Immediately clears local safety checklist and draft notes (used by Quick Exit and
 * Clear Local Notes). Removes both memory and localStorage entries.
 * @param {string} [scopeKey]
 * @returns {{ cleared: boolean }}
 */
export function clearLocalSafetyState(scopeKey = 'safety-plan') {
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

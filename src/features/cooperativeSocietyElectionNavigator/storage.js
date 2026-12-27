/**
 * @file storage.js
 * @description Offline-first local browser persistence for correction preparation checklists
 * and private local notes (Issue #6220), with safe in-memory fallback when localStorage
 * is unavailable (SSR, private browsing, restricted contexts).
 *
 * No membership records are uploaded and no data leaves the user's browser.
 */

const STORAGE_PREFIX = 'civic_coop_election_nav_v1_';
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
    // Fall back to in-memory storage when localStorage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function loadChecklistState(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    return { state: JSON.parse(raw), storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveChecklistState(keySuffix = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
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

export function clearChecklistState(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore cleanup errors.
    }
  }
}

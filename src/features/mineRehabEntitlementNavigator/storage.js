/**
 * @file storage.js
 * @description Offline-first local browser persistence for checklist progress,
 * masked notice/acknowledgement logs, meeting notes, and editorial flags (#6211).
 *
 * All data is sanitized via `sanitizeForStorage` before persisting and stays
 * strictly local to the browser (with safe in-memory fallback for SSR / private mode).
 */

import { sanitizeForStorage } from './privacy.js';

const STORAGE_PREFIX = 'civic_mine_rehab_nav_v1_';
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
    // Fallback to in-memory map when localStorage is unavailable or blocked.
  }
  return { driver: null, mode: 'memory' };
}

export function loadLocalState(keySuffix = 'default') {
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

export function saveLocalState(keySuffix = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  const safeState = sanitizeForStorage(state);
  try {
    const serialized = JSON.stringify(safeState);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(key, JSON.stringify(safeState));
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearLocalState(keySuffix = 'default') {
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

/**
 * @file storage.js
 * @description Offline-first local browser persistence for the District Government College
 * Faculty Vacancy & Recruitment Notice Timeline (#5628), with safe in-memory fallback
 * for SSR, private browsing, or restricted environments. Nothing leaves the browser.
 */

const STORAGE_PREFIX = 'civic_dfvt_v1_';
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

export function loadTimelineState(key = 'default') {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(fullKey) : memoryFallback.get(fullKey) || null;
    if (!raw) return { state: null, storageMode: mode };
    return { state: JSON.parse(raw), storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveTimelineState(key = 'default', state = {}) {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  const { driver, mode } = resolveStorage();
  try {
    const serialized = JSON.stringify(state);
    if (driver) {
      driver.setItem(fullKey, serialized);
    } else {
      memoryFallback.set(fullKey, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(fullKey, JSON.stringify(state));
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearTimelineState(key = 'default') {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  memoryFallback.delete(fullKey);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(fullKey);
    } catch {
      // Ignore cleanup errors.
    }
  }
}

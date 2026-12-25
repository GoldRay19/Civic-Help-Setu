/**
 * @file storage.js
 * @description Offline-first per-notice private draft & evidence storage with
 * in-memory fallback when browser storage is unavailable (#5476).
 */

const STORAGE_PREFIX = 'civic_crz_tracker_v1_';
const memoryFallback = new Map();

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = `${STORAGE_PREFIX}__probe__`;
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fall through to in-memory store when storage is blocked or unavailable (SSR/private mode).
  }
  return { driver: null, mode: 'memory' };
}

export function loadNoticeWorkspaceState(noticeId) {
  if (!noticeId) return { state: null, storageMode: 'memory' };
  const key = `${STORAGE_PREFIX}${noticeId}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return { state: parsed, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveNoticeWorkspaceState(noticeId, state) {
  if (!noticeId) return { ok: false, storageMode: 'memory' };
  const key = `${STORAGE_PREFIX}${noticeId}`;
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

export function clearNoticeWorkspaceState(noticeId) {
  if (!noticeId) return;
  const key = `${STORAGE_PREFIX}${noticeId}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore storage deletion failure.
    }
  }
}

/**
 * @file storage.js
 * @description Safe local browser persistence with in-memory fallback for SSR,
 * private browsing, quota errors, or corrupted JSON (#6206).
 * Unique key prefix prevents collisions with other repository features.
 */

const STORAGE_PREFIX = 'civic_crz_public_hearing_tracker_v1_';
const memoryFallback = new Map();

function resolveStorageDriver() {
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

function readJsonKey(key) {
  const { driver, mode } = resolveStorageDriver();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) ?? null;
    if (!raw) return { data: null, storageMode: mode, error: null };
    return { data: JSON.parse(raw), storageMode: mode, error: null };
  } catch {
    return { data: null, storageMode: mode, error: 'Stored local data could not be parsed and was ignored.' };
  }
}

function writeJsonKey(key, value) {
  const { driver, mode } = resolveStorageDriver();
  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { ok: false, storageMode: mode, error: 'Data could not be serialized for local storage.' };
  }

  try {
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode, error: null };
  } catch {
    memoryFallback.set(key, serialized);
    return {
      ok: false,
      storageMode: 'memory',
      error: 'Browser storage quota reached or blocked; saved temporarily in memory for this tab only.',
    };
  }
}

function deleteKey(key) {
  memoryFallback.delete(key);
  const { driver } = resolveStorageDriver();
  if (!driver) return;
  try {
    driver.removeItem(key);
  } catch {
    // Ignore deletion failure in restricted browsing environments.
  }
}

export function loadNoticeLocalState(noticeId) {
  if (!noticeId) return { state: null, storageMode: 'memory', error: null };
  const result = readJsonKey(`${STORAGE_PREFIX}notice_${noticeId}`);
  return { state: result.data, storageMode: result.storageMode, error: result.error };
}

export function saveNoticeLocalState(noticeId, state) {
  if (!noticeId) return { ok: false, storageMode: 'memory', error: 'Notice ID is required.' };
  return writeJsonKey(`${STORAGE_PREFIX}notice_${noticeId}`, state);
}

export function clearNoticeLocalState(noticeId) {
  if (!noticeId) return;
  deleteKey(`${STORAGE_PREFIX}notice_${noticeId}`);
}

export function loadEditorialFlags() {
  const result = readJsonKey(`${STORAGE_PREFIX}editorial_flags`);
  return {
    flags: Array.isArray(result.data) ? result.data : [],
    storageMode: result.storageMode,
    error: result.error,
  };
}

export function saveEditorialFlags(flags) {
  return writeJsonKey(`${STORAGE_PREFIX}editorial_flags`, Array.isArray(flags) ? flags : []);
}

export function clearAllLocalTrackerState() {
  const { driver } = resolveStorageDriver();
  for (const key of Array.from(memoryFallback.keys())) {
    if (key.startsWith(STORAGE_PREFIX)) memoryFallback.delete(key);
  }
  if (!driver) return;
  try {
    const toRemove = [];
    for (let i = 0; i < driver.length; i += 1) {
      const key = driver.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) toRemove.push(key);
    }
    toRemove.forEach((key) => driver.removeItem(key));
  } catch {
    // Ignore storage clear errors.
  }
}

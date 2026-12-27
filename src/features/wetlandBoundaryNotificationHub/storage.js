/**
 * @file storage.js
 * @description Offline-first per-wetland checklist & private notes storage with
 * safe in-memory fallback for SSR, restricted storage, or private browsing (#6208).
 * Nothing is transmitted to any remote server.
 */

const STORAGE_PREFIX = 'civic_wetland_hub_v1_';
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
    // Fall back to in-memory store when storage is unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function createEmptyPreparationState() {
  return {
    checkedIds: [],
    privateNotes: '',
    updatedAt: null,
  };
}

export function loadPreparationState(wetlandId) {
  if (!wetlandId) {
    return { state: createEmptyPreparationState(), storageMode: 'memory' };
  }
  const key = `${STORAGE_PREFIX}${wetlandId}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: createEmptyPreparationState(), storageMode: mode };
    const parsed = JSON.parse(raw);
    return {
      state: {
        checkedIds: Array.isArray(parsed?.checkedIds) ? parsed.checkedIds : [],
        privateNotes: typeof parsed?.privateNotes === 'string' ? parsed.privateNotes : '',
        updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      storageMode: mode,
    };
  } catch {
    return { state: createEmptyPreparationState(), storageMode: mode };
  }
}

export function savePreparationState(wetlandId, nextState) {
  if (!wetlandId) return { ok: false, storageMode: 'memory' };
  const key = `${STORAGE_PREFIX}${wetlandId}`;
  const payload = {
    checkedIds: Array.isArray(nextState?.checkedIds) ? nextState.checkedIds : [],
    privateNotes: typeof nextState?.privateNotes === 'string' ? nextState.privateNotes : '',
    updatedAt: nextState?.updatedAt || new Date().toISOString(),
  };
  const { driver, mode } = resolveStorage();
  try {
    const serialized = JSON.stringify(payload);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(key, JSON.stringify(payload));
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearPreparationState(wetlandId) {
  if (!wetlandId) return;
  const key = `${STORAGE_PREFIX}${wetlandId}`;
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

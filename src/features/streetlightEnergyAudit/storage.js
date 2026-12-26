/**
 * @file storage.js
 * @description Offline-safe browser persistence for local citizen drafts in the Streetlight
 * Energy Audit and Repair Contract Disclosure Explorer (#6230).
 * Falls back to in-memory Map when localStorage is unavailable (SSR, private mode, sandbox).
 */

const STORAGE_PREFIX = 'civic_streetlight_energy_audit_v1_';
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
    // Fallback to session memory when localStorage is restricted.
  }
  return { driver: null, mode: 'memory' };
}

export function loadDrafts(key = 'drafts') {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(fullKey) : memoryFallback.get(fullKey) || null;
    if (!raw) return { drafts: [], mode };
    const parsed = JSON.parse(raw);
    return { drafts: Array.isArray(parsed) ? parsed : [], mode };
  } catch {
    return { drafts: [], mode };
  }
}

export function saveDrafts(key = 'drafts', drafts = []) {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  const { driver, mode } = resolveStorage();
  const safeList = Array.isArray(drafts) ? drafts : [];
  try {
    const serialized = JSON.stringify(safeList);
    if (driver) {
      driver.setItem(fullKey, serialized);
    } else {
      memoryFallback.set(fullKey, serialized);
    }
    return { ok: true, mode };
  } catch {
    memoryFallback.set(fullKey, JSON.stringify(safeList));
    return { ok: false, mode: 'memory' };
  }
}

export function clearDrafts(key = 'drafts') {
  const fullKey = `${STORAGE_PREFIX}${key}`;
  memoryFallback.delete(fullKey);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(fullKey);
    } catch {
      // Ignore removal error.
    }
  }
}

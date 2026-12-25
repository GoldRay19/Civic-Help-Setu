/**
 * @file storage.js
 * @description Offline-first localStorage persistence with safe in-memory fallback
 * for the District Public Legal Aid Case Intake Readiness and Referral Continuity
 * Workspace (#5449). Works safely under SSR, private mode, and restricted contexts.
 */

const STORAGE_PREFIX = 'civic_legal_aid_intake_v1_';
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
    // Fallback to session memory when localStorage is unavailable or blocked.
  }
  return { driver: null, mode: 'memory' };
}

export function loadWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode, corrupt: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: null, storageMode: mode, corrupt: true };
    }
    return { state: parsed, storageMode: mode, corrupt: false };
  } catch {
    return { state: null, storageMode: mode, corrupt: true };
  }
}

export function saveWorkspaceState(workspaceKey = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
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

export function clearWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore storage removal errors.
    }
  }
}

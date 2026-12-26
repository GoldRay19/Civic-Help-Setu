/**
 * @file storage.js
 * @description Local-only browser persistence for the Public Procurement Tender Clarification
 * and Bid Amendment Change History Viewer (#5454), with safe in-memory fallback for SSR,
 * private browsing, or restricted storage environments.
 */

const STORAGE_PREFIX = 'civic_tender_clarification_history_v1_';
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
    // Fallback cleanly when storage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function loadWorkspaceState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return { state: parsed && typeof parsed === 'object' ? parsed : null, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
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
    try {
      memoryFallback.set(key, JSON.stringify(state));
    } catch {
      // Ignore non-serializable fallback errors.
    }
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

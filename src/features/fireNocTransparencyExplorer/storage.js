/**
 * @file storage.js
 * @description Local-only browser persistence (with SSR/restricted-mode memory fallback)
 * for citizen checklist drafts and verified official-notice correction logs (#5475).
 */

const STORAGE_PREFIX = 'civic_fire_noc_explorer_v1_';
const memoryFallback = new Map();

function hasLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadWorkspaceState(buildingId) {
  const key = `${STORAGE_PREFIX}${buildingId}`;
  if (hasLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        return { state: JSON.parse(raw), storageMode: 'localStorage' };
      }
      return { state: null, storageMode: 'localStorage' };
    } catch {
      // Fallback to memory below
    }
  }
  return { state: memoryFallback.get(key) || null, storageMode: 'memory' };
}

export function saveWorkspaceState(buildingId, state) {
  const key = `${STORAGE_PREFIX}${buildingId}`;
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
      return { storageMode: 'localStorage' };
    } catch {
      // Fallback to memory below
    }
  }
  memoryFallback.set(key, state);
  return { storageMode: 'memory' };
}

export function clearWorkspaceState(buildingId) {
  const key = `${STORAGE_PREFIX}${buildingId}`;
  memoryFallback.delete(key);
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage quota / security errors
    }
  }
}

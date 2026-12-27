/**
 * @file storage.js
 * @description SSR-safe localStorage helper with in-memory fallback for the
 * Forest Rights Claim Community Hearing and Decision Record Preparation Workspace (#6205).
 * Stores ONLY local dates, masked reference codes, checklist progress, and redacted notes.
 */

const STORAGE_KEY = 'chs_fra_hearing_workspace_v1';
let memoryFallback = null;

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted/private environments.
  }
  return null;
}

export function loadWorkspaceState() {
  const store = getStorage();
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state) {
  const serialized = JSON.stringify({
    ...state,
    savedAt: new Date().toISOString(),
  });
  const store = getStorage();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      return true;
    } catch {
      memoryFallback = serialized;
      return false;
    }
  }
  memoryFallback = serialized;
  return false;
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors.
    }
  }
}

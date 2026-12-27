/**
 * @file storage.js
 * @description Safe, SSR-friendly local draft storage with schema versioning,
 * corrupt-payload recovery, and in-memory fallback for Issue #6098.
 */

export const STORAGE_SCHEMA_VERSION = 1;
export const DEFAULT_WORKSPACE_KEY = 'civicbridge_scholarship_bank_rejection_nav_v1';

const memoryStore = new Map();

function getBrowserStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = '__chs_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadDraft(workspaceKey = DEFAULT_WORKSPACE_KEY) {
  const storage = getBrowserStorage();
  if (!storage) {
    const cached = memoryStore.get(workspaceKey) || null;
    return {
      state: cached ? cached.data : null,
      storageMode: 'memory',
      recovered: Boolean(cached),
      error: null,
    };
  }

  try {
    const raw = storage.getItem(workspaceKey);
    if (!raw) {
      return { state: null, storageMode: 'localStorage', recovered: false, error: null };
    }
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== STORAGE_SCHEMA_VERSION ||
      !parsed.data ||
      typeof parsed.data !== 'object'
    ) {
      return {
        state: null,
        storageMode: 'localStorage',
        recovered: false,
        error: 'Saved draft format was outdated or invalid and has been ignored.',
      };
    }
    return {
      state: parsed.data,
      savedAt: parsed.savedAt || null,
      storageMode: 'localStorage',
      recovered: true,
      error: null,
    };
  } catch {
    return {
      state: null,
      storageMode: 'localStorage',
      recovered: false,
      error: 'Saved draft could not be read. Starting with a clean workspace.',
    };
  }
}

export function saveDraft(workspaceKey = DEFAULT_WORKSPACE_KEY, data = {}) {
  const payload = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    data,
  };
  const storage = getBrowserStorage();
  if (!storage) {
    memoryStore.set(workspaceKey, payload);
    return { ok: true, storageMode: 'memory', savedAt: payload.savedAt, error: null };
  }
  try {
    storage.setItem(workspaceKey, JSON.stringify(payload));
    return { ok: true, storageMode: 'localStorage', savedAt: payload.savedAt, error: null };
  } catch {
    memoryStore.set(workspaceKey, payload);
    return {
      ok: false,
      storageMode: 'memory',
      savedAt: payload.savedAt,
      error: 'Browser storage is full or blocked; draft is kept for this session only.',
    };
  }
}

export function clearDraft(workspaceKey = DEFAULT_WORKSPACE_KEY) {
  memoryStore.delete(workspaceKey);
  const storage = getBrowserStorage();
  if (!storage) return { ok: true, storageMode: 'memory' };
  try {
    storage.removeItem(workspaceKey);
    return { ok: true, storageMode: 'localStorage' };
  } catch {
    return { ok: false, storageMode: 'memory' };
  }
}

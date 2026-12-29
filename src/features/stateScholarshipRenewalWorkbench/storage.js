/**
 * @file storage.js
 * @description Versioned local draft persistence with corrupt-payload recovery,
 * session-only mode, and SSR/private-mode in-memory fallback (Issue #6440).
 */

import { normalizeDraftShape } from './schemas.js';

export const STORAGE_SCHEMA_VERSION = 1;
export const DEFAULT_WORKSPACE_KEY = 'civicbridge_state_scholarship_renewal_workbench_v1';

const memoryFallback = new Map();

function probeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = '__chs_ssrw_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadDraft(workspaceKey = DEFAULT_WORKSPACE_KEY) {
  const storage = probeLocalStorage();
  if (!storage) {
    const cached = memoryFallback.get(workspaceKey) || null;
    return {
      state: cached ? normalizeDraftShape(cached.data) : null,
      savedAt: cached ? cached.savedAt : null,
      storageMode: 'memory',
      recovered: Boolean(cached),
      error: null,
    };
  }

  try {
    const raw = storage.getItem(workspaceKey);
    if (!raw) {
      return { state: null, savedAt: null, storageMode: 'localStorage', recovered: false, error: null };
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
        savedAt: null,
        storageMode: 'localStorage',
        recovered: false,
        error: 'Saved local draft used an outdated or invalid format and was ignored.',
      };
    }
    return {
      state: normalizeDraftShape(parsed.data),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      storageMode: 'localStorage',
      recovered: true,
      error: null,
    };
  } catch {
    return {
      state: null,
      savedAt: null,
      storageMode: 'localStorage',
      recovered: false,
      error: 'Saved local draft could not be parsed. Starting cleanly.',
    };
  }
}

export function saveDraft(
  workspaceKey = DEFAULT_WORKSPACE_KEY,
  data = {},
  { sessionOnly = false } = {}
) {
  const normalized = normalizeDraftShape(data) || {};
  const payload = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    data: normalized,
  };

  if (sessionOnly) {
    memoryFallback.set(workspaceKey, payload);
    return { ok: true, storageMode: 'session-memory', savedAt: payload.savedAt, error: null };
  }

  const storage = probeLocalStorage();
  if (!storage) {
    memoryFallback.set(workspaceKey, payload);
    return { ok: true, storageMode: 'memory', savedAt: payload.savedAt, error: null };
  }

  try {
    storage.setItem(workspaceKey, JSON.stringify(payload));
    return { ok: true, storageMode: 'localStorage', savedAt: payload.savedAt, error: null };
  } catch {
    memoryFallback.set(workspaceKey, payload);
    return {
      ok: false,
      storageMode: 'memory',
      savedAt: payload.savedAt,
      error: 'Browser storage is full or restricted; draft is held in memory for this session only.',
    };
  }
}

export function clearDraft(workspaceKey = DEFAULT_WORKSPACE_KEY) {
  memoryFallback.delete(workspaceKey);
  const storage = probeLocalStorage();
  if (!storage) return { ok: true, storageMode: 'memory' };
  try {
    storage.removeItem(workspaceKey);
    return { ok: true, storageMode: 'localStorage' };
  } catch {
    return { ok: false, storageMode: 'memory' };
  }
}

/**
 * User/session-scoped browser storage for local-only drafts, checklist state,
 * and queued correction reports (#6895).
 *
 * Privacy guarantee:
 *   Nothing is transmitted to any backend or government server. Storage keys
 *   are namespaced by actor scope so different local sessions stay isolated.
 */

const STORAGE_PREFIX = 'civic-help-setu:ufhd:v1:';

export function buildStorageKey(scopeId = 'guest') {
  const raw = String(scopeId || 'guest').trim().toLowerCase();
  const safeScope = raw.replace(/[^a-z0-9_-]/g, '').slice(0, 48) || 'guest';
  return `${STORAGE_PREFIX}${safeScope}`;
}

export function createEmptyLocalState() {
  return {
    version: 1,
    checkedChecklistIds: [],
    localDrafts: [],
    corrections: [],
    updatedAt: null,
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Loads scoped local state safely without crashing when storage is blocked or corrupt.
 */
export function loadLocalWorkspaceState(scopeId = 'guest', storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return {
      state: createEmptyLocalState(),
      storageAvailable: false,
      error: 'Browser storage is unavailable. Changes will persist for this session only.',
    };
  }

  try {
    const raw = storage.getItem(buildStorageKey(scopeId));
    if (!raw) {
      return { state: createEmptyLocalState(), storageAvailable: true, error: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: createEmptyLocalState(),
        storageAvailable: true,
        error: 'Saved local state had an invalid format and was reset safely.',
      };
    }
    return {
      state: {
        version: 1,
        checkedChecklistIds: Array.isArray(parsed.checkedChecklistIds)
          ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string')
          : [],
        localDrafts: Array.isArray(parsed.localDrafts)
          ? parsed.localDrafts.filter((d) => d && typeof d === 'object' && typeof d.id === 'string')
          : [],
        corrections: Array.isArray(parsed.corrections)
          ? parsed.corrections.filter((c) => c && typeof c === 'object' && typeof c.id === 'string')
          : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      storageAvailable: true,
      error: null,
    };
  } catch {
    return {
      state: createEmptyLocalState(),
      storageAvailable: true,
      error: 'Could not read saved local drafts. Continuing with an empty local workspace.',
    };
  }
}

/**
 * Persists scoped local state safely, handling quota errors gracefully.
 */
export function saveLocalWorkspaceState(scopeId = 'guest', state, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable.' };
  }
  try {
    const payload = {
      version: 1,
      checkedChecklistIds: Array.isArray(state?.checkedChecklistIds)
        ? state.checkedChecklistIds
        : [],
      localDrafts: Array.isArray(state?.localDrafts) ? state.localDrafts : [],
      corrections: Array.isArray(state?.corrections) ? state.corrections : [],
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(buildStorageKey(scopeId), JSON.stringify(payload));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Could not save locally (storage may be full or blocked by browser settings).',
    };
  }
}

/**
 * Clears only the scoped local workspace entry.
 */
export function clearLocalWorkspaceState(scopeId = 'guest', storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { ok: false };
  try {
    storage.removeItem(buildStorageKey(scopeId));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

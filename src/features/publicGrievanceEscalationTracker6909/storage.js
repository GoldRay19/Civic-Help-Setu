/**
 * @file storage.js
 * @description Memory-only-by-default persistence helper with explicit opt-in,
 * strict allowlist filtering, corrupted-data recovery, and quota-exceeded fallback
 * for Issue #6909.
 */

import { DEFAULT_GUIDE_INPUT, SCHEMA_VERSION, STORAGE_KEY, pickPersistableState } from './schema.js';

function getSafeStorage(providedStorage) {
  if (providedStorage !== undefined) return providedStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

/**
 * Loads optional local preferences if previously opted in.
 * Returns memory-only defaults on missing, malformed, schema-mismatched, or blocked storage.
 */
export function loadLocalPreferences(providedStorage) {
  const fallback = {
    consentToStoreLocally: false,
    guideInput: { ...DEFAULT_GUIDE_INPUT },
    checkedDocIds: [],
    storageNotice: '',
    storageError: false,
  };

  const storage = getSafeStorage(providedStorage);
  if (!storage) return fallback;

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      ...fallback,
      storageNotice: 'Local browser storage is blocked. Running in session-only memory mode.',
      storageError: true,
    };
  }

  if (!raw) return fallback;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors when storage is locked.
    }
    return {
      ...fallback,
      storageNotice: 'Saved local preferences could not be read and were cleared. Running in session-only mode.',
      storageError: true,
    };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
    return {
      ...fallback,
      storageNotice: 'Saved preferences used an older format and were reset to session-only defaults.',
      storageError: true,
    };
  }

  if (!parsed.consentToStoreLocally) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
    return fallback;
  }

  const sanitized = pickPersistableState(parsed);
  return {
    consentToStoreLocally: sanitized.consentToStoreLocally,
    guideInput: sanitized.guideInput,
    checkedDocIds: sanitized.checkedDocIds,
    storageNotice: 'Restored opted-in non-sensitive selections from this browser only.',
    storageError: false,
  };
}

/**
 * Persists only allowlisted non-sensitive fields when `consentToStoreLocally` is true.
 * Removes stored data immediately when consent is false.
 */
export function saveLocalPreferences(state, providedStorage) {
  const storage = getSafeStorage(providedStorage);
  if (!storage) {
    return {
      ok: false,
      notice: 'Local browser storage is unavailable. Changes stay in session memory only.',
    };
  }

  if (!state?.consentToStoreLocally) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { ok: true, notice: 'Session-only mode active. No data is saved to browser storage.' };
    } catch {
      return {
        ok: false,
        notice: 'Could not access local storage to clear prior entries; using memory only.',
      };
    }
  }

  const allowlisted = pickPersistableState(state);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(allowlisted));
    return {
      ok: true,
      notice:
        'Saved non-sensitive selections and checklist IDs locally on this device only. Notes and reference IDs are never saved.',
    };
  } catch (error) {
    const isQuota = error && (error.name === 'QuotaExceededError' || error.code === 22);
    return {
      ok: false,
      notice: isQuota
        ? 'Browser storage quota exceeded. Continuing in session-only memory mode.'
        : 'Browser storage denied the write. Continuing in session-only memory mode.',
    };
  }
}

export function clearLocalPreferences(providedStorage) {
  const storage = getSafeStorage(providedStorage);
  if (!storage) {
    return { ok: true, notice: 'Session data cleared.' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, notice: 'All local preferences and session data have been cleared.' };
  } catch {
    return {
      ok: false,
      notice: 'Session state reset, though browser storage could not be cleared automatically.',
    };
  }
}

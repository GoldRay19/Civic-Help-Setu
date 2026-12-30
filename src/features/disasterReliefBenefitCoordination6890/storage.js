/**
 * @file storage.js
 * @description Consent-gated browser persistence for Issue #6890.
 * Defaults strictly to memory-only (`consentToStoreLocally: false`).
 * Free-text notes and tracking references are NEVER written to localStorage.
 */

import {
  DEFAULT_GUIDE_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateGuideInput,
} from './schema.js';

function getBrowserStorage(overrideStorage) {
  if (overrideStorage !== undefined) return overrideStorage;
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
 * Returns the default memory-only workspace state.
 */
export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    guideInput: {
      ...DEFAULT_GUIDE_INPUT,
      lossCategories: [...DEFAULT_GUIDE_INPUT.lossCategories],
      householdFlags: [...DEFAULT_GUIDE_INPUT.householdFlags],
    },
    checkedDocIds: [],
  };
}

/**
 * Reads persisted state if present and valid; always falls back cleanly to memory-only
 * mode with a user-visible recovery notice if corrupted, mismatched, or blocked.
 * @param {Storage | null | undefined} [storageOverride]
 * @returns {{ state: ReturnType<typeof createDefaultPersistedState>, storageAvailable: boolean, notice: string | null }}
 */
export function loadPersistedState(storageOverride) {
  const fallback = createDefaultPersistedState();
  const storage = getBrowserStorage(storageOverride);
  if (!storage) {
    return {
      state: fallback,
      storageAvailable: false,
      notice:
        'Browser storage is unavailable in this environment. Running in memory-only mode; selections clear when you leave or reload.',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: fallback,
      storageAvailable: false,
      notice:
        'Browser storage access is blocked. Running in memory-only mode; nothing is saved on this device.',
    };
  }

  if (!raw) {
    return { state: fallback, storageAvailable: true, notice: null };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      clearPersistedState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Saved local data was malformed and was cleared. Restarted in memory-only mode.',
      };
    }

    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      clearPersistedState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice:
          'Saved local data used an older schema version and was reset for safety. Re-enable local saving if desired.',
      };
    }

    if (parsed.consentToStoreLocally !== true) {
      clearPersistedState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Local storage consent was not active, so saved data was cleared.',
      };
    }

    const validated = validateGuideInput(parsed.guideInput);
    const checkedDocIds = Array.isArray(parsed.checkedDocIds)
      ? [...new Set(parsed.checkedDocIds.filter((id) => typeof id === 'string' && id.length <= 80))]
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        guideInput: validated.normalized,
        checkedDocIds,
      },
      storageAvailable: true,
      notice: validated.valid
        ? null
        : 'Some previously saved selections were no longer valid and were restored to defaults.',
    };
  } catch {
    clearPersistedState(storage);
    return {
      state: fallback,
      storageAvailable: true,
      notice: 'Saved local data was corrupted and could not be parsed. Cleared and restarted in memory-only mode.',
    };
  }
}

/**
 * Persists only non-sensitive selections and checklist IDs when explicit opt-in is enabled.
 * Immediately clears storage if consent is disabled.
 * @param {{ consentToStoreLocally: boolean, guideInput: Record<string, unknown>, checkedDocIds: string[] }} state
 * @param {Storage | null | undefined} [storageOverride]
 * @returns {{ saved: boolean, notice: string | null }}
 */
export function savePersistedState(state, storageOverride) {
  const storage = getBrowserStorage(storageOverride);
  if (!state || state.consentToStoreLocally !== true) {
    if (storage) clearPersistedState(storage);
    return { saved: false, notice: null };
  }

  if (!storage) {
    return {
      saved: false,
      notice: 'Browser storage is unavailable; selections remain in memory for this session only.',
    };
  }

  const validated = validateGuideInput(state.guideInput);
  const checkedDocIds = Array.isArray(state.checkedDocIds)
    ? [...new Set(state.checkedDocIds.filter((id) => typeof id === 'string' && id.length <= 80))]
    : [];

  // Intentionally allowlist ONLY non-sensitive structured fields (never notes or tracking refs).
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    guideInput: validated.normalized,
    checkedDocIds,
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, notice: null };
  } catch (err) {
    const isQuota =
      err &&
      typeof err === 'object' &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      saved: false,
      notice: isQuota
        ? 'Browser storage quota is full. Continuing in memory-only mode for this session.'
        : 'Could not write to browser storage. Continuing in memory-only mode.',
    };
  }
}

/**
 * Deletes the feature's localStorage key immediately.
 * @param {Storage | null | undefined} [storageOverride]
 * @returns {boolean}
 */
export function clearPersistedState(storageOverride) {
  const storage = getBrowserStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

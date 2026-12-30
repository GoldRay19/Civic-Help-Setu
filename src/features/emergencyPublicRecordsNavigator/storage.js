/**
 * @file storage.js
 * @description Consent-gated browser persistence for Issue #8131.
 * Strictly defaults to memory-only (`consentToStoreLocally: false`).
 * Only allowlisted non-sensitive selections and checklist IDs are ever saved.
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
 * Returns default memory-only workspace state.
 */
export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    guideInput: {
      ...DEFAULT_GUIDE_INPUT,
      selectedDomains: [...DEFAULT_GUIDE_INPUT.selectedDomains],
    },
    checkedItemIds: [],
  };
}

/**
 * Safely clears persisted data without throwing if storage is blocked.
 * @param {Storage | null | undefined} [storageOverride]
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

/**
 * Loads saved state if valid and consented; always falls back cleanly to memory-only.
 * @param {Storage | null | undefined} [storageOverride]
 */
export function loadPersistedState(storageOverride) {
  const fallback = createDefaultPersistedState();
  const storage = getBrowserStorage(storageOverride);
  if (!storage) {
    return {
      state: fallback,
      storageAvailable: false,
      notice:
        'Browser storage is unavailable here. Running in memory-only mode; selections clear when you leave or reload.',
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
        'Browser storage access is blocked. Running in memory-only mode; nothing is stored on this device.',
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
        notice: 'Saved local data was malformed and cleared. Restarted in memory-only mode.',
      };
    }

    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      clearPersistedState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Saved local data used an older schema version and was reset for safety.',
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
    const checkedItemIds = Array.isArray(parsed.checkedItemIds)
      ? [
          ...new Set(
            parsed.checkedItemIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 80)
          ),
        ]
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        guideInput: validated.normalized,
        checkedItemIds,
      },
      storageAvailable: true,
      notice: validated.valid ? null : 'Some saved options were outdated and reset to safe defaults.',
    };
  } catch {
    clearPersistedState(storage);
    return {
      state: fallback,
      storageAvailable: true,
      notice: 'Saved local data could not be read and was cleared. Restarted in memory-only mode.',
    };
  }
}

/**
 * Persists only allowlisted non-sensitive state when explicit consent is active.
 * @param {{ consentToStoreLocally: boolean, guideInput: object, checkedItemIds: string[] }} payload
 * @param {Storage | null | undefined} [storageOverride]
 */
export function savePersistedState(payload, storageOverride) {
  const storage = getBrowserStorage(storageOverride);
  if (!payload || payload.consentToStoreLocally !== true) {
    clearPersistedState(storage);
    return { saved: false, notice: null };
  }

  if (!storage) {
    return {
      saved: false,
      notice: 'Local storage is unavailable. Your selections remain in memory only for this visit.',
    };
  }

  const validated = validateGuideInput(payload.guideInput);
  const safeChecked = Array.isArray(payload.checkedItemIds)
    ? [
        ...new Set(
          payload.checkedItemIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 80)
        ),
      ]
    : [];

  const allowlistedRecord = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    guideInput: validated.normalized,
    checkedItemIds: safeChecked,
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(allowlistedRecord));
    return { saved: true, notice: null };
  } catch (err) {
    const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
    return {
      saved: false,
      notice: isQuota
        ? 'Browser storage quota is full. Continuing in memory-only mode without saving further changes.'
        : 'Unable to save to browser storage. Continuing in memory-only mode.',
    };
  }
}

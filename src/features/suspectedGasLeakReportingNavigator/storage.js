/**
 * @file storage.js
 * @description Opt-in localStorage persistence for Issue #8034.
 * Memory-only by default (`consentToStoreLocally: false`). Only non-sensitive
 * structured selections and checklist IDs may ever be persisted — never free-text
 * notes, addresses, names, or complaint reference IDs.
 */

import {
  DEFAULT_LOOKUP_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateLookupInput,
} from './schema.js';

function getBrowserStorage(override) {
  if (override !== undefined) return override;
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
 * Creates a clean memory-only default state.
 */
export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    lookupInput: { ...DEFAULT_LOOKUP_INPUT },
    checkedFollowupIds: [],
    language: 'en',
  };
}

/**
 * Loads persisted state if valid and consented; falls back cleanly to memory-only
 * mode with a user-visible notice on corrupt, outdated, or blocked storage.
 * @param {Storage | null | undefined} [storageOverride]
 */
export function loadNavigatorState(storageOverride) {
  const fallback = createDefaultState();
  const storage = getBrowserStorage(storageOverride);
  if (!storage) {
    return {
      state: fallback,
      storageAvailable: false,
      notice:
        'Browser storage is unavailable. Running in memory-only mode; selections clear on reload.',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: fallback,
      storageAvailable: false,
      notice: 'Browser storage is blocked. Running in memory-only mode; nothing is saved.',
    };
  }

  if (!raw) {
    return { state: fallback, storageAvailable: true, notice: null };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      clearNavigatorState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Saved local data was malformed and was cleared. Restarted in memory-only mode.',
      };
    }

    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      clearNavigatorState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Saved local data used an older schema version and was cleared for safety.',
      };
    }

    if (parsed.consentToStoreLocally !== true) {
      clearNavigatorState(storage);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Local storage consent was inactive, so saved data was cleared.',
      };
    }

    const validated = validateLookupInput(parsed.lookupInput);
    const checkedFollowupIds = Array.isArray(parsed.checkedFollowupIds)
      ? [...new Set(parsed.checkedFollowupIds.filter((id) => typeof id === 'string' && id.length <= 60))]
      : [];
    const language = parsed.language === 'hi' ? 'hi' : 'en';

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        lookupInput: { ...validated.normalized, searchQuery: '' },
        checkedFollowupIds,
        language,
      },
      storageAvailable: true,
      notice: validated.valid
        ? null
        : 'Some previously saved selections were invalid and reset to safe defaults.',
    };
  } catch {
    clearNavigatorState(storage);
    return {
      state: fallback,
      storageAvailable: true,
      notice: 'Saved local data was corrupted and was cleared. Restarted in memory-only mode.',
    };
  }
}

/**
 * Persists strictly allowlisted non-sensitive fields when explicit consent is active.
 * Clears storage immediately when consent is false.
 * @param {{ consentToStoreLocally: boolean, lookupInput: Record<string, unknown>, checkedFollowupIds: string[], language?: string }} state
 * @param {Storage | null | undefined} [storageOverride]
 */
export function saveNavigatorState(state, storageOverride) {
  const storage = getBrowserStorage(storageOverride);
  if (!state || state.consentToStoreLocally !== true) {
    if (storage) clearNavigatorState(storage);
    return { saved: false, notice: null };
  }

  if (!storage) {
    return {
      saved: false,
      notice: 'Browser storage is unavailable; selections stay in memory for this session only.',
    };
  }

  const validated = validateLookupInput(state.lookupInput);
  const checkedFollowupIds = Array.isArray(state.checkedFollowupIds)
    ? [...new Set(state.checkedFollowupIds.filter((id) => typeof id === 'string' && id.length <= 60))]
    : [];
  const language = state.language === 'hi' ? 'hi' : 'en';

  // Intentionally allowlist ONLY non-sensitive structured fields (no searchQuery, no notes, no reference IDs).
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    lookupInput: {
      gasType: validated.normalized.gasType,
      situation: validated.normalized.situation,
      jurisdictionId: validated.normalized.jurisdictionId,
      includeOutdated: validated.normalized.includeOutdated,
    },
    checkedFollowupIds,
    language,
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, notice: null };
  } catch {
    return {
      saved: false,
      notice: 'Browser storage quota exceeded or blocked; selections remain in memory only.',
    };
  }
}

/**
 * Removes saved state from browser storage.
 * @param {Storage | null | undefined} [storageOverride]
 */
export function clearNavigatorState(storageOverride) {
  const storage = getBrowserStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

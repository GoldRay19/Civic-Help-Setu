/**
 * @file storage.js
 * @description Memory-only by default storage adapter for Issue #8132.
 * Optional explicit opt-in persists ONLY non-sensitive filter preferences
 * (stateCode, districtId, includeExamples) under a versioned localStorage key.
 * Credentials, private messages, and user notes are never persisted.
 */

import { SCHEMA_VERSION, STORAGE_KEY, validatePreferences } from './schema.js';

export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    preferences: {
      stateCode: 'ALL',
      districtId: 'ALL',
      includeExamples: false,
    },
  };
}

function getStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadPersistedState(customStorage) {
  const fallback = createDefaultPersistedState();
  const storage = getStorage(customStorage);
  if (!storage) {
    return {
      state: fallback,
      storageAvailable: false,
      notice: 'Local storage unavailable — running in memory-only mode.',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: fallback,
      storageAvailable: false,
      notice: 'Browser blocked storage access — running in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: fallback, storageAvailable: true, notice: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Saved preferences used an older format and were reset to memory-only defaults.',
      };
    }
    if (parsed.consentToStoreLocally !== true) {
      return { state: fallback, storageAvailable: true, notice: '' };
    }
    const validated = validatePreferences(parsed.preferences);
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        preferences: validated.value,
      },
      storageAvailable: true,
      notice: '',
    };
  } catch {
    return {
      state: fallback,
      storageAvailable: true,
      notice: 'Saved preferences could not be read and were reset to memory-only defaults.',
    };
  }
}

export function savePersistedState(nextState, customStorage) {
  const storage = getStorage(customStorage);
  if (!nextState || nextState.consentToStoreLocally !== true) {
    const cleared = clearPersistedState(customStorage);
    return { saved: false, notice: cleared.notice };
  }
  if (!storage) {
    return {
      saved: false,
      notice: 'Storage unavailable — selections remain in this tab session only.',
    };
  }

  const sanitized = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    preferences: validatePreferences(nextState.preferences).value,
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { saved: true, notice: '' };
  } catch (error) {
    const isQuota =
      error && (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014);
    return {
      saved: false,
      notice: isQuota
        ? 'Browser storage quota exceeded — running in memory-only mode.'
        : 'Could not save preferences locally — running in memory-only mode.',
    };
  }
}

export function clearPersistedState(customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) return { cleared: true, notice: '' };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true, notice: '' };
  } catch {
    return { cleared: false, notice: 'Could not clear browser storage automatically.' };
  }
}

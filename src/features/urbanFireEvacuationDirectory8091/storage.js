/**
 * @file storage.js
 * @description Privacy-minimized, opt-in-only localStorage adapter for Issue #8091.
 * Memory-only by default. Stores ONLY allowlisted non-sensitive card preferences
 * (stateCode, districtId, language, consent flag, savedAt). Never stores PII or notes.
 */

import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';
import { resolveCopyLanguage } from './translations.js';

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    stateCode: 'ALL',
    districtId: '',
    language: 'en',
    savedAt: null,
  };
}

function getSafeLocalStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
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
 * Loads opt-in persisted offline contact card preferences, falling back safely to
 * memory-only defaults on missing, corrupted, outdated, or blocked storage.
 */
export function loadPersistedCardState(explicitStorage) {
  const storage = getSafeLocalStorage(explicitStorage);
  if (!storage) {
    return {
      state: createDefaultState(),
      mode: 'memory',
      notice: '',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createDefaultState(),
      mode: 'memory',
      notice: 'Browser storage is unavailable; running in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: createDefaultState(), mode: 'memory', notice: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: createDefaultState(),
        mode: 'memory',
        notice: 'Previous offline card cache used an outdated format and was cleared.',
      };
    }

    if (parsed.consentToStoreLocally !== true) {
      storage.removeItem(STORAGE_KEY);
      return { state: createDefaultState(), mode: 'memory', notice: '' };
    }

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        stateCode: typeof parsed.stateCode === 'string' ? parsed.stateCode.slice(0, 10).toUpperCase() : 'ALL',
        districtId: typeof parsed.districtId === 'string' ? parsed.districtId.slice(0, 80) : '',
        language: resolveCopyLanguage(parsed.language),
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt.slice(0, 40) : null,
      },
      mode: 'localStorage',
      notice: '',
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure when storage is locked.
    }
    return {
      state: createDefaultState(),
      mode: 'memory',
      notice: 'Saved offline card data was corrupted and has been reset to memory-only mode.',
    };
  }
}

/**
 * Saves ONLY allowlisted non-sensitive offline card preferences when consent is enabled.
 * Removes stored entry immediately when consent is false.
 */
export function savePersistedCardState(nextState, explicitStorage) {
  const storage = getSafeLocalStorage(explicitStorage);
  if (!nextState?.consentToStoreLocally) {
    clearPersistedCardState(storage);
    return { saved: false, mode: 'memory', notice: '' };
  }

  if (!storage) {
    return {
      saved: false,
      mode: 'memory',
      notice: 'Browser storage is blocked; your selection remains active for this session only.',
    };
  }

  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    stateCode: typeof nextState.stateCode === 'string' ? nextState.stateCode.slice(0, 10).toUpperCase() : 'ALL',
    districtId: typeof nextState.districtId === 'string' ? nextState.districtId.slice(0, 80) : '',
    language: resolveCopyLanguage(nextState.language),
    savedAt: new Date().toISOString(),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, mode: 'localStorage', notice: 'Offline card preferences saved locally on this device.' };
  } catch {
    return {
      saved: false,
      mode: 'memory',
      notice: 'Could not save to browser storage (quota or privacy mode); running in memory-only mode.',
    };
  }
}

/**
 * Removes saved offline card preferences from localStorage.
 */
export function clearPersistedCardState(explicitStorage) {
  const storage = getSafeLocalStorage(explicitStorage);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

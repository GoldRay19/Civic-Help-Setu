/**
 * @file storage.js
 * @description Memory-only by default storage module for Issue #8033.
 * Optional explicit opt-in saves ONLY allowlisted non-sensitive display preferences.
 * Never persists free-text notes, incident descriptions, names, phones, or coordinates.
 */

import { DEFAULT_STORAGE_KEY, SCHEMA_VERSION } from './schema.js';

export function createDefaultPreferences() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    language: 'en',
    selectedState: 'MH',
    includeWithdrawn: true,
    includeDemoRecords: true,
    plainLanguageSummary: true,
    lowBandwidthMode: false,
  };
}

function sanitizePreferences(raw) {
  const defaults = createDefaultPreferences();
  if (!raw || typeof raw !== 'object') return defaults;
  const allowedLangs = new Set(['en', 'hi', 'bn', 'ta']);
  const language = allowedLangs.has(raw.language) ? raw.language : defaults.language;
  const selectedState =
    typeof raw.selectedState === 'string' && /^[A-Z]{2,5}$/.test(raw.selectedState)
      ? raw.selectedState
      : defaults.selectedState;

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: Boolean(raw.consentToStoreLocally),
    language,
    selectedState,
    includeWithdrawn: Boolean(raw.includeWithdrawn),
    includeDemoRecords: Boolean(raw.includeDemoRecords),
    plainLanguageSummary: raw.plainLanguageSummary !== false,
    lowBandwidthMode: Boolean(raw.lowBandwidthMode),
  };
}

function resolveStorage(provided) {
  if (provided !== undefined) return provided;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPreferences(storageArg, key = DEFAULT_STORAGE_KEY) {
  const defaults = createDefaultPreferences();
  const storage = resolveStorage(storageArg);
  if (!storage || typeof storage.getItem !== 'function') {
    return { state: defaults, storageAvailable: false, notice: '' };
  }
  try {
    const raw = storage.getItem(key);
    if (!raw) return { state: defaults, storageAvailable: true, notice: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      storage.removeItem(key);
      return {
        state: defaults,
        storageAvailable: true,
        notice: 'Saved display preferences were outdated and reset safely to defaults.',
      };
    }
    if (!parsed.consentToStoreLocally) {
      return { state: defaults, storageAvailable: true, notice: '' };
    }
    return {
      state: sanitizePreferences(parsed),
      storageAvailable: true,
      notice: '',
    };
  } catch {
    return {
      state: defaults,
      storageAvailable: true,
      notice: 'Saved display preferences could not be read; continuing in memory-only mode.',
    };
  }
}

export function savePreferences(prefs, storageArg, key = DEFAULT_STORAGE_KEY) {
  const clean = sanitizePreferences(prefs);
  const storage = resolveStorage(storageArg);
  if (!clean.consentToStoreLocally) {
    clearPreferences(storage, key);
    return { saved: false, notice: '' };
  }
  if (!storage || typeof storage.setItem !== 'function') {
    return {
      saved: false,
      notice: 'Browser storage is unavailable; preferences apply to this session only.',
    };
  }
  try {
    storage.setItem(key, JSON.stringify(clean));
    return { saved: true, notice: '' };
  } catch {
    return {
      saved: false,
      notice: 'Browser storage is full or blocked; preferences apply to this session only.',
    };
  }
}

export function clearPreferences(storageArg, key = DEFAULT_STORAGE_KEY) {
  const storage = resolveStorage(storageArg);
  if (!storage || typeof storage.removeItem !== 'function') return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

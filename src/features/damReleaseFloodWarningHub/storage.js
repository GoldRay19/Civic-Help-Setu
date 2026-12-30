/**
 * Safe, allowlisted localStorage persistence for offline access in Issue #8096.
 *
 * Defaults to memory-only until the user explicitly saves an offline snapshot.
 * Gracefully recovers from missing storage, blocked access, corrupted JSON,
 * schema version mismatches, and QuotaExceededError.
 */

import { toOfflineCacheNotice } from './privacy.js';
import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';

export function createEmptyOfflineState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: null,
    selectedState: 'ALL',
    selectedDistrict: 'ALL',
    lowBandwidth: false,
    datasetMode: 'official',
    cachedNotices: [],
  };
}

function getStorage(injected) {
  if (injected !== undefined) return injected;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Loads offline snapshot safely with schema check and defense-in-depth redaction.
 */
export function loadOfflineSnapshot(injectedStorage) {
  const storage = getStorage(injectedStorage);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      state: createEmptyOfflineState(),
      storageAvailable: false,
      notice: 'Offline browser storage is unavailable on this device. Running in memory-only mode.',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createEmptyOfflineState(),
      storageAvailable: false,
      notice: 'Offline browser storage is blocked. Running in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: createEmptyOfflineState(), storageAvailable: true, notice: null };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return {
        state: createEmptyOfflineState(),
        storageAvailable: true,
        notice: 'Saved offline cache used an older format and was ignored. Save a fresh snapshot if needed.',
      };
    }

    const sanitizedNotices = Array.isArray(parsed.cachedNotices)
      ? parsed.cachedNotices.map(toOfflineCacheNotice).filter(Boolean).slice(0, 50)
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
        selectedState: typeof parsed.selectedState === 'string' ? parsed.selectedState : 'ALL',
        selectedDistrict: typeof parsed.selectedDistrict === 'string' ? parsed.selectedDistrict : 'ALL',
        lowBandwidth: Boolean(parsed.lowBandwidth),
        datasetMode: parsed.datasetMode === 'illustrative' ? 'illustrative' : 'official',
        cachedNotices: sanitizedNotices,
      },
      storageAvailable: true,
      notice: null,
    };
  } catch {
    return {
      state: createEmptyOfflineState(),
      storageAvailable: true,
      notice: 'Saved offline cache could not be read (corrupted JSON). Running safely with defaults.',
    };
  }
}

/**
 * Saves minimized, public-release-approved notices and non-sensitive selections.
 */
export function saveOfflineSnapshot(payload, injectedStorage) {
  const storage = getStorage(injectedStorage);
  if (!storage || typeof storage.setItem !== 'function') {
    return {
      saved: false,
      storageAvailable: false,
      snapshot: null,
      notice: 'Offline storage is unavailable; snapshot could not be saved.',
    };
  }

  const sanitizedNotices = Array.isArray(payload?.notices)
    ? payload.notices.map(toOfflineCacheNotice).filter(Boolean).slice(0, 50)
    : [];

  const snapshot = {
    schemaVersion: SCHEMA_VERSION,
    savedAt: payload?.savedAt || new Date().toISOString(),
    selectedState: typeof payload?.selectedState === 'string' ? payload.selectedState : 'ALL',
    selectedDistrict: typeof payload?.selectedDistrict === 'string' ? payload.selectedDistrict : 'ALL',
    lowBandwidth: Boolean(payload?.lowBandwidth),
    datasetMode: payload?.datasetMode === 'illustrative' ? 'illustrative' : 'official',
    cachedNotices: sanitizedNotices,
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return {
      saved: true,
      storageAvailable: true,
      snapshot,
      notice: 'Offline snapshot saved locally on this device.',
    };
  } catch (err) {
    const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
    return {
      saved: false,
      storageAvailable: true,
      snapshot: null,
      notice: isQuota
        ? 'Device storage is full. Clear older site data and try saving again.'
        : 'Unable to save offline snapshot in browser storage.',
    };
  }
}

/**
 * Removes the saved offline snapshot from browser storage.
 */
export function clearOfflineSnapshot(injectedStorage) {
  const storage = getStorage(injectedStorage);
  if (!storage || typeof storage.removeItem !== 'function') {
    return { cleared: false, notice: 'Browser storage unavailable; nothing to clear.' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true, notice: 'Offline cache cleared from this device.' };
  } catch {
    return { cleared: false, notice: 'Unable to clear offline cache.' };
  }
}

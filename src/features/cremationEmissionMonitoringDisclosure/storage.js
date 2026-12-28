/**
 * Versioned local browser storage for user-entered masked reference notes (#6475).
 * Recovers gracefully from corrupt JSON and falls back to an in-memory store
 * during SSR or when storage is unavailable (e.g., restricted private mode).
 */

import { SCHEMA_VERSION } from './catalog.js';

export const STORAGE_KEY = 'chs_cremation_emission_disclosure_refs_v1';

let memoryFallback = [];

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadReferenceEntries() {
  const storage = getSafeStorage();
  if (!storage) return [...memoryFallback];

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      parsed.schemaVersion !== SCHEMA_VERSION ||
      !Array.isArray(parsed.entries)
    ) {
      return [];
    }
    return parsed.entries.filter(
      (item) => item && typeof item.id === 'string' && typeof item.maskedReference === 'string'
    );
  } catch {
    return [];
  }
}

export function saveReferenceEntries(entries) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const storage = getSafeStorage();
  if (!storage) {
    memoryFallback = [...safeEntries];
    return false;
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        entries: safeEntries,
      })
    );
    return true;
  } catch {
    memoryFallback = [...safeEntries];
    return false;
  }
}

export function clearReferenceEntries() {
  memoryFallback = [];
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * @file storage.js
 * @description Safe, privacy-guarded localStorage helper for bookmarking quarry permit
 * references, filter preferences, and redacted citizen preparation notes (#6224).
 * Never throws in SSR, restricted sandboxes, or private browsing modes.
 */

import { redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'civic-help-setu:quarry-rehab-explorer:v1';

const DEFAULT_PREFERENCES = Object.freeze({
  bookmarkedPermitRefs: [],
  preferredDistrict: 'all',
  preferredMineralCategory: 'all',
  preparationNote: '',
  updatedAt: null,
});

function getSafeStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadExplorerPreferences(storage = null) {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_PREFERENCES, bookmarkedPermitRefs: [] };

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES, bookmarkedPermitRefs: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_PREFERENCES, bookmarkedPermitRefs: [] };
    }
    return {
      bookmarkedPermitRefs: Array.isArray(parsed.bookmarkedPermitRefs)
        ? parsed.bookmarkedPermitRefs.filter((r) => typeof r === 'string').slice(0, 50)
        : [],
      preferredDistrict:
        typeof parsed.preferredDistrict === 'string' ? parsed.preferredDistrict : 'all',
      preferredMineralCategory:
        typeof parsed.preferredMineralCategory === 'string'
          ? parsed.preferredMineralCategory
          : 'all',
      preparationNote:
        typeof parsed.preparationNote === 'string'
          ? redactSensitiveText(parsed.preparationNote).redacted.slice(0, 2000)
          : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES, bookmarkedPermitRefs: [] };
  }
}

export function saveExplorerPreferences(partial, storage = null) {
  const store = getSafeStorage(storage);
  const current = loadExplorerPreferences(store);

  const noteResult =
    typeof partial.preparationNote === 'string'
      ? redactSensitiveText(partial.preparationNote)
      : { redacted: current.preparationNote, flags: [], wasRedacted: false };

  const next = {
    bookmarkedPermitRefs: Array.isArray(partial.bookmarkedPermitRefs)
      ? Array.from(
          new Set(partial.bookmarkedPermitRefs.filter((r) => typeof r === 'string'))
        ).slice(0, 50)
      : current.bookmarkedPermitRefs,
    preferredDistrict:
      typeof partial.preferredDistrict === 'string'
        ? partial.preferredDistrict
        : current.preferredDistrict,
    preferredMineralCategory:
      typeof partial.preferredMineralCategory === 'string'
        ? partial.preferredMineralCategory
        : current.preferredMineralCategory,
    preparationNote: noteResult.redacted.slice(0, 2000),
    updatedAt: new Date().toISOString(),
  };

  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / security errors gracefully; state stays usable in memory.
    }
  }

  return {
    preferences: next,
    redactionFlags: noteResult.flags,
    wasRedacted: noteResult.wasRedacted,
  };
}

export function clearExplorerPreferences(storage = null) {
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors gracefully.
    }
  }
  return { ...DEFAULT_PREFERENCES, bookmarkedPermitRefs: [] };
}

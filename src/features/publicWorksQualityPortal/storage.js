/**
 * @file storage.js
 * @description Safe, privacy-guarded localStorage helper for bookmarking contract references
 * and saving redacted information-request drafts locally. Never throws in SSR or private mode.
 */

import { redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'civic-help-setu:pwq-portal:v1';

const DEFAULT_STATE = {
  savedContractRefs: [],
  requestDraftNote: '',
  preferredJurisdictionId: 'all',
  updatedAt: null,
};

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

export function loadPortalPreferences(storage = null) {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_STATE };
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return {
      savedContractRefs: Array.isArray(parsed.savedContractRefs)
        ? parsed.savedContractRefs.filter((item) => typeof item === 'string').slice(0, 50)
        : [],
      requestDraftNote:
        typeof parsed.requestDraftNote === 'string'
          ? redactSensitiveText(parsed.requestDraftNote).redacted.slice(0, 1500)
          : '',
      preferredJurisdictionId:
        typeof parsed.preferredJurisdictionId === 'string'
          ? parsed.preferredJurisdictionId
          : 'all',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function savePortalPreferences(partial, storage = null) {
  const store = getSafeStorage(storage);
  const current = loadPortalPreferences(store);
  const safeNote =
    typeof partial.requestDraftNote === 'string'
      ? redactSensitiveText(partial.requestDraftNote).redacted.slice(0, 1500)
      : current.requestDraftNote;

  const next = {
    savedContractRefs: Array.isArray(partial.savedContractRefs)
      ? Array.from(new Set(partial.savedContractRefs.filter((c) => typeof c === 'string'))).slice(
          0,
          50
        )
      : current.savedContractRefs,
    requestDraftNote: safeNote,
    preferredJurisdictionId:
      typeof partial.preferredJurisdictionId === 'string'
        ? partial.preferredJurisdictionId
        : current.preferredJurisdictionId,
    updatedAt: new Date().toISOString(),
  };

  if (!store) return next;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota or restricted-storage errors silently; UI remains usable in memory.
  }
  return next;
}

export function clearPortalPreferences(storage = null) {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_STATE };
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore removal errors in restricted environments.
  }
  return { ...DEFAULT_STATE };
}

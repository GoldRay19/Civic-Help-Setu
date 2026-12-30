/**
 * @file storage.js
 * @description Consent-gated local persistence for non-sensitive preparation
 * preferences in the Disaster Relief Camp Registration Navigator (#8039).
 */

import { sanitizeDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_disaster_relief_camp_navigator_v1';

let memoryFallback = null;

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadLocalPrep(storageOverride) {
  const store = getSafeStorage(storageOverride);
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consent !== true) {
      return null;
    }
    return sanitizeDraftObject(parsed);
  } catch {
    return null;
  }
}

export function saveLocalPrep(draft, { consent = false, storageOverride } = {}) {
  if (consent !== true) {
    return { saved: false, reason: 'consent_required', storage: 'none' };
  }
  const sanitized = sanitizeDraftObject({
    ...draft,
    consent: true,
    savedAt: new Date().toISOString().slice(0, 10),
  });
  const serialized = JSON.stringify(sanitized);
  const store = getSafeStorage(storageOverride);
  if (store) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      memoryFallback = null;
      return { saved: true, reason: 'saved_local', storage: 'localStorage', data: sanitized };
    } catch {
      memoryFallback = serialized;
      return { saved: true, reason: 'saved_memory_fallback', storage: 'memory', data: sanitized };
    }
  }
  memoryFallback = serialized;
  return { saved: true, reason: 'saved_memory_fallback', storage: 'memory', data: sanitized };
}

export function clearLocalPrep(storageOverride) {
  memoryFallback = null;
  const store = getSafeStorage(storageOverride);
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors when storage is locked.
    }
  }
  return { cleared: true };
}

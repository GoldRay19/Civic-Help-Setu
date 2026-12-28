/**
 * @file storage.js
 * @description Consent-gated local draft persistence for the Disaster Relief
 * Household Damage Assessment and Claim Guide (#7322).
 *
 * Guarantees:
 * - Zero writes to `localStorage` until the user explicitly opts in.
 * - Automatic redaction and disallowed-upload stripping before every save.
 * - Immediate purge when consent is withdrawn or cleared.
 * - Graceful in-memory fallback when `localStorage` is blocked/unavailable.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_disaster_household_damage_claim_guide_v1';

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

export function loadDraft(storageOverride) {
  const store = getSafeStorage(storageOverride);
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consent !== true) {
      return null;
    }
    return redactDraftObject(parsed);
  } catch {
    return null;
  }
}

export function saveDraft(draft, { consent = false, storageOverride } = {}) {
  if (consent !== true) {
    return { saved: false, reason: 'consent_required', storage: 'none' };
  }
  const sanitized = redactDraftObject({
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
      return {
        saved: true,
        reason: 'saved_local',
        storage: 'localStorage',
        data: sanitized,
      };
    } catch {
      memoryFallback = serialized;
      return {
        saved: true,
        reason: 'saved_memory_fallback',
        storage: 'memory',
        data: sanitized,
      };
    }
  }
  memoryFallback = serialized;
  return {
    saved: true,
    reason: 'saved_memory_fallback',
    storage: 'memory',
    data: sanitized,
  };
}

export function clearDraft(storageOverride) {
  memoryFallback = null;
  const store = getSafeStorage(storageOverride);
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors during cleanup.
    }
  }
  return { cleared: true };
}

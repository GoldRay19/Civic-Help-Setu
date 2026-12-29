/**
 * @file storage.js
 * @description Opt-in consent-gated localStorage persistence for #7330 with
 * pre-save child-identity redaction, one-click consent withdrawal/purge, and
 * safe in-memory fallback when localStorage is unavailable or throws.
 */

import { WORKFLOW_META } from './catalog.js';
import { sanitizeDraftForStorage, sanitizePlainText } from './privacy.js';

let memoryFallback = null;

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

/**
 * Loads saved opt-in draft state. Never throws.
 */
export function loadWorkflowState() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(WORKFLOW_META.storageKey) : memoryFallback;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consent !== true) {
      return null;
    }
    return {
      consent: true,
      savedAt: sanitizePlainText(parsed.savedAt || '', { max: 40, multiline: false }),
      draft: sanitizeDraftForStorage(parsed.draft || {}),
    };
  } catch {
    return null;
  }
}

/**
 * Persists redacted draft ONLY when explicit user consent is true.
 * Returns { ok, persistedTo: 'localStorage'|'memory'|'none', error }.
 */
export function saveWorkflowState({ consent, draft }) {
  if (consent !== true) {
    return {
      ok: false,
      persistedTo: 'none',
      error: 'Explicit local-storage consent is required before saving.',
    };
  }
  let safeDraft;
  try {
    safeDraft = sanitizeDraftForStorage(draft);
  } catch (err) {
    return {
      ok: false,
      persistedTo: 'none',
      error: err instanceof Error ? err.message : 'Unable to sanitize draft.',
    };
  }
  const payload = JSON.stringify({
    schemaVersion: 1,
    consent: true,
    savedAt: new Date().toISOString(),
    draft: safeDraft,
  });
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(WORKFLOW_META.storageKey, payload);
      return { ok: true, persistedTo: 'localStorage', error: null, draft: safeDraft };
    } catch {
      memoryFallback = payload;
      return {
        ok: true,
        persistedTo: 'memory',
        error: 'Browser storage unavailable; saved temporarily in memory only.',
        draft: safeDraft,
      };
    }
  }
  memoryFallback = payload;
  return {
    ok: true,
    persistedTo: 'memory',
    error: 'Browser storage unavailable; saved temporarily in memory only.',
    draft: safeDraft,
  };
}

/**
 * Purges saved draft from localStorage and memory fallback.
 */
export function clearWorkflowState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(WORKFLOW_META.storageKey);
    } catch {
      // Ignore storage removal errors on locked browsers.
    }
  }
}

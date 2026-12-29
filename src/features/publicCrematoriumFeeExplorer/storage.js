/**
 * @file storage.js
 * @description Consent-gated browser persistence for local unsent checklist drafts.
 * - Zero writes to localStorage until explicit user opt-in (`consentGranted === true`).
 * - Redacts and strips disallowed upload keys before saving.
 * - Falls back cleanly to in-memory storage when localStorage is unavailable or blocked.
 * - Recovers cleanly from corrupted JSON without crashing the UI.
 */

import { EXPLORER_META } from './catalog.js';
import { sanitizeRecordForStorage } from './privacy.js';

const MAX_SAVED_DRAFTS = 25;
let memoryFallback = null;

function getStorageAdapter() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${EXPLORER_META.storageKey}__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage — use memory fallback.
  }
  return null;
}

/**
 * Loads consent state and saved redacted local drafts.
 * @returns {{ consentGranted: boolean, drafts: object[], storageMode: 'local' | 'memory', recoveredFromCorruption: boolean }}
 */
export function loadExplorerState() {
  const adapter = getStorageAdapter();
  const storageMode = adapter ? 'local' : 'memory';
  const raw = adapter ? adapter.getItem(EXPLORER_META.storageKey) : memoryFallback;

  if (!raw) {
    return {
      consentGranted: false,
      drafts: [],
      storageMode,
      recoveredFromCorruption: false,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid state shape');
    }
    const consentGranted = parsed.consentGranted === true;
    const drafts =
      consentGranted && Array.isArray(parsed.drafts)
        ? parsed.drafts.slice(0, MAX_SAVED_DRAFTS).map((d) => sanitizeRecordForStorage(d))
        : [];
    return {
      consentGranted,
      drafts,
      storageMode,
      recoveredFromCorruption: false,
    };
  } catch {
    if (adapter) {
      try {
        adapter.removeItem(EXPLORER_META.storageKey);
      } catch {
        // Ignore remove errors
      }
    }
    memoryFallback = null;
    return {
      consentGranted: false,
      drafts: [],
      storageMode,
      recoveredFromCorruption: true,
    };
  }
}

/**
 * Persists redacted drafts only when explicit user consent is granted.
 * If consent is false, deletes any prior persisted record and writes nothing.
 *
 * @param {{ consentGranted: boolean, drafts: object[] }} state
 * @returns {{ saved: boolean, storageMode: 'local' | 'memory', reason: string }}
 */
export function saveExplorerState({ consentGranted, drafts }) {
  const adapter = getStorageAdapter();
  const storageMode = adapter ? 'local' : 'memory';

  if (consentGranted !== true) {
    clearExplorerState();
    return {
      saved: false,
      storageMode,
      reason: 'consent_not_granted',
    };
  }

  const sanitizedDrafts = (Array.isArray(drafts) ? drafts : [])
    .slice(0, MAX_SAVED_DRAFTS)
    .map((draft) => sanitizeRecordForStorage(draft));

  const payload = JSON.stringify({
    schemaVersion: EXPLORER_META.schemaVersion,
    consentGranted: true,
    drafts: sanitizedDrafts,
  });

  if (adapter) {
    try {
      adapter.setItem(EXPLORER_META.storageKey, payload);
      return { saved: true, storageMode: 'local', reason: 'saved' };
    } catch {
      memoryFallback = payload;
      return { saved: true, storageMode: 'memory', reason: 'quota_or_storage_fallback' };
    }
  }

  memoryFallback = payload;
  return { saved: true, storageMode: 'memory', reason: 'memory_only' };
}

/**
 * Immediately purges all locally saved drafts and consent flags.
 */
export function clearExplorerState() {
  const adapter = getStorageAdapter();
  if (adapter) {
    try {
      adapter.removeItem(EXPLORER_META.storageKey);
    } catch {
      // Ignore remove errors
    }
  }
  memoryFallback = null;
}

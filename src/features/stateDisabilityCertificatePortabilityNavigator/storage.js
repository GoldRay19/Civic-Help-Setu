/**
 * storage.js
 *
 * Privacy-first local draft storage with versioned key, session-only default,
 * corrupt-payload recovery, sensitive-data redaction before writes, and
 * SSR/private-mode in-memory fallback.
 */

import { redactDraftForPersistence } from './privacy.js';
import { createEmptyDraft, normalizeDraftState } from './schemas.js';

export const STORAGE_KEY = 'chs:disability-cert-portability:v1';
export const STORAGE_VERSION = 1;

let memoryFallback = null;

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}:__probe__`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadDraftState({ sessionOnly = true } = {}) {
  if (sessionOnly) {
    if (memoryFallback) {
      return {
        draft: normalizeDraftState(memoryFallback.draft),
        sessionOnly: true,
        storageMode: 'memory',
        recoveredFromCorruption: false,
      };
    }
    return {
      draft: createEmptyDraft(),
      sessionOnly: true,
      storageMode: 'memory',
      recoveredFromCorruption: false,
    };
  }

  const store = getSafeLocalStorage();
  if (!store) {
    return {
      draft: memoryFallback ? normalizeDraftState(memoryFallback.draft) : createEmptyDraft(),
      sessionOnly: true,
      storageMode: 'memory-fallback',
      recoveredFromCorruption: false,
    };
  }

  const raw = store.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      draft: createEmptyDraft(),
      sessionOnly: false,
      storageMode: 'localStorage',
      recoveredFromCorruption: false,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) {
      store.removeItem(STORAGE_KEY);
      return {
        draft: createEmptyDraft(),
        sessionOnly: false,
        storageMode: 'localStorage',
        recoveredFromCorruption: true,
      };
    }
    const normalized = normalizeDraftState(parsed.draft);
    const { sanitizedDraft } = redactDraftForPersistence(normalized);
    return {
      draft: sanitizedDraft,
      sessionOnly: false,
      storageMode: 'localStorage',
      recoveredFromCorruption: false,
    };
  } catch {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // ignore cleanup failures
    }
    return {
      draft: createEmptyDraft(),
      sessionOnly: false,
      storageMode: 'localStorage',
      recoveredFromCorruption: true,
    };
  }
}

export function saveDraftState(draft, { sessionOnly = true } = {}) {
  const normalized = normalizeDraftState(draft);
  const { sanitizedDraft, redactions } = redactDraftForPersistence(normalized);
  const envelope = {
    version: STORAGE_VERSION,
    savedAt: new Date().toISOString(),
    draft: sanitizedDraft,
  };

  if (sessionOnly) {
    memoryFallback = envelope;
    return {
      saved: true,
      storageMode: 'memory',
      sanitizedDraft,
      redactions,
    };
  }

  const store = getSafeLocalStorage();
  if (!store) {
    memoryFallback = envelope;
    return {
      saved: true,
      storageMode: 'memory-fallback',
      sanitizedDraft,
      redactions,
    };
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(envelope));
    memoryFallback = null;
    return {
      saved: true,
      storageMode: 'localStorage',
      sanitizedDraft,
      redactions,
    };
  } catch {
    memoryFallback = envelope;
    return {
      saved: false,
      storageMode: 'memory-fallback',
      sanitizedDraft,
      redactions,
    };
  }
}

export function clearDraftStorage() {
  memoryFallback = null;
  const store = getSafeLocalStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage removal errors
    }
  }
  return createEmptyDraft();
}

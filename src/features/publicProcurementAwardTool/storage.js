/**
 * Versioned browser-only localStorage adapter with corrupt-payload recovery
 * and SSR/private-mode memory fallback for issue #6950.
 * Zero network calls, zero server writes.
 */

import { STORAGE_KEY, STORAGE_VERSION } from './schema.js';

let memoryFallback = null;

function createEmptyState() {
  return {
    version: STORAGE_VERSION,
    entries: [],
    correctionDrafts: [],
    checklistState: {},
    updatedAt: null,
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  if (raw.version !== STORAGE_VERSION) return createEmptyState();
  return {
    version: STORAGE_VERSION,
    entries: Array.isArray(raw.entries)
      ? raw.entries.filter((item) => item && typeof item.id === 'string' && item.officiallyConfirmed !== true)
      : [],
    correctionDrafts: Array.isArray(raw.correctionDrafts)
      ? raw.correctionDrafts.filter((item) => item && typeof item.id === 'string' && item.transmitted === false)
      : [],
    checklistState:
      raw.checklistState && typeof raw.checklistState === 'object' && !Array.isArray(raw.checklistState)
        ? raw.checklistState
        : {},
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

export function loadLocalState() {
  const store = getStorage();
  if (!store) {
    return {
      state: normalizeState(memoryFallback),
      recoveredFromCorruption: false,
      usingMemoryFallback: true,
    };
  }
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: createEmptyState(),
        recoveredFromCorruption: false,
        usingMemoryFallback: false,
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) {
      return {
        state: createEmptyState(),
        recoveredFromCorruption: true,
        usingMemoryFallback: false,
      };
    }
    return {
      state: normalizeState(parsed),
      recoveredFromCorruption: false,
      usingMemoryFallback: false,
    };
  } catch {
    return {
      state: createEmptyState(),
      recoveredFromCorruption: true,
      usingMemoryFallback: false,
    };
  }
}

export function saveLocalState(nextState) {
  const payload = {
    ...normalizeState({ ...(nextState && typeof nextState === 'object' ? nextState : {}), version: STORAGE_VERSION }),
    updatedAt: new Date().toISOString(),
  };
  const store = getStorage();
  if (!store) {
    memoryFallback = payload;
    return { saved: true, usingMemoryFallback: true, state: payload };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, usingMemoryFallback: false, state: payload };
  } catch {
    memoryFallback = payload;
    return { saved: false, usingMemoryFallback: true, state: payload };
  }
}

export function clearLocalState() {
  memoryFallback = null;
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
  return createEmptyState();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}

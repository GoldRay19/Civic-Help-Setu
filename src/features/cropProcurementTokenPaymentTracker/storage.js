/**
 * @file storage.js
 * @description Safe localStorage persistence with in-memory fallback for Issue #7815.
 */

import {
  STORAGE_KEY,
  createEmptyPersistedState,
  sanitizePersistedState,
} from './schema.js';

let memoryState = createEmptyPersistedState();

function getDefaultStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadTrackerState(storageImpl = getDefaultStorage()) {
  if (!storageImpl) {
    return sanitizePersistedState(memoryState);
  }
  try {
    const raw = storageImpl.getItem(STORAGE_KEY);
    if (!raw) return createEmptyPersistedState();
    const parsed = JSON.parse(raw);
    const clean = sanitizePersistedState(parsed);
    memoryState = clean;
    return clean;
  } catch {
    return createEmptyPersistedState();
  }
}

export function saveTrackerState(nextState, storageImpl = getDefaultStorage()) {
  const clean = sanitizePersistedState(nextState);
  memoryState = clean;
  if (!storageImpl) {
    return { state: clean, mode: 'memory' };
  }
  try {
    storageImpl.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { state: clean, mode: 'localStorage' };
  } catch {
    return { state: clean, mode: 'memory' };
  }
}

export function clearTrackerState(storageImpl = getDefaultStorage()) {
  const empty = createEmptyPersistedState();
  memoryState = empty;
  if (storageImpl) {
    try {
      storageImpl.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors and keep cleared memory state.
    }
  }
  return empty;
}

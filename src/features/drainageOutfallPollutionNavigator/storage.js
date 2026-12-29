/**
 * @file storage.js
 * @description Versioned local-only persistence for Issue #6446 with corrupt-payload
 * recovery, storage-quota handling, and SSR/private-browsing in-memory fallback.
 * Nothing entered here is uploaded to any server or government portal.
 */

import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs.drainage_outfall_pollution_navigator.v1';

let memoryFallback = null;

function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    cases: [],
    completedStepIds: [],
    selectedContext: null,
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
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyState();
  }
  const cases = Array.isArray(raw.cases)
    ? raw.cases.filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    : [];
  const completedStepIds = Array.isArray(raw.completedStepIds)
    ? Array.from(new Set(raw.completedStepIds.filter((id) => typeof id === 'string')))
    : [];
  const selectedContext =
    raw.selectedContext && typeof raw.selectedContext === 'object' && !Array.isArray(raw.selectedContext)
      ? raw.selectedContext
      : null;

  return {
    schemaVersion: SCHEMA_VERSION,
    cases,
    completedStepIds,
    selectedContext,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/**
 * Loads saved local state safely. Recovers cleanly from corrupted JSON.
 */
export function loadNavigatorState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: normalizeState(memoryFallback),
      storageMode: 'memory',
      recoveredFromCorrupt: false,
    };
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return {
        state: createEmptyState(),
        storageMode: 'localStorage',
        recoveredFromCorrupt: false,
      };
    }
    const parsed = JSON.parse(rawText);
    return {
      state: normalizeState(parsed),
      storageMode: 'localStorage',
      recoveredFromCorrupt: false,
    };
  } catch {
    return {
      state: createEmptyState(),
      storageMode: 'localStorage',
      recoveredFromCorrupt: true,
    };
  }
}

/**
 * Persists local state safely without crashing on quota errors or SSR.
 */
export function saveNavigatorState(nextState) {
  const normalized = normalizeState({
    ...nextState,
    updatedAt: new Date().toISOString(),
  });
  const storage = getStorage();
  if (!storage) {
    memoryFallback = normalized;
    return { saved: true, storageMode: 'memory', error: null };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { saved: true, storageMode: 'localStorage', error: null };
  } catch {
    memoryFallback = normalized;
    return {
      saved: false,
      storageMode: 'memory',
      error:
        'Browser storage is full or blocked. Your notes stay active in memory for this tab only — export a copy before closing.',
    };
  }
}

/**
 * Clears all locally persisted notes and checklist progress for this feature.
 */
export function clearNavigatorState() {
  memoryFallback = createEmptyState();
  const storage = getStorage();
  if (!storage) {
    return { cleared: true, storageMode: 'memory' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true, storageMode: 'localStorage' };
  } catch {
    return { cleared: false, storageMode: 'memory' };
  }
}

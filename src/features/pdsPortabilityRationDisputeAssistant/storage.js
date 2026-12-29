/**
 * @file storage.js
 * @description Versioned, consent-gated local-only persistence with corrupt-JSON
 * recovery, quota fallback, and SSR/private-mode in-memory fallback for
 * Issue #6874.
 *
 * Strictly stores ONLY user-consented checklist progress, redacted local drafts,
 * and local-only incorrect-information reports — never transmitted anywhere
 * and structurally barred from public views.
 */

import {
  MAX_CORRECTION_DRAFTS,
  MAX_LOCAL_DRAFTS,
  PRIVACY_FLAGS,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from './schema.js';

let memoryStore = null;

export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    checkedPrepIds: [],
    localDrafts: [],
    correctionDrafts: [],
    updatedAt: null,
  };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeStoredState(raw) {
  if (!isPlainObject(raw) || raw.schemaVersion !== SCHEMA_VERSION) {
    return { state: createEmptyState(), recovered: Boolean(raw) };
  }

  const consentToStoreLocally = Boolean(raw.consentToStoreLocally);

  const checkedPrepIds = Array.isArray(raw.checkedPrepIds)
    ? Array.from(new Set(raw.checkedPrepIds.filter((id) => typeof id === 'string'))).slice(0, 30)
    : [];

  const localDrafts = Array.isArray(raw.localDrafts)
    ? raw.localDrafts
        .filter(
          (d) =>
            isPlainObject(d) &&
            typeof d.id === 'string' &&
            d.isPublicView === false &&
            d.officiallyConfirmed === false &&
            d.submittedToGovernment === false,
        )
        .map((d) => ({ ...d, ...PRIVACY_FLAGS }))
        .slice(0, MAX_LOCAL_DRAFTS)
    : [];

  const correctionDrafts = Array.isArray(raw.correctionDrafts)
    ? raw.correctionDrafts
        .filter(
          (c) =>
            isPlainObject(c) &&
            typeof c.id === 'string' &&
            c.submittedToServer === false &&
            c.isPublicView === false,
        )
        .slice(0, MAX_CORRECTION_DRAFTS)
    : [];

  return {
    state: {
      schemaVersion: SCHEMA_VERSION,
      consentToStoreLocally,
      checkedPrepIds,
      localDrafts,
      correctionDrafts,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    },
    recovered: false,
  };
}

function getSafeStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadWorkflowState(explicitStorage = null) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) {
    return {
      state: memoryStore ? sanitizeStoredState(memoryStore).state : createEmptyState(),
      mode: 'memory',
      recoveredFromCorruption: false,
    };
  }

  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return { state: createEmptyState(), mode: 'localStorage', recoveredFromCorruption: false };
    }
    const parsed = JSON.parse(rawText);
    const { state, recovered } = sanitizeStoredState(parsed);
    return { state, mode: 'localStorage', recoveredFromCorruption: recovered };
  } catch {
    return { state: createEmptyState(), mode: 'memory', recoveredFromCorruption: true };
  }
}

export function saveWorkflowState(nextState, explicitStorage = null) {
  const { state: sanitized } = sanitizeStoredState({
    ...nextState,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  });

  // Enforce consent gate: if consent is false, keep state in memory only and
  // remove any previously persisted browser localStorage copy.
  if (!sanitized.consentToStoreLocally) {
    memoryStore = sanitized;
    const storage = getSafeStorage(explicitStorage);
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal failures in restricted modes.
      }
    }
    return { state: sanitized, mode: 'memory', saved: true };
  }

  const storage = getSafeStorage(explicitStorage);
  if (!storage) {
    memoryStore = sanitized;
    return { state: sanitized, mode: 'memory', saved: true };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { state: sanitized, mode: 'localStorage', saved: true };
  } catch {
    memoryStore = sanitized;
    return { state: sanitized, mode: 'memory', saved: false };
  }
}

export function clearWorkflowState(explicitStorage = null) {
  memoryStore = null;
  const storage = getSafeStorage(explicitStorage);
  if (!storage) {
    return { state: createEmptyState(), mode: 'memory' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { state: createEmptyState(), mode: 'localStorage' };
  } catch {
    return { state: createEmptyState(), mode: 'memory' };
  }
}

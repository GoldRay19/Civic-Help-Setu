/**
 * @file storage.js
 * @description SSR-safe, session-only-capable local persistence for the Public
 * Government School Recognition Renewal and Inspection Record Version Explorer
 * (#5620). Keeps user-submitted observations, locally ingested preview updates,
 * and editorial review decisions in strictly separate buckets.
 */

import { sanitizeExportObject } from './privacy.js';

export const STORAGE_KEY = 'chs.school_recognition_explorer.v1';

const memoryStore = {
  payload: null,
};

export function createEmptyLocalState() {
  return {
    schemaVersion: '1.0.0',
    sessionOnly: false,
    userObservations: [],
    ingestedDocuments: [],
    ingestedStatuses: [],
    editorialQueueAdditions: [],
    editorialDecisions: {},
    editorialAuditLog: [],
    ingestionLog: [],
    updatedAt: null,
  };
}

function getLocalStorageSafe() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function normalizeLoadedState(raw) {
  const base = createEmptyLocalState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  return {
    schemaVersion: typeof raw.schemaVersion === 'string' ? raw.schemaVersion : base.schemaVersion,
    sessionOnly: Boolean(raw.sessionOnly),
    userObservations: Array.isArray(raw.userObservations) ? raw.userObservations : [],
    ingestedDocuments: Array.isArray(raw.ingestedDocuments) ? raw.ingestedDocuments : [],
    ingestedStatuses: Array.isArray(raw.ingestedStatuses) ? raw.ingestedStatuses : [],
    editorialQueueAdditions: Array.isArray(raw.editorialQueueAdditions) ? raw.editorialQueueAdditions : [],
    editorialDecisions:
      raw.editorialDecisions && typeof raw.editorialDecisions === 'object' && !Array.isArray(raw.editorialDecisions)
        ? raw.editorialDecisions
        : {},
    editorialAuditLog: Array.isArray(raw.editorialAuditLog) ? raw.editorialAuditLog : [],
    ingestionLog: Array.isArray(raw.ingestionLog) ? raw.ingestionLog : [],
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/**
 * Loads saved local explorer state with corrupt-JSON recovery and SSR memory fallback.
 */
export function loadLocalExplorerState({ sessionOnly = false } = {}) {
  if (sessionOnly) {
    return {
      state: memoryStore.payload ? normalizeLoadedState(memoryStore.payload) : { ...createEmptyLocalState(), sessionOnly: true },
      recoveredFromCorruption: false,
      hasSavedData: Boolean(memoryStore.payload),
      storageMode: 'memory',
    };
  }

  const ls = getLocalStorageSafe();
  if (!ls) {
    return {
      state: memoryStore.payload ? normalizeLoadedState(memoryStore.payload) : createEmptyLocalState(),
      recoveredFromCorruption: false,
      hasSavedData: Boolean(memoryStore.payload),
      storageMode: 'memory',
    };
  }

  try {
    const rawText = ls.getItem(STORAGE_KEY);
    if (!rawText) {
      return {
        state: createEmptyLocalState(),
        recoveredFromCorruption: false,
        hasSavedData: false,
        storageMode: 'localStorage',
      };
    }
    const parsed = JSON.parse(rawText);
    const normalized = normalizeLoadedState(parsed);
    return {
      state: normalized,
      recoveredFromCorruption: false,
      hasSavedData:
        normalized.userObservations.length > 0 ||
        normalized.ingestedDocuments.length > 0 ||
        normalized.editorialAuditLog.length > 0 ||
        normalized.ingestionLog.length > 0,
      storageMode: 'localStorage',
    };
  } catch {
    return {
      state: createEmptyLocalState(),
      recoveredFromCorruption: true,
      hasSavedData: false,
      storageMode: 'localStorage',
    };
  }
}

/**
 * Saves sanitized local explorer state. In sessionOnly mode, never touches localStorage.
 */
export function saveLocalExplorerState(state, { sessionOnly = false } = {}) {
  const sanitized = sanitizeExportObject({
    ...normalizeLoadedState(state),
    sessionOnly: Boolean(sessionOnly),
    updatedAt: new Date().toISOString(),
  });

  memoryStore.payload = sanitized;

  if (sessionOnly) {
    return { ok: true, mode: 'memory' };
  }

  const ls = getLocalStorageSafe();
  if (!ls) {
    return { ok: true, mode: 'memory' };
  }

  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, mode: 'localStorage' };
  } catch {
    return { ok: false, mode: 'memory', error: 'Unable to persist to local browser storage (quota or privacy mode).' };
  }
}

/**
 * Deletes all local explorer records from both localStorage and in-memory fallback.
 */
export function clearLocalExplorerData() {
  memoryStore.payload = null;
  const ls = getLocalStorageSafe();
  if (!ls) return { ok: true, mode: 'memory' };
  try {
    ls.removeItem(STORAGE_KEY);
    return { ok: true, mode: 'localStorage' };
  } catch {
    return { ok: false, mode: 'memory', error: 'Could not clear browser storage.' };
  }
}

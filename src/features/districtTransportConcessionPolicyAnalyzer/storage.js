/**
 * @file storage.js
 * @description Privacy-safe local persistence for the District Public Transport
 * Concession Policy Analyzer (#5621). Supports session-only memory mode,
 * SSR/private-browsing fallback, corrupt-JSON recovery, pre-save redaction,
 * lane separation, and full two-step purge.
 */

import {
  INITIAL_EDITORIAL_QUEUE,
  INITIAL_USER_OBSERVATIONS,
} from './catalog.js';
import { redactTransportText, stripForbiddenKeys } from './privacy.js';
import { RECORD_LANES, SCHEMA_VERSION, STORAGE_KEY } from './schema.js';

let memoryFallbackState = null;

export function createEmptyWorkspaceState({ seedExamples = true } = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    ingestedCandidates: [],
    userObservations: seedExamples ? [...INITIAL_USER_OBSERVATIONS] : [],
    editorialQueue: seedExamples ? [...INITIAL_EDITORIAL_QUEUE] : [],
    auditLog: [],
    lastIngestionReport: null,
    savedAt: '',
  };
}

function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeObservation(obs) {
  if (!obs || typeof obs !== 'object') return null;
  const cleaned = stripForbiddenKeys(obs);
  return {
    ...cleaned,
    recordLane: RECORD_LANES.USER_OBSERVATION,
    isAuthorityPublished: false,
    verificationStatus: 'unverified_observation',
    summary: redactTransportText(cleaned.summary, { max: 800, multiline: true }).text,
    sourceNote: redactTransportText(cleaned.sourceNote, { max: 300, multiline: false }).text,
  };
}

function sanitizeWorkspaceState(raw) {
  const empty = createEmptyWorkspaceState({ seedExamples: true });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const cleaned = stripForbiddenKeys(raw);

  return {
    schemaVersion: SCHEMA_VERSION,
    ingestedCandidates: Array.isArray(cleaned.ingestedCandidates)
      ? cleaned.ingestedCandidates.slice(0, 50)
      : [],
    userObservations: Array.isArray(cleaned.userObservations)
      ? cleaned.userObservations.map(sanitizeObservation).filter(Boolean).slice(0, 100)
      : empty.userObservations,
    editorialQueue: Array.isArray(cleaned.editorialQueue)
      ? cleaned.editorialQueue.slice(0, 150)
      : empty.editorialQueue,
    auditLog: Array.isArray(cleaned.auditLog) ? cleaned.auditLog.slice(0, 200) : [],
    lastIngestionReport:
      cleaned.lastIngestionReport && typeof cleaned.lastIngestionReport === 'object'
        ? cleaned.lastIngestionReport
        : null,
    savedAt: String(cleaned.savedAt || '').slice(0, 40),
  };
}

export function loadWorkspaceState({ sessionOnly = false } = {}) {
  if (sessionOnly) {
    return {
      state: memoryFallbackState
        ? sanitizeWorkspaceState(memoryFallbackState)
        : createEmptyWorkspaceState({ seedExamples: true }),
      mode: 'session_memory',
      recoveredFromCorruption: false,
    };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    return {
      state: memoryFallbackState
        ? sanitizeWorkspaceState(memoryFallbackState)
        : createEmptyWorkspaceState({ seedExamples: true }),
      mode: 'session_memory',
      recoveredFromCorruption: false,
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: createEmptyWorkspaceState({ seedExamples: true }),
        mode: 'local_storage',
        recoveredFromCorruption: false,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      state: sanitizeWorkspaceState(parsed),
      mode: 'local_storage',
      recoveredFromCorruption: false,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore cleanup error
    }
    return {
      state: createEmptyWorkspaceState({ seedExamples: true }),
      mode: 'local_storage',
      recoveredFromCorruption: true,
    };
  }
}

export function saveWorkspaceState(nextState, { sessionOnly = false } = {}) {
  const sanitized = sanitizeWorkspaceState({
    ...nextState,
    savedAt: new Date().toISOString(),
  });
  memoryFallbackState = sanitized;

  if (sessionOnly) {
    return { state: sanitized, mode: 'session_memory' };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    return { state: sanitized, mode: 'session_memory' };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { state: sanitized, mode: 'local_storage' };
  } catch {
    return { state: sanitized, mode: 'session_memory' };
  }
}

export function clearWorkspaceState() {
  memoryFallbackState = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore removal error
    }
  }
  return createEmptyWorkspaceState({ seedExamples: true });
}

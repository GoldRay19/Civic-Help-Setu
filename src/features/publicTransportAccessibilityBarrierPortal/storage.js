/**
 * @file storage.js
 * @description Offline-first localStorage persistence with schema-version check,
 * pre-save PII redaction, corrupt-JSON recovery, and in-memory fallback when
 * browser storage is blocked or full (#6897).
 */

import {
  sanitizeAuditDraftForStorage,
} from './privacy.js';
import {
  MAX_LOCAL_DRAFTS,
  SCHEMA_VERSION,
  STORAGE_KEY,
  createDefaultAnswers,
  createDefaultPortalState,
} from './schema.js';

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}

function normalizeAnswers(raw) {
  const defaults = createDefaultAnswers();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    stateId: typeof raw.stateId === 'string' ? raw.stateId : defaults.stateId,
    areaType: typeof raw.areaType === 'string' ? raw.areaType : defaults.areaType,
    transportMode: typeof raw.transportMode === 'string' ? raw.transportMode : defaults.transportMode,
    barrierCategory: typeof raw.barrierCategory === 'string' ? raw.barrierCategory : defaults.barrierCategory,
    operatorType: typeof raw.operatorType === 'string' ? raw.operatorType : defaults.operatorType,
    urgency: typeof raw.urgency === 'string' ? raw.urgency : defaults.urgency,
    hasPreviousRef: Boolean(raw.hasPreviousRef),
    disagreementObserved: Boolean(raw.disagreementObserved),
  };
}

export function loadPortalState() {
  const defaults = createDefaultPortalState();
  const storage = getSafeStorage();
  const backend = storage ? 'localStorage' : 'memory';

  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) {
      return { state: defaults, backend, error: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: defaults,
        backend,
        error: 'Saved local data was malformed and reset to safe defaults.',
      };
    }

    const drafts = Array.isArray(parsed.drafts)
      ? parsed.drafts.slice(0, MAX_LOCAL_DRAFTS).map(sanitizeAuditDraftForStorage)
      : [];

    const checkedDocumentIds = Array.isArray(parsed.checkedDocumentIds)
      ? parsed.checkedDocumentIds.filter((id) => typeof id === 'string').slice(0, 40)
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        answers: normalizeAnswers(parsed.answers),
        checkedDocumentIds,
        drafts,
        activeTab: typeof parsed.activeTab === 'string' ? parsed.activeTab : defaults.activeTab,
        activeStageId:
          typeof parsed.activeStageId === 'string' ? parsed.activeStageId : defaults.activeStageId,
        acknowledgedSafetyNotice: Boolean(parsed.acknowledgedSafetyNotice),
      },
      backend,
      error: null,
    };
  } catch {
    return {
      state: defaults,
      backend,
      error: 'Saved local session could not be parsed. Defaults were loaded safely.',
    };
  }
}

export function savePortalState(state) {
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    answers: normalizeAnswers(state?.answers),
    checkedDocumentIds: Array.isArray(state?.checkedDocumentIds)
      ? state.checkedDocumentIds.filter((id) => typeof id === 'string').slice(0, 40)
      : [],
    drafts: Array.isArray(state?.drafts)
      ? state.drafts.slice(0, MAX_LOCAL_DRAFTS).map(sanitizeAuditDraftForStorage)
      : [],
    activeTab: typeof state?.activeTab === 'string' ? state.activeTab : 'workflow',
    activeStageId: typeof state?.activeStageId === 'string' ? state.activeStageId : 'stage_observe',
    acknowledgedSafetyNotice: Boolean(state?.acknowledgedSafetyNotice),
  };

  let serialized;
  try {
    serialized = JSON.stringify(safePayload);
  } catch {
    return {
      persisted: false,
      backend: 'memory',
      error: 'Unable to serialize session state.',
    };
  }

  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage', error: null };
    } catch {
      memoryFallback = serialized;
      return {
        persisted: false,
        backend: 'memory',
        error: 'Browser storage is unavailable or full. Changes stay in memory for this tab only.',
      };
    }
  }

  memoryFallback = serialized;
  return {
    persisted: false,
    backend: 'memory',
    error: 'Browser storage is blocked. Changes stay in memory for this tab only.',
  };
}

export function clearPortalState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { cleared: true, error: null };
    } catch {
      return { cleared: false, error: 'Could not clear browser storage.' };
    }
  }
  return { cleared: true, error: null };
}

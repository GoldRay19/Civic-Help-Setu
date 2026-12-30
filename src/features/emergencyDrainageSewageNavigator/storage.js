/**
 * @file storage.js
 * @description Resilient browser-only localStorage persistence for Issue #8120 with
 * SSR/private-mode in-memory fallback, corrupt-payload recovery, quota error handling,
 * and schema migration. Never sends user reports or notes to any backend.
 */

import {
  DEFAULT_REFERENCE_DATE,
  MAX_LOCAL_REPORTS,
  SCHEMA_VERSION,
  STORAGE_KEY,
  migrateReportToCurrentVersion,
} from './schema.js';

let memoryFallback = null;

function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    reports: [],
    completedEscalationIds: [],
    preferences: {
      stateCode: 'OTHER',
      serviceAreaId: 'municipal_corporation',
      categoryId: 'sewage_overflow',
      weatherContext: 'dry',
      plainLanguage: true,
      lowBandwidth: false,
    },
    savedAt: DEFAULT_REFERENCE_DATE,
  };
}

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}.probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  const base = createEmptyState();
  const reports = Array.isArray(raw.reports)
    ? raw.reports
        .map((item) => migrateReportToCurrentVersion(item))
        .filter(Boolean)
        .slice(0, MAX_LOCAL_REPORTS)
    : [];
  const completedEscalationIds = Array.isArray(raw.completedEscalationIds)
    ? [...new Set(raw.completedEscalationIds.filter((id) => typeof id === 'string'))]
    : [];
  const prefs = raw.preferences && typeof raw.preferences === 'object' ? raw.preferences : {};

  return {
    schemaVersion: SCHEMA_VERSION,
    reports,
    completedEscalationIds,
    preferences: {
      stateCode: typeof prefs.stateCode === 'string' ? prefs.stateCode : base.preferences.stateCode,
      serviceAreaId:
        typeof prefs.serviceAreaId === 'string'
          ? prefs.serviceAreaId
          : base.preferences.serviceAreaId,
      categoryId:
        typeof prefs.categoryId === 'string' ? prefs.categoryId : base.preferences.categoryId,
      weatherContext:
        typeof prefs.weatherContext === 'string'
          ? prefs.weatherContext
          : base.preferences.weatherContext,
      plainLanguage:
        typeof prefs.plainLanguage === 'boolean'
          ? prefs.plainLanguage
          : base.preferences.plainLanguage,
      lowBandwidth:
        typeof prefs.lowBandwidth === 'boolean'
          ? prefs.lowBandwidth
          : base.preferences.lowBandwidth,
    },
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : base.savedAt,
  };
}

export function loadWorkspaceState(storageOverride = undefined) {
  const storage = storageOverride === undefined ? getSafeLocalStorage() : storageOverride;
  if (!storage) {
    return {
      state: memoryFallback ? normalizeState(memoryFallback) : createEmptyState(),
      storageMode: 'memory',
      recoveredFromCorrupt: false,
      error: '',
    };
  }

  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return {
        state: createEmptyState(),
        storageMode: 'localStorage',
        recoveredFromCorrupt: false,
        error: '',
      };
    }
    const parsed = JSON.parse(rawText);
    return {
      state: normalizeState(parsed),
      storageMode: 'localStorage',
      recoveredFromCorrupt: false,
      error: '',
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors on restricted storage.
    }
    return {
      state: createEmptyState(),
      storageMode: 'localStorage',
      recoveredFromCorrupt: true,
      error: 'Saved local notes could not be read and were safely reset to a blank workspace.',
    };
  }
}

export function saveWorkspaceState(nextState, storageOverride = undefined) {
  const normalized = normalizeState({
    ...nextState,
    savedAt: new Date().toISOString(),
  });
  const storage = storageOverride === undefined ? getSafeLocalStorage() : storageOverride;
  if (!storage) {
    memoryFallback = normalized;
    return {
      ok: true,
      storageMode: 'memory',
      error: '',
    };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    memoryFallback = null;
    return {
      ok: true,
      storageMode: 'localStorage',
      error: '',
    };
  } catch {
    memoryFallback = normalized;
    return {
      ok: false,
      storageMode: 'memory',
      error:
        'Browser storage is full or blocked. Changes are kept temporarily in memory for this session only.',
    };
  }
}

export function clearWorkspaceState(storageOverride = undefined) {
  memoryFallback = null;
  const storage = storageOverride === undefined ? getSafeLocalStorage() : storageOverride;
  if (!storage) return { ok: true, storageMode: 'memory' };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, storageMode: 'localStorage' };
  } catch {
    return { ok: false, storageMode: 'memory' };
  }
}

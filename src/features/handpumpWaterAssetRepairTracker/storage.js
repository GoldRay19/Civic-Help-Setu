import { SCHEMA_VERSION } from './catalog.js';

export const STORAGE_KEY = 'civic-help-setu:handpump-repair-tracker:v1';

const EMPTY_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  customAssets: [],
  reports: [],
  checklistDone: [],
  updatedAt: null,
});

function cloneEmpty() {
  return {
    schemaVersion: SCHEMA_VERSION,
    customAssets: [],
    reports: [],
    checklistDone: [],
    updatedAt: null,
  };
}

function getSafeStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadWorkspaceState(explicitStorage) {
  const store = getSafeStorage(explicitStorage);
  if (!store) {
    return {
      state: cloneEmpty(),
      persistenceMode: 'memory',
      warning: 'Browser storage is unavailable. Changes stay in this page session only.',
    };
  }

  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return {
      state: cloneEmpty(),
      persistenceMode: 'memory',
      warning: 'Could not read offline storage. Using temporary in-memory session storage.',
    };
  }

  if (!raw) {
    return { state: cloneEmpty(), persistenceMode: 'localStorage', warning: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return {
        state: cloneEmpty(),
        persistenceMode: 'localStorage',
        warning: 'Saved offline draft format changed or was incomplete; starting with a clean workspace.',
      };
    }
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        customAssets: Array.isArray(parsed.customAssets) ? parsed.customAssets : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        checklistDone: Array.isArray(parsed.checklistDone) ? parsed.checklistDone : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      persistenceMode: 'localStorage',
      warning: '',
    };
  } catch {
    return {
      state: cloneEmpty(),
      persistenceMode: 'localStorage',
      warning: 'Corrupted offline draft data detected and ignored. Save a new draft to reset local storage.',
    };
  }
}

export function saveWorkspaceState(nextState, explicitStorage) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    customAssets: Array.isArray(nextState?.customAssets) ? nextState.customAssets : [],
    reports: Array.isArray(nextState?.reports) ? nextState.reports : [],
    checklistDone: Array.isArray(nextState?.checklistDone) ? nextState.checklistDone : [],
    updatedAt: new Date().toISOString(),
  };

  const store = getSafeStorage(explicitStorage);
  if (!store) {
    return {
      saved: false,
      persistenceMode: 'memory',
      warning: 'Offline storage unavailable; draft kept in memory only. Export a copy before closing.',
    };
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, persistenceMode: 'localStorage', warning: '' };
  } catch {
    return {
      saved: false,
      persistenceMode: 'memory',
      warning: 'Offline storage quota exceeded or blocked; draft kept in memory only. Export a backup copy.',
    };
  }
}

export function clearWorkspaceState(explicitStorage) {
  const store = getSafeStorage(explicitStorage);
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors and still return cleared state.
    }
  }
  return { ...EMPTY_STATE, customAssets: [], reports: [], checklistDone: [] };
}

export function upsertReportByDedupKey(reports, incomingReport) {
  const list = Array.isArray(reports) ? reports : [];
  const existingIdx = list.findIndex((item) => item.dedupKey === incomingReport.dedupKey);
  if (existingIdx === -1) {
    return { reports: [incomingReport, ...list], deduplicated: false };
  }
  const updated = list.map((item, idx) => (idx === existingIdx ? { ...item, ...incomingReport } : item));
  return { reports: updated, deduplicated: true };
}

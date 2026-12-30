/**
 * User-scoped localStorage persistence with safe SSR, blocked-storage,
 * quota-exceeded, corrupt-JSON, and schema-migration recovery (#6915).
 */

import { migrateRecordToCurrentVersion, SCHEMA_VERSION } from './schema.js';

export const STORAGE_PREFIX = 'civic-help-setu:ufda:v1:';

export function buildStorageKey(scope = 'default') {
  const safeScope = String(scope || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'default';
  return `${STORAGE_PREFIX}${safeScope}`;
}

export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    draft: {
      schemaVersion: SCHEMA_VERSION,
      jurisdictionId: 'mh_mumbai_bmc',
      wardOrZone: '',
      publicLandmark: '',
      observedDate: '2026-12-30',
      drainAssetType: 'stormwater_culvert',
      corridorType: 'ward_street',
      depthBand: 'calf',
      summary: '',
      priorReferencePresent: false,
      recurringHotspot: false,
      privateNote: '',
    },
    checkedDocs: [],
    correctionQueue: [],
    updatedAt: null,
  };
}

function resolveStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadPersistedState({ scope = 'default', storage: customStorage } = {}) {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { state: createDefaultPersistedState(), status: 'unavailable', notice: null };
  }
  const key = buildStorageKey(scope);
  try {
    const raw = storage.getItem(key);
    if (!raw) {
      return { state: createDefaultPersistedState(), status: 'empty', notice: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: createDefaultPersistedState(),
        status: 'corrupt',
        notice: 'Saved local draft was unreadable and reset safely.',
      };
    }
    const defaults = createDefaultPersistedState();
    const migratedDraft = parsed.draft
      ? migrateRecordToCurrentVersion(parsed.draft)
      : defaults.draft;
    const wasMigrated = Boolean(migratedDraft && migratedDraft.migratedFrom);
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        draft: { ...defaults.draft, ...(migratedDraft || {}) },
        checkedDocs: Array.isArray(parsed.checkedDocs)
          ? parsed.checkedDocs.filter((id) => typeof id === 'string')
          : [],
        correctionQueue: Array.isArray(parsed.correctionQueue)
          ? parsed.correctionQueue.filter((item) => item && typeof item === 'object')
          : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      status: wasMigrated ? 'migrated' : 'loaded',
      notice: wasMigrated
        ? `Migrated local draft from schema ${migratedDraft.migratedFrom} to ${SCHEMA_VERSION}.`
        : null,
    };
  } catch {
    return {
      state: createDefaultPersistedState(),
      status: 'corrupt',
      notice: 'Saved local data could not be parsed; continuing with a clean local session.',
    };
  }
}

export function savePersistedState(state, { scope = 'default', storage: customStorage } = {}) {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { ok: false, status: 'unavailable', error: 'Browser storage is unavailable; keeping changes in memory only.' };
  }
  const key = buildStorageKey(scope);
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    draft: state.draft,
    checkedDocs: Array.isArray(state.checkedDocs) ? state.checkedDocs : [],
    correctionQueue: Array.isArray(state.correctionQueue) ? state.correctionQueue : [],
    updatedAt: new Date().toISOString(),
  };
  try {
    storage.setItem(key, JSON.stringify(payload));
    return { ok: true, status: 'saved', key };
  } catch (err) {
    const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
    return {
      ok: false,
      status: isQuota ? 'quota_exceeded' : 'blocked',
      error: isQuota
        ? 'Browser storage quota exceeded. Changes remain in memory for this session.'
        : 'Browser storage is blocked. Changes remain in memory for this session.',
    };
  }
}

export function clearPersistedState({ scope = 'default', storage: customStorage } = {}) {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { ok: false, status: 'unavailable' };
  }
  try {
    storage.removeItem(buildStorageKey(scope));
    return { ok: true, status: 'cleared' };
  } catch {
    return { ok: false, status: 'blocked' };
  }
}

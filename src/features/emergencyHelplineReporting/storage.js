/**
 * @file storage.js
 * @description Memory-only by default storage adapter with explicit opt-in
 * localStorage persistence and graceful fallback for corrupt, blocked, or
 * quota-exceeded browser storage (Issue #8100).
 */

import { MAX_AUDIT_ENTRIES, MAX_REPORTS, SCHEMA_VERSION, STORAGE_KEY } from './schema.js';

export function createEmptyPersistedPayload(referenceDate = null) {
  return {
    schemaVersion: SCHEMA_VERSION,
    persistLocally: false,
    reports: [],
    auditLog: [],
    verifiedCorrections: {},
    referenceDate,
  };
}

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function sanitizeLoadedState(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (parsed.schemaVersion !== SCHEMA_VERSION) return null;
  const reports = Array.isArray(parsed.reports)
    ? parsed.reports
        .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.status === 'string')
        .slice(0, MAX_REPORTS)
    : [];
  const auditLog = Array.isArray(parsed.auditLog)
    ? parsed.auditLog
        .filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && typeof e.action === 'string')
        .slice(0, MAX_AUDIT_ENTRIES)
    : [];
  const verifiedCorrections =
    parsed.verifiedCorrections &&
    typeof parsed.verifiedCorrections === 'object' &&
    !Array.isArray(parsed.verifiedCorrections)
      ? { ...parsed.verifiedCorrections }
      : {};

  return {
    schemaVersion: SCHEMA_VERSION,
    persistLocally: Boolean(parsed.persistLocally),
    reports,
    auditLog,
    verifiedCorrections,
  };
}

export function loadPersistedState(customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) {
    return {
      state: createEmptyPersistedPayload(),
      notice: 'Browser storage is unavailable. Changes stay in memory for this session only.',
      storageAvailable: false,
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createEmptyPersistedPayload(),
      notice: 'Browser storage is blocked. Changes stay in memory for this session only.',
      storageAvailable: false,
    };
  }

  if (raw === null || raw === undefined) {
    return {
      state: createEmptyPersistedPayload(),
      notice: '',
      storageAvailable: true,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    const cleaned = sanitizeLoadedState(parsed);
    if (!cleaned) {
      return {
        state: createEmptyPersistedPayload(),
        notice: 'Saved local data had an outdated or invalid format and was reset to memory-only mode.',
        storageAvailable: true,
      };
    }
    return {
      state: cleaned,
      notice: cleaned.persistLocally
        ? 'Loaded redacted local draft records from this browser.'
        : '',
      storageAvailable: true,
    };
  } catch {
    return {
      state: createEmptyPersistedPayload(),
      notice: 'Saved local data could not be read and was ignored. Continuing in memory-only mode.',
      storageAvailable: true,
    };
  }
}

export function savePersistedState(state, customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) {
    return { ok: false, notice: 'Browser storage is unavailable; records remain in memory only.' };
  }
  try {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      persistLocally: true,
      reports: Array.isArray(state.reports) ? state.reports.slice(0, MAX_REPORTS) : [],
      auditLog: Array.isArray(state.auditLog) ? state.auditLog.slice(0, MAX_AUDIT_ENTRIES) : [],
      verifiedCorrections:
        state.verifiedCorrections && typeof state.verifiedCorrections === 'object'
          ? state.verifiedCorrections
          : {},
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, notice: 'Redacted records saved locally in this browser.' };
  } catch {
    return {
      ok: false,
      notice: 'Could not save to browser storage (storage may be full or blocked). Records remain in memory only.',
    };
  }
}

export function clearPersistedState(customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) return { ok: true };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, notice: 'Could not remove saved data from browser storage.' };
  }
}

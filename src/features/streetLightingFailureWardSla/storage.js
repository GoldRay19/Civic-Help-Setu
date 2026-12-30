/**
 * @file storage.js
 * @description Safe browser localStorage persistence with automatic in-memory
 * fallback for SSR, private browsing, or restricted storage environments
 * (Issue #6925). Every loaded and saved record is re-sanitized.
 */

import { sanitizeMapEntry, sanitizeTrackerEntry, stripForbiddenKeys } from './privacy.js';
import {
  MAX_LOCAL_MAP_ENTRIES,
  MAX_TRACKER_ENTRIES,
  RECORD_DATA_KINDS,
  SCHEMA_VERSION,
} from './schema.js';

export const STORAGE_KEY = 'chs.learn.streetLightingFailureWardSla.v1';

const DEFAULT_STATE = () => ({
  schemaVersion: SCHEMA_VERSION,
  checkedDocs: [],
  localMapEntries: [],
  trackerEntries: [],
});

let memoryFallbackState = DEFAULT_STATE();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}.probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizePersistedState(raw) {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE();
  const safeRaw = stripForbiddenKeys(raw);

  const checkedDocs = Array.isArray(safeRaw.checkedDocs)
    ? Array.from(
        new Set(
          safeRaw.checkedDocs
            .filter((id) => typeof id === 'string')
            .map((id) => id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))
            .filter(Boolean),
        ),
      )
    : [];

  const localMapEntries = Array.isArray(safeRaw.localMapEntries)
    ? safeRaw.localMapEntries
        .slice(0, MAX_LOCAL_MAP_ENTRIES)
        .map(
          (entry) =>
            sanitizeMapEntry({
              ...stripForbiddenKeys(entry),
              dataKind: RECORD_DATA_KINDS.LOCAL_OBSERVATION,
            }).entry,
        )
        .filter(Boolean)
    : [];

  const trackerEntries = Array.isArray(safeRaw.trackerEntries)
    ? safeRaw.trackerEntries
        .slice(0, MAX_TRACKER_ENTRIES)
        .map((entry) => sanitizeTrackerEntry(stripForbiddenKeys(entry)).entry)
        .filter(Boolean)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    checkedDocs,
    localMapEntries,
    trackerEntries,
  };
}

export function loadWorkspaceState() {
  const storage = getBrowserStorage();
  if (!storage) {
    return {
      state: sanitizePersistedState(memoryFallbackState),
      mode: 'memory',
    };
  }

  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return { state: DEFAULT_STATE(), mode: 'localStorage' };
    }
    const parsed = JSON.parse(rawText);
    return { state: sanitizePersistedState(parsed), mode: 'localStorage' };
  } catch {
    return {
      state: sanitizePersistedState(memoryFallbackState),
      mode: 'memory',
    };
  }
}

export function saveWorkspaceState(nextState) {
  const sanitized = sanitizePersistedState(nextState);
  memoryFallbackState = sanitized;

  const storage = getBrowserStorage();
  if (!storage) {
    return { state: sanitized, mode: 'memory', persisted: false };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { state: sanitized, mode: 'localStorage', persisted: true };
  } catch {
    return { state: sanitized, mode: 'memory', persisted: false };
  }
}

export function clearWorkspaceState() {
  memoryFallbackState = DEFAULT_STATE();
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Safe no-op when storage removal fails.
    }
  }
  return { state: DEFAULT_STATE(), mode: storage ? 'localStorage' : 'memory' };
}

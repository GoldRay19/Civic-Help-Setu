/**
 * @file storage.js
 * @description Offline-first, privacy-redacted localStorage persistence with
 * safe in-memory fallback when browser storage is blocked or unavailable (#7305).
 */

import {
  MAX_ADMIN_AUDIT_LOGS,
  MAX_LOCAL_CORRECTIONS,
  MAX_LOCAL_FOLLOWUPS,
  SCHEMA_VERSION,
} from './schema.js';
import {
  redactLibraryNote,
  safeShareableHttpsUrl,
  sanitizeCorrectionForStorage,
  sanitizeFollowUpForStorage,
} from './privacy.js';

export const STORAGE_KEY = 'chs_public_library_accessibility_dir_v1';

let memoryFallback = null;

function resolveStorage(customStorage) {
  if (customStorage) return customStorage;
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

export function getDefaultDirectoryState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    selectedLibraryId: 'delhi-public-library-central',
    selectedIntent: 'membership',
    selectedState: 'all',
    checkedChecklistIds: [],
    corrections: [],
    adminOverrides: {},
    followUps: [],
    auditLog: [],
  };
}

function sanitizeOverride(override) {
  if (!override || typeof override !== 'object') return null;
  return {
    libraryId: String(override.libraryId || '').slice(0, 100),
    sourceUrl: safeShareableHttpsUrl(override.sourceUrl || ''),
    lastVerifiedDate: String(override.lastVerifiedDate || '').slice(0, 12),
    ownerRole: redactLibraryNote(override.ownerRole || '', { max: 120, multiline: false }),
    recordStatus: String(override.recordStatus || 'verified').slice(0, 24),
    wheelchairAccessible: override.wheelchairAccessible,
    brailleSection: override.brailleSection,
    screenReaderWorkstations: override.screenReaderWorkstations,
    audioBooksAvailable: override.audioBooksAvailable,
    accessibleRestrooms: override.accessibleRestrooms,
    note: redactLibraryNote(override.note || '', { max: 400, multiline: true }),
    updatedAt: String(override.updatedAt || '').slice(0, 24),
  };
}

function sanitizeAuditEntry(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    id: String(item.id || '').slice(0, 80),
    action: redactLibraryNote(item.action || '', { max: 100, multiline: false }),
    targetId: String(item.targetId || '').slice(0, 100),
    summary: redactLibraryNote(item.summary || '', { max: 300, multiline: false }),
    timestamp: String(item.timestamp || '').slice(0, 24),
  };
}

export function loadDirectoryState(customStorage) {
  const defaults = getDefaultDirectoryState();
  const storage = resolveStorage(customStorage);
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return { state: defaults, corrupted: false, backend: storage ? 'localStorage' : 'memory' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: defaults, corrupted: true, backend: storage ? 'localStorage' : 'memory' };
    }

    const overrides = {};
    if (parsed.adminOverrides && typeof parsed.adminOverrides === 'object') {
      for (const [id, value] of Object.entries(parsed.adminOverrides)) {
        const clean = sanitizeOverride(value);
        if (clean) overrides[id] = clean;
      }
    }

    return {
      corrupted: false,
      backend: storage ? 'localStorage' : 'memory',
      state: {
        schemaVersion: SCHEMA_VERSION,
        selectedLibraryId:
          typeof parsed.selectedLibraryId === 'string'
            ? parsed.selectedLibraryId
            : defaults.selectedLibraryId,
        selectedIntent:
          typeof parsed.selectedIntent === 'string'
            ? parsed.selectedIntent
            : defaults.selectedIntent,
        selectedState:
          typeof parsed.selectedState === 'string'
            ? parsed.selectedState
            : defaults.selectedState,
        checkedChecklistIds: Array.isArray(parsed.checkedChecklistIds)
          ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 50)
          : [],
        corrections: Array.isArray(parsed.corrections)
          ? parsed.corrections
              .slice(0, MAX_LOCAL_CORRECTIONS)
              .map(sanitizeCorrectionForStorage)
              .filter(Boolean)
          : [],
        adminOverrides: overrides,
        followUps: Array.isArray(parsed.followUps)
          ? parsed.followUps
              .slice(0, MAX_LOCAL_FOLLOWUPS)
              .map(sanitizeFollowUpForStorage)
              .filter(Boolean)
          : [],
        auditLog: Array.isArray(parsed.auditLog)
          ? parsed.auditLog
              .slice(0, MAX_ADMIN_AUDIT_LOGS)
              .map(sanitizeAuditEntry)
              .filter(Boolean)
          : [],
      },
    };
  } catch {
    return { state: defaults, corrupted: true, backend: storage ? 'localStorage' : 'memory' };
  }
}

export function saveDirectoryState(nextState, customStorage) {
  const defaults = getDefaultDirectoryState();
  const overrides = {};
  if (nextState?.adminOverrides && typeof nextState.adminOverrides === 'object') {
    for (const [id, value] of Object.entries(nextState.adminOverrides)) {
      const clean = sanitizeOverride(value);
      if (clean) overrides[id] = clean;
    }
  }

  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    selectedLibraryId:
      typeof nextState?.selectedLibraryId === 'string'
        ? nextState.selectedLibraryId
        : defaults.selectedLibraryId,
    selectedIntent:
      typeof nextState?.selectedIntent === 'string'
        ? nextState.selectedIntent
        : defaults.selectedIntent,
    selectedState:
      typeof nextState?.selectedState === 'string'
        ? nextState.selectedState
        : defaults.selectedState,
    checkedChecklistIds: Array.isArray(nextState?.checkedChecklistIds)
      ? nextState.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 50)
      : [],
    corrections: Array.isArray(nextState?.corrections)
      ? nextState.corrections
          .slice(0, MAX_LOCAL_CORRECTIONS)
          .map(sanitizeCorrectionForStorage)
          .filter(Boolean)
      : [],
    adminOverrides: overrides,
    followUps: Array.isArray(nextState?.followUps)
      ? nextState.followUps
          .slice(0, MAX_LOCAL_FOLLOWUPS)
          .map(sanitizeFollowUpForStorage)
          .filter(Boolean)
      : [],
    auditLog: Array.isArray(nextState?.auditLog)
      ? nextState.auditLog
          .slice(0, MAX_ADMIN_AUDIT_LOGS)
          .map(sanitizeAuditEntry)
          .filter(Boolean)
      : [],
  };

  const serialized = JSON.stringify(safePayload);
  const storage = resolveStorage(customStorage);
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage' };
    } catch {
      memoryFallback = serialized;
      return { persisted: false, backend: 'memory' };
    }
  }
  memoryFallback = serialized;
  return { persisted: false, backend: 'memory' };
}

export function clearDirectoryState(customStorage) {
  memoryFallback = null;
  const storage = resolveStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors in restricted environments.
    }
  }
}

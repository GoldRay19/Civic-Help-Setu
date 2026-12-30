/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save PII
 * redaction, corrupt-JSON recovery, schema checking, and SSR/Node safety (#8059).
 */

import {
  MAX_AUDIT_ENTRIES,
  MAX_CHANNELS,
  MAX_LOCAL_NOTES,
  MAX_NOTICES,
  SCHEMA_VERSION,
} from './schema.js';
import { SEED_CHANNELS, SEED_OUTAGE_NOTICES } from './catalog.js';
import { redactText, sanitizeForAuditLog } from './privacy.js';

export const DIRECTORY_STORAGE_KEY = 'chs_emergency_comm_outage_guide_v1';
export const CARD_NOTES_STORAGE_KEY = 'chs_emergency_comm_offline_notes_v1';

const resolveStorage = (customStorage) => {
  if (customStorage !== null && customStorage !== undefined) return customStorage;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function createEmptyCardNotesState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    notes: [],
    savedAt: null,
  };
}

function buildSeedDirectoryState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    channels: SEED_CHANNELS.map((item) => ({ ...item, jurisdiction: { ...item.jurisdiction } })),
    notices: SEED_OUTAGE_NOTICES.map((item) => ({ ...item, jurisdiction: { ...item.jurisdiction } })),
    auditLog: [],
    recoveredFromCorrupt: false,
    storageStatus: 'ready',
  };
}

/**
 * Loads maintainer-updated channels, outage notices, and sanitized audit log.
 * Falls back safely to seeded references on missing, corrupt, or incompatible data.
 */
export function loadGuideState(customStorage = null) {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { ...buildSeedDirectoryState(), storageStatus: 'unavailable' };
  }
  try {
    const raw = storage.getItem(DIRECTORY_STORAGE_KEY);
    if (!raw) return buildSeedDirectoryState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return { ...buildSeedDirectoryState(), recoveredFromCorrupt: true };
    }
    const channels = Array.isArray(parsed.channels)
      ? parsed.channels.filter((c) => c && typeof c === 'object' && typeof c.id === 'string').slice(0, MAX_CHANNELS)
      : [];
    const notices = Array.isArray(parsed.notices)
      ? parsed.notices.filter((n) => n && typeof n === 'object' && typeof n.id === 'string').slice(0, MAX_NOTICES)
      : [];
    const auditLog = Array.isArray(parsed.auditLog)
      ? parsed.auditLog.slice(0, MAX_AUDIT_ENTRIES).map((entry) => sanitizeForAuditLog(entry))
      : [];
    if (channels.length === 0) {
      return { ...buildSeedDirectoryState(), notices: notices.length ? notices : SEED_OUTAGE_NOTICES.map((item) => ({ ...item, jurisdiction: { ...item.jurisdiction } })), auditLog, recoveredFromCorrupt: true };
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      channels,
      notices,
      auditLog,
      recoveredFromCorrupt: false,
      storageStatus: 'ready',
    };
  } catch {
    return { ...buildSeedDirectoryState(), recoveredFromCorrupt: true };
  }
}

/**
 * Saves channels, outage notices, and sanitized audit log locally.
 */
export function saveGuideState({ channels, notices, auditLog }, customStorage = null) {
  const storage = resolveStorage(customStorage);
  if (!storage) return { ok: false, reason: 'Local browser storage is unavailable. Changes stay in memory only.' };
  try {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      channels: Array.isArray(channels) ? channels.slice(0, MAX_CHANNELS) : [],
      notices: Array.isArray(notices) ? notices.slice(0, MAX_NOTICES) : [],
      auditLog: Array.isArray(auditLog) ? auditLog.slice(0, MAX_AUDIT_ENTRIES).map((entry) => sanitizeForAuditLog(entry)) : [],
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(DIRECTORY_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, reason: '' };
  } catch {
    return { ok: false, reason: 'Unable to save locally (storage full or blocked). Export a backup card if needed.' };
  }
}

/**
 * Loads personal, local-only offline contact card notes with pre-load redaction.
 */
export function loadCardNotesState(customStorage = null) {
  const storage = resolveStorage(customStorage);
  if (!storage) return { state: createEmptyCardNotesState(), recoveredFromCorrupt: false, storageStatus: 'unavailable' };
  try {
    const raw = storage.getItem(CARD_NOTES_STORAGE_KEY);
    if (!raw) return { state: createEmptyCardNotesState(), recoveredFromCorrupt: false, storageStatus: 'ready' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return { state: createEmptyCardNotesState(), recoveredFromCorrupt: true, storageStatus: 'ready' };
    }
    const notes = Array.isArray(parsed.notes)
      ? parsed.notes.slice(0, MAX_LOCAL_NOTES).map((n) => ({
          id: typeof n?.id === 'string' ? n.id : `note-${Math.random().toString(36).slice(2, 8)}`,
          districtCode: typeof n?.districtCode === 'string' ? n.districtCode : 'ALL',
          label: redactText(n?.label || '', { max: 80, multiline: false }).text,
          text: redactText(n?.text || '', { max: 320 }).text,
          createdAt: typeof n?.createdAt === 'string' ? n.createdAt : '',
          provenance: 'user_entered',
          isOfficialStatus: false,
        }))
      : [];
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        notes,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      },
      recoveredFromCorrupt: false,
      storageStatus: 'ready',
    };
  } catch {
    return { state: createEmptyCardNotesState(), recoveredFromCorrupt: true, storageStatus: 'ready' };
  }
}

/**
 * Persists redacted personal offline card notes locally.
 */
export function saveCardNotesState(state, customStorage = null) {
  const storage = resolveStorage(customStorage);
  const sanitized = {
    schemaVersion: SCHEMA_VERSION,
    notes: Array.isArray(state?.notes)
      ? state.notes.slice(0, MAX_LOCAL_NOTES).map((n) => ({
          id: String(n?.id || `note-${Date.now().toString(36)}`),
          districtCode: typeof n?.districtCode === 'string' ? n.districtCode : 'ALL',
          label: redactText(n?.label || '', { max: 80, multiline: false }).text,
          text: redactText(n?.text || '', { max: 320 }).text,
          createdAt: typeof n?.createdAt === 'string' ? n.createdAt : new Date().toISOString(),
          provenance: 'user_entered',
          isOfficialStatus: false,
        }))
      : [],
    savedAt: new Date().toISOString(),
  };
  if (!storage) {
    return { ok: false, state: sanitized, reason: 'Local browser storage is unavailable; notes remain in memory for this session only.' };
  }
  try {
    storage.setItem(CARD_NOTES_STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, state: sanitized, reason: '' };
  } catch {
    return { ok: false, state: sanitized, reason: 'Unable to save notes locally (storage full or blocked).' };
  }
}

export function clearCardNotesState(customStorage = null) {
  const storage = resolveStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(CARD_NOTES_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
  }
  return createEmptyCardNotesState();
}

/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction, corrupt-JSON recovery, and SSR/Node safety for #7308.
 */

import { MAX_FOLLOW_UPS, MAX_LOCAL_RECORDS, MAX_NOTES, SCHEMA_VERSION } from './schema.js';
import { SEED_DIRECTORY_RECORDS } from './catalog.js';
import { redactText, sanitizeForAuditLog } from './privacy.js';

export const DIRECTORY_STORAGE_KEY = 'chs_offline_alternatives_directory_v1';
export const WORKSPACE_STORAGE_KEY = 'chs_offline_alternatives_workspace_v1';

const resolveStorage = (customStorage) => {
  if (customStorage) return customStorage;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function createEmptyWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedDocIds: [],
    notes: [],
    followUps: [],
    savedAt: null,
  };
}

/**
 * Loads directory records and audit log, falling back safely to seeded reference records.
 */
export function loadDirectoryState(customStorage) {
  const storage = resolveStorage(customStorage);
  const fallback = () => ({
    records: SEED_DIRECTORY_RECORDS.map((r) => ({ ...r })),
    auditLog: [],
    recoveredFromCorrupt: false,
  });

  if (!storage) return fallback();
  try {
    const raw = storage.getItem(DIRECTORY_STORAGE_KEY);
    if (!raw) return fallback();
    const parsed = JSON.parse(raw);
    const records = Array.isArray(parsed?.records)
      ? parsed.records.filter((r) => r && typeof r === 'object' && typeof r.id === 'string')
      : [];
    const auditLog = Array.isArray(parsed?.auditLog)
      ? parsed.auditLog.map((e) => sanitizeForAuditLog(e))
      : [];
    if (records.length === 0) return { ...fallback(), auditLog };
    return { records: records.slice(0, MAX_LOCAL_RECORDS), auditLog, recoveredFromCorrupt: false };
  } catch {
    return { ...fallback(), recoveredFromCorrupt: true };
  }
}

/**
 * Persists directory records and sanitized audit log.
 */
export function saveDirectoryState({ records, auditLog }, customStorage) {
  const storage = resolveStorage(customStorage);
  if (!storage) return false;
  try {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      records: Array.isArray(records) ? records.slice(0, MAX_LOCAL_RECORDS) : [],
      auditLog: Array.isArray(auditLog) ? auditLog.slice(0, 200).map((e) => sanitizeForAuditLog(e)) : [],
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(DIRECTORY_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads citizen local workspace state (checklist, redacted notes, follow-ups).
 */
export function loadWorkspaceState(customStorage) {
  const storage = resolveStorage(customStorage);
  if (!storage) return { state: createEmptyWorkspaceState(), recoveredFromCorrupt: false };
  try {
    const raw = storage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return { state: createEmptyWorkspaceState(), recoveredFromCorrupt: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: createEmptyWorkspaceState(), recoveredFromCorrupt: true };
    }
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        checkedDocIds: Array.isArray(parsed.checkedDocIds)
          ? parsed.checkedDocIds.filter((id) => typeof id === 'string')
          : [],
        notes: Array.isArray(parsed.notes)
          ? parsed.notes.slice(0, MAX_NOTES).map((n) => ({
              ...n,
              text: redactText(n?.text || '', { max: 400 }).text,
              provenance: 'user_entered',
              isOfficialStatus: false,
            }))
          : [],
        followUps: Array.isArray(parsed.followUps)
          ? parsed.followUps.slice(0, MAX_FOLLOW_UPS).map((f) => ({
              ...f,
              serviceLabel: redactText(f?.serviceLabel || '', { max: 140, multiline: false }).text,
              summary: redactText(f?.summary || '', { max: 400 }).text,
              isOfficialStatus: false,
            }))
          : [],
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      },
      recoveredFromCorrupt: false,
    };
  } catch {
    return { state: createEmptyWorkspaceState(), recoveredFromCorrupt: true };
  }
}

/**
 * Saves citizen local workspace state with automatic pre-save PII redaction.
 */
export function saveWorkspaceState(state, customStorage) {
  const storage = resolveStorage(customStorage);
  const sanitized = {
    schemaVersion: SCHEMA_VERSION,
    checkedDocIds: Array.isArray(state?.checkedDocIds) ? state.checkedDocIds : [],
    notes: Array.isArray(state?.notes)
      ? state.notes.slice(0, MAX_NOTES).map((n) => ({
          ...n,
          text: redactText(n?.text || '', { max: 400 }).text,
          provenance: 'user_entered',
          isOfficialStatus: false,
        }))
      : [],
    followUps: Array.isArray(state?.followUps)
      ? state.followUps.slice(0, MAX_FOLLOW_UPS).map((f) => ({
          ...f,
          serviceLabel: redactText(f?.serviceLabel || '', { max: 140, multiline: false }).text,
          summary: redactText(f?.summary || '', { max: 400 }).text,
          isOfficialStatus: false,
        }))
      : [],
    savedAt: new Date().toISOString(),
  };
  if (storage) {
    try {
      storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      return { saved: false, state: sanitized };
    }
  }
  return { saved: true, state: sanitized };
}

export function clearWorkspaceState(customStorage) {
  const storage = resolveStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(WORKSPACE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return createEmptyWorkspaceState();
}

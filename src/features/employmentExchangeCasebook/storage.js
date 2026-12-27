/**
 * SSR-safe local draft persistence and recovery for the Employment Exchange
 * Registration Renewal & Profile Correction Casebook (#6100).
 *
 * Automatically redacts sensitive personal data before persisting to localStorage
 * and falls back cleanly to an in-memory store when storage is unavailable
 * (SSR, private mode, or quota errors).
 */

import { redactCasebookText, redactStructuredData } from './privacy.js';

export const DRAFT_STORAGE_KEY = 'chs_employment_exchange_casebook_draft_v1';
export const AUDIT_STORAGE_KEY = 'chs_employment_exchange_casebook_audit_v1';
export const DRAFT_SCHEMA_VERSION = 1;

const memoryStore = new Map();

function getSafeStorage(customStorage) {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readRaw(key, customStorage) {
  const storage = getSafeStorage(customStorage);
  if (storage) {
    try {
      return storage.getItem(key);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key, value, customStorage) {
  const storage = getSafeStorage(customStorage);
  if (storage) {
    try {
      storage.setItem(key, value);
      return { ok: true, backend: 'localStorage' };
    } catch {
      memoryStore.set(key, value);
      return { ok: true, backend: 'memory', fallback: true };
    }
  }
  memoryStore.set(key, value);
  return { ok: true, backend: 'memory', fallback: true };
}

function removeRaw(key, customStorage) {
  const storage = getSafeStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
  }
  memoryStore.delete(key);
}

/**
 * Save a redacted citizen draft for recovery across reloads.
 */
export function saveDraft(draft, customStorage) {
  if (!draft || typeof draft !== 'object') {
    return { ok: false, error: 'Invalid draft payload.' };
  }

  const sanitizedPayload = {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    savedAt: draft.savedAt || new Date().toISOString(),
    form: redactStructuredData(draft.form || {}),
    checked: draft.checked || {},
    evidence: redactStructuredData(draft.evidence || []),
    notes: redactCasebookText(draft.notes || ''),
  };

  try {
    return writeRaw(DRAFT_STORAGE_KEY, JSON.stringify(sanitizedPayload), customStorage);
  } catch {
    return { ok: false, error: 'Unable to serialize draft.' };
  }
}

/**
 * Load a previously saved draft if present and matching schema version.
 */
export function loadDraft(customStorage) {
  const raw = readRaw(DRAFT_STORAGE_KEY, customStorage);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== DRAFT_SCHEMA_VERSION) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasRecoverableDraft(customStorage) {
  const draft = loadDraft(customStorage);
  if (!draft) return false;
  const hasForm = Object.values(draft.form || {}).some((val) => String(val || '').trim().length > 0);
  const hasChecked = Object.values(draft.checked || {}).some(Boolean);
  const hasEvidence = Array.isArray(draft.evidence) && draft.evidence.length > 0;
  const hasNotes = String(draft.notes || '').trim().length > 0;
  return hasForm || hasChecked || hasEvidence || hasNotes;
}

export function clearDraft(customStorage) {
  removeRaw(DRAFT_STORAGE_KEY, customStorage);
}

export function saveAuditLog(entries = [], customStorage) {
  const safeEntries = redactStructuredData(Array.isArray(entries) ? entries.slice(0, 100) : []);
  try {
    return writeRaw(AUDIT_STORAGE_KEY, JSON.stringify(safeEntries), customStorage);
  } catch {
    return { ok: false, error: 'Unable to save audit log.' };
  }
}

export function loadAuditLog(customStorage) {
  const raw = readRaw(AUDIT_STORAGE_KEY, customStorage);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function resetMemoryFallback() {
  memoryStore.clear();
}

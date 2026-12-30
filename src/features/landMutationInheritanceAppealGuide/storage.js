/**
 * @file storage.js
 * @description Consent-gated, schema-versioned localStorage adapter for Issue #6893.
 *
 * Defaults to memory-only (`consentToStoreLocally: false`). Browser storage is
 * written ONLY after explicit user opt-in. Opting out or clearing deletes the
 * key immediately. Gracefully handles SSR, private-browsing SecurityError,
 * QuotaExceededError, corrupted JSON, and schema-version mismatches.
 */

import { sanitizeCorrectionDraft, sanitizePrivateNote } from './privacy.js';
import {
  DEFAULT_CORRECTION_DRAFT,
  DEFAULT_WORKFLOW_INPUT,
  MAX_CORRECTION_DRAFTS,
  MAX_NOTES_COUNT,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from './schema.js';

export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    language: 'en',
    workflowInput: { ...DEFAULT_WORKFLOW_INPUT },
    checkedDocIds: [],
    privateNotes: [],
    correctionDrafts: [],
    savedAt: null,
  };
}

function resolveStorage(override) {
  if (override !== undefined) {
    return override;
  }
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function normalizeState(raw) {
  const base = createEmptyState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const input = raw.workflowInput && typeof raw.workflowInput === 'object'
    ? { ...DEFAULT_WORKFLOW_INPUT, ...raw.workflowInput }
    : { ...DEFAULT_WORKFLOW_INPUT };

  const checkedDocIds = Array.isArray(raw.checkedDocIds)
    ? Array.from(new Set(raw.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 50)))
    : [];

  const privateNotes = Array.isArray(raw.privateNotes)
    ? raw.privateNotes
        .slice(0, MAX_NOTES_COUNT)
        .map((n) => sanitizePrivateNote(n).note)
    : [];

  const correctionDrafts = Array.isArray(raw.correctionDrafts)
    ? raw.correctionDrafts
        .slice(0, MAX_CORRECTION_DRAFTS)
        .map((d) => sanitizeCorrectionDraft({ ...DEFAULT_CORRECTION_DRAFT, ...d }).draft)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: raw.consentToStoreLocally === true,
    language: raw.language === 'hi' ? 'hi' : 'en',
    workflowInput: input,
    checkedDocIds,
    privateNotes,
    correctionDrafts,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
  };
}

/**
 * Loads saved state ONLY if consent was previously granted and schema matches.
 * Returns a transparent status message on corruption, mismatch, or blocked storage.
 */
export function loadLocalState(storageOverride) {
  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return { state: createEmptyState(), status: 'memory_only', notice: null };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createEmptyState(),
      status: 'storage_unavailable',
      notice: 'Browser storage is unavailable in this environment; working in page memory only.',
    };
  }

  if (!rawText) {
    return { state: createEmptyState(), status: 'empty', notice: null };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore secondary remove failure
    }
    return {
      state: createEmptyState(),
      status: 'corrupted_recovered',
      notice: 'Saved local data appeared corrupted and was cleared safely. Starting fresh in memory.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore secondary remove failure
    }
    return {
      state: createEmptyState(),
      status: 'schema_mismatch',
      notice: 'Saved local data used an older format and was reset safely. Re-enable local saving if needed.',
    };
  }

  if (parsed.consentToStoreLocally !== true) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    return { state: createEmptyState(), status: 'consent_absent', notice: null };
  }

  return {
    state: normalizeState(parsed),
    status: 'loaded',
    notice: 'Loaded your opted-in local draft from this browser.',
  };
}

/**
 * Persists sanitized state when `consentToStoreLocally === true`.
 * If consent is `false`, immediately deletes any previously stored key.
 */
export function saveLocalState(state, storageOverride) {
  const storage = resolveStorage(storageOverride);
  const safeState = normalizeState(state);

  if (!safeState.consentToStoreLocally) {
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // ignore remove failure
      }
    }
    return { saved: false, status: 'memory_only', notice: null };
  }

  if (!storage) {
    return {
      saved: false,
      status: 'storage_unavailable',
      notice: 'Local storage is unavailable; your notes stay in page memory until reload.',
    };
  }

  const payload = {
    ...safeState,
    savedAt: new Date().toISOString(),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return {
      saved: true,
      status: 'saved',
      notice: 'Saved redacted draft locally in this browser only.',
    };
  } catch {
    return {
      saved: false,
      status: 'quota_or_blocked',
      notice: 'Browser storage could not save (quota full or blocked). Working in page memory only.',
    };
  }
}

/**
 * Deletes the persisted key immediately and returns a clean empty in-memory state.
 */
export function clearLocalState(storageOverride) {
  const storage = resolveStorage(storageOverride);
  let cleared = true;
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      cleared = false;
    }
  }
  return {
    state: createEmptyState(),
    cleared,
    notice: cleared
      ? 'Cleared all local notes, checklist ticks, and saved preferences from this browser.'
      : 'Cleared in-memory data; browser storage could not be accessed.',
  };
}

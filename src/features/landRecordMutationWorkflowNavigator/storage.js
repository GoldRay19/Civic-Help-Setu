/**
 * @file storage.js
 * @description Consent-gated, schema-versioned browser localStorage adapter (#6873).
 *
 * Defaults to in-memory only (`consentToStoreLocally: false`). Browser storage is
 * written ONLY after explicit user opt-in, and disabling opt-in immediately deletes
 * the saved key. Gracefully handles corrupted JSON, schema mismatches, SSR, and
 * storage quota exceptions.
 */

import {
  sanitizeCorrectionDraft,
  sanitizePrivateDraft,
} from './privacy.js';
import {
  DEFAULT_PRIVATE_DRAFT,
  DEFAULT_WORKFLOW_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from './schema.js';

export function createEmptyPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    workflowInput: { ...DEFAULT_WORKFLOW_INPUT },
    checkedDocIds: [],
    privateDraft: { ...DEFAULT_PRIVATE_DRAFT },
    correctionDrafts: [],
    savedAt: null,
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadLocalWorkspaceState(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { state: createEmptyPersistedState(), error: null, recoveredFromCorruption: false };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createEmptyPersistedState(),
      error: 'Browser storage is unavailable. Notes stay in page memory for this session only.',
      recoveredFromCorruption: false,
    };
  }

  if (!raw) {
    return { state: createEmptyPersistedState(), error: null, recoveredFromCorruption: false };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: createEmptyPersistedState(),
        error: 'Saved data used an outdated format and was cleared for safety.',
        recoveredFromCorruption: true,
      };
    }

    if (parsed.consentToStoreLocally !== true) {
      storage.removeItem(STORAGE_KEY);
      return { state: createEmptyPersistedState(), error: null, recoveredFromCorruption: false };
    }

    const { draft } = sanitizePrivateDraft(parsed.privateDraft);
    const correctionDrafts = Array.isArray(parsed.correctionDrafts)
      ? parsed.correctionDrafts.slice(0, 10).map((item) => sanitizeCorrectionDraft(item).report)
      : [];
    const checkedDocIds = Array.isArray(parsed.checkedDocIds)
      ? parsed.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 50)
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        workflowInput: {
          ...DEFAULT_WORKFLOW_INPUT,
          ...(parsed.workflowInput && typeof parsed.workflowInput === 'object'
            ? parsed.workflowInput
            : {}),
        },
        checkedDocIds,
        privateDraft: draft,
        correctionDrafts,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      },
      error: null,
      recoveredFromCorruption: false,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure when storage is locked.
    }
    return {
      state: createEmptyPersistedState(),
      error: 'Saved local draft was corrupted and has been reset to a clean in-memory session.',
      recoveredFromCorruption: true,
    };
  }
}

export function saveLocalWorkspaceState(nextState, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!nextState || nextState.consentToStoreLocally !== true) {
    return clearLocalWorkspaceState(storage);
  }
  if (!storage) {
    return {
      saved: false,
      error: 'Browser storage is unavailable. Changes stay in page memory only.',
    };
  }

  const sanitizedPrivate = sanitizePrivateDraft(nextState.privateDraft);
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    workflowInput: {
      ...DEFAULT_WORKFLOW_INPUT,
      ...(nextState.workflowInput || {}),
    },
    checkedDocIds: Array.isArray(nextState.checkedDocIds)
      ? Array.from(new Set(nextState.checkedDocIds.filter((id) => typeof id === 'string'))).slice(0, 50)
      : [],
    privateDraft: sanitizedPrivate.draft,
    correctionDrafts: Array.isArray(nextState.correctionDrafts)
      ? nextState.correctionDrafts.slice(0, 10).map((item) => sanitizeCorrectionDraft(item).report)
      : [],
    savedAt: new Date().toISOString(),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return {
      saved: true,
      error: null,
      wasRedacted: sanitizedPrivate.wasRedacted,
      redactedLabels: sanitizedPrivate.redactedLabels,
      savedAt: payload.savedAt,
    };
  } catch {
    return {
      saved: false,
      error: 'Could not save to browser storage (quota exceeded or blocked). Keep an exported copy if needed.',
    };
  }
}

export function clearLocalWorkspaceState(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { cleared: true, error: null };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true, error: null };
  } catch {
    return {
      cleared: false,
      error: 'Unable to clear browser storage automatically. Clear site data in your browser settings.',
    };
  }
}

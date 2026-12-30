/**
 * @file storage.js
 * @description Consent-gated, schema-versioned localStorage adapter for Issue #6913.
 * Zero network transmission; graceful fallback for SSR, SecurityError, QuotaExceededError,
 * corrupt JSON, and schema-version mismatches.
 */

import {
  DEFAULT_WORKFLOW_INPUT,
  MAX_CORRECTION_DRAFTS,
  MAX_NOTES_COUNT,
  STORAGE_KEY,
  createInitialPersistedState,
  validatePersistedPayload,
} from './schema.js';
import { sanitizeCorrectionDraft, sanitizeDistrictLabel, sanitizePrivateNote } from './privacy.js';

function resolveStorage(override) {
  if (override !== undefined) {
    return override;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function hydrateState(raw) {
  const base = createInitialPersistedState();
  const safeInput = {
    ...DEFAULT_WORKFLOW_INPUT,
    ...(raw.workflowInput || {}),
  };
  safeInput.districtLabel = sanitizeDistrictLabel(safeInput.districtLabel || '').text;
  safeInput.hasObjectionOrDispute = Boolean(safeInput.hasObjectionOrDispute);
  safeInput.hasWillOrMinorHeir = Boolean(safeInput.hasWillOrMinorHeir);
  safeInput.hasCertifiedCopy = Boolean(safeInput.hasCertifiedCopy);
  safeInput.isEncumberedOrMortgaged = Boolean(safeInput.isEncumberedOrMortgaged);

  const notes = Array.isArray(raw.privateNotes)
    ? raw.privateNotes
        .slice(0, MAX_NOTES_COUNT)
        .map((n) => sanitizePrivateNote(n).note)
    : [];

  const drafts = Array.isArray(raw.correctionDrafts)
    ? raw.correctionDrafts.slice(0, MAX_CORRECTION_DRAFTS).map((d) => ({
        ...sanitizeCorrectionDraft(d).draft,
        sourceId: typeof d?.sourceId === 'string' ? d.sourceId : '',
      }))
    : [];

  return {
    schemaVersion: base.schemaVersion,
    language: raw.language === 'hi' ? 'hi' : 'en',
    consentToStoreLocally: Boolean(raw.consentToStoreLocally),
    workflowInput: safeInput,
    checkedDocIds: Array.isArray(raw.checkedDocIds)
      ? raw.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 100)
      : [],
    privateNotes: notes,
    correctionDrafts: drafts,
  };
}

export function loadLocalState(storageOverride) {
  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return {
      state: createInitialPersistedState(),
      notice: null,
      recovered: false,
    };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createInitialPersistedState(),
      notice:
        'Browser storage is blocked in this session. Continuing in page memory only — nothing is saved or transmitted.',
      recovered: true,
    };
  }

  if (!rawText) {
    return {
      state: createInitialPersistedState(),
      notice: null,
      recovered: false,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    safeRemove(storage);
    return {
      state: createInitialPersistedState(),
      notice:
        'Saved local data could not be read and was cleared safely. Continuing with a fresh in-memory session.',
      recovered: true,
    };
  }

  const check = validatePersistedPayload(parsed);
  if (!check.valid) {
    safeRemove(storage);
    return {
      state: createInitialPersistedState(),
      notice:
        check.reason === 'schema_mismatch'
          ? 'Saved local data used an older schema version and was reset safely.'
          : 'Saved local data was malformed and was cleared safely. Continuing with a fresh session.',
      recovered: true,
    };
  }

  if (!parsed.consentToStoreLocally) {
    safeRemove(storage);
    return {
      state: createInitialPersistedState(),
      notice: 'Local storage consent was not active; cleared leftover data.',
      recovered: true,
    };
  }

  return {
    state: hydrateState(parsed),
    notice: null,
    recovered: false,
  };
}

export function saveLocalState(state, storageOverride) {
  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return { saved: false, notice: null };
  }
  if (!state?.consentToStoreLocally) {
    safeRemove(storage);
    return { saved: false, notice: null };
  }

  const clean = hydrateState(state);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { saved: true, notice: null };
  } catch (err) {
    const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
    return {
      saved: false,
      notice: isQuota
        ? 'Browser storage quota is full. Changes remain active in page memory only.'
        : 'Browser storage could not be written. Changes remain active in page memory only.',
    };
  }
}

export function clearLocalState(storageOverride) {
  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return false;
  }
  return safeRemove(storage);
}

function safeRemove(storage) {
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

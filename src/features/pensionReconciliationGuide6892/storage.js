/**
 * @file storage.js
 * @description Consent-gated local browser storage for Issue #6892.
 * Defaults strictly to memory-only mode (consentToStoreLocally: false) so nothing
 * is written to localStorage unless the resident explicitly opts in.
 */

import {
  CYCLE_STATUS_IDS,
  DEFAULT_SELECTION,
  DEFAULT_SESSION_STATE,
  isValidMonth,
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateSelection,
} from './schema.js';
import { maskReferenceLast4, redactSensitiveText } from './privacy.js';
import { STATE_PROFILES } from './sources.js';

const VALID_STATE_CODES = STATE_PROFILES.map((profile) => profile.code);

function resolveStorage(adapter) {
  if (adapter) return adapter;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export { DEFAULT_SESSION_STATE };

function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isValidMonth(raw.month)) return null;
  const expected = Number(raw.expectedRupees);
  const received = Number(raw.receivedRupees);
  if (!Number.isFinite(expected) || expected < 0 || !Number.isFinite(received) || received < 0) {
    return null;
  }
  const status = CYCLE_STATUS_IDS.includes(raw.status) ? raw.status : 'missing';
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `cycle-${raw.month}`;
  return {
    id,
    month: raw.month,
    expectedRupees: Math.round(expected * 100) / 100,
    receivedRupees: Math.round(received * 100) / 100,
    status,
    referenceHint: maskReferenceLast4(raw.referenceHint || ''),
    isSynthetic: raw.isSynthetic === true,
    isPublicView: false,
  };
}

export function sanitizeStateForSave(rawState) {
  const input = rawState && typeof rawState === 'object' ? rawState : {};
  const entries = Array.isArray(input.entries)
    ? input.entries.map(sanitizeEntry).filter(Boolean).slice(0, 60)
    : [];
  const checkedDocIds = Array.isArray(input.checkedDocIds)
    ? [...new Set(input.checkedDocIds.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.slice(0, 64)))]
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: input.consentToStoreLocally === true,
    selection: validateSelection(input.selection || DEFAULT_SELECTION, VALID_STATE_CODES),
    entries,
    checkedDocIds,
    privateNotes: redactSensitiveText(typeof input.privateNotes === 'string' ? input.privateNotes : '', 600),
    isPublicView: false,
  };
}

export function loadStoredState(storageAdapter) {
  const store = resolveStorage(storageAdapter);
  if (!store) {
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: '',
    };
  }

  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Browser storage is unavailable. Continuing in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      try {
        store.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failures in restricted browsing modes.
      }
      return {
        state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
        warning: 'Saved local data used an outdated schema and was reset to memory-only mode.',
      };
    }

    if (parsed.consentToStoreLocally !== true) {
      return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
    }

    return {
      state: sanitizeStateForSave({ ...parsed, consentToStoreLocally: true }),
      warning: '',
    };
  } catch {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failures in restricted browsing modes.
    }
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Saved local data was corrupted and cleared. Continuing in memory-only mode.',
    };
  }
}

export function saveStoredState(nextState, storageAdapter) {
  const clean = sanitizeStateForSave(nextState);
  if (!clean.consentToStoreLocally) {
    return { saved: false, error: '' };
  }

  const store = resolveStorage(storageAdapter);
  if (!store) {
    return {
      saved: false,
      error: 'Browser storage is unavailable. Changes stay in memory until this tab closes.',
    };
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { saved: true, error: '' };
  } catch {
    return {
      saved: false,
      error: 'Could not save to browser storage (quota or privacy restriction). Continuing in memory-only mode.',
    };
  }
}

export function clearStoredState(storageAdapter) {
  const store = resolveStorage(storageAdapter);
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsing modes.
  }
}

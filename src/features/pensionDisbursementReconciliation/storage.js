/**
 * @file storage.js
 * @description Consent-gated, PII-scrubbed localStorage adapter for Issue #6872.
 *
 * Privacy defaults:
 * - consentToStoreLocally defaults to false (session stays in memory only).
 * - Writes occur ONLY after explicit user opt-in.
 * - Corrupted JSON, wrong schemaVersion, SSR, or quota errors recover safely.
 */

import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';
import { maskReference, redactSensitiveText } from './privacy.js';

export const DEFAULT_SESSION_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  consentToStoreLocally: false,
  selection: Object.freeze({
    pensionTrack: 'social_nsap',
    jurisdictionId: 'maharashtra',
    settingType: 'urban',
    socialSubtype: 'old_age',
    scenario: 'missing_monthly',
  }),
  entries: Object.freeze([]),
  checkedDocIds: Object.freeze([]),
  privateNotes: '',
  isPublicView: false,
  officiallyConfirmed: false,
  submittedToGovernment: false,
});

function resolveStorage(customStorage) {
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

function sanitizeEntries(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((item) => item && typeof item === 'object')
    .slice(0, 60)
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.slice(0, 64) : `entry-${idx}`,
      month: typeof item.month === 'string' ? item.month.slice(0, 7) : '',
      expectedAmount: Number.isFinite(Number(item.expectedAmount)) ? Math.max(0, Number(item.expectedAmount)) : 0,
      creditedAmount: Number.isFinite(Number(item.creditedAmount)) ? Math.max(0, Number(item.creditedAmount)) : 0,
      status: typeof item.status === 'string' ? item.status : 'missing',
      referenceHint: maskReference(item.referenceHint || ''),
      note: redactSensitiveText(item.note || '').slice(0, 280),
    }));
}

export function sanitizeStateForSave(rawState) {
  const selection = rawState?.selection || {};
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: rawState?.consentToStoreLocally === true,
    selection: {
      pensionTrack: selection.pensionTrack || DEFAULT_SESSION_STATE.selection.pensionTrack,
      jurisdictionId: selection.jurisdictionId || DEFAULT_SESSION_STATE.selection.jurisdictionId,
      settingType: selection.settingType || DEFAULT_SESSION_STATE.selection.settingType,
      socialSubtype: selection.socialSubtype || DEFAULT_SESSION_STATE.selection.socialSubtype,
      scenario: selection.scenario || DEFAULT_SESSION_STATE.selection.scenario,
    },
    entries: sanitizeEntries(rawState?.entries),
    checkedDocIds: Array.isArray(rawState?.checkedDocIds)
      ? [...new Set(rawState.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 40))]
      : [],
    privateNotes: redactSensitiveText(rawState?.privateNotes || '').slice(0, 1000),
    isPublicView: false,
    officiallyConfirmed: false,
    submittedToGovernment: false,
  };
}

/**
 * Loads consent-gated local state safely.
 * Returns `{ state, warning }`.
 */
export function loadStoredState(customStorage) {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Browser storage could not be read; continuing in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Saved local data was corrupted and ignored. Continuing in memory-only mode.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Saved local data used an older format and was not loaded.',
    };
  }

  if (parsed.consentToStoreLocally !== true) {
    return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
  }

  return { state: sanitizeStateForSave(parsed), warning: '' };
}

/**
 * Persists state ONLY if `consentToStoreLocally === true`; otherwise removes any stored copy.
 * Returns `{ saved, error }`.
 */
export function saveStoredState(state, customStorage) {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { saved: false, error: 'Browser storage is unavailable; keeping changes in memory only.' };
  }

  if (state?.consentToStoreLocally !== true) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { saved: false, error: '' };
    } catch {
      return { saved: false, error: 'Could not clear prior local storage entry.' };
    }
  }

  try {
    const clean = sanitizeStateForSave(state);
    storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { saved: true, error: '' };
  } catch {
    return {
      saved: false,
      error: 'Browser storage quota reached or blocked; changes remain in memory only.',
    };
  }
}

/**
 * Immediately clears stored local data.
 */
export function clearStoredState(customStorage) {
  const storage = resolveStorage(customStorage);
  if (!storage) return true;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

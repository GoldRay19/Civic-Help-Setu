/**
 * @file storage.js
 * @description Opt-in localStorage persistence for Issue #8060.
 *
 * Privacy-by-default guarantee:
 * - Zero writes occur unless `consent === true`.
 * - When opted in, all payloads are stripped of disallowed/prototype-polluting
 *   keys and passed through `redactDraftObject()` so raw sensitive identifiers
 *   never reach `localStorage`.
 * - Recovers cleanly from corrupt JSON, blocked storage, or SSR environments.
 */

import { hasUnsafeObjectKeys, redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_compensation_appeal_organiser_v1';
export const STORAGE_SCHEMA_VERSION = 1;

let memoryFallback = null;

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Loads an opted-in draft if present, or returns null when absent/corrupt.
 * Never writes to localStorage.
 */
export function loadDraft() {
  const storage = getStorage();
  let raw;
  if (storage) {
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  } else {
    raw = memoryFallback;
  }

  if (!raw || typeof raw !== 'string') return null;
  if (hasUnsafeObjectKeys(raw)) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) return null;
    if (parsed.consent !== true) return null;
    const sanitized = redactDraftObject(parsed);
    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consent: true,
      schemeId: typeof sanitized.schemeId === 'string' ? sanitized.schemeId : 'sdrf_ndrf_ex_gratia',
      stateId: typeof sanitized.stateId === 'string' ? sanitized.stateId : 'all_india',
      issueId: typeof sanitized.issueId === 'string' ? sanitized.issueId : 'delayed',
      hasReference: Boolean(sanitized.hasReference),
      checkedIds: Array.isArray(sanitized.checkedIds)
        ? sanitized.checkedIds.filter((id) => typeof id === 'string').slice(0, 50)
        : [],
      references: Array.isArray(sanitized.references)
        ? sanitized.references.slice(0, 20)
        : [],
      deadlineInputs: isPlainObject(sanitized.deadlineInputs)
        ? {
            eventDate: String(sanitized.deadlineInputs.eventDate || ''),
            applicationDate: String(sanitized.deadlineInputs.applicationDate || ''),
            decisionDate: String(sanitized.deadlineInputs.decisionDate || ''),
            appealFiledDate: String(sanitized.deadlineInputs.appealFiledDate || ''),
            statedWindowDays: String(sanitized.deadlineInputs.statedWindowDays || ''),
          }
        : {
            eventDate: '',
            applicationDate: '',
            decisionDate: '',
            appealFiledDate: '',
            statedWindowDays: '',
          },
      savedAt: typeof sanitized.savedAt === 'string' ? sanitized.savedAt : '',
    };
  } catch {
    return null;
  }
}

/**
 * Persists a redacted draft ONLY when `consent === true`.
 * If `consent !== true`, clears any previously stored draft and returns `{ saved: false }`.
 */
export function saveDraft(draft, { consent = false } = {}) {
  if (consent !== true) {
    clearDraft();
    return { saved: false, reason: 'consent_off', storageMode: 'none' };
  }

  const sanitized = redactDraftObject({
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consent: true,
    schemeId: draft?.schemeId || 'sdrf_ndrf_ex_gratia',
    stateId: draft?.stateId || 'all_india',
    issueId: draft?.issueId || 'delayed',
    hasReference: Boolean(draft?.hasReference),
    checkedIds: Array.isArray(draft?.checkedIds) ? draft.checkedIds.slice(0, 50) : [],
    references: Array.isArray(draft?.references) ? draft.references.slice(0, 20) : [],
    deadlineInputs: draft?.deadlineInputs || {},
    savedAt: new Date().toISOString().slice(0, 10),
  });

  const serialized = JSON.stringify(sanitized);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'localStorage', payload: sanitized };
    } catch {
      memoryFallback = serialized;
      return { saved: true, storageMode: 'memory', payload: sanitized };
    }
  }

  memoryFallback = serialized;
  return { saved: true, storageMode: 'memory', payload: sanitized };
}

/**
 * Removes any persisted draft from both localStorage and memory fallback.
 */
export function clearDraft() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage denial during cleanup.
  }
}

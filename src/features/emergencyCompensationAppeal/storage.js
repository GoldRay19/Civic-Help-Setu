/**
 * @file storage.js
 * @description Opt-in localStorage persistence for Issue #8060.
 *
 * Privacy-by-default invariants:
 * - Zero writes happen unless `consent === true`.
 * - Persisted payloads pass through `redactDraftObject()` so disallowed keys
 *   and raw sensitive identifiers never enter browser storage.
 * - Corrupt JSON, prototype-polluting keys, blocked storage, or SSR contexts
 *   recover cleanly without throwing.
 */

import { hasUnsafeObjectKeys, redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_compensation_appeal_v1';
export const STORAGE_SCHEMA_VERSION = 1;

let memoryFallback = null;

function getBrowserStorage() {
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
 * Loads an opted-in draft if valid; never writes to storage.
 */
export function loadDraft() {
  const storage = getBrowserStorage();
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
  if (hasUnsafeObjectKeys(raw)) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) return null;
    if (parsed.consent !== true) return null;
    const clean = redactDraftObject(parsed);
    const dates = isPlainObject(clean.deadlineInputs) ? clean.deadlineInputs : {};
    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consent: true,
      schemeId: typeof clean.schemeId === 'string' ? clean.schemeId : 'sdrf_ndrf_relief',
      stateId: typeof clean.stateId === 'string' ? clean.stateId : 'all_india',
      issueId: typeof clean.issueId === 'string' ? clean.issueId : 'delayed',
      missingReference: Boolean(clean.missingReference),
      checkedIds: Array.isArray(clean.checkedIds)
        ? clean.checkedIds.filter((id) => typeof id === 'string').slice(0, 50)
        : [],
      references: Array.isArray(clean.references) ? clean.references.slice(0, 20) : [],
      deadlineInputs: {
        applicationDate: String(dates.applicationDate || ''),
        decisionDate: String(dates.decisionDate || ''),
        appealFiledDate: String(dates.appealFiledDate || ''),
        statedWindowDays: String(dates.statedWindowDays || ''),
      },
      savedAt: typeof clean.savedAt === 'string' ? clean.savedAt : '',
    };
  } catch {
    return null;
  }
}

/**
 * Saves a redacted draft ONLY when `consent === true`.
 * Passing `consent !== true` clears any previously stored draft.
 */
export function saveDraft(draft, { consent = false } = {}) {
  if (consent !== true) {
    clearDraft();
    return { saved: false, reason: 'consent_off', storageMode: 'none' };
  }

  const sanitized = redactDraftObject({
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consent: true,
    schemeId: draft?.schemeId || 'sdrf_ndrf_relief',
    stateId: draft?.stateId || 'all_india',
    issueId: draft?.issueId || 'delayed',
    missingReference: Boolean(draft?.missingReference),
    checkedIds: Array.isArray(draft?.checkedIds) ? draft.checkedIds.slice(0, 50) : [],
    references: Array.isArray(draft?.references) ? draft.references.slice(0, 20) : [],
    deadlineInputs: draft?.deadlineInputs || {},
    savedAt: new Date().toISOString().slice(0, 10),
  });

  const serialized = JSON.stringify(sanitized);
  const storage = getBrowserStorage();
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
 * Removes any persisted draft from localStorage and in-memory fallback.
 */
export function clearDraft() {
  memoryFallback = null;
  const storage = getBrowserStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage denial while clearing.
  }
}

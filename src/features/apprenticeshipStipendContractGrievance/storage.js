/**
 * @file storage.js
 * @description Consent-gated, browser-only persistence layer for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 *
 * Privacy guarantees:
 * - Writes ZERO data to localStorage unless explicit consent is enabled.
 * - Strips disallowed keys and redacts free-text notes before saving.
 * - Falls back safely to in-memory storage when localStorage is unavailable or throws.
 * - Clears persisted state immediately on one-click clear or consent withdrawal.
 */

import { redactSensitiveText, stripDisallowedKeys } from './privacy.js';
import { validateGuideState } from './schema.js';

export const STORAGE_KEY = 'chs_apprenticeship_stipend_grievance_v1';
export const STORAGE_SCHEMA_VERSION = '1.0.0';

let memoryStore = null;

function getSafeLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
      return null;
    }
    return ls;
  } catch {
    return null;
  }
}

/**
 * Keeps only allowlisted workflow fields and redacts free-text notes.
 */
export function sanitizeSnapshot(raw = {}) {
  const stripped = stripDisallowedKeys(raw);
  const { normalized } = validateGuideState(stripped);
  const checkedDocIds = Array.isArray(stripped?.checkedDocIds)
    ? stripped.checkedDocIds.filter((id) => typeof id === 'string').map((id) => id.slice(0, 60)).slice(0, 25)
    : [];
  const completedStageIds = Array.isArray(stripped?.completedStageIds)
    ? stripped.completedStageIds.filter((id) => typeof id === 'string').map((id) => id.slice(0, 60)).slice(0, 15)
    : [];
  const notes = typeof stripped?.notes === 'string'
    ? redactSensitiveText(stripped.notes, { max: 800 })
    : '';

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    ...normalized,
    checkedDocIds,
    completedStageIds,
    notes,
  };
}

/**
 * Saves workflow snapshot ONLY when explicit consent is true.
 */
export function saveGuideState(rawState, { consent = false } = {}) {
  if (!consent) {
    return { saved: false, backend: 'none', reason: 'consent_required' };
  }
  const snapshot = sanitizeSnapshot(rawState);
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      memoryStore = snapshot;
      return { saved: true, backend: 'localStorage', snapshot };
    } catch {
      memoryStore = snapshot;
      return { saved: true, backend: 'memory', reason: 'localStorage_unavailable', snapshot };
    }
  }
  memoryStore = snapshot;
  return { saved: true, backend: 'memory', reason: 'localStorage_unavailable', snapshot };
}

/**
 * Loads previously saved workflow snapshot ONLY when explicit consent is true.
 */
export function loadGuideState({ consent = false } = {}) {
  if (!consent) return null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return sanitizeSnapshot(parsed);
      }
    } catch {
      // Fall back to in-memory snapshot if stored JSON is corrupted or blocked.
    }
  }
  return memoryStore ? sanitizeSnapshot(memoryStore) : null;
}

/**
 * Immediately wipes both localStorage and in-memory state.
 */
export function clearGuideState() {
  memoryStore = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors during clear.
    }
  }
  return { cleared: true };
}

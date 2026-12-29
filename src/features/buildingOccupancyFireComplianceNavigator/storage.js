/**
 * Consent-aware offline persistence for Building Occupancy and Fire Compliance
 * Public-Record Navigator (#7486).
 *
 * - Redacts sensitive text and strips upload-like keys before persisting.
 * - Supports Session-Only Privacy Mode (keeps state strictly in memory and clears
 *   localStorage immediately).
 * - Reports corrupted/incompatible stored data honestly so the UI can render an
 *   accessible ErrorState with one-click recovery.
 */

import { redactBuildingComplianceText, stripUploadKeys } from './privacy.js';
import { SCHEMA_VERSION, validatePersistedWorkspace } from './schema.js';

export const STORAGE_KEY = 'chs_building_occupancy_fire_navigator_v1';

let memoryFallback = null;

function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeWorkspacePayload(payload) {
  const withoutUploads = stripUploadKeys(payload);
  const localNotes = Array.isArray(withoutUploads.localNotes)
    ? withoutUploads.localNotes.map((note) => ({
        ...note,
        buildingLabel: redactBuildingComplianceText(note.buildingLabel, { max: 100, multiline: false }),
        observationText: redactBuildingComplianceText(note.observationText, { max: 1200 }),
      }))
    : [];
  const auditHistory = Array.isArray(withoutUploads.auditHistory)
    ? withoutUploads.auditHistory.map((evt) => ({
        ...evt,
        summary: redactBuildingComplianceText(evt.summary, { max: 320, multiline: false }),
      }))
    : [];
  const conflictReviews = {};
  if (withoutUploads.conflictReviews && typeof withoutUploads.conflictReviews === 'object') {
    for (const [id, entry] of Object.entries(withoutUploads.conflictReviews)) {
      if (!entry || typeof entry !== 'object') continue;
      conflictReviews[id] = {
        ...entry,
        note: redactBuildingComplianceText(entry.note, { max: 600 }),
        reviewerLabel: redactBuildingComplianceText(entry.reviewerLabel || 'local_reviewer', { max: 60, multiline: false }),
      };
    }
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: withoutUploads.savedAt || null,
    inputs: withoutUploads.inputs,
    recordStatuses: withoutUploads.recordStatuses || {},
    checkedIds: Array.isArray(withoutUploads.checkedIds) ? withoutUploads.checkedIds.filter((x) => typeof x === 'string') : [],
    conflictReviews,
    localNotes,
    auditHistory,
  };
}

export function loadWorkspaceState() {
  const storage = getSafeLocalStorage();
  if (!storage) {
    if (!memoryFallback) return { state: null, error: null, usedFallback: true };
    const check = validatePersistedWorkspace(memoryFallback);
    return check.valid
      ? { state: memoryFallback, error: null, usedFallback: true }
      : { state: null, error: check.reason, usedFallback: true };
  }

  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) return { state: null, error: null, usedFallback: false };
    const parsed = JSON.parse(rawText);
    const check = validatePersistedWorkspace(parsed);
    if (!check.valid) {
      return { state: null, error: `Stored draft could not be loaded: ${check.reason}`, usedFallback: false };
    }
    return { state: sanitizeWorkspacePayload(parsed), error: null, usedFallback: false };
  } catch (err) {
    return {
      state: null,
      error: `Stored draft could not be parsed (${err instanceof Error ? err.message : 'invalid JSON'}). You can reset local data safely.`,
      usedFallback: false,
    };
  }
}

export function saveWorkspaceState(payload, { sessionOnly = false } = {}) {
  const sanitized = sanitizeWorkspacePayload({
    ...payload,
    savedAt: new Date().toISOString(),
  });
  if (sessionOnly) {
    memoryFallback = sanitized;
    const storage = getSafeLocalStorage();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage denial errors in session-only mode.
      }
    }
    return { ok: true, mode: 'session_only', error: null };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    memoryFallback = sanitized;
    return { ok: true, mode: 'memory_fallback', error: null };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    memoryFallback = sanitized;
    return { ok: true, mode: 'local_storage', error: null };
  } catch (err) {
    memoryFallback = sanitized;
    return {
      ok: false,
      mode: 'memory_fallback',
      error: `Could not persist to browser storage (${err instanceof Error ? err.message : 'quota exceeded'}). Keeping draft in memory for this session.`,
    };
  }
}

export function purgeWorkspaceState() {
  memoryFallback = null;
  const storage = getSafeLocalStorage();
  if (!storage) return { ok: true };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

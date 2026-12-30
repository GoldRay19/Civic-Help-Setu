/**
 * Offline-first localStorage persistence for the Public Fire NOC Application,
 * Renewal and Building Compliance Evidence Planner (#6456).
 *
 * Guarantees:
 *   - Redacts sensitive text and strips binary/file-upload keys before saving.
 *   - Session-only privacy mode clears any browser-stored copy and stops writing.
 *   - Corrupted or incompatible payloads return a structured recovery error.
 */

import { redactFirePlannerText, stripUploadKeys } from './privacy.js';
import { SCHEMA_VERSION, validatePersistedState } from './schema.js';

export const STORAGE_KEY = 'chs_public_fire_noc_evidence_planner_v1';

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPlannerState() {
  const storage = getStorage();
  if (!storage) return { state: null, error: null };
  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: null,
      error: 'Browser local storage is blocked or unavailable. Continuing in memory only.',
    };
  }
  if (!rawText) return { state: null, error: null };

  try {
    const parsed = JSON.parse(rawText);
    const cleaned = stripUploadKeys(parsed);
    const check = validatePersistedState(cleaned);
    if (!check.valid) {
      return {
        state: null,
        error: `Saved workspace data could not be loaded: ${check.reason}`,
      };
    }
    return { state: cleaned, error: null };
  } catch {
    return {
      state: null,
      error: 'Saved workspace data appears corrupted (invalid JSON). Reset it to start fresh.',
    };
  }
}

export function savePlannerState(state, { sessionOnly = false } = {}) {
  const storage = getStorage();
  if (!storage) return { ok: true, skipped: true, error: null };
  if (sessionOnly) {
    purgePlannerState();
    return { ok: true, skipped: true, error: null };
  }

  try {
    const stripped = stripUploadKeys({
      schemaVersion: SCHEMA_VERSION,
      inputs: state.inputs,
      evidenceStatus: state.evidenceStatus || {},
      rectificationItems: Array.isArray(state.rectificationItems)
        ? state.rectificationItems.map((item) => ({
            ...item,
            memoPoint: redactFirePlannerText(item.memoPoint || '', {
              max: 60,
              multiline: false,
            }),
            deficiencyTitle: redactFirePlannerText(item.deficiencyTitle || '', {
              max: 140,
              multiline: false,
            }),
            actionPlan: redactFirePlannerText(item.actionPlan || '', {
              max: 600,
              multiline: true,
            }),
          }))
        : [],
      localNotes: Array.isArray(state.localNotes)
        ? state.localNotes.map((note) => ({
            ...note,
            buildingLabel: redactFirePlannerText(note.buildingLabel || '', {
              max: 100,
              multiline: false,
            }),
            noteText: redactFirePlannerText(note.noteText || '', {
              max: 1000,
              multiline: true,
            }),
          }))
        : [],
    });
    storage.setItem(STORAGE_KEY, JSON.stringify(stripped));
    return { ok: true, skipped: false, error: null };
  } catch {
    return {
      ok: false,
      skipped: false,
      error: 'Could not persist changes to browser storage (quota exceeded or restricted).',
    };
  }
}

export function purgePlannerState() {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}

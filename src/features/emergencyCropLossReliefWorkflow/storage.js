/**
 * @file storage.js
 * @description Memory-only by default storage helper for Issue #8097.
 * Only saves strictly allowlisted non-sensitive fields (`schemaVersion`,
 * `consentToStoreLocally`, `guideInput`, `checkedEvidenceIds`) when the user
 * explicitly enables local opt-in consent. Never saves notes, URLs, or reference IDs.
 */

import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  createDefaultGuideInput,
  validateGuideInput,
} from './schema.js';
import { EVIDENCE_CHECKLIST } from './sources.js';

const VALID_EVIDENCE_IDS = new Set(EVIDENCE_CHECKLIST.map((item) => item.id));

export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    guideInput: createDefaultGuideInput(),
    checkedEvidenceIds: [],
  };
}

function getLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeCheckedIds(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_EVIDENCE_IDS.has(item)) {
      seen.add(item);
    }
  }
  return [...seen];
}

export function loadPersistedState() {
  const fallback = createDefaultPersistedState();
  const storage = getLocalStorage();
  if (!storage) {
    return {
      state: fallback,
      storageAvailable: false,
      notice: 'Browser local storage is unavailable; running in memory-only mode.',
    };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: fallback,
      storageAvailable: false,
      notice: 'Browser blocked local storage access; running in memory-only mode.',
    };
  }

  if (!rawText) {
    return { state: fallback, storageAvailable: true, notice: null };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: fallback,
        storageAvailable: true,
        notice: 'Saved draft version did not match; reset to clean memory-only defaults.',
      };
    }

    if (parsed.consentToStoreLocally !== true) {
      storage.removeItem(STORAGE_KEY);
      return { state: fallback, storageAvailable: true, notice: null };
    }

    const validated = validateGuideInput(parsed.guideInput || {});
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        guideInput: validated.input,
        checkedEvidenceIds: sanitizeCheckedIds(parsed.checkedEvidenceIds),
      },
      storageAvailable: true,
      notice: null,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore secondary cleanup error in locked-down environments.
    }
    return {
      state: fallback,
      storageAvailable: true,
      notice: 'Corrupted local data was cleared; restarted cleanly in memory-only mode.',
    };
  }
}

export function savePersistedState(state) {
  const storage = getLocalStorage();
  if (!state || state.consentToStoreLocally !== true) {
    return clearPersistedState();
  }
  if (!storage) {
    return {
      saved: false,
      notice: 'Local storage is unavailable; changes remain in memory only for this session.',
    };
  }

  const validated = validateGuideInput(state.guideInput || {});
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    guideInput: validated.input,
    checkedEvidenceIds: sanitizeCheckedIds(state.checkedEvidenceIds),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, notice: null };
  } catch {
    return {
      saved: false,
      notice:
        'Could not save locally (storage quota exceeded or blocked). Continuing in memory-only mode.',
    };
  }
}

export function clearPersistedState() {
  const storage = getLocalStorage();
  if (!storage) {
    return { saved: false, notice: null };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { saved: false, notice: null };
  } catch {
    return {
      saved: false,
      notice: 'Could not remove saved storage entry in this browser environment.',
    };
  }
}

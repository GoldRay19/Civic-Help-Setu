/**
 * Safe draft and explorer-state persistence (#6109).
 * Supports SSR and restricted storage environments by falling back cleanly to memory.
 * Rejects corrupt JSON and forbidden sensitive keys on draft recovery.
 */

import { findForbiddenKeys, sanitizeForLogOrExport } from './privacy.js';

export const EXPLORER_STORAGE_KEY = 'chs_road_excavation_utility_explorer_v1';
export const DRAFT_STORAGE_KEY = 'chs_road_excavation_citizen_draft_v1';
export const DRAFT_SCHEMA_VERSION = 1;

const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${EXPLORER_STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export const EMPTY_CITIZEN_DRAFT = Object.freeze({
  version: DRAFT_SCHEMA_VERSION,
  savedAt: '',
  step: 0,
  selectedTier: 'municipal',
  roadOwnerConfirmed: 'unknown',
  permitReference: '',
  corridorLabel: '',
  utilitySeen: 'unspecified',
  observationDate: '',
  workStage: 'unknown',
  barrierCondition: 'unknown',
  surfaceCondition: 'unknown',
  evidenceChecked: [],
  userNotes: '',
  chronology: [],
});

export function loadCitizenDraft() {
  const storage = getStorage();
  try {
    const raw = storage ? storage.getItem(DRAFT_STORAGE_KEY) : memoryStore.get(DRAFT_STORAGE_KEY);
    if (!raw) return { draft: { ...EMPTY_CITIZEN_DRAFT }, recovered: false, warning: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== DRAFT_SCHEMA_VERSION) {
      return {
        draft: { ...EMPTY_CITIZEN_DRAFT },
        recovered: false,
        warning: 'Saved draft used an older or invalid format and was reset.',
      };
    }
    if (findForbiddenKeys(parsed).length > 0) {
      return {
        draft: { ...EMPTY_CITIZEN_DRAFT },
        recovered: false,
        warning: 'Saved draft contained restricted fields and was cleared for safety.',
      };
    }
    const sanitized = sanitizeForLogOrExport(parsed);
    return {
      draft: {
        ...EMPTY_CITIZEN_DRAFT,
        ...sanitized,
        step: Number.isInteger(sanitized.step) && sanitized.step >= 0 && sanitized.step <= 4 ? sanitized.step : 0,
        evidenceChecked: Array.isArray(sanitized.evidenceChecked) ? sanitized.evidenceChecked : [],
        chronology: Array.isArray(sanitized.chronology) ? sanitized.chronology : [],
      },
      recovered: Boolean(sanitized.savedAt || sanitized.corridorLabel || sanitized.userNotes || (sanitized.chronology || []).length),
      warning: '',
    };
  } catch {
    return {
      draft: { ...EMPTY_CITIZEN_DRAFT },
      recovered: false,
      warning: 'Could not read saved draft (corrupt JSON). Starting a fresh local draft.',
    };
  }
}

export function saveCitizenDraft(draft) {
  const clean = {
    ...EMPTY_CITIZEN_DRAFT,
    ...sanitizeForLogOrExport(draft),
    version: DRAFT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  };
  const payload = JSON.stringify(clean);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(DRAFT_STORAGE_KEY, payload);
      return true;
    } catch {
      memoryStore.set(DRAFT_STORAGE_KEY, payload);
      return false;
    }
  }
  memoryStore.set(DRAFT_STORAGE_KEY, payload);
  return true;
}

export function clearCitizenDraft() {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore unavailable storage
    }
  }
  memoryStore.delete(DRAFT_STORAGE_KEY);
}

export function loadExplorerPreferences(fallback = { lowBandwidth: false, locale: 'en' }) {
  const storage = getStorage();
  try {
    const raw = storage ? storage.getItem(EXPLORER_STORAGE_KEY) : memoryStore.get(EXPLORER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      lowBandwidth: typeof parsed?.lowBandwidth === 'boolean' ? parsed.lowBandwidth : fallback.lowBandwidth,
      locale: parsed?.locale === 'hi' ? 'hi' : 'en',
    };
  } catch {
    return fallback;
  }
}

export function saveExplorerPreferences(prefs) {
  const payload = JSON.stringify({
    lowBandwidth: Boolean(prefs?.lowBandwidth),
    locale: prefs?.locale === 'hi' ? 'hi' : 'en',
  });
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(EXPLORER_STORAGE_KEY, payload);
      return true;
    } catch {
      memoryStore.set(EXPLORER_STORAGE_KEY, payload);
      return false;
    }
  }
  memoryStore.set(EXPLORER_STORAGE_KEY, payload);
  return true;
}

export function clearAllExplorerStorage() {
  clearCitizenDraft();
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(EXPLORER_STORAGE_KEY);
    } catch {
      // ignore unavailable storage
    }
  }
  memoryStore.delete(EXPLORER_STORAGE_KEY);
}

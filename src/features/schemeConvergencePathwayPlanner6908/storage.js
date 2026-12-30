/**
 * @file storage.js
 * @description Memory-only-by-default local preference persistence for Issue #6908.
 * Only strictly allowlisted non-sensitive enum/boolean/ID fields are persisted, and
 * ONLY after explicit user opt-in (`consentToStoreLocally === true`).
 * Free-text notes, reminder hints, observed dates, and correction drafts are NEVER saved.
 */

import {
  APPLICANT_PROFILES,
  DEFAULT_PATHWAY_INPUT,
  LOCAL_BODY_TYPES,
  SCHEMA_VERSION,
  SITUATION_MODES,
  STATE_OPTIONS,
  STORAGE_KEY,
} from './schema.js';
import { DOCUMENT_CATALOG, SCHEME_CATALOG } from './sources.js';

const VALID_STATE_CODES = new Set(STATE_OPTIONS.map((s) => s.code));
const VALID_LOCAL_BODY_TYPES = new Set(LOCAL_BODY_TYPES.map((t) => t.id));
const VALID_PROFILES = new Set(APPLICANT_PROFILES.map((p) => p.id));
const VALID_SITUATIONS = new Set(SITUATION_MODES.map((m) => m.id));
const VALID_SCHEME_IDS = new Set(SCHEME_CATALOG.map((s) => s.id));
const VALID_DOC_IDS = new Set(Object.keys(DOCUMENT_CATALOG));

function resolveStorage(adapter) {
  if (adapter !== undefined) return adapter;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Picks strictly allowlisted non-sensitive preference keys.
 * @param {object} raw
 * @returns {object}
 */
export function pickPersistableState(raw = {}) {
  const input = raw.pathwayInput || {};
  const safeSelectedSchemes = Array.isArray(input.selectedSchemeIds)
    ? Array.from(
        new Set(input.selectedSchemeIds.filter((id) => typeof id === 'string' && VALID_SCHEME_IDS.has(id)))
      )
    : [...DEFAULT_PATHWAY_INPUT.selectedSchemeIds];

  const safeCheckedDocs = Array.isArray(raw.checkedDocIds)
    ? Array.from(new Set(raw.checkedDocIds.filter((id) => typeof id === 'string' && VALID_DOC_IDS.has(id))))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: Boolean(raw.consentToStoreLocally),
    pathwayInput: {
      stateCode: VALID_STATE_CODES.has(input.stateCode)
        ? input.stateCode
        : DEFAULT_PATHWAY_INPUT.stateCode,
      localBodyType: VALID_LOCAL_BODY_TYPES.has(input.localBodyType)
        ? input.localBodyType
        : DEFAULT_PATHWAY_INPUT.localBodyType,
      applicantProfile: VALID_PROFILES.has(input.applicantProfile)
        ? input.applicantProfile
        : DEFAULT_PATHWAY_INPUT.applicantProfile,
      situationMode: VALID_SITUATIONS.has(input.situationMode)
        ? input.situationMode
        : DEFAULT_PATHWAY_INPUT.situationMode,
      selectedSchemeIds: safeSelectedSchemes,
      hasConflictNotice: Boolean(input.hasConflictNotice),
      isOfflineVerifiedPending: Boolean(input.isOfflineVerifiedPending),
    },
    checkedDocIds: safeCheckedDocs,
  };
}

function defaultState(storageNotice = '') {
  return {
    consentToStoreLocally: false,
    pathwayInput: {
      ...DEFAULT_PATHWAY_INPUT,
      selectedSchemeIds: [...DEFAULT_PATHWAY_INPUT.selectedSchemeIds],
    },
    checkedDocIds: [],
    storageNotice,
  };
}

/**
 * Loads non-sensitive preferences if previously opted-in; gracefully falls back to
 * memory-only defaults if storage is unavailable, blocked, corrupted, or outdated.
 */
export function loadLocalPreferences(adapter) {
  const storage = resolveStorage(adapter);
  if (!storage) {
    return defaultState('Browser storage unavailable — using memory-only mode.');
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return defaultState('Browser storage blocked — using memory-only mode.');
  }

  if (!rawText) {
    return defaultState('');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors in restricted browser contexts.
    }
    return defaultState('Saved local preferences were corrupted and reset to memory-only defaults.');
  }

  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
    return defaultState('Saved preferences used an older format and were reset safely.');
  }

  if (parsed.consentToStoreLocally !== true) {
    return defaultState('');
  }

  const safe = pickPersistableState(parsed);
  return {
    ...safe,
    storageNotice: 'Non-sensitive selections loaded from this browser only.',
  };
}

/**
 * Saves strictly allowlisted non-sensitive preferences when opted-in, or deletes
 * stored data immediately when consent is false.
 */
export function saveLocalPreferences(state, adapter) {
  const storage = resolveStorage(adapter);
  if (!state?.consentToStoreLocally) {
    return clearLocalPreferences(adapter);
  }
  if (!storage) {
    return {
      ok: false,
      notice: 'Local storage unavailable — preferences remain in memory for this session only.',
    };
  }
  const payload = pickPersistableState(state);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return {
      ok: true,
      notice: 'Non-sensitive selections saved locally in this browser (no notes or IDs stored).',
    };
  } catch {
    return {
      ok: false,
      notice: 'Could not save locally (storage full or blocked) — continuing in memory-only mode.',
    };
  }
}

/**
 * Deletes persisted preferences immediately.
 */
export function clearLocalPreferences(adapter) {
  const storage = resolveStorage(adapter);
  if (!storage) {
    return { ok: true, notice: 'Session cleared (memory-only mode).' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, notice: 'All locally saved preferences deleted from this browser.' };
  } catch {
    return { ok: false, notice: 'Could not access browser storage to clear saved items.' };
  }
}

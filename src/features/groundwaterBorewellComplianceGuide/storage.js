/**
 * @file storage.js
 * @description Opt-in, local-only, schema-validated persistence for Issue #6896.
 *
 * Privacy defaults:
 * - Zero network calls; never uploads or publishes user notes or correction drafts.
 * - Disabled by default (React memory only) until the user explicitly opts in to saving locally.
 * - Sanitizes every field on BOTH read and write using privacy/schema guards so poisoned or
 *   corrupted localStorage entries cannot retain sensitive identifiers or unsafe values.
 * - Falls back silently to in-memory mode when localStorage is unavailable or throws.
 */

import { CATALOG_METADATA } from './catalog.js';
import { getAllChecklistItemIds, getAllProcessStageIds } from './engine.js';
import { detectSensitiveData, validateCaseLabel, validatePrivateNote } from './privacy.js';
import {
  DEFAULT_DRAFT_STATE,
  SCHEMA_VERSION,
  validateDraftImport,
} from './schema.js';

export const STORAGE_KEY = 'chs_groundwater_borewell_guide_v1';

let memoryFallback = null;

function safeGetLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeCorrectionDrafts(rawDrafts) {
  if (!Array.isArray(rawDrafts)) return [];
  return rawDrafts
    .slice(0, 10)
    .filter(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        typeof entry.recordId === 'string' &&
        typeof entry.description === 'string' &&
        detectSensitiveData(entry.description).length === 0,
    )
    .map((entry) => ({
      id: String(entry.id || `corr-${entry.recordId}`).slice(0, 80),
      recordId: entry.recordId.slice(0, 80),
      ruleVersion: String(entry.ruleVersion || 'unspecified').slice(0, 40),
      category: String(entry.category || 'outdated_rule').slice(0, 40),
      description: entry.description.slice(0, 400),
      visibility: 'private-local-draft-only',
      personalDataCollected: false,
    }));
}

function cloneDefaultState() {
  return {
    ...DEFAULT_DRAFT_STATE,
    sourceRuleVersion: CATALOG_METADATA.ruleVersion,
    workflow: {
      ...DEFAULT_DRAFT_STATE.workflow,
      flags: [...DEFAULT_DRAFT_STATE.workflow.flags],
    },
    checkedItemIds: [],
    correctionDrafts: [],
  };
}

/**
 * Loads sanitized state from localStorage (if previously opted in) or memory fallback.
 * Never throws; returns `{ state, mode, ruleVersionChanged, error }`.
 */
export function loadGuideState() {
  const ls = safeGetLocalStorage();
  if (!ls) {
    return {
      state: memoryFallback || cloneDefaultState(),
      mode: 'memory',
      ruleVersionChanged: false,
      error: '',
    };
  }

  let raw;
  try {
    raw = ls.getItem(STORAGE_KEY);
  } catch {
    return {
      state: memoryFallback || cloneDefaultState(),
      mode: 'memory',
      ruleVersionChanged: false,
      error: 'Browser storage is blocked; running in temporary memory mode.',
    };
  }

  if (!raw) {
    return {
      state: cloneDefaultState(),
      mode: 'memory',
      ruleVersionChanged: false,
      error: '',
    };
  }

  const check = validateDraftImport(raw, {
    currentRuleVersion: CATALOG_METADATA.ruleVersion,
    validItemIds: getAllChecklistItemIds(),
    validStageIds: getAllProcessStageIds(),
  });

  if (!check.ok) {
    return {
      state: cloneDefaultState(),
      mode: 'memory',
      ruleVersionChanged: false,
      error: 'Saved local draft failed validation and was ignored safely.',
    };
  }

  let parsedCorrections;
  try {
    const parsedRaw = JSON.parse(raw);
    parsedCorrections = sanitizeCorrectionDrafts(parsedRaw?.correctionDrafts);
  } catch {
    parsedCorrections = [];
  }

  const labelCheck = validateCaseLabel(check.draft.caseLabel);
  const noteCheck = validatePrivateNote(check.draft.privateNote);

  return {
    state: {
      ...check.draft,
      caseLabel: labelCheck.ok ? labelCheck.value : '',
      privateNote: noteCheck.ok ? noteCheck.value : '',
      localPersistenceEnabled: true,
      correctionDrafts: parsedCorrections,
    },
    mode: 'localStorage',
    ruleVersionChanged: check.ruleVersionChanged,
    error: '',
  };
}

/**
 * Persists state locally ONLY when `nextState.localPersistenceEnabled === true`.
 * When false, removes any previously stored key and holds state in memory only.
 */
export function saveGuideState(nextState) {
  const safeLabel = validateCaseLabel(nextState?.caseLabel || '');
  const safeNote = validatePrivateNote(nextState?.privateNote || '');
  const sanitized = {
    schemaVersion: SCHEMA_VERSION,
    sourceRuleVersion: CATALOG_METADATA.ruleVersion,
    workflow: {
      stateCode: String(nextState?.workflow?.stateCode || '').slice(0, 8),
      districtId: String(nextState?.workflow?.districtId || '').slice(0, 64),
      localAreaType: nextState?.workflow?.localAreaType || 'urban_municipal',
      zoneCategory: nextState?.workflow?.zoneCategory || 'unknown',
      activityType: nextState?.workflow?.activityType || 'domestic_existing_check',
      extractionScale: nextState?.workflow?.extractionScale || 'unknown',
      wellStatus: nextState?.workflow?.wellStatus || 'unknown',
      flags: Array.isArray(nextState?.workflow?.flags)
        ? [...new Set(nextState.workflow.flags)]
        : [],
    },
    currentStageId: String(nextState?.currentStageId || 'stage_verify_jurisdiction'),
    checkedItemIds: Array.isArray(nextState?.checkedItemIds)
      ? [...new Set(nextState.checkedItemIds)]
      : [],
    caseLabel: safeLabel.ok ? safeLabel.value : '',
    privateNote: safeNote.ok ? safeNote.value : '',
    localPersistenceEnabled: Boolean(nextState?.localPersistenceEnabled),
    correctionDrafts: sanitizeCorrectionDrafts(nextState?.correctionDrafts),
    updatedAt: null,
  };

  const ls = safeGetLocalStorage();
  if (!sanitized.localPersistenceEnabled) {
    memoryFallback = sanitized;
    if (ls) {
      try {
        ls.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failure in restricted browser contexts.
      }
    }
    return { state: sanitized, mode: 'memory', error: '' };
  }

  if (!ls) {
    memoryFallback = sanitized;
    return {
      state: sanitized,
      mode: 'memory',
      error: 'Local storage is unavailable; changes stay in memory for this session only.',
    };
  }

  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    memoryFallback = null;
    return { state: sanitized, mode: 'localStorage', error: '' };
  } catch {
    memoryFallback = sanitized;
    return {
      state: sanitized,
      mode: 'memory',
      error: 'Could not write to browser storage (quota or privacy restriction). Keeping draft in memory.',
    };
  }
}

/**
 * Permanently clears local storage entry and in-memory state.
 */
export function clearGuideState() {
  memoryFallback = null;
  const ls = safeGetLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors during clear.
    }
  }
  return { state: cloneDefaultState(), mode: 'memory', error: '' };
}

/**
 * @file storage.js
 * @description Opt-in, local-only, schema-validated persistence for Issue #6916.
 *
 * Privacy defaults:
 * - Zero network requests; nothing is uploaded or published.
 * - Memory-only by default until the user explicitly enables local saving.
 * - Sanitizes on both read and write so corrupted or poisoned storage values
 *   cannot retain sensitive identifiers or unexpected keys.
 */

import { CATALOG_METADATA } from './catalog.js';
import { getAllChecklistItemIds, getAllProcessStageIds } from './engine.js';
import { detectSensitiveData, validateCaseLabel, validatePrivateNote } from './privacy.js';
import {
  DEFAULT_GUIDE_STATE,
  SCHEMA_VERSION,
  validateDraftImport,
} from './schema.js';

export const STORAGE_KEY = 'chs_groundwater_extraction_borewell_6916_v1';

let memoryFallback = null;

function safeLocalStorage() {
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
    ...DEFAULT_GUIDE_STATE,
    sourceRuleVersion: CATALOG_METADATA.ruleVersion,
    workflow: {
      ...DEFAULT_GUIDE_STATE.workflow,
      flags: [...DEFAULT_GUIDE_STATE.workflow.flags],
    },
    checkedItemIds: [],
    correctionDrafts: [],
  };
}

/**
 * Loads sanitized state from localStorage (when previously opted in) or memory fallback.
 */
export function loadGuideState() {
  const ls = safeLocalStorage();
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
      error: 'Browser storage is blocked; running in temporary session memory mode.',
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
    currentStageId: String(nextState?.currentStageId || 'stage_jurisdiction_check'),
    checkedItemIds: Array.isArray(nextState?.checkedItemIds)
      ? [...new Set(nextState.checkedItemIds)]
      : [],
    caseLabel: safeLabel.ok ? safeLabel.value : '',
    privateNote: safeNote.ok ? safeNote.value : '',
    localPersistenceEnabled: Boolean(nextState?.localPersistenceEnabled),
    correctionDrafts: sanitizeCorrectionDrafts(nextState?.correctionDrafts),
    updatedAt: null,
  };

  const ls = safeLocalStorage();
  if (!sanitized.localPersistenceEnabled) {
    memoryFallback = sanitized;
    if (ls) {
      try {
        ls.removeItem(STORAGE_KEY);
      } catch {
        // Ignore restricted storage cleanup errors.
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
      error: 'Could not write to browser storage. Keeping draft in memory.',
    };
  }
}

/**
 * Permanently clears localStorage entry and in-memory state.
 */
export function clearGuideState() {
  memoryFallback = null;
  const ls = safeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
  }
  return { state: cloneDefaultState(), mode: 'memory', error: '' };
}

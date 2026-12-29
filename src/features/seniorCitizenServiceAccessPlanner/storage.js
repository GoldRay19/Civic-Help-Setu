/**
 * @file storage.js
 * @description Versioned localStorage persistence with strict schema re-validation,
 * corrupt-payload recovery, optional Session-Only Mode, and SSR/private-mode
 * in-memory fallback. Never transmits data to any backend.
 */

import { DEFAULT_JURISDICTION_POLICIES, SEED_RECORDS } from './catalog.js';
import { STORAGE_SCHEMA_VERSION, validateStoreState } from './schema.js';

export const STORAGE_KEY = 'chs.senior_citizen_service_access_planner.v1';

let memoryFallbackStore = null;

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createSeedState() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    records: deepClone(SEED_RECORDS),
    policies: deepClone(DEFAULT_JURISDICTION_POLICIES),
    auditLog: [
      {
        id: 'AUD-0001',
        at: '2026-12-18',
        actorHandle: 'SC-APP-01',
        role: 'publishing_approver',
        recordId: 'SC-EMG-14567',
        action: 'Initial Seed Published',
        detail: 'Elderline 14567 pathway loaded with verified provenance.',
      },
      {
        id: 'AUD-0002',
        at: '2026-12-19',
        actorHandle: 'SC-SRC-01',
        role: 'source_verifier',
        recordId: 'SC-DST-TRIB',
        action: 'Ambiguity Raised (AMB-SC-01)',
        detail: 'blocking | autoHold=true due to conflicting state conciliation rules.',
      },
    ],
    correctionDrafts: [],
  };
}

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const testKey = `${STORAGE_KEY}.probe`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPlannerState({ sessionOnly = false } = {}) {
  if (sessionOnly) {
    return {
      state: memoryFallbackStore ? deepClone(memoryFallbackStore) : createSeedState(),
      source: 'memory_session_only',
      recovered: false,
      warning: '',
    };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    return {
      state: memoryFallbackStore ? deepClone(memoryFallbackStore) : createSeedState(),
      source: 'memory_fallback',
      recovered: false,
      warning: '',
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: createSeedState(),
        source: 'seed',
        recovered: false,
        warning: '',
      };
    }
    const parsed = JSON.parse(raw);
    const check = validateStoreState(parsed);
    if (!check.valid) {
      return {
        state: createSeedState(),
        source: 'seed_recovered',
        recovered: true,
        warning: 'Saved local planner data failed validation and was safely reset to verified defaults.',
      };
    }
    return {
      state: parsed,
      source: 'local_storage',
      recovered: false,
      warning: '',
    };
  } catch {
    return {
      state: createSeedState(),
      source: 'seed_recovered',
      recovered: true,
      warning: 'Saved local planner data could not be read and was safely reset to defaults.',
    };
  }
}

export function savePlannerState(state, { sessionOnly = false } = {}) {
  const check = validateStoreState(state);
  if (!check.valid) {
    return {
      ok: false,
      persistedTo: 'none',
      error: `State validation failed: ${check.errors.join(' ')}`,
    };
  }

  memoryFallbackStore = deepClone(state);
  if (sessionOnly) {
    return { ok: true, persistedTo: 'memory_session_only', error: '' };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    return { ok: true, persistedTo: 'memory_fallback', error: '' };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true, persistedTo: 'local_storage', error: '' };
  } catch {
    return { ok: true, persistedTo: 'memory_fallback', error: '' };
  }
}

export function clearPlannerState() {
  memoryFallbackStore = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browsing modes
    }
  }
  return createSeedState();
}

/**
 * Offline-first local browser storage for the Fisheries Beneficiary Scheme
 * Application and Pond Lease Notice Navigator (#6451).
 *
 * - Keeps all user-entered draft notes strictly in the browser (`localStorage`).
 * - Redacts personal identifiers before writing and recovers cleanly from
 *   corrupted JSON or restricted storage environments (SSR / private browsing).
 */

import { STORAGE_SCHEMA_VERSION } from './schema.js';
import { SAMPLE_CASES } from './catalog.js';
import { sanitizeCaseRecord } from './privacy.js';

export const STORAGE_KEY = 'chs_fisheries_scheme_lease_navigator_v1';

const memoryFallback = new Map();

function getStorageAdapter(customStorage) {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage — fall through to memory adapter.
  }
  return {
    getItem: (key) => (memoryFallback.has(key) ? memoryFallback.get(key) : null),
    setItem: (key, value) => {
      memoryFallback.set(key, String(value));
    },
    removeItem: (key) => {
      memoryFallback.delete(key);
    },
  };
}

function defaultState() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    cases: SAMPLE_CASES.map((c) => sanitizeCaseRecord(c)).filter(Boolean),
    selectedStateId: 'up',
    lowBandwidthMode: false,
  };
}

/**
 * Loads saved navigator state with graceful recovery from corrupt/stale data.
 */
export function loadNavigatorState(customStorage = null) {
  const storage = getStorageAdapter(customStorage);
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: defaultState(), recoveredFromError: false, errorMessage: '' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return {
        state: defaultState(),
        recoveredFromError: true,
        errorMessage: 'Saved local draft format was outdated; restored safe synthetic samples.',
      };
    }
    const sanitizedCases = Array.isArray(parsed.cases)
      ? parsed.cases.map((item) => sanitizeCaseRecord(item)).filter((item) => item && item.id)
      : [];

    return {
      state: {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        cases: sanitizedCases,
        selectedStateId: typeof parsed.selectedStateId === 'string' ? parsed.selectedStateId : 'up',
        lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      },
      recoveredFromError: false,
      errorMessage: '',
    };
  } catch {
    return {
      state: defaultState(),
      recoveredFromError: true,
      errorMessage: 'Local browser data could not be read; loaded fresh synthetic sample records.',
    };
  }
}

/**
 * Persists privacy-sanitized navigator state to localStorage (or memory fallback).
 */
export function saveNavigatorState(nextState, customStorage = null) {
  const storage = getStorageAdapter(customStorage);
  const payload = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    cases: Array.isArray(nextState?.cases)
      ? nextState.cases.map((item) => sanitizeCaseRecord(item)).filter((item) => item && item.id)
      : [],
    selectedStateId: typeof nextState?.selectedStateId === 'string' ? nextState.selectedStateId : 'up',
    lowBandwidthMode: Boolean(nextState?.lowBandwidthMode),
  };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, errorMessage: '', state: payload };
  } catch {
    return {
      ok: false,
      errorMessage: 'Could not save to browser storage (storage quota full or blocked). Your draft stays active for this tab only.',
      state: payload,
    };
  }
}

/**
 * Clears local drafts and restores default synthetic sample cases.
 */
export function resetNavigatorState(customStorage = null) {
  const storage = getStorageAdapter(customStorage);
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
  return defaultState();
}

export function clearMemoryFallbackForTests() {
  memoryFallback.clear();
}

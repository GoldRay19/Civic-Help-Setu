/**
 * storage.js
 *
 * Versioned localStorage wrapper with schema guard, privacy sanitization on
 * every save, corrupted-JSON recovery, and in-memory fallback when browser
 * storage is unavailable or blocked (Issue #6448).
 */

import { FEATURE_META } from './catalog.js';
import { sanitizeSampleDraft } from './privacy.js';

export const STORAGE_KEY = 'civic-help-setu.agricultural-soil-testing-guide.v1';

let memoryFallback = null;

function defaultState() {
  return {
    schemaVersion: FEATURE_META.schemaVersion,
    selectedState: 'ALL',
    completedStepIds: [],
    samples: [],
    savedReadings: [],
    labMeta: {
      labLabel: '',
      reportDate: '',
      isSyntheticSample: false,
    },
  };
}

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}.__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeLoadedState(parsed) {
  const base = defaultState();
  if (!parsed || typeof parsed !== 'object') return base;
  const samples = Array.isArray(parsed.samples)
    ? parsed.samples
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item) => sanitizeSampleDraft(item).sanitized)
    : [];

  return {
    schemaVersion: FEATURE_META.schemaVersion,
    selectedState: typeof parsed.selectedState === 'string' ? parsed.selectedState : 'ALL',
    completedStepIds: Array.isArray(parsed.completedStepIds)
      ? parsed.completedStepIds.filter((id) => typeof id === 'string')
      : [],
    samples,
    savedReadings: Array.isArray(parsed.savedReadings)
      ? parsed.savedReadings.filter(
          (r) => r && typeof r === 'object' && typeof r.parameterId === 'string'
        )
      : [],
    labMeta: {
      labLabel: typeof parsed.labMeta?.labLabel === 'string' ? parsed.labMeta.labLabel.slice(0, 120) : '',
      reportDate: typeof parsed.labMeta?.reportDate === 'string' ? parsed.labMeta.reportDate.slice(0, 12) : '',
      isSyntheticSample: Boolean(parsed.labMeta?.isSyntheticSample),
    },
  };
}

export function loadWorkspaceState() {
  const store = getSafeStorage();
  if (!store) {
    return {
      state: normalizeLoadedState(memoryFallback),
      storageMode: 'memory',
    };
  }

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { state: defaultState(), storageMode: 'localStorage' };
    return {
      state: normalizeLoadedState(JSON.parse(raw)),
      storageMode: 'localStorage',
    };
  } catch {
    return {
      state: defaultState(),
      storageMode: 'localStorage',
      recoveredFromCorrupt: true,
    };
  }
}

export function saveWorkspaceState(nextState) {
  const normalized = normalizeLoadedState(nextState);
  const store = getSafeStorage();
  if (!store) {
    memoryFallback = normalized;
    return { ok: true, storageMode: 'memory' };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { ok: true, storageMode: 'localStorage' };
  } catch {
    memoryFallback = normalized;
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const store = getSafeStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage removal errors
    }
  }
  return defaultState();
}

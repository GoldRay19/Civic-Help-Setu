/**
 * @file storage.js
 * @description Versioned localStorage persistence for Issue #7276 with
 * corrupt-payload recovery and SSR/private-browsing memory fallback.
 */

import { SAMPLE_CASE_ENTRIES } from './catalog.js';
import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs.rural_land_boundary_demarcation.v1';

let memoryStore = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidenceIds: [],
    entries: [...SAMPLE_CASE_ENTRIES],
    dismissedSamples: false,
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || raw.schemaVersion !== SCHEMA_VERSION) {
    return createDefaultState();
  }
  const checkedEvidenceIds = Array.isArray(raw.checkedEvidenceIds)
    ? raw.checkedEvidenceIds.filter((id) => typeof id === 'string')
    : [];
  const entries = Array.isArray(raw.entries)
    ? raw.entries.filter((e) => e && typeof e === 'object' && typeof e.id === 'string')
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidenceIds,
    entries,
    dismissedSamples: Boolean(raw.dismissedSamples),
  };
}

function getLocalStorageSafe() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadWorkspaceState() {
  const ls = getLocalStorageSafe();
  if (!ls) {
    if (!memoryStore) memoryStore = createDefaultState();
    return { state: memoryStore, mode: 'memory', recovered: false };
  }
  try {
    const raw = ls.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createDefaultState(), mode: 'localStorage', recovered: false };
    }
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    const recovered = parsed?.schemaVersion !== SCHEMA_VERSION;
    return { state: normalized, mode: 'localStorage', recovered };
  } catch {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure
    }
    return { state: createDefaultState(), mode: 'localStorage', recovered: true };
  }
}

export function saveWorkspaceState(nextState) {
  const normalized = normalizeState({
    schemaVersion: SCHEMA_VERSION,
    ...nextState,
  });
  const ls = getLocalStorageSafe();
  if (!ls) {
    memoryStore = normalized;
    return { state: normalized, mode: 'memory', saved: true };
  }
  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { state: normalized, mode: 'localStorage', saved: true };
  } catch {
    memoryStore = normalized;
    return { state: normalized, mode: 'memory', saved: true };
  }
}

export function clearWorkspaceState({ includeSamples = false } = {}) {
  const blank = {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidenceIds: [],
    entries: includeSamples ? [...SAMPLE_CASE_ENTRIES] : [],
    dismissedSamples: !includeSamples,
  };
  const ls = getLocalStorageSafe();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure
    }
  }
  memoryStore = blank;
  return { state: blank, mode: ls ? 'localStorage' : 'memory' };
}

export function resetMemoryFallbackForTests() {
  memoryStore = null;
}

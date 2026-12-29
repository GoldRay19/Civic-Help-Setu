/**
 * @file storage.js
 * @description Versioned localStorage persistence with corrupt-JSON recovery,
 * schema re-validation, PII re-redaction on load, and SSR/private-mode memory fallback (#7490).
 */

import { DEFAULT_SCENARIO } from './engine.js';
import { maskReferenceCode, redactSensitiveText } from './privacy.js';
import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateCommunityReport,
  validateLocalLogEntry,
  validateScenario,
} from './schema.js';

const memoryStore = new Map();

function getStorageAdapter() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}.__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return {
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, val) => window.localStorage.setItem(key, val),
        removeItem: (key) => window.localStorage.removeItem(key),
        persistent: true,
      };
    }
  } catch {
    // Fall back to in-memory store in SSR, restricted iframes, or private mode.
  }
  return {
    getItem: (key) => (memoryStore.has(key) ? memoryStore.get(key) : null),
    setItem: (key, val) => {
      memoryStore.set(key, val);
    },
    removeItem: (key) => {
      memoryStore.delete(key);
    },
    persistent: false,
  };
}

export function createEmptyPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    scenario: { ...DEFAULT_SCENARIO, nodeStatuses: {} },
    checkedItems: [],
    localLogs: [],
    communityNotes: [],
    language: 'en',
  };
}

function sanitizeLoadedState(parsed) {
  const fallback = createEmptyPersistedState();
  if (!parsed || typeof parsed !== 'object') return fallback;

  const scenarioCheck = validateScenario(parsed.scenario);
  const scenario = scenarioCheck.valid
    ? {
        ...DEFAULT_SCENARIO,
        ...parsed.scenario,
        nodeStatuses: { ...(parsed.scenario.nodeStatuses || {}) },
      }
    : fallback.scenario;

  const checkedItems = Array.isArray(parsed.checkedItems)
    ? parsed.checkedItems.filter((id) => typeof id === 'string')
    : [];

  const localLogs = Array.isArray(parsed.localLogs)
    ? parsed.localLogs
        .filter((entry) => entry && entry.officiallyConfirmed !== true)
        .map((entry) => ({
          ...entry,
          provenance: 'user_local_note',
          officiallyConfirmed: false,
          label: redactSensitiveText(entry.label || '', { maxLength: 140 }).text,
          notes: redactSensitiveText(entry.notes || '', { maxLength: 500 }).text,
          maskedRef: maskReferenceCode(entry.maskedRef || ''),
        }))
        .filter((entry) => validateLocalLogEntry(entry).valid)
    : [];

  const communityNotes = Array.isArray(parsed.communityNotes)
    ? parsed.communityNotes
        .filter((rep) => rep && rep.officiallyConfirmed !== true)
        .map((rep) => ({
          ...rep,
          provenance: 'unverified_community',
          officiallyConfirmed: false,
          reviewState: 'unverified',
          summary: redactSensitiveText(rep.summary || '', { maxLength: 500 }).text,
        }))
        .filter((rep) => validateCommunityReport(rep).valid)
    : [];

  const language = parsed.language === 'hi' ? 'hi' : 'en';

  return {
    schemaVersion: SCHEMA_VERSION,
    scenario,
    checkedItems,
    localLogs,
    communityNotes,
    language,
  };
}

export function loadPlannerState() {
  const adapter = getStorageAdapter();
  try {
    const raw = adapter.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: createEmptyPersistedState(),
        recoveredFromCorruption: false,
        persistent: adapter.persistent,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      state: sanitizeLoadedState(parsed),
      recoveredFromCorruption: false,
      persistent: adapter.persistent,
    };
  } catch {
    try {
      adapter.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failures.
    }
    return {
      state: createEmptyPersistedState(),
      recoveredFromCorruption: true,
      persistent: adapter.persistent,
    };
  }
}

export function savePlannerState(nextState) {
  const adapter = getStorageAdapter();
  const safe = sanitizeLoadedState(nextState);
  try {
    adapter.setItem(STORAGE_KEY, JSON.stringify(safe));
    return { ok: true, persistent: adapter.persistent };
  } catch {
    return { ok: false, persistent: false };
  }
}

export function clearPlannerState() {
  const adapter = getStorageAdapter();
  try {
    adapter.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

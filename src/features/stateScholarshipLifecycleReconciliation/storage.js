/**
 * Offline-first localStorage persistence with automatic pre-save redaction
 * and safe in-memory fallback for restricted / SSR environments.
 */

import { redactScholarshipText } from './privacy.js';
import { isValidIsoDate } from './schema.js';

export const STORAGE_KEY = 'chs_state_scholarship_lifecycle_v1';

let memoryFallback = null;

function createEmptyState() {
  return {
    version: 1,
    stateCode: 'MH',
    checkedDocs: {},
    milestones: [],
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeStoredState(raw) {
  const fallback = createEmptyState();
  if (!raw || typeof raw !== 'object') return fallback;

  const stateCode = typeof raw.stateCode === 'string' ? raw.stateCode.slice(0, 12) : fallback.stateCode;
  const checkedDocs = {};
  if (raw.checkedDocs && typeof raw.checkedDocs === 'object' && !Array.isArray(raw.checkedDocs)) {
    for (const [key, value] of Object.entries(raw.checkedDocs)) {
      if (typeof key === 'string' && key.length <= 64) {
        checkedDocs[key] = Boolean(value);
      }
    }
  }

  const milestones = Array.isArray(raw.milestones)
    ? raw.milestones
        .filter((item) => item && typeof item === 'object' && isValidIsoDate(item.date))
        .slice(0, 100)
        .map((item) => ({
          id: typeof item.id === 'string' ? item.id.slice(0, 48) : `ms-${Date.now()}`,
          date: item.date,
          stage: typeof item.stage === 'string' ? item.stage.slice(0, 48) : 'unknown',
          stateCode: typeof item.stateCode === 'string' ? item.stateCode.slice(0, 12) : stateCode,
          note: redactScholarshipText(item.note || '', { max: 500 }),
        }))
    : [];

  return {
    version: 1,
    stateCode,
    checkedDocs,
    milestones,
  };
}

/**
 * Loads saved state; surfaces `corrupted: true` transparently when stored JSON
 * is malformed so the UI can show an error/recovery banner instead of silently failing.
 */
export function loadWorkspaceState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: sanitizeStoredState(memoryFallback),
      corrupted: false,
      usingMemoryFallback: true,
    };
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return { state: createEmptyState(), corrupted: false, usingMemoryFallback: false };
    }
    const parsed = JSON.parse(rawText);
    return {
      state: sanitizeStoredState(parsed),
      corrupted: false,
      usingMemoryFallback: false,
    };
  } catch {
    return {
      state: createEmptyState(),
      corrupted: true,
      usingMemoryFallback: false,
    };
  }
}

export function saveWorkspaceState(nextState) {
  const sanitized = sanitizeStoredState(nextState);
  const storage = getStorage();
  if (!storage) {
    memoryFallback = sanitized;
    return { ok: true, state: sanitized, usingMemoryFallback: true };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, state: sanitized, usingMemoryFallback: false };
  } catch {
    memoryFallback = sanitized;
    return { ok: false, state: sanitized, usingMemoryFallback: true };
  }
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
  return createEmptyState();
}

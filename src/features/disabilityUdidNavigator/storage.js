/**
 * Offline-first local storage for non-sensitive navigator preferences and checklist progress (#7271).
 * Never persists Aadhaar, UDID numbers, names, phone numbers, medical records, or bank details.
 */

import { sanitizeChecklistState } from './privacy.js';

export const STORAGE_KEY = 'chs_disability_udid_navigator_v1';

let memoryFallback = null;

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

export function loadNavigatorState() {
  try {
    if (canUseLocalStorage()) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return sanitizeChecklistState(JSON.parse(raw));
    }
    return memoryFallback ? sanitizeChecklistState(memoryFallback) : null;
  } catch {
    return memoryFallback ? sanitizeChecklistState(memoryFallback) : null;
  }
}

export function saveNavigatorState(state) {
  const safe = sanitizeChecklistState({
    ...state,
    updatedAt: new Date().toISOString().slice(0, 10),
  });
  try {
    if (canUseLocalStorage()) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
      return { ok: true, storage: 'localStorage', data: safe };
    }
    memoryFallback = safe;
    return { ok: true, storage: 'memory', data: safe };
  } catch {
    memoryFallback = safe;
    return { ok: false, storage: 'memory', data: safe };
  }
}

export function clearNavigatorState() {
  memoryFallback = null;
  try {
    if (canUseLocalStorage()) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

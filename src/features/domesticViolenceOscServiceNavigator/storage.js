/**
 * @file storage.js
 * @description Privacy-first storage layer for Issue #7291.
 * - Default mode is SESSION-ONLY (writes ZERO bytes to localStorage).
 * - Only persists to localStorage after explicit user opt-in consent.
 * - Strips disallowed sensitive keys and redacts strings before save.
 * - Falls back safely to in-memory state when localStorage is unavailable or corrupted.
 * - Supports instant Quick-Clear / Quick-Exit purge.
 */

import { stripDisallowedKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_dv_osc_navigator_v1';

let memoryFallback = null;

export function getDefaultState() {
  return {
    language: 'en',
    discreetMode: false,
    persistConsent: false,
    intake: {
      stateId: 'maharashtra',
      urgency: 'planning_or_info',
      callerContext: 'self_adult_woman',
      areaType: 'urban_district_hq',
      supportNeeds: ['one_stop_centre', 'legal_aid'],
      evidenceRisk: 'shared_device_risk',
    },
    checkedChecklist: {},
  };
}

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}_probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function mergeWithDefaults(raw) {
  const defaults = getDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
  const cleaned = stripDisallowedKeys(raw);
  const intake = cleaned?.intake && typeof cleaned.intake === 'object' ? cleaned.intake : {};
  const checked =
    cleaned?.checkedChecklist && typeof cleaned.checkedChecklist === 'object' && !Array.isArray(cleaned.checkedChecklist)
      ? cleaned.checkedChecklist
      : {};

  return {
    language: cleaned.language === 'hi' ? 'hi' : 'en',
    discreetMode: Boolean(cleaned.discreetMode),
    persistConsent: Boolean(cleaned.persistConsent),
    intake: {
      stateId: typeof intake.stateId === 'string' ? intake.stateId : defaults.intake.stateId,
      urgency: typeof intake.urgency === 'string' ? intake.urgency : defaults.intake.urgency,
      callerContext: typeof intake.callerContext === 'string' ? intake.callerContext : defaults.intake.callerContext,
      areaType: typeof intake.areaType === 'string' ? intake.areaType : defaults.intake.areaType,
      supportNeeds: Array.isArray(intake.supportNeeds) ? intake.supportNeeds.filter((s) => typeof s === 'string') : defaults.intake.supportNeeds,
      evidenceRisk: typeof intake.evidenceRisk === 'string' ? intake.evidenceRisk : defaults.intake.evidenceRisk,
    },
    checkedChecklist: Object.fromEntries(
      Object.entries(checked)
        .filter(([, val]) => typeof val === 'boolean')
        .map(([key, val]) => [key, val]),
    ),
  };
}

/**
 * Loads saved state if the user previously opted into local persistence.
 * Never throws on malformed JSON or blocked storage.
 */
export function loadState() {
  const ls = getSafeLocalStorage();
  if (!ls) {
    return mergeWithDefaults(memoryFallback);
  }
  try {
    const raw = ls.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    return mergeWithDefaults(parsed);
  } catch {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup error on restricted storage.
    }
    return getDefaultState();
  }
}

/**
 * Saves state ONLY when `persistConsent === true`.
 * When `persistConsent` is false (default Session-Only mode), removes any stored entry
 * and writes zero bytes to localStorage.
 */
export function saveState(state) {
  const safe = mergeWithDefaults(state);
  const ls = getSafeLocalStorage();

  if (!safe.persistConsent) {
    memoryFallback = null;
    if (ls) {
      try {
        ls.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal error.
      }
    }
    return { persisted: false, mode: 'session_only' };
  }

  if (!ls) {
    memoryFallback = safe;
    return { persisted: false, mode: 'memory_fallback' };
  }

  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(safe));
    return { persisted: true, mode: 'local_storage' };
  } catch {
    memoryFallback = safe;
    return { persisted: false, mode: 'memory_fallback' };
  }
}

/**
 * Immediately purges all local and in-memory state (used by Quick Clear and Quick Exit).
 */
export function purgeState() {
  memoryFallback = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup error.
    }
  }
  return getDefaultState();
}

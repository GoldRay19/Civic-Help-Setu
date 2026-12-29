/**
 * @file storage.js
 * @description Consent-gated, privacy-scrubbed browser storage for local citizen
 * observations and checklist state, with safe in-memory fallback for SSR or
 * restricted storage environments (#6444).
 */

import { stripPrivateAndTelemetryFields } from './privacy.js';
import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs_public_water_supply_tanker_map_v1';

let memoryStore = null;

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptySavedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGiven: false,
    localReports: [],
    checklistDoneIds: [],
    savedAt: null,
  };
}

/**
 * Loads persisted state only if valid JSON with expected schema exists.
 */
export function loadSavedState() {
  const storage = getSafeLocalStorage();
  const raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore;
  if (!raw) return createEmptySavedState();

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consentGiven !== true) {
      return createEmptySavedState();
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      consentGiven: true,
      localReports: Array.isArray(parsed.localReports)
        ? parsed.localReports.map((r) => stripPrivateAndTelemetryFields(r))
        : [],
      checklistDoneIds: Array.isArray(parsed.checklistDoneIds)
        ? parsed.checklistDoneIds.filter((id) => typeof id === 'string')
        : [],
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    };
  } catch {
    return createEmptySavedState();
  }
}

/**
 * Persists state ONLY when consentGiven === true. Returns { persisted, reason }.
 */
export function saveStateIfConsented(state) {
  if (!state || state.consentGiven !== true) {
    return { persisted: false, reason: 'consent_not_given' };
  }

  const sanitized = stripPrivateAndTelemetryFields({
    schemaVersion: SCHEMA_VERSION,
    consentGiven: true,
    localReports: Array.isArray(state.localReports)
      ? state.localReports.map((r) => ({
          ...r,
          layer: 'citizen_report',
          verifiedOfficial: false,
        }))
      : [],
    checklistDoneIds: Array.isArray(state.checklistDoneIds)
      ? state.checklistDoneIds.filter((id) => typeof id === 'string')
      : [],
    savedAt: new Date().toISOString(),
  });

  const serialized = JSON.stringify(sanitized);
  const storage = getSafeLocalStorage();
  if (storage) {
    storage.setItem(STORAGE_KEY, serialized);
    return { persisted: true, reason: 'local_storage' };
  }
  memoryStore = serialized;
  return { persisted: true, reason: 'memory_fallback' };
}

/**
 * Completely removes all persisted local observations and checklist progress.
 */
export function clearSavedState() {
  memoryStore = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    storage.removeItem(STORAGE_KEY);
  }
}

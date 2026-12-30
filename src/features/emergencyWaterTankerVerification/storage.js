/**
 * @file storage.js
 * @description Consent-gated, privacy-scrubbed browser storage for locally
 * tracked resident reports and duplicate/status history, with safe in-memory
 * fallback for SSR or restricted storage environments (#8101).
 */

import { stripForbiddenAndPrivateFields } from './privacy.js';
import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs_emergency_water_tanker_verification_v1';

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
    savedAt: null,
  };
}

function sanitizePersistedReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cleaned = stripForbiddenAndPrivateFields(raw);
  return {
    ...cleaned,
    layer: 'citizen_report',
    verifiedOfficial: false,
    isLaboratoryResult: false,
  };
}

/**
 * Loads saved state only when explicit consent was stored and JSON is valid.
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
        ? parsed.localReports.map(sanitizePersistedReport).filter(Boolean)
        : [],
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    };
  } catch {
    return createEmptySavedState();
  }
}

/**
 * Persists local reports ONLY when consentGiven === true.
 */
export function saveStateIfConsented(state) {
  if (!state || state.consentGiven !== true) {
    return { persisted: false, reason: 'consent_not_given' };
  }
  const sanitized = stripForbiddenAndPrivateFields({
    schemaVersion: SCHEMA_VERSION,
    consentGiven: true,
    localReports: Array.isArray(state.localReports)
      ? state.localReports.map(sanitizePersistedReport).filter(Boolean)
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
 * Immediately purges all saved data from localStorage and memory fallback.
 */
export function clearSavedState() {
  memoryStore = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    storage.removeItem(STORAGE_KEY);
  }
  return createEmptySavedState();
}

/**
 * @file storage.js
 * @description Consent-gated, SSR-safe local storage helper for the Emergency
 * Electricity & Water Outage Impact Reporting Hub (#8041).
 * Persists only user-submitted, privacy-checked structured reports when the
 * resident explicitly opts in.
 */

export const STORAGE_KEY = 'chs_emergency_outage_hub_v1';
export const STORAGE_SCHEMA_VERSION = 1;

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyState() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consentToSave: false,
    savedReports: [],
    lastSavedAt: null,
  };
}

export function loadHubState() {
  const storage = getStorage();
  if (!storage) return createEmptyState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return createEmptyState();
    }
    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentToSave: Boolean(parsed.consentToSave),
      savedReports: Array.isArray(parsed.savedReports)
        ? parsed.savedReports.slice(0, 50)
        : [],
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
    };
  } catch {
    return createEmptyState();
  }
}

export function saveHubState(state) {
  if (!state || !state.consentToSave) {
    return { saved: false, reason: 'consent_required' };
  }
  const storage = getStorage();
  if (!storage) {
    return { saved: false, reason: 'storage_unavailable' };
  }
  try {
    const payload = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentToSave: true,
      savedReports: Array.isArray(state.savedReports)
        ? state.savedReports.slice(0, 50)
        : [],
      lastSavedAt: new Date().toISOString(),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, reason: null, lastSavedAt: payload.lastSavedAt };
  } catch {
    return { saved: false, reason: 'storage_write_failed' };
  }
}

export function clearHubState() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

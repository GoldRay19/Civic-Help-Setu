/**
 * SSR-safe local storage persistence for local community submissions,
 * editorial review queue decisions, and display preferences (#5597).
 * Falls back cleanly to in-memory state when window.localStorage is unavailable.
 */

export const STORAGE_KEY = 'civicbridge_records_retention_explorer_v1';

let memoryFallbackState = null;

export function createDefaultLocalState(seed = {}) {
  return {
    schemaVersion: '1.0.0',
    communitySubmissions: Array.isArray(seed.communitySubmissions) ? seed.communitySubmissions : [],
    editorialReviews: Array.isArray(seed.editorialReviews) ? seed.editorialReviews : [],
    ingestedRecords: Array.isArray(seed.ingestedRecords) ? seed.ingestedRecords : [],
    auditLog: Array.isArray(seed.auditLog) ? seed.auditLog : [],
    lowBandwidthPreferred: Boolean(seed.lowBandwidthPreferred),
  };
}

function getSafeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadLocalState(fallbackSeed = {}) {
  const defaultState = createDefaultLocalState(fallbackSeed);
  const storage = getSafeStorage();
  if (!storage) {
    return memoryFallbackState ? { ...defaultState, ...memoryFallbackState } : defaultState;
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultState;
    return {
      ...defaultState,
      ...parsed,
      communitySubmissions: Array.isArray(parsed.communitySubmissions)
        ? parsed.communitySubmissions
        : defaultState.communitySubmissions,
      editorialReviews: Array.isArray(parsed.editorialReviews)
        ? parsed.editorialReviews
        : defaultState.editorialReviews,
      ingestedRecords: Array.isArray(parsed.ingestedRecords)
        ? parsed.ingestedRecords
        : defaultState.ingestedRecords,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : defaultState.auditLog,
    };
  } catch {
    return defaultState;
  }
}

export function saveLocalState(state) {
  const normalized = createDefaultLocalState(state);
  const storage = getSafeStorage();
  if (!storage) {
    memoryFallbackState = normalized;
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    memoryFallbackState = normalized;
    return false;
  }
}

export function clearLocalState(fallbackSeed = {}) {
  memoryFallbackState = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage quota or security restriction errors.
    }
  }
  return createDefaultLocalState(fallbackSeed);
}

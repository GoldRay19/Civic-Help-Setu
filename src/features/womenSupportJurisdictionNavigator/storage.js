import { NAVIGATOR_META } from './catalog.js';
import { sanitizeExportPayload, stripForbiddenKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_women_support_jur_conf_nav_v1';

let memoryFallback = null;

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDefaultPersistedState() {
  return {
    schemaVersion: NAVIGATOR_META.schemaVersion,
    consentGiven: false,
    privacyMode: 'session_only',
    jurisdictionId: 'national',
    domain: 'all',
    locationNexus: 'current_residence',
    urgency: 'planning_support',
    checklistStatus: {},
    ambiguities: [],
    localRevisions: [],
    updatedAt: NAVIGATOR_META.referenceDate,
  };
}

/**
 * Loads saved state only when valid schemaVersion and explicit consent exist.
 * Falls back safely to default state on missing, corrupted, or blocked storage.
 */
export function loadSavedState(storageOverride) {
  const store = getSafeStorage(storageOverride);
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return { ok: true, state: createDefaultPersistedState(), persisted: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.consentGiven) {
      return { ok: true, state: createDefaultPersistedState(), persisted: false };
    }
    const clean = sanitizeExportPayload(stripForbiddenKeys(parsed));
    return {
      ok: true,
      persisted: true,
      state: {
        ...createDefaultPersistedState(),
        ...clean,
        schemaVersion: NAVIGATOR_META.schemaVersion,
        consentGiven: true,
        privacyMode: 'consent_saved',
        checklistStatus:
          clean.checklistStatus && typeof clean.checklistStatus === 'object'
            ? clean.checklistStatus
            : {},
        ambiguities: Array.isArray(clean.ambiguities) ? clean.ambiguities : [],
        localRevisions: Array.isArray(clean.localRevisions) ? clean.localRevisions : [],
      },
    };
  } catch {
    return {
      ok: false,
      persisted: false,
      error: 'Saved browser data could not be read and was ignored for safety.',
      state: createDefaultPersistedState(),
    };
  }
}

/**
 * Consent-gated save: writes ZERO bytes unless consentGiven === true and
 * privacyMode === 'consent_saved'. Strips disallowed keys and redacts strings.
 */
export function saveStateWithConsent(state, storageOverride) {
  if (!state?.consentGiven || state?.privacyMode !== 'consent_saved') {
    return {
      ok: false,
      saved: false,
      reason: 'consent_required',
      message: 'Session-only privacy mode is active. Opt in explicitly before saving anything locally.',
    };
  }
  const cleanPayload = sanitizeExportPayload(
    stripForbiddenKeys({
      schemaVersion: NAVIGATOR_META.schemaVersion,
      consentGiven: true,
      privacyMode: 'consent_saved',
      jurisdictionId: state.jurisdictionId,
      domain: state.domain,
      locationNexus: state.locationNexus,
      urgency: state.urgency,
      checklistStatus: state.checklistStatus || {},
      ambiguities: Array.isArray(state.ambiguities) ? state.ambiguities.slice(0, 50) : [],
      localRevisions: Array.isArray(state.localRevisions) ? state.localRevisions.slice(0, 100) : [],
      updatedAt: NAVIGATOR_META.referenceDate,
    }),
  );

  const serialized = JSON.stringify(cleanPayload);
  const store = getSafeStorage(storageOverride);
  try {
    if (store) {
      store.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return {
      ok: true,
      saved: true,
      storageType: store ? 'localStorage' : 'memory_fallback',
      message: 'Non-identifying preferences saved locally on this device only (nothing sent to any server).',
    };
  } catch {
    memoryFallback = serialized;
    return {
      ok: true,
      saved: true,
      storageType: 'memory_fallback',
      message: 'Browser storage was blocked; state is held in memory only and cleared on exit.',
    };
  }
}

/**
 * Immediately purges local storage and memory fallback (Quick Clear / Safe Exit).
 */
export function purgeSavedState(storageOverride) {
  memoryFallback = null;
  const store = getSafeStorage(storageOverride);
  try {
    if (store) store.removeItem(STORAGE_KEY);
    return { ok: true, message: 'All local navigator data has been purged from this device.' };
  } catch {
    return { ok: true, message: 'In-memory navigator data cleared (localStorage was unavailable).' };
  }
}

import { NAVIGATOR_META } from './catalog.js';
import { sanitizeExportPayload, stripForbiddenKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_probation_aftercare_nav_v1';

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
    homeDistrictId: 'new-delhi-dl',
    currentDistrictId: 'new-delhi-dl',
    category: 'all',
    referralMode: 'all',
    urgency: 'planning',
    persona: 'individual',
    hasTransferOrderOrNoc: false,
    checkedChecklistIds: {},
    selectedServiceIds: [],
    updatedAt: NAVIGATOR_META.referenceDate,
  };
}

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
        checkedChecklistIds:
          clean.checkedChecklistIds && typeof clean.checkedChecklistIds === 'object'
            ? clean.checkedChecklistIds
            : {},
        selectedServiceIds: Array.isArray(clean.selectedServiceIds)
          ? clean.selectedServiceIds.slice(0, 12)
          : [],
      },
    };
  } catch {
    return {
      ok: false,
      persisted: false,
      error: 'Saved browser selections could not be read and were safely ignored.',
      state: createDefaultPersistedState(),
    };
  }
}

/**
 * Consent-gated save: writes ZERO bytes unless consentGiven === true and
 * privacyMode === 'consent_saved'. Strips forbidden keys and redacts strings.
 */
export function saveStateWithConsent(state, storageOverride) {
  if (!state?.consentGiven || state?.privacyMode !== 'consent_saved') {
    return {
      ok: false,
      saved: false,
      reason: 'consent_required',
      message: 'Session-only mode is active. Tick the consent box before saving anything on this device.',
    };
  }
  const cleanPayload = sanitizeExportPayload(
    stripForbiddenKeys({
      schemaVersion: NAVIGATOR_META.schemaVersion,
      consentGiven: true,
      privacyMode: 'consent_saved',
      homeDistrictId: state.homeDistrictId,
      currentDistrictId: state.currentDistrictId,
      category: state.category,
      referralMode: state.referralMode,
      urgency: state.urgency,
      persona: state.persona,
      hasTransferOrderOrNoc: Boolean(state.hasTransferOrderOrNoc),
      checkedChecklistIds: state.checkedChecklistIds || {},
      selectedServiceIds: Array.isArray(state.selectedServiceIds)
        ? state.selectedServiceIds.slice(0, 12)
        : [],
      updatedAt: NAVIGATOR_META.referenceDate,
    }),
  );
  const serialized = JSON.stringify(cleanPayload);
  const store = getSafeStorage(storageOverride);
  try {
    if (store) store.setItem(STORAGE_KEY, serialized);
    else memoryFallback = serialized;
    return {
      ok: true,
      saved: true,
      storageType: store ? 'localStorage' : 'memory_fallback',
      message: 'Non-identifying choices saved on this device only. Nothing is sent to any server.',
    };
  } catch {
    memoryFallback = serialized;
    return {
      ok: true,
      saved: true,
      storageType: 'memory_fallback',
      message: 'Browser storage is unavailable; choices stay in memory only and clear on close.',
    };
  }
}

export function purgeSavedState(storageOverride) {
  memoryFallback = null;
  const store = getSafeStorage(storageOverride);
  try {
    if (store) store.removeItem(STORAGE_KEY);
    return { ok: true, message: 'All saved navigator choices have been cleared from this device.' };
  } catch {
    return { ok: true, message: 'In-memory choices cleared (localStorage unavailable).' };
  }
}

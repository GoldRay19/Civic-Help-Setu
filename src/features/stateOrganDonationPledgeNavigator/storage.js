/**
 * storage.js
 *
 * Opt-in browser localStorage helper for Issue #6443.
 *
 * Privacy defaults:
 * - Persistence is OFF by default.
 * - Forbidden PII/health/submission keys are stripped before save AND on load.
 * - Supports SSR and blocked/unavailable storage gracefully.
 */

import { stripForbiddenKeys } from './privacy.js';
import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs_state_organ_donation_pledge_navigator_v1';

export function getDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    persistLocally: false,
    stateCode: 'DL',
    customStateName: '',
    district: '',
    serviceId: 'new_pledge_online',
    departmentId: 'all',
    completedChecklistIds: [],
    referenceNotes: [],
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadSavedState(storageOverride) {
  const store = getSafeStorage(storageOverride);
  if (!store) return getDefaultPersistedState();

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return getDefaultPersistedState();
    const parsed = stripForbiddenKeys(JSON.parse(raw));
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return getDefaultPersistedState();
    }
    if (parsed.persistLocally !== true) {
      return getDefaultPersistedState();
    }

    return {
      schemaVersion: SCHEMA_VERSION,
      persistLocally: true,
      stateCode: typeof parsed.stateCode === 'string' ? parsed.stateCode : 'DL',
      customStateName:
        typeof parsed.customStateName === 'string' ? parsed.customStateName : '',
      district: typeof parsed.district === 'string' ? parsed.district : '',
      serviceId:
        typeof parsed.serviceId === 'string' ? parsed.serviceId : 'new_pledge_online',
      departmentId:
        typeof parsed.departmentId === 'string' ? parsed.departmentId : 'all',
      completedChecklistIds: Array.isArray(parsed.completedChecklistIds)
        ? parsed.completedChecklistIds.filter((id) => typeof id === 'string')
        : [],
      referenceNotes: Array.isArray(parsed.referenceNotes)
        ? parsed.referenceNotes.map((entry) => stripForbiddenKeys(entry))
        : [],
    };
  } catch {
    return getDefaultPersistedState();
  }
}

export function saveStateIfOptedIn(state, storageOverride) {
  const store = getSafeStorage(storageOverride);
  if (!store) return false;

  try {
    if (!state?.persistLocally) {
      store.removeItem(STORAGE_KEY);
      return false;
    }

    const sanitized = stripForbiddenKeys({
      schemaVersion: SCHEMA_VERSION,
      persistLocally: true,
      stateCode: state.stateCode || 'DL',
      customStateName: state.customStateName || '',
      district: state.district || '',
      serviceId: state.serviceId || 'new_pledge_online',
      departmentId: state.departmentId || 'all',
      completedChecklistIds: Array.isArray(state.completedChecklistIds)
        ? state.completedChecklistIds
        : [],
      referenceNotes: Array.isArray(state.referenceNotes) ? state.referenceNotes : [],
    });

    store.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedState(storageOverride) {
  const store = getSafeStorage(storageOverride);
  if (!store) return false;
  try {
    store.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

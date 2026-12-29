/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction and safe in-memory fallback when browser storage is restricted (#6454).
 */

import { MAX_LOCAL_PREP_ENTRIES, SCHEMA_VERSION } from './schema.js';
import { sanitizePrepEntryForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs_property_reg_nav_v1';

let memoryFallback = null;

function getSafeStorage() {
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

export function getDefaultNavigatorState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'maharashtra',
    localityTier: 'municipal_corporation',
    deedType: 'sale_deed',
    buyerProfile: 'standard_individual',
    declaredConsideration: '5000000',
    guidelineValue: '4800000',
    usesPoa: false,
    checkedSteps: [],
    prepEntries: [],
  };
}

export function loadNavigatorState() {
  const defaults = getDefaultNavigatorState();
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const prepEntries = Array.isArray(parsed.prepEntries)
      ? parsed.prepEntries.slice(0, MAX_LOCAL_PREP_ENTRIES).map(sanitizePrepEntryForStorage)
      : [];

    const checkedSteps = Array.isArray(parsed.checkedSteps)
      ? parsed.checkedSteps.filter((id) => typeof id === 'string').slice(0, 30)
      : [];

    return {
      schemaVersion: SCHEMA_VERSION,
      stateId: typeof parsed.stateId === 'string' ? parsed.stateId : defaults.stateId,
      localityTier:
        typeof parsed.localityTier === 'string' ? parsed.localityTier : defaults.localityTier,
      deedType: typeof parsed.deedType === 'string' ? parsed.deedType : defaults.deedType,
      buyerProfile:
        typeof parsed.buyerProfile === 'string' ? parsed.buyerProfile : defaults.buyerProfile,
      declaredConsideration:
        typeof parsed.declaredConsideration === 'string'
          ? parsed.declaredConsideration
          : defaults.declaredConsideration,
      guidelineValue:
        typeof parsed.guidelineValue === 'string' ? parsed.guidelineValue : defaults.guidelineValue,
      usesPoa: Boolean(parsed.usesPoa),
      checkedSteps,
      prepEntries,
    };
  } catch {
    return defaults;
  }
}

export function saveNavigatorState(state) {
  const defaults = getDefaultNavigatorState();
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    stateId: typeof state?.stateId === 'string' ? state.stateId : defaults.stateId,
    localityTier:
      typeof state?.localityTier === 'string' ? state.localityTier : defaults.localityTier,
    deedType: typeof state?.deedType === 'string' ? state.deedType : defaults.deedType,
    buyerProfile:
      typeof state?.buyerProfile === 'string' ? state.buyerProfile : defaults.buyerProfile,
    declaredConsideration:
      typeof state?.declaredConsideration === 'string'
        ? state.declaredConsideration
        : defaults.declaredConsideration,
    guidelineValue:
      typeof state?.guidelineValue === 'string' ? state.guidelineValue : defaults.guidelineValue,
    usesPoa: Boolean(state?.usesPoa),
    checkedSteps: Array.isArray(state?.checkedSteps)
      ? state.checkedSteps.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    prepEntries: Array.isArray(state?.prepEntries)
      ? state.prepEntries.slice(0, MAX_LOCAL_PREP_ENTRIES).map(sanitizePrepEntryForStorage)
      : [],
  };

  const serialized = JSON.stringify(safePayload);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage' };
    } catch {
      memoryFallback = serialized;
      return { persisted: false, backend: 'memory' };
    }
  }
  memoryFallback = serialized;
  return { persisted: false, backend: 'memory' };
}

export function clearNavigatorState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in locked-down browsers.
    }
  }
}

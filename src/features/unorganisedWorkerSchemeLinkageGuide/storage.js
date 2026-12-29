/**
 * @file storage.js
 * @description Consent-gated, offline-first local draft storage with automatic
 * pre-save redaction and safe in-memory fallback (#6945).
 * Writes ZERO data unless consentGiven === true.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_unorganised_worker_scheme_linkage_guide_v1';
const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveGuideState(state, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
    };
  }

  const { draft: redactedDraft, redactedFields } = redactDraftObject({
    jurisdictionId: state?.jurisdictionId || 'national_central',
    tierId: state?.tierId || 'central',
    areaType: state?.areaType || 'urban',
    workerCategoryId: state?.workerCategoryId || 'general_unorganised',
    taskId: state?.taskId || 'profile_correction',
    hasEshramUan: Boolean(state?.hasEshramUan),
    hasStateBoardCard: Boolean(state?.hasStateBoardCard),
    otpAccessLost: Boolean(state?.otpAccessLost),
    moneyDemanded: Boolean(state?.moneyDemanded),
    checkedDocIds: Array.isArray(state?.checkedDocIds)
      ? state.checkedDocIds.filter((id) => typeof id === 'string')
      : [],
    notes: state?.notes || '',
    followUpNote: state?.followUpNote || '',
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
  });

  const serialized = JSON.stringify(redactedDraft);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'localStorage', redactedFields };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'memory', redactedFields };
    }
  }

  memoryFallback.set(STORAGE_KEY, serialized);
  return { saved: true, storageMode: 'memory', redactedFields };
}

export function loadGuideState() {
  const storage = getStorage();
  let raw;
  if (storage) {
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      raw = memoryFallback.get(STORAGE_KEY) || null;
    }
  } else {
    raw = memoryFallback.get(STORAGE_KEY) || null;
  }

  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.consentGiven !== true) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearGuideState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage deletion errors in restricted contexts.
    }
  }
  return { cleared: true };
}

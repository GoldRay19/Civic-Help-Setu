/**
 * @file storage.js
 * @description Consent-gated, offline-first local draft storage with automatic
 * pre-save PII/credential redaction and safe in-memory fallback when
 * localStorage is unavailable or blocked (#7334). Writes ZERO data without
 * explicit user consent.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_beneficiary_data_correction_hub_v1';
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

export function saveHubState(state, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
    };
  }

  const { draft: redactedDraft, redactedFields } = redactDraftObject({
    jurisdictionId: state?.jurisdictionId || 'central_all_india',
    schemeId: state?.schemeId || 'pm_kisan',
    mismatchType: state?.mismatchType || 'name',
    channelId: state?.channelId || 'online_self_service',
    dataCondition: state?.dataCondition || 'conflicting',
    submissionDate: state?.submissionDate || '',
    priorUpdatesCount:
      state?.priorUpdatesCount === '' || state?.priorUpdatesCount === undefined
        ? ''
        : String(state.priorUpdatesCount),
    checkedDocIds: Array.isArray(state?.checkedDocIds)
      ? state.checkedDocIds.filter((id) => typeof id === 'string')
      : [],
    checkedStepIds: Array.isArray(state?.checkedStepIds)
      ? state.checkedStepIds.filter((id) => typeof id === 'string')
      : [],
    notes: state?.notes || '',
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

export function loadHubState() {
  let raw = null;
  const storage = getStorage();
  if (storage) {
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw && memoryFallback.has(STORAGE_KEY)) {
    raw = memoryFallback.get(STORAGE_KEY);
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consentGiven !== true) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearHubState() {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors during purge.
    }
  }
  memoryFallback.delete(STORAGE_KEY);
  return { cleared: true };
}

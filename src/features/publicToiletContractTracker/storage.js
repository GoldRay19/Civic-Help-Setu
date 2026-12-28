/**
 * @file storage.js
 * @description Consent-gated, offline-first local draft storage with automatic
 * pre-save redaction and safe in-memory fallback when localStorage is blocked
 * (#7327). Writes ZERO data unless the user explicitly opts in.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_public_toilet_contract_tracker_v1';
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

export function saveTrackerState(state, { consentGiven = false } = {}) {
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
    ownershipId: state?.ownershipId || 'municipal_public',
    categoryId: state?.categoryId || 'unusable_facility',
    tierId: state?.tierId || 'city',
    firstReportedDate: state?.firstReportedDate || '',
    checkedEvidenceIds: Array.isArray(state?.checkedEvidenceIds)
      ? state.checkedEvidenceIds.filter((id) => typeof id === 'string')
      : [],
    disclosureStates:
      state?.disclosureStates && typeof state.disclosureStates === 'object'
        ? state.disclosureStates
        : {},
    followUpHistory: Array.isArray(state?.followUpHistory)
      ? state.followUpHistory.filter((item) => item && typeof item === 'object')
      : [],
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

export function loadTrackerState() {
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

export function clearTrackerState() {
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

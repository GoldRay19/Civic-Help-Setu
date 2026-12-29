/**
 * @file storage.js
 * @description Consent-gated, offline-first local storage for redacted draft
 * notes and the local-only streetlight status tracker (#7332). Writes ZERO data
 * unless the user explicitly opts in, and falls back to memory when storage is
 * blocked or unavailable.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_streetlight_hazard_escalation_v1';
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
    issueCategoryId: state?.issueCategoryId || 'single_pole_outage',
    ownershipId: state?.ownershipId || 'municipal_ulb',
    assetRef: state?.assetRef || '',
    ward: state?.ward || '',
    corridor: state?.corridor || '',
    observedDate: state?.observedDate || '',
    priorFailures: Number.isFinite(Number(state?.priorFailures))
      ? Math.max(0, Math.min(50, Math.floor(Number(state.priorFailures))))
      : 0,
    notes: state?.notes || '',
    checkedEvidenceIds: Array.isArray(state?.checkedEvidenceIds)
      ? state.checkedEvidenceIds.filter((id) => typeof id === 'string')
      : [],
    trackerEntries: Array.isArray(state?.trackerEntries)
      ? state.trackerEntries.slice(0, 30)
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

export function loadGuideState() {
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

export function clearGuideState() {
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

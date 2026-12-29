/**
 * @file storage.js
 * @description Consent-gated, offline-first local draft storage with automatic
 * pre-save redaction and safe in-memory fallback when localStorage is blocked
 * (#7333). Writes ZERO data unless the user explicitly opts in.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_public_market_licence_eviction_nav_v1';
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

export function saveNavigatorState(state, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
    };
  }

  const { draft: redactedDraft, redactedFields } = redactDraftObject({
    jurisdictionId: state?.jurisdictionId || 'national_framework',
    marketTypeId: state?.marketTypeId || 'municipal_retail',
    issueTypeId: state?.issueTypeId || 'licence_renewal',
    noticeTypeId: state?.noticeTypeId || 'none',
    noticeDate: state?.noticeDate || '',
    responseDeadlineDate: state?.responseDeadlineDate || '',
    previousFee: state?.previousFee || '',
    demandedFee: state?.demandedFee || '',
    hasCircularCitation: state?.hasCircularCitation || 'unknown',
    notes: state?.notes || '',
    checkedDocIds: Array.isArray(state?.checkedDocIds)
      ? state.checkedDocIds.filter((id) => typeof id === 'string')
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

export function loadNavigatorState() {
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

export function clearNavigatorState() {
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

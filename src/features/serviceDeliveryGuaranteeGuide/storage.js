/**
 * @file storage.js
 * @description Consent-gated, offline-first local draft storage with automatic
 * pre-save redaction and safe in-memory fallback when localStorage is blocked
 * (#6949). Writes ZERO data unless the user explicitly opts in.
 */

import { redactDraftObject } from './privacy.js';

const STORAGE_KEY = 'chs_service_delivery_guarantee_guide_v1';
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
    notes: state?.notes || '',
    serviceNote: state?.serviceNote || '',
    checkedDocIds: Array.isArray(state?.checkedDocIds)
      ? state.checkedDocIds.filter((id) => typeof id === 'string')
      : [],
    stateId: state?.stateId || 'national_generic',
    tierId: state?.tierId || 'state',
    serviceCategory: state?.serviceCategory || 'revenue_certificates',
    applicationStage: state?.applicationStage || 'overdue_no_order',
    submissionDate: state?.submissionDate || '',
    notifiedDays:
      typeof state?.notifiedDays === 'string' || typeof state?.notifiedDays === 'number'
        ? String(state.notifiedDays)
        : '',
  });

  const payload = {
    version: 1,
    consentGiven: true,
    officialStatus: 'local_draft_not_submitted',
    savedAt: new Date().toISOString().slice(0, 10),
    data: redactedDraft,
  };

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return {
        saved: true,
        storageMode: 'localStorage',
        redactedFields,
        payload,
      };
    } catch {
      memoryFallback.set(STORAGE_KEY, payload);
      return {
        saved: true,
        storageMode: 'memory',
        redactedFields,
        payload,
      };
    }
  }

  memoryFallback.set(STORAGE_KEY, payload);
  return {
    saved: true,
    storageMode: 'memory',
    redactedFields,
    payload,
  };
}

export function loadGuideState() {
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.consentGiven && parsed?.data && typeof parsed.data === 'object') {
          return {
            ...parsed,
            data: redactDraftObject(parsed.data).draft,
          };
        }
      }
    } catch {
      return null;
    }
  }
  return memoryFallback.get(STORAGE_KEY) || null;
}

export function clearGuideState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browsers.
    }
  }
}

/**
 * @file storage.js
 * @description Consent-gated, offline-first local storage for the Legal Aid
 * Application Readiness and Case Document Organiser (#7505). Writes ZERO bytes
 * until the user explicitly opts in, strips disallowed upload/credential keys,
 * redacts sensitive strings before persistence, and falls back safely to memory.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_legal_aid_app_organiser_v1';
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

export function saveOrganiserState(state, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
    };
  }

  const { draft: redactedDraft, redactedFields, strippedKeys } = redactDraftObject({
    jurisdictionId: state?.jurisdictionId || 'national_central',
    tierId: state?.tierId || 'district',
    activeRoleId: state?.activeRoleId || 'applicant',
    categoryId: state?.categoryId || 'unsure',
    matterTypeId: state?.matterTypeId || 'civil_property',
    stageId: state?.stageId || 'stage-intake',
    hearingDate: state?.hearingDate || '',
    slotStates: state?.slotStates && typeof state.slotStates === 'object' ? state.slotStates : {},
    customSlots: Array.isArray(state?.customSlots) ? state.customSlots : [],
    ambiguityItems: Array.isArray(state?.ambiguityItems) ? state.ambiguityItems : [],
    revisionLog: Array.isArray(state?.revisionLog) ? state.revisionLog.slice(-30) : [],
    generalNotes: state?.generalNotes || '',
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
  });

  const serialized = JSON.stringify(redactedDraft);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return {
        saved: true,
        storageMode: 'localStorage',
        redactedFields,
        strippedKeys,
      };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return {
        saved: true,
        storageMode: 'memory',
        redactedFields,
        strippedKeys,
      };
    }
  }

  memoryFallback.set(STORAGE_KEY, serialized);
  return {
    saved: true,
    storageMode: 'memory',
    redactedFields,
    strippedKeys,
  };
}

export function loadOrganiserState() {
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

export function clearOrganiserState() {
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

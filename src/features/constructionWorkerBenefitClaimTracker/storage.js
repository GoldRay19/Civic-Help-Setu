/**
 * @file storage.js
 * @description Consent-gated, offline-first local draft storage with automatic
 * pre-save redaction and safe in-memory fallback (#6944).
 * Writes ZERO data unless consentGiven === true.
 */

import { redactDraftObject, stripDisallowedUploadFields } from './privacy.js';

export const STORAGE_KEY = 'chs_construction_worker_benefit_claim_tracker_v1';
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

  const { strippedKeys } = stripDisallowedUploadFields(state);
  const { draft: redactedDraft, redactedFields } = redactDraftObject({
    jurisdictionId: state?.jurisdictionId || 'maharashtra',
    tierId: state?.tierId || 'state',
    areaType: state?.areaType || 'urban',
    tradeId: state?.tradeId || 'mason',
    workflowId: state?.workflowId || 'new_registration',
    benefitCategoryId: state?.benefitCategoryId || 'education',
    workerAge: state?.workerAge ?? '',
    workedDaysLast12Months: state?.workedDaysLast12Months ?? '',
    hasWorkCert: Boolean(state?.hasWorkCert),
    hasActiveCard: Boolean(state?.hasActiveCard),
    lastRenewalDate: state?.lastRenewalDate || '',
    claimSubmittedDate: state?.claimSubmittedDate || '',
    currentStatusCode: state?.currentStatusCode || 'not_started',
    interStateMigration: Boolean(state?.interStateMigration),
    moneyDemanded: Boolean(state?.moneyDemanded),
    emergencyIncident: Boolean(state?.emergencyIncident),
    checkedDocIds: Array.isArray(state?.checkedDocIds)
      ? state.checkedDocIds.filter((id) => typeof id === 'string')
      : [],
    claimMilestones: Array.isArray(state?.claimMilestones) ? state.claimMilestones : [],
    notes: state?.notes || '',
    followUpNote: state?.followUpNote || '',
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
  });
  const allRedactedFields = Array.from(new Set([...strippedKeys, ...redactedFields]));

  const serialized = JSON.stringify(redactedDraft);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'localStorage', redactedFields: allRedactedFields };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'memory', redactedFields: allRedactedFields };
    }
  }

  memoryFallback.set(STORAGE_KEY, serialized);
  return { saved: true, storageMode: 'memory', redactedFields: allRedactedFields };
}

export function loadTrackerState() {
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

export function clearTrackerState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore deletion errors in restricted browser environments.
    }
  }
  return { cleared: true };
}

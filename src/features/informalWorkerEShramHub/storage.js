/**
 * @file storage.js
 * @description Strictly opt-in, consent-gated localStorage persistence for the
 * Informal Worker e-Shram Profile Correction and Benefit Discovery hub (#7298).
 *
 * - Writes ZERO bytes unless `consentToPersist === true`.
 * - Redacts and strips disallowed keys before persisting.
 * - Falls back cleanly to in-memory storage during SSR or when storage throws.
 * - Provides one-click wipe clearing both localStorage and memory fallback.
 */

import { stripDisallowedFields } from './privacy.js';
import { createDefaultHubState } from './schema.js';

export const STORAGE_KEY = 'chs_informal_worker_eshram_hub_v1';

let memoryFallback = null;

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

/**
 * Loads persisted state if available; returns clean defaults otherwise.
 */
export function loadHubState() {
  const defaults = createDefaultHubState();
  const storage = getStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    const sanitized = stripDisallowedFields(parsed);
    return {
      ...defaults,
      ...sanitized,
      checkedEvidenceIds: Array.isArray(sanitized.checkedEvidenceIds)
        ? sanitized.checkedEvidenceIds
        : [],
      followUps: Array.isArray(sanitized.followUps) ? sanitized.followUps : [],
      gapReports: Array.isArray(sanitized.gapReports) ? sanitized.gapReports : [],
      adminOverrides:
        sanitized.adminOverrides && typeof sanitized.adminOverrides === 'object'
          ? sanitized.adminOverrides
          : {},
      adminAuditLog: Array.isArray(sanitized.adminAuditLog)
        ? sanitized.adminAuditLog
        : [],
    };
  } catch {
    return defaults;
  }
}

/**
 * Saves state ONLY when explicit consent is enabled; clears saved data if consent is withdrawn.
 */
export function saveHubState(state) {
  if (!state || state.consentToPersist !== true) {
    clearHubStorage();
    return { saved: false, reason: 'consent_not_granted' };
  }
  const cleanPayload = stripDisallowedFields(state);
  const serialized = JSON.stringify(cleanPayload);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      memoryFallback = null;
      return { saved: true, backend: 'localStorage' };
    } catch {
      memoryFallback = serialized;
      return { saved: true, backend: 'memory' };
    }
  }
  memoryFallback = serialized;
  return { saved: true, backend: 'memory' };
}

/**
 * Permanently clears saved state from both localStorage and the in-memory fallback.
 */
export function clearHubStorage() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }
}

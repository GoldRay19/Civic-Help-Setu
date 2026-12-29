/**
 * @file storage.js
 * @description Consent-gated offline-first localStorage persistence with
 * automatic pre-save redaction, one-click purge, and in-memory fallback for
 * the RTI Application Fee Exemption and First Appeal Preparation Assistant (#7306).
 *
 * Zero writes occur to localStorage until the citizen explicitly opts in.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_rti_fee_exemption_first_appeal_v1';
export const ADMIN_STORAGE_KEY = 'chs_rti_fee_exemption_admin_audit_v1';

let memoryStore = {};

function getSafeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const testKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadGuideState() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore[STORAGE_KEY];
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? redactDraftObject(parsed) : null;
  } catch {
    return null;
  }
}

export function saveGuideState(state, { hasConsent = false } = {}) {
  if (!hasConsent) {
    return { saved: false, reason: 'consent_required' };
  }
  const safePayload = redactDraftObject({
    ...state,
    savedAt: new Date().toISOString(),
  });
  const serialized = JSON.stringify(safePayload);
  const storage = getSafeStorage();
  try {
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    } else {
      memoryStore[STORAGE_KEY] = serialized;
    }
    return { saved: true, reason: 'ok' };
  } catch {
    memoryStore[STORAGE_KEY] = serialized;
    return { saved: false, reason: 'storage_unavailable_memory_fallback' };
  }
}

export function clearGuideState() {
  const storage = getSafeStorage();
  try {
    if (storage) storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsers.
  }
  delete memoryStore[STORAGE_KEY];
  return { cleared: true };
}

export function loadAdminAuditLog() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(ADMIN_STORAGE_KEY) : memoryStore[ADMIN_STORAGE_KEY];
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? redactDraftObject(parsed) : [];
  } catch {
    return [];
  }
}

export function saveAdminAuditLog(entries = [], { hasConsent = false } = {}) {
  if (!hasConsent) return { saved: false, reason: 'consent_required' };
  const serialized = JSON.stringify(redactDraftObject(entries));
  const storage = getSafeStorage();
  try {
    if (storage) {
      storage.setItem(ADMIN_STORAGE_KEY, serialized);
    } else {
      memoryStore[ADMIN_STORAGE_KEY] = serialized;
    }
    return { saved: true };
  } catch {
    memoryStore[ADMIN_STORAGE_KEY] = serialized;
    return { saved: false };
  }
}

export function clearAdminAuditLog() {
  const storage = getSafeStorage();
  try {
    if (storage) storage.removeItem(ADMIN_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
  delete memoryStore[ADMIN_STORAGE_KEY];
  return { cleared: true };
}

/**
 * Privacy-safe local storage helper for Issue #5484.
 *
 * - Stores records strictly on the user's device (localStorage).
 * - Gracefully degrades to in-memory storage when localStorage is unavailable or blocked.
 * - Scrubs/rejects any entry containing forbidden biometric data, Aadhaar numbers,
 *   OTPs, PINs, passwords, or bank login details before saving or loading.
 */

import { detectForbiddenSensitiveData } from './recoveryEngine.js';

export const STORAGE_KEY = 'civic-help-setu.pension-lc-recovery.v1';

const memoryFallback = {
  records: [],
  checkedSteps: {},
};

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}.__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeRecordsList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object')
    .filter((item) => {
      const check = detectForbiddenSensitiveData({
        acknowledgementRef: item.acknowledgementRef || '',
        failureMessage: item.failureMessage || '',
        previousAuthority: item.previousAuthority || '',
        currentAuthority: item.currentAuthority || '',
      });
      return !check.blocked;
    })
    .map((item) => ({
      ...item,
      biometricDataStored: false,
      paymentGuaranteed: false,
      eligibilityInferred: false,
    }));
}

export function loadGuideState() {
  const storage = getSafeStorage();
  if (!storage) {
    return {
      records: [...memoryFallback.records],
      checkedSteps: { ...memoryFallback.checkedSteps },
      storageAvailable: false,
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { records: [], checkedSteps: {}, storageAvailable: true };
    }
    const parsed = JSON.parse(raw);
    const records = sanitizeRecordsList(parsed?.records);
    const checkedSteps =
      parsed?.checkedSteps && typeof parsed.checkedSteps === 'object'
        ? parsed.checkedSteps
        : {};
    return { records, checkedSteps, storageAvailable: true };
  } catch {
    return { records: [], checkedSteps: {}, storageAvailable: true };
  }
}

export function saveGuideState({ records = [], checkedSteps = {} } = {}) {
  const safeRecords = sanitizeRecordsList(records);
  const safeCheckedSteps =
    checkedSteps && typeof checkedSteps === 'object' ? checkedSteps : {};

  memoryFallback.records = safeRecords;
  memoryFallback.checkedSteps = { ...safeCheckedSteps };

  const storage = getSafeStorage();
  if (!storage) {
    return { saved: true, persistedToDisk: false, records: safeRecords };
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: new Date().toISOString(),
        biometricDataStored: false,
        records: safeRecords,
        checkedSteps: safeCheckedSteps,
      }),
    );
    return { saved: true, persistedToDisk: true, records: safeRecords };
  } catch {
    return { saved: true, persistedToDisk: false, records: safeRecords };
  }
}

export function clearGuideState() {
  memoryFallback.records = [];
  memoryFallback.checkedSteps = {};
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browsing modes.
    }
  }
}

/**
 * Privacy-safe local storage helper for Issue #5504.
 *
 * - Stores records strictly on the user's device (localStorage).
 * - Gracefully degrades to in-memory storage when localStorage is unavailable or blocked.
 * - Scrubs/rejects any entry containing forbidden biometric data, Aadhaar numbers,
 *   OTPs, PINs, passwords, or bank login details before saving or loading.
 * - Sanitizes all loaded text fields and URLs to protect against tampered localStorage.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { detectForbiddenSensitiveData } from './recoveryEngine.js';

export const STORAGE_KEY = 'civic-help-setu.pension-lc-recovery.v1';

const memoryFallback = {
  records: [],
  checkedSteps: {},
  largeText: false,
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
      id: sanitizePlainText(item.id || '', { max: 80, multiline: false }),
      submissionDate: sanitizePlainText(item.submissionDate || '', { max: 20, multiline: false }),
      acknowledgementRef: sanitizePlainText(item.acknowledgementRef || '', {
        max: 64,
        multiline: false,
      }),
      pathwayId: sanitizePlainText(item.pathwayId || '', { max: 80, multiline: false }),
      pathwayLabel: sanitizePlainText(item.pathwayLabel || '', { max: 140, multiline: false }),
      administrationCategory: sanitizePlainText(item.administrationCategory || '', {
        max: 40,
        multiline: false,
      }),
      issuingAuthority: sanitizePlainText(item.issuingAuthority || '', {
        max: 160,
        multiline: false,
      }),
      channelId: sanitizePlainText(item.channelId || '', { max: 80, multiline: false }),
      channelLabel: sanitizePlainText(item.channelLabel || '', { max: 140, multiline: false }),
      failureCategory: sanitizePlainText(item.failureCategory || '', {
        max: 60,
        multiline: false,
      }),
      failureMessage: sanitizePlainText(item.failureMessage || '', { max: 320, multiline: false }),
      previousAuthority: sanitizePlainText(item.previousAuthority || '', {
        max: 120,
        multiline: false,
      }),
      currentAuthority: sanitizePlainText(item.currentAuthority || '', {
        max: 120,
        multiline: false,
      }),
      sourceUrl: safeHttpUrl(item.sourceUrl || ''),
      lastVerifiedDate: sanitizePlainText(item.lastVerifiedDate || '', {
        max: 20,
        multiline: false,
      }),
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
      largeText: Boolean(memoryFallback.largeText),
      storageAvailable: false,
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { records: [], checkedSteps: {}, largeText: false, storageAvailable: true };
    }
    const parsed = JSON.parse(raw);
    const records = sanitizeRecordsList(parsed?.records);
    const checkedSteps =
      parsed?.checkedSteps && typeof parsed.checkedSteps === 'object'
        ? parsed.checkedSteps
        : {};
    const largeText = Boolean(parsed?.largeText);
    return { records, checkedSteps, largeText, storageAvailable: true };
  } catch {
    return { records: [], checkedSteps: {}, largeText: false, storageAvailable: true };
  }
}

export function saveGuideState({ records = [], checkedSteps = {}, largeText = false } = {}) {
  const safeRecords = sanitizeRecordsList(records);
  const safeCheckedSteps =
    checkedSteps && typeof checkedSteps === 'object' ? checkedSteps : {};
  const safeLargeText = Boolean(largeText);

  memoryFallback.records = safeRecords;
  memoryFallback.checkedSteps = { ...safeCheckedSteps };
  memoryFallback.largeText = safeLargeText;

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
        largeText: safeLargeText,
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
  memoryFallback.largeText = false;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browsing modes.
    }
  }
}

/**
 * @file storage.js
 * @description Consent-gated `localStorage` persistence for the Cremation and Burial
 * Ground Service Transparency Directory (#7326).
 *
 * Guarantees:
 * - ZERO writes before explicit user consent.
 * - Automatic pre-save redaction on every stored string field.
 * - Immediate purge on consent withdrawal / clear.
 * - Safe in-memory fallback when `localStorage` is unavailable or blocked.
 */

import { redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'chs_cremation_burial_transparency_directory_v1';
const memoryFallback = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeEntries(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : `log_${Math.random().toString(36).slice(2, 8)}`,
      date: typeof item.date === 'string' ? item.date : '',
      category: typeof item.category === 'string' ? item.category : 'inaccurate_directory_listing',
      facilityLabel: redactSensitiveText(item.facilityLabel || '').text,
      note: redactSensitiveText(item.note || '').text,
      dataKind: 'user_local_note',
      isOfficialLiveStatus: false,
    }));
}

export function loadLocalLog() {
  const storage = getBrowserStorage();
  let raw;
  let storageMode = 'memory';
  if (storage) {
    try {
      raw = storage.getItem(STORAGE_KEY);
      storageMode = 'localStorage';
    } catch {
      raw = memoryFallback.get(STORAGE_KEY) || null;
    }
  } else {
    raw = memoryFallback.get(STORAGE_KEY) || null;
  }

  if (!raw) {
    return { consentGiven: false, entries: [], storageMode };
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      consentGiven: Boolean(parsed?.consentGiven),
      entries: sanitizeEntries(parsed?.entries),
      storageMode,
    };
  } catch {
    return { consentGiven: false, entries: [], storageMode };
  }
}

export function saveLocalLog(entries, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
    };
  }

  const payload = JSON.stringify({
    version: 1,
    consentGiven: true,
    entries: sanitizeEntries(entries),
  });

  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, payload);
      return { saved: true, reason: null, storageMode: 'localStorage' };
    } catch {
      memoryFallback.set(STORAGE_KEY, payload);
      return { saved: true, reason: 'fallback_memory', storageMode: 'memory' };
    }
  }

  memoryFallback.set(STORAGE_KEY, payload);
  return { saved: true, reason: 'fallback_memory', storageMode: 'memory' };
}

export function clearLocalLog() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors during cleanup
    }
  }
  return { cleared: true };
}

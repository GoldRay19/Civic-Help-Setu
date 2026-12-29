/**
 * @file storage.js
 * @description Consent-gated, offline-first local storage adapter for
 * Government Hostel Safety and Grievance Escalation Portal Guide (#7304).
 *
 * Guarantees:
 * - Zero writes to localStorage unless explicit user consent is true
 * - Automatic pre-save sanitization and PII redaction
 * - Safe recovery from malformed JSON or restricted storage environments
 * - One-click clear and fallback to in-memory storage when unavailable
 */

import { sanitizeStateForPersistence } from './privacy.js';

export const STORAGE_KEY = 'chs_govt_hostel_safety_grievance_portal_v1';

let memoryFallback = null;

function resolveStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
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
 * Saves sanitized state locally only when consent === true.
 * Returns status object so the UI can give transparent feedback.
 */
export function savePortalState(state, { consent = false, storage } = {}) {
  if (!consent) {
    return { saved: false, mode: 'none', reason: 'consent_required' };
  }
  const safePayload = sanitizeStateForPersistence(state);
  const serialized = JSON.stringify({
    version: 1,
    savedAt: new Date().toISOString(),
    data: safePayload,
  });

  const store = resolveStorage(storage);
  if (!store) {
    memoryFallback = serialized;
    return { saved: true, mode: 'memory', reason: 'storage_unavailable_fallback' };
  }

  try {
    store.setItem(STORAGE_KEY, serialized);
    return { saved: true, mode: 'localStorage', reason: 'ok' };
  } catch {
    memoryFallback = serialized;
    return { saved: true, mode: 'memory', reason: 'storage_write_failed_fallback' };
  }
}

/**
 * Loads and re-sanitizes saved portal state. Recovers gracefully from corrupt data.
 */
export function loadPortalState({ storage } = {}) {
  const store = resolveStorage(storage);
  let raw = null;
  let source = 'none';

  if (store) {
    try {
      raw = store.getItem(STORAGE_KEY);
      source = 'localStorage';
    } catch {
      raw = memoryFallback;
      source = raw ? 'memory' : 'none';
    }
  } else if (memoryFallback) {
    raw = memoryFallback;
    source = 'memory';
  }

  if (!raw) {
    return { found: false, corrupted: false, source: 'none', data: null };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return { found: false, corrupted: true, source, data: null };
    }
    return {
      found: true,
      corrupted: false,
      source,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      data: sanitizeStateForPersistence(parsed.data),
    };
  } catch {
    // Clear corrupt entry safely if possible
    if (store) {
      try {
        store.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal errors
      }
    }
    memoryFallback = null;
    return { found: false, corrupted: true, source, data: null };
  }
}

/**
 * Clears all locally persisted state immediately (used by Reset & Withdraw Consent).
 */
export function clearPortalState({ storage } = {}) {
  memoryFallback = null;
  const store = resolveStorage(storage);
  if (!store) return { cleared: true, mode: 'memory' };
  try {
    store.removeItem(STORAGE_KEY);
    return { cleared: true, mode: 'localStorage' };
  } catch {
    return { cleared: true, mode: 'memory' };
  }
}

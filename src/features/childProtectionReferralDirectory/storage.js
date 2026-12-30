/**
 * @file storage.js
 * @description Strictly opt-in local browser storage helper for non-identifying
 * workflow preferences and session follow-up reminders (#6899).
 *
 * Guarantees:
 * - Zero storage writes on initial render (only writes when user explicitly opts in).
 * - Sanitizes and screens out PII before reading or writing.
 * - Tolerates SSR, disabled storage, quota errors, and corrupted JSON safely.
 * - Supports immediate full wipe for shared-device safety.
 */

import { sanitizeStoredState } from './privacy.js';

export const STORAGE_KEY = 'chs_child_protection_referral_dir_v1';

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

/**
 * Load previously opted-in non-identifying state, or null if absent/corrupt/unsafe.
 * @returns {object|null}
 */
export function loadOptInState() {
  const store = getStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return sanitizeStoredState(parsed);
  } catch {
    return null;
  }
}

/**
 * Persist sanitized non-identifying state ONLY when optedIn is true.
 * Removes stored data when optedIn is false.
 * @param {object} state
 * @param {boolean} optedIn
 * @returns {{ ok: boolean, saved: boolean, error: string }}
 */
export function saveOptInState(state, optedIn = false) {
  const store = getStorage();
  if (!store) {
    return { ok: false, saved: false, error: 'Browser storage is unavailable in this environment.' };
  }
  if (!optedIn) {
    try {
      store.removeItem(STORAGE_KEY);
      return { ok: true, saved: false, error: '' };
    } catch {
      return { ok: false, saved: false, error: 'Could not clear browser storage.' };
    }
  }
  const clean = sanitizeStoredState(state);
  if (!clean) {
    return { ok: false, saved: false, error: 'No valid non-identifying state to store.' };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { ok: true, saved: true, error: '' };
  } catch {
    return {
      ok: false,
      saved: false,
      error: 'Unable to save locally (browser storage may be blocked or full).',
    };
  }
}

/**
 * Immediately delete all locally saved state for this directory.
 * @returns {{ ok: boolean }}
 */
export function clearAllLocalDirectoryState() {
  const store = getStorage();
  if (!store) return { ok: true };
  try {
    store.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

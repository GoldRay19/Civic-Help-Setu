/**
 * @file storage.js
 * @description Consent-gated local storage persistence for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 *
 * OFF by default: writes ZERO bytes to localStorage unless explicit user consent
 * is enabled. Sanitizes and strips disallowed keys before saving, falls back to
 * in-memory state if localStorage throws/is unavailable, and wipes cleanly on
 * consent withdrawal or clear.
 */

import { stripDisallowedKeys } from './privacy.js';
import { validateGuideState } from './schema.js';

export const STORAGE_KEY = 'chs_govt_recruitment_correction_dv_planner_v1';

let memoryFallback = null;

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveGuideState(rawState, consentGiven = false) {
  if (!consentGiven) {
    clearGuideState();
    return { saved: false, mode: 'none' };
  }
  const normalized = validateGuideState(stripDisallowedKeys(rawState));
  const payload = JSON.stringify({
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
    state: normalized,
  });

  const store = getSafeLocalStorage();
  if (!store) {
    memoryFallback = payload;
    return { saved: true, mode: 'memory' };
  }
  try {
    store.setItem(STORAGE_KEY, payload);
    memoryFallback = null;
    return { saved: true, mode: 'localStorage' };
  } catch {
    memoryFallback = payload;
    return { saved: true, mode: 'memory' };
  }
}

export function loadGuideState() {
  let raw;
  const store = getSafeLocalStorage();
  if (store) {
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch {
      raw = memoryFallback;
    }
  } else {
    raw = memoryFallback;
  }
  if (!raw) return { consentGiven: false, state: null };

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.consentGiven !== true || !parsed.state) {
      return { consentGiven: false, state: null };
    }
    return {
      consentGiven: true,
      state: validateGuideState(stripDisallowedKeys(parsed.state)),
    };
  } catch {
    clearGuideState();
    return { consentGiven: false, state: null };
  }
}

export function clearGuideState() {
  memoryFallback = null;
  const store = getSafeLocalStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage denial errors safely during cleanup.
  }
}

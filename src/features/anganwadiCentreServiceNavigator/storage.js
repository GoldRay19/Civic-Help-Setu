/**
 * @file storage.js
 * @description Opt-in consent-gated localStorage persistence for non-sensitive
 * preferences and unsent grievance preparation notes (#7865).
 *
 * Guarantees:
 * - Zero writes occur before explicit user opt-in (`consent === true`).
 * - Disallowed upload/photo keys are stripped and all text is redacted before write.
 * - Handles unavailable, blocked, or corrupted storage safely with in-memory fallback.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_anganwadi_centre_service_navigator_v1';

let memoryFallback = null;

function getSafeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadNavigatorState() {
  const storage = getSafeStorage();
  if (!storage) {
    return memoryFallback ? { ...memoryFallback } : { state: null, corrupted: false };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: null, corrupted: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { state: null, corrupted: true };
    }
    const { draft } = redactDraftObject(parsed);
    return { state: draft, corrupted: false };
  } catch {
    return { state: null, corrupted: true };
  }
}

export function saveNavigatorState(payload, { consent = false } = {}) {
  if (!consent) {
    return { saved: false, reason: 'consent_required', redactedFields: [] };
  }

  const { draft, redactedFields } = redactDraftObject({
    ...payload,
    savedAt: new Date().toISOString().slice(0, 10),
  });

  const storage = getSafeStorage();
  if (!storage) {
    memoryFallback = { state: draft, corrupted: false };
    return { saved: true, storage: 'memory', redactedFields };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return { saved: true, storage: 'localStorage', redactedFields };
  } catch {
    memoryFallback = { state: draft, corrupted: false };
    return { saved: false, reason: 'storage_unavailable', redactedFields };
  }
}

export function clearNavigatorState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (!storage) return { cleared: true };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}

/**
 * @file storage.js
 * @description Consent-gated, redacted local-only persistence with safe
 * in-memory fallback for SSR or restricted browser storage environments.
 * Nothing is written to localStorage unless explicit storage consent is true.
 */

import { sanitizePayload } from './privacy.js';
import { createDefaultNavigatorState, normalizeNavigatorState } from './schema.js';

export const STORAGE_KEY = 'chs_gov_apprenticeship_navigator_7300_v1';

let memoryFallback = null;

function getSafeLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const store = window.localStorage;
    const probeKey = '__chs_probe_7300__';
    store.setItem(probeKey, '1');
    store.removeItem(probeKey);
    return store;
  } catch {
    return null;
  }
}

export function loadNavigatorState() {
  const store = getSafeLocalStorage();
  if (store) {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (raw) {
        return normalizeNavigatorState(JSON.parse(raw));
      }
    } catch {
      // Ignore corrupt persisted payload and return defaults.
    }
  }
  if (memoryFallback) {
    return normalizeNavigatorState(memoryFallback);
  }
  return createDefaultNavigatorState();
}

export function saveNavigatorState(nextState) {
  const normalized = normalizeNavigatorState(nextState);
  if (!normalized.storageConsent) {
    clearNavigatorStorage();
    return { saved: false, storage: 'consent_disabled' };
  }
  const sanitized = sanitizePayload(normalized);
  const store = getSafeLocalStorage();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      memoryFallback = sanitized;
      return { saved: true, storage: 'localStorage' };
    } catch {
      memoryFallback = sanitized;
      return { saved: false, storage: 'memory_fallback' };
    }
  }
  memoryFallback = sanitized;
  return { saved: false, storage: 'memory_fallback' };
}

export function clearNavigatorStorage() {
  memoryFallback = null;
  const store = getSafeLocalStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors on clear.
    }
  }
  return createDefaultNavigatorState();
}

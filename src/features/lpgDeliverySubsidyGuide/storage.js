/**
 * @file storage.js
 * @description Offline-first local draft persistence for the LPG Delivery Exception &
 * Subsidy Status Troubleshooting Guide (#6126). Falls back safely to memory when
 * localStorage is unavailable (SSR, private mode, storage quota errors).
 * All strings are redacted before writing.
 */

import { redactObjectStrings, scanObjectForSensitiveData } from './privacy.js';

export const DRAFT_STORAGE_KEY = 'civic_lpg_delivery_subsidy_draft_v1';
const memoryStore = new Map();

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${DRAFT_STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Graceful fallback when storage is blocked or unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function loadDraftState(key = DRAFT_STORAGE_KEY) {
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryStore.get(key) || null;
    if (!raw) return { draft: null, storageMode: mode, recovered: false, error: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { draft: null, storageMode: mode, recovered: false, error: 'Saved draft format was invalid.' };
    }
    return {
      draft: redactObjectStrings(parsed),
      storageMode: mode,
      recovered: true,
      error: null,
    };
  } catch {
    return {
      draft: null,
      storageMode: mode,
      recovered: false,
      error: 'Saved draft could not be read and was safely ignored.',
    };
  }
}

export function saveDraftState(draft, key = DRAFT_STORAGE_KEY) {
  const { driver, mode } = resolveStorage();
  const safeDraft = redactObjectStrings({
    ...draft,
    savedAt: draft?.savedAt || new Date().toISOString().slice(0, 10),
  });
  const findings = scanObjectForSensitiveData(safeDraft);
  if (findings.length > 0) {
    return {
      saved: false,
      storageMode: mode,
      error: 'Draft contained sensitive patterns that could not be safely stored.',
    };
  }

  try {
    const serialized = JSON.stringify(safeDraft);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
    return { saved: true, storageMode: mode, draft: safeDraft, error: null };
  } catch {
    memoryStore.set(key, JSON.stringify(safeDraft));
    return {
      saved: true,
      storageMode: 'memory',
      draft: safeDraft,
      error: 'Browser storage was full or blocked; draft kept for this session only.',
    };
  }
}

export function clearDraftState(key = DRAFT_STORAGE_KEY) {
  const { driver, mode } = resolveStorage();
  try {
    if (driver) driver.removeItem(key);
    memoryStore.delete(key);
    return { cleared: true, storageMode: mode };
  } catch {
    memoryStore.delete(key);
    return { cleared: true, storageMode: 'memory' };
  }
}

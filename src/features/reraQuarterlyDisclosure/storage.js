/**
 * @file storage.js
 * @description Offline-first local browser persistence for the RERA Project Quarterly
 * Disclosure Completeness and Buyer Query Workbench (#6129). Registered in
 * `privacyConsentService.js` (`USER_DATA_STORES`) and `cloudRecords.js` as device-only.
 */

import { redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'civicbridge_rera_quarterly_disclosures_v1';

const memoryFallback = new Map();

function resolveStorage(explicitStorage) {
  if (explicitStorage && typeof explicitStorage.getItem === 'function') {
    return { driver: explicitStorage, mode: 'custom' };
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fallback to in-memory storage in private/restricted/SSR contexts.
  }
  return { driver: null, mode: 'memory' };
}

function scrubDraftFields(state) {
  if (!state || typeof state !== 'object') return {};
  const next = { ...state };
  if (next.draft && typeof next.draft === 'object') {
    next.draft = {
      ...next.draft,
      userNotes: redactSensitiveText(next.draft.userNotes || '').text,
      gapSummary: redactSensitiveText(next.draft.gapSummary || '').text,
      projectTitle: redactSensitiveText(next.draft.projectTitle || '').text,
      projectRef: redactSensitiveText(next.draft.projectRef || '').text,
    };
  }
  if (Array.isArray(next.userNotes)) {
    next.userNotes = next.userNotes.map((entry) => ({
      ...entry,
      text: redactSensitiveText(entry.text || '').text,
      sourceKind: 'user_entered',
    }));
  }
  return next;
}

export function loadWorkbenchState(explicitStorage) {
  const { driver, mode } = resolveStorage(explicitStorage);
  try {
    const raw = driver ? driver.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY) || null;
    if (!raw) return { state: null, storageMode: mode, recovered: false };
    const parsed = JSON.parse(raw);
    return { state: parsed, storageMode: mode, recovered: true };
  } catch {
    return { state: null, storageMode: mode, recovered: false, corrupt: true };
  }
}

export function saveWorkbenchState(state, explicitStorage) {
  const { driver, mode } = resolveStorage(explicitStorage);
  const sanitized = scrubDraftFields(state);
  const serialized = JSON.stringify({
    ...sanitized,
    savedAt: new Date().toISOString(),
    schemaVersion: 1,
  });
  try {
    if (driver) {
      driver.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback.set(STORAGE_KEY, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(STORAGE_KEY, serialized);
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearWorkbenchState(explicitStorage) {
  memoryFallback.delete(STORAGE_KEY);
  const { driver } = resolveStorage(explicitStorage);
  if (driver) {
    try {
      driver.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors.
    }
  }
}

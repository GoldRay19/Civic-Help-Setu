/**
 * @file storage.js
 * @description Local-only browser persistence with SSR/private-mode memory
 * fallback and automatic redaction for the Land Records Mutation and Revenue
 * Appeal Workflow (#7275). Zero data is transmitted to any backend.
 */

import { sanitizeDraftForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs:land-mutation-revenue-appeal:v1';

let memoryFallback = null;

export function createEmptyDraft() {
  return {
    schemaVersion: '1.0.0',
    dataKind: 'local_draft_unverified',
    stateId: 'UP',
    triggerId: 'inheritance',
    postureId: 'undisputed',
    anchorDate: '',
    docChecks: {},
    checkpointStatuses: {},
    hearingChecks: {},
    notes: [],
    updatedAt: '',
  };
}

function getSafeLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls) return null;
    const probeKey = `${STORAGE_KEY}:probe`;
    ls.setItem(probeKey, '1');
    ls.removeItem(probeKey);
    return ls;
  } catch {
    return null;
  }
}

/**
 * Loads and validates the saved local draft. Returns `{ draft, storageMode, warning }`.
 */
export function loadLocalDraft() {
  const ls = getSafeLocalStorage();
  if (!ls) {
    return {
      draft: memoryFallback ? sanitizeDraftForStorage(memoryFallback) : createEmptyDraft(),
      storageMode: 'memory',
      warning: 'Browser localStorage is unavailable (private mode or restricted environment). Notes stay in memory for this session only.',
    };
  }

  try {
    const raw = ls.getItem(STORAGE_KEY);
    if (!raw) {
      return { draft: createEmptyDraft(), storageMode: 'localStorage', warning: '' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        draft: createEmptyDraft(),
        storageMode: 'localStorage',
        warning: 'Saved local draft was unreadable and has been reset cleanly.',
      };
    }
    return {
      draft: sanitizeDraftForStorage(parsed),
      storageMode: 'localStorage',
      warning: '',
    };
  } catch {
    return {
      draft: createEmptyDraft(),
      storageMode: 'localStorage',
      warning: 'Could not parse prior local draft; starting fresh without losing official guidance.',
    };
  }
}

/**
 * Redacts and saves the local draft. Falls back to memory if quota/access fails.
 */
export function saveLocalDraft(draft) {
  const clean = sanitizeDraftForStorage(draft);
  const ls = getSafeLocalStorage();
  if (!ls) {
    memoryFallback = clean;
    return {
      ok: true,
      storageMode: 'memory',
      draft: clean,
      warning: 'Saved in temporary session memory only; export a copy before leaving.',
    };
  }

  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(clean));
    memoryFallback = null;
    return { ok: true, storageMode: 'localStorage', draft: clean, warning: '' };
  } catch {
    memoryFallback = clean;
    return {
      ok: false,
      storageMode: 'memory',
      draft: clean,
      warning: 'Browser storage quota reached or blocked. Kept in memory for this session — please export or delete old notes.',
    };
  }
}

/**
 * Clears all locally stored drafts for this workflow.
 */
export function clearLocalDraft() {
  memoryFallback = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors on restricted storage
    }
  }
  return createEmptyDraft();
}

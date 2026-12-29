/**
 * @file storage.js
 * @description Versioned localStorage persistence for the Urban Slum Rehabilitation
 * Survey, Objection and Allotment Record Navigator (#6439) with corrupt-payload
 * recovery, session-only mode, and SSR/private-browsing in-memory fallback.
 */

import { CATALOG_REFERENCE_DATE } from './catalog.js';
import { createEmptyDraft, normalizeDraftState } from './schemas.js';

export const STORAGE_KEY = 'civic_help_setu.urban_slum_rehab_navigator.v1';

let memoryStore = null;

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}.__probe__`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function resetMemoryStoreForTests() {
  memoryStore = null;
}

/**
 * Load persisted draft state safely.
 *
 * @param {string} defaultAsOfDate
 * @returns {{ status: 'empty' | 'ok' | 'recovered' | 'memory-fallback', draft: object, warning: string }}
 */
export function loadNavigatorDraft(defaultAsOfDate = CATALOG_REFERENCE_DATE) {
  const storage = getSafeLocalStorage();
  if (!storage) {
    if (memoryStore) {
      const normalized = normalizeDraftState(memoryStore, defaultAsOfDate);
      return {
        status: 'memory-fallback',
        draft: normalized.draft,
        warning: 'Browser local storage is unavailable; notes remain in memory for this session only.',
      };
    }
    return {
      status: 'memory-fallback',
      draft: createEmptyDraft(defaultAsOfDate),
      warning: 'Browser local storage is unavailable; notes remain in memory for this session only.',
    };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      status: 'memory-fallback',
      draft: createEmptyDraft(defaultAsOfDate),
      warning: 'Unable to read local storage; using temporary in-memory state.',
    };
  }

  if (!rawText) {
    return {
      status: 'empty',
      draft: createEmptyDraft(defaultAsOfDate),
      warning: '',
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup error on locked storage
    }
    return {
      status: 'recovered',
      draft: createEmptyDraft(defaultAsOfDate),
      warning: 'Saved local draft was corrupted and has been cleared safely.',
    };
  }

  const normalized = normalizeDraftState(parsed, defaultAsOfDate);
  if (normalized.recovered) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup error
    }
    return {
      status: 'recovered',
      draft: normalized.draft,
      warning: normalized.reason,
    };
  }

  return {
    status: 'ok',
    draft: normalized.draft,
    warning: '',
  };
}

/**
 * Save draft state respecting session-only mode and storage errors.
 *
 * @param {object} draft
 * @returns {{ persisted: boolean, mode: 'localStorage' | 'session-only' | 'memory-fallback', warning: string }}
 */
export function saveNavigatorDraft(draft) {
  const normalized = normalizeDraftState(draft, CATALOG_REFERENCE_DATE).draft;
  const payload = {
    ...normalized,
    updatedAt: new Date().toISOString(),
  };

  if (payload.preferences.sessionOnly) {
    memoryStore = payload;
    const storage = getSafeLocalStorage();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failure
      }
    }
    return {
      persisted: false,
      mode: 'session-only',
      warning: '',
    };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    memoryStore = payload;
    return {
      persisted: false,
      mode: 'memory-fallback',
      warning: 'Browser local storage is unavailable; changes are held in memory only.',
    };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    memoryStore = null;
    return {
      persisted: true,
      mode: 'localStorage',
      warning: '',
    };
  } catch {
    memoryStore = payload;
    return {
      persisted: false,
      mode: 'memory-fallback',
      warning: 'Local storage quota or access blocked saving; changes are held in memory only.',
    };
  }
}

/**
 * Clear all persisted and in-memory draft data for this feature.
 */
export function clearNavigatorDraft() {
  memoryStore = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure
    }
  }
}

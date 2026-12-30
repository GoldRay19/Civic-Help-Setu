/**
 * @file storage.js
 * @description Privacy-minimized, memory-only-by-default storage for Issue #8036.
 * Only non-sensitive filters and redacted local community leads are saved if the user
 * explicitly opts in. Falls back gracefully on blocked storage, corrupt JSON,
 * schema mismatch, or QuotaExceededError.
 */

import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  STATE_OPTIONS,
  CATEGORY_IDS,
  validateCommunityLeadInput,
} from './schema.js';

const MAX_STORED_LEADS = 25;

let memoryFallbackState = createDefaultPersistedState();

export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    filters: {
      category: 'all',
      stateCode: 'ALL',
      freshness: 'all',
      query: '',
    },
    communityLeads: [],
  };
}

function getLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeStoredFilters(raw = {}) {
  const category = raw.category === 'all' || CATEGORY_IDS.includes(raw.category) ? raw.category : 'all';
  const stateCode = STATE_OPTIONS.some((s) => s.code === raw.stateCode) ? raw.stateCode : 'ALL';
  const freshness = ['all', 'fresh', 'aging_or_stale', 'unavailable'].includes(raw.freshness)
    ? raw.freshness
    : 'all';
  const query = typeof raw.query === 'string' ? raw.query.slice(0, 120) : '';
  return { category, stateCode, freshness, query };
}

function sanitizeStoredLead(raw, referenceDate) {
  if (!raw || typeof raw !== 'object') return null;
  const result = validateCommunityLeadInput(
    {
      ...raw,
      notes: raw.serviceDescription ?? raw.notes ?? '',
      confirmedNoVictimPii: true,
    },
    { referenceDate }
  );
  if (!result.valid || !result.sanitized) return null;
  return {
    ...result.sanitized,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : result.sanitized.id,
  };
}

/**
 * Loads saved opt-in state from localStorage or falls back cleanly to defaults.
 * @param {{ referenceDate?: string }} [options]
 * @returns {{ state: object, storageNotice: string }}
 */
export function loadDirectoryState({ referenceDate } = {}) {
  const store = getLocalStorage();
  if (!store) {
    return {
      state: {
        ...memoryFallbackState,
        filters: { ...memoryFallbackState.filters },
        communityLeads: [...memoryFallbackState.communityLeads],
      },
      storageNotice: '',
    };
  }

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createDefaultPersistedState(), storageNotice: '' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return {
        state: createDefaultPersistedState(),
        storageNotice: 'Saved local preferences used an older or invalid format and were reset safely to memory-only mode.',
      };
    }

    if (!parsed.consentToStoreLocally) {
      return { state: createDefaultPersistedState(), storageNotice: '' };
    }

    const leads = Array.isArray(parsed.communityLeads)
      ? parsed.communityLeads
          .map((item) => sanitizeStoredLead(item, referenceDate))
          .filter(Boolean)
          .slice(0, MAX_STORED_LEADS)
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        filters: sanitizeStoredFilters(parsed.filters),
        communityLeads: leads,
      },
      storageNotice: '',
    };
  } catch {
    return {
      state: createDefaultPersistedState(),
      storageNotice: 'Local browser storage could not be read. Continuing in memory-only mode.',
    };
  }
}

/**
 * Saves state only when `consentToStoreLocally` is true; otherwise deletes stored data.
 * @param {object} nextState
 * @returns {{ persisted: boolean, storageNotice: string }}
 */
export function saveDirectoryState(nextState) {
  const normalized = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: Boolean(nextState?.consentToStoreLocally),
    filters: sanitizeStoredFilters(nextState?.filters),
    communityLeads: Array.isArray(nextState?.communityLeads)
      ? nextState.communityLeads.slice(0, MAX_STORED_LEADS)
      : [],
  };

  memoryFallbackState = normalized;
  const store = getLocalStorage();

  if (!normalized.consentToStoreLocally) {
    if (store) {
      try {
        store.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage removal restrictions
      }
    }
    return { persisted: false, storageNotice: '' };
  }

  if (!store) {
    return {
      persisted: false,
      storageNotice: 'Browser storage is unavailable; keeping changes in memory for this session only.',
    };
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { persisted: true, storageNotice: '' };
  } catch {
    return {
      persisted: false,
      storageNotice: 'Browser storage quota exceeded or blocked; keeping changes in memory for this session only.',
    };
  }
}

/**
 * Immediately clears both in-memory fallback and localStorage key.
 */
export function clearDirectoryState() {
  memoryFallbackState = createDefaultPersistedState();
  const store = getLocalStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal restrictions
  }
}

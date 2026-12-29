/**
 * @file storage.js
 * @description Offline-first browser storage with automatic pre-save redaction,
 * corrupt-JSON recovery, and SSR-safe in-memory fallback for the PDS Ration
 * Portability and Entitlement Dispute Assistant (#7274).
 */

import {
  ALLOWED_CARD_CATEGORIES,
  ALLOWED_ISSUE_TYPES,
  SCHEMA_VERSION,
} from './schema.js';
import { sanitizeFollowUpForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs_pds_ration_portability_assistant_v1';

const DEFAULT_STATE = {
  schemaVersion: SCHEMA_VERSION,
  homeStateId: 'mh',
  destinationStateId: 'mh',
  issueType: 'portability',
  cardCategory: 'unknown',
  checkedEvidenceIds: [],
  followUpEntries: [],
};

let memoryFallback = null;

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Loads saved local state safely; recovers cleanly if JSON is corrupted.
 */
export function loadAssistantState() {
  const store = getStorage();
  let raw = null;
  if (store) {
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch {
      return { ...DEFAULT_STATE };
    }
  } else if (memoryFallback) {
    raw = memoryFallback;
  }
  if (!raw) return { ...DEFAULT_STATE };

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };

    return {
      schemaVersion: SCHEMA_VERSION,
      homeStateId: typeof parsed.homeStateId === 'string' ? parsed.homeStateId : 'mh',
      destinationStateId: typeof parsed.destinationStateId === 'string' ? parsed.destinationStateId : 'mh',
      issueType: ALLOWED_ISSUE_TYPES.includes(parsed.issueType) ? parsed.issueType : 'portability',
      cardCategory: ALLOWED_CARD_CATEGORIES.includes(parsed.cardCategory) ? parsed.cardCategory : 'unknown',
      checkedEvidenceIds: Array.isArray(parsed.checkedEvidenceIds)
        ? parsed.checkedEvidenceIds.filter((x) => typeof x === 'string').slice(0, 30)
        : [],
      followUpEntries: Array.isArray(parsed.followUpEntries)
        ? parsed.followUpEntries.slice(0, 100).map(sanitizeFollowUpForStorage)
        : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

/**
 * Persists redacted state locally.
 */
export function saveAssistantState(nextState) {
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    homeStateId: typeof nextState.homeStateId === 'string' ? nextState.homeStateId : 'mh',
    destinationStateId: typeof nextState.destinationStateId === 'string' ? nextState.destinationStateId : 'mh',
    issueType: ALLOWED_ISSUE_TYPES.includes(nextState.issueType) ? nextState.issueType : 'portability',
    cardCategory: ALLOWED_CARD_CATEGORIES.includes(nextState.cardCategory) ? nextState.cardCategory : 'unknown',
    checkedEvidenceIds: Array.isArray(nextState.checkedEvidenceIds)
      ? nextState.checkedEvidenceIds.filter((x) => typeof x === 'string').slice(0, 30)
      : [],
    followUpEntries: Array.isArray(nextState.followUpEntries)
      ? nextState.followUpEntries.slice(0, 100).map(sanitizeFollowUpForStorage)
      : [],
  };

  const serialized = JSON.stringify(safePayload);
  const store = getStorage();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      return true;
    } catch {
      memoryFallback = serialized;
      return false;
    }
  }
  memoryFallback = serialized;
  return true;
}

/**
 * Clears all saved local state for this assistant.
 */
export function clearAssistantState() {
  memoryFallback = null;
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors on restricted browsers
    }
  }
}

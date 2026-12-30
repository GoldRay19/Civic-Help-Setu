/**
 * @file storage.js
 * @description Memory-only default persistence with explicit opt-in allowlisted
 * localStorage saving for Issue #8095.
 *
 * Security & privacy invariants:
 * - `consentToStoreLocally` defaults to `false` (memory-only mode).
 * - Only non-sensitive selection/checklist fields are ever persisted when opted in.
 * - Free-text reports, private loss-prep notes, tracking references, and correction
 *   drafts are NEVER written to `localStorage`.
 * - Corrupted JSON, schema mismatches, blocked storage, and QuotaExceededError
 *   gracefully fall back to memory-only mode with a user-visible notice.
 */

import {
  DEFAULT_NAVIGATOR_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateNavigatorInput,
} from './schema.js';
import { CLAIM_PATHWAY_IDS } from './schema.js';
import { CLAIM_PATHWAYS } from './sources.js';

const VALID_DOC_IDS = new Set(
  CLAIM_PATHWAYS.filter((p) => CLAIM_PATHWAY_IDS.includes(p.id)).flatMap((p) =>
    p.documents.map((d) => d.id),
  ),
);

export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    navigatorInput: { ...DEFAULT_NAVIGATOR_INPUT },
    lowBandwidthMode: false,
    checkedDocIds: [],
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function sanitizeCheckedDocIds(rawIds) {
  if (!Array.isArray(rawIds)) return [];
  return [...new Set(rawIds.filter((id) => typeof id === 'string' && VALID_DOC_IDS.has(id)))];
}

/**
 * Loads allowlisted persisted settings if previously opted in; defaults cleanly to memory-only.
 * @param {Storage | null} [storageOverride]
 * @returns {{ state: object, storageMode: 'memory' | 'localStorage', notice: string }}
 */
export function loadPersistedState(storageOverride) {
  const fallback = createDefaultPersistedState();
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return {
      state: fallback,
      storageMode: 'memory',
      notice: 'Browser storage unavailable — running in memory-only mode.',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: fallback,
      storageMode: 'memory',
      notice: 'Browser storage blocked — running in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: fallback, storageMode: 'memory', notice: '' };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearPersistedState(storage);
    return {
      state: fallback,
      storageMode: 'memory',
      notice: 'Saved local data was corrupted and was safely reset to memory-only mode.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    clearPersistedState(storage);
    return {
      state: fallback,
      storageMode: 'memory',
      notice: 'Saved local data version did not match and was safely reset to memory-only mode.',
    };
  }

  if (parsed.consentToStoreLocally !== true) {
    clearPersistedState(storage);
    return { state: fallback, storageMode: 'memory', notice: '' };
  }

  return {
    state: {
      schemaVersion: SCHEMA_VERSION,
      consentToStoreLocally: true,
      navigatorInput: validateNavigatorInput(parsed.navigatorInput),
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      checkedDocIds: sanitizeCheckedDocIds(parsed.checkedDocIds),
    },
    storageMode: 'localStorage',
    notice: 'Restored non-sensitive filter preferences and checklist ticks from local browser storage.',
  };
}

/**
 * Saves ONLY allowlisted non-sensitive settings when consentToStoreLocally === true.
 * Deletes localStorage immediately if consent is false.
 * @param {object} nextState
 * @param {Storage | null} [storageOverride]
 * @returns {{ saved: boolean, storageMode: 'memory' | 'localStorage', notice: string }}
 */
export function savePersistedState(nextState, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!nextState || nextState.consentToStoreLocally !== true) {
    clearPersistedState(storage);
    return { saved: false, storageMode: 'memory', notice: '' };
  }

  if (!storage) {
    return {
      saved: false,
      storageMode: 'memory',
      notice: 'Browser storage unavailable — keeping selections in memory only.',
    };
  }

  const allowlistedPayload = {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    navigatorInput: validateNavigatorInput(nextState.navigatorInput),
    lowBandwidthMode: Boolean(nextState.lowBandwidthMode),
    checkedDocIds: sanitizeCheckedDocIds(nextState.checkedDocIds),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(allowlistedPayload));
    return {
      saved: true,
      storageMode: 'localStorage',
      notice: 'Saved allowlisted preferences locally (notes and reports are never saved).',
    };
  } catch (err) {
    const isQuota =
      err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      saved: false,
      storageMode: 'memory',
      notice: isQuota
        ? 'Browser storage quota exceeded — fell back to memory-only mode.'
        : 'Browser storage write blocked — fell back to memory-only mode.',
    };
  }
}

/**
 * Immediately removes the feature key from localStorage if accessible.
 * @param {Storage | null} [storageOverride]
 * @returns {boolean}
 */
export function clearPersistedState(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

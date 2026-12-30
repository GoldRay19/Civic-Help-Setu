/**
 * @file storage.js
 * @description Memory-only by default, explicit-opt-in local storage for non-identity
 * navigation selections only (#8099).
 *
 * Guarantees:
 * - Zero network requests.
 * - Memory-only unless `consent: true` is explicitly selected by the user.
 * - NEVER persists free-text notes, unverified submission text, identity document numbers,
 *   immigration status, or worker lists.
 * - Gracefully recovers from corrupted JSON, version mismatch, quota, or blocked storage.
 */

import { DEFAULT_INPUT, NAVIGATOR_META, validateNavigatorInput } from './schema.js';
import { redactSensitiveText, stripDisallowedKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_migrant_navigator_v1';
export const STORAGE_SCHEMA_VERSION = NAVIGATOR_META.schemaVersion;

let memorySnapshot = null;

function getSafeLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
      return null;
    }
    return ls;
  } catch {
    return null;
  }
}

/**
 * Produces a strictly minimized, non-identity snapshot suitable for optional local persistence.
 * Free-text notes and rumour-check drafts are intentionally excluded.
 */
export function buildMinimizedSnapshot(raw = {}) {
  const stripped = stripDisallowedKeys(raw);
  const { normalized } = validateNavigatorInput(stripped, {
    sanitizeText: redactSensitiveText,
  });
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    stateId: normalized.stateId,
    districtHint: normalized.districtHint,
    establishmentSphere: normalized.establishmentSphere,
    disruptionType: normalized.disruptionType,
    docAvailability: normalized.docAvailability,
    serviceFilter: normalized.serviceFilter,
    immediateDanger: normalized.immediateDanger,
    medicalEmergency: normalized.medicalEmergency,
    needShelterTonight: normalized.needShelterTonight,
    checkedAlternativeIds: normalized.checkedAlternativeIds,
    lang: normalized.lang,
  };
}

export function saveNavigatorState(rawState, { consent = false } = {}) {
  const snapshot = buildMinimizedSnapshot(rawState);
  memorySnapshot = snapshot;

  if (!consent) {
    return { saved: false, backend: 'memory', reason: 'consent_required' };
  }

  const ls = getSafeLocalStorage();
  if (!ls) {
    return { saved: true, backend: 'memory', reason: 'storage_unavailable' };
  }

  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return { saved: true, backend: 'localStorage', reason: null };
  } catch {
    return { saved: true, backend: 'memory', reason: 'storage_quota_or_blocked' };
  }
}

export function loadNavigatorState() {
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === STORAGE_SCHEMA_VERSION) {
          return {
            state: buildMinimizedSnapshot(parsed),
            source: 'localStorage',
            warning: null,
          };
        }
        return {
          state: { ...DEFAULT_INPUT },
          source: 'default',
          warning: 'Saved preferences used an older format and were reset safely.',
        };
      }
    } catch {
      return {
        state: memorySnapshot ? { ...DEFAULT_INPUT, ...memorySnapshot } : { ...DEFAULT_INPUT },
        source: memorySnapshot ? 'memory' : 'default',
        warning: 'Browser storage could not be read. Using safe memory-only mode.',
      };
    }
  }
  return {
    state: memorySnapshot ? { ...DEFAULT_INPUT, ...memorySnapshot } : { ...DEFAULT_INPUT },
    source: memorySnapshot ? 'memory' : 'default',
    warning: null,
  };
}

export function clearNavigatorState() {
  memorySnapshot = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore blocked storage removal safely.
    }
  }
  return { cleared: true };
}

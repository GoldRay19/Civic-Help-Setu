/**
 * @file waterbodySafetyStorage.js
 * @description Consent-gated, account-isolated browser storage for Public Waterbody
 * Recreation Safety Notice and Seasonal Access Restriction Directory (#4903).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_waterbody_safety_directory_v1` via
 * `inspectStorageWrite` / `safeStorageWrite` and isolates drafts by `actorId`.
 * Never persists raw bytes, exact GPS coordinates for sensitive zones, Aadhaar,
 * PAN, phone numbers, email, IFSC, or tokens.
 */

import {
  SCHEMA_VERSION,
  detectSensitiveLocationExposure,
  hasForbiddenWaterbodyPII,
  migrateWaterbodySafetyState,
  rollbackWaterbodySafetyState,
} from './waterbodySafetyService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const WATERBODY_SAFETY_STORAGE_KEY = 'chs_waterbody_safety_directory_v1';

function getBrowserStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

function actorBucketKey(actorId) {
  return actorId ? `user:${String(actorId).slice(0, 64)}` : 'guest';
}

function readRootEnvelope(storage) {
  if (!storage) return { version: SCHEMA_VERSION, accounts: {} };
  try {
    const raw = storage.getItem(WATERBODY_SAFETY_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateWaterbodySafetyState(parsed);
      return {
        version: SCHEMA_VERSION,
        accounts: {
          [actorBucketKey(migrated.actorId)]: migrated,
        },
      };
    }
  } catch {
    return { version: SCHEMA_VERSION, accounts: {} };
  }
  return { version: SCHEMA_VERSION, accounts: {} };
}

/**
 * Loads only the active actor's (or guest session's) workspace state; never leaks across accounts.
 */
export function loadWaterbodySafetyState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccountState = envelope.accounts?.[bucket] || null;
  return migrateWaterbodySafetyState(
    rawAccountState ? { ...rawAccountState, actorId } : { actorId }
  );
}

/**
 * Saves sanitized watchlist & checklist state under consent gate + sensitiveStorageGuardService inspection.
 */
export function saveWaterbodySafetyState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const normalized = migrateWaterbodySafetyState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  if (hasForbiddenWaterbodyPII(normalized)) {
    return { ok: false, reason: 'PII_BLOCKED' };
  }

  const locCheck = detectSensitiveLocationExposure(normalized);
  if (locCheck.exposed) {
    return { ok: false, reason: 'SENSITIVE_LOCATION_BLOCKED' };
  }

  const envelope = readRootEnvelope(storage);
  const nextEnvelope = {
    version: SCHEMA_VERSION,
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: normalized,
    },
  };

  const guardCheck = inspectStorageWrite(WATERBODY_SAFETY_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) {
    return {
      ok: false,
      reason: guardCheck.violationType || 'STORAGE_GUARD_BLOCKED',
      patternMatched: guardCheck.patternMatched || null,
    };
  }

  const wrote = safeStorageWrite(WATERBODY_SAFETY_STORAGE_KEY, nextEnvelope, storage);
  return wrote ? { ok: true, state: normalized } : { ok: false, reason: 'WRITE_FAILED' };
}

/**
 * Clears only the specified actor's isolated bucket, or all buckets when clearAll is true.
 */
export function clearWaterbodySafetyState({ storage: customStorage, actorId = null, clearAll = false } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return false;
  if (clearAll) {
    storage.removeItem(WATERBODY_SAFETY_STORAGE_KEY);
    return true;
  }
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  if (!envelope.accounts || !(bucket in envelope.accounts)) return true;
  const remaining = { ...envelope.accounts };
  delete remaining[bucket];
  if (Object.keys(remaining).length === 0) {
    storage.removeItem(WATERBODY_SAFETY_STORAGE_KEY);
    return true;
  }
  return safeStorageWrite(
    WATERBODY_SAFETY_STORAGE_KEY,
    { version: SCHEMA_VERSION, accounts: remaining },
    storage
  );
}

/**
 * Rolls back stored state to v0.9.0 snapshot without dropping checklist or watchlist selections.
 */
export function rollbackStoredWaterbodySafetyState({ storage: customStorage, actorId = null } = {}) {
  const current = loadWaterbodySafetyState({ storage: customStorage, actorId });
  return rollbackWaterbodySafetyState(current);
}

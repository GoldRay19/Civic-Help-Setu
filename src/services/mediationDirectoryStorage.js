/**
 * @file mediationDirectoryStorage.js
 * @description Consent-gated, account-isolated browser storage for Public Community Mediation Centre
 * Directory and Dispute Suitability Triage Guide (#4905).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_mediation_directory_v1` via
 * `inspectStorageWrite` / `safeStorageWrite` and isolates saved drafts by `actorId`.
 * Never persists sensitive PII, Aadhaar, PAN, phone numbers, email, IFSC, or tokens.
 */

import {
  SCHEMA_VERSION,
  hasForbiddenMediationPII,
  migrateMediationDirectoryState,
  rollbackMediationDirectoryState,
} from './mediationDirectoryService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const MEDIATION_DIRECTORY_STORAGE_KEY = 'chs_mediation_directory_v1';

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
    const raw = storage.getItem(MEDIATION_DIRECTORY_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateMediationDirectoryState(parsed);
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
 * Loads only the specified actor's (or guest session's) saved triage & checklist notes.
 */
export function loadMediationDirectoryState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccountState = envelope.accounts?.[bucket] || null;
  return migrateMediationDirectoryState(
    rawAccountState ? { ...rawAccountState, actorId } : { actorId }
  );
}

/**
 * Saves sanitized triage and checklist preparation notes under consent gate + sensitiveStorageGuardService.
 */
export function saveMediationDirectoryState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const normalized = migrateMediationDirectoryState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  if (hasForbiddenMediationPII(normalized)) {
    return { ok: false, reason: 'PII_BLOCKED' };
  }

  const envelope = readRootEnvelope(storage);
  const nextEnvelope = {
    version: SCHEMA_VERSION,
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: normalized,
    },
  };

  const guardCheck = inspectStorageWrite(MEDIATION_DIRECTORY_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) {
    return {
      ok: false,
      reason: guardCheck.violationType || 'STORAGE_GUARD_BLOCKED',
      patternMatched: guardCheck.patternMatched || null,
    };
  }

  const wrote = safeStorageWrite(MEDIATION_DIRECTORY_STORAGE_KEY, nextEnvelope, storage);
  return wrote ? { ok: true, state: normalized } : { ok: false, reason: 'WRITE_FAILED' };
}

/**
 * Clears only the specified actor's isolated bucket, or all buckets when clearAll is true.
 */
export function clearMediationDirectoryState({ storage: customStorage, actorId = null, clearAll = false } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return false;
  if (clearAll) {
    storage.removeItem(MEDIATION_DIRECTORY_STORAGE_KEY);
    return true;
  }
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  if (!envelope.accounts || !(bucket in envelope.accounts)) return true;
  const remaining = { ...envelope.accounts };
  delete remaining[bucket];
  if (Object.keys(remaining).length === 0) {
    storage.removeItem(MEDIATION_DIRECTORY_STORAGE_KEY);
    return true;
  }
  return safeStorageWrite(
    MEDIATION_DIRECTORY_STORAGE_KEY,
    { version: SCHEMA_VERSION, accounts: remaining },
    storage
  );
}

/**
 * Rolls back a stored v1 snapshot into v0 without dropping user checklist selections or notes.
 */
export function rollbackStoredMediationDirectoryState({ storage: customStorage, actorId = null } = {}) {
  const current = loadMediationDirectoryState({ storage: customStorage, actorId });
  return rollbackMediationDirectoryState(current);
}

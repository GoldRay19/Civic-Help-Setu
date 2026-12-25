/**
 * @file cemeteryNavigatorStorage.js
 * @description Consent-gated, account-isolated localStorage adapter for Public Cemetery
 * Land Record, Plot Allocation and Maintenance Grievance Evidence Navigator (#4901).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_cemetery_navigator_v1` via
 * `inspectStorageWrite` / `safeStorageWrite`, isolates drafts per `actorId`,
 * never stores file uploads or raw bytes, and blocks deceased/family PII.
 */

import {
  SCHEMA_VERSION,
  hasForbiddenCemeteryPII,
  hasForbiddenTitleClaimFields,
  migrateCemeteryNavigatorState,
  rollbackCemeteryNavigatorState,
} from './cemeteryNavigatorService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const CEMETERY_NAVIGATOR_STORAGE_KEY = 'chs_cemetery_navigator_v1';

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
    const raw = storage.getItem(CEMETERY_NAVIGATOR_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateCemeteryNavigatorState(parsed);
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

export function loadCemeteryNavigatorState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccountState = envelope.accounts?.[bucket] || null;
  return migrateCemeteryNavigatorState(
    rawAccountState ? { ...rawAccountState, actorId } : { actorId }
  );
}

export function saveCemeteryNavigatorState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  if (hasForbiddenTitleClaimFields(state)) {
    return { ok: false, reason: 'TITLE_CLAIM_BLOCKED' };
  }

  if (hasForbiddenCemeteryPII(state)) {
    return { ok: false, reason: 'PII_BLOCKED' };
  }

  const normalized = migrateCemeteryNavigatorState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  const envelope = readRootEnvelope(storage);
  const nextEnvelope = {
    version: SCHEMA_VERSION,
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: normalized,
    },
  };

  const guardCheck = inspectStorageWrite(CEMETERY_NAVIGATOR_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) {
    return {
      ok: false,
      reason: guardCheck.violationType || 'STORAGE_GUARD_BLOCKED',
      patternMatched: guardCheck.patternMatched || null,
    };
  }

  const wrote = safeStorageWrite(CEMETERY_NAVIGATOR_STORAGE_KEY, nextEnvelope, storage);
  return wrote ? { ok: true, state: normalized } : { ok: false, reason: 'WRITE_FAILED' };
}

export function clearCemeteryNavigatorState({ storage: customStorage, actorId = null, clearAll = false } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return false;
  if (clearAll) {
    storage.removeItem(CEMETERY_NAVIGATOR_STORAGE_KEY);
    return true;
  }
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  if (!envelope.accounts || !(bucket in envelope.accounts)) return true;
  const remaining = { ...envelope.accounts };
  delete remaining[bucket];
  if (Object.keys(remaining).length === 0) {
    storage.removeItem(CEMETERY_NAVIGATOR_STORAGE_KEY);
    return true;
  }
  return safeStorageWrite(
    CEMETERY_NAVIGATOR_STORAGE_KEY,
    { version: SCHEMA_VERSION, accounts: remaining },
    storage
  );
}

export function exportCemeteryNavigatorStorageJson({ storage: customStorage, actorId = null } = {}) {
  const current = loadCemeteryNavigatorState({ storage: customStorage, actorId });
  return JSON.stringify(current, null, 2);
}

export function rollbackStoredCemeteryNavigatorState({ storage: customStorage, actorId = null } = {}) {
  const current = loadCemeteryNavigatorState({ storage: customStorage, actorId });
  return rollbackCemeteryNavigatorState(current);
}

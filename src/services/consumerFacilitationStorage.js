/**
 * @file consumerFacilitationStorage.js
 * @description Consent-gated, account-isolated browser storage for District Consumer
 * Facilitation Centre Service Coverage and Appointment Directory (#6133).
 *
 * Uses allowlisted key `chs_consumer_facilitation_v1` through `inspectStorageWrite`
 * and `safeStorageWrite` (`sensitiveStorageGuardService.js`).
 */

import {
  SCHEMA_VERSION,
  hasForbiddenConsumerPII,
  migrateConsumerFacilitationState,
  rollbackConsumerFacilitationState,
} from './consumerFacilitationService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const CONSUMER_FACILITATION_STORAGE_KEY = 'chs_consumer_facilitation_v1';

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
    const raw = storage.getItem(CONSUMER_FACILITATION_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateConsumerFacilitationState(parsed);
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

export function loadConsumerFacilitationState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccountState = envelope.accounts?.[bucket] || null;
  return migrateConsumerFacilitationState(rawAccountState ? { ...rawAccountState, actorId } : { actorId });
}

export function saveConsumerFacilitationState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const normalized = migrateConsumerFacilitationState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  if (hasForbiddenConsumerPII(normalized)) {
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

  const inspection = inspectStorageWrite(
    CONSUMER_FACILITATION_STORAGE_KEY,
    nextEnvelope,
    'localStorage'
  );
  if (!inspection.allowed) {
    return { ok: false, reason: inspection.violationType || 'STORAGE_BLOCKED', detail: inspection };
  }

  const written = safeStorageWrite(CONSUMER_FACILITATION_STORAGE_KEY, nextEnvelope, storage);
  if (!written) {
    return { ok: false, reason: 'WRITE_FAILED' };
  }
  return { ok: true, state: normalized };
}

export function clearConsumerFacilitationState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return false;
  try {
    const envelope = readRootEnvelope(storage);
    const bucket = actorBucketKey(actorId);
    if (envelope.accounts && Object.prototype.hasOwnProperty.call(envelope.accounts, bucket)) {
      const nextAccounts = { ...envelope.accounts };
      delete nextAccounts[bucket];
      if (Object.keys(nextAccounts).length === 0) {
        storage.removeItem(CONSUMER_FACILITATION_STORAGE_KEY);
      } else {
        storage.setItem(
          CONSUMER_FACILITATION_STORAGE_KEY,
          JSON.stringify({ version: SCHEMA_VERSION, accounts: nextAccounts })
        );
      }
    } else {
      storage.removeItem(CONSUMER_FACILITATION_STORAGE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function exportRollbackSnapshot(state) {
  return rollbackConsumerFacilitationState(state);
}

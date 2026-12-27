/**
 * @file inlandWaterwayStorage.js
 * @description Consent-gated, account-isolated browser storage for Inland Waterway
 * Terminal Facility & Cargo Service Notice Directory (#6225).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_inland_waterway_v1` via
 * `inspectStorageWrite` / `safeStorageWrite`. Never persists PII or restricted
 * navigation/security details.
 */

import {
  DIRECTORY_SCHEMA_VERSION,
  detectRestrictedNavigationDetails,
  hasForbiddenWaterwayPII,
  migrateInlandWaterwayState,
  rollbackInlandWaterwayState,
} from './inlandWaterwayService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const INLAND_WATERWAY_STORAGE_KEY = 'chs_inland_waterway_v1';

function getBrowserStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

function actorBucketKey(actorId) {
  return actorId ? `user:${String(actorId).slice(0, 64)}` : 'guest';
}

function readEnvelope(storage) {
  if (!storage) return { version: DIRECTORY_SCHEMA_VERSION, accounts: {} };
  try {
    const raw = storage.getItem(INLAND_WATERWAY_STORAGE_KEY);
    if (!raw) return { version: DIRECTORY_SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateInlandWaterwayState(parsed);
      return {
        version: DIRECTORY_SCHEMA_VERSION,
        accounts: {
          [actorBucketKey(migrated.actorId)]: migrated,
        },
      };
    }
  } catch {
    return { version: DIRECTORY_SCHEMA_VERSION, accounts: {} };
  }
  return { version: DIRECTORY_SCHEMA_VERSION, accounts: {} };
}

export function loadInlandWaterwayState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccount = envelope.accounts?.[bucket] || null;
  return migrateInlandWaterwayState(rawAccount ? { ...rawAccount, actorId } : { actorId });
}

export function saveInlandWaterwayState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return { ok: false, reason: 'STORAGE_UNAVAILABLE' };

  const normalized = migrateInlandWaterwayState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  const textToCheck = JSON.stringify({
    enquiryDraft: normalized.enquiryDraft,
    savedEnquiries: normalized.savedEnquiries,
  });
  const piiCheck = hasForbiddenWaterwayPII(textToCheck);
  if (piiCheck.hasPII) {
    return { ok: false, reason: 'PII_BLOCKED', details: piiCheck.reasons };
  }
  const restrictedCheck = detectRestrictedNavigationDetails(textToCheck);
  if (restrictedCheck.restricted) {
    return { ok: false, reason: 'RESTRICTED_CONTENT_BLOCKED', details: restrictedCheck.matches };
  }

  const envelope = readEnvelope(storage);
  const nextEnvelope = {
    version: DIRECTORY_SCHEMA_VERSION,
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: normalized,
    },
  };

  const serialized = JSON.stringify(nextEnvelope);
  const inspection = inspectStorageWrite(INLAND_WATERWAY_STORAGE_KEY, serialized);
  if (!inspection.allowed) {
    return { ok: false, reason: 'GUARD_BLOCKED', details: inspection.reasons };
  }

  if (customStorage) {
    customStorage.setItem(INLAND_WATERWAY_STORAGE_KEY, serialized);
    return { ok: true, state: normalized };
  }
  const writeResult = safeStorageWrite(INLAND_WATERWAY_STORAGE_KEY, serialized);
  return writeResult?.allowed ? { ok: true, state: normalized } : { ok: false, reason: 'GUARD_BLOCKED' };
}

export function clearInlandWaterwayState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  const envelope = readEnvelope(storage);
  const nextAccounts = { ...(envelope.accounts || {}) };
  delete nextAccounts[actorBucketKey(actorId)];
  if (Object.keys(nextAccounts).length === 0) {
    storage.removeItem(INLAND_WATERWAY_STORAGE_KEY);
  } else {
    storage.setItem(
      INLAND_WATERWAY_STORAGE_KEY,
      JSON.stringify({ version: DIRECTORY_SCHEMA_VERSION, accounts: nextAccounts })
    );
  }
  return { ok: true };
}

export function rollbackStoredInlandWaterwayState({ storage: customStorage, actorId = null } = {}) {
  const current = loadInlandWaterwayState({ storage: customStorage, actorId });
  return rollbackInlandWaterwayState(current);
}

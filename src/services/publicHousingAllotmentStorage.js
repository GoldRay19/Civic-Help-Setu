/**
 * @file publicHousingAllotmentStorage.js
 * @description Consent-gated, account-isolated localStorage persistence for the
 * Public Housing Allotment Draw Result and Waitlist Correction Explorer (#6130).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_public_housing_allotment_v1` via
 * `inspectStorageWrite` / `safeStorageWrite`.
 * Never persists passwords, OTPs, full IDs, phone numbers, email, IFSC, or raw files.
 */

import {
  SCHEMA_VERSION,
  createDefaultDraftState,
  detectSensitiveData,
  migrateDraftState,
  rollbackDraftState,
} from './publicHousingAllotmentService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY = 'chs_public_housing_allotment_v1';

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
  if (!storage) return { version: SCHEMA_VERSION, accounts: {} };
  try {
    const raw = storage.getItem(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateDraftState(parsed);
      return {
        version: SCHEMA_VERSION,
        accounts: { [actorBucketKey(migrated.actorId)]: migrated },
      };
    }
  } catch {
    return { version: SCHEMA_VERSION, accounts: {} };
  }
  return { version: SCHEMA_VERSION, accounts: {} };
}

/**
 * Loads only the active actor's draft bucket (or guest bucket).
 */
export function loadAllotmentDraftState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccount = envelope.accounts?.[bucket];
  if (!rawAccount) return createDefaultDraftState(actorId);
  return migrateDraftState({ ...rawAccount, actorId });
}

/**
 * Persists draft state only when consent is granted and zero sensitive data is detected.
 */
export function saveAllotmentDraftState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return { ok: false, reason: 'STORAGE_UNAVAILABLE' };

  const rawSensitivity = detectSensitiveData(state);
  if (rawSensitivity.hasSensitiveData) {
    return { ok: false, reason: 'PII_BLOCKED', findings: rawSensitivity.findings };
  }

  const normalized = migrateDraftState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  const sensitivity = detectSensitiveData(normalized);
  if (sensitivity.hasSensitiveData) {
    return { ok: false, reason: 'PII_BLOCKED', findings: sensitivity.findings };
  }

  const envelope = readEnvelope(storage);
  const nextEnvelope = {
    version: SCHEMA_VERSION,
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: normalized,
    },
  };

  const guardCheck = inspectStorageWrite(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) {
    return { ok: false, reason: 'GUARD_BLOCKED', details: guardCheck };
  }

  const wrote = safeStorageWrite(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY, nextEnvelope, storage);
  if (!wrote) {
    return { ok: false, reason: 'WRITE_FAILED' };
  }

  return { ok: true, state: normalized };
}

/**
 * Clears either the active actor's draft bucket or the entire key on consent withdrawal.
 */
export function clearAllotmentDraftState({ storage: customStorage, actorId = null, clearAll = false } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return { ok: false, reason: 'STORAGE_UNAVAILABLE' };

  try {
    if (clearAll) {
      storage.removeItem(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY);
      return { ok: true };
    }
    const envelope = readEnvelope(storage);
    const nextAccounts = { ...(envelope.accounts || {}) };
    delete nextAccounts[actorBucketKey(actorId)];
    if (Object.keys(nextAccounts).length === 0) {
      storage.removeItem(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY);
    } else {
      storage.setItem(
        PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY,
        JSON.stringify({ version: SCHEMA_VERSION, accounts: nextAccounts })
      );
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'CLEAR_FAILED' };
  }
}

export function rollbackStoredAllotmentDraft({ storage: customStorage, actorId = null } = {}) {
  const current = loadAllotmentDraftState({ storage: customStorage, actorId });
  return rollbackDraftState(current);
}

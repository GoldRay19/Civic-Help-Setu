/**
 * @file irrigationCanalStorage.js
 * @description Consent-gated, account-isolated browser storage for Irrigation Canal
 * Public Record and Water-Access Grievance Preparation (#4343).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_irrigation_canal_v1` via
 * `inspectStorageWrite` / `safeStorageWrite` and isolates drafts by `actorId`.
 * Never persists raw file bytes, Aadhaar, PAN, phone numbers, email, IFSC, or tokens.
 */

import {
  SCHEMA_VERSION,
  hasForbiddenCanalPII,
  migrateIrrigationCanalState,
  rollbackIrrigationCanalState,
} from './irrigationCanalService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const IRRIGATION_CANAL_STORAGE_KEY = 'chs_irrigation_canal_v1';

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
    const raw = storage.getItem(IRRIGATION_CANAL_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateIrrigationCanalState(parsed);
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
export function loadIrrigationCanalState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccountState = envelope.accounts?.[bucket] || null;
  const migrated = migrateIrrigationCanalState(
    rawAccountState ? { ...rawAccountState, actorId } : { actorId }
  );
  return migrated;
}

/**
 * Saves sanitized workspace metadata under consent gate + sensitiveStorageGuardService inspection.
 */
export function saveIrrigationCanalState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const normalized = migrateIrrigationCanalState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  // Strip raw binary file buffers before serialization so raw documents never enter localStorage.
  const sanitizedForStorage = {
    ...normalized,
    attachments: (normalized.attachments || []).map((att) => ({
      id: att.id,
      displayName: att.displayName,
      mime: att.mime,
      finalBytes: att.finalBytes,
      sha256: att.sha256,
      metadataRemoved: Array.isArray(att.metadataRemoved) ? [...att.metadataRemoved] : [],
      residualRiskNotice: att.residualRiskNotice || '',
      preparedAt: att.preparedAt || '',
    })),
  };

  if (hasForbiddenCanalPII(sanitizedForStorage)) {
    return { ok: false, reason: 'PII_BLOCKED' };
  }

  const envelope = readRootEnvelope(storage);
  const nextEnvelope = {
    version: SCHEMA_VERSION,
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: sanitizedForStorage,
    },
  };

  const guardCheck = inspectStorageWrite(IRRIGATION_CANAL_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) {
    return {
      ok: false,
      reason: guardCheck.violationType || 'STORAGE_GUARD_BLOCKED',
      patternMatched: guardCheck.patternMatched || null,
    };
  }

  const wrote = safeStorageWrite(IRRIGATION_CANAL_STORAGE_KEY, nextEnvelope, storage);
  return wrote ? { ok: true, state: sanitizedForStorage } : { ok: false, reason: 'WRITE_FAILED' };
}

/**
 * Clears only the specified actor's isolated bucket, or all buckets when clearAll is true.
 */
export function clearIrrigationCanalState({ storage: customStorage, actorId = null, clearAll = false } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return false;
  if (clearAll) {
    storage.removeItem(IRRIGATION_CANAL_STORAGE_KEY);
    return true;
  }
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  if (!envelope.accounts || !(bucket in envelope.accounts)) return true;
  const remaining = { ...envelope.accounts };
  delete remaining[bucket];
  if (Object.keys(remaining).length === 0) {
    storage.removeItem(IRRIGATION_CANAL_STORAGE_KEY);
    return true;
  }
  return safeStorageWrite(
    IRRIGATION_CANAL_STORAGE_KEY,
    { version: SCHEMA_VERSION, accounts: remaining },
    storage
  );
}

/**
 * Rolls back a migrated stored state to its v0 snapshot without dropping draft text or checklist state.
 */
export function rollbackStoredIrrigationCanalState({ storage: customStorage, actorId = null } = {}) {
  const current = loadIrrigationCanalState({ storage: customStorage, actorId });
  return rollbackIrrigationCanalState(current);
}

/**
 * @file productSafetyStorage.js
 * @description Consent-gated, account-isolated browser storage for Public Consumer Product
 * Safety Incident Evidence and Regulator Routing Workspace (#4902).
 *
 * Uses STORAGE_INVENTORY_ALLOWLIST key `chs_product_safety_v1` via `inspectStorageWrite`
 * and `safeStorageWrite`. Isolates private chronologies and drafts by `actorId`.
 */

import {
  SCHEMA_VERSION,
  hasForbiddenProductSafetyPII,
  migrateProductSafetyState,
  rollbackProductSafetyState,
} from './productSafetyService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export const PRODUCT_SAFETY_STORAGE_KEY = 'chs_product_safety_v1';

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
    const raw = storage.getItem(PRODUCT_SAFETY_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, accounts: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const migrated = migrateProductSafetyState(parsed);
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

export function loadProductSafetyState({ storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  const rawAccountState = envelope.accounts?.[bucket] || null;
  return migrateProductSafetyState(rawAccountState ? { ...rawAccountState, actorId } : { actorId });
}

export function saveProductSafetyState(state, { storage: customStorage, actorId = null } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const normalized = migrateProductSafetyState({
    ...state,
    actorId: actorId || null,
    updatedAt: state?.updatedAt || new Date().toISOString(),
  });

  if (!normalized.consentGranted) {
    return { ok: false, reason: 'CONSENT_REQUIRED' };
  }

  // Strip any accidental raw bytes or non-metadata fields from attachments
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

  if (hasForbiddenProductSafetyPII(sanitizedForStorage)) {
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

  const guardCheck = inspectStorageWrite(PRODUCT_SAFETY_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) {
    return {
      ok: false,
      reason: guardCheck.violationType || 'STORAGE_GUARD_BLOCKED',
      patternMatched: guardCheck.patternMatched || null,
    };
  }

  const wrote = safeStorageWrite(PRODUCT_SAFETY_STORAGE_KEY, nextEnvelope, storage);
  return wrote ? { ok: true, state: sanitizedForStorage } : { ok: false, reason: 'WRITE_FAILED' };
}

export function clearProductSafetyState({ storage: customStorage, actorId = null, clearAll = false } = {}) {
  const storage = getBrowserStorage(customStorage);
  if (!storage) return false;
  if (clearAll) {
    storage.removeItem(PRODUCT_SAFETY_STORAGE_KEY);
    return true;
  }
  const envelope = readRootEnvelope(storage);
  const bucket = actorBucketKey(actorId);
  if (!envelope.accounts || !(bucket in envelope.accounts)) return true;
  const remaining = { ...envelope.accounts };
  delete remaining[bucket];
  if (Object.keys(remaining).length === 0) {
    storage.removeItem(PRODUCT_SAFETY_STORAGE_KEY);
    return true;
  }
  return safeStorageWrite(
    PRODUCT_SAFETY_STORAGE_KEY,
    { version: SCHEMA_VERSION, accounts: remaining },
    storage
  );
}

export function rollbackStoredProductSafetyState({ storage: customStorage, actorId = null } = {}) {
  const current = loadProductSafetyState({ storage: customStorage, actorId });
  const v0 = rollbackProductSafetyState(current);
  if (!current.consentGranted) return { ok: true, state: v0, persisted: false };
  const storage = getBrowserStorage(customStorage);
  if (!storage) return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  const envelope = readRootEnvelope(storage);
  const nextEnvelope = {
    version: 'chs-product-safety/v0',
    accounts: {
      ...(envelope.accounts || {}),
      [actorBucketKey(actorId)]: v0,
    },
  };
  const guardCheck = inspectStorageWrite(PRODUCT_SAFETY_STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guardCheck.allowed) return { ok: false, reason: guardCheck.violationType || 'STORAGE_GUARD_BLOCKED' };
  const wrote = safeStorageWrite(PRODUCT_SAFETY_STORAGE_KEY, nextEnvelope, storage);
  return wrote ? { ok: true, state: v0, persisted: true } : { ok: false, reason: 'WRITE_FAILED' };
}

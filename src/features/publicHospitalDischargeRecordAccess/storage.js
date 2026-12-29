/**
 * @file storage.js
 * @description Local-only browser storage for saved request checklists (#6441).
 * Never transmits data externally, gracefully handles SSR and corrupt JSON,
 * migrates legacy 0.9.0 entries to 1.0.0, and scrubs sensitive fields before write.
 */

import { redactDraftForStorage } from './privacy.js';
import { SCHEMA_VERSION, migrateStoragePayload } from './schemas.js';

export const STORAGE_KEY = 'civicbridge_public_hospital_discharge_guide_v1';

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Loads saved local drafts safely, migrating older schema payloads and recovering
 * cleanly from corrupt JSON or unavailable storage.
 */
export function loadSavedDrafts(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return {
      drafts: [],
      warnings: [],
      storageAvailable: false,
      migrated: false,
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        drafts: [],
        warnings: [],
        storageAvailable: true,
        migrated: false,
      };
    }
    const parsed = JSON.parse(raw);
    const result = migrateStoragePayload(parsed);
    const safeDrafts = result.drafts.map((d) => redactDraftForStorage(d));
    return {
      drafts: safeDrafts,
      warnings: result.warnings,
      storageAvailable: true,
      migrated: result.migrated,
    };
  } catch {
    return {
      drafts: [],
      warnings: [
        'Previously saved local drafts could not be read and were safely ignored. Nothing was lost from any government portal.',
      ],
      storageAvailable: true,
      migrated: false,
    };
  }
}

/**
 * Persists redacted local drafts in browser storage only.
 * Skips persistence when sessionOnly is true.
 */
export function saveDrafts(drafts = [], { storageOverride = null, sessionOnly = false } = {}) {
  if (sessionOnly) {
    return { saved: false, reason: 'session_only', storageAvailable: true };
  }
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { saved: false, reason: 'storage_unavailable', storageAvailable: false };
  }
  try {
    const scrubbed = (Array.isArray(drafts) ? drafts : []).map((d) =>
      redactDraftForStorage({ ...d, schemaVersion: SCHEMA_VERSION }),
    );
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        localOnly: true,
        remoteUploadEnabled: false,
        drafts: scrubbed,
      }),
    );
    return { saved: true, reason: 'ok', storageAvailable: true };
  } catch {
    return { saved: false, reason: 'write_failed', storageAvailable: false };
  }
}

/**
 * Removes all locally saved drafts for this guide from browser storage.
 */
export function clearSavedDrafts(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

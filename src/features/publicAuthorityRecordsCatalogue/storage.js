/**
 * @file storage.js
 * @description Consent-gated, versioned browser localStorage adapter for
 * Public Authority Records Request and Disclosure Catalogue (#7508).
 * Guarantees zero writes before explicit user opt-in, automatic redaction
 * before save, strict schema recovery for corrupt payloads, and in-memory
 * fallback for SSR or restricted browsers.
 */

import { redactDraftObject } from './privacy.js';
import { SCHEMA_VERSION, validateCatalogueRecord, validateJurisdictionConfig } from './schema.js';

export const STORAGE_KEY = 'chs.public_authority_records_catalogue.v1';

let memoryStore = null;

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Loads persisted state if valid and consented; returns null otherwise.
 * Recovers gracefully from malformed JSON or invalid schema payloads.
 * @param {{ isOfficialUrl?: (url: string) => boolean }} [options]
 * @returns {object | null}
 */
export function loadCatalogueState(options = {}) {
  const storage = getStorage();
  let raw;
  try {
    raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore;
  } catch {
    raw = memoryStore;
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.schemaVersion !== SCHEMA_VERSION) return null;
    if (parsed.consentAccepted !== true) return null;

    if (Array.isArray(parsed.records)) {
      const allValid = parsed.records.every(
        (rec) => validateCatalogueRecord(rec, options).valid,
      );
      if (!allValid) return null;
    } else if (parsed.records !== undefined) {
      return null;
    }

    if (parsed.jurisdictionConfigs && typeof parsed.jurisdictionConfigs === 'object') {
      const allConfigsValid = Object.values(parsed.jurisdictionConfigs).every(
        (cfg) => validateJurisdictionConfig(cfg).valid,
      );
      if (!allConfigsValid) return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Saves state only when explicit opt-in consent is active. Automatically
 * strips upload keys and redacts sensitive text before writing.
 * @param {object} state
 * @returns {{ saved: boolean, reason?: string }}
 */
export function saveCatalogueState(state) {
  if (!state || state.consentAccepted !== true) {
    return { saved: false, reason: 'consent_required' };
  }
  const sanitized = redactDraftObject({
    ...state,
    schemaVersion: SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  });
  const serialized = JSON.stringify(sanitized);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      memoryStore = null;
      return { saved: true };
    } catch {
      memoryStore = serialized;
      return { saved: true, reason: 'memory_fallback' };
    }
  }
  memoryStore = serialized;
  return { saved: true, reason: 'memory_fallback' };
}

/**
 * Permanently clears stored state from localStorage and memory fallback.
 */
export function clearCatalogueState() {
  memoryStore = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
}

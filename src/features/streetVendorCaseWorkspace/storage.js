/**
 * Resilient offline-first browser storage for the Street Vendor Case Workspace (#5480).
 * Falls back cleanly to memory in SSR or restricted storage environments.
 */

import { WORKSPACE_SCHEMA_VERSION } from './catalog.js';
import { normalizeCaseRecord } from './caseEngine.js';

export const STORAGE_KEY = 'civic_help_setu_vendor_case_workspace_v1';

let memoryState = null;

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadSavedWorkspace() {
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.activeCase) {
          return {
            schemaVersion: WORKSPACE_SCHEMA_VERSION,
            language: typeof parsed.language === 'string' ? parsed.language : 'en',
            updatedAt: parsed.updatedAt || null,
            activeCase: normalizeCaseRecord(parsed.activeCase),
          };
        }
      }
    } catch {
      // fall through to memory fallback
    }
  }
  return memoryState;
}

export function saveWorkspace(activeCase, language = 'en') {
  const payload = {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    language,
    updatedAt: new Date().toISOString(),
    activeCase: normalizeCaseRecord(activeCase),
  };
  memoryState = payload;

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota/private-browsing errors
    }
  }
  return payload;
}

export function clearWorkspace() {
  memoryState = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

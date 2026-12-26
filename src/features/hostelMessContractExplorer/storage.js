/**
 * SSR-safe localStorage persistence for Hostel Mess Contract Explorer (#5631).
 * Stores only local sanitized community reports, correction requests,
 * editorial review overrides, and sandbox ingested documents — strictly
 * separate from official fixtures, with in-memory fallback when storage is unavailable.
 */

import { SCHEMA_VERSION } from './models.js';
import { RETENTION_POLICY } from './governance.js';

export const STORAGE_KEY = RETENTION_POLICY.storageKey;

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyLocalState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    communityReports: [],
    correctionRequests: [],
    editorialOverrides: {},
    sandboxDocuments: [],
  };
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    return createEmptyLocalState();
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    communityReports: Array.isArray(parsed.communityReports) ? parsed.communityReports : [],
    correctionRequests: Array.isArray(parsed.correctionRequests) ? parsed.correctionRequests : [],
    editorialOverrides:
      parsed.editorialOverrides && typeof parsed.editorialOverrides === 'object'
        ? parsed.editorialOverrides
        : {},
    sandboxDocuments: Array.isArray(parsed.sandboxDocuments) ? parsed.sandboxDocuments : [],
  };
}

export function loadLocalExplorerState() {
  const storage = getSafeStorage();
  if (!storage) {
    return memoryFallback ? normalizeState(memoryFallback) : createEmptyLocalState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyLocalState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createEmptyLocalState();
  }
}

export function saveLocalExplorerState(state) {
  const normalized = normalizeState({
    ...state,
    schemaVersion: SCHEMA_VERSION,
  });
  const storage = getSafeStorage();
  if (!storage) {
    memoryFallback = normalized;
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    memoryFallback = normalized;
    return false;
  }
}

export function clearLocalExplorerState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

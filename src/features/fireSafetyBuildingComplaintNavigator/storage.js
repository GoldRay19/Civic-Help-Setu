/**
 * Consent-gated localStorage persistence for Fire Safety Certificate Verification
 * and Building Complaint Navigator (#7324).
 *
 * Guarantees:
 *   - Zero writes before explicit user consent.
 *   - Strips disallowed upload keys and redacts sensitive identifiers before save.
 *   - One-click purge clears stored data immediately.
 *   - Safe in-memory fallback when localStorage is unavailable or throws.
 */

import { stripUploadsAndRedactDraft } from './privacy.js';

export const STORAGE_KEY = 'chs_fire_safety_building_complaint_navigator_v1';
export const STORAGE_SCHEMA_VERSION = 1;

const memoryStore = new Map();

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readRaw(adapter) {
  try {
    if (adapter) return adapter.getItem(STORAGE_KEY);
    return memoryStore.get(STORAGE_KEY) || null;
  } catch {
    return memoryStore.get(STORAGE_KEY) || null;
  }
}

function writeRaw(adapter, value) {
  try {
    if (adapter) {
      adapter.setItem(STORAGE_KEY, value);
      return true;
    }
    memoryStore.set(STORAGE_KEY, value);
    return true;
  } catch {
    memoryStore.set(STORAGE_KEY, value);
    return false;
  }
}

function removeRaw(adapter) {
  try {
    if (adapter) adapter.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors on purge
  }
  memoryStore.delete(STORAGE_KEY);
}

export function loadDraft({ storageAdapter } = {}) {
  const adapter = storageAdapter === undefined ? getDefaultStorage() : storageAdapter;
  const raw = readRaw(adapter);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION || !parsed.consentGiven) {
      return null;
    }
    return stripUploadsAndRedactDraft(parsed.data || {});
  } catch {
    return null;
  }
}

export function saveDraft(data, { consentGiven = false, storageAdapter } = {}) {
  const adapter = storageAdapter === undefined ? getDefaultStorage() : storageAdapter;
  if (!consentGiven) {
    return { saved: false, reason: 'consent_required' };
  }
  const sanitized = stripUploadsAndRedactDraft(data);
  const envelope = JSON.stringify({
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
    data: sanitized,
  });
  const usedAdapter = writeRaw(adapter, envelope);
  return { saved: true, usedPersistentStorage: usedAdapter, data: sanitized };
}

export function purgeDraft({ storageAdapter } = {}) {
  const adapter = storageAdapter === undefined ? getDefaultStorage() : storageAdapter;
  removeRaw(adapter);
  return { purged: true };
}

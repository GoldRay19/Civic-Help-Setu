/**
 * @file storage.js
 * @description Offline-first local browser storage for the Ward-Level Public Toilet
 * Water Availability and Maintenance Audit workspace (Issue #6090).
 *
 * Guarantees:
 * - Safe in-memory fallback for SSR and restricted/private browsing contexts.
 * - Redacts sensitive patterns before persisting drafts or audit logs locally.
 * - Isolated namespace (`chs_ward_toilet_audit_v1`).
 */

import { detectSensitiveContent } from './auditEngine.js';

const STORAGE_PREFIX = 'chs_ward_toilet_audit_v1';
const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_PREFIX}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fallback to memory when localStorage is unavailable or blocked
  }
  return { driver: null, mode: 'memory' };
}

function redactDraftStrings(value, depth = 0) {
  if (typeof value === 'string') return detectSensitiveContent(value).redacted;
  if (value === null || typeof value !== 'object' || depth >= 6) return value;
  if (Array.isArray(value)) return value.map((item) => redactDraftStrings(item, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = redactDraftStrings(v, depth + 1);
  }
  return out;
}

export function loadAuditState(scopeKey = 'default') {
  const fullKey = `${STORAGE_PREFIX}:${scopeKey}`;
  const { driver, mode } = getStorage();
  try {
    const raw = driver ? driver.getItem(fullKey) : memoryStore.get(fullKey) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { state: null, storageMode: mode };
    return { state: parsed, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveAuditState(scopeKey = 'default', state = {}) {
  const fullKey = `${STORAGE_PREFIX}:${scopeKey}`;
  const { driver, mode } = getStorage();
  const safeState = redactDraftStrings(state);
  try {
    const serialized = JSON.stringify(safeState);
    if (driver) {
      driver.setItem(fullKey, serialized);
    } else {
      memoryStore.set(fullKey, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    try {
      memoryStore.set(fullKey, JSON.stringify(safeState));
    } catch {
      // Ignore non-serializable values
    }
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearAuditState(scopeKey = 'default') {
  const fullKey = `${STORAGE_PREFIX}:${scopeKey}`;
  memoryStore.delete(fullKey);
  const { driver } = getStorage();
  if (driver) {
    try {
      driver.removeItem(fullKey);
    } catch {
      // Ignore cleanup failures
    }
  }
}

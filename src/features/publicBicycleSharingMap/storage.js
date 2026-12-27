/**
 * @file storage.js
 * @description Offline-first local browser storage for defect drafts, journey
 * progress, and reviewer demo updates (#6108), with safe in-memory fallback.
 * Sensitive values are always redacted before persistence.
 */

import { sanitizeDefectDraft } from './privacy.js';

const STORAGE_PREFIX = 'chs_pbs_dock_map_v1_';
const memoryFallback = new Map();

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_PREFIX}__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Private browsing or blocked storage falls back to session memory.
  }
  return { driver: null, mode: 'memory' };
}

export function loadWorkspaceDraft(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { data: null, storageMode: mode };
    return { data: JSON.parse(raw), storageMode: mode };
  } catch {
    return { data: null, storageMode: mode };
  }
}

export function saveWorkspaceDraft(keySuffix = 'default', payload = {}) {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const sanitizedPayload = {
    ...payload,
    draft: payload.draft ? sanitizeDefectDraft(payload.draft).draft : undefined,
  };
  const { driver, mode } = resolveStorage();
  try {
    const serialized = JSON.stringify(sanitizedPayload);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(key, JSON.stringify(sanitizedPayload));
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearWorkspaceDraft(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore cleanup errors.
    }
  }
}

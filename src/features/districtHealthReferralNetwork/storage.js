/**
 * @file storage.js
 * @description Offline-first local browser persistence for workflow preview state in the
 * District Government Health Programme Referral and Diagnostic Network Directory (#5630).
 * Always strips forbidden PHI/clinical/out-of-scope keys before persisting and falls back
 * safely to in-memory storage in SSR or restricted browser contexts.
 */

import { stripForbiddenKeys } from './models.js';

const STORAGE_PREFIX = 'civic_district_health_referral_v1_';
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
    // Fall back to session memory when localStorage is unavailable or blocked.
  }
  return { driver: null, mode: 'memory' };
}

export function loadDirectoryState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = stripForbiddenKeys(JSON.parse(raw));
    return { state: parsed, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveDirectoryState(workspaceKey = 'default', state = {}) {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  const safePayload = stripForbiddenKeys(state);
  try {
    const serialized = JSON.stringify(safePayload);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(key, JSON.stringify(safePayload));
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearDirectoryState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore storage removal errors.
    }
  }
}

/**
 * @file storage.js
 * @description Schema-versioned local-only persistence for Issue #5452 with safe
 * in-memory fallback for SSR, private browsing, or restricted storage contexts.
 */

import { scanSensitiveInput } from './privacy.js';

export const WORKSPACE_SCHEMA_VERSION = 1;
const STORAGE_PREFIX = 'civic_water_interruption_ward_v1_';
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
    // Fall back to process memory when localStorage is unavailable.
  }
  return { driver: null, mode: 'memory' };
}

/**
 * Loads saved workspace state if present and matching the current schema version.
 *
 * @param {string} [workspaceKey='default']
 * @returns {{ state: object | null, storageMode: 'localStorage' | 'memory', versionMismatch: boolean }}
 */
export function loadDashboardState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) {
      return { state: null, storageMode: mode, versionMismatch: false };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: null, storageMode: mode, versionMismatch: false };
    }
    if (parsed.schemaVersion !== WORKSPACE_SCHEMA_VERSION) {
      return { state: null, storageMode: mode, versionMismatch: true };
    }
    return { state: parsed, storageMode: mode, versionMismatch: false };
  } catch {
    return { state: null, storageMode: mode, versionMismatch: false };
  }
}

/**
 * Saves workspace state locally after checking that forbidden credentials or
 * full identity numbers are not being persisted.
 *
 * @param {string} [workspaceKey='default']
 * @param {object} [payload={}]
 * @returns {{ ok: boolean, storageMode: 'localStorage' | 'memory', reason?: string }}
 */
export function saveDashboardState(workspaceKey = 'default', payload = {}) {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
  const { driver, mode } = resolveStorage();
  const envelope = {
    ...payload,
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
  };

  let serialized;
  try {
    serialized = JSON.stringify(envelope);
  } catch {
    return { ok: false, storageMode: mode, reason: 'Could not serialize workspace state.' };
  }

  const scan = scanSensitiveInput(serialized);
  if (scan.blocked) {
    return {
      ok: false,
      storageMode: mode,
      reason: `Blocked local save: detected ${scan.labels.join(', ')}.`,
    };
  }

  try {
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, storageMode: mode };
  } catch {
    memoryFallback.set(key, serialized);
    return {
      ok: false,
      storageMode: 'memory',
      reason: 'Browser storage unavailable; kept in session memory only.',
    };
  }
}

/**
 * Clears saved workspace state from both localStorage and memory fallback.
 *
 * @param {string} [workspaceKey='default']
 */
export function clearDashboardState(workspaceKey = 'default') {
  const key = `${STORAGE_PREFIX}${workspaceKey}`;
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

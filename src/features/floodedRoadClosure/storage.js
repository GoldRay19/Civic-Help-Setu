/**
 * @file storage.js
 * @description Offline-first localStorage persistence with pre-save data
 * minimization and safe in-memory fallback when browser storage is blocked (#8056).
 */

import { sanitizeCommunityReportInput } from './privacy.js';

const STORAGE_PREFIX = 'chs_flooded_road_closure_v1_';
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
    // Blocked or private browsing storage falls back to in-memory session storage.
  }
  return { driver: null, mode: 'memory' };
}

export function loadWorkspaceState(keySuffix = 'default') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { ok: true, data: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, data: null, storageMode: mode, error: 'Saved local data could not be read.' };
    }
    return { ok: true, data: parsed, storageMode: mode };
  } catch {
    return { ok: false, data: null, storageMode: mode, error: 'Saved local data was corrupted or unreadable.' };
  }
}

export function saveWorkspaceState(keySuffix = 'default', payload = {}) {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const safeReports = Array.isArray(payload.reports)
    ? payload.reports.map((report) => sanitizeCommunityReportInput(report).sanitized)
    : [];
  const safePayload = {
    reports: safeReports,
    officialClosures: Array.isArray(payload.officialClosures) ? payload.officialClosures : [],
  };
  const { driver, mode } = resolveStorage();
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
    return { ok: false, storageMode: 'memory', error: 'Browser storage was full or blocked; changes kept in session memory only.' };
  }
}

export function clearWorkspaceState(keySuffix = 'default') {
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

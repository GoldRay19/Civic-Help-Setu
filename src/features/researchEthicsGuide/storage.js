/**
 * @file storage.js
 * @description Local-only browser persistence for the Research Ethics Committee Guide
 * (Issue #6216). Stores only non-sensitive preparation references, checklist progress,
 * document version names, milestone dates, and optional custom institution configuration.
 * Falls back safely to in-memory storage when localStorage is blocked or unavailable (SSR).
 */

import { detectSensitiveResearchData } from './ethicsEngine.js';

const STORAGE_PREFIX = 'civic_research_ethics_guide_v1_';
const SKIP_PRIVACY_KEYS = new Set(['id', 'exportedAt', 'templateId', 'pathwayId', 'docType', 'type', 'stage', 'officialPolicyUrl']);
const memoryFallback = new Map();

function scanUserStrings(value, findings = []) {
  if (typeof value === 'string') {
    const res = detectSensitiveResearchData(value);
    if (res.isFlagged) {
      for (const f of res.findings) {
        if (!findings.some((existing) => existing.code === f.code)) {
          findings.push(f);
        }
      }
    }
    return findings;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => scanUserStrings(item, findings));
    return findings;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (SKIP_PRIVACY_KEYS.has(k)) continue;
      scanUserStrings(v, findings);
    }
  }
  return findings;
}

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_PREFIX}__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fallback to session memory when localStorage is unavailable or blocked.
  }
  return { driver: null, mode: 'memory' };
}

export function loadLocalState(keySuffix = 'workspace') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(key) : memoryFallback.get(key) || null;
    if (!raw) return { state: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return { state: parsed && typeof parsed === 'object' ? parsed : null, storageMode: mode };
  } catch {
    return { state: null, storageMode: mode };
  }
}

export function saveLocalState(keySuffix = 'workspace', state = {}) {
  const findings = scanUserStrings(state);
  if (findings.length > 0) {
    return {
      ok: false,
      blockedByPrivacy: true,
      findings,
      storageMode: 'none',
    };
  }

  const key = `${STORAGE_PREFIX}${keySuffix}`;
  const { driver, mode } = resolveStorage();
  try {
    const serialized = JSON.stringify(state);
    if (driver) {
      driver.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return { ok: true, blockedByPrivacy: false, storageMode: mode };
  } catch {
    memoryFallback.set(key, JSON.stringify(state));
    return { ok: false, blockedByPrivacy: false, storageMode: 'memory' };
  }
}

export function clearLocalState(keySuffix = 'workspace') {
  const key = `${STORAGE_PREFIX}${keySuffix}`;
  memoryFallback.delete(key);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(key);
    } catch {
      // Ignore storage cleanup errors.
    }
  }
}

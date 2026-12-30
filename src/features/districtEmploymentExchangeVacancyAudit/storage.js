/**
 * @file storage.js
 * @description SSR-safe redacted local persistence with in-memory fallback for
 * the Public District Employment Exchange Vacancy Notice & Employer Response Audit
 * Trail (#5617).
 *
 * Only non-PII workspace state (sanitized observations, redacted editorial audit
 * logs, and ingested public records) is persisted locally.
 */

import { stripForbiddenKeysDeep } from './privacy.js';

const STORAGE_PREFIX = 'chs.deevat.v1.';
const memoryStore = new Map();

function getBrowserStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    const probeKey = `${STORAGE_PREFIX}__probe__`;
    ls.setItem(probeKey, '1');
    ls.removeItem(probeKey);
    return ls;
  } catch {
    return null;
  }
}

export function saveAuditState(key, state) {
  const storageKey = `${STORAGE_PREFIX}${key}`;
  const cleaned = stripForbiddenKeysDeep(state);
  const serialized = JSON.stringify({
    savedAt: new Date().toISOString(),
    state: cleaned,
  });

  const ls = getBrowserStorage();
  if (ls) {
    try {
      ls.setItem(storageKey, serialized);
      return { ok: true, backend: 'localStorage' };
    } catch {
      memoryStore.set(storageKey, serialized);
      return { ok: true, backend: 'memory' };
    }
  }

  memoryStore.set(storageKey, serialized);
  return { ok: true, backend: 'memory' };
}

export function loadAuditState(key) {
  const storageKey = `${STORAGE_PREFIX}${key}`;
  const ls = getBrowserStorage();
  let raw = null;
  let backend = 'none';

  if (ls) {
    try {
      raw = ls.getItem(storageKey);
      if (raw) backend = 'localStorage';
    } catch {
      raw = null;
    }
  }

  if (!raw && memoryStore.has(storageKey)) {
    raw = memoryStore.get(storageKey);
    backend = 'memory';
  }

  if (!raw) {
    return { found: false, state: null, savedAt: null, backend };
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      found: true,
      state: stripForbiddenKeysDeep(parsed.state),
      savedAt: parsed.savedAt || null,
      backend,
    };
  } catch {
    return { found: false, state: null, savedAt: null, backend: 'corrupt' };
  }
}

export function clearAuditState(key) {
  const storageKey = `${STORAGE_PREFIX}${key}`;
  const ls = getBrowserStorage();
  if (ls) {
    try {
      ls.removeItem(storageKey);
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
  }
  memoryStore.delete(storageKey);
  return { ok: true };
}

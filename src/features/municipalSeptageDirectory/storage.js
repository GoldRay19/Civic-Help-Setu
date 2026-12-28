/**
 * @file storage.js
 * @description Offline-first local draft storage with automatic pre-save
 * redaction and safe in-memory fallback when localStorage is unavailable (#6476).
 */

import { redactDraftObject } from './privacy.js';

const STORAGE_PREFIX = 'chs_municipal_septage_v1_';
const memoryFallback = new Map();

function getKey(scope = 'default') {
  return `${STORAGE_PREFIX}${String(scope || 'default').replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveLocalDraft(draft, scope = 'default') {
  const { draft: redactedDraft, redactedFields } = redactDraftObject(draft);
  const payload = {
    version: 1,
    officialStatus: 'local_draft_not_submitted',
    savedAt: new Date().toISOString().slice(0, 10),
    draft: redactedDraft,
  };
  const key = getKey(scope);
  const storage = getStorage();

  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(payload));
      return { saved: true, storageMode: 'localStorage', redactedFields, payload };
    } catch {
      memoryFallback.set(key, payload);
      return { saved: true, storageMode: 'memory', redactedFields, payload };
    }
  }

  memoryFallback.set(key, payload);
  return { saved: true, storageMode: 'memory', redactedFields, payload };
}

export function loadLocalDraft(scope = 'default') {
  const key = getKey(scope);
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.draft && typeof parsed.draft === 'object') {
          return {
            ...parsed,
            draft: redactDraftObject(parsed.draft).draft,
          };
        }
      }
    } catch {
      return null;
    }
  }
  return memoryFallback.get(key) || null;
}

export function clearLocalDraft(scope = 'default') {
  const key = getKey(scope);
  memoryFallback.delete(key);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }
}

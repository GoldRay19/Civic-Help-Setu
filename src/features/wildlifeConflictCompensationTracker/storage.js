/**
 * Offline-first local storage with pre-save redaction and safe in-memory fallback (#6957).
 * Never throws on private browsing, SSR, quota errors, or corrupt JSON.
 */

import { redactClaimDraft, redactSensitiveText, toSafeExternalUrl } from './privacy.js';

export const STORAGE_KEY = 'chs_hwc_tracker_v1';

const memoryStore = new Map();

function getStorageAdapter() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    // Fall back to in-memory map
  }
  return {
    getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
    setItem: (k, v) => {
      memoryStore.set(k, String(v));
    },
    removeItem: (k) => {
      memoryStore.delete(k);
    },
  };
}

export function createEmptyState() {
  return {
    version: 1,
    checkedDocs: [],
    drafts: [],
    corrections: [],
    updatedAt: null,
  };
}

export function loadTrackerState() {
  const store = getStorageAdapter();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyState(), parseError: false, storageMode: typeof window !== 'undefined' ? 'browser' : 'memory' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: createEmptyState(), parseError: true, storageMode: 'browser' };
    }
    return {
      state: {
        version: 1,
        checkedDocs: Array.isArray(parsed.checkedDocs)
          ? parsed.checkedDocs.filter((id) => typeof id === 'string').slice(0, 60)
          : [],
        drafts: Array.isArray(parsed.drafts)
          ? parsed.drafts.slice(0, 25).map((d) => redactClaimDraft(d))
          : [],
        corrections: Array.isArray(parsed.corrections)
          ? parsed.corrections.slice(0, 25).map((c) => ({
              id: redactSensitiveText(c?.id || '', { max: 80, multiline: false }),
              targetTitle: redactSensitiveText(c?.targetTitle || '', { max: 180, multiline: false }),
              category: redactSensitiveText(c?.category || 'outdated', { max: 40, multiline: false }),
              sourceUrl: toSafeExternalUrl(c?.sourceUrl || ''),
              summary: redactSensitiveText(c?.summary || '', { max: 1000, multiline: true }),
              savedAt: redactSensitiveText(c?.savedAt || '', { max: 40, multiline: false }),
              provenanceTag: 'local_correction_draft_unsubmitted',
            }))
          : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      parseError: false,
      storageMode: 'browser',
    };
  } catch {
    return { state: createEmptyState(), parseError: true, storageMode: 'memory' };
  }
}

export function saveTrackerState(nextState) {
  const store = getStorageAdapter();
  const sanitized = {
    version: 1,
    checkedDocs: Array.isArray(nextState?.checkedDocs)
      ? Array.from(new Set(nextState.checkedDocs.filter((id) => typeof id === 'string'))).slice(0, 60)
      : [],
    drafts: Array.isArray(nextState?.drafts)
      ? nextState.drafts.slice(0, 25).map((d) => redactClaimDraft(d))
      : [],
    corrections: Array.isArray(nextState?.corrections)
      ? nextState.corrections.slice(0, 25).map((c) => ({
          id: redactSensitiveText(c?.id || '', { max: 80, multiline: false }),
          targetTitle: redactSensitiveText(c?.targetTitle || '', { max: 180, multiline: false }),
          category: redactSensitiveText(c?.category || 'outdated', { max: 40, multiline: false }),
          sourceUrl: toSafeExternalUrl(c?.sourceUrl || ''),
          summary: redactSensitiveText(c?.summary || '', { max: 1000, multiline: true }),
          savedAt: redactSensitiveText(c?.savedAt || '', { max: 40, multiline: false }),
          provenanceTag: 'local_correction_draft_unsubmitted',
        }))
      : [],
    updatedAt: new Date().toISOString(),
  };

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, state: sanitized };
  } catch {
    memoryStore.set(STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: false, state: sanitized, fallback: true };
  }
}

export function clearTrackerState() {
  const store = getStorageAdapter();
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  memoryStore.delete(STORAGE_KEY);
  return createEmptyState();
}

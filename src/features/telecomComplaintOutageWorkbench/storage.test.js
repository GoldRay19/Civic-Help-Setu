import { describe, expect, it } from 'vitest';
import {
  clearWorkbenchDraft,
  loadWorkbenchDraft,
  saveWorkbenchDraft,
  STORAGE_KEY,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('telecomComplaintOutageWorkbench storage helpers', () => {
  it('saves, loads, and clears a versioned draft envelope', () => {
    const store = createMemoryStorage();
    const saved = saveWorkbenchDraft({ language: 'en', records: [] }, store);
    expect(saved.ok).toBe(true);

    const loaded = loadWorkbenchDraft(store);
    expect(loaded.ok).toBe(true);
    expect(loaded.reason).toBe('loaded');
    expect(loaded.state).toEqual({ language: 'en', records: [] });

    const cleared = clearWorkbenchDraft(store);
    expect(cleared.ok).toBe(true);
    expect(loadWorkbenchDraft(store).reason).toBe('empty');
  });

  it('recovers safely from corrupted JSON and schema mismatches', () => {
    const corrupt = createMemoryStorage();
    corrupt.setItem(STORAGE_KEY, '{not-json');
    expect(loadWorkbenchDraft(corrupt)).toMatchObject({ ok: false, state: null, reason: 'corrupted' });

    const wrongVersion = createMemoryStorage();
    wrongVersion.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 99, payload: {} }));
    expect(loadWorkbenchDraft(wrongVersion)).toMatchObject({
      ok: false,
      state: null,
      reason: 'version_mismatch',
    });
  });

  it('degrades gracefully when storage is unavailable or throws on write', () => {
    expect(loadWorkbenchDraft(null)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(saveWorkbenchDraft({}, null)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(clearWorkbenchDraft(null)).toMatchObject({ ok: false, reason: 'unavailable' });

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(saveWorkbenchDraft({ test: 1 }, quotaStorage)).toMatchObject({
      ok: false,
      reason: 'write_failed',
    });
    expect(clearWorkbenchDraft(quotaStorage)).toMatchObject({
      ok: false,
      reason: 'remove_failed',
    });
  });
});

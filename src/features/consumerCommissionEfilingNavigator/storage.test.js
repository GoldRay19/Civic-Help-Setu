import { describe, expect, it } from 'vitest';
import { INITIAL_SOURCE_RECORDS, NAVIGATOR_SCHEMA_VERSION, SAMPLE_SCENARIO } from './catalog.js';
import { clearDraft, loadDraft, saveDraft, STORAGE_KEY, STORAGE_VERSION } from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('storage utilities', () => {
  it('refuses to save without explicit consent', () => {
    const mem = createMemoryStorage();
    const res = saveDraft({ consentToSave: false, defects: SAMPLE_SCENARIO.defects }, mem);
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('no_consent');
    expect(mem.getItem(STORAGE_KEY)).toBeNull();
  });

  it('saves, re-sanitizes, restores, and clears consented drafts', () => {
    const mem = createMemoryStorage();
    const saveRes = saveDraft(
      {
        consentToSave: true,
        language: 'hi',
        compactMode: true,
        jurisdictionLevel: 'district',
        defects: [
          {
            id: 'd1',
            category: 'fee',
            filingRefMasked: 'DCDRC/2026/001234',
            summary: 'Contact 9876543210 regarding receipt',
            portalDeadlineNote: '',
            statusHistory: [{ status: 'noted', at: '2026-12-20T00:00:00Z', note: 'OTP: 998877' }],
          },
        ],
        sources: [...INITIAL_SOURCE_RECORDS],
      },
      mem
    );
    expect(saveRes.saved).toBe(true);

    const loaded = loadDraft(mem);
    expect(loaded.reason).toBe('loaded');
    expect(loaded.state.language).toBe('hi');
    expect(loaded.state.defects[0].filingRefMasked).toBe('••••1234');
    expect(loaded.state.defects[0].summary).not.toContain('9876543210');
    expect(loaded.state.defects[0].statusHistory[0].note).not.toContain('998877');

    expect(clearDraft(mem)).toBe(true);
    expect(loadDraft(mem).reason).toBe('empty');
  });

  it('safely skips corrupted JSON and wrong schema versions', () => {
    const mem = createMemoryStorage();
    mem.setItem(STORAGE_KEY, '{not valid json');
    expect(loadDraft(mem).reason).toBe('corrupted');

    mem.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION + 1,
        schemaVersion: NAVIGATOR_SCHEMA_VERSION,
        state: { consentToSave: true },
      })
    );
    expect(loadDraft(mem).reason).toBe('version_mismatch');
  });

  it('handles storage write failures gracefully', () => {
    const failing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(saveDraft({ consentToSave: true }, failing).reason).toBe('storage_error');
    expect(clearDraft(failing)).toBe(false);
  });
});

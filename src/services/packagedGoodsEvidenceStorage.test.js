import { describe, expect, it } from 'vitest';
import {
  PACKAGED_GOODS_STORAGE_KEY,
  clearPackagedGoodsDraft,
  createEmptyDraftState,
  loadPackagedGoodsDraft,
  savePackagedGoodsDraft,
} from './packagedGoodsEvidenceStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import { SYNTHETIC_SENSITIVE_TEXT } from '../data/__fixtures__/packagedGoodsFixtures.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => {
      map.set(key, String(val));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('packagedGoodsEvidenceStorage (#6123)', () => {
  it('registers its localStorage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[PACKAGED_GOODS_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('refuses writes without explicit user consent', () => {
    const storage = createMemoryStorage();
    const res = savePackagedGoodsDraft(createEmptyDraftState(), storage);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('consent_required');
  });

  it('sanitizes sensitive values, saves, recovers, and clears drafts cleanly', () => {
    const storage = createMemoryStorage();
    const draft = {
      ...createEmptyDraftState(),
      consentGranted: true,
      form: {
        ...createEmptyDraftState().form,
        productName: 'Demo Pack',
        notes: SYNTHETIC_SENSITIVE_TEXT,
      },
      checklistCompletedIds: ['photo_pdp_front'],
    };

    const saved = savePackagedGoodsDraft(draft, storage);
    expect(saved.ok).toBe(true);
    const raw = storage.getItem(PACKAGED_GOODS_STORAGE_KEY);
    expect(raw).not.toContain('9876500001');
    expect(raw).not.toContain('DemoPass123');
    expect(raw).not.toContain('482910');
    expect(raw).not.toContain('0000 1111 2222');

    const loaded = loadPackagedGoodsDraft(storage);
    expect(loaded.ok).toBe(true);
    expect(loaded.state.form.productName).toBe('Demo Pack');
    expect(loaded.state.checklistCompletedIds).toEqual(['photo_pdp_front']);

    const cleared = clearPackagedGoodsDraft(storage);
    expect(cleared.ok).toBe(true);
    expect(loadPackagedGoodsDraft(storage).state).toBeNull();
  });

  it('handles corrupt JSON, outdated schema, unavailable storage, and quota failures gracefully', () => {
    const corrupt = createMemoryStorage({ [PACKAGED_GOODS_STORAGE_KEY]: '{not-json' });
    expect(loadPackagedGoodsDraft(corrupt).ok).toBe(false);

    const oldSchema = createMemoryStorage({
      [PACKAGED_GOODS_STORAGE_KEY]: JSON.stringify({ schemaVersion: 'legacy/v0' }),
    });
    expect(loadPackagedGoodsDraft(oldSchema).ok).toBe(false);

    expect(loadPackagedGoodsDraft(null).unavailable).toBe(true);

    const failingStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const res = savePackagedGoodsDraft({ ...createEmptyDraftState(), consentGranted: true }, failingStorage);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('write_failed');
  });
});

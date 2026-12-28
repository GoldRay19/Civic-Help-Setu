import { describe, it, expect } from 'vitest';
import {
  STORAGE_KEY,
  loadDraftState,
  saveDraftState,
  clearScopedDraft,
  purgeAllOnConsentWithdrawal,
  exportRedactedDraftJson,
} from './urbanTreeCensusStorage.js';
import { USER_NOTE_LABEL } from './urbanTreeCensusService.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    size: () => store.size,
  };
}

describe('urbanTreeCensusStorage', () => {
  it('refuses writes without explicit user consent', () => {
    const storage = createMemoryStorage();
    const res = saveDraftState(
      {
        consentGranted: false,
        accountScope: 'user-a',
        draft: { checkedIds: ['chk-authority-confirmed'], userNotes: [] },
      },
      storage
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('consent-required');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('isolates drafts per account scope and recovers them cleanly', () => {
    const storage = createMemoryStorage();
    const saveA = saveDraftState(
      {
        consentGranted: true,
        accountScope: 'acct-alpha',
        draft: {
          checkedIds: ['chk-authority-confirmed'],
          userNotes: [{ id: 'n1', category: 'observation', text: 'Posted near east park gate' }],
          lowBandwidth: true,
        },
      },
      storage
    );
    expect(saveA.ok).toBe(true);

    const loadedA = loadDraftState('acct-alpha', storage);
    expect(loadedA.consentGranted).toBe(true);
    expect(loadedA.draft.checkedIds).toEqual(['chk-authority-confirmed']);
    expect(loadedA.draft.userNotes[0].label).toBe(USER_NOTE_LABEL);
    expect(loadedA.draft.lowBandwidth).toBe(true);

    const loadedB = loadDraftState('acct-beta', storage);
    expect(loadedB.draft.checkedIds).toEqual([]);
    expect(loadedB.draft.userNotes).toEqual([]);
  });

  it('blocks drafts containing sensitive personal identifiers or credentials', () => {
    const storage = createMemoryStorage();
    const res = saveDraftState(
      {
        consentGranted: true,
        accountScope: 'acct-alpha',
        draft: {
          checkedIds: [],
          userNotes: [{ id: 'n1', category: 'observation', text: 'Aadhaar 1234 5678 9012 password=abc' }],
        },
      },
      storage
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('sensitive-data-blocked');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clears a single account scope and purges everything on consent withdrawal', () => {
    const storage = createMemoryStorage();
    saveDraftState({ consentGranted: true, accountScope: 'one', draft: { checkedIds: ['a'], userNotes: [] } }, storage);
    saveDraftState({ consentGranted: true, accountScope: 'two', draft: { checkedIds: ['b'], userNotes: [] } }, storage);

    clearScopedDraft('one', storage);
    expect(loadDraftState('one', storage).draft.checkedIds).toEqual([]);
    expect(loadDraftState('two', storage).draft.checkedIds).toEqual(['b']);

    purgeAllOnConsentWithdrawal(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('serializes redacted summary payloads safely', () => {
    const json = exportRedactedDraftJson({ schemaVersion: '1.0.0', items: [] });
    expect(JSON.parse(json).schemaVersion).toBe('1.0.0');
  });
});

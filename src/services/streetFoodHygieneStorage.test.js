import { describe, it, expect, beforeEach } from 'vitest';
import {
  STORAGE_KEY,
  loadDraftState,
  saveDraftState,
  clearScopedDraft,
  purgeAllOnConsentWithdrawal,
  exportRedactedDraftJson,
} from './streetFoodHygieneStorage.js';
import { USER_NOTE_LABEL } from './streetFoodHygieneService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('streetFoodHygieneStorage', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('refuses to persist drafts without explicit user consent', () => {
    const res = saveDraftState(
      {
        consentGranted: false,
        accountScope: 'user-a',
        draft: { checkedIds: ['ev-jurisdiction-note'], userNotes: [] },
      },
      storage
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('CONSENT_REQUIRED');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists, recovers, and isolates drafts per account scope when consented', () => {
    const saveA = saveDraftState(
      {
        consentGranted: true,
        accountScope: 'scope-a',
        draft: {
          checkedIds: ['ev-jurisdiction-note'],
          selectedJurisdiction: 'municipal',
          selectedState: 'Sample Ward A',
          userNotes: [{ id: 'n1', text: 'Check municipal notice board', category: 'training', createdAt: '2026-12-26' }],
        },
      },
      storage
    );
    expect(saveA.saved).toBe(true);

    const loadedA = loadDraftState('scope-a', storage);
    expect(loadedA.consentGranted).toBe(true);
    expect(loadedA.draft.checkedIds).toEqual(['ev-jurisdiction-note']);
    expect(loadedA.draft.userNotes[0].label).toBe(USER_NOTE_LABEL);

    const loadedB = loadDraftState('scope-b', storage);
    expect(loadedB.draft.checkedIds).toEqual([]);
    expect(loadedB.draft.userNotes).toEqual([]);
  });

  it('blocks saving drafts containing prohibited sensitive data', () => {
    const syntheticAadhaar = ['5544', '3322', '1100'].join(' ');
    const res = saveDraftState(
      {
        consentGranted: true,
        accountScope: 'scope-a',
        draft: {
          checkedIds: [],
          userNotes: [{ id: 'n1', text: `ID ${syntheticAadhaar}`, category: 'general', createdAt: '2026-12-26' }],
        },
      },
      storage
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('SENSITIVE_DATA_BLOCKED');
  });

  it('clears a single scope and purges everything on consent withdrawal', () => {
    saveDraftState({ consentGranted: true, accountScope: 's1', draft: { checkedIds: ['ev-waste-bins'], userNotes: [] } }, storage);
    saveDraftState({ consentGranted: true, accountScope: 's2', draft: { checkedIds: ['ev-fostac-batch'], userNotes: [] } }, storage);

    clearScopedDraft('s1', storage);
    expect(loadDraftState('s1', storage).draft.checkedIds).toEqual([]);
    expect(loadDraftState('s2', storage).draft.checkedIds).toEqual(['ev-fostac-batch']);

    purgeAllOnConsentWithdrawal(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('exports redacted JSON labelled as user-entered non-official reminders', () => {
    const syntheticEmail = ['someone', 'example.invalid'].join('@');
    const exported = JSON.parse(
      exportRedactedDraftJson(
        {
          selectedJurisdiction: 'state',
          checkedIds: ['ev-water-source-check'],
          userNotes: [{ id: 'n1', text: `Ask desk ${syntheticEmail}`, category: 'water', createdAt: '2026-12-26' }],
        },
        'scope-export'
      )
    );
    expect(exported.notice).toContain(USER_NOTE_LABEL);
    expect(exported.userNotes[0].text).not.toContain(syntheticEmail);
  });
});

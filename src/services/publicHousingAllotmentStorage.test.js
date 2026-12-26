import { describe, it, expect, beforeEach } from 'vitest';
import {
  PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY,
  clearAllotmentDraftState,
  loadAllotmentDraftState,
  rollbackStoredAllotmentDraft,
  saveAllotmentDraftState,
} from './publicHousingAllotmentStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => map,
  };
}

describe('publicHousingAllotmentStorage (#6130)', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('is registered in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('refuses to save without consent', () => {
    const res = saveAllotmentDraftState(
      { consentGranted: false, completedSteps: ['step-identify-authority'] },
      { storage, actorId: 'user-a' }
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('CONSENT_REQUIRED');
    expect(storage.getItem(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY)).toBeNull();
  });

  it('blocks saving sensitive data or credentials', () => {
    const res = saveAllotmentDraftState(
      {
        consentGranted: true,
        userNotes: [{ text: 'password: mySecretPassword123' }],
      },
      { storage, actorId: 'user-a' }
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('PII_BLOCKED');
  });

  it('isolates drafts per account and supports clear and rollback', () => {
    const savedA = saveAllotmentDraftState(
      {
        consentGranted: true,
        completedSteps: ['step-identify-authority'],
        userNotes: [{ text: 'Account A note', referenceSuffix: '1111' }],
      },
      { storage, actorId: 'user-a' }
    );
    expect(savedA.ok).toBe(true);

    const savedB = saveAllotmentDraftState(
      {
        consentGranted: true,
        completedSteps: ['step-prepare-evidence'],
        userNotes: [{ text: 'Account B note', referenceSuffix: '2222' }],
      },
      { storage, actorId: 'user-b' }
    );
    expect(savedB.ok).toBe(true);

    const loadedA = loadAllotmentDraftState({ storage, actorId: 'user-a' });
    const loadedB = loadAllotmentDraftState({ storage, actorId: 'user-b' });
    expect(loadedA.userNotes[0].text).toBe('Account A note');
    expect(loadedB.userNotes[0].text).toBe('Account B note');

    const rolled = rollbackStoredAllotmentDraft({ storage, actorId: 'user-a' });
    expect(rolled.version).toBe('chs-public-housing-allotment/v0');

    clearAllotmentDraftState({ storage, actorId: 'user-a' });
    expect(loadAllotmentDraftState({ storage, actorId: 'user-a' }).userNotes).toEqual([]);
    expect(loadAllotmentDraftState({ storage, actorId: 'user-b' }).userNotes.length).toBe(1);

    clearAllotmentDraftState({ storage, clearAll: true });
    expect(storage.getItem(PUBLIC_HOUSING_ALLOTMENT_STORAGE_KEY)).toBeNull();
  });
});

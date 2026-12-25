import { describe, it, expect, beforeEach } from 'vitest';
import {
  MEDIATION_DIRECTORY_STORAGE_KEY,
  clearMediationDirectoryState,
  loadMediationDirectoryState,
  rollbackStoredMediationDirectoryState,
  saveMediationDirectoryState,
} from './mediationDirectoryStorage.js';
import { VALID_SAFE_TRIAGE_INPUT, PII_LEAK_TEXT } from '../data/__fixtures__/mediationDirectoryFixtures.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('mediationDirectoryStorage (#4905)', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('refuses persistence without explicit user consent', () => {
    const res = saveMediationDirectoryState(
      {
        consentGranted: false,
        triageInput: VALID_SAFE_TRIAGE_INPUT,
        checkedItemIds: ['prep_timeline'],
      },
      { storage, actorId: 'user-a' }
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('CONSENT_REQUIRED');
    expect(storage.getItem(MEDIATION_DIRECTORY_STORAGE_KEY)).toBeNull();
  });

  it('isolates saved state per actorId and prevents guest/user leakage', () => {
    const saveA = saveMediationDirectoryState(
      {
        consentGranted: true,
        triageInput: VALID_SAFE_TRIAGE_INPUT,
        checkedItemIds: ['prep_timeline'],
        privateNotes: 'Prepared dated repair notice copy.',
      },
      { storage, actorId: 'user-a' }
    );
    expect(saveA.ok).toBe(true);

    const loadedA = loadMediationDirectoryState({ storage, actorId: 'user-a' });
    const loadedB = loadMediationDirectoryState({ storage, actorId: 'user-b' });
    const loadedGuest = loadMediationDirectoryState({ storage, actorId: null });

    expect(loadedA.checkedItemIds).toEqual(['prep_timeline']);
    expect(loadedB.checkedItemIds).toEqual([]);
    expect(loadedGuest.checkedItemIds).toEqual([]);
  });

  it('blocks PII writes and supports targeted purge + rollback', () => {
    const piiSave = saveMediationDirectoryState(
      {
        consentGranted: true,
        triageInput: VALID_SAFE_TRIAGE_INPUT,
        privateNotes: PII_LEAK_TEXT,
      },
      { storage, actorId: 'user-a' }
    );
    expect(piiSave.ok).toBe(false);
    expect(piiSave.reason).toBe('PII_BLOCKED');

    saveMediationDirectoryState(
      {
        consentGranted: true,
        triageInput: VALID_SAFE_TRIAGE_INPUT,
        checkedItemIds: ['prep_documents'],
        privateNotes: 'Copy of rent agreement ready.',
      },
      { storage, actorId: 'user-a' }
    );
    const rolled = rollbackStoredMediationDirectoryState({ storage, actorId: 'user-a' });
    expect(rolled.schemaVersion).toBe('chs-mediation-directory/v0');
    expect(rolled.checkedItemIds).toEqual(['prep_documents']);

    expect(clearMediationDirectoryState({ storage, actorId: 'user-a' })).toBe(true);
    expect(loadMediationDirectoryState({ storage, actorId: 'user-a' }).checkedItemIds).toEqual([]);
  });
});

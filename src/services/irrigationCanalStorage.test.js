import { describe, it, expect } from 'vitest';
import {
  IRRIGATION_CANAL_STORAGE_KEY,
  clearIrrigationCanalState,
  loadIrrigationCanalState,
  rollbackStoredIrrigationCanalState,
  saveIrrigationCanalState,
} from './irrigationCanalStorage.js';
import { SCHEMA_VERSION } from './irrigationCanalService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('irrigationCanalStorage (#4343)', () => {
  it('enforces explicit storage consent and isolates drafts per account', () => {
    const storage = createMemoryStorage();

    const denied = saveIrrigationCanalState(
      { consentGranted: false, summaryDraft: 'Draft without consent' },
      { storage, actorId: 'user_A' }
    );
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe('CONSENT_REQUIRED');

    const savedA = saveIrrigationCanalState(
      {
        consentGranted: true,
        intake: { jurisdiction: 'Maharashtra', canalId: 'MH/WRD/14820', grievanceCategory: 'schedule_not_published' },
        checkedItemIds: ['chk_canal_roster'],
        attachments: [
          {
            id: 'att_1',
            displayName: 'notice.jpg',
            mime: 'image/jpeg',
            finalBytes: 1024,
            sha256: 'abc123',
            metadataRemoved: ['exif', 'gps'],
            bytes: new Uint8Array([1, 2, 3]), // must never persist into localStorage
          },
        ],
        summaryDraft: 'User A private summary',
      },
      { storage, actorId: 'user_A' }
    );
    expect(savedA.ok).toBe(true);

    const rawStored = storage.getItem(IRRIGATION_CANAL_STORAGE_KEY);
    expect(rawStored).toBeTruthy();
    expect(rawStored).not.toContain('"bytes"');

    // User B cannot see User A's draft
    const loadedB = loadIrrigationCanalState({ storage, actorId: 'user_B' });
    expect(loadedB.summaryDraft).toBe('');
    expect(loadedB.attachments).toEqual([]);

    const loadedA = loadIrrigationCanalState({ storage, actorId: 'user_A' });
    expect(loadedA.schemaVersion).toBe(SCHEMA_VERSION);
    expect(loadedA.summaryDraft).toBe('User A private summary');
  });

  it('blocks PII writes via leak guard and clears/rolls back safely', () => {
    const storage = createMemoryStorage();

    const piiBlocked = saveIrrigationCanalState(
      {
        consentGranted: true,
        summaryDraft: 'Resident Aadhaar 4455 6677 8899 and phone 9876543210',
      },
      { storage, actorId: 'user_A' }
    );
    expect(piiBlocked.ok).toBe(false);
    expect(piiBlocked.reason).toBe('PII_BLOCKED');

    saveIrrigationCanalState(
      { consentGranted: true, summaryDraft: 'Clean canal summary', checkedItemIds: ['chk_canal_roster'] },
      { storage, actorId: 'user_A' }
    );
    const rolled = rollbackStoredIrrigationCanalState({ storage, actorId: 'user_A' });
    expect(rolled.schemaVersion).toBe('chs-irrigation-canal/v0');
    expect(rolled.summaryDraft).toBe('Clean canal summary');

    clearIrrigationCanalState({ storage, actorId: 'user_A' });
    expect(loadIrrigationCanalState({ storage, actorId: 'user_A' }).summaryDraft).toBe('');
  });
});

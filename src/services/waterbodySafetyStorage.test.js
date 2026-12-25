import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  WATERBODY_SAFETY_STORAGE_KEY,
  clearWaterbodySafetyState,
  loadWaterbodySafetyState,
  rollbackStoredWaterbodySafetyState,
  saveWaterbodySafetyState,
} from './waterbodySafetyStorage.js';
import { VALID_CITIZEN_WATCHLIST_DRAFT } from '../data/__fixtures__/waterbodySafetyFixtures.js';

function makeMockStorage() {
  const store = new Map();
  return {
    getItem: vi.fn((k) => (store.has(k) ? store.get(k) : null)),
    setItem: vi.fn((k, v) => store.set(k, String(v))),
    removeItem: vi.fn((k) => store.delete(k)),
    clear: vi.fn(() => store.clear()),
  };
}

describe('waterbodySafetyStorage (#4903)', () => {
  let storage;

  beforeEach(() => {
    storage = makeMockStorage();
  });

  it('requires explicit consent before persisting to browser storage', () => {
    const blocked = saveWaterbodySafetyState(
      { ...VALID_CITIZEN_WATCHLIST_DRAFT, consentGranted: false },
      { storage, actorId: 'user-a' }
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('CONSENT_REQUIRED');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('isolates stored watchlists and checklists per actor and prevents cross-account leakage', () => {
    const resA = saveWaterbodySafetyState(VALID_CITIZEN_WATCHLIST_DRAFT, {
      storage,
      actorId: 'user-a',
    });
    expect(resA.ok).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(WATERBODY_SAFETY_STORAGE_KEY, expect.any(String));

    const loadedA = loadWaterbodySafetyState({ storage, actorId: 'user-a' });
    expect(loadedA.watchlistSiteIds).toEqual(['wb-sukhna-lake-chd', 'wb-tehri-koti-reservoir']);

    const loadedB = loadWaterbodySafetyState({ storage, actorId: 'user-b' });
    expect(loadedB.watchlistSiteIds).toEqual([]);
    expect(loadedB.consentGranted).toBe(false);

    clearWaterbodySafetyState({ storage, actorId: 'user-a' });
    expect(loadWaterbodySafetyState({ storage, actorId: 'user-a' }).watchlistSiteIds).toEqual([]);
  });

  it('rejects personal identifiers and exact GPS coordinates in local storage notes', () => {
    const piiBlocked = saveWaterbodySafetyState(
      { ...VALID_CITIZEN_WATCHLIST_DRAFT, privateVisitNote: 'Call 9876543210 at gate' },
      { storage, actorId: 'user-a' }
    );
    expect(piiBlocked.ok).toBe(false);
    expect(piiBlocked.reason).toBe('PII_BLOCKED');

    const coordBlocked = saveWaterbodySafetyState(
      { ...VALID_CITIZEN_WATCHLIST_DRAFT, privateVisitNote: 'Meet at 30.7421, 76.8188' },
      { storage, actorId: 'user-a' }
    );
    expect(coordBlocked.ok).toBe(false);
    expect(coordBlocked.reason).toBe('SENSITIVE_LOCATION_BLOCKED');
  });

  it('migrates legacy v0.9.0 storage payloads and supports clean rollback', () => {
    storage.setItem(
      WATERBODY_SAFETY_STORAGE_KEY,
      JSON.stringify({
        selectedSite: 'wb-haridwar-ghat-uk',
        watchlist: ['wb-haridwar-ghat-uk'],
        consentGranted: true,
      })
    );
    const loaded = loadWaterbodySafetyState({ storage });
    expect(loaded.schemaVersion).toBe('1.0.0');
    expect(loaded.selectedWaterbodyId).toBe('wb-haridwar-ghat-uk');

    const rolled = rollbackStoredWaterbodySafetyState({ storage });
    expect(rolled.schemaVersion).toBe('0.9.0');
    expect(rolled.selectedSite).toBe('wb-haridwar-ghat-uk');
  });
});

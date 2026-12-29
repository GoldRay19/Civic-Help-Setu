import { describe, it, expect } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  FISHERFOLK_NAVIGATOR_STORAGE_KEY,
  clearFisherfolkWorkspaceState,
  getFisherfolkStorageConsent,
  loadFisherfolkWorkspaceDraftStatus,
  loadFisherfolkWorkspaceState,
  saveFisherfolkWorkspaceState,
  setFisherfolkStorageConsent,
} from './fisherfolkSupportNavigatorStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('fisherfolkSupportNavigatorStorage (#3806)', () => {
  it('registers chs_fisherfolk_support_navigator_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[FISHERFOLK_NAVIGATOR_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('does not persist private ledger state without explicit opt-in consent', () => {
    const storage = createMemoryStorage();
    expect(getFisherfolkStorageConsent(storage, 'fisher-a')).toBe(false);

    const res = saveFisherfolkWorkspaceState(
      { evidenceLedger: [{ id: 'ev1', title: 'Seasonal ban notice reference' }] },
      { storage, actorId: 'fisher-a' }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadFisherfolkWorkspaceState({ storage, actorId: 'fisher-a' })).toBeNull();
  });

  it('persists actor-scoped evidence ledger and chronology after consent and purges cleanly on withdrawal', () => {
    const storage = createMemoryStorage();
    setFisherfolkStorageConsent(true, storage, 'fisher-a');
    setFisherfolkStorageConsent(true, storage, 'fisher-b');

    const saveA = saveFisherfolkWorkspaceState(
      {
        evidenceLedger: [{ id: 'ev1', title: 'Harbour damage survey note' }],
        applicationRefs: [
          { id: 'a1', refNumber: 'KL-EKM-REL-2026-101', authorityOrPortal: 'Ernakulam DFO' },
        ],
        milestones: [],
        privateNotes: [{ id: 'n1', text: 'Verify society counter timing on Monday' }],
        checklistProgress: { 'chk-rel-circular': true },
      },
      { storage, actorId: 'fisher-a' }
    );
    expect(saveA.saved).toBe(true);
    expect(loadFisherfolkWorkspaceState({ storage, actorId: 'fisher-a' }).evidenceLedger).toHaveLength(1);
    expect(loadFisherfolkWorkspaceState({ storage, actorId: 'fisher-b' }).evidenceLedger).toHaveLength(0);

    clearFisherfolkWorkspaceState({ storage, actorId: 'fisher-a' });
    expect(getFisherfolkStorageConsent(storage, 'fisher-a')).toBe(false);
    expect(loadFisherfolkWorkspaceState({ storage, actorId: 'fisher-a' })).toBeNull();
    expect(getFisherfolkStorageConsent(storage, 'fisher-b')).toBe(true);
  });

  it('blocks saving OTPs, passwords, Aadhaar, PAN, vessel registration IDs, GPS, or bank accounts even after consent', () => {
    const storage = createMemoryStorage();
    setFisherfolkStorageConsent(true, storage, 'fisher-a');

    const badBank = saveFisherfolkWorkspaceState(
      {
        privateNotes: [{ id: 'n-bad', text: 'Bank account no 123456789012 and OTP 445566' }],
      },
      { storage, actorId: 'fisher-a' }
    );
    expect(badBank.saved).toBe(false);
    expect(badBank.reason).toContain('prohibited_sensitive_data');

    const badVessel = saveFisherfolkWorkspaceState(
      {
        privateNotes: [{ id: 'n-bad-2', text: 'Boat IND-KL-01-MM-1234 at 10.1234, 76.5678' }],
      },
      { storage, actorId: 'fisher-a' }
    );
    expect(badVessel.saved).toBe(false);
    expect(badVessel.reason).toContain('prohibited_sensitive_data');
  });

  it('reports draft recovery and corrupted storage states cleanly', () => {
    const storage = createMemoryStorage();
    expect(loadFisherfolkWorkspaceDraftStatus({ storage, actorId: 'fisher-a' }).recovered).toBe(
      false
    );

    setFisherfolkStorageConsent(true, storage, 'fisher-a');
    saveFisherfolkWorkspaceState(
      { evidenceLedger: [{ id: 'ev1', title: 'Cooperative membership verification note' }] },
      { storage, actorId: 'fisher-a' }
    );
    const recovered = loadFisherfolkWorkspaceDraftStatus({ storage, actorId: 'fisher-a' });
    expect(recovered.consentGranted).toBe(true);
    expect(recovered.recovered).toBe(true);
    expect(recovered.corrupted).toBe(false);

    storage.setItem(FISHERFOLK_NAVIGATOR_STORAGE_KEY, '{not-valid-json');
    const corrupted = loadFisherfolkWorkspaceDraftStatus({ storage, actorId: 'fisher-a' });
    expect(corrupted.corrupted).toBe(true);
    expect(corrupted.recovered).toBe(false);
  });
});

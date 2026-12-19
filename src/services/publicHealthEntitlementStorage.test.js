import { describe, it, expect, beforeEach } from 'vitest';
import {
  PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY,
  deletePublicHealthEntitlementNotes,
  exportPublicHealthEntitlementNotes,
  readPublicHealthEntitlementNotes,
  savePublicHealthEntitlementNotes,
} from './publicHealthEntitlementStorage';
import {
  STORAGE_DATA_CLASSIFICATIONS,
  STORAGE_INVENTORY_ALLOWLIST,
  purgeCitizenStorageOnConsentWithdrawal,
} from './sensitiveStorageGuardService';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('publicHealthEntitlementStorage', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('registers its storage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.classification).toBe(STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT);
    expect(entry.consentRequired).toBe(true);
  });

  it('saves, reads, exports, and deletes consent-gated local notes', () => {
    const saved = savePublicHealthEntitlementNotes(
      {
        consentGranted: true,
        stage: 'checking_scheme_eligibility',
        note: 'Confirm SECC household match on official portal.',
        completedChecklist: { separate_udid_and_insurance: true },
      },
      storage
    );
    expect(saved.consentGranted).toBe(true);
    expect(saved.stage).toBe('checking_scheme_eligibility');

    const loaded = readPublicHealthEntitlementNotes(storage);
    expect(loaded.note).toBe('Confirm SECC household match on official portal.');
    expect(loaded.completedChecklist.separate_udid_and_insurance).toBe(true);

    const exported = JSON.parse(exportPublicHealthEntitlementNotes(storage));
    expect(exported.progress.note).toBe('Confirm SECC household match on official portal.');

    deletePublicHealthEntitlementNotes(storage);
    expect(readPublicHealthEntitlementNotes(storage).note).toBe('');
  });

  it('rejects sensitive personal identifiers in local notes and purges on consent withdrawal', () => {
    expect(() =>
      savePublicHealthEntitlementNotes(
        { consentGranted: true, note: 'Aadhaar 1234 5678 9012' },
        storage
      )
    ).toThrow(/Do not store Aadhaar/);

    expect(() =>
      savePublicHealthEntitlementNotes(
        { consentGranted: true, note: 'ABHA 12-3456-7890-1234' },
        storage
      )
    ).toThrow(/Do not store Aadhaar/);

    savePublicHealthEntitlementNotes(
      { consentGranted: true, note: 'Safe preparation note' },
      storage
    );
    const purged = purgeCitizenStorageOnConsentWithdrawal(storage);
    expect(purged).toContain(PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY);
    expect(readPublicHealthEntitlementNotes(storage).note).toBe('');
  });

  it('throws cleanly when stored JSON is corrupted', () => {
    storage.setItem(PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY, '{broken-json');
    expect(() => readPublicHealthEntitlementNotes(storage)).toThrow(/corrupted/);
  });
});

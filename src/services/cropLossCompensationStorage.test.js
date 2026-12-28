import { describe, it, expect } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  CROP_LOSS_COMPENSATION_STORAGE_KEY,
  clearCropLossWorkspaceState,
  getCropLossStorageConsent,
  loadCropLossWorkspaceDraftStatus,
  loadCropLossWorkspaceState,
  saveCropLossWorkspaceState,
  setCropLossStorageConsent,
} from './cropLossCompensationStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('cropLossCompensationStorage (#3805)', () => {
  it('registers chs_crop_loss_compensation_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[CROP_LOSS_COMPENSATION_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('does not persist private crop-loss inventory or ledger without explicit opt-in consent', () => {
    const storage = createMemoryStorage();
    expect(getCropLossStorageConsent(storage, 'farmer-a')).toBe(false);

    const res = saveCropLossWorkspaceState(
      { cropLossInventory: [{ id: 'inv1', cropName: 'Soybean' }] },
      { storage, actorId: 'farmer-a' }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadCropLossWorkspaceState({ storage, actorId: 'farmer-a' })).toBeNull();
  });

  it('persists actor-scoped crop-loss inventory and chronology after consent and purges cleanly on withdrawal', () => {
    const storage = createMemoryStorage();
    setCropLossStorageConsent(true, storage, 'farmer-a');
    setCropLossStorageConsent(true, storage, 'farmer-b');

    const saveA = saveCropLossWorkspaceState(
      {
        cropLossInventory: [{ id: 'inv1', cropName: 'Paddy', channel: 'CROP_INSURANCE_PMFBY' }],
        evidenceLedger: [{ id: 'ev1', title: '72-hr intimation acknowledgement' }],
        applicationRefs: [
          {
            id: 'a1',
            refNumber: 'PMFBY-MH-2026-0419',
            authorityOrPortal: 'Notified Insurer',
            channel: 'CROP_INSURANCE_PMFBY',
          },
        ],
        milestones: [],
        privateNotes: [{ id: 'n1', text: 'Verify taluka counter schedule' }],
        checklistProgress: { 'chk-loc-season-notif': true },
      },
      { storage, actorId: 'farmer-a' }
    );
    expect(saveA.saved).toBe(true);
    expect(
      loadCropLossWorkspaceState({ storage, actorId: 'farmer-a' }).cropLossInventory
    ).toHaveLength(1);
    expect(
      loadCropLossWorkspaceState({ storage, actorId: 'farmer-b' }).cropLossInventory
    ).toHaveLength(0);

    clearCropLossWorkspaceState({ storage, actorId: 'farmer-a' });
    expect(getCropLossStorageConsent(storage, 'farmer-a')).toBe(false);
    expect(loadCropLossWorkspaceState({ storage, actorId: 'farmer-a' })).toBeNull();
    expect(getCropLossStorageConsent(storage, 'farmer-b')).toBe(true);
  });

  it('blocks saving OTPs, passwords, Aadhaar, PAN, KCC/bank accounts, or exact GPS even after consent', () => {
    const storage = createMemoryStorage();
    setCropLossStorageConsent(true, storage, 'farmer-a');

    const badBank = saveCropLossWorkspaceState(
      {
        privateNotes: [{ id: 'n-bad', text: 'Bank account no 123456789012 and OTP 445566' }],
      },
      { storage, actorId: 'farmer-a' }
    );
    expect(badBank.saved).toBe(false);
    expect(badBank.reason).toContain('prohibited_sensitive_data');

    const badGps = saveCropLossWorkspaceState(
      {
        privateNotes: [{ id: 'n-bad-2', text: 'Field at 21.1458, 79.0882 KCC no 998877665544' }],
      },
      { storage, actorId: 'farmer-a' }
    );
    expect(badGps.saved).toBe(false);
    expect(badGps.reason).toContain('prohibited_sensitive_data');
  });

  it('reports draft recovery and corrupted storage states cleanly', () => {
    const storage = createMemoryStorage();
    expect(loadCropLossWorkspaceDraftStatus({ storage, actorId: 'farmer-a' }).recovered).toBe(
      false
    );

    setCropLossStorageConsent(true, storage, 'farmer-a');
    saveCropLossWorkspaceState(
      { cropLossInventory: [{ id: 'inv1', cropName: 'Cotton' }] },
      { storage, actorId: 'farmer-a' }
    );
    const recovered = loadCropLossWorkspaceDraftStatus({ storage, actorId: 'farmer-a' });
    expect(recovered.consentGranted).toBe(true);
    expect(recovered.recovered).toBe(true);
    expect(recovered.corrupted).toBe(false);

    storage.setItem(CROP_LOSS_COMPENSATION_STORAGE_KEY, '{not-valid-json');
    const corrupted = loadCropLossWorkspaceDraftStatus({ storage, actorId: 'farmer-a' });
    expect(corrupted.corrupted).toBe(true);
    expect(corrupted.recovered).toBe(false);
  });
});

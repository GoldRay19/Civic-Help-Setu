import { describe, it, expect } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  TENANT_DEPOSIT_STORAGE_KEY,
  clearTenantWorkspaceState,
  getTenantStorageConsent,
  loadTenantWorkspaceDraftStatus,
  loadTenantWorkspaceState,
  saveTenantWorkspaceState,
  setTenantStorageConsent,
} from './tenantDepositDisputeStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('tenantDepositDisputeStorage (#3807)', () => {
  it('registers chs_tenant_deposit_dispute_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[TENANT_DEPOSIT_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('does not persist private ledger state without explicit opt-in consent', () => {
    const storage = createMemoryStorage();
    expect(getTenantStorageConsent(storage, 'tenant-a')).toBe(false);

    const res = saveTenantWorkspaceState(
      { evidenceLedger: [{ id: 'ev1', title: 'Move-out meter photo log' }] },
      { storage, actorId: 'tenant-a' }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadTenantWorkspaceState({ storage, actorId: 'tenant-a' })).toBeNull();
  });

  it('persists actor-scoped evidence ledger and chronology after consent and purges cleanly on withdrawal', () => {
    const storage = createMemoryStorage();
    setTenantStorageConsent(true, storage, 'tenant-a');
    setTenantStorageConsent(true, storage, 'tenant-b');

    const saveA = saveTenantWorkspaceState(
      {
        evidenceLedger: [{ id: 'ev1', title: 'Key handover slip' }],
        applicationRefs: [{ id: 'a1', refNumber: 'TN-RA-101', authorityOrPortal: 'Rent Authority' }],
        milestones: [],
        privateNotes: [{ id: 'n1', text: 'Call DLSA helpline 15100' }],
        checklistProgress: { 'chk-agreement': true },
      },
      { storage, actorId: 'tenant-a' }
    );
    expect(saveA.saved).toBe(true);
    expect(loadTenantWorkspaceState({ storage, actorId: 'tenant-a' }).evidenceLedger).toHaveLength(1);
    expect(loadTenantWorkspaceState({ storage, actorId: 'tenant-b' }).evidenceLedger).toHaveLength(0);

    clearTenantWorkspaceState({ storage, actorId: 'tenant-a' });
    expect(getTenantStorageConsent(storage, 'tenant-a')).toBe(false);
    expect(loadTenantWorkspaceState({ storage, actorId: 'tenant-a' })).toBeNull();
    expect(getTenantStorageConsent(storage, 'tenant-b')).toBe(true);
  });

  it('blocks saving OTPs, passwords, Aadhaar, PAN, or bank accounts even after consent is granted', () => {
    const storage = createMemoryStorage();
    setTenantStorageConsent(true, storage, 'tenant-a');

    const badSave = saveTenantWorkspaceState(
      {
        privateNotes: [{ id: 'n-bad', text: 'Bank account no 123456789012 and OTP 445566' }],
      },
      { storage, actorId: 'tenant-a' }
    );
    expect(badSave.saved).toBe(false);
    expect(badSave.reason).toContain('prohibited_sensitive_data');
  });

  it('reports draft recovery and corrupted storage states cleanly', () => {
    const storage = createMemoryStorage();
    expect(loadTenantWorkspaceDraftStatus({ storage, actorId: 'tenant-a' }).recovered).toBe(false);

    setTenantStorageConsent(true, storage, 'tenant-a');
    saveTenantWorkspaceState(
      { evidenceLedger: [{ id: 'ev1', title: 'Move-in inventory note' }] },
      { storage, actorId: 'tenant-a' }
    );
    const recovered = loadTenantWorkspaceDraftStatus({ storage, actorId: 'tenant-a' });
    expect(recovered.consentGranted).toBe(true);
    expect(recovered.recovered).toBe(true);
    expect(recovered.corrupted).toBe(false);

    storage.setItem(TENANT_DEPOSIT_STORAGE_KEY, '{not-valid-json');
    const corrupted = loadTenantWorkspaceDraftStatus({ storage, actorId: 'tenant-a' });
    expect(corrupted.corrupted).toBe(true);
    expect(corrupted.recovered).toBe(false);
  });
});

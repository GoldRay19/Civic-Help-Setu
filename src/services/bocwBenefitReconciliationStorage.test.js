import { describe, it, expect } from 'vitest';
import {
  BOCW_RECONCILIATION_STORAGE_KEY,
  clearBocwWorkspaceState,
  getBocwStorageConsent,
  loadBocwWorkspaceState,
  saveBocwWorkspaceState,
  setBocwStorageConsent,
} from './bocwBenefitReconciliationStorage';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('bocwBenefitReconciliationStorage (#3781)', () => {
  it('is registered in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const def = STORAGE_INVENTORY_ALLOWLIST[BOCW_RECONCILIATION_STORAGE_KEY];
    expect(def).toBeDefined();
    expect(def.consentRequired).toBe(true);
    expect(def.storageType).toBe('localStorage');
  });

  it('refuses persistence without explicit consent and saves/purges cleanly with consent', () => {
    const storage = createMemoryStorage();
    expect(getBocwStorageConsent(storage, 'worker-1')).toBe(false);

    const blocked = saveBocwWorkspaceState(
      { workerInput: { state: 'Delhi' }, checklistProgress: {}, evidenceLog: [] },
      { storage, actorId: 'worker-1' }
    );
    expect(blocked.saved).toBe(false);
    expect(blocked.reason).toBe('consent_required');

    setBocwStorageConsent(true, storage, 'worker-1');
    expect(getBocwStorageConsent(storage, 'worker-1')).toBe(true);

    const saved = saveBocwWorkspaceState(
      {
        workerInput: { state: 'Delhi', registrationDate: '2024-05-01' },
        checklistProgress: { renewal: ['ren-dates'] },
        evidenceLog: [
          {
            id: 'ev-1',
            eventDate: '2026-12-01',
            eventType: 'BENEFIT_APPLICATION',
            title: 'Submitted application',
          },
        ],
      },
      { storage, actorId: 'worker-1' }
    );
    expect(saved.saved).toBe(true);

    const loaded = loadBocwWorkspaceState({ storage, actorId: 'worker-1' });
    expect(loaded.workerInput.state).toBe('Delhi');
    expect(loaded.checklistProgress.renewal).toEqual(['ren-dates']);
    expect(loaded.evidenceLog).toHaveLength(1);

    // Other actors remain isolated
    expect(loadBocwWorkspaceState({ storage, actorId: 'worker-2' })).toBeNull();

    // Clear removes stored data
    clearBocwWorkspaceState({ storage, actorId: 'worker-1' });
    expect(getBocwStorageConsent(storage, 'worker-1')).toBe(false);
    expect(loadBocwWorkspaceState({ storage, actorId: 'worker-1' })).toBeNull();
  });

  it('blocks saving sensitive PII or credentials even when consent is granted', () => {
    const storage = createMemoryStorage();
    setBocwStorageConsent(true, storage, 'worker-1');

    const res = saveBocwWorkspaceState(
      {
        workerInput: { state: 'Uttar Pradesh' },
        checklistProgress: {},
        evidenceLog: [{ title: 'Aadhaar 1234 5678 9012', eventDate: '2026-12-01' }],
      },
      { storage, actorId: 'worker-1' }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toContain('prohibited_sensitive_data');
  });
});

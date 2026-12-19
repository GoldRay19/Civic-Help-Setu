import { describe, it, expect } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  clearFraWorkspaceState,
  FRA_WORKSPACE_STORAGE_KEY,
  getFraWorkspaceStorageConsent,
  loadFraWorkspaceState,
  saveFraWorkspaceState,
  setFraWorkspaceStorageConsent,
} from './forestRightsWorkspaceStorage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('forestRightsWorkspaceStorage (#3782)', () => {
  it('registers its storage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[FRA_WORKSPACE_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('refuses persistence without explicit consent and purges actor data when consent is revoked', () => {
    const storage = createMemoryStorage();

    expect(getFraWorkspaceStorageConsent(storage, 'actor-1')).toBe(false);
    const blocked = saveFraWorkspaceState({ checklistProgress: { IFR: ['ifr-public-doc'] } }, { storage, actorId: 'actor-1' });
    expect(blocked.saved).toBe(false);
    expect(blocked.reason).toBe('consent_required');

    const granted = setFraWorkspaceStorageConsent(true, storage, 'actor-1');
    expect(granted.consentGranted).toBe(true);

    const saved = saveFraWorkspaceState(
      {
        checklistProgress: { IFR: ['ifr-public-doc'] },
        objections: [{ id: 'obj-1', objectionSummary: 'Boundary check pending' }],
      },
      { storage, actorId: 'actor-1' }
    );
    expect(saved.saved).toBe(true);

    const loaded = loadFraWorkspaceState({ storage, actorId: 'actor-1' });
    expect(loaded.checklistProgress.IFR).toEqual(['ifr-public-doc']);
    expect(loaded.objections).toHaveLength(1);

    // Actor isolation
    expect(loadFraWorkspaceState({ storage, actorId: 'actor-2' })).toBeNull();

    // Clear workspace preserves consent
    expect(clearFraWorkspaceState({ storage, actorId: 'actor-1' })).toBe(true);
    expect(loadFraWorkspaceState({ storage, actorId: 'actor-1' }).objections).toEqual([]);

    // Revoking consent purges stored data
    const revoked = setFraWorkspaceStorageConsent(false, storage, 'actor-1');
    expect(revoked.consentGranted).toBe(false);
    expect(loadFraWorkspaceState({ storage, actorId: 'actor-1' })).toBeNull();
  });

  it('blocks saving credentials or sensitive PII into local storage', () => {
    const storage = createMemoryStorage();
    setFraWorkspaceStorageConsent(true, storage, 'actor-1');

    const res = saveFraWorkspaceState(
      {
        objections: [{ objectionSummary: 'Aadhaar 1234 5678 9012 and OTP is 445566' }],
      },
      { storage, actorId: 'actor-1' }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toContain('prohibited_sensitive_data');
  });
});

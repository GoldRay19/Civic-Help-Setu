import { describe, it, expect } from 'vitest';
import {
  clearPlannedShutdownDraft,
  loadPlannedShutdownDraft,
  savePlannedShutdownDraft,
} from './plannedShutdownMonitorStorage.js';
import { PLANNED_SHUTDOWN_STORAGE_KEY } from '../data/plannedShutdownMonitorData.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
}

describe('plannedShutdownMonitorStorage', () => {
  it('registers its localStorage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[PLANNED_SHUTDOWN_STORAGE_KEY]).toMatchObject({
      storageType: 'localStorage',
      consentRequired: true,
    });
  });

  it('refuses to persist draft without explicit consent', () => {
    const storage = createMemoryStorage();
    const res = savePlannedShutdownDraft(
      { consentGranted: false, utilityType: 'water', privateNotes: 'Should not save' },
      storage
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(storage.getItem(PLANNED_SHUTDOWN_STORAGE_KEY)).toBeNull();
  });

  it('persists, recovers, and clears a consented non-sensitive draft', () => {
    const storage = createMemoryStorage();
    const saved = savePlannedShutdownDraft(
      {
        consentGranted: true,
        utilityType: 'water',
        selectedState: 'Delhi',
        selectedNoticeId: 'psn-dl-water-2026-005',
        checkedChecklist: { 'chk-notice-copy': true },
        userObservations: [{ id: 'o1', observedAt: '2026-12-24T10:00', areaCorridor: 'Zone C', note: 'No supply yet' }],
        privateNotes: 'Follow up with official portal',
      },
      storage
    );
    expect(saved.saved).toBe(true);

    const recovered = loadPlannedShutdownDraft(storage);
    expect(recovered.recovered).toBe(true);
    expect(recovered.utilityType).toBe('water');
    expect(recovered.selectedState).toBe('Delhi');
    expect(recovered.checkedChecklist['chk-notice-copy']).toBe(true);
    expect(recovered.userObservations[0].isOfficialStatus).toBe(false);

    expect(clearPlannedShutdownDraft(storage)).toBe(true);
    expect(loadPlannedShutdownDraft(storage).recovered).toBe(false);
  });

  it('redacts sensitive data before writing and recovers safely from corrupted JSON', () => {
    const storage = createMemoryStorage();
    const res = savePlannedShutdownDraft(
      {
        consentGranted: true,
        privateNotes: 'Email me@example.org and Aadhaar 1234 5678 9012',
      },
      storage
    );
    expect(res.saved).toBe(true);
    expect(res.payload.privateNotes).not.toContain('me@example.org');
    expect(res.payload.privateNotes).not.toContain('1234 5678 9012');

    storage.setItem(PLANNED_SHUTDOWN_STORAGE_KEY, '{not-valid-json');
    const recovered = loadPlannedShutdownDraft(storage);
    expect(recovered.corrupted).toBe(true);
    expect(recovered.recovered).toBe(false);
  });
});

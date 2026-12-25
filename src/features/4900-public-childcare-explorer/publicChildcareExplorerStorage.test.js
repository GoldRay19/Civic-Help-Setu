import { describe, expect, it, vi } from 'vitest';
import { CHILDCARE_FACILITIES } from './__fixtures__/publicChildcareFixtures.js';
import {
  CHILDCARE_EXPLORER_STORAGE_KEY,
  createInitialChildcareProgress,
  deleteChildcareExplorerProgress,
  exportChildcareDraftJson,
  importChildcareDraftJson,
  readChildcareExplorerProgress,
  saveChildcareExplorerProgress,
} from './publicChildcareExplorerStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: vi.fn((k) => store.get(k) ?? null),
    setItem: vi.fn((k, v) => store.set(k, String(v))),
    removeItem: vi.fn((k) => store.delete(k)),
    clear: vi.fn(() => store.clear()),
  };
}

describe('publicChildcareExplorerStorage (#4900)', () => {
  it('stays memory-only unless explicit device-local consent is granted and persists via allowlisted key', () => {
    const storage = createMemoryStorage();
    const initial = createInitialChildcareProgress(CHILDCARE_FACILITIES[0]);

    const withoutConsent = saveChildcareExplorerProgress(
      { ...initial, consentGranted: false, notes: 'Ramp verified' },
      storage
    );
    expect(withoutConsent.consentGranted).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();

    const withConsent = saveChildcareExplorerProgress(
      {
        ...initial,
        consentGranted: true,
        completedChecklistIds: ['verify-operating-authority'],
        notes: 'Checked facility signboard and water filter.',
      },
      storage
    );
    expect(withConsent.consentGranted).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(CHILDCARE_EXPLORER_STORAGE_KEY, expect.any(String));

    const loaded = readChildcareExplorerProgress(storage);
    expect(loaded.completedChecklistIds).toEqual(['verify-operating-authority']);

    deleteChildcareExplorerProgress(storage);
    expect(storage.removeItem).toHaveBeenCalledWith(CHILDCARE_EXPLORER_STORAGE_KEY);
  });

  it('rejects child names, photos, and individual attendance records before persistence or export', () => {
    const storage = createMemoryStorage();
    const base = createInitialChildcareProgress(CHILDCARE_FACILITIES[0]);

    expect(() =>
      saveChildcareExplorerProgress(
        { ...base, consentGranted: true, notes: "Child's name: Aarav absent" },
        storage
      )
    ).toThrow(/Blocked child-level or sensitive input/i);

    expect(() =>
      saveChildcareExplorerProgress(
        { ...base, consentGranted: true, notes: 'Daily attendance register photo attached' },
        storage
      )
    ).toThrow(/Blocked child-level or sensitive input/i);

    expect(() =>
      importChildcareDraftJson(
        JSON.stringify({ progress: { notes: 'Child photo base64 data:image/jpeg;base64,' + 'A'.repeat(30) } }),
        CHILDCARE_FACILITIES[0]
      )
    ).toThrow(/Blocked child-level or sensitive input/i);
  });

  it('exports sanitized JSON drafts and resets checklist ticks on official facility revision change', () => {
    const facilityV2 = CHILDCARE_FACILITIES[0];
    const json = exportChildcareDraftJson(
      {
        consentGranted: true,
        facilityId: facilityV2.id,
        facilityRevision: 1,
        completedChecklistIds: ['verify-operating-authority'],
        notes: 'Facility-level signboard verified.',
      },
      facilityV2
    );

    const parsed = JSON.parse(json);
    expect(parsed.progress.consentGranted).toBe(false);
    expect(parsed.childPrivacyNotice).toMatch(/Zero child names/i);

    const imported = importChildcareDraftJson(json, facilityV2);
    expect(imported.progress.completedChecklistIds).toEqual([]);
    expect(imported.progress.facilityRevision).toBe(facilityV2.revision);
    expect(imported.revisionResetNotice).toMatch(/reset for re-verification/i);
  });
});

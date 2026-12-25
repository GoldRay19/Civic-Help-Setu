import { describe, it, expect } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  GIG_WORKER_JOURNEY_STORAGE_KEY,
  clearGigJourneyWorkspaceState,
  getGigJourneyStorageConsent,
  loadGigJourneyWorkspaceState,
  saveGigJourneyWorkspaceState,
  setGigJourneyStorageConsent,
} from './gigWorkerJourneyStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('gigWorkerJourneyStorage (#3780)', () => {
  it('registers chs_gig_worker_journey_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[GIG_WORKER_JOURNEY_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('does not persist local drafts without explicit opt-in consent', () => {
    const storage = createMemoryStorage();
    expect(getGigJourneyStorageConsent(storage, 'worker-1')).toBe(false);

    const res = saveGigJourneyWorkspaceState(
      { selectedState: 'Karnataka', selectedArrangement: 'platform' },
      { storage, actorId: 'worker-1' }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadGigJourneyWorkspaceState({ storage, actorId: 'worker-1' })).toBeNull();
  });

  it('persists actor-scoped local drafts after consent and purges cleanly on withdrawal', () => {
    const storage = createMemoryStorage();
    setGigJourneyStorageConsent(true, storage, 'worker-1');
    setGigJourneyStorageConsent(true, storage, 'worker-2');

    const save1 = saveGigJourneyWorkspaceState(
      {
        selectedState: 'Rajasthan',
        selectedArrangement: 'mixed',
        docStates: { doc_aadhaar_mobile: { status: 'ready', note: 'Checked offline' } },
        timelineEntries: [
          { id: 't1', stage: 'registration', status: 'submitted', title: 'Applied', date: '2026-12-10' },
        ],
      },
      { storage, actorId: 'worker-1' }
    );
    expect(save1.saved).toBe(true);
    expect(loadGigJourneyWorkspaceState({ storage, actorId: 'worker-1' }).timelineEntries).toHaveLength(1);
    expect(loadGigJourneyWorkspaceState({ storage, actorId: 'worker-2' }).timelineEntries).toHaveLength(0);

    clearGigJourneyWorkspaceState({ storage, actorId: 'worker-1' });
    expect(getGigJourneyStorageConsent(storage, 'worker-1')).toBe(false);
    expect(loadGigJourneyWorkspaceState({ storage, actorId: 'worker-1' })).toBeNull();
    expect(getGigJourneyStorageConsent(storage, 'worker-2')).toBe(true);
  });

  it('blocks saving OTPs, passwords, Aadhaar, PAN, or bank details even after consent', () => {
    const storage = createMemoryStorage();
    setGigJourneyStorageConsent(true, storage, 'worker-1');

    const badSave = saveGigJourneyWorkspaceState(
      {
        timelineEntries: [
          { id: 'bad', stage: 'registration', status: 'drafting', title: 'OTP is 445566', date: '2026-12-10' },
        ],
      },
      { storage, actorId: 'worker-1' }
    );
    expect(badSave.saved).toBe(false);
    expect(badSave.reason).toContain('prohibited_sensitive_data');
  });

  it('stores district context and unsubmitted source review drafts only after consent and purges them on withdrawal', () => {
    const storage = createMemoryStorage();
    setGigJourneyStorageConsent(true, storage, 'worker-1');
    const result = saveGigJourneyWorkspaceState(
      {
        selectedState: 'Karnataka',
        selectedDistrict: 'Mysuru',
        sourceCorrectionDrafts: [
          {
            id: 'draft-1',
            schemeId: 'central_eshram_nduw',
            state: 'Karnataka',
            district: 'Mysuru',
            issueType: 'stale_source',
            note: 'Review the dated source.',
            status: 'LOCAL_DRAFT_NOT_SUBMITTED',
            submitted: false,
          },
        ],
      },
      { storage, actorId: 'worker-1' }
    );
    expect(result.saved).toBe(true);
    const saved = loadGigJourneyWorkspaceState({ storage, actorId: 'worker-1' });
    expect(saved.selectedDistrict).toBe('Mysuru');
    expect(saved.sourceCorrectionDrafts).toHaveLength(1);
    expect(saved.sourceCorrectionDrafts[0].submitted).toBe(false);

    clearGigJourneyWorkspaceState({ storage, actorId: 'worker-1' });
    expect(loadGigJourneyWorkspaceState({ storage, actorId: 'worker-1' })).toBeNull();
  });
});

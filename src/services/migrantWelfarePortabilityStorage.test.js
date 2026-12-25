import { describe, it, expect } from 'vitest';
import {
  clearMigrantPortabilityState,
  getMigrantPortabilityStorageConsent,
  loadMigrantPortabilityState,
  MIGRANT_PORTABILITY_STORAGE_KEY,
  saveMigrantPortabilityState,
  setMigrantPortabilityStorageConsent,
} from './migrantWelfarePortabilityStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
  };
}

describe('migrantWelfarePortabilityStorage (#3779)', () => {
  it('registers its storage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired: true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[MIGRANT_PORTABILITY_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('refuses persistence until consent is granted and works completely offline once consented', () => {
    const storage = createMemoryStorage();
    expect(getMigrantPortabilityStorageConsent(storage, 'worker_1')).toBe(false);

    const beforeConsent = saveMigrantPortabilityState(
      { originState: 'Bihar', destinationState: 'Delhi' },
      { storage, actorId: 'worker_1' }
    );
    expect(beforeConsent.saved).toBe(false);
    expect(beforeConsent.reason).toBe('consent_required');

    const granted = setMigrantPortabilityStorageConsent(true, storage, 'worker_1');
    expect(granted.consentGranted).toBe(true);

    const saved = saveMigrantPortabilityState(
      {
        originState: 'Bihar',
        destinationState: 'Delhi',
        benefitCategory: 'worker_board',
        checklistProgress: { chk_addr_eshram: true },
        documentProgress: { doc_ration_card_copy: true },
        handoverItems: [
          {
            id: 'ho_1',
            title: 'BBOCW Claim',
            maskedReferenceId: 'BBOCW-****-22',
            status: 'pending_origin',
          },
        ],
      },
      { storage, actorId: 'worker_1' }
    );
    expect(saved.saved).toBe(true);

    const loaded = loadMigrantPortabilityState({ storage, actorId: 'worker_1' });
    expect(loaded.originState).toBe('Bihar');
    expect(loaded.destinationState).toBe('Delhi');
    expect(loaded.checklistProgress.chk_addr_eshram).toBe(true);
    expect(loaded.handoverItems).toHaveLength(1);

    // Actor isolation check
    expect(loadMigrantPortabilityState({ storage, actorId: 'worker_2' })).toBeNull();
  });

  it('blocks saving Aadhaar, bank account, or IFSC credentials and purges on consent withdrawal', () => {
    const storage = createMemoryStorage();
    setMigrantPortabilityStorageConsent(true, storage, 'worker_1');

    const badAadhaar = saveMigrantPortabilityState(
      {
        originState: 'Uttar Pradesh',
        destinationState: 'Maharashtra',
        handoverItems: [{ title: 'Test 4321 8765 1234' }],
      },
      { storage, actorId: 'worker_1' }
    );
    expect(badAadhaar.saved).toBe(false);
    expect(badAadhaar.reason).toContain('prohibited_sensitive_data');

    const badIfsc = saveMigrantPortabilityState(
      {
        originState: 'Uttar Pradesh',
        destinationState: 'Maharashtra',
        handoverItems: [{ title: 'IFSC SBIN0004321' }],
      },
      { storage, actorId: 'worker_1' }
    );
    expect(badIfsc.saved).toBe(false);

    clearMigrantPortabilityState({ storage, actorId: 'worker_1' });
    expect(getMigrantPortabilityStorageConsent(storage, 'worker_1')).toBe(false);
    expect(loadMigrantPortabilityState({ storage, actorId: 'worker_1' })).toBeNull();
  });

  it('persists district context and unsubmitted source review drafts only with consent, and purges them', () => {
    const storage = createMemoryStorage();
    setMigrantPortabilityStorageConsent(true, storage, 'worker_1');
    const saved = saveMigrantPortabilityState(
      {
        originState: 'Uttar Pradesh',
        originDistrict: 'Prayagraj',
        destinationState: 'Maharashtra',
        destinationDistrict: 'Pune',
        sourceReviewDrafts: [
          {
            id: 'review-1',
            ruleId: 'central_onorc_ration',
            issueType: 'stale_source',
            corridor: {
              originState: 'Uttar Pradesh',
              originDistrict: 'Prayagraj',
              destinationState: 'Maharashtra',
              destinationDistrict: 'Pune',
            },
            note: 'Recheck source date.',
            status: 'LOCAL_DRAFT_NOT_SUBMITTED',
            submitted: false,
          },
          {
            id: 'review-2',
            ruleId: 'central_onorc_ration',
            issueType: 'stale_source',
            corridor: { originState: 'Uttar Pradesh', destinationState: 'Maharashtra' },
            note: 'Source was submitted for human review.',
            status: 'PENDING_HUMAN_REVIEW',
            submitted: true,
            submittedAt: '2026-12-20T12:00:00.000Z',
          },
        ],
      },
      { storage, actorId: 'worker_1' }
    );
    expect(saved.saved).toBe(true);
    const loaded = loadMigrantPortabilityState({ storage, actorId: 'worker_1' });
    expect(loaded.originDistrict).toBe('Prayagraj');
    expect(loaded.destinationDistrict).toBe('Pune');
    expect(loaded.sourceReviewDrafts).toHaveLength(2);
    expect(loaded.sourceReviewDrafts[0].submitted).toBe(false);
    expect(loaded.sourceReviewDrafts[1]).toMatchObject({
      submitted: true,
      status: 'PENDING_HUMAN_REVIEW',
      submittedAt: '2026-12-20T12:00:00.000Z',
    });

    clearMigrantPortabilityState({ storage, actorId: 'worker_1' });
    expect(loadMigrantPortabilityState({ storage, actorId: 'worker_1' })).toBeNull();
  });

  it('rejects personal data in district and source-review draft persistence', () => {
    const storage = createMemoryStorage();
    setMigrantPortabilityStorageConsent(true, storage, 'worker_1');
    const saved = saveMigrantPortabilityState(
      { originDistrict: 'Call 9876543210', sourceReviewDrafts: [] },
      { storage, actorId: 'worker_1' }
    );
    expect(saved.saved).toBe(false);
    expect(saved.reason).toContain('PHONE_NUMBER');
  });
});

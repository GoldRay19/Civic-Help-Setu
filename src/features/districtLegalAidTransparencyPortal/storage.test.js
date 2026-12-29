import { describe, it, expect, beforeEach } from 'vitest';
import { SCHEMA_VERSION } from './catalog.js';
import {
  clearPortalState,
  loadPortalState,
  savePortalState,
  STORAGE_KEY,
} from './storage.js';

function createMockStorage({ throwOnSet = false } = {}) {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (throwOnSet) throw new Error('QuotaExceededError');
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _dump: () => map,
  };
}

describe('districtLegalAidTransparencyPortal — consent-gated storage', () => {
  let mockStore;
  beforeEach(() => {
    mockStore = createMockStorage();
    clearPortalState(mockStore);
  });

  it('performs zero writes before opt-in consent', () => {
    const res = savePortalState(
      {
        consentGranted: false,
        selectedJurisdictionId: 'maharashtra',
        checkedDocs: ['doc_identity'],
      },
      mockStore,
    );
    expect(res.saved).toBe(false);
    expect(mockStore.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts PII and strips upload keys before persisting with consent', () => {
    const res = savePortalState(
      {
        consentGranted: true,
        selectedJurisdictionId: 'karnataka',
        customDistrict: 'Mysuru',
        checkedDocs: ['doc_identity'],
        photo: 'drop-me',
        milestoneNotes: [
          {
            id: 'n1',
            milestoneId: 'ms_acknowledgement',
            milestoneTitle: 'Receipt',
            maskedRef: '9800000001',
            recordedDate: '2026-12-20',
            classification: 'observation',
            note: 'Call 9800000001 or test@example.invalid',
            aadhaarFile: 'drop-me-too',
          },
        ],
      },
      mockStore,
    );
    expect(res.saved).toBe(true);
    const raw = mockStore.getItem(STORAGE_KEY);
    expect(raw).not.toContain('9800000001');
    expect(raw).not.toContain('test@example.invalid');
    expect(raw).not.toContain('aadhaarFile');
    expect(raw).not.toContain('drop-me');

    const loaded = loadPortalState(mockStore);
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(loaded.state.selectedJurisdictionId).toBe('karnataka');
    expect(loaded.state.milestoneNotes[0].maskedRef).toMatch(/^MASKED-/);
  });

  it('deletes stored data immediately when consent is withdrawn', () => {
    savePortalState({ consentGranted: true, selectedJurisdictionId: 'kerala' }, mockStore);
    expect(mockStore.getItem(STORAGE_KEY)).not.toBeNull();

    savePortalState({ consentGranted: false, selectedJurisdictionId: 'kerala' }, mockStore);
    expect(mockStore.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers safely from corrupt JSON payloads', () => {
    mockStore.setItem(STORAGE_KEY, '{corrupt json!!!');
    const loaded = loadPortalState(mockStore);
    expect(loaded.state).toBeNull();
    expect(loaded.recoveredFromCorruption).toBe(true);
    expect(mockStore.getItem(STORAGE_KEY)).toBeNull();
  });

  it('migrates legacy 0.9.0 records to 2026.1 without inventing URLs or dates', () => {
    mockStore.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: '0.9.0',
        consent: true,
        stateId: 'tamil_nadu',
        district: 'Madurai',
        categoryId: 'woman_child',
        docs: ['doc_intake_form'],
        drafts: [],
      }),
    );
    const loaded = loadPortalState(mockStore);
    expect(loaded.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(loaded.state.selectedJurisdictionId).toBe('tamil_nadu');
    expect(loaded.state.customDistrict).toBe('Madurai');
    expect(loaded.state.selectedCategoryId).toBe('woman_child');
    expect(loaded.state.checkedDocs).toEqual(['doc_intake_form']);
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    const broken = createMockStorage({ throwOnSet: true });
    const res = savePortalState({ consentGranted: true, selectedJurisdictionId: 'delhi' }, broken);
    expect(res.saved).toBe(true);
    expect(res.backend).toBe('memory');
  });
});

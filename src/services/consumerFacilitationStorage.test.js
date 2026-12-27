import { describe, it, expect, beforeEach } from 'vitest';
import {
  CONSUMER_FACILITATION_STORAGE_KEY,
  clearConsumerFacilitationState,
  loadConsumerFacilitationState,
  saveConsumerFacilitationState,
} from './consumerFacilitationStorage';
import { SYNTHETIC_PII_SENTINELS } from '../data/__fixtures__/consumerFacilitationFixtures';

function makeMockStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
    _map: map,
  };
}

describe('consumerFacilitationStorage', () => {
  let storage;

  beforeEach(() => {
    storage = makeMockStorage();
  });

  it('refuses to save without explicit consent', () => {
    const res = saveConsumerFacilitationState(
      { consentGranted: false, completedStepIds: ['step-identify-category'] },
      { storage, actorId: 'user-a' }
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('CONSENT_REQUIRED');
    expect(storage._map.size).toBe(0);
  });

  it('isolates saved drafts per actor account and clears cleanly', () => {
    const saveA = saveConsumerFacilitationState(
      {
        consentGranted: true,
        selectedCategoryId: 'defective_goods',
        completedStepIds: ['step-identify-category'],
      },
      { storage, actorId: 'user-a' }
    );
    expect(saveA.ok).toBe(true);

    const saveB = saveConsumerFacilitationState(
      {
        consentGranted: true,
        selectedCategoryId: 'overcharging_mrp',
        completedStepIds: ['step-separate-level'],
      },
      { storage, actorId: 'user-b' }
    );
    expect(saveB.ok).toBe(true);

    const loadedA = loadConsumerFacilitationState({ storage, actorId: 'user-a' });
    const loadedB = loadConsumerFacilitationState({ storage, actorId: 'user-b' });
    expect(loadedA.selectedCategoryId).toBe('defective_goods');
    expect(loadedB.selectedCategoryId).toBe('overcharging_mrp');

    clearConsumerFacilitationState({ storage, actorId: 'user-a' });
    expect(loadConsumerFacilitationState({ storage, actorId: 'user-a' }).completedStepIds).toEqual([]);
    expect(loadConsumerFacilitationState({ storage, actorId: 'user-b' }).selectedCategoryId).toBe(
      'overcharging_mrp'
    );
    expect(storage.getItem(CONSUMER_FACILITATION_STORAGE_KEY)).toBeTruthy();
  });

  it('blocks writes containing forbidden PII or credentials', () => {
    const res = saveConsumerFacilitationState(
      {
        consentGranted: true,
        selectedDistrictLabel: SYNTHETIC_PII_SENTINELS.aadhaarText,
      },
      { storage, actorId: 'user-a' }
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('PII_BLOCKED');
  });
});

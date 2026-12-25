import { describe, it, expect, beforeEach } from 'vitest';
import {
  PRODUCT_SAFETY_STORAGE_KEY,
  clearProductSafetyState,
  loadProductSafetyState,
  rollbackStoredProductSafetyState,
  saveProductSafetyState,
} from './productSafetyStorage.js';
import { createSampleChronology, createSampleIntake } from '../data/__fixtures__/productSafetyFixtures.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('productSafetyStorage (#4902)', () => {
  let storage;

  beforeEach(() => {
    storage = makeMemoryStorage();
  });

  it('requires explicit consent before persisting locally', () => {
    const res = saveProductSafetyState(
      {
        consentGranted: false,
        intake: createSampleIntake(),
        chronology: createSampleChronology(),
      },
      { storage, actorId: 'user-a' }
    );
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('CONSENT_REQUIRED');
    expect(storage.getItem(PRODUCT_SAFETY_STORAGE_KEY)).toBeNull();
  });

  it('isolates private chronologies across accounts and blocks PII writes', () => {
    const saveA = saveProductSafetyState(
      {
        consentGranted: true,
        intake: createSampleIntake({ modelNumber: 'MODEL-A' }),
        chronology: createSampleChronology(),
        attachments: [{ id: 'a1', displayName: 'p.jpg', mime: 'image/jpeg', finalBytes: 120, sha256: 'abc', bytes: new Uint8Array([1, 2]) }],
      },
      { storage, actorId: 'user-a' }
    );
    expect(saveA.ok).toBe(true);
    expect(saveA.state.attachments[0].bytes).toBeUndefined();

    const saveB = saveProductSafetyState(
      {
        consentGranted: true,
        intake: createSampleIntake({ modelNumber: 'MODEL-B' }),
        chronology: [],
      },
      { storage, actorId: 'user-b' }
    );
    expect(saveB.ok).toBe(true);

    expect(loadProductSafetyState({ storage, actorId: 'user-a' }).intake.modelNumber).toBe('MODEL-A');
    expect(loadProductSafetyState({ storage, actorId: 'user-b' }).intake.modelNumber).toBe('MODEL-B');
    expect(loadProductSafetyState({ storage, actorId: null }).intake.modelNumber).toBe('');

    const piiBlocked = saveProductSafetyState(
      {
        consentGranted: true,
        intake: createSampleIntake({ observedDefect: 'Phone 9876543210' }),
      },
      { storage, actorId: 'user-a' }
    );
    expect(piiBlocked.ok).toBe(false);
    expect(piiBlocked.reason).toBe('PII_BLOCKED');

    clearProductSafetyState({ storage, actorId: 'user-a' });
    expect(loadProductSafetyState({ storage, actorId: 'user-a' }).chronology).toEqual([]);
    expect(loadProductSafetyState({ storage, actorId: 'user-b' }).intake.modelNumber).toBe('MODEL-B');
  });

  it('supports schema rollback on stored state', () => {
    saveProductSafetyState(
      {
        consentGranted: true,
        intake: createSampleIntake({ batchCode: 'ROLL-1' }),
        chronology: createSampleChronology(),
      },
      { storage, actorId: 'user-r' }
    );
    const rb = rollbackStoredProductSafetyState({ storage, actorId: 'user-r' });
    expect(rb.ok).toBe(true);
    expect(rb.state.schemaVersion).toBe('chs-product-safety/v0');
    expect(rb.state.intake.batchCode).toBe('ROLL-1');
  });
});

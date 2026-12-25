import { describe, it, expect, beforeEach } from 'vitest';
import {
  CEMETERY_NAVIGATOR_STORAGE_KEY,
  clearCemeteryNavigatorState,
  exportCemeteryNavigatorStorageJson,
  loadCemeteryNavigatorState,
  rollbackStoredCemeteryNavigatorState,
  saveCemeteryNavigatorState,
} from './cemeteryNavigatorStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import { PII_DECEASED_LEAK_PAYLOADS } from '../data/__fixtures__/cemeteryNavigatorFixtures.js';

function makeMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('cemeteryNavigatorStorage (#4901)', () => {
  let storage;

  beforeEach(() => {
    storage = makeMockStorage();
  });

  it('registers chs_cemetery_navigator_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[CEMETERY_NAVIGATOR_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('writes zero data without explicit user consent and enforces deceased/family PII and title-claim blocks', () => {
    const noConsent = saveCemeteryNavigatorState(
      { consentGranted: false, cemeteryZoneLabel: 'Ward 2 Cemetery' },
      { storage, actorId: 'user_A' }
    );
    expect(noConsent).toEqual({ ok: false, reason: 'CONSENT_REQUIRED' });
    expect(storage.getItem(CEMETERY_NAVIGATOR_STORAGE_KEY)).toBeNull();

    const piiBlocked = saveCemeteryNavigatorState(
      {
        consentGranted: true,
        cemeteryZoneLabel: PII_DECEASED_LEAK_PAYLOADS.deceasedName,
      },
      { storage, actorId: 'user_A' }
    );
    expect(piiBlocked).toEqual({ ok: false, reason: 'PII_BLOCKED' });

    const titleBlocked = saveCemeteryNavigatorState(
      {
        consentGranted: true,
        validatedTitle: true,
      },
      { storage, actorId: 'user_A' }
    );
    expect(titleBlocked).toEqual({ ok: false, reason: 'TITLE_CLAIM_BLOCKED' });
  });

  it('isolates saved drafts per account, supports JSON export, v0 rollback, and clear', () => {
    const resA = saveCemeteryNavigatorState(
      {
        consentGranted: true,
        jurisdiction: 'Delhi',
        trackId: 'plot_record_enquiry',
        cemeteryZoneLabel: 'North Municipal Section B',
      },
      { storage, actorId: 'user_A' }
    );
    expect(resA.ok).toBe(true);

    const resB = saveCemeteryNavigatorState(
      {
        consentGranted: true,
        jurisdiction: 'Maharashtra',
        trackId: 'fee_dispute',
        cemeteryZoneLabel: 'Ward 9 Ground',
      },
      { storage, actorId: 'user_B' }
    );
    expect(resB.ok).toBe(true);

    expect(loadCemeteryNavigatorState({ storage, actorId: 'user_A' }).jurisdiction).toBe('Delhi');
    expect(loadCemeteryNavigatorState({ storage, actorId: 'user_B' }).jurisdiction).toBe('Maharashtra');
    expect(loadCemeteryNavigatorState({ storage, actorId: null }).cemeteryZoneLabel).toBe('');

    const exported = JSON.parse(exportCemeteryNavigatorStorageJson({ storage, actorId: 'user_A' }));
    expect(exported.cemeteryZoneLabel).toBe('North Municipal Section B');

    const rolled = rollbackStoredCemeteryNavigatorState({ storage, actorId: 'user_A' });
    expect(rolled.schemaVersion).toBe('chs-cemetery-navigator/v0');
    expect(rolled.cemeteryZoneLabel).toBe('North Municipal Section B');

    clearCemeteryNavigatorState({ storage, actorId: 'user_A' });
    expect(loadCemeteryNavigatorState({ storage, actorId: 'user_A' }).consentGranted).toBe(false);
    expect(loadCemeteryNavigatorState({ storage, actorId: 'user_B' }).jurisdiction).toBe('Maharashtra');
  });
});

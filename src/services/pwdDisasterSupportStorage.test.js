import { describe, it, expect, beforeEach } from 'vitest';
import {
  PWD_DISASTER_STORAGE_KEY,
  deletePwdPreparednessData,
  exportPwdPreparednessJson,
  getPwdStorageConsent,
  readPwdPreparednessState,
  savePwdPreparednessState,
  setPwdStorageConsent,
} from './pwdDisasterSupportStorage';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService';

function makeMockStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

describe('pwdDisasterSupportStorage (#3744)', () => {
  let storage;

  beforeEach(() => {
    storage = makeMockStorage();
  });

  it('registers chs_pwd_disaster_support_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[PWD_DISASTER_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('requires explicit opt-in consent and purges on consent withdrawal', () => {
    expect(getPwdStorageConsent(storage)).toBe(false);

    expect(() =>
      savePwdPreparednessState(
        {
          completedChecklist: { prep_waterproof_docs: true },
          privateNote: 'Spare charger in waterproof bag',
        },
        storage
      )
    ).toThrow(/consent/i);

    const optIn = setPwdStorageConsent(
      true,
      {
        completedChecklist: { prep_waterproof_docs: true, unknown_id: true },
        alertPreferences: {
          channels: ['visual_high_contrast', 'spoken_readout'],
          plainLanguagePreferred: true,
        },
        privateNote: 'Keep spare hearing aid batteries in pouch',
      },
      storage
    );
    expect(optIn.consentGranted).toBe(true);
    expect(storage.getItem(PWD_DISASTER_STORAGE_KEY)).toBeTruthy();

    const loaded = readPwdPreparednessState(storage);
    expect(loaded.consentGranted).toBe(true);
    expect(loaded.completedChecklist).toEqual({ prep_waterproof_docs: true });
    expect(loaded.alertPreferences.channels).toEqual(['visual_high_contrast', 'spoken_readout']);

    const revoked = setPwdStorageConsent(false, {}, storage);
    expect(revoked.consentGranted).toBe(false);
    expect(storage.getItem(PWD_DISASTER_STORAGE_KEY)).toBeNull();
  });

  it('rejects PII, home addresses, GPS coordinates, and medical diagnoses in local notes', () => {
    setPwdStorageConsent(true, {}, storage);

    expect(() =>
      savePwdPreparednessState({ privateNote: 'Aadhaar 1234 5678 9012' }, storage)
    ).toThrow(/privacy/i);

    expect(() =>
      savePwdPreparednessState({ privateNote: 'House No 14, Sector 5, 226001' }, storage)
    ).toThrow(/privacy/i);

    expect(() =>
      savePwdPreparednessState({ privateNote: '28.6139, 77.2090' }, storage)
    ).toThrow(/privacy/i);

    expect(() =>
      savePwdPreparednessState({ privateNote: 'Diagnosis: epilepsy medication dosage' }, storage)
    ).toThrow(/privacy/i);
  });

  it('supports sanitized JSON export and full deletion', () => {
    setPwdStorageConsent(
      true,
      {
        completedChecklist: { prep_device_spares: true },
        privateNote: 'Wheelchair puncture kit packed',
      },
      storage
    );

    const exported = JSON.parse(exportPwdPreparednessJson(null, storage));
    expect(exported.privacyNotice).toContain('no home location, medical diagnosis');
    expect(exported.data.completedChecklist).toEqual({ prep_device_spares: true });

    const redactedExport = JSON.parse(
      exportPwdPreparednessJson(
        { privateNote: 'Call 9876543210' },
        makeMockStorage()
      )
    );
    expect(redactedExport.data.privateNote).toBe('[REDACTED_FOR_PRIVACY]');

    expect(deletePwdPreparednessData(storage)).toBe(true);
    expect(storage.getItem(PWD_DISASTER_STORAGE_KEY)).toBeNull();
  });
});

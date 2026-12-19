import { describe, it, expect } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  DISABILITY_TAX_STORAGE_KEY,
  deleteDisabilityTaxPrep,
  exportDisabilityTaxPrep,
  readDisabilityTaxPrep,
  saveDisabilityTaxPrep,
  setDisabilityTaxStorageConsent,
} from './disabilityTaxDeductionStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('disabilityTaxDeductionStorage (#3740)', () => {
  it('registers chs_disability_tax_prep_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[DISABILITY_TAX_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('refuses to save notes or checklist without explicit storage consent', () => {
    const storage = createMemoryStorage();
    expect(() =>
      saveDisabilityTaxPrep(
        { filingStage: 'comparing_regimes', note: 'Compare Old vs New Regime' },
        storage
      )
    ).toThrow(/consent/i);
    expect(readDisabilityTaxPrep(storage).consentGranted).toBe(false);
  });

  it('persists sanitized prep state with consent, exports JSON, and purges on delete or consent withdrawal', () => {
    const storage = createMemoryStorage();
    const consented = setDisabilityTaxStorageConsent(true, storage);
    expect(consented.consentGranted).toBe(true);

    const saved = saveDisabilityTaxPrep(
      {
        consentGranted: true,
        filingStage: 'comparing_regimes',
        selectedTaxYear: 'AY_2026_27',
        note: 'Form 10-IA signed by CMO; verify Old Regime total tax.',
        completedChecklist: { tax_year_and_act: true },
      },
      storage
    );
    expect(saved.note).toContain('Form 10-IA signed by CMO');

    const loaded = readDisabilityTaxPrep(storage);
    expect(loaded.filingStage).toBe('comparing_regimes');
    expect(loaded.completedChecklist.tax_year_and_act).toBe(true);

    const exported = JSON.parse(exportDisabilityTaxPrep(storage));
    expect(exported.preparation.note).toContain('Form 10-IA');

    setDisabilityTaxStorageConsent(false, storage);
    expect(readDisabilityTaxPrep(storage).consentGranted).toBe(false);
    expect(readDisabilityTaxPrep(storage).note).toBe('');

    deleteDisabilityTaxPrep(storage);
    expect(storage.getItem(DISABILITY_TAX_STORAGE_KEY)).toBeNull();
  });

  it('blocks PAN, Aadhaar, UDID numbers, IFSC codes, phone numbers, and OTPs in local notes', () => {
    const storage = createMemoryStorage();
    setDisabilityTaxStorageConsent(true, storage);

    for (const badText of [
      'My PAN is ABCDE1234F',
      'Aadhaar 1234 5678 9012',
      'UDID DL0123456789012345',
      'IFSC SBIN0001234',
      'Call 9876543210',
      'OTP 445566',
    ]) {
      expect(() =>
        saveDisabilityTaxPrep({ consentGranted: true, note: badText }, storage)
      ).toThrow(/Do not store/i);
    }
  });

  it('throws readable error when local storage payload is corrupted', () => {
    const storage = createMemoryStorage();
    storage.setItem(DISABILITY_TAX_STORAGE_KEY, '{invalid-json');
    expect(() => readDisabilityTaxPrep(storage)).toThrow(/corrupted/i);
  });
});

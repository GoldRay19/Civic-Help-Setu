import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  hasDisallowedUploadFields,
  inspectSensitiveInput,
  redactUserNote,
  sanitizeDraftObject,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidOfficialSourceUrl,
  validateCorrectionInput,
  validateSourceRecord,
} from './schema.js';
import {
  clearLocalPrep,
  loadLocalPrep,
  saveLocalPrep,
  STORAGE_KEY,
} from './storage.js';

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    size: () => data.size,
  };
}

describe('disasterReliefCampNavigator privacy and schema', () => {
  it('validates every cataloged official source record', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(10);
    for (const src of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(src);
      expect(result.valid, `${src.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects non-official, HTTP, credentialed, or parameterized URLs and invalid dates', () => {
    expect(isValidOfficialSourceUrl('https://ndma.gov.in/')).toBe(true);
    expect(isValidOfficialSourceUrl('https://rahat.up.nic.in/')).toBe(true);
    expect(isValidOfficialSourceUrl('http://ndma.gov.in/')).toBe(false);
    expect(isValidOfficialSourceUrl('https://example.com/')).toBe(false);
    expect(isValidOfficialSourceUrl('https://ndma.gov.in/?token=1')).toBe(false);
    expect(isValidOfficialSourceUrl('https://ndma.gov.in/#frag')).toBe(false);
    expect(isValidOfficialSourceUrl('https://user:pass@ndma.gov.in/')).toBe(false);

    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('detects and redacts sensitive identifiers, bank details, OTPs, and GPS pairs', () => {
    const sample =
      'PAN ABCDE1234F, IFSC SBIN0001234, account 123456789012, otp: 4821, 28.6139, 77.2090, alice@example.com';
    const check = inspectSensitiveInput(sample);
    expect(check.hasSensitiveData).toBe(true);
    expect(check.flags.length).toBeGreaterThan(0);

    const clean = redactUserNote(sample);
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('123456789012');
    expect(clean).not.toContain('4821');
    expect(clean).not.toContain('28.6139');
    expect(clean).not.toContain('alice@example.com');
  });

  it('blocks and strips disallowed upload payload keys', () => {
    const payload = {
      category: 'changed_rule',
      jurisdiction: 'Odisha',
      summary: 'Official circular updated without personal data.',
      documentCopy: 'base64-binary',
    };
    expect(hasDisallowedUploadFields(payload)).toBe(true);
    expect(validateCorrectionInput(payload).valid).toBe(false);

    const stripped = sanitizeDraftObject(payload);
    expect('documentCopy' in stripped).toBe(false);
  });

  it('enforces explicit consent before writing local storage and clears cleanly', () => {
    const store = createMemoryStorage();
    const denied = saveLocalPrep({ localNote: 'test' }, { consent: false, storageOverride: store });
    expect(denied.saved).toBe(false);
    expect(store.size()).toBe(0);

    const allowed = saveLocalPrep(
      { localNote: 'Call office note with IFSC SBIN0001234', jurisdictionId: 'kerala' },
      { consent: true, storageOverride: store },
    );
    expect(allowed.saved).toBe(true);
    expect(store.getItem(STORAGE_KEY)).toBeTruthy();
    expect(store.getItem(STORAGE_KEY)).not.toContain('SBIN0001234');

    const loaded = loadLocalPrep(store);
    expect(loaded.jurisdictionId).toBe('kerala');

    clearLocalPrep(store);
    expect(loadLocalPrep(store)).toBeNull();
  });
});

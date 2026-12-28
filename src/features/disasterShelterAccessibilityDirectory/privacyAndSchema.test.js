import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SHELTER_DIRECTORY_DEMO,
} from './catalog.js';
import {
  detectShelterSensitiveData,
  hasDisallowedUploadFields,
  redactDraftObject,
  redactShelterSensitiveText,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateShelterRecord,
  validateSourceRecord,
} from './schema.js';
import { clearDraft, loadDraft, saveDraft, STORAGE_KEY } from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

describe('schema & official URL validation', () => {
  it('accepts strictly valid ISO calendar dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('allows only official HTTPS .gov.in / .nic.in URLs with no query strings', () => {
    expect(isOfficialHttpsUrl('https://ndma.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://balasore.nic.in/disaster-management/')).toBe(true);
    expect(isOfficialHttpsUrl('http://ndma.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://ndma.gov.in/?token=secret')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/shelters')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates every official source record in OFFICIAL_SOURCES', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(12);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates every illustrative shelter record in SHELTER_DIRECTORY_DEMO', () => {
    expect(SHELTER_DIRECTORY_DEMO.length).toBeGreaterThanOrEqual(6);
    for (const shelter of SHELTER_DIRECTORY_DEMO) {
      expect(shelter.dataKind).toBe('illustrative_demo');
      const result = validateShelterRecord(shelter);
      expect(result.valid, `${shelter.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects incomplete or non-official correction reports', () => {
    expect(validateCorrectionReport({ category: 'outdated_url', geography: 'AB', summary: 'Too short' }).valid).toBe(false);
    expect(
      validateCorrectionReport({
        category: 'outdated_url',
        geography: 'Ernakulam, Kerala',
        officialUrl: 'https://unofficial.example.org/page',
        summary: 'Link appears broken during cyclone season verification.',
      }).valid,
    ).toBe(false);
    expect(
      validateCorrectionReport({
        category: 'accessibility_gap',
        geography: 'Ernakulam, Kerala',
        officialUrl: 'https://sdma.kerala.gov.in/',
        summary: 'School shelter ramp needs updated accessibility note after repair.',
      }).valid,
    ).toBe(true);
  });
});

describe('privacy redaction & consent-gated storage', () => {
  it('redacts personal identifiers, medical/UDID IDs, IFSC/UPI, OTPs, and GPS coordinates', () => {
    const sample =
      'Call 9876543210 or email citizen@example.com, Aadhaar 1234 5678 9012, UDID: KL123456789, ' +
      'IFSC SBIN0001234, UPI user@okaxis, OTP: 482910, ref SHL-9988, location 12.9716, 77.5946';
    const redacted = redactShelterSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('KL123456789');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@okaxis');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('SHL-9988');
    expect(redacted).not.toContain('12.9716');

    const detection = detectShelterSensitiveData(sample);
    expect(detection.hasSensitiveData).toBe(true);
    expect(detection.flags.length).toBeGreaterThan(0);
  });

  it('strips disallowed upload keys from draft objects', () => {
    const payload = {
      enquiryNote: 'Ramp check for Ward 4',
      file: 'secret.pdf',
      medicalRecord: 'diagnosis',
      idPhoto: 'base64data',
    };
    expect(hasDisallowedUploadFields(payload)).toBe(true);
    const clean = redactDraftObject(payload);
    expect(clean).toEqual({ enquiryNote: 'Ramp check for Ward 4' });
  });

  it('does NOT write to localStorage without explicit consent and purges on clear', () => {
    const store = createMemoryStorage();
    const denied = saveDraft({ enquiryNote: 'Check ramp' }, { consent: false, storageOverride: store });
    expect(denied.saved).toBe(false);
    expect(store._map.size).toBe(0);

    const saved = saveDraft(
      { enquiryNote: 'Phone 9876543210 ramp check', upload: 'blocked.png' },
      { consent: true, storageOverride: store },
    );
    expect(saved.saved).toBe(true);
    const raw = store.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('blocked.png');

    const loaded = loadDraft(store);
    expect(loaded.consent).toBe(true);
    expect(loaded.enquiryNote).not.toContain('9876543210');

    clearDraft(store);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
    expect(loadDraft(store)).toBeNull();
  });
});

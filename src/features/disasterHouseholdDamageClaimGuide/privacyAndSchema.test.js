import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectClaimSensitiveData,
  hasDisallowedUploadFields,
  redactClaimSensitiveText,
  redactDraftObject,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidOfficialSourceUrl,
  validateCorrectionReportInput,
  validateSourceRecord,
} from './schema.js';
import { clearDraft, loadDraft, saveDraft, STORAGE_KEY } from './storage.js';

function createMemoryStorage(shouldThrow = false) {
  const map = new Map();
  return {
    getItem(key) {
      if (shouldThrow) throw new Error('blocked');
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (shouldThrow) throw new Error('quota');
      map.set(key, value);
    },
    removeItem(key) {
      if (shouldThrow) throw new Error('blocked');
      map.delete(key);
    },
    raw: map,
  };
}

describe('disasterHouseholdDamageClaimGuide schema and privacy', () => {
  it('validates every bundled source record in catalog.js', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects malformed dates and unsafe/non-official URLs', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    expect(isValidOfficialSourceUrl('https://ndma.gov.in/')).toBe(true);
    expect(isValidOfficialSourceUrl('https://rahat.up.nic.in/')).toBe(true);
    expect(isValidOfficialSourceUrl('http://ndma.gov.in/')).toBe(false);
    expect(isValidOfficialSourceUrl('https://example.com/relief')).toBe(false);
    expect(isValidOfficialSourceUrl('https://ndma.gov.in/?id=123')).toBe(false);
    expect(isValidOfficialSourceUrl('https://ndma.gov.in/#section')).toBe(false);
    expect(isValidOfficialSourceUrl('https://user:pass@ndma.gov.in/')).toBe(false);
  });

  it('rejects invalid correction report inputs and disallowed upload keys', () => {
    const invalid = validateCorrectionReportInput({
      category: 'invalid_cat',
      geography: 'UP',
      officialUrl: 'http://not-official.example.com',
      summary: 'too short',
      damagePhoto: 'base64...',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.form).toBeTruthy();
    expect(invalid.errors.category).toBeTruthy();
    expect(invalid.errors.geography).toBeTruthy();
    expect(invalid.errors.officialUrl).toBeTruthy();
    expect(invalid.errors.summary).toBeTruthy();

    expect(hasDisallowedUploadFields({ bankPassbook: 'x' })).toBe(true);
    expect(hasDisallowedUploadFields({ summary: 'clean' })).toBe(false);
  });

  it('redacts sensitive identifiers and strips upload keys recursively', () => {
    const sample =
      'PAN ABCDE1234F phone +91 9876543210 email a@b.in UPI test@okicici FIR-2026-1023 coords 28.6139, 77.2090';
    const redacted = redactClaimSensitiveText(sample);
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@okicici');
    expect(redacted).not.toContain('FIR-2026-1023');
    expect(redacted).not.toContain('28.6139');

    const detected = detectClaimSensitiveData('Aadhaar 2345 6789 0123');
    expect(detected.hasSensitiveData).toBe(true);

    const cleaned = redactDraftObject({
      note: 'Call 9876543210',
      photo: 'data:image/png;base64,...',
      nested: { rationCard: 'secret', ok: true },
    });
    expect(cleaned.photo).toBeUndefined();
    expect(cleaned.nested.rationCard).toBeUndefined();
    expect(cleaned.nested.ok).toBe(true);
    expect(cleaned.note).not.toContain('9876543210');
  });

  it('enforces consent-gated local storage, pre-save redaction, purge, and memory fallback', () => {
    const store = createMemoryStorage();

    const denied = saveDraft({ note: 'hello' }, { consent: false, storageOverride: store });
    expect(denied.saved).toBe(false);
    expect(store.raw.size).toBe(0);

    const saved = saveDraft(
      { note: 'Email me at citizen@example.com', attachment: 'bad' },
      { consent: true, storageOverride: store },
    );
    expect(saved.saved).toBe(true);
    expect(saved.storage).toBe('localStorage');
    const rawSaved = store.raw.get(STORAGE_KEY);
    expect(rawSaved).not.toContain('citizen@example.com');
    expect(rawSaved).not.toContain('attachment');

    const loaded = loadDraft(store);
    expect(loaded.consent).toBe(true);
    expect(loaded.note).not.toContain('citizen@example.com');

    clearDraft(store);
    expect(loadDraft(store)).toBeNull();

    // Throwing storage falls back to memory without crashing.
    const broken = createMemoryStorage(true);
    const fallback = saveDraft({ note: 'safe' }, { consent: true, storageOverride: broken });
    expect(fallback.saved).toBe(true);
    expect(fallback.storage).toBe('memory');
    clearDraft(broken);
  });
});

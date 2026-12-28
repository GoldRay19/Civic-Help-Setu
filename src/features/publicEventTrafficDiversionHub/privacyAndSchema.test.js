import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import { DEFAULT_INTAKE } from './engine.js';
import {
  cleanShareableUrl,
  detectDisallowedUploadKeys,
  redactSensitiveContent,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidOfficialGovUrl,
  validateCorrectionReportInput,
  validateIntakeInput,
  validateSourceRecord,
} from './schema.js';
import { STORAGE_KEY, clearDraft, loadDraft, parseDraft, saveDraft } from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('publicEventTrafficDiversionHub schema & official source catalog', () => {
  it('every catalog source has complete valid provenance and clean HTTPS gov/nic URL', () => {
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      const res = validateSourceRecord(source);
      expect(res.errors, `Source ${source.id}`).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('validates ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('enforces clean HTTPS .gov.in/.nic.in URLs', () => {
    expect(isValidOfficialGovUrl('https://delhipolice.gov.in/')).toBe(true);
    expect(isValidOfficialGovUrl('https://mcdonline.nic.in/portal')).toBe(true);
    expect(isValidOfficialGovUrl('http://delhipolice.gov.in/')).toBe(false);
    expect(isValidOfficialGovUrl('https://delhipolice.gov.in/?token=abc')).toBe(false);
    expect(isValidOfficialGovUrl('https://delhipolice.gov.in/#frag')).toBe(false);
    expect(isValidOfficialGovUrl('https://user:pass@delhipolice.gov.in/')).toBe(false);
    expect(isValidOfficialGovUrl('https://example.com/permit')).toBe(false);
    expect(isValidOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates intake and correction inputs cleanly', () => {
    expect(validateIntakeInput(DEFAULT_INTAKE).valid).toBe(true);
    expect(validateIntakeInput({ ...DEFAULT_INTAKE, eventDate: '2026-13-40' }).valid).toBe(false);

    expect(
      validateCorrectionReportInput({
        issueType: 'broken_link',
        tier: 'central',
        geography: 'Delhi',
        officialUrl: 'https://invalid.example.org/test',
        summary: 'Short',
      }).valid,
    ).toBe(false);
  });
});

describe('publicEventTrafficDiversionHub privacy & storage', () => {
  it('redacts PII, secrets, OTPs, payment handles, vehicle numbers, permit refs, addresses, and HTML', () => {
    const sample =
      '<script>alert(1)</script> Contact 9876543210, aadhaar 2345 6789 0123, email citizen@example.org, ' +
      'OTP 482910, UPI abc@okaxis, IFSC HDFC0001234, Flat No 4B, vehicle GA-01-AB-1234, ' +
      'permit NOC/2026/9988, token sk_test_abcdef123456';
    const res = redactSensitiveContent(sample);
    expect(res.text).not.toContain('<script>');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('2345 6789 0123');
    expect(res.text).not.toContain('citizen@example.org');
    expect(res.text).not.toContain('482910');
    expect(res.text).not.toContain('abc@okaxis');
    expect(res.text).not.toContain('HDFC0001234');
    expect(res.text).not.toContain('Flat No 4B');
    expect(res.text).not.toContain('GA-01-AB-1234');
    expect(res.text).not.toContain('NOC/2026/9988');
    expect(res.text).not.toContain('sk_test_abcdef123456');
    expect(res.findings.length).toBeGreaterThanOrEqual(6);
  });

  it('strips query strings/fragments from shareable URLs and detects upload keys', () => {
    expect(cleanShareableUrl('https://delhipolice.gov.in/path?session=123#top')).toBe(
      'https://delhipolice.gov.in/path',
    );
    expect(cleanShareableUrl('javascript:alert(1)')).toBe('');
    expect(detectDisallowedUploadKeys({ summary: 'ok', attachment: 'a.pdf', idProof: 'x' })).toEqual([
      'attachment',
      'idProof',
    ]);
  });

  it('round-trips valid local drafts, rejects tampered/old/upload drafts, and clears cleanly', () => {
    const store = createMemoryStorage();
    const saved = saveDraft(
      {
        intake: { ...DEFAULT_INTAKE, geographyProfile: 'delhi', usesAmplifiedSound: true },
        checkedIds: ['doc-event-brief', 'invalid-key!'],
      },
      store,
    );
    expect(saved.ok).toBe(true);
    const raw = store.getItem(STORAGE_KEY);
    expect(raw).not.toContain('invalid-key!');

    const restored = loadDraft(store);
    expect(restored.ok).toBe(true);
    expect(restored.draft.intake.geographyProfile).toBe('delhi');
    expect(restored.draft.checkedIds).toEqual(['doc-event-brief']);

    expect(() =>
      parseDraft(
        JSON.stringify({
          schemaVersion: 1,
          ruleVersion: 'old-version',
          intake: DEFAULT_INTAKE,
          checkedIds: [],
        }),
      ),
    ).toThrow(/previous rule version/i);

    expect(() =>
      parseDraft(
        JSON.stringify({
          schemaVersion: 1,
          ruleVersion: '2026.12.2',
          intake: DEFAULT_INTAKE,
          checkedIds: [],
          photos: ['id.png'],
        }),
      ),
    ).toThrow(/upload fields/i);

    expect(() =>
      parseDraft(
        JSON.stringify({
          schemaVersion: 1,
          ruleVersion: '2026.12.2',
          intake: DEFAULT_INTAKE,
          checkedIds: [],
          phoneNumber: '9876543210',
        }),
      ),
    ).toThrow(/unexpected field/i);

    expect(clearDraft(store).ok).toBe(true);
    expect(loadDraft(store).ok).toBe(false);
  });
});

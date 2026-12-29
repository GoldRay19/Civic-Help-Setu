import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactSensitiveText,
  stripDisallowedUploadFields,
} from './privacy.js';
import { isOfficialGovUrl, isValidIsoDate, validateSourceRecord } from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState, STORAGE_KEY } from './storage.js';

describe('schema validation', () => {
  it('validates every official source record in catalog.js', () => {
    for (const source of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(source);
      expect(res.valid, `${source.id}: ${res.errors.join(', ')}`).toBe(true);
    }
  });

  it('accepts only HTTPS .gov.in and .nic.in URLs', () => {
    expect(isOfficialGovUrl('https://eshram.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://eshram.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://evil.gov.in.example.com/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });
});

describe('privacy and data minimization', () => {
  it('detects and redacts UAN, Aadhaar, PAN, OTP, bank, IFSC, UPI, card, phone, email, and names', () => {
    const sample =
      'Name: Sita Devi UAN: 101234567890 Aadhaar 2345 6789 0123 PAN ABCDE1234F OTP: 123456 IFSC HDFC0001234 UPI sita@okicici Account 12345678901234 Phone 9123456789 Email sita@example.com';
    const check = detectSensitiveData(sample);
    expect(check.hasSensitiveData).toBe(true);
    expect(check.categories.length).toBeGreaterThanOrEqual(5);

    const out = redactSensitiveText(sample);
    expect(out.redacted).toBe(true);
    expect(out.text).not.toContain('Sita Devi');
    expect(out.text).not.toContain('101234567890');
    expect(out.text).not.toContain('2345 6789 0123');
    expect(out.text).not.toContain('ABCDE1234F');
    expect(out.text).not.toContain('123456');
    expect(out.text).not.toContain('HDFC0001234');
    expect(out.text).not.toContain('sita@okicici');
    expect(out.text).not.toContain('12345678901234');
    expect(out.text).not.toContain('9123456789');
    expect(out.text).not.toContain('sita@example.com');
  });

  it('strips HTML tags safely and strips disallowed upload keys', () => {
    const { clean, strippedKeys } = stripDisallowedUploadFields({
      notes: '<script>alert(1)</script>Visit CSC',
      file: 'secret.pdf',
      aadhaarCopy: 'base64...',
      otp: '999999',
    });
    expect(strippedKeys).toEqual(expect.arrayContaining(['file', 'aadhaarCopy', 'otp']));
    expect(clean.file).toBeUndefined();
    expect(clean.aadhaarCopy).toBeUndefined();
    expect(clean.otp).toBeUndefined();

    const draft = redactDraftObject({
      notes: '<img src=x onerror=alert(1)>Safe note',
      passbook: 'scan.png',
    });
    expect(draft.redactedFields).toContain('passbook');
    expect(draft.draft.notes).not.toContain('<img');
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearGuideState();
  });

  it('refuses to persist anything when consentGiven is false', () => {
    const res = saveGuideState({ notes: 'hello' }, { consentGiven: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadGuideState()).toBeNull();
  });

  it('persists redacted state with consent and clears cleanly', () => {
    const res = saveGuideState(
      {
        jurisdictionId: 'tamil_nadu',
        notes: 'Ask office about OTP 555666 and phone 9876543210',
      },
      { consentGiven: true }
    );
    expect(res.saved).toBe(true);
    expect(res.redactedFields).toContain('notes');

    const loaded = loadGuideState();
    expect(loaded.jurisdictionId).toBe('tamil_nadu');
    expect(loaded.notes).not.toContain('555666');
    expect(loaded.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
    expect(STORAGE_KEY).toContain('unorganised_worker');
  });
});

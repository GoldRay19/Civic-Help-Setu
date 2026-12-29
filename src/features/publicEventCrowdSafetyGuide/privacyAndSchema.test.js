import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactGuideText,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  isValidTime24h,
  validateSourceRecord,
} from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';

describe('catalog schema integrity', () => {
  it('ensures every source in OFFICIAL_SOURCES passes strict schema validation', () => {
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });
});

describe('schema validators', () => {
  it('validates ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('validates 24-hour times strictly', () => {
    expect(isValidTime24h('09:30')).toBe(true);
    expect(isValidTime24h('22:00')).toBe(true);
    expect(isValidTime24h('24:00')).toBe(false);
    expect(isValidTime24h('9:30')).toBe(false);
  });

  it('accepts only HTTPS .gov.in and .nic.in URLs', () => {
    expect(isOfficialHttpsUrl('https://ndma.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://cpcb.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://ndma.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('privacy redaction and disallowed upload stripping', () => {
  it('detects and redacts Aadhaar, PAN, phone, email, OTP, IFSC, UPI, and case refs', () => {
    const sample =
      'Aadhaar 1234 5678 9012 PAN ABCDE1234F phone +91 9876543210 email a@b.co otp: 445566 IFSC HDFC0001234 user@upi FIR-2026-12345';
    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitiveData).toBe(true);

    const redacted = redactGuideText(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('user@upi');
    expect(redacted).not.toContain('FIR-2026-12345');
  });

  it('strips disallowed upload keys recursively', () => {
    const cleaned = redactDraftObject({
      notes: 'Keep west gate clear',
      attachments: ['fake.pdf'],
      nested: { file: 'x', aadhaarScan: 'y', ok: 'yes' },
    });
    expect(cleaned.attachments).toBeUndefined();
    expect(cleaned.nested.file).toBeUndefined();
    expect(cleaned.nested.aadhaarScan).toBeUndefined();
    expect(cleaned.nested.ok).toBe('yes');
  });
});

describe('consent-gated storage', () => {
  it('refuses to save without explicit consent and purges on withdrawal', () => {
    clearGuideState();
    const denied = saveGuideState({ consentGiven: false, notes: 'should not save' });
    expect(denied.saved).toBe(false);
    expect(loadGuideState()).toBeNull();

    const saved = saveGuideState({
      consentGiven: true,
      jurisdictionId: 'karnataka',
      notes: 'Reach office with 9876543210',
    });
    expect(saved.saved).toBe(true);
    const loaded = loadGuideState();
    expect(loaded.jurisdictionId).toBe('karnataka');
    expect(loaded.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
  });
});

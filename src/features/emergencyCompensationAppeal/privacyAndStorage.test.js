// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  detectSensitiveData,
  getSafeOfficialHref,
  hasUnsafeObjectKeys,
  isValidOfficialUrl,
  redactDraftObject,
  redactSensitiveText,
  sanitizeCsvCell,
  validateMaskedReferenceLabel,
} from './privacy.js';
import { STORAGE_KEY, clearDraft, loadDraft, saveDraft } from './storage.js';

describe('emergencyCompensationAppeal privacy & storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDraft();
  });

  afterEach(() => {
    window.localStorage.clear();
    clearDraft();
  });

  it('redacts sensitive personal, financial, secret, coordinate, and raw claim data', () => {
    const sample =
      'Aadhaar 2345 6789 0123 PAN ABCDE1234F Phone +91 9876543210 mail user@example.org UPI name@oksbi IFSC SBIN0001234 Acct 12345678901234 OTP 482910 GPS 28.6139, 77.2090 CLM-2026-998877';
    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('name@oksbi');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('28.6139');
    expect(redacted).not.toContain('CLM-2026-998877');

    const detection = detectSensitiveData('Contact 9876543210');
    expect(detection.hasSensitiveData).toBe(true);
    expect(detection.flags.length).toBeGreaterThan(0);
  });

  it('validates masked reference labels and rejects raw numeric or sensitive IDs', () => {
    expect(validateMaskedReferenceLabel('').isMissing).toBe(true);
    expect(validateMaskedReferenceLabel('FL-****-42')).toEqual({
      ok: true,
      isMissing: false,
      sanitized: 'FL-****-42',
      reason: '',
    });
    expect(validateMaskedReferenceLabel('9876543210').ok).toBe(false);
    expect(validateMaskedReferenceLabel('CLAIM-123456').ok).toBe(false);
    expect(validateMaskedReferenceLabel('REF1234567').ok).toBe(false);
  });

  it('strips disallowed and prototype-polluting keys', () => {
    const cleaned = redactDraftObject({
      schemeId: 'sdrf_ndrf_relief',
      aadhaar: '2345 6789 0123',
      bankAccount: '123456789012',
      uploads: ['photo.jpg'],
      rawReference: 'CLM-99999',
      notes: 'Safe note <script>alert(1)</script>',
    });
    expect(cleaned.schemeId).toBe('sdrf_ndrf_relief');
    expect(cleaned.aadhaar).toBeUndefined();
    expect(cleaned.bankAccount).toBeUndefined();
    expect(cleaned.uploads).toBeUndefined();
    expect(cleaned.rawReference).toBeUndefined();
    expect(cleaned.notes).not.toContain('<script>');
    expect(hasUnsafeObjectKeys('{"__proto__":{"polluted":true}}')).toBe(true);
  });

  it('enforces strict official HTTPS URL allowlisting and CSV formula neutralization', () => {
    expect(isValidOfficialUrl('https://ndmindia.mha.gov.in/')).toBe(true);
    expect(isValidOfficialUrl('https://cms.rbi.org.in/')).toBe(true);
    expect(isValidOfficialUrl('https://www.osdma.org/')).toBe(true);
    expect(isValidOfficialUrl('http://ndmindia.mha.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('https://ndmindia.mha.gov.in/?id=123')).toBe(false);
    expect(isValidOfficialUrl('https://ndmindia.mha.gov.in/#frag')).toBe(false);
    expect(isValidOfficialUrl('https://unofficial.example.com/')).toBe(false);
    expect(isValidOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(getSafeOfficialHref('https://unofficial.example.com/')).toBe('');

    expect(sanitizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(sanitizeCsvCell('+SUM(A1)')).toBe(`"'+SUM(A1)"`);
    expect(sanitizeCsvCell('-cmd')).toBe(`"'-cmd"`);
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe(`"'@HYPERLINK(""x"")"`);
  });

  it('keeps localStorage empty unless explicit consent is granted', () => {
    const blocked = saveDraft({ schemeId: 'pmfby_insurance' }, { consent: false });
    expect(blocked.saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveDraft(
      {
        schemeId: 'pmfby_insurance',
        aadhaar: '2345 6789 0123',
        references: [{ note: 'Call 9876543210', maskedLabel: 'PM-****-09' }],
      },
      { consent: true },
    );
    expect(saved.saved).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('2345 6789 0123');
    expect(raw).not.toContain('9876543210');

    const loaded = loadDraft();
    expect(loaded.schemeId).toBe('pmfby_insurance');
    expect(loaded.consent).toBe(true);

    clearDraft();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadDraft()).toBeNull();
  });

  it('recovers cleanly from corrupt JSON and prototype-polluting storage payloads', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    expect(loadDraft()).toBeNull();

    window.localStorage.setItem(
      STORAGE_KEY,
      '{"schemaVersion":1,"consent":true,"__proto__":{"bad":1}}',
    );
    expect(loadDraft()).toBeNull();

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, consent: false, schemeId: 'pmfby_insurance' }),
    );
    expect(loadDraft()).toBeNull();
  });
});

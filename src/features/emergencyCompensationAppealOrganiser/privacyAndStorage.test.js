// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  detectSensitiveData,
  getSafeOfficialHref,
  hasUnsafeObjectKeys,
  isValidOfficialUrl,
  redactDraftObject,
  redactSensitiveText,
  sanitizeCsvCell,
  validateMaskedReferenceHint,
} from './privacy.js';
import {
  clearDraft,
  loadDraft,
  saveDraft,
  STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
} from './storage.js';

describe('emergencyCompensationAppealOrganiser privacy and storage (#8060)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, OTP, bank numbers, claim IDs, and GPS', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, Phone 9876543210, Mail a@b.co, UPI user@okaxis, IFSC SBIN0001234, OTP: 482910, Account 12345678901234, CLM-2026-9988, 19.0760, 72.8777';
    const redacted = redactSensitiveText(sample);

    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('user@okaxis');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('CLM-2026-9988');
    expect(redacted).not.toContain('19.0760, 72.8777');
    expect(detectSensitiveData(sample).hasSensitiveData).toBe(true);
  });

  it('accepts blank or masked reference hints and rejects raw sensitive IDs', () => {
    expect(validateMaskedReferenceHint('')).toMatchObject({
      ok: true,
      isMissing: true,
    });
    expect(validateMaskedReferenceHint('EX-****-108')).toMatchObject({
      ok: true,
      isMissing: false,
      sanitized: 'EX-****-108',
    });
    expect(validateMaskedReferenceHint('9876543210').ok).toBe(false);
    expect(validateMaskedReferenceHint('CLM-2026-44321').ok).toBe(false);
    expect(validateMaskedReferenceHint('1234567').ok).toBe(false);
  });

  it('allows only clean HTTPS official URLs and strips unsafe protocols/queries', () => {
    expect(isValidOfficialUrl('https://ndmindia.mha.gov.in/')).toBe(true);
    expect(isValidOfficialUrl('https://pfms.nic.in/')).toBe(true);
    expect(isValidOfficialUrl('https://cms.rbi.org.in/')).toBe(true);
    expect(isValidOfficialUrl('https://www.osdma.org/')).toBe(true);

    expect(isValidOfficialUrl('http://ndmindia.mha.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('https://example.com/')).toBe(false);
    expect(isValidOfficialUrl('https://ndmindia.mha.gov.in/?id=123')).toBe(false);
    expect(isValidOfficialUrl('https://user:pass@ndmindia.mha.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(getSafeOfficialHref('https://example.com/')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula injection payloads', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('-5')).toBe('"\'-5"');
    expect(sanitizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('never writes to localStorage by default when consent is false', () => {
    const result = saveDraft(
      { schemeId: 'pmfby_crop_insurance', stateId: 'up' },
      { consent: false },
    );
    expect(result.saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive fields and strips disallowed keys on opt-in save', () => {
    const result = saveDraft(
      {
        schemeId: 'sdrf_ndrf_ex_gratia',
        stateId: 'kl',
        issueId: 'rejected',
        hasReference: false,
        aadhaar: '123456789012',
        bankAccount: '9999888877776666',
        references: [
          {
            id: 'r1',
            maskedReference: 'EX-****-42',
            note: 'Contact 9876543210 or user@okaxis for callback',
          },
        ],
      },
      { consent: true },
    );
    expect(result.saved).toBe(true);
    const stored = window.localStorage.getItem(STORAGE_KEY);
    expect(stored).not.toBeNull();
    expect(stored).not.toContain('123456789012');
    expect(stored).not.toContain('9999888877776666');
    expect(stored).not.toContain('9876543210');
    expect(stored).not.toContain('user@okaxis');

    const loaded = loadDraft();
    expect(loaded?.consent).toBe(true);
    expect(loaded?.hasReference).toBe(false);
    expect(loaded?.references[0].maskedReference).toBe('EX-****-42');

    clearDraft();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('rejects corrupt JSON and prototype-polluting keys cleanly', () => {
    window.localStorage.setItem(STORAGE_KEY, '{bad-json');
    expect(loadDraft()).toBeNull();

    const unsafe = JSON.stringify({
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consent: true,
    }).replace('}', ',"__proto__":{"polluted":true}}');
    expect(hasUnsafeObjectKeys(unsafe)).toBe(true);
    window.localStorage.setItem(STORAGE_KEY, unsafe);
    expect(loadDraft()).toBeNull();

    const scrubbed = redactDraftObject({
      ok: 'safe',
      password: 'secret',
      file: 'photo.png',
    });
    expect(scrubbed).toEqual({ ok: 'safe' });
  });

  it('falls back to in-memory storage if localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const res = saveDraft({ stateId: 'od' }, { consent: true });
    expect(res.saved).toBe(true);
    expect(res.storageMode).toBe('memory');
    clearDraft();
  });
});

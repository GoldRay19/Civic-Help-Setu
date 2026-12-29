// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { isValidIsoDate, validateGuideInput, validateSourceEntry, validateCorrectionDraft } from './schema.js';
import {
  redactSensitiveText,
  detectSensitiveData,
  stripDisallowedKeys,
  safeOfficialHttpsUrl,
  escapeCsvCell,
} from './privacy.js';
import { saveGuideState, loadGuideState, clearGuideState, STORAGE_KEY } from './storage.js';

describe('schema validation', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('rejects negative days, future move dates, and invalid states', () => {
    const res = validateGuideInput(
      {
        originStateId: 'invalid-state',
        destinationStateId: 'maharashtra',
        sectorId: 'construction',
        hiringMode: 'contractor',
        rationCardType: 'nfsa-phh-aay',
        daysAtDestination: '-5',
        moveDate: '2027-01-10',
      },
      '2026-12-30',
    );
    expect(res.valid).toBe(false);
    expect(res.errors.originStateId).toBeTruthy();
    expect(res.errors.daysAtDestination).toBeTruthy();
    expect(res.errors.moveDate).toBeTruthy();
  });

  it('validates source entry metadata strictly', () => {
    expect(
      validateSourceEntry({
        id: 'src-ok',
        title: 'Official Portal',
        jurisdiction: 'Central',
        url: 'https://eshram.gov.in/',
        lastVerifiedDate: '2026-12-15',
      }).valid,
    ).toBe(true);

    const bad = validateSourceEntry({
      id: 'src-bad',
      title: 'Bad Portal',
      jurisdiction: 'State',
      url: 'http://insecure.example.com',
      lastVerifiedDate: 'bad-date',
    });
    expect(bad.valid).toBe(false);
    expect(bad.issues.length).toBeGreaterThanOrEqual(2);
  });

  it('validates correction draft fields', () => {
    const invalid = validateCorrectionDraft({ topic: 'hi', jurisdiction: '', issueType: 'other' });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.topic).toBeTruthy();
    expect(invalid.errors.jurisdiction).toBeTruthy();
    expect(invalid.errors.issueType).toBeTruthy();
  });
});

describe('privacy & sanitization', () => {
  it('redacts Aadhaar, phone, OTP, IFSC, UPI, bank account, and labeled names', () => {
    const raw =
      'Worker Name: Rajesh Kumar, Aadhaar 1234 5678 9012, Phone +91 9876543210, OTP 6543, IFSC SBIN0001234, UPI test@ybl, UAN: 100234567890';
    const detected = detectSensitiveData(raw);
    expect(detected.hasSensitive).toBe(true);

    const cleaned = redactSensitiveText(raw);
    expect(cleaned).not.toContain('Rajesh Kumar');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('6543');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('test@ybl');
  });

  it('strips disallowed upload and credential keys recursively', () => {
    const out = stripDisallowedKeys({
      originStateId: 'bihar',
      aadhaarCopy: 'base64...',
      nested: { otp: '1234', safeFlag: true },
    });
    expect(out.originStateId).toBe('bihar');
    expect(out.aadhaarCopy).toBeUndefined();
    expect(out.nested.otp).toBeUndefined();
    expect(out.nested.safeFlag).toBe(true);
  });

  it('enforces HTTPS-only URLs and protects CSV cells against formulas', () => {
    expect(safeOfficialHttpsUrl('https://eshram.gov.in/path?token=secret#hash')).toBe(
      'https://eshram.gov.in/path',
    );
    expect(safeOfficialHttpsUrl('http://example.com')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(escapeCsvCell('=cmd|calc')).toBe('"\'=cmd|calc"');
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearGuideState();
    window.localStorage.clear();
  });

  it('does not write anything without explicit consent', () => {
    const res = saveGuideState({ originStateId: 'bihar' }, { consent: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive notes before saving with consent and clears cleanly', () => {
    const res = saveGuideState(
      { originStateId: 'bihar', notes: 'Phone 9876543210', aadhaarNumber: '123456789012' },
      { consent: true },
    );
    expect(res.saved).toBe(true);
    expect(res.backend).toBe('localStorage');

    const loaded = loadGuideState();
    expect(loaded.notes).not.toContain('9876543210');
    expect(loaded.aadhaarNumber).toBeUndefined();

    clearGuideState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('falls back safely to memory when localStorage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const res = saveGuideState({ originStateId: 'odisha' }, { consent: true });
    expect(res.saved).toBe(true);
    expect(res.backend).toBe('memory');
    spy.mockRestore();
  });
});

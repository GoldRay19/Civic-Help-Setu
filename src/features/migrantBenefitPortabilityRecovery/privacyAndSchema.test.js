// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  isValidIsoDate,
  isOfficialHttpsUrl,
  validateSourceRecord,
  validateDecisionInput,
} from './schema.js';
import {
  redactSensitiveText,
  detectSensitiveData,
  stripDisallowedKeys,
} from './privacy.js';
import {
  STORAGE_KEY,
  saveGuideState,
  loadGuideState,
  clearGuideState,
} from './storage.js';

describe('schema validation', () => {
  it('validates every catalog source record cleanly', () => {
    for (const source of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(source);
      expect(res.valid, `${source.id}: ${res.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects impossible ISO calendar dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('accepts only allow-listed HTTPS official hosts and rejects spoofed URLs', () => {
    expect(isOfficialHttpsUrl('https://eshram.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://impds.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://mahabocw.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://upbocw.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://foododisha.in/')).toBe(true);

    expect(isOfficialHttpsUrl('http://eshram.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@eshram.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://mahabocw.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/')).toBe(false);
  });

  it('validates decision input ranges and dates', () => {
    const res = validateDecisionInput({
      originStateId: 'bihar',
      destinationStateId: 'maharashtra',
      tierId: 'state',
      areaType: 'urban',
      workflowGoalId: 'both',
      monthsAtDestination: '999',
      lastKnownUpdateDate: '2026-02-31',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.monthsAtDestination).toBeDefined();
    expect(res.errors.lastKnownUpdateDate).toBeDefined();
  });
});

describe('privacy & redaction', () => {
  it('redacts Aadhaar, PAN, phone, email, IFSC, UPI, OTP, DL, refs, and labeled names', () => {
    const raw =
      'Full Name: Ramesh Kumar Aadhaar 1234 5678 9012 PAN ABCDE1234F Phone 9876543210 Email ramesh@example.org IFSC SBIN0001234 UPI ramesh@ybl OTP 654321 DL MH1220200012345 Ref FIR-2026-9988';
    const out = redactSensitiveText(raw);

    expect(out).not.toContain('Ramesh Kumar');
    expect(out).not.toContain('1234 5678 9012');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('ramesh@example.org');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('ramesh@ybl');
    expect(out).not.toContain('654321');
    expect(out).not.toContain('MH1220200012345');
    expect(out).not.toContain('FIR-2026-9988');
  });

  it('detects sensitive data without leaking the matched value', () => {
    const check = detectSensitiveData('Contact 9876543210 or 1234-5678-9012');
    expect(check.hasSensitive).toBe(true);
    expect(check.categories.length).toBeGreaterThan(0);
    expect(check.categories.join(' ')).not.toContain('9876543210');
  });

  it('strips disallowed upload, biometric, and credential keys recursively', () => {
    const cleaned = stripDisallowedKeys({
      originStateId: 'bihar',
      aadhaarCopy: 'blob',
      otp: '123456',
      nested: {
        file: 'secret.pdf',
        biometric: 'thumb',
        safe: 'ok',
      },
    });
    expect(cleaned).toEqual({
      originStateId: 'bihar',
      nested: { safe: 'ok' },
    });
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  it('refuses to write anything without explicit consent', () => {
    const res = saveGuideState({ notes: 'test note' }, { consent: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive notes before saving with consent and clears cleanly', () => {
    const res = saveGuideState(
      { originStateId: 'odisha', notes: 'Call 9876543210 about ration' },
      { consent: true },
    );
    expect(res.saved).toBe(true);
    expect(res.backend).toBe('localStorage');

    const rawStored = window.localStorage.getItem(STORAGE_KEY);
    expect(rawStored).not.toContain('9876543210');

    const restored = loadGuideState();
    expect(restored.originStateId).toBe('odisha');
    expect(restored.notes).toContain('[REDACTED_PHONE]');

    clearGuideState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadGuideState()).toBeNull();
  });
});

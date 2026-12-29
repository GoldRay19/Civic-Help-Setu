// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  assertNoDisallowedUploads,
  detectSensitiveData,
  maskReferenceCode,
  redactChildAndSensitiveText,
  sanitizeDraftForStorage,
} from './privacy.js';
import {
  isOfficialGovHttpsUrl,
  isValidIsoDate,
  validateCorrectionDraft,
  validateDraftInput,
  validateSourceRecord,
} from './schema.js';
import { clearWorkflowState, loadWorkflowState, saveWorkflowState } from './storage.js';

afterEach(() => {
  clearWorkflowState();
  vi.restoreAllMocks();
});

describe('catalog source validation', () => {
  it('every bundled source record passes validateSourceRecord', () => {
    for (const src of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(src);
      expect(result.valid, `${src.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });
});

describe('schema validators', () => {
  it('validates strict ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('allows only HTTPS .gov.in / .nic.in official URLs', () => {
    expect(isOfficialGovHttpsUrl('https://pmposhan.education.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://pgms.delhi.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('http://pmposhan.education.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://example.com/gov.in')).toBe(false);
    expect(isOfficialGovHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovHttpsUrl('data:text/html,hi')).toBe(false);
  });

  it('rejects invalid draft inputs, future dates, and disallowed media keys', () => {
    const res = validateDraftInput(
      {
        stateId: 'bad',
        schoolType: 'bad',
        concernId: 'bad',
        observedDate: '2027-05-01',
        photo: 'raw-image-bytes',
      },
      '2026-12-29',
    );
    expect(res.valid).toBe(false);
    expect(res.errors.stateId).toBeTruthy();
    expect(res.errors.schoolType).toBeTruthy();
    expect(res.errors.concernId).toBeTruthy();
    expect(res.errors.observedDate).toBeTruthy();
    expect(res.errors.uploads).toBeTruthy();
  });

  it('validates correction note drafts strictly', () => {
    expect(
      validateCorrectionDraft({
        issueType: 'broken_or_moved_url',
        suggestedUrl: 'http://fake.com',
        detail: 'short',
      }).valid,
    ).toBe(false);
    expect(
      validateCorrectionDraft({
        issueType: 'broken_or_moved_url',
        suggestedUrl: 'https://dsel.education.gov.in/',
        detail: 'Verified updated official department link on state directory.',
      }).valid,
    ).toBe(true);
  });
});

describe('child-identity redaction and privacy', () => {
  it('redacts student names, roll/PEN IDs, DOB, Aadhaar, phone, email, OTP, UPI, IFSC, and refs', () => {
    const raw =
      'Child Name: Meera Roll No 99812 DOB: 2016-04-12 Aadhaar 1234 5678 9012 ' +
      'Phone 9876543210 Email parent@example.org OTP: 445566 UPI meera@okaxis ' +
      'IFSC SBIN0001234 Ref PGMS-2026-7788';
    const scan = detectSensitiveData(raw);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.redacted).not.toContain('Meera');
    expect(scan.redacted).not.toContain('99812');
    expect(scan.redacted).not.toContain('2016-04-12');
    expect(scan.redacted).not.toContain('1234 5678 9012');
    expect(scan.redacted).not.toContain('9876543210');
    expect(scan.redacted).not.toContain('parent@example.org');
    expect(scan.redacted).not.toContain('445566');
    expect(scan.redacted).not.toContain('meera@okaxis');
    expect(scan.redacted).not.toContain('SBIN0001234');
    expect(scan.redacted).not.toContain('PGMS-2026-7788');
  });

  it('masks complaint references and preserves safe plain text', () => {
    expect(maskReferenceCode('PGMS-2026-8472')).toBe('**********8472');
    expect(maskReferenceCode('123')).toBe('*****');
    expect(maskReferenceCode('')).toBe('');
    expect(redactChildAndSensitiveText('Soap missing near tap <script>alert(1)</script>')).toBe(
      'Soap missing near tap',
    );
  });

  it('blocks disallowed upload keys in assertNoDisallowedUploads and sanitizeDraftForStorage', () => {
    expect(assertNoDisallowedUploads({ childPhoto: 'data:image/png;base64,abc' }).ok).toBe(false);
    expect(() => sanitizeDraftForStorage({ photo: 'x' })).toThrow(/Disallowed/);
  });
});

describe('storage consent gating and failure fallback', () => {
  it('refuses to persist without explicit consent', () => {
    const res = saveWorkflowState({ consent: false, draft: { summary: 'test' } });
    expect(res.ok).toBe(false);
    expect(res.persistedTo).toBe('none');
    expect(loadWorkflowState()).toBeNull();
  });

  it('saves redacted draft with consent and clears cleanly', () => {
    const res = saveWorkflowState({
      consent: true,
      draft: {
        stateId: 'delhi',
        schoolType: 'government',
        concernId: 'hygiene_safety',
        referenceCode: 'PGMS-2026-9911',
        summary: 'Phone 9876543210 reported dirty tap',
      },
    });
    expect(res.ok).toBe(true);
    const loaded = loadWorkflowState();
    expect(loaded?.consent).toBe(true);
    expect(loaded?.draft.summary).not.toContain('9876543210');
    expect(loaded?.draft.maskedReference).toBe('**********9911');
    clearWorkflowState();
    expect(loadWorkflowState()).toBeNull();
  });

  it('falls back safely when localStorage throws', () => {
    const original = window.localStorage;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => { throw new Error('denied'); },
        setItem: () => { throw new Error('quota'); },
        removeItem: () => { throw new Error('denied'); },
      },
    });
    const res = saveWorkflowState({ consent: true, draft: { summary: 'safe note' } });
    expect(res.ok).toBe(true);
    expect(res.persistedTo).toBe('memory');
    Object.defineProperty(window, 'localStorage', { configurable: true, value: original });
  });
});

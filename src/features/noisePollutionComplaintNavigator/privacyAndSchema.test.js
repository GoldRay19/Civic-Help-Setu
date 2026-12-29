// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  detectSensitiveSignals,
  hasSensitiveContent,
  redactDraftObject,
  redactGuideText,
  safeOfficialLink,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidClockTime,
  isValidIsoDate,
  validateSourceRecord,
} from './schema.js';
import {
  loadDraftState,
  saveDraftState,
  STORAGE_KEY,
  withdrawConsentAndClearStorage,
} from './storage.js';

describe('schema validation', () => {
  it('validates ISO dates and clock times strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidClockTime('00:00')).toBe(true);
    expect(isValidClockTime('23:59')).toBe(true);
    expect(isValidClockTime('24:00', false)).toBe(false);
    expect(isValidClockTime('24:00', true)).toBe(true);
    expect(isValidClockTime('24:01', true)).toBe(false);
  });

  it('allows only HTTPS .gov.in and .nic.in URLs without credentials', () => {
    expect(isOfficialHttpsUrl('https://cpcb.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.mpcb.gov.in/node/1')).toBe(true);
    expect(isOfficialHttpsUrl('http://cpcb.nic.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@cpcb.nic.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://cpcb.nic.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates source records completely', () => {
    expect(
      validateSourceRecord({
        id: 's1',
        title: 'CPCB',
        authority: 'CPCB',
        sourceUrl: 'https://cpcb.nic.in/',
        lastVerifiedAt: '2026-12-28',
        geography: 'India',
        ruleVersion: 'v1',
        tier: 'central',
        freshnessState: 'verified',
        dataKind: 'official_reference',
      }).valid,
    ).toBe(true);
    expect(validateSourceRecord({ id: 'bad' }).valid).toBe(false);
  });
});

describe('privacy redaction and upload blocking', () => {
  it('detects and redacts personal identifiers, secrets, financial data, and labeled names', () => {
    const sample =
      'Name: Rahul Verma, phone 9876543210, email a@b.in, aadhaar 1234 5678 9012, upi rahul@oksbi, otp: 482910, 12.9716, 77.5946, FIR-2026-9911 <script>alert(1)</script>';
    expect(hasSensitiveContent(sample)).toBe(true);
    const signals = detectSensitiveSignals(sample);
    expect(signals).toEqual(
      expect.arrayContaining(['phone', 'email', 'aadhaar', 'financial', 'secret', 'coordinates', 'reference_id', 'labeled_name']),
    );
    const redacted = redactGuideText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.in');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('rahul@oksbi');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('FIR-2026-9911');
    expect(redacted).not.toContain('<script>');
  });

  it('strips disallowed upload keys from nested draft objects', () => {
    const cleaned = redactDraftObject({
      stateId: 'GA',
      audioBlob: 'raw',
      files: ['a.mp3'],
      nested: { photo: 'x', recording: 'y', note: 'Call 9876543210' },
    });
    expect(cleaned.audioBlob).toBeUndefined();
    expect(cleaned.files).toBeUndefined();
    expect(cleaned.nested.photo).toBeUndefined();
    expect(cleaned.nested.recording).toBeUndefined();
    expect(cleaned.nested.note).not.toContain('9876543210');
  });

  it('strips query parameters from official links and rejects non-official links', () => {
    expect(safeOfficialLink('https://cpcb.nic.in/path?token=abc#frag')).toBe('https://cpcb.nic.in/path');
    expect(safeOfficialLink('https://evil.example/a')).toBe('');
  });
});

describe('consent-gated draft storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    withdrawConsentAndClearStorage();
  });

  it('refuses to write without consent and redacts before saving with consent', () => {
    const blocked = saveDraftState({ consentGiven: false, stateId: 'MH', personalNote: 'hi' });
    expect(blocked.ok).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveDraftState({
      consentGiven: true,
      stateId: 'MH',
      personalNote: 'Reach 9876543210 after 22:00',
      audio: 'blocked-blob',
    });
    expect(saved.ok).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('blocked-blob');

    const loaded = loadDraftState();
    expect(loaded.persisted).toBe(true);
    expect(loaded.draft.stateId).toBe('MH');

    withdrawConsentAndClearStorage();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadDraftState().persisted).toBe(false);
  });

  it('falls back cleanly to memory mode when localStorage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const saved = saveDraftState({ consentGiven: true, stateId: 'GA' });
    expect(saved.ok).toBe(true);
    expect(saved.storageMode).toBe('memory');
    spy.mockRestore();
  });
});

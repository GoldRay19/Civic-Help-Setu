// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  detectSensitiveData,
  isOfficialGovUrl,
  redactLegalAidNote,
  sanitizeOfficialUrl,
} from './privacy.js';
import { isValidIsoDate, stripUploadKeys, validateSourceRecord } from './schema.js';
import {
  clearNavigatorState,
  getDefaultNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
  STORAGE_KEY,
} from './storage.js';

describe('privacy & official URL enforcement', () => {
  it('accepts only HTTPS .gov.in and .nic.in URLs', () => {
    expect(isOfficialGovUrl('https://nalsa.gov.in/directory/')).toBe(true);
    expect(isOfficialGovUrl('https://kslsa.kar.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://example.com/gov.in')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(sanitizeOfficialUrl('https://nalsa.gov.in/legal-aid/?token=abc#top')).toBe(
      'https://nalsa.gov.in/legal-aid/'
    );
  });

  it('redacts PII, legal refs, financial identifiers, and markup', () => {
    const raw =
      '<script>alert(1)</script> Name: Raj Kumar, email a@b.co, phone 9876543210, Aadhaar 1234 5678 9012, CNR MHPU010012342026, ref FIR-2026-441, IFSC SBIN0001234, OTP 482910';
    const cleaned = redactLegalAidNote(raw);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('MHPU010012342026');
    expect(cleaned).not.toContain('FIR-2026-441');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('Raj Kumar');
    const findings = detectSensitiveData(raw);
    expect(findings.length).toBeGreaterThanOrEqual(5);
  });

  it('strips upload keys from untrusted payloads', () => {
    const out = stripUploadKeys({
      label: 'safe',
      file: 'secret.pdf',
      attachments: ['a'],
      base64: 'AAAA',
    });
    expect(out).toEqual({ label: 'safe' });
  });
});

describe('schema validation', () => {
  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects non-official URLs in source records', () => {
    const check = validateSourceRecord({
      id: 'bad-url',
      title: 'Test Authority',
      authority: 'Test',
      jurisdiction: 'All India',
      tier: 'national',
      sourceUrl: 'https://dslsa.org/',
      lastVerifiedAt: '2026-12-29',
      ruleVersion: 'v1',
      freshnessState: 'verified',
      dataKind: 'official_reference',
    });
    expect(check.valid).toBe(false);
  });
});

describe('consent-gated localStorage persistence', () => {
  beforeEach(() => {
    clearNavigatorState();
  });

  afterEach(() => {
    clearNavigatorState();
  });

  it('does not write to localStorage without explicit consent', () => {
    const state = { ...getDefaultNavigatorState(), stateId: 'kerala', storageConsent: false };
    const result = saveNavigatorState(state);
    expect(result.persisted).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists sanitized state with consent and clears on withdrawal', () => {
    const state = {
      ...getDefaultNavigatorState(),
      storageConsent: true,
      stateId: 'karnataka',
      progressNotes: [
        {
          id: 'n1',
          label: 'Check',
          stageId: 'preparing_docs',
          noteText: 'Call 9876543210 later',
          nextFollowUpDate: '',
          createdAt: '2026-12-29',
        },
      ],
    };
    const saved = saveNavigatorState(state);
    expect(saved.persisted).toBe(true);
    const loaded = loadNavigatorState();
    expect(loaded.stateId).toBe('karnataka');
    expect(loaded.progressNotes[0].noteText).toContain('[REDACTED_PHONE]');
    expect(loaded.progressNotes[0].noteText).not.toContain('9876543210');

    // Withdraw consent wipes localStorage immediately
    saveNavigatorState({ ...loaded, storageConsent: false });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers safely from corrupted localStorage JSON', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const loaded = loadNavigatorState();
    expect(loaded.stateId).toBe('maharashtra');
    expect(loaded.storageConsent).toBe(false);
  });
});

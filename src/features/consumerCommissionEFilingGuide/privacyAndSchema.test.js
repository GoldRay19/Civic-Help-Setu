// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveSignals,
  redactDraftObject,
  redactGuideText,
  safeOfficialLink,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  parsePositiveAmount,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  loadDraftState,
  saveDraftState,
  withdrawConsentAndClearStorage,
} from './storage.js';

describe('schema & official source validation', () => {
  it('validates every record in OFFICIAL_SOURCES against strict schema rules', () => {
    for (const src of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.errors, `Invalid source ${src.id}`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('rejects non-HTTPS, credentialed, or non-.gov.in/.nic.in URLs', () => {
    expect(isOfficialHttpsUrl('https://e-jagriti.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://ncdrc.nic.in/path?a=1')).toBe(true);
    expect(isOfficialHttpsUrl('http://e-jagriti.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@e-jagriti.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://consumer-portal.example.com/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(safeOfficialLink('https://e-jagriti.gov.in/page?ref=secret#frag')).toBe(
      'https://e-jagriti.gov.in/page',
    );
    expect(safeOfficialLink('https://example.org/')).toBe('');
  });

  it('validates ISO dates, rupee amounts, and correction inputs', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(parsePositiveAmount('4,50,000.50').value).toBe(450000.5);
    expect(parsePositiveAmount('-10').ok).toBe(false);
    expect(parsePositiveAmount('12.345').ok).toBe(false);
    expect(
      validateCorrectionReport({
        issueType: 'outdated_url',
        geography: 'DL',
        officialUrl: 'https://bad.example.com/',
        summary: 'Too short',
      }).valid,
    ).toBe(false);
  });
});

describe('privacy & upload stripping', () => {
  it('detects and redacts personal data, financial identifiers, secrets, and case refs', () => {
    const sample =
      'Name: Jane Doe, phone 9876543210, email jane@example.com, Aadhaar 1234 5678 9012, UPI user@oksbi, otp: 4821, CASE-2026-4455';
    const signals = detectSensitiveSignals(sample);
    expect(signals).toEqual(
      expect.arrayContaining(['phone', 'email', 'aadhaar', 'financial', 'secret', 'case_ref']),
    );
    const clean = redactGuideText(sample);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('jane@example.com');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('user@oksbi');
    expect(clean).not.toContain('4821');
    expect(clean).not.toContain('CASE-2026-4455');
  });

  it('drops disallowed upload keys recursively', () => {
    const redacted = redactDraftObject({
      stateId: 'IN',
      invoicePdf: 'base64-payload',
      attachments: ['a.pdf'],
      nested: { receiptImage: 'data:image/png;base64,abc', note: 'ok <script>bad()</script>' },
    });
    expect(redacted.invoicePdf).toBeUndefined();
    expect(redacted.attachments).toBeUndefined();
    expect(redacted.nested.receiptImage).toBeUndefined();
    expect(redacted.nested.note).toBe('ok');
  });
});

describe('consent-gated draft storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    withdrawConsentAndClearStorage();
  });

  it('blocks writes without consent, redacts before save, and purges on withdraw', () => {
    const blocked = saveDraftState({ consentGiven: false, stateId: 'MH', personalNote: 'hello' });
    expect(blocked.ok).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveDraftState({
      consentGiven: true,
      stateId: 'KA',
      considerationPaid: '4,50,000',
      personalNote: 'Call 9876543210 for status',
    });
    expect(saved.ok).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('9876543210');
    expect(loadDraftState().draft.considerationPaid).toBe('450000');

    withdrawConsentAndClearStorage();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadDraftState().persisted).toBe(false);
  });
});

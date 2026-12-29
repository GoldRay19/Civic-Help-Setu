import { afterEach, describe, expect, it } from 'vitest';
import { containsSensitiveIdentifier, escapeCsvCell, redactHousingText, safeHttpsUrl } from './privacy.js';
import {
  daysBetweenIso,
  isValidIsoDate,
  parseCurrencyAmount,
  validateCorrectionDraft,
  validateDeductionItem,
  validateFollowUpEntry,
} from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState, STORAGE_KEY } from './storage.js';

afterEach(() => {
  clearGuideState();
});

describe('schema validators', () => {
  it('validates real Gregorian ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIso('2026-12-20', '2026-12-29')).toBe(9);
    expect(daysBetweenIso('bad', '2026-12-29')).toBeNull();
  });

  it('parses currency amounts safely and rejects negative/NaN/overflow values', () => {
    expect(parseCurrencyAmount('50,000')).toBe(50000);
    expect(parseCurrencyAmount('0', { allowZero: true })).toBe(0);
    expect(parseCurrencyAmount('0', { allowZero: false })).toBeNull();
    expect(parseCurrencyAmount('-10')).toBeNull();
    expect(parseCurrencyAmount('abc')).toBeNull();
    expect(parseCurrencyAmount('999999999999')).toBeNull();
  });

  it('validates deduction items, follow-up entries, and correction drafts', () => {
    expect(validateDeductionItem({ label: 'a', amount: -5, category: 'bad' }).valid).toBe(false);
    expect(
      validateDeductionItem({
        label: 'Wall repainting',
        amount: 6000,
        category: 'painting_cleaning',
        claimDate: '2026-12-20',
      }).valid
    ).toBe(true);

    expect(
      validateFollowUpEntry({ title: 'hi', date: '2026-02-30', stage: 'invalid' }).valid
    ).toBe(false);
    expect(
      validateFollowUpEntry({
        title: 'Sent refund request',
        date: '2026-12-20',
        stage: 'written_demand_sent',
      }).valid
    ).toBe(true);

    expect(
      validateCorrectionDraft({
        issueType: 'broken_link',
        summary: 'short',
        officialUrl: 'http://insecure.example.com',
      }).valid
    ).toBe(false);
    expect(
      validateCorrectionDraft({
        issueType: 'broken_link',
        summary: 'The district rent desk link returns 404 after portal migration.',
        officialUrl: 'https://www.indiacode.nic.in/',
      }).valid
    ).toBe(true);
  });
});

describe('privacy & URL guards', () => {
  it('redacts personal identifiers, OTPs, UPI, IFSC, bank numbers, flat numbers, and case IDs', () => {
    const raw =
      'Call 9876543210, mail a@b.co, Aadhaar 2345 6789 0123, PAN ABCDE1234F, OTP 9182, IFSC HDFC0001234, UPI user@okaxis, Acct 12345678901234, Flat 12A, Ref DLSA-2026-99';
    expect(containsSensitiveIdentifier(raw)).toBe(true);
    const cleaned = redactHousingText(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('a@b.co');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('9182');
    expect(cleaned).not.toContain('HDFC0001234');
    expect(cleaned).not.toContain('user@okaxis');
    expect(cleaned).not.toContain('12345678901234');
    expect(cleaned).not.toMatch(/Flat 12A/i);
    expect(cleaned).not.toContain('DLSA-2026-99');
  });

  it('strips HTML tags and enforces strict HTTPS URLs', () => {
    expect(redactHousingText('<script>alert(1)</script>Door lock issue')).toBe('Door lock issue');
    expect(safeHttpsUrl('https://nalsa.gov.in/')).toBe('https://nalsa.gov.in/');
    expect(safeHttpsUrl('http://nalsa.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
  });

  it('escapes spreadsheet formula injection characters in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(escapeCsvCell('safe "quoted"')).toBe(`"safe ""quoted"""`);
  });
});

describe('storage consent & redaction', () => {
  it('refuses to persist when consent is false and persists redacted data when true', () => {
    expect(saveGuideState({ stateId: 'delhi', storageConsent: false })).toBe(false);
    expect(loadGuideState().storageConsent).toBe(false);

    const saved = saveGuideState({
      stateId: 'maharashtra',
      storageConsent: true,
      deductions: [
        {
          id: 'd1',
          label: 'Paint note 9876543210',
          amount: 4000,
          category: 'painting_cleaning',
          tenantStatus: 'disputed',
          hasWrittenInvoice: false,
          hasBeforeAfterPhoto: false,
        },
      ],
    });
    expect(saved).toBe(true);
    const loaded = loadGuideState();
    expect(loaded.stateId).toBe('maharashtra');
    expect(loaded.deductions[0].label).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState().deductions).toHaveLength(0);
  });

  it('recovers gracefully from corrupted JSON in localStorage', () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
      expect(loadGuideState().stateId).toBe('tamil_nadu');
    }
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import {
  detectCredentialRisk,
  detectSensitiveRedactions,
  maskPaymentReference,
  redactCitizenText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateChannelRecord,
  validateOfficialSource,
  validateVerificationNote,
} from './schema.js';
import {
  clearLocalDraft,
  loadLocalDraft,
  sanitizeDraftForStorage,
  saveLocalDraft,
} from './storage.js';
import { OFFICIAL_SOURCES, RELIEF_FUND_CHANNELS } from './catalog.js';

beforeEach(() => {
  clearLocalDraft();
});

describe('privacy redaction & credential detection', () => {
  it('redacts UPI IDs, IFSC codes, OTP/PIN/CVV, card/bank accounts, emails, phones, and txn refs', () => {
    const raw =
      'Pay fakeuser@okaxis IFSC SBIN0001234 OTP: 482910 card 4111 2222 3333 4444 acct 123456789012 UTR-99887766 phone 9876543210';
    const out = redactCitizenText(raw);
    expect(out).not.toContain('fakeuser@okaxis');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('4111 2222 3333 4444');
    expect(out).not.toContain('123456789012');
    expect(out).not.toContain('UTR-99887766');
    expect(out).not.toContain('9876543210');
    expect(detectSensitiveRedactions(raw).changed).toBe(true);
  });

  it('detects payment credential entry risk and masks references', () => {
    expect(detectCredentialRisk('UPI PIN 1234').hasCredentialRisk).toBe(true);
    expect(detectCredentialRisk('cvv: 789').hasCredentialRisk).toBe(true);
    expect(detectCredentialRisk('password=secretvalue').hasCredentialRisk).toBe(true);
    expect(detectCredentialRisk('Sample public relief notice').hasCredentialRisk).toBe(false);

    expect(maskPaymentReference('123456789012')).toBe('[REDACTED_CREDENTIAL_DO_NOT_ENTER]');
    expect(maskPaymentReference('SAMPLE-LABEL-99')).toBe('••••L-99');
  });

  it('strips query strings and rejects non-http schemes', () => {
    expect(safeOfficialUrl('https://pmnrf.gov.in/path?token=abc#frag')).toBe(
      'https://pmnrf.gov.in/path',
    );
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
  });
});

describe('schema & catalog provenance integrity', () => {
  it('validates ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-27')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('27-12-2026')).toBe(false);
  });

  it('validates every catalog official source and channel record', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateOfficialSource(source);
      expect(check.valid, `${source.id}: ${check.errors.join(', ')}`).toBe(true);
    }
    for (const channel of RELIEF_FUND_CHANNELS) {
      const check = validateChannelRecord(channel);
      expect(check.valid, `${channel.id}: ${check.errors.join(', ')}`).toBe(true);
    }
  });

  it('blocks saving notes containing payment credentials or invalid URLs/dates', () => {
    const bad = validateVerificationNote({
      institution: 'Sample Appeal',
      receivedUrl: 'javascript:alert(1)',
      notificationDate: '2026-99-99',
      notes: 'Sender asked for OTP 654321',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.receivedUrl).toBeTruthy();
    expect(bad.errors.notificationDate).toBeTruthy();
    expect(bad.errors.credentials).toBeTruthy();

    const good = validateVerificationNote({
      institution: 'Sample Appeal',
      receivedUrl: 'https://pmnrf.gov.in',
      notificationDate: '2026-12-27',
      arrivedViaForward: true,
      notes: 'Seen in forwarded group notice without order number.',
    });
    expect(good.valid).toBe(true);
    expect(good.warnings.length).toBeGreaterThan(0);
  });
});

describe('storage redaction & fallback', () => {
  it('redacts sensitive content before persisting locally and clears cleanly', () => {
    const sanitized = sanitizeDraftForStorage({
      institution: 'Sample Fund',
      receivedUrl: 'https://example.org/donate?utm_source=chat',
      notificationDate: '2026-12-27',
      paymentDetailLabel: 'myname@okhdfcbank',
      arrivedViaForward: true,
      notes: 'Contact 9876543210 OTP 123456',
    });
    expect(sanitized.receivedUrl).toBe('https://example.org/donate');
    expect(sanitized.paymentDetailLabel).not.toContain('myname@okhdfcbank');
    expect(sanitized.notes).not.toContain('9876543210');
    expect(sanitized.notes).not.toContain('123456');

    saveLocalDraft(sanitized);
    expect(loadLocalDraft()?.institution).toBe('Sample Fund');
    clearLocalDraft();
    expect(loadLocalDraft()).toBeNull();
  });
});

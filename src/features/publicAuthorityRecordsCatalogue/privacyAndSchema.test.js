import { describe, expect, it } from 'vitest';
import {
  DEFAULT_JURISDICTION_CONFIGS,
  INITIAL_CATALOGUE_RECORDS,
} from './catalog.js';
import {
  containsCredentialRequestPrompt,
  inspectPrivacyRisks,
  isOfficialGovUrl,
  isValidMaskedHandle,
  normalizeOfficialUrl,
  redactDraftObject,
  redactSensitiveText,
  safeShareUrl,
  sanitizeCsvCell,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCatalogueRecord,
  validateJurisdictionConfig,
} from './schema.js';

describe('privacy & URL allowlist (#7508)', () => {
  it('accepts HTTPS .gov.in and .nic.in URLs and rejects unsafe or non-official hosts', () => {
    expect(isOfficialGovUrl('https://cic.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://dsscic.nic.in/online-appeal-application/onlineappealapplication')).toBe(true);
    expect(isOfficialGovUrl('http://cic.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://example.com/gov.in')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@cic.gov.in/')).toBe(false);
    expect(normalizeOfficialUrl('https://evil.org/fake')).toBe('');
    expect(safeShareUrl('https://rtionline.gov.in/index.php?token=secret#frag')).toBe(
      'https://rtionline.gov.in/index.php',
    );
  });

  it('redacts personal identifiers, secrets, OTPs, UPI, IFSC, live case refs, and labeled names', () => {
    const raw =
      'Name: Ramesh Kumar, phone 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, email test@example.org, OTP: 482910, UPI abc@okhdfcbank, IFSC SBIN0001234, CIC/ABCDE/A/2026/00123, sk_live_abc123456';
    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('Ramesh Kumar');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('abc@okhdfcbank');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('CIC/ABCDE/A/2026/00123');
    expect(redacted).not.toContain('sk_live_abc123456');

    const risks = inspectPrivacyRisks(raw);
    expect(risks.clean).toBe(false);
    expect(risks.findings.length).toBeGreaterThan(3);
  });

  it('blocks credential request prompts without echoing sensitive text', () => {
    expect(containsCredentialRequestPrompt('Please enter your password to continue')).toBe(true);
    expect(containsCredentialRequestPrompt('Share your OTP with the desk')).toBe(true);
    expect(containsCredentialRequestPrompt('Submit Aadhaar number here')).toBe(true);
    expect(containsCredentialRequestPrompt('Describe the public road repair register needed.')).toBe(false);
  });

  it('strips disallowed upload and credential keys recursively', () => {
    const cleaned = redactDraftObject({
      title: 'Safe title',
      password: 'secret',
      otp: '123456',
      files: ['a.pdf'],
      nested: {
        attachment: 'blob',
        summary: 'Call 9876543210',
      },
    });
    expect(cleaned).not.toHaveProperty('password');
    expect(cleaned).not.toHaveProperty('otp');
    expect(cleaned).not.toHaveProperty('files');
    expect(cleaned.nested).not.toHaveProperty('attachment');
    expect(cleaned.nested.summary).not.toContain('9876543210');
  });

  it('validates masked role handles and neutralizes CSV formula injection (CWE-1236)', () => {
    expect(isValidMaskedHandle('REV-SRC-03')).toBe(true);
    expect(isValidMaskedHandle('CAT-01')).toBe(true);
    expect(isValidMaskedHandle('ramesh.kumar@gov.in')).toBe(false);
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(sanitizeCsvCell('normal text')).toBe('"normal text"');
  });
});

describe('schema & seed catalogue validation (#7508)', () => {
  it('validates strict ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('ensures every seed jurisdiction config and catalogue record passes strict validation', () => {
    for (const cfg of Object.values(DEFAULT_JURISDICTION_CONFIGS)) {
      const check = validateJurisdictionConfig(cfg);
      expect(check.errors, `Config ${cfg.id}`).toEqual([]);
      expect(check.valid).toBe(true);
    }
    for (const record of INITIAL_CATALOGUE_RECORDS) {
      const check = validateCatalogueRecord(record, { isOfficialUrl: isOfficialGovUrl });
      expect(check.errors, `Record ${record.id}`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('rejects malformed records and out-of-range jurisdiction configs', () => {
    expect(validateJurisdictionConfig({ id: 'central', label: 'A', maxFreshnessDays: 5, referenceResponseDays: 200 }).valid).toBe(false);
    expect(validateCatalogueRecord({ id: 'x', title: 'no' }, { isOfficialUrl: isOfficialGovUrl }).valid).toBe(false);
  });
});

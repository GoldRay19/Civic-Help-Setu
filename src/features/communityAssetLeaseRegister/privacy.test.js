import { describe, expect, it } from 'vitest';
import {
  evaluateSourceFreshness,
  isVerifiedOfficialUrl,
  maskAcknowledgementRef,
  maskLeaseReference,
  redactSensitiveText,
  sanitizeRoleAlias,
  scanSensitiveInput,
  stripProhibitedFields,
  validateSourceRecord,
} from './privacy.js';

describe('privacy & source validation (#5459)', () => {
  it('detects and redacts emails, phones, national IDs, UPI/IFSC, and credentials', () => {
    const sample =
      'Reach ramesh@example.org or +91 98765 43210; Aadhaar 1234 5678 9012; PAN ABCDE1234F; otp=884422; pay at user@okaxis IFSC SBIN0001234';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'credential', 'upi', 'ifsc']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(7);
    expect(redacted.text).not.toContain('ramesh@example.org');
    expect(redacted.text).not.toContain('98765 43210');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('884422');
    expect(redacted.text).not.toContain('user@okaxis');
    expect(redacted.text).not.toContain('SBIN0001234');
  });

  it('strips prohibited sensitive keys before saving or exporting', () => {
    const { sanitized, removedKeys } = stripProhibitedFields({
      topic: 'Fee circular enquiry',
      password: 'secret',
      otpCode: '123456',
      aadhaarNumber: '123456789012',
      bankAccountNo: '0011223344',
    });

    expect(sanitized).toEqual({ topic: 'Fee circular enquiry' });
    expect(removedKeys).toEqual(
      expect.arrayContaining(['password', 'otpCode', 'aadhaarNumber', 'bankAccountNo']),
    );
  });

  it('masks lease and acknowledgement references without exposing full numbers', () => {
    expect(maskLeaseReference('EST/HALL/2026/0418')).toBe('EST/***/***/***18');
    expect(maskAcknowledgementRef('ESTACK-2026-9042')).toBe('ESTACK-***042');
  });

  it('redacts PII from contributor role aliases', () => {
    const result = sanitizeRoleAlias('resident@example.com');
    expect(result.piiDetected).toBe(true);
    expect(result.label).toContain('identifier redacted');
    expect(result.label).not.toContain('resident@example.com');
  });

  it('accepts only HTTPS .gov.in and .nic.in official URLs', () => {
    expect(isVerifiedOfficialUrl('https://portal.mcgm.gov.in/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isVerifiedOfficialUrl('http://portal.mcgm.gov.in/')).toBe(false);
    expect(isVerifiedOfficialUrl('https://fake-civic.example.com/')).toBe(false);
    expect(isVerifiedOfficialUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates source provenance and warns on stale or unavailable sources', () => {
    const fresh = validateSourceRecord(
      {
        title: 'MCGM Official Portal',
        jurisdiction: 'Maharashtra',
        officialUrl: 'https://portal.mcgm.gov.in/',
        publicationOrEffectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-10',
        availabilityStatus: 'available',
      },
      '2026-12-25',
    );
    expect(fresh.valid).toBe(true);
    expect(fresh.freshness).toBe('fresh');
    expect(fresh.warnings).toHaveLength(0);

    const stale = evaluateSourceFreshness(
      {
        lastVerifiedDate: '2026-07-01',
        availabilityStatus: 'available',
      },
      '2026-12-25',
    );
    expect(stale.freshness).toBe('stale');
    expect(stale.ageDays).toBeGreaterThan(90);
    expect(stale.warning).toMatch(/Stale source warning/i);

    const unavailable = validateSourceRecord(
      {
        title: 'Unavailable Archive',
        jurisdiction: 'Maharashtra',
        officialUrl: 'https://www.india.gov.in/',
        publicationOrEffectiveDate: '2025-11-15',
        lastVerifiedDate: null,
        availabilityStatus: 'unavailable',
      },
      '2026-12-25',
    );
    expect(unavailable.valid).toBe(true);
    expect(unavailable.freshness).toBe('unavailable');
    expect(unavailable.warnings[0]).toMatch(/unavailable/i);

    const invalid = validateSourceRecord(
      {
        title: '',
        jurisdiction: '',
        officialUrl: 'https://unofficial.org/',
        publicationOrEffectiveDate: 'not-a-date',
        lastVerifiedDate: '',
        availabilityStatus: 'available',
      },
      '2026-12-25',
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(4);
  });
});

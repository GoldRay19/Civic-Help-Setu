import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  daysBetweenIsoDates,
  evaluateSourceFreshness,
  findForbiddenSensitiveKeys,
  isOfficialGovUrl,
  isValidIsoDate,
  validateLogEntry,
} from './schema.js';
import {
  escapeCsvCell,
  maskReferenceId,
  safeSlug,
  scrubSensitiveText,
  stripForbiddenKeys,
} from './privacy.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('schema validation & official URL safeguards', () => {
  it('validates ISO calendar dates accurately', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('computes day differences between ISO dates', () => {
    expect(daysBetweenIsoDates('2026-12-30', '2026-12-30')).toBe(0);
    expect(daysBetweenIsoDates('2026-10-01', '2026-12-30')).toBe(90);
    expect(daysBetweenIsoDates('2027-01-02', '2026-12-30')).toBe(-3);
    expect(daysBetweenIsoDates(null, '2026-12-30')).toBeNull();
  });

  it('allows only HTTPS .gov.in / .nic.in URLs with no embedded credentials', () => {
    expect(isOfficialGovUrl('https://pgportal.gov.in')).toBe(true);
    expect(isOfficialGovUrl('https://lmc.up.nic.in')).toBe(true);
    expect(isOfficialGovUrl('https://cms.bwssb.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('http://pgportal.gov.in')).toBe(false);
    expect(isOfficialGovUrl('https://gov.in.evil.example')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@pgportal.gov.in')).toBe(false);
    expect(isOfficialGovUrl('https://waterboard.example.com')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('')).toBe(false);
  });

  it('keeps every cataloged official source on HTTPS .gov.in / .nic.in', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      expect(isOfficialGovUrl(src.url)).toBe(true);
      if (!src.isSyntheticExample) {
        expect(isValidIsoDate(src.lastVerifiedDate)).toBe(true);
      }
    });
  });

  it('evaluates all source freshness and failure states safely', () => {
    expect(evaluateSourceFreshness(null, DEFAULT_REFERENCE_DATE).status).toBe('unavailable');

    const verified = evaluateSourceFreshness(
      { url: 'https://pgportal.gov.in', lastVerifiedDate: '2026-12-20', availability: 'available' },
      '2026-12-30'
    );
    expect(verified.status).toBe('verified');
    expect(verified.isClickable).toBe(true);

    const reviewDue = evaluateSourceFreshness(
      { url: 'https://pgportal.gov.in', lastVerifiedDate: '2026-10-20', availability: 'available' },
      '2026-12-30'
    );
    expect(reviewDue.status).toBe('review_due_soon');

    const stale = evaluateSourceFreshness(
      { url: 'https://pgportal.gov.in', lastVerifiedDate: '2026-06-15', availability: 'available' },
      '2026-12-30'
    );
    expect(stale.status).toBe('stale');
    expect(stale.badge).toContain('Outdated');

    const missing = evaluateSourceFreshness(
      { url: 'https://igod.gov.in', lastVerifiedDate: null, availability: 'available' },
      '2026-12-30'
    );
    expect(missing.status).toBe('missing_date');

    const future = evaluateSourceFreshness(
      { url: 'https://igod.gov.in', lastVerifiedDate: '2027-01-15', availability: 'available' },
      '2026-12-30'
    );
    expect(future.status).toBe('review_due_soon');

    const unavailable = evaluateSourceFreshness(
      { url: 'https://services.india.gov.in', lastVerifiedDate: '2026-12-25', availability: 'unavailable' },
      '2026-12-30'
    );
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.isClickable).toBe(false);
    expect(unavailable.safeUrl).toBeNull();

    const invalidUrl = evaluateSourceFreshness(
      { url: 'https://fake-water.example.org', lastVerifiedDate: '2026-12-30', availability: 'available' },
      '2026-12-30'
    );
    expect(invalidUrl.status).toBe('invalid_url');
    expect(invalidUrl.isClickable).toBe(false);
    expect(invalidUrl.safeUrl).toBeNull();

    const unverifiedJurisdiction = evaluateSourceFreshness(
      {
        url: 'https://igod.gov.in',
        lastVerifiedDate: '2026-12-30',
        availability: 'available',
        jurisdictionSpecific: true,
        jurisdictionVerified: false,
      },
      '2026-12-30'
    );
    expect(unverifiedJurisdiction.status).toBe('jurisdiction_unverified');
  });

  it('rejects forbidden sensitive keys and invalid log entries', () => {
    expect(
      findForbiddenSensitiveKeys({ ok: true, nested: [{ aadhaar: '1234', photoExif: {} }] })
    ).toEqual(['nested[0].aadhaar', 'nested[0].photoExif']);

    expect(
      validateLogEntry({
        date: '2026-12-30',
        startTime: '09:00',
        endTime: '07:00',
        interruptionType: 'invalid_type',
        mobile: '9876543210',
      }).valid
    ).toBe(false);

    expect(
      validateLogEntry({
        date: '2026-12-30',
        startTime: '06:00',
        endTime: '08:00',
        interruptionType: 'intermittent_supply',
        observation: 'Low trickle only',
      }).valid
    ).toBe(true);
  });
});

describe('privacy redaction, masking & export safety', () => {
  it('redacts sensitive personal identifiers and strips markup', () => {
    const sample =
      '<b>Call 9876543210</b> Aadhaar 1234 5678 9012 PAN ABCDE1234F email user@example.com OTP: 4590 K-No 123456 Flat No 402B UPI test@okaxis IFSC HDFC0001234';
    const result = scrubSensitiveText(sample);
    expect(result.hasRedactions).toBe(true);
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('user@example.com');
    expect(result.text).not.toContain('4590');
    expect(result.text).not.toContain('123456');
    expect(result.text).not.toContain('402B');
    expect(result.text).not.toContain('test@okaxis');
    expect(result.text).not.toContain('HDFC0001234');
    expect(result.text).not.toContain('<b>');
    expect(result.text).toContain('[REDACTED_PHONE]');
    expect(result.text).toContain('[REDACTED_AADHAAR]');
    expect(result.text).toContain('[REDACTED_PAN]');
    expect(result.text).toContain('[REDACTED_EMAIL]');
    expect(result.text).toContain('[REDACTED_SECRET]');
    expect(result.text).toContain('[REDACTED_CONSUMER_ID]');
    expect(result.text).toContain('[REDACTED_DOOR_NO]');
    expect(result.text).toContain('[REDACTED_UPI]');
    expect(result.text).toContain('[REDACTED_IFSC]');
  });

  it('masks complaint reference IDs to trailing characters', () => {
    expect(maskReferenceId('DJB-2026-4821')).toBe('[MASKED_REF:***4821]');
    expect(maskReferenceId('98')).toBe('[MASKED_REF:***98]');
    expect(maskReferenceId('')).toBe('');
  });

  it('strips forbidden keys recursively', () => {
    const cleaned = stripForbiddenKeys({
      authority: 'DJB',
      aadhaar: '111122223333',
      nested: { phone: '9876543210', label: 'Ward 78', liveGps: [28.6, 77.2] },
    });
    expect(cleaned).toEqual({ authority: 'DJB', nested: { label: 'Ward 78' } });
  });

  it('neutralizes CSV formula injection and builds safe slugs', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvCell('-danger')).toBe('"\'-danger"');
    expect(escapeCsvCell('@macro')).toBe('"\'@macro"');
    expect(escapeCsvCell('Normal "quoted"\ntext')).toBe('"Normal ""quoted"" text"');
    expect(safeSlug('DJB / Delhi (NCT)!')).toBe('djb-delhi-nct');
  });
});

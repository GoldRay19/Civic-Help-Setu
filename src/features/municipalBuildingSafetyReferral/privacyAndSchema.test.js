import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, RELATED_INTERNAL_GUIDES } from './catalog.js';
import {
  maskReferenceId,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCorrectionDraft,
  sanitizeTrackerEntry,
  stripForbiddenKeys,
} from './privacy.js';
import { daysBetweenIsoDates, isValidIsoDate } from './schema.js';

describe('safeHttpsUrl', () => {
  it('allows allowlisted HTTPS official government domains and subdomains', () => {
    expect(safeHttpsUrl('https://portal.mcgm.gov.in/')).toBe('https://portal.mcgm.gov.in/');
    expect(safeHttpsUrl('https://sub.ndma.gov.in/guidelines')).toBe('https://sub.ndma.gov.in/guidelines');
    expect(safeHttpsUrl('https://112.gov.in/')).toBe('https://112.gov.in/');
  });

  it('rejects HTTP, credentials, malformed URLs, and non-allowlisted hosts', () => {
    expect(safeHttpsUrl('http://portal.mcgm.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@ndma.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://example.org/building')).toBeNull();
    expect(safeHttpsUrl('https://fake-ndma.gov.in.evil.com/')).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('not-a-url')).toBeNull();
  });
});

describe('redactSensitiveText', () => {
  it('redacts personal identifiers, GPS coordinates, and flat/unit numbers', () => {
    const sample =
      'Owner: Ramesh Kumar, phone 9876543210, email ramesh@example.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, EPIC ABC1234567, Flat 402B, PIN 400001, coords 19.0760, 72.8777';
    const result = redactSensitiveText(sample);
    expect(result.text).toContain('[REDACTED-EMAIL]');
    expect(result.text).toContain('[REDACTED-AADHAAR]');
    expect(result.text).toContain('[REDACTED-PAN]');
    expect(result.text).toContain('[REDACTED-EPIC]');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('[REDACTED-COORDS]');
    expect(result.text).toContain('[REDACTED-PIN]');
    expect(result.text).toContain('[REDACTED-UNIT]');
    expect(result.text).toContain('[REDACTED-NAME]');
    expect(result.redactedKinds.length).toBeGreaterThanOrEqual(8);
  });

  it('redacts URL credentials and strips control characters', () => {
    const result = redactSensitiveText('Check https://admin:secret@example.com\u0007 now');
    expect(result.text).toContain('[REDACTED-CREDENTIALS]');
    expect(result.text).not.toContain('\u0007');
  });

  it('redacts spaced and hyphenated Indian mobile numbers without corrupting dates or Aadhaar', () => {
    const spaced = redactSensitiveText('Call +91 98765 43210 or 98765-43210 after 2026-12-30');
    expect(spaced.text).toBe('Call [REDACTED-PHONE] or [REDACTED-PHONE] after 2026-12-30');
    expect(spaced.redactedKinds).toContain('phone');

    const withAadhaar = redactSensitiveText('Aadhaar 6543 2109 8765 and mobile 98765 43210');
    expect(withAadhaar.text).toContain('[REDACTED-AADHAAR]');
    expect(withAadhaar.text).toContain('[REDACTED-PHONE]');
  });
it('preserves word boundaries across newlines and tabs when redacting multiline notes', () => {
  const multiline = redactSensitiveText('East wall crack\nOwner: Ramesh Kumar\tCall\r\n9876543210');
  expect(multiline.text).toContain('Owner: [REDACTED-NAME]');
  expect(multiline.text).toContain('[REDACTED-PHONE]');
  expect(multiline.text).not.toContain('Ramesh Kumar');
  expect(multiline.text).not.toContain('9876543210');
  expect(multiline.text).not.toMatch(/[\r\n\t]/);
});

describe('maskReferenceId and sanitizers', () => {
  it('masks diary/grievance IDs keeping only the last 4 chars and is idempotent', () => {
    const masked = maskReferenceId('BMC-2026-4821');
    expect(masked).toBe('********4821');
    expect(maskReferenceId(masked)).toBe('********4821');
    expect(maskReferenceId('99')).toBe('****99');
    expect(maskReferenceId('')).toBe('');
  });

  it('validates and sanitizes tracker entries and correction drafts', () => {
    const invalid = sanitizeTrackerEntry({ label: '', milestoneDate: '2026-02-31' });
    expect(invalid.entry).toBeNull();
    expect(invalid.errors.length).toBe(2);

    const valid = sanitizeTrackerEntry({
      label: 'Beam crack Ward 9 phone 9876543210',
      stateCode: 'MH',
      statusId: 'inspection_awaited',
      maskedRef: 'GRV-998877',
      milestoneDate: '2026-12-20',
      note: 'Tenant: Anita Rao saw falling plaster',
    });
    expect(valid.entry).not.toBeNull();
    expect(valid.entry.maskedRef).toBe('******8877');
    expect(valid.entry.label).toContain('[REDACTED-PHONE]');
    expect(valid.entry.note).toContain('[REDACTED-NAME]');

    const badDraft = sanitizeCorrectionDraft({
      sourceId: '',
      issueType: '',
      summary: 'short',
    });
    expect(badDraft.draft).toBeNull();
    expect(badDraft.errors.length).toBe(3);
  });

  it('strips forbidden personal/location keys', () => {
    const cleaned = stripForbiddenKeys({
      label: 'ok',
      aadhaar: '1111',
      gps: '19.0,72.8',
      flatNo: '3A',
      photos: ['a.jpg'],
    });
    expect(cleaned).toEqual({ label: 'ok' });
  });
});

describe('schema helpers and catalog integrity', () => {
  it('validates ISO dates and computes day deltas accurately', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-30')).toBe(29);
    expect(daysBetweenIsoDates('bad', '2026-12-30')).toBeNull();
  });

  it('ensures every official source has full provenance fields and allowlisted URL', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      expect(src.id).toBeTruthy();
      expect(src.authority).toBeTruthy();
      expect(src.geography).toBeTruthy();
      expect(src.ruleVersion).toBeTruthy();
      expect(src.fallbackChannel).toBeTruthy();
      expect(safeHttpsUrl(src.sourceUrl)).not.toBeNull();
    });
  });

  it('ensures every related internal guide path begins with /learn/', () => {
    RELATED_INTERNAL_GUIDES.forEach((item) => {
      expect(item.path.startsWith('/learn/')).toBe(true);
    });
  });
});

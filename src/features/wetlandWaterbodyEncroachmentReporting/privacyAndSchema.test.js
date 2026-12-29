import { describe, expect, it } from 'vitest';
import {
  csvEscapeCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  validateMaskedReference,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  isValidIsoDate,
  validateApproximateCoords,
  validateReportEntrySchema,
} from './schema.js';

describe('privacy safeguards', () => {
  it('allows allowlisted official HTTPS URLs and subdomains', () => {
    expect(safeOfficialHttpsUrl('https://indianwetlands.in/')).toBe('https://indianwetlands.in/');
    expect(safeOfficialHttpsUrl('https://www.swak.kerala.gov.in/')).toBe(
      'https://www.swak.kerala.gov.in/',
    );
    expect(safeOfficialHttpsUrl('https://sub.moef.gov.in/rules')).toBe(
      'https://sub.moef.gov.in/rules',
    );
  });

  it('blocks HTTP, credentials, localhost, IPs, shorteners, javascript:, and unknown hosts', () => {
    expect(safeOfficialHttpsUrl('http://moef.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@moef.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://localhost:3000/test')).toBeNull();
    expect(safeOfficialHttpsUrl('https://127.0.0.1/wetlands')).toBeNull();
    expect(safeOfficialHttpsUrl('https://bit.ly/wetland')).toBeNull();
    expect(safeOfficialHttpsUrl('https://example.org/wetland')).toBeNull();
    expect(safeOfficialHttpsUrl('')).toBeNull();
  });

  it('redacts sensitive personal data, secrets, precise GPS, and labeled private names', () => {
    const raw =
      'Call 9876543210, email citizen@example.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, UPI me@ybl, OTP: 123456, IFSC SBIN0001234, coords 12.9716, 77.5946, owner name: Ramesh Kumar.';
    const res = redactSensitiveText(raw);
    expect(res.hasSensitiveData).toBe(true);
    expect(res.sanitized).toContain('[REDACTED-PHONE]');
    expect(res.sanitized).toContain('[REDACTED-EMAIL]');
    expect(res.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(res.sanitized).toContain('[REDACTED-PAN]');
    expect(res.sanitized).toContain('[REDACTED-UPI]');
    expect(res.sanitized).toContain('[REDACTED-SECRET]');
    expect(res.sanitized).toContain('[REDACTED-BANK]');
    expect(res.sanitized).toContain('[REDACTED-COORDS]');
    expect(res.sanitized).toContain('[REDACTED-PARTY]');
    expect(res.sanitized).not.toContain('9876543210');
    expect(res.sanitized).not.toContain('Ramesh Kumar');
  });

  it('validates masked references and rejects emails or long numeric IDs', () => {
    expect(validateMaskedReference('wb-kl-2026-01')).toMatchObject({
      valid: true,
      value: 'WB-KL-2026-01',
    });
    expect(validateMaskedReference('').valid).toBe(false);
    expect(validateMaskedReference('user@example.com').valid).toBe(false);
    expect(validateMaskedReference('9876543210').valid).toBe(false);
    expect(validateMaskedReference('1234-5678-9012').valid).toBe(false);
    expect(validateMaskedReference('a').valid).toBe(false);
  });

  it('neutralizes CSV formula injection (CWE-1236) and scrubs control chars', () => {
    expect(csvEscapeCell('=CMD()')).toBe('"\'=CMD()"');
    expect(csvEscapeCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(csvEscapeCell('-10')).toBe('"\'-10"');
    expect(csvEscapeCell('@foo')).toBe('"\'@foo"');
    expect(csvEscapeCell('safe "text"\nline2')).toBe('"safe ""text"" line2"');
    expect(sanitizePlainLine('hello\u0000\nworld', 50)).toBe('hello world');
  });
});

describe('schema validation', () => {
  it('validates strict ISO calendar dates and computes day deltas', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-12-20', '2026-12-29')).toBe(9);
    expect(daysBetweenIsoDates('bad', '2026-12-29')).toBeNull();
  });

  it('enforces India bounds and <=3 decimal precision for optional coords', () => {
    expect(validateApproximateCoords('').valid).toBe(true);
    expect(validateApproximateCoords('12.97, 77.59').valid).toBe(true);
    expect(validateApproximateCoords('12.9716, 77.5946').valid).toBe(false);
    expect(validateApproximateCoords('51.50, -0.12').valid).toBe(false);
    expect(validateApproximateCoords('not-coords').valid).toBe(false);
  });

  it('rejects invalid entries and forbids officiallyConfirmed=true', () => {
    const bad = validateReportEntrySchema({
      maskedRef: '',
      stateCode: 'K',
      notificationStatus: 'invalid',
      mapCertainty: 'invalid',
      stageId: 'invalid',
      observedDate: '2026-02-31',
      waterbodyLabel: 'ab',
      officiallyConfirmed: true,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.maskedRef).toBeTruthy();
    expect(bad.errors.notificationStatus).toBeTruthy();
    expect(bad.errors.observedDate).toBeTruthy();
    expect(bad.errors.officiallyConfirmed).toBeTruthy();
  });
});

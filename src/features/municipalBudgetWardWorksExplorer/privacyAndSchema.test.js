import { describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_SAMPLE_ENTRIES, OFFICIAL_SOURCES } from './catalog.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedWorkRef,
} from './privacy.js';
import {
  isIsoDate,
  validateSourceMetadata,
  validateTrackingEntryShape,
} from './schema.js';

describe('schema & catalog integrity (#6951)', () => {
  it('validates all catalog sources with required metadata and allowlisted HTTPS URLs', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceMetadata(source);
      expect(check.valid, `${source.id}: ${check.errors.join(', ')}`).toBe(true);
      expect(safeHttpsUrl(source.sourceUrl), `${source.id} URL`).toBeTruthy();
    }
  });

  it('validates illustrative samples and ensures they are never officially confirmed', () => {
    for (const sample of ILLUSTRATIVE_SAMPLE_ENTRIES) {
      expect(validateTrackingEntryShape(sample).valid).toBe(true);
      expect(sample.provenance).toBe('illustrative_sample');
      expect(sample.officiallyConfirmed).toBe(false);
    }
  });

  it('validates calendar ISO dates accurately', () => {
    expect(isIsoDate('2026-12-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('28-12-2026')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});

describe('privacy, URL allowlisting & CSV neutralization (#6951)', () => {
  it('allows only HTTPS official hosts and rejects unsafe URLs', () => {
    expect(safeHttpsUrl('https://mohua.gov.in/schemes')).toBe('https://mohua.gov.in/schemes');
    expect(safeHttpsUrl('https://sub.eprocure.gov.in/tenders')).toBe('https://sub.eprocure.gov.in/tenders');
    expect(safeHttpsUrl('http://mohua.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@mohua.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://localhost/admin')).toBeNull();
    expect(safeHttpsUrl('https://127.0.0.1/data')).toBeNull();
    expect(safeHttpsUrl('https://bit.ly/3abc')).toBeNull();
    expect(safeHttpsUrl('https://evil.example.com/gov.in')).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
  });

  it('detects and redacts PII, credentials, GPS coordinates, and labeled names', () => {
    const sample =
      'Call 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, mail civic@example.org, '
      + 'UPI user@oksbi, IFSC SBIN0001234, A/C No: 12345678901234, otp=449911, '
      + 'GPS 19.07609, 72.87743, contractor name: Rajesh Kumar.';

    const scan = scanSensitiveText(sample);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.findings.length).toBeGreaterThanOrEqual(8);

    const { redacted, redactionCount } = redactSensitiveText(sample);
    expect(redactionCount).toBeGreaterThanOrEqual(8);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('civic@example.org');
    expect(redacted).not.toContain('user@oksbi');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('449911');
    expect(redacted).not.toContain('19.07609');
    expect(redacted).not.toContain('Rajesh Kumar');
  });

  it('accepts short masked work references and rejects PII/long numeric IDs', () => {
    expect(validateMaskedWorkRef('W14-RD-**08')).toEqual({
      valid: true,
      normalized: 'W14-RD-**08',
      reason: '',
    });
    expect(validateMaskedWorkRef('9876543210').valid).toBe(false);
    expect(validateMaskedWorkRef('123456789012').valid).toBe(false);
    expect(validateMaskedWorkRef('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedWorkRef('1234567890').valid).toBe(false);
    expect(validateMaskedWorkRef('ab').valid).toBe(false);
  });

  it('neutralizes CSV formula prefixes (CWE-1236) and escapes quotes', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('plain note')).toBe('"plain note"');
  });
});

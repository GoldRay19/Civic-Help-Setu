import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('riverFloodplainNoticeGuide privacy & safety guards', () => {
  it('validates only HTTPS allowlisted government authority URLs', () => {
    expect(isSafeAuthorityUrl('https://jalshakti-dowr.gov.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'jalshakti-dowr.gov.in',
    });
    expect(isSafeAuthorityUrl('https://www.dda.gov.in/public-notice')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'www.dda.gov.in',
    });
    expect(isSafeAuthorityUrl('http://cwc.gov.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(isSafeAuthorityUrl('https://user:pass@cwc.gov.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isSafeAuthorityUrl('https://unverified-example.com/map.pdf')).toMatchObject({
      valid: false,
      status: 'unlisted_host',
    });
    expect(isSafeAuthorityUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
  });

  it('detects and redacts personal identifiers (PII)', () => {
    const sample =
      'Contact citizen@example.org, +91 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@okaxis';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'ifsc', 'upi']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('citizen@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@okaxis');
  });

  it('flags unsafe flood predictions and unconfirmed legal restriction claims', () => {
    expect(scanUnsafeClaims('This parcel is 100% flood-safe and will never flood.').hasUnsafeClaim).toBe(
      true,
    );
    expect(
      scanUnsafeClaims('This draft proves the parcel is legally restricted without notification.')
        .hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims(
        'Published map uses 1:10,000 scale with a 2017 survey predating the 2021 embankment.',
      ).hasUnsafeClaim,
    ).toBe(false);
  });

  it('neutralizes spreadsheet formula prefixes (CWE-1236) and redacts PII in CSV cells', () => {
    expect(sanitizeCsvCell('=HYPERLINK("http://bad","click")')).toBe(
      '"\'=HYPERLINK(""http://bad"",""click"")"',
    );
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell('Call 9876543210')).toBe('"Call [REDACTED-PHONE]"');
  });
});

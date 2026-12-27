import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('wetlandBoundaryGuide privacy & anti-illegality guardrails', () => {
  it('validates only HTTPS allowlisted official wetland and authority URLs', () => {
    expect(isSafeAuthorityUrl('https://indianwetlands.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'indianwetlands.in',
    });
    expect(isSafeAuthorityUrl('https://vedas.sac.gov.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'vedas.sac.gov.in',
    });
    expect(isSafeAuthorityUrl('https://www.swak.kerala.gov.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'www.swak.kerala.gov.in',
    });
    expect(isSafeAuthorityUrl('https://upwetlands.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'upwetlands.in',
    });
    expect(isSafeAuthorityUrl('http://moef.gov.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(isSafeAuthorityUrl('https://user:pass@indianwetlands.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isSafeAuthorityUrl('https://unverified-map-blog.example.com/wetland')).toMatchObject({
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
      'Resident test@example.org, +91 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@okaxis';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'ifsc', 'upi']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@okaxis');
  });

  it('blocks illegality inferences from map overlays or unverified citizen reports while allowing factual queries', () => {
    expect(
      scanUnsafeClaims('This map overlay proves illegal encroachment on the wetland.')
        .hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('Our citizen report confirms unlawful construction in the marsh.')
        .hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('The atlas polygon is a legally notified boundary with no Gazette needed.')
        .hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims(
        'The 1:50,000 NWIA polygon differs from the Gazette schedule for Khasra 142/2; please share the certified 1:4,000 map and permission status.',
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

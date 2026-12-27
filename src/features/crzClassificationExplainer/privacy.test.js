import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('crzClassificationExplainer privacy & safety guards (#3312)', () => {
  it('allows only HTTPS URLs on allowlisted official hosts unless illustrative demo mode is explicitly enabled', () => {
    expect(isSafeAuthorityUrl('https://mczma.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://czmp.ncscm.res.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://parivesh.nic.in/').valid).toBe(true);

    expect(isSafeAuthorityUrl('http://mczma.gov.in/').status).toBe('insecure_http');
    expect(isSafeAuthorityUrl('https://user:pass@mczma.gov.in/').status).toBe('invalid_url');
    expect(isSafeAuthorityUrl('javascript:alert(1)').status).toBe('invalid_url');
    expect(isSafeAuthorityUrl('https://random-blog.com/crz').status).toBe('unlisted_host');

    expect(isSafeAuthorityUrl('https://czma-demo.gov.example/notices/1').status).toBe(
      'unlisted_host',
    );
    expect(
      isSafeAuthorityUrl('https://czma-demo.gov.example/notices/1', {
        allowIllustrativeExample: true,
      }),
    ).toMatchObject({ valid: true, status: 'illustrative_demo' });
  });

  it('detects and redacts personal identifiers, credentials, and precise GPS coordinates', () => {
    const sample =
      'Contact resident@example.org or +91 98765 43210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, coords 16.99021, 73.28145, otp=445566';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'precise_gps', 'credential']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('resident@example.org');
    expect(redacted).not.toContain('98765 43210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('16.99021');
    expect(redacted).not.toContain('445566');
  });

  it('blocks unsafe parcel-level legal determinations and unverified accusations', () => {
    expect(
      scanUnsafeClaims('This plot is legally exempt from CRZ and approved for construction without clearance.')
        .hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('Survey 14 has guaranteed building permission regardless of CZMP.')
        .hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('Published 1:25,000 sheet shows CRZ-IIIA 50 m line overlapping fishing berth.')
        .hasUnsafeClaim,
    ).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection payloads (CWE-1236)', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell(' -2+3')).toBe('"\' -2+3"');
    expect(sanitizeCsvCell('@alert')).toBe('"\'@alert"');
    expect(sanitizeCsvCell('Normal CRZ-IIIA note')).toBe('"Normal CRZ-IIIA note"');
  });
});

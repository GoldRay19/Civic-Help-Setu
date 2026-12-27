import { describe, expect, it } from 'vitest';
import {
  isOfficialDirectoryUrl,
  redactSensitiveText,
  resolveSafeQuickExitUrl,
  safeHelplineHref,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeRouteClaims,
} from './privacy.js';

describe('domesticViolenceRouteNavigator privacy & safety helpers (#3302)', () => {
  it('enforces strict HTTPS official-host allowlisting and rejects unsafe URLs', () => {
    expect(isOfficialDirectoryUrl('https://missionshakti.wcd.gov.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'missionshakti.wcd.gov.in',
    });
    expect(isOfficialDirectoryUrl('https://wcd.delhi.gov.in/protection-officers')).toMatchObject({
      valid: true,
      status: 'verified',
    });
    expect(isOfficialDirectoryUrl('http://wcd.gov.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(isOfficialDirectoryUrl('https://wcd.gov.in.evil.example/')).toMatchObject({
      valid: false,
      status: 'unlisted_host',
    });
    expect(isOfficialDirectoryUrl('https://wcd.gov.in@evil.example/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isOfficialDirectoryUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isOfficialDirectoryUrl('java\tscript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
  });

  it('validates Quick-Exit destinations and tel: helpline hrefs safely', () => {
    expect(resolveSafeQuickExitUrl('https://www.wikipedia.org/')).toBe('https://www.wikipedia.org/');
    expect(resolveSafeQuickExitUrl('http://example.com/')).toBe('https://www.google.com/');
    expect(resolveSafeQuickExitUrl('javascript:alert(1)')).toBe('https://www.google.com/');

    expect(safeHelplineHref('181')).toBe('tel:181');
    expect(safeHelplineHref('7827170170')).toBe('tel:7827170170');
    expect(safeHelplineHref('javascript:alert(1)')).toBe('');
  });

  it('detects and redacts raw PII, financial numbers, credentials, and HTML tags', () => {
    const sample =
      'Call +91 9876543210 or email user@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, OTP: 998877 <script>alert(1)</script>';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['phone', 'email', 'aadhaar', 'pan', 'ifsc', 'credential']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('998877');
    expect(redacted).not.toContain('<script>');
  });

  it('blocks unsafe outcome guarantees or false auto-notification claims', () => {
    expect(
      scanUnsafeRouteClaims('Guaranteed protection order and fixed Rs 25000 compensation'),
    ).toMatchObject({ hasUnsafeClaim: true });
    expect(
      scanUnsafeRouteClaims('Civic Help Setu notifies police and sends DIR automatically'),
    ).toMatchObject({ hasUnsafeClaim: true });
    expect(
      scanUnsafeRouteClaims('Ask Protection Officer about PWDVA Section 23 interim relief.'),
    ).toMatchObject({ hasUnsafeClaim: false });
  });

  it('neutralizes spreadsheet formula injection (CWE-1236) and redacts PII in CSV cells', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('  +1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('\t=1+1')).toBe('"\'=1+1"');
    expect(sanitizeCsvCell('-SUM(A1:A2)')).toBe('"\'-SUM(A1:A2)"');
    expect(sanitizeCsvCell('@HYPERLINK("https://evil.example")')).toBe(
      '"\'@HYPERLINK(""https://evil.example"")"',
    );
    expect(sanitizeCsvCell('Contact 9876543210')).toBe('"Contact [REDACTED-PHONE]"');
  });
});

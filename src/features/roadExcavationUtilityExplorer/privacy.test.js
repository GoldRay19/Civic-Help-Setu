import { describe, expect, it } from 'vitest';
import {
  buildSafeCsv,
  csvSafeCell,
  findForbiddenKeys,
  isOfficialGovDomain,
  isSafeHttpsUrl,
  redactSensitiveText,
  sanitizeForLogOrExport,
} from './privacy.js';

describe('roadExcavationUtilityExplorer privacy & redaction (#6109)', () => {
  it('redacts Aadhaar, PAN, IFSC, UPI, emails, phone numbers, credentials, and labeled names', () => {
    const sample =
      'Resident: Ramesh Kumar, phone 9876543210, email test@example.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@okicici, otp: 482910';
    const result = redactSensitiveText(sample);
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('test@example.com');
    expect(result.text).not.toContain('2345 6789 0123');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('user@okicici');
    expect(result.text).not.toContain('482910');
    expect(result.text).not.toContain('Ramesh Kumar');
    expect(result.findings.length).toBeGreaterThanOrEqual(7);
  });

  it('leaves clean civic observations untouched', () => {
    const clean = 'Barricading missing near westbound bus bay on Demo Corridor B.';
    const result = redactSensitiveText(clean);
    expect(result.redacted).toBe(false);
    expect(result.text).toBe(clean);
  });

  it('detects and strips forbidden credential / identity keys recursively', () => {
    const obj = {
      id: 'ok-1',
      password: 'secret',
      nested: { otp: '123456', bankAccount: '1122334455', note: 'Call 9876543210' },
    };
    const hits = findForbiddenKeys(obj);
    expect(hits).toEqual(expect.arrayContaining(['password', 'nested.otp', 'nested.bankAccount']));

    const sanitized = sanitizeForLogOrExport(obj);
    expect(sanitized.password).toBeUndefined();
    expect(sanitized.nested.otp).toBeUndefined();
    expect(sanitized.nested.bankAccount).toBeUndefined();
    expect(sanitized.nested.note).toContain('[REDACTED-PHONE]');
  });

  it('neutralizes CSV formula-injection payloads', () => {
    expect(csvSafeCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(csvSafeCell('+1+1')).toBe('"\'+1+1"');
    const csv = buildSafeCsv(['col'], [['-cmd'], ['@sum']]);
    expect(csv).toContain('"\'-cmd"');
    expect(csv).toContain('"\'@sum"');
  });

  it('validates HTTPS URLs and official .gov.in / .nic.in domains', () => {
    expect(isSafeHttpsUrl('https://morth.nic.in/')).toBe(true);
    expect(isSafeHttpsUrl('http://morth.nic.in/')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('https://user:pass@morth.nic.in/')).toBe(false);

    expect(isOfficialGovDomain('https://mohua.gov.in/')).toBe(true);
    expect(isOfficialGovDomain('https://morth.nic.in/')).toBe(true);
    expect(isOfficialGovDomain('https://example.org/')).toBe(false);
  });
});

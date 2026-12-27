import { describe, expect, it } from 'vitest';
import {
  csvSafeCell,
  deepRedactObject,
  inspectSensitiveData,
  isSafeHttpUrl,
  isVerifiedOfficialGovUrl,
  maskReference,
  redactSensitiveText,
} from './privacy.js';

describe('schoolFeeReceiptDisputeWorkspace privacy helpers (#6094)', () => {
  it('validates HTTPS URLs and official .gov.in/.nic.in domains', () => {
    expect(isSafeHttpUrl('https://edudel.nic.in/')).toBe(true);
    expect(isSafeHttpUrl('http://edudel.nic.in/')).toBe(false);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isVerifiedOfficialGovUrl('https://education.maharashtra.gov.in/')).toBe(true);
    expect(isVerifiedOfficialGovUrl('https://edudel.nic.in/')).toBe(true);
    expect(isVerifiedOfficialGovUrl('https://example.org/order.pdf')).toBe(false);
  });

  it('masks receipt references without exposing full values', () => {
    expect(maskReference('RCPT-DEMO-2026-041')).toBe('XXXXXXXX-041');
    expect(maskReference('1234')).toBe('XXXX');
    expect(maskReference('')).toBe('Not provided');
  });

  it('detects and redacts identity, credential, contact, and bank identifiers', () => {
    const sample =
      'Student: Example Pupil, Aadhaar 1234 5678 9012, Phone 9876543210, Email test@example.com, OTP=445566, UPI demo@okaxis, PAN ABCDE1234F, IFSC SBIN0001234';
    const check = inspectSensitiveData(sample);
    expect(check.hasSensitiveData).toBe(true);
    expect(check.groups).toContain('identity');
    expect(check.groups).toContain('credential');
    expect(check.groups).toContain('bank');

    const redacted = redactSensitiveText(sample).text;
    expect(redacted).not.toContain('Example Pupil');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('demo@okaxis');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
  });

  it('deep-redacts sensitive object keys and protects CSV cells from formula injection', () => {
    const obj = deepRedactObject({
      school: 'Demo School',
      otp: '999999',
      nested: { contactNumber: '9123456789', note: 'Email fake@example.org' },
    });
    expect(obj.otp).toBe('[REDACTED]');
    expect(obj.nested.contactNumber).toBe('[REDACTED]');
    expect(obj.nested.note).not.toContain('fake@example.org');

    expect(csvSafeCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(csvSafeCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(csvSafeCell('Tuition Fee')).toBe('"Tuition Fee"');
  });
});

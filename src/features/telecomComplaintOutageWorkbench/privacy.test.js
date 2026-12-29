import { describe, expect, it } from 'vitest';
import {
  maskDocketRef,
  neutralizeCsvCell,
  sanitizeForWorkbenchLog,
  sanitizeSourceUrl,
  scanSensitiveText,
} from './privacy.js';

describe('telecomComplaintOutageWorkbench privacy helpers', () => {
  it('detects and redacts OTPs, SIM PIN/PUK, passwords, UPI, card, bank, IFSC, Aadhaar, PAN, phone, and email', () => {
    const sample =
      'OTP 482913, SIM PIN 1234, password=mySecret99, upi alice@okaxis, phone +91 98765 43210, email test.user@example.org, Aadhaar 2345 6789 0123, PAN ABCDE1234F, IFSC SBIN0001234, Account No 123456789012, card 4111 1111 1111 1111';
    const scan = scanSensitiveText(sample);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.findings.length).toBeGreaterThanOrEqual(8);

    const redacted = sanitizeForWorkbenchLog(sample);
    expect(redacted).not.toContain('482913');
    expect(redacted).not.toContain('mySecret99');
    expect(redacted).not.toContain('alice@okaxis');
    expect(redacted).not.toContain('98765');
    expect(redacted).not.toContain('test.user@example.org');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('4111');
    expect(redacted).toContain('[REDACTED_PHONE]');
  });

  it('does not falsely redact plain telecom prose mentioning OTP delays', () => {
    const prose = 'OTP delivery was delayed during network outage in the morning.';
    expect(scanSensitiveText(prose).hasSensitiveData).toBe(false);
    expect(sanitizeForWorkbenchLog(prose)).toBe(prose);
  });

  it('sanitizes HTTPS source URLs and blocks unsafe schemes', () => {
    expect(sanitizeSourceUrl('https://www.trai.gov.in/faqcategory/complaint?sid=abc#top')).toEqual({
      valid: true,
      url: 'https://www.trai.gov.in/faqcategory/complaint',
      displayUrl: 'https://www.trai.gov.in/faqcategory/complaint?sid=abc#top',
      reason: '',
    });
    expect(sanitizeSourceUrl('http://trai.gov.in').valid).toBe(false);
    expect(sanitizeSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(sanitizeSourceUrl('data:text/html,hi').valid).toBe(false);
    expect(sanitizeSourceUrl('').valid).toBe(false);
  });

  it('masks docket references to last 4 alphanumeric characters', () => {
    expect(maskDocketRef('SR-2026-AB99cd')).toBe('99CD');
    expect(maskDocketRef('  ')).toBe('');
  });

  it('neutralizes CSV formula injection and redacts PII inside CSV cells', () => {
    expect(neutralizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(neutralizeCsvCell('+91 9876543210')).toBe('"[REDACTED_PHONE]"');
    expect(neutralizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(neutralizeCsvCell('-100')).toBe('"\'-100"');
  });
});

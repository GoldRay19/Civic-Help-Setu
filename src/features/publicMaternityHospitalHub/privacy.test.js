import { describe, expect, it } from 'vitest';
import {
  detectSensitiveData,
  detectUnsupportedGuarantees,
  isSafeOfficialUrl,
  redactSensitiveData,
  sanitizeTelHref,
} from './privacy.js';

describe('isSafeOfficialUrl', () => {
  it('allows allowlisted HTTPS official portals and their subdomains', () => {
    expect(isSafeOfficialUrl('https://ors.gov.in/')).toBe(true);
    expect(isSafeOfficialUrl('https://www.mohfw.gov.in/')).toBe(true);
    expect(isSafeOfficialUrl('https://www.myscheme.gov.in/schemes/jssk')).toBe(true);
    expect(isSafeOfficialUrl('https://facility.abdm.gov.in/')).toBe(true);
    expect(isSafeOfficialUrl('https://qps.nhsrcindia.org/laqshya')).toBe(true);
  });

  it('blocks http, javascript, data, credentialed, lookalike, and unknown URLs', () => {
    expect(isSafeOfficialUrl('http://ors.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@ors.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://ors.gov.in.evil.example/')).toBe(false);
    expect(isSafeOfficialUrl('https://evil-mohfw.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://example.com/maternity')).toBe(false);
    expect(isSafeOfficialUrl('')).toBe(false);
    expect(isSafeOfficialUrl(null)).toBe(false);
  });
});

describe('sanitizeTelHref', () => {
  it('accepts valid helpline numbers and strips formatting characters', () => {
    expect(sanitizeTelHref('112')).toBe('tel:112');
    expect(sanitizeTelHref('108')).toBe('tel:108');
    expect(sanitizeTelHref('+91 1800-180-1104')).toBe('tel:+9118001801104');
  });

  it('rejects non-phone or unsafe strings', () => {
    expect(sanitizeTelHref('javascript:alert(1)')).toBe('');
    expect(sanitizeTelHref('12')).toBe('');
    expect(sanitizeTelHref('')).toBe('');
    expect(sanitizeTelHref(null)).toBe('');
  });
});

describe('sensitive data detection and redaction', () => {
  it('detects ABHA, Aadhaar, PAN, mobile, email, health IDs, and OTP/passwords', () => {
    expect(detectSensitiveData('ABHA 12-3456-7890-1234')).toContain(
      'ABHA-like 14-digit health ID',
    );
    expect(detectSensitiveData('Aadhaar 1234 5678 9012')).toContain(
      'Aadhaar-like 12-digit number',
    );
    expect(detectSensitiveData('PAN ABCDE1234F')).toContain('PAN identifier');
    expect(detectSensitiveData('Call me at +91 9876543210')).toContain(
      'Indian mobile number',
    );
    expect(detectSensitiveData('mail patient@example.test')).toContain('Email address');
    expect(detectSensitiveData('UHID: HOSP12345')).toContain(
      'Hospital / patient record identifier (UHID / MRN / RCH / IP No)',
    );
    expect(detectSensitiveData('RCH ID 99887766')).toContain(
      'Hospital / patient record identifier (UHID / MRN / RCH / IP No)',
    );
    expect(detectSensitiveData('OTP is 458912')).toContain(
      'OTP / password / credential token',
    );
  });

  it('does not trigger false positives on plain notes, ISO dates, or short helplines', () => {
    const clean =
      'Checked District Hospital notice dated 2026-12-30. Dial 112, 108, 102, or 104 if needed.';
    expect(detectSensitiveData(clean)).toEqual([]);
  });

  it('redacts sensitive tokens without exposing raw values', () => {
    const raw =
      'ABHA 12-3456-7890-1234 mobile 9876543210 email test@example.test UHID: AB991234';
    const scrubbed = redactSensitiveData(raw);
    expect(scrubbed).not.toContain('12-3456-7890-1234');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('test@example.test');
    expect(scrubbed).not.toContain('AB991234');
    expect(scrubbed).toContain('[REDACTED-ABHA]');
    expect(scrubbed).toContain('[REDACTED-PHONE]');
    expect(scrubbed).toContain('[REDACTED-EMAIL]');
    expect(scrubbed).toContain('[REDACTED-HEALTH-ID]');
  });
});

describe('detectUnsupportedGuarantees', () => {
  it('flags unsupported bed/slot/booking/universal-availability guarantees', () => {
    expect(detectUnsupportedGuarantees('This guarantees a maternity bed tomorrow.')).toHaveLength(1);
    expect(detectUnsupportedGuarantees('Civic Help Setu books your OPD slot.')).toHaveLength(1);
    expect(
      detectUnsupportedGuarantees('Every PHC always has 24/7 blood and C-section.'),
    ).toHaveLength(1);
    expect(
      detectUnsupportedGuarantees('Confirm current OPD hours directly with the hospital desk.'),
    ).toEqual([]);
  });
});

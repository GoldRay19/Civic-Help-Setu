import { describe, expect, it } from 'vitest';
import {
  checkDisallowedAttachmentName,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeForStorage,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

describe('mineRehabEntitlementNavigator privacy helpers (#6211)', () => {
  it('detects sensitive identity numbers, contact details, bank details, and credentials', () => {
    const sample =
      'Call 9876543210 or email user@example.org Aadhaar 1234 5678 9012 PAN ABCDE1234F otp=998877 a/c 123456789012 IFSC SBIN0001234';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['phone', 'email', 'aadhaar', 'pan', 'credential', 'bank_account', 'ifsc']),
    );
  });

  it('does not flag plain public notice references', () => {
    expect(scanSensitiveInput('Notice DEMO/RR/KN/2024/V2 Section 4.1(b) p.22')).toEqual({
      blocked: false,
      categories: [],
    });
  });

  it('deterministically redacts PII and counts redactions', () => {
    const result = redactSensitiveText(
      'Ration card MH-1234567 and Aadhaar 1234-5678-9012 and upi raj@okaxis',
    );
    expect(result.redactionCount).toBeGreaterThanOrEqual(3);
    expect(result.text).not.toContain('1234-5678-9012');
    expect(result.text).not.toContain('raj@okaxis');
    expect(result.text).toContain('XXXX-XXXX-9012');
    expect(result.text).toContain('[REDACTED-RATION-CARD]');
    expect(result.text).toContain('[REDACTED-UPI]');
  });

  it('masks acknowledgement and notice references safely', () => {
    expect(maskReferenceCode('RR/NOTICE/2026/1045')).toBe('RR/…/***45');
    expect(maskReferenceCode('ABCDE99')).toBe('AB***99');
    expect(maskReferenceCode('')).toBe('REF-UNSPECIFIED');
  });

  it('validates official HTTPS .gov.in/.nic.in URLs strictly', () => {
    expect(validateOfficialUrl('https://dolr.gov.in/')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
      status: 'verified_official_domain',
    });
    expect(validateOfficialUrl('https://portal.nic.in/doc')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
      status: 'verified_official_domain',
    });
    expect(validateOfficialUrl('http://dolr.gov.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(validateOfficialUrl('https://example.com/fake.pdf')).toMatchObject({
      valid: false,
      isOfficialDomain: false,
      status: 'non_official_domain',
    });
    expect(validateOfficialUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(validateOfficialUrl('https://user:pass@dolr.gov.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(validateOfficialUrl('')).toMatchObject({
      valid: false,
      status: 'missing',
    });
  });

  it('sanitizes nested objects for local storage', () => {
    const safe = sanitizeForStorage({
      note: 'Reach me at 9876543210',
      aadhaar: '1234 5678 9012',
      caseFile: 'secret',
      nested: [{ email: 'a@b.com', ok: 'public' }],
    });
    expect(safe.aadhaar).toBe('[REDACTED-FIELD]');
    expect(safe.caseFile).toBe('[REDACTED-FIELD]');
    expect(safe.note).not.toContain('9876543210');
    expect(safe.nested[0].email).toBe('[REDACTED-FIELD]');
    expect(safe.nested[0].ok).toBe('public');
  });

  it('blocks identity-document and case-file filenames', () => {
    expect(checkDisallowedAttachmentName('aadhaar_scan.pdf').allowed).toBe(false);
    expect(checkDisallowedAttachmentName('bank_passbook_page1.jpg').allowed).toBe(false);
    expect(checkDisallowedAttachmentName('my_case_file.docx').allowed).toBe(false);
    expect(checkDisallowedAttachmentName('public_notice_phase2.pdf').allowed).toBe(true);
  });
});

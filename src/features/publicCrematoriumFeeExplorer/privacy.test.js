import { describe, expect, it } from 'vitest';
import { FACILITY_CATALOG, OFFICIAL_SOURCES } from './catalog.js';
import {
  containsSensitiveData,
  findDisallowedUploadKeys,
  maskUserReference,
  redactSensitiveInput,
  sanitizeCsvCell,
  sanitizeExportUrl,
  sanitizeRecordForStorage,
} from './privacy.js';

describe('privacy & sanitization helpers', () => {
  it('redacts personal identifiers, references, financial IDs, and labeled names', () => {
    const sample =
      'Call +91 98765 43210 or mail citizen@example.org. Aadhaar 1234 5678 9012, PAN ABCDE1234F, UPI user@okaxis, IFSC SBIN0001234, Slip no: SLIP-998877, Deceased: Shri Ramesh Kumar, Token: CREM-2026-4455, OTP: 482910.';
    const result = redactSensitiveInput(sample);
    expect(result.wasRedacted).toBe(true);
    expect(result.text).not.toContain('98765 43210');
    expect(result.text).not.toContain('citizen@example.org');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('user@okaxis');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('SLIP-998877');
    expect(result.text).not.toContain('Ramesh Kumar');
    expect(result.text).not.toContain('CREM-2026-4455');
    expect(result.text).not.toContain('482910');
  });

  it('strips HTML tags and script blocks cleanly', () => {
    const cleaned = redactSensitiveInput('<script>alert(1)</script>Public gate fee board missing.');
    expect(cleaned.text).toBe('Public gate fee board missing.');
  });

  it('masks user-supplied reference IDs and fully redacts sensitive IDs', () => {
    expect(maskUserReference('')).toEqual({ maskedRef: '', supplied: false, wasMasked: false });
    expect(maskUserReference('RCPT-2026-8842')).toEqual({
      maskedRef: '••••42',
      supplied: true,
      wasMasked: true,
    });
    expect(maskUserReference('1234 5678 9012').maskedRef).toBe('[REDACTED_SENSITIVE_REF]');
    expect(maskUserReference('test@example.org').maskedRef).toBe('[REDACTED_SENSITIVE_REF]');
  });

  it('detects and strips disallowed upload/attachment keys recursively', () => {
    const dirty = {
      facilityName: 'Ward Gate',
      deathCertificate: 'secret.pdf',
      nested: { photo: 'blob://img', note: 'Phone 9876543210' },
    };
    expect(findDisallowedUploadKeys(dirty)).toEqual(
      expect.arrayContaining(['deathCertificate', 'photo']),
    );
    const clean = sanitizeRecordForStorage(dirty);
    expect(clean.deathCertificate).toBeUndefined();
    expect(clean.nested.photo).toBeUndefined();
    expect(clean.nested.note).not.toContain('9876543210');
  });

  it('neutralizes CSV formula injection and strips query strings from exported URLs', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(sanitizeExportUrl('https://mcdonline.nic.in/portal/cremationDetails?token=secret#top')).toBe(
      'https://mcdonline.nic.in/portal/cremationDetails',
    );
    expect(sanitizeExportUrl('javascript:alert(1)')).toBe('');
  });

  it('confirms bundled catalog and sample data contain zero real personal information', () => {
    const serialized = JSON.stringify({ FACILITY_CATALOG, OFFICIAL_SOURCES });
    expect(containsSensitiveData(serialized)).toBe(false);
    expect(findDisallowedUploadKeys(FACILITY_CATALOG)).toEqual([]);
    expect(findDisallowedUploadKeys(OFFICIAL_SOURCES)).toEqual([]);
  });
});

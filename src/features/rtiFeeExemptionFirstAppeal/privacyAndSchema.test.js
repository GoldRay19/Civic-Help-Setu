import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  escapeCsvCell,
  findSensitiveDataCategories,
  hasDisallowedUpload,
  isOfficialGovUrl,
  redactDraftObject,
  redactGuideText,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAdminSourceUpdate,
  validateSourceRecord,
  validateTrackingInput,
} from './schema.js';

describe('privacy guards', () => {
  it('enforces official HTTPS .gov.in / .nic.in domains only', () => {
    expect(isOfficialGovUrl('https://rtionline.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://rtionline.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://rtionline.gov.in.evil.com/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('redacts Aadhaar, PAN, phone, email, OTP, UPI, IFSC, BPL refs, RTI refs, and HTML', () => {
    const sample =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123 PAN ABCDE1234F phone 9876543210 email a@b.co OTP 456789 UPI test@ybl IFSC SBIN0001234 BPL card: BPL/2026/9988 RTI/DOPT/R/2026/12345 Appellant: Ravi Kumar';
    const redacted = redactGuideText(sample);
    expect(redacted).not.toContain('<script>');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('456789');
    expect(redacted).not.toContain('test@ybl');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('BPL/2026/9988');
    expect(redacted).not.toContain('RTI/DOPT/R/2026/12345');
    expect(redacted).not.toContain('Ravi Kumar');
  });

  it('detects sensitive categories without echoing raw values', () => {
    const cats = findSensitiveDataCategories('call 9876543210 or mail foo@bar.in');
    expect(cats).toContain('phone');
    expect(cats).toContain('email');
  });

  it('blocks disallowed upload keys and base64 strings', () => {
    expect(hasDisallowedUpload({ bplCardFile: 'abc' })).toBe(true);
    expect(hasDisallowedUpload({ nested: { dataUrl: 'data:application/pdf;base64,AAAA' } })).toBe(true);
    expect(hasDisallowedUpload({ notes: 'plain text' })).toBe(false);

    const stripped = redactDraftObject({
      notes: 'safe note',
      idProof: 'secret-file',
      bplCardFile: 'secret-bpl',
    });
    expect(stripped).toEqual({ notes: 'safe note' });
  });

  it('escapes spreadsheet formula injection characters in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(escapeCsvCell('@evil')).toBe(`"'@evil"`);
    expect(escapeCsvCell('plain "text"')).toBe('"plain ""text"""');
  });
});

describe('schema validation and catalog integrity', () => {
  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2004-12-31')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('ensures every catalog source record passes strict schema validation', () => {
    for (const src of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects uploads and bad dates in tracking validation', () => {
    const res = validateTrackingInput({
      filingDate: '2026-12-31',
      responseDate: '2026-12-01',
      receiptFile: 'blocked',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects invalid admin updates', () => {
    const res = validateAdminSourceUpdate({
      sourceId: '',
      action: 'update_url',
      reviewDate: 'bad-date',
      proposedUrl: 'https://not-gov.org/',
      note: 'short',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });
});

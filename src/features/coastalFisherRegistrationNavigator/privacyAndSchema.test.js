import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  escapeCsvCell,
  getSafeSourceHref,
  getSafeTelHref,
  maskReferenceCode,
  redactSensitiveText,
} from './privacy.js';
import {
  isAllowedOfficialUrl,
  isStrictIsoDate,
  validateCaseDraft,
  validateCorrectionReport,
  validateOfficialSource,
} from './schema.js';

describe('schema validation', () => {
  it('validates every official source catalog entry against strict allowlist and schema', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const entry of OFFICIAL_SOURCES) {
      const result = validateOfficialSource(entry);
      expect(result.valid, `${entry.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('accepts valid ISO calendar dates and rejects rollover/malformed dates', () => {
    expect(isStrictIsoDate('2026-12-29')).toBe(true);
    expect(isStrictIsoDate('2024-02-29')).toBe(true);
    expect(isStrictIsoDate('2026-02-29')).toBe(false);
    expect(isStrictIsoDate('2026-02-30')).toBe(false);
    expect(isStrictIsoDate('2026-13-01')).toBe(false);
    expect(isStrictIsoDate('29-12-2026')).toBe(false);
    expect(isStrictIsoDate(null)).toBe(false);
  });

  it('enforces HTTPS official domain allowlist', () => {
    expect(isAllowedOfficialUrl('https://dof.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('http://dof.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://dof.gov.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('https://example.nic.in/', { requireAllowlist: false })).toBe(true);
    expect(isAllowedOfficialUrl('https://example.nic.in/', { requireAllowlist: true })).toBe(false);
  });

  it('rejects invalid case drafts and accepts valid non-personal drafts', () => {
    const validStateIds = STATE_PROFILES.map((s) => s.id);
    const invalid = validateCaseDraft(
      {
        stateId: 'not_a_state',
        district: '<script>alert(1)</script>',
        trackId: 'bad_track',
        vesselClass: 'bad_class',
        checkedDate: '2026-02-30',
        referenceCode: '12',
        note: '',
      },
      validStateIds
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.stateId).toBeTruthy();
    expect(invalid.errors.district).toBeTruthy();
    expect(invalid.errors.trackId).toBeTruthy();
    expect(invalid.errors.vesselClass).toBeTruthy();
    expect(invalid.errors.checkedDate).toBeTruthy();
    expect(invalid.errors.referenceCode).toBeTruthy();

    const valid = validateCaseDraft(
      {
        stateId: 'maharashtra',
        district: 'Ratnagiri',
        trackId: 'welfare_schemes',
        vesselClass: 'traditional_non_motorized',
        checkedDate: '2026-12-29',
        referenceCode: 'ACK-2026-7788',
        note: 'Asked district office for current ban-relief circular date.',
      },
      validStateIds
    );
    expect(valid.valid).toBe(true);
  });

  it('validates correction reports including evidence URL and description length', () => {
    const sourceIds = OFFICIAL_SOURCES.map((s) => s.id);
    const invalid = validateCorrectionReport(
      {
        sourceId: 'missing-id',
        issueType: 'broken_link',
        evidenceUrl: 'https://random-blog.example/post',
        description: 'Too short',
      },
      sourceIds
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.sourceId).toBeTruthy();
    expect(invalid.errors.evidenceUrl).toBeTruthy();
    expect(invalid.errors.description).toBeTruthy();

    const valid = validateCorrectionReport(
      {
        sourceId: 'dof-central',
        issueType: 'outdated_rule',
        evidenceUrl: 'https://dof.gov.in/',
        description: 'Uniform ban circular updated with a new notification number.',
      },
      sourceIds
    );
    expect(valid.valid).toBe(true);
  });
});

describe('privacy & sanitization helpers', () => {
  it('redacts vessel IDs, NFDP IDs, bank/IFSC/UPI, OTP, card, DMS GPS and personal names', () => {
    const sample = [
      'Vessel IND-MH-01-MM-1234',
      'NFDP 1234567890',
      'Applicant Rajesh Sharma',
      'OTP 482910',
      'A/C no 123456789012',
      'IFSC SBIN0001234',
      'UPI fisher@oksbi',
      'Card 4111 1111 1111 1111',
      '16°59\'12"N, 73°18\'24"E',
      'email test@example.com',
    ].join(' | ');

    const result = redactSensitiveText(sample, { max: 600 });
    expect(result.wasRedacted).toBe(true);
    expect(result.text).not.toContain('IND-MH-01-MM-1234');
    expect(result.text).not.toContain('1234567890');
    expect(result.text).not.toContain('Rajesh Sharma');
    expect(result.text).not.toContain('482910');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('fisher@oksbi');
    expect(result.text).not.toContain('4111 1111 1111 1111');
    expect(result.text).not.toContain('test@example.com');
    expect(result.findings.length).toBeGreaterThanOrEqual(5);
  });

  it('masks reference codes keeping only last 4 chars', () => {
    expect(maskReferenceCode('ACK-2026-9876').masked).toBe('*********9876');
    expect(maskReferenceCode('1234').masked).toBe('****');
    expect(maskReferenceCode('').present).toBe(false);
  });

  it('neutralizes CSV spreadsheet formulas (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-100')).toBe('"\'-100"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('allows only safe https and tel links', () => {
    expect(getSafeSourceHref('https://dof.gov.in/')).toBe('https://dof.gov.in/');
    expect(getSafeSourceHref('javascript:alert(1)')).toBe('');
    expect(getSafeTelHref('1554')).toBe('tel:1554');
    expect(getSafeTelHref('javascript:112')).toBe('');
  });
});

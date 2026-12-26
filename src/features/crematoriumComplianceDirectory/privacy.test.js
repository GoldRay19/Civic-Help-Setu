import { describe, expect, it } from 'vitest';
import {
  detectAccusatoryLanguage,
  detectPersonalOrBereavementData,
  escapeCsvCell,
  redactSensitiveText,
  stripProhibitedKeys,
} from './privacy.js';

describe('privacy and bereavement-data safeguards', () => {
  it('detects common PII tokens including phone, email, Aadhaar, PAN, and vehicle plates', () => {
    const result = detectPersonalOrBereavementData(
      'Reach 9876543210 or family@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, van MH-12-AB-1234'
    );
    expect(result.hasIssues).toBe(true);
    const ids = result.flags.map((f) => f.id);
    expect(ids).toContain('phone');
    expect(ids).toContain('email');
    expect(ids).toContain('aadhaar');
    expect(ids).toContain('pan');
    expect(ids).toContain('vehicle');
  });

  it('detects personal details about deceased persons or families', () => {
    const result = detectPersonalOrBereavementData(
      'Death certificate no 4421, deceased person Late Mr. Example, next of kin arrived'
    );
    expect(result.hasIssues).toBe(true);
    const ids = result.flags.map((f) => f.id);
    expect(ids).toContain('deceased_identity');
    expect(ids).toContain('death_certificate');
    expect(ids).toContain('family_details');
  });

  it('redacts sensitive tokens in free text', () => {
    const cleaned = redactSensitiveText(
      'Call +91-9876543210 or mail person@example.org id 1234-5678-9012'
    );
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('person@example.org');
    expect(cleaned).not.toContain('1234-5678-9012');
    expect(cleaned).toContain('[REDACTED_PHONE]');
    expect(cleaned).toContain('[REDACTED_EMAIL]');
    expect(cleaned).toContain('[REDACTED_ID]');
  });

  it('flags accusatory legal terms and suggests neutral phrasing', () => {
    const findings = detectAccusatoryLanguage('This illegal facility is a violator.');
    expect(findings.map((f) => f.term)).toEqual(expect.arrayContaining(['illegal', 'violator']));
    expect(detectAccusatoryLanguage('PDF link returned 404 on date checked.')).toEqual([]);
  });

  it('recursively strips prohibited personal and bereavement keys', () => {
    const cleaned = stripProhibitedKeys({
      facilityName: 'Public Site',
      deceasedName: 'Hidden',
      familyName: 'Hidden',
      nested: {
        ok: true,
        deathCertificateNumber: '123',
        phone: '9999999999',
      },
      list: [{ nextOfKin: 'Hidden', note: 'Keep' }],
    });
    expect(cleaned).toEqual({
      facilityName: 'Public Site',
      nested: { ok: true },
      list: [{ note: 'Keep' }],
    });
  });

  it('prevents CSV formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('+cmd|calc')).toBe(`"'+cmd|calc"`);
    expect(escapeCsvCell('@evil')).toBe(`"'@evil"`);
    expect(escapeCsvCell('  -1+1')).toBe(`"'  -1+1"`);
    expect(escapeCsvCell('quoted "text"')).toBe(`"quoted ""text"""`);
  });
});

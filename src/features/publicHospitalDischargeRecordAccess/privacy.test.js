import { describe, expect, it } from 'vitest';
import {
  detectProhibitedPayloads,
  inspectReferencePrivacy,
  isVerifiedOfficialUrl,
  redactDraftForStorage,
  redactSummaryForExport,
  redactText,
  sanitizeCsvCell,
  validateReferenceAlias,
} from './privacy.js';

describe('isVerifiedOfficialUrl', () => {
  it('accepts HTTPS .gov.in, .nic.in, and allowlisted statutory health hosts', () => {
    expect(isVerifiedOfficialUrl('https://mohfw.gov.in')).toBe(true);
    expect(isVerifiedOfficialUrl('https://ehospital.nic.in/path')).toBe(true);
    expect(isVerifiedOfficialUrl('https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://aiims.edu')).toBe(true);
  });

  it('rejects HTTP, lookalike domains, userinfo, and control characters', () => {
    expect(isVerifiedOfficialUrl('http://mohfw.gov.in')).toBe(false);
    expect(isVerifiedOfficialUrl('https://mohfw.gov.in.evil.example')).toBe(false);
    expect(isVerifiedOfficialUrl('https://user:pass@mohfw.gov.in')).toBe(false);
    expect(isVerifiedOfficialUrl('https://mohfw.gov.in/\u0000bad')).toBe(false);
    expect(isVerifiedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isVerifiedOfficialUrl('')).toBe(false);
  });
});

describe('detectProhibitedPayloads', () => {
  it('allows harmless administrative drafts', () => {
    expect(
      detectProhibitedPayloads({ referenceAlias: 'WARD-B', localNote: 'Missing page 2' }).allowed,
    ).toBe(true);
  });

  it('blocks file blobs, clinical keys, base64 URIs, and credentials', () => {
    const res = detectProhibitedPayloads({
      nested: {
        medicalFile: 'scan.pdf',
        diagnosis: 'synthetic-test-value',
        note: 'password=secret123',
        blob: 'data:image/png;base64,iVBORw0KGgo=',
      },
    });
    expect(res.allowed).toBe(false);
    expect(res.violations.length).toBeGreaterThanOrEqual(4);
  });
});

describe('inspectReferencePrivacy and redaction', () => {
  it('detects and masks PII, UHID/MRN, ABHA/Aadhaar, credentials, names, and clinical cues', () => {
    const sample =
      'Patient Name: Demo Person s/o Demo Parent, email demo@example.invalid, phone 9876543210, Aadhaar 1234 5678 9012, ABHA 12-3456-7890-1234, PAN ABCDE1234F, UHID: HOSP-99881, otp=123456, diagnosed with fever';
    const inspection = inspectReferencePrivacy(sample);
    expect(inspection.hasSensitiveIdentifiers).toBe(true);
    expect(inspection.hasCredentials).toBe(true);
    expect(inspection.hasClinicalContent).toBe(true);
    expect(inspection.hasNamesOrFamilyDetails).toBe(true);

    const scrubbed = redactText(sample);
    expect(scrubbed).not.toContain('demo@example.invalid');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('1234 5678 9012');
    expect(scrubbed).not.toContain('12-3456-7890-1234');
    expect(scrubbed).not.toContain('ABCDE1234F');
    expect(scrubbed).not.toContain('HOSP-99881');
    expect(scrubbed).not.toContain('123456');
    expect(scrubbed).not.toContain('diagnosed with');
    expect(scrubbed).toContain('[REDACTED-CREDENTIAL]');
    expect(scrubbed).toContain('[REDACTED-CLINICAL-NOTE]');
  });

  it('rejects clinical content and credentials in reminder alias', () => {
    expect(validateReferenceAlias('WARD-C-DEC').valid).toBe(true);
    expect(validateReferenceAlias('diagnosis: cough').valid).toBe(false);
    expect(validateReferenceAlias('otp=9999').valid).toBe(false);
    expect(validateReferenceAlias('x'.repeat(55)).valid).toBe(false);
  });

  it('always flags non-submission and non-clinical flags on saved drafts and exports', () => {
    const stored = redactDraftForStorage({
      referenceAlias: 'UHID: 123456',
      facilityLabel: 'Sample Hospital 9876543210',
      localNote: 'Prescribed metformin 500mg',
    });
    expect(stored.containsClinicalRecords).toBe(false);
    expect(stored.submittedToGovernment).toBe(false);
    expect(stored.verifiedOfficial).toBe(false);
    expect(stored.referenceAlias).toContain('[REDACTED-RECORD-ID]');

    const exported = redactSummaryForExport({
      referenceAlias: 'WARD-1',
      localNote: 'Dr. Demo Name said check counter',
    });
    expect(exported.referenceAlias).toBe('[LOCAL-REF-REDACTED]');
    expect(exported.localNote).not.toContain('Demo Name');
  });
});

describe('sanitizeCsvCell', () => {
  it('neutralizes formula injection prefixes including leading whitespace', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe(`"'=CMD|calc"`);
    expect(sanitizeCsvCell('  +1+2')).toBe(`"'  +1+2"`);
    expect(sanitizeCsvCell('-10')).toBe(`"'-10"`);
    expect(sanitizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(sanitizeCsvCell('normal "text"')).toBe(`"normal ""text"""`);
  });
});

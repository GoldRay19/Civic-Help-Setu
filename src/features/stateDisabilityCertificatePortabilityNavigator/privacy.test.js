import { describe, expect, it } from 'vitest';
import {
  detectSensitiveContent,
  isSafeMaskedReference,
  maskReferenceAlias,
  redactDraftForPersistence,
  redactForLogs,
  redactSensitiveContent,
  sanitizeCsvCell,
  validateOfficialUrl,
} from './privacy.js';
import { createEmptyDraft } from './schemas.js';

describe('privacy & security guards', () => {
  it('detects and redacts Aadhaar, PAN, full UDID, phone, email, IFSC, UPI, OTP, and bank cards', () => {
    const samples = [
      ['1234 5678 9012', 'aadhaar'],
      ['ABCDE1234F', 'pan'],
      ['MH1234567890123456', 'full_udid'],
      ['citizen@example.org', 'email'],
      ['+91 98765 43210', 'phone'],
      ['SBIN0001234', 'ifsc'],
      ['user.name@okaxis', 'upi'],
      ['4111 1111 1111 1111', 'bank_card'],
      ['OTP: 482910', 'secret_credential'],
    ];
    for (const [value, expectedCode] of samples) {
      const result = redactSensitiveContent(value);
      expect(result.redacted, value).toBe(true);
      expect(result.findings.some((f) => f.code === expectedCode), `${value} -> ${expectedCode}`).toBe(true);
      expect(result.sanitized).not.toContain(value);
    }
  });

  it('detects and redacts sensitive clinical/medical text and ICD codes', () => {
    const medicalText = 'ICD F84.0 diagnosed with condition; MRI report attached; disability percentage: 60%';
    const result = redactSensitiveContent(medicalText);
    expect(result.redacted).toBe(true);
    expect(result.findings.map((f) => f.code)).toContain('icd_code');
    expect(result.findings.map((f) => f.code)).toContain('medical_record');
    expect(result.sanitized).toContain('[REDACTED:icd_code]');
    expect(result.sanitized).toContain('[REDACTED:medical_record]');
  });

  it('preserves safe masked local references while masking sensitive IDs', () => {
    expect(maskReferenceAlias('local-ref:visit-01')).toBe('local-ref:visit-01');
    expect(maskReferenceAlias('SAMPLE-MH-REN-101')).toBe('SAMPLE-MH-REN-101');
    expect(maskReferenceAlias('MH1234567890123456')).toBe('****3456');
    expect(isSafeMaskedReference('local-ref:cmo-desk-2')).toBe(true);
    expect(isSafeMaskedReference('1234 5678 9012')).toBe(false);
    expect(detectSensitiveContent('Collected stamped slip at counter').hasSensitive).toBe(false);
  });

  it('blocks non-HTTPS and malformed URLs and classifies official domains', () => {
    expect(validateOfficialUrl('https://www.swavlambancard.gov.in/')).toMatchObject({
      safe: true,
      official: true,
    });
    expect(validateOfficialUrl('https://ccdisabilities.nic.in/')).toMatchObject({
      safe: true,
      official: true,
    });
    expect(validateOfficialUrl('https://example.com/guide')).toMatchObject({
      safe: true,
      official: false,
    });
    expect(validateOfficialUrl('http://www.swavlambancard.gov.in/').safe).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').safe).toBe(false);
    expect(validateOfficialUrl('not a url').safe).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection payloads', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(sanitizeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(sanitizeCsvCell('-1+1')).toBe('"\'-1+1"');
    expect(sanitizeCsvCell('@alert')).toBe('"\'@alert"');
    expect(sanitizeCsvCell('normal "quoted" text')).toBe('"normal ""quoted"" text"');
  });

  it('redacts full drafts and structured log objects cleanly', () => {
    const draft = {
      ...createEmptyDraft(),
      caseAlias: '1234 5678 9012',
      districtName: 'District call 9876543210',
      diaryEntries: [
        {
          id: 'd1',
          date: '2026-12-29',
          stage: 'ms-2',
          referenceAlias: 'MH1234567890123456',
          note: 'Carried diagnosis: F84.0 note',
        },
      ],
    };
    const { sanitizedDraft, redactions } = redactDraftForPersistence(draft);
    expect(sanitizedDraft.caseAlias).toBe('****9012');
    expect(sanitizedDraft.districtName).toContain('[REDACTED:phone]');
    expect(sanitizedDraft.diaryEntries[0].referenceAlias).toBe('****3456');
    expect(sanitizedDraft.diaryEntries[0].note).toContain('[REDACTED:');
    expect(redactions.length).toBeGreaterThanOrEqual(4);

    const log = redactForLogs({ aadhaar: '123456789012', medicalNotes: 'private', note: 'call 9876543210' });
    expect(log).toEqual({
      aadhaar: '[REDACTED]',
      medicalNotes: '[REDACTED]',
      note: 'call [REDACTED:phone]',
    });
  });
});

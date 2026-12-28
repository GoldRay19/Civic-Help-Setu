import { describe, expect, it, beforeEach } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceCode,
  redactSensitiveText,
} from './privacy.js';
import {
  isAllowedOfficialUrl,
  isValidIsoDate,
  validateCaseDraft,
  validateCorrectionReport,
  validateOfficialSource,
} from './schema.js';
import {
  STORAGE_KEY,
  clearAllGuideData,
  loadGuideState,
  saveCaseLog,
  saveCorrectionDraft,
} from './storage.js';

describe('schema & official source integrity', () => {
  it('validates every official source in catalog against strict provenance and allowlist rules', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateOfficialSource(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects insecure, spoofed, credentialed, or non-allowlisted URLs', () => {
    expect(isAllowedOfficialUrl('https://parivesh.nic.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://czmp.ncscm.res.in/')).toBe(true);
    expect(isAllowedOfficialUrl('http://parivesh.nic.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://parivesh.nic.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@parivesh.nic.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://parivesh.nic.in:8443/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('https://random-blog.com/crz')).toBe(false);
    expect(isAllowedOfficialUrl('https://parivesh.nic.in/\nfoo')).toBe(false);
  });

  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('validates case drafts and enforces privacy acknowledgement', () => {
    expect(
      validateCaseDraft({
        stateId: 'kerala',
        trackId: 'fisher_grievance',
        localBodyType: 'gram_panchayat',
        checkedDate: '2026-12-28',
        privacyAck: false,
      }).valid
    ).toBe(false);

    expect(
      validateCaseDraft({
        stateId: 'kerala',
        trackId: 'fisher_grievance',
        localBodyType: 'gram_panchayat',
        checkedDate: '2026-12-28',
        privacyAck: true,
      }).valid
    ).toBe(true);
  });

  it('validates correction reports and rejects unofficial evidence URLs', () => {
    const bad = validateCorrectionReport({
      sourceId: 'src-mh-mczma',
      issueType: 'broken_link',
      evidenceUrl: 'https://unofficial.example.com/notice',
      description: 'short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.fieldErrors.description).toBeTruthy();
    expect(bad.fieldErrors.evidenceUrl).toBeTruthy();

    const good = validateCorrectionReport({
      sourceId: 'src-mh-mczma',
      issueType: 'outdated_rule',
      evidenceUrl: 'https://mczma.gov.in/',
      description: 'The updated 2026 circular changes the checklist link.',
    });
    expect(good.valid).toBe(true);
  });
});

describe('privacy redaction, masking, CSV neutralization & storage', () => {
  beforeEach(() => {
    clearAllGuideData();
  });

  it('redacts personal, parcel, vessel, credential, financial, and coordinate data', () => {
    const sample =
      'Complainant Ravi Kumar phone +91 9876543210 email ravi@example.com Aadhaar 2345 6789 0123 PAN ABCDE1234F Survey No. 142/3A vessel IND-MH-01-MM-4567 harbour pass HP-9988 OTP 482913 password=secret123 a/c 123456789012 IFSC SBIN0001234 ravi@oksbi 18.9221, 72.8347';
    const res = redactSensitiveText(sample, { max: 600 });
    expect(res.wasRedacted).toBe(true);
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('ravi@example.com');
    expect(res.text).not.toContain('2345 6789 0123');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('142/3A');
    expect(res.text).not.toContain('IND-MH-01-MM-4567');
    expect(res.text).not.toContain('HP-9988');
    expect(res.text).not.toContain('482913');
    expect(res.text).not.toContain('secret123');
    expect(res.text).not.toContain('123456789012');
    expect(res.text).not.toContain('SBIN0001234');
    expect(res.text).not.toContain('ravi@oksbi');
    expect(res.text).not.toContain('18.9221');
    expect(res.text).not.toContain('Ravi Kumar');
  });

  it('masks DMS coordinates and HTML tags safely', () => {
    const res = redactSensitiveText('<script>alert(1)</script> 19° 04\' 12" N, 72° 52\' 45" E');
    expect(res.text).not.toContain('<script>');
    expect(res.text).not.toContain('19°');
    expect(res.text).toContain('[REDACTED_LOCATION]');
  });

  it('masks reference codes keeping only last 4 characters', () => {
    const masked = maskReferenceCode('CRZ-2026-8842');
    expect(masked.present).toBe(true);
    expect(masked.masked).toMatch(/^\*+8842$/);
    expect(masked.masked).not.toContain('CRZ-2026');
    expect(maskReferenceCode('123').masked).toBe('***');
  });

  it('neutralizes spreadsheet formula injection in CSV export cells', () => {
    expect(escapeCsvCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-2*3')).toBe('"\'-2*3"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('persists only redacted notes and masked references in storage', () => {
    const saved = saveCaseLog({
      stateId: 'maharashtra',
      district: 'Ratnagiri',
      trackId: 'fisher_grievance',
      localBodyType: 'gram_panchayat',
      checkedDate: '2026-12-28',
      referenceCode: 'GRV-MH-2026-7731',
      note: 'Call me on 9876543210 about Survey No. 44/2',
    });
    expect(saved.wasRedacted).toBe(true);
    expect(saved.maskedReference.endsWith('7731')).toBe(true);

    const loaded = loadGuideState();
    expect(loaded.caseLogs).toHaveLength(1);
    expect(loaded.caseLogs[0].redactedNote).not.toContain('9876543210');
    expect(loaded.caseLogs[0].redactedNote).not.toContain('44/2');
    expect(loaded.caseLogs[0].maskedReference).not.toContain('GRV-MH-2026');

    const savedCorr = saveCorrectionDraft({
      sourceId: 'src-mh-mczma',
      issueType: 'broken_link',
      evidenceUrl: 'https://mczma.gov.in/',
      description: 'Broken link reported by phone 9123456789 on circular page.',
    });
    expect(savedCorr.wasRedacted).toBe(true);
    expect(savedCorr.record.description).not.toContain('9123456789');

    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY) || '';
      expect(raw).not.toContain('9876543210');
      expect(raw).not.toContain('GRV-MH-2026');
    }
  });
});

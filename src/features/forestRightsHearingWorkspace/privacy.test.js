import { describe, expect, it } from 'vitest';
import {
  detectSensitiveData,
  escapeCsvCell,
  isSafeOfficialUrl,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeLogRecordForExport,
} from './privacy.js';

describe('forestRightsHearingWorkspace privacy safeguards', () => {
  it('detects personal IDs, contact details, claimant name cues, and sensitive locations', () => {
    const sample =
      'Claimant: Ramesh Kumar, Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9876543210, email user@example.org, GPS 20.1234, 85.4321, Compartment No 42B, near sacred grove.';
    const findings = detectSensitiveData(sample);
    const ids = findings.map((f) => f.id);
    expect(ids).toContain('claimant_name_cue');
    expect(ids).toContain('aadhaar');
    expect(ids).toContain('pan');
    expect(ids).toContain('phone');
    expect(ids).toContain('email');
    expect(ids).toContain('gps');
    expect(ids).toContain('compartment_beat');
    expect(ids).toContain('sacred_location');
  });

  it('redacts sensitive text without keeping raw values', () => {
    const sample = 'Applicant: Sita Devi | 98765 43210 | Beat No 14 | 19.1234, 73.5678 | devrai';
    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('Sita Devi');
    expect(redacted).not.toContain('98765 43210');
    expect(redacted).not.toContain('Beat No 14');
    expect(redacted).not.toContain('19.1234');
    expect(redacted).not.toContain('devrai');
    expect(redacted).toContain('[REDACTED-NAME]');
    expect(redacted).toContain('[REDACTED-PHONE]');
    expect(redacted).toContain('[REDACTED-LOCATION-REF]');
    expect(redacted).toContain('[REDACTED-COORDINATES]');
    expect(redacted).toContain('[REDACTED-SENSITIVE-SITE]');
  });

  it('returns empty findings for clean procedural notes', () => {
    expect(detectSensitiveData('Gram Sabha notice issued; acknowledgement receipt requested.')).toEqual([]);
  });

  it('masks reference codes safely', () => {
    expect(maskReferenceCode('FRA-2026-0142')).toBe('FRA-****-142');
    expect(maskReferenceCode('1234')).toBe('****');
    expect(maskReferenceCode('')).toBe('');
  });

  it('neutralizes spreadsheet formula injection in CSV cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell(' -1+1')).toBe('"\' -1+1"');
    expect(escapeCsvCell('plain "quoted"')).toBe('"plain ""quoted"""');
  });

  it('allows only HTTPS .gov.in and .nic.in URLs', () => {
    expect(isSafeOfficialUrl('https://tribal.nic.in')).toBe(true);
    expect(isSafeOfficialUrl('https://forestrights.tribal.gov.in')).toBe(true);
    expect(isSafeOfficialUrl('https://stsc.odisha.gov.in/path')).toBe(true);
    expect(isSafeOfficialUrl('http://tribal.nic.in')).toBe(false);
    expect(isSafeOfficialUrl('https://example.com')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl(null)).toBe(false);
  });

  it('sanitizes claim log records for export', () => {
    const safe = sanitizeLogRecordForExport({
      id: 'c1',
      pathway: 'CFR',
      stage: 'VERIFICATION',
      jurisdiction: 'odisha',
      referenceCode: 'CFR-2026-0987',
      submissionDate: '2026-10-01',
      hearingDate: '',
      decisionDate: '',
      notes: 'Contact 9988776655 regarding sacred grove',
    });
    expect(safe.maskedReference).toBe('CFR-****-987');
    expect(safe.notes).not.toContain('9988776655');
    expect(safe.notes).not.toContain('sacred grove');
    expect(safe.privacyStatus).toBe('REDACTED_LOCAL_ONLY');
  });
});

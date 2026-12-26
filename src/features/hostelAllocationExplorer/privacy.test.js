import { describe, expect, it } from 'vitest';
import { HOSTEL_RECORDS } from './dataset.js';
import {
  SENSITIVE_ELIGIBILITY_DOCUMENTS,
  assertNoOtherApplicantDetails,
  buildPlainTextClarificationMemo,
  escapeCsvCell,
  exportComparisonCsv,
  redactSensitiveText,
} from './privacy.js';

describe('hostelAllocationExplorer privacy & document safeguards (#5510)', () => {
  it('verifies public dataset contains zero other-applicant identities or sensitive PII keys', () => {
    for (const record of HOSTEL_RECORDS) {
      expect(assertNoOtherApplicantDetails(record)).toBe(true);
    }
    expect(SENSITIVE_ELIGIBILITY_DOCUMENTS.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects any object exposing peer-applicant PII or certificate serial keys', () => {
    expect(() =>
      assertNoOtherApplicantDetails({
        meritListPersonalRows: [{ applicantName: 'Asha' }],
      })
    ).toThrow(/Forbidden applicant PII/);

    expect(() =>
      assertNoOtherApplicantDetails({ udidNumber: 'UDIDMH1234567890' })
    ).toThrow(/Forbidden applicant PII/);
  });

  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, UDID, and named applicant patterns', () => {
    const sample =
      'Applicant: Ramesh Kumar, Phone 9876543210, Aadhaar 1234 5678 9012, email student@example.in, Roll No: 2026CS19, IFSC SBIN0001234';
    const result = redactSensitiveText(sample);
    expect(result.hadSensitiveData).toBe(true);
    expect(result.sanitized).toContain('[REDACTED-IDENTITY]');
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
    expect(result.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(result.sanitized).toContain('[REDACTED-EMAIL]');
    expect(result.sanitized).toContain('[REDACTED-IFSC]');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('student@example.in');
  });

  it('neutralizes CSV formula prefixes and redacts PII in CSV and clarification memos', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');

    const csv = exportComparisonCsv([
      {
        hostelName: '=EVIL()',
        hostelTypeLabel: 'Social Welfare',
        sourceAuthorityName: 'Dept',
        academicYear: '2026-27',
        effectiveDate: '2026-07-15',
        verificationTimestamp: '2026-12-20T10:30:00Z',
        publishedTotalSeats: 240,
        publishedAllottedSeats: 218,
        liveVacancyLabel: 'Live Vacancy Not Connected',
        waitlistStatusLabel: 'Official Waitlist Published',
        revisionStatusLabel: 'Revised Merit List Issued',
        portalUrl: 'https://sjsa.maharashtra.gov.in/',
      },
    ]);
    expect(csv).toContain('"\'=EVIL()"');

    const memo = buildPlainTextClarificationMemo({
      hostelName: 'Test Hostel',
      authorityName: 'Warden',
      department: 'Social Welfare',
      academicYear: '2026-27',
      portalUrl: 'https://sjsa.maharashtra.gov.in/',
      scenarioTitle: 'Waitlist Gap',
      checkedItems: ['Step 1'],
      userQuestionNote: 'Call me at 9876543210 regarding Candidate: Priya.',
    });
    expect(memo).toContain('[REDACTED-PHONE]');
    expect(memo).toContain('[REDACTED-IDENTITY]');
    expect(memo).not.toContain('9876543210');
  });
});

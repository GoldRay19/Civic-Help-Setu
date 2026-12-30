import { describe, expect, it } from 'vitest';
import {
  buildPublicSafeCorrectionReport,
  buildSafePacketText,
  redactSensitiveData,
  scanForSensitiveData,
  validateFreeTextField,
} from './privacy.js';
import { evaluateTransferWorkflow } from './workflowEngine.js';

describe('privacy safeguards & public-safe projection (#6898)', () => {
  it('detects and redacts Aadhaar, phone, email, PAN, IFSC, bank account, OTP, APAAR/PEN, and DOB', () => {
    const sensitiveSamples = [
      ['1234 5678 9012', 'aadhaar_or_12digit'],
      ['9876543210', 'phone'],
      ['parent.example@testmail.org', 'email'],
      ['ABCDE1234F', 'pan'],
      ['SBIN0001234', 'ifsc'],
      ['Account no: 123456789012', 'bank_account'],
      ['OTP: 482910', 'credential_otp'],
      ['APAAR ID 998877665544', 'labelled_student_id'],
      ['PEN: 21098765432', 'labelled_student_id'],
      ['Student name: Rohan Sharma', 'labelled_student_name'],
      ['09876543210', 'phone'],
      ['987-65-43210', 'phone'],
      ['DOB: 14/05/2014', 'dob'],
      ['ABC1234567', 'voter_id'],
    ];

    for (const [sample, expectedType] of sensitiveSamples) {
      const scan = scanForSensitiveData(sample);
      expect(scan.hasBlockingData, `Expected blocking match for "${sample}"`).toBe(true);
      expect(scan.matchTypes).toContain(expectedType);

      const redacted = redactSensitiveData(sample);
      expect(redacted).not.toContain(sample);
      expect(redacted).toContain('[REDACTED:');
    }
  });

  it('does not false-positive on normal civic references or ISO circular dates', () => {
    const safeText =
      'Ask the DEO about RTE Act 2009 Section 5(3) and circular dated 2026-12-10 for Grade 6 admission. The pen is broken at the desk.';
    const scan = scanForSensitiveData(safeText);
    expect(scan.hasBlockingData).toBe(false);
    expect(validateFreeTextField('Note', safeText).valid).toBe(true);
  });

  it('never echoes sensitive values back inside validation error text', () => {
    const secret = '9999 8888 7777';
    const check = validateFreeTextField('Correction summary', `Student Aadhaar ${secret} delayed`);
    expect(check.valid).toBe(false);
    expect(check.error).not.toContain(secret);
    expect(check.error).toContain('sensitive data');
  });

  it('blocks PII and unsafe URLs in correction reports and projects an allowlisted local-only draft', () => {
    const blocked = buildPublicSafeCorrectionReport({
      sourceId: 'state-up-upmsp',
      issueType: 'outdated_circular',
      applicableGeography: 'Lucknow district, Uttar Pradesh',
      summary: 'Please call me at 9876543210 regarding student PEN: 12345678901',
      suggestedReferenceUrl: 'http://insecure.gov.in/notice',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errors.summary).toBeTruthy();
    expect(blocked.errors.summary).not.toContain('9876543210');
    expect(blocked.errors.suggestedReferenceUrl).toBeTruthy();

    const nonGovUrl = buildPublicSafeCorrectionReport({
      issueType: 'broken_official_link',
      applicableGeography: 'Pune, Maharashtra',
      summary: 'Department circular moved to a new page.',
      suggestedReferenceUrl: 'https://random-blog.example.com/post',
    });
    expect(nonGovUrl.ok).toBe(false);
    expect(nonGovUrl.errors.suggestedReferenceUrl).toContain('.gov.in');
    expect(nonGovUrl.errors.suggestedReferenceUrl).toContain('.ac.in');

    const safe = buildPublicSafeCorrectionReport(
      {
        sourceId: 'state-up-upmsp',
        issueType: 'outdated_circular',
        applicableGeography: 'Lucknow district, Uttar Pradesh',
        summary: 'Current academic-year transfer notice link needs re-verification.',
        suggestedReferenceUrl: 'https://upmsp.edu.in/',
        sneakyStudentName: 'Should Be Dropped',
        extraField: 'Should Not Leak',
      },
      { id: 'state-up-upmsp', title: 'UPMSP', ruleVersion: 'v2025' },
      { now: '2026-12-30' },
    );
    expect(safe.ok).toBe(true);
    expect(safe.report.visibility).toBe('local_draft_only');
    expect(safe.report.published).toBe(false);
    expect(safe.report).not.toHaveProperty('sneakyStudentName');
    expect(safe.report).not.toHaveProperty('extraField');
  });

  it('redacts accidental sensitive text inside exported preparation packet', () => {
    const result = evaluateTransferWorkflow({
      transferScope: 'inter_state',
      originState: 'Maharashtra',
      destinationState: 'Karnataka',
    });
    const text = buildSafePacketText({
      input: result.input,
      result,
      checkedDocIds: { 'doc-written-tc-request': true },
      generalNote: 'Do not share 9876543210 or parent@example.org publicly.',
      referenceDate: '2026-12-30',
    });
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('parent@example.org');
    expect(text).toContain('[REDACTED:PHONE]');
    expect(text).toContain('[REDACTED:EMAIL]');
    expect(text).toContain('#6918');
    expect(text).toContain('NOT an official application or approval');
  });
});

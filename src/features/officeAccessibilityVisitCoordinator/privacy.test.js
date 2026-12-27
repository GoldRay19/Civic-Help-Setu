import { describe, expect, it } from 'vitest';
import {
  inspectPrivacyAndDiagnosisRisks,
  redactPrivateAndStaffDetails,
  sanitizeOfficialSourceUrl,
} from './privacy.js';

describe('officeAccessibilityVisitCoordinator privacy guards (#5507)', () => {
  it('allows practical barrier descriptions without false positives', () => {
    const note =
      'Need step-free ramp entrance, ground-floor counter, sign-language support, and large-print forms.';
    const risks = inspectPrivacyAndDiagnosisRisks(note);
    expect(risks.hasSensitivePii).toBe(false);
    expect(risks.hasDiagnosisOrMedicalDetail).toBe(false);
    expect(risks.hasIndividualPersonDetail).toBe(false);
    expect(risks.warnings).toEqual([]);
  });

  it('flags and redacts medical diagnoses, UDID numbers, and PII', () => {
    const raw =
      'Diagnosis: paraplegia with 70% disability, UDID No: MH1234567890, phone 9876543210, email user@example.org';
    const risks = inspectPrivacyAndDiagnosisRisks(raw);
    expect(risks.hasSensitivePii).toBe(true);
    expect(risks.hasDiagnosisOrMedicalDetail).toBe(true);
    expect(risks.categories).toContain('phone');
    expect(risks.categories).toContain('email');
    expect(risks.categories).toContain('udid');

    const redacted = redactPrivateAndStaffDetails(raw);
    expect(redacted).not.toContain('paraplegia');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('MH1234567890');
    expect(redacted).toContain('[OMITTED-MEDICAL-DETAIL]');
    expect(redacted).toContain('[REDACTED-PHONE]');
    expect(redacted).toContain('[REDACTED-EMAIL]');
  });

  it('flags and redacts individual staff names and visitor details', () => {
    const raw =
      'Officer Rajesh Sharma at Counter 2 spoke to Visitor Name: Asha Kulkarni regarding ramp access.';
    const risks = inspectPrivacyAndDiagnosisRisks(raw);
    expect(risks.hasIndividualPersonDetail).toBe(true);

    const redacted = redactPrivateAndStaffDetails(raw);
    expect(redacted).not.toContain('Rajesh Sharma');
    expect(redacted).not.toContain('Asha Kulkarni');
    expect(redacted).toContain('[OFFICE DESK / COUNTER]');
    expect(redacted).toContain('[REDACTED-PERSON]');
  });

  it('sanitizes official URLs and rejects javascript/credential URLs', () => {
    expect(sanitizeOfficialSourceUrl('https://depwd.gov.in/schemes?token=abc#top')).toBe(
      'https://depwd.gov.in/schemes',
    );
    expect(sanitizeOfficialSourceUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialSourceUrl('https://user:pass@example.gov.in/path')).toBe('');
  });
});

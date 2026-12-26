import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  canPerformAction,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  isOfficialGovUrl,
  redactSensitiveText,
} from './privacy.js';

describe('stateWelfareRuleAmendmentAnalyzer privacy & security (#5600)', () => {
  it('enforces official HTTPS .gov.in and .nic.in URLs only', () => {
    expect(isOfficialGovUrl('https://sjsa.maharashtra.gov.in/en/scheme-category')).toBe(true);
    expect(isOfficialGovUrl('https://welfare.nic.in/orders/2026')).toBe(true);
    expect(isOfficialGovUrl('http://sjsa.maharashtra.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://example.org/scheme.gov.in')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('redacts Aadhaar, PAN, IFSC, phone, email, benefit IDs, credentials, and honorific names', () => {
    const sample =
      'Smt. Kavita Sharma (9876543210, kavita@example.com) Aadhaar 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 Ration RC-99887766 otp=445566';
    const result = redactSensitiveText(sample);

    expect(result.hadSensitiveContent).toBe(true);
    expect(result.sanitizedText).not.toContain('9876543210');
    expect(result.sanitizedText).not.toContain('kavita@example.com');
    expect(result.sanitizedText).not.toContain('1234 5678 9012');
    expect(result.sanitizedText).not.toContain('ABCDE1234F');
    expect(result.sanitizedText).not.toContain('SBIN0001234');
    expect(result.sanitizedText).not.toContain('RC-99887766');
    expect(result.sanitizedText).not.toContain('445566');
    expect(result.sanitizedText).not.toContain('Kavita Sharma');
  });

  it('detects prohibited sensitive object keys recursively', () => {
    const hits = findForbiddenSensitiveKeys({
      schemeId: 's1',
      applicant: { aadhaarNumber: '123412341234', bankAccount: '1122334455' },
    });
    expect(hits).toEqual(['applicant.aadhaarNumber', 'applicant.bankAccount']);
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(csvSafeCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvSafeCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(csvSafeCell('@HYPERLINK("http://bad")')).toBe('"\'@HYPERLINK(""http://bad"")"');
    expect(csvSafeCell('-1+1')).toBe("'-1+1");
  });

  it('enforces least-privilege editorial role boundaries', () => {
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, PERMISSIONS.READ_PUBLIC)).toBe(true);
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, PERMISSIONS.INGEST_RECORDS)).toBe(false);
    expect(canPerformAction(ROLES.REVIEWER, PERMISSIONS.TRIAGE_REVIEW)).toBe(true);
    expect(canPerformAction(ROLES.REVIEWER, PERMISSIONS.INGEST_RECORDS)).toBe(false);
    expect(canPerformAction(ROLES.EDITOR, PERMISSIONS.INGEST_RECORDS)).toBe(true);
    expect(() => assertPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.VERIFY_AMENDMENT)).toThrow();
  });
});

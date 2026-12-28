import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  buildSafeExportBundle,
  canTransitionReview,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  isOfficialGovernmentUrl,
  normalizeRole,
  redactSensitiveText,
} from './privacy.js';
import { createInitialTraceabilityDataset } from './dataset.js';

describe('privacy: child/staff PII protection, RBAC & safe exports (#5601)', () => {
  it('contains zero child, student, parent, teacher, or staff personal data in the seed dataset', () => {
    const dataset = createInitialTraceabilityDataset();
    expect(findForbiddenSensitiveKeys(dataset)).toEqual([]);
  });

  it('blocks student, teacher, headmaster, and financial PII keys recursively', () => {
    const payload = {
      school: {
        studentName: 'Aarav',
        meta: {
          apaarId: '123456789012',
          teacherName: 'Sunita',
          bankAccount: '9988776655',
        },
      },
    };
    const found = findForbiddenSensitiveKeys(payload);
    expect(found).toContain('school.studentName');
    expect(found).toContain('school.meta.apaarId');
    expect(found).toContain('school.meta.teacherName');
    expect(found).toContain('school.meta.bankAccount');
  });

  it('redacts child/staff names, phones, emails, Aadhaar/APAAR, PAN, IFSC, and strips HTML', () => {
    const raw =
      '<script>alert(1)</script>Student: Aarav Patil, Teacher: Sunita Verma, Headmaster: Mr. Rakesh Kulkarni, phone +91 9876543210, email test@example.org, ID 1234 5678 9012, APAAR-88776655, PAN ABCDE1234F, IFSC SBIN0001234';
    const result = redactSensitiveText(raw);
    expect(result.hadSensitiveContent).toBe(true);
    expect(result.sanitizedText).not.toContain('<script>');
    expect(result.sanitizedText).not.toContain('Aarav Patil');
    expect(result.sanitizedText).not.toContain('Sunita Verma');
    expect(result.sanitizedText).not.toContain('Rakesh Kulkarni');
    expect(result.sanitizedText).not.toContain('9876543210');
    expect(result.sanitizedText).not.toContain('test@example.org');
    expect(result.sanitizedText).not.toContain('1234 5678 9012');
    expect(result.sanitizedText).not.toContain('APAAR-88776655');
    expect(result.sanitizedText).not.toContain('ABCDE1234F');
    expect(result.sanitizedText).not.toContain('SBIN0001234');
  });

  it('enforces official HTTPS .gov.in / .nic.in domains and fails closed for unknown roles', () => {
    expect(isOfficialGovernmentUrl('https://education.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://etender.up.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('http://education.maharashtra.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://unofficial-mirror.example.com/')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);

    expect(normalizeRole('superadmin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(canTransitionReview(ROLES.PUBLIC_VIEWER, 'queued', 'under_review')).toBe(false);
    expect(canTransitionReview(ROLES.REVIEWER, 'queued', 'under_review')).toBe(true);
    expect(canTransitionReview(ROLES.REVIEWER, 'verified_for_update', 'resolved_applied')).toBe(
      false,
    );
    expect(canTransitionReview(ROLES.EDITOR, 'verified_for_update', 'resolved_applied')).toBe(true);
  });

  it('neutralizes spreadsheet formula prefixes in CSV cells and excludes community notes from JSON by default', () => {
    expect(csvSafeCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvSafeCell('+100')).toBe("'+100");
    expect(csvSafeCell('-SUM(A1)')).toBe("'-SUM(A1)");
    expect(csvSafeCell('@alert')).toBe("'@alert");

    const defaultBundle = buildSafeExportBundle({
      officialRecords: [{ id: 'w1', studentName: 'strip-me' }],
      derivedSummary: [{ id: 'd1' }],
      communitySubmissions: [{ id: 'c1', summary: 'Parent note' }],
    });
    expect(defaultBundle.officialRecords[0].studentName).toBeUndefined();
    expect(defaultBundle.communitySubmissions).toBeUndefined();
    expect(() =>
      buildSafeExportBundle({
        includeCommunity: true,
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(new RegExp(PERMISSIONS.EXPORT_COMMUNITY_SUBMISSIONS));
  });
});

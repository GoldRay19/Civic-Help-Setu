import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  canPerformAction,
  csvSafeCell,
  findForbiddenUploadOrSecretKeys,
  isOfficialGovUrl,
  redactSensitiveText,
} from './privacy.js';

describe('stateServiceCharterPortal privacy & RBAC (#5646)', () => {
  it('allows only HTTPS .gov.in and .nic.in official URLs', () => {
    expect(isOfficialGovUrl('https://aaplesarkar.mahaonline.gov.in/en/Home/RTSActs')).toBe(true);
    expect(isOfficialGovUrl('https://sakala.kar.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://sakala.kar.nic.in/')).toBe(false);
    expect(isOfficialGovUrl('https://evil.example.com/fake.gov.in')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@edistrict.up.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://edistrict.up.gov.in/\tbad')).toBe(false);
  });

  it('redacts credentials, emails, phone numbers, Aadhaar, PAN, and honorific names', () => {
    const raw =
      'Contact Shri Rajesh Kumar at rajesh@example.org or 9876543210; Aadhaar 1234 5678 9012, PAN ABCDE1234F, otp=456789';
    const result = redactSensitiveText(raw);

    expect(result.hasSensitiveContent).toBe(true);
    expect(result.text).not.toContain('rajesh@example.org');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('456789');
    expect(result.text).not.toContain('Rajesh Kumar');
    expect(result.text).toContain('[REDACTED-EMAIL]');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('[REDACTED-ID]');
    expect(result.text).toContain('[REDACTED-PAN]');
    expect(result.text).toContain('[REDACTED-CREDENTIAL]');
  });

  it('detects forbidden file upload and credential keys recursively', () => {
    const hits = findForbiddenUploadOrSecretKeys({
      summary: 'ok',
      nested: { fileBase64: 'AAAA', auth_token: 'xyz' },
    });
    expect(hits).toEqual(['nested.fileBase64', 'nested.auth_token']);
    expect(findForbiddenUploadOrSecretKeys({ summary: 'clean metadata' })).toEqual([]);
  });

  it('neutralizes CSV formula-injection characters', () => {
    expect(csvSafeCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(csvSafeCell('+1234')).toBe('"\'+1234"');
    expect(csvSafeCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(csvSafeCell('Normal text')).toBe('"Normal text"');
  });

  it('enforces least-privilege RBAC access boundaries and defaults unknown roles to public_viewer', () => {
    // Public viewer can read/export/submit, never moderate or ingest
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, PERMISSIONS.READ_PUBLIC)).toBe(true);
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, PERMISSIONS.SUBMIT_CORRECTION)).toBe(true);
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, PERMISSIONS.TRIAGE_CORRECTION)).toBe(false);
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, PERMISSIONS.INGEST_BATCH)).toBe(false);
    expect(() => assertPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.PUBLISH_OVERLAY)).toThrow(/Access denied/);

    // Unknown role defaults strictly to least privilege
    expect(canPerformAction('super_hacker', PERMISSIONS.VIEW_QUEUE)).toBe(false);
    expect(canPerformAction(undefined, PERMISSIONS.SUBMIT_CORRECTION)).toBe(true);

    // Reviewer can triage and verify, but cannot publish or ingest
    expect(canPerformAction(ROLES.REVIEWER, PERMISSIONS.TRIAGE_CORRECTION)).toBe(true);
    expect(canPerformAction(ROLES.REVIEWER, PERMISSIONS.VERIFY_CORRECTION)).toBe(true);
    expect(canPerformAction(ROLES.REVIEWER, PERMISSIONS.PUBLISH_OVERLAY)).toBe(false);
    expect(canPerformAction(ROLES.REVIEWER, PERMISSIONS.INGEST_BATCH)).toBe(false);

    // Editor can publish and ingest, but cannot archive
    expect(canPerformAction(ROLES.EDITOR, PERMISSIONS.PUBLISH_OVERLAY)).toBe(true);
    expect(canPerformAction(ROLES.EDITOR, PERMISSIONS.INGEST_BATCH)).toBe(true);
    expect(canPerformAction(ROLES.EDITOR, PERMISSIONS.ARCHIVE_RECORD)).toBe(false);

    // Maintainer has full editorial permissions
    expect(canPerformAction(ROLES.MAINTAINER, PERMISSIONS.ARCHIVE_RECORD)).toBe(true);
  });
});

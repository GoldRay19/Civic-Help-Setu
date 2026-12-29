import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  buildSafeEvidenceBundle,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  hasPermission,
  isOfficialPortalUrl,
  normalizeRole,
  redactSensitiveText,
} from './privacy.js';
import { OUT_OF_SCOPE_NOTICE } from './schemas.js';

describe('privacy & RBAC guards (#5626)', () => {
  it('fails closed to public_viewer for unknown roles and enforces permission boundaries', () => {
    expect(normalizeRole('superadmin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(normalizeRole(null)).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.TRIAGE_REVIEW_ITEM)).toBe(true);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.EXPORT_USER_OBSERVATIONS)).toBe(false);
    expect(hasPermission(ROLES.EDITOR, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(true);
    expect(hasPermission(ROLES.EDITOR, PERMISSIONS.EXPORT_USER_OBSERVATIONS)).toBe(true);
  });

  it('detects nested forbidden PII and out-of-scope keys', () => {
    const keys = findForbiddenSensitiveKeys({
      meta: { reporterName: 'Private', nested: [{ aadhaar: '234567890123', ecologicalRecoveryCertified: true }] },
    });
    expect(keys).toContain('root.meta.reporterName');
    expect(keys).toContain('root.meta.nested[0].aadhaar');
    expect(keys).toContain('root.meta.nested[0].ecologicalRecoveryCertified');
  });

  it('redacts emails, Aadhaar, PAN, IFSC, phone numbers, vehicles, tokens, and labeled personal details', () => {
    const raw =
      'Reporter: Rohan Kulkarni phone 9876543210 email test@example.org aadhaar 2345 6789 0123 PAN ABCDE1234F IFSC HDFC0001234 vehicle KA01AB1234 Bearer secrettoken999 home address: 12 Main Road';
    const res = redactSensitiveText(raw);
    expect(res.redacted).toBe(true);
    expect(res.text).not.toContain('Rohan Kulkarni');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('test@example.org');
    expect(res.text).not.toContain('2345 6789 0123');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('HDFC0001234');
    expect(res.text).not.toContain('KA01AB1234');
    expect(res.text).not.toContain('secrettoken999');
    expect(res.text).not.toContain('12 Main Road');
  });

  it('validates official HTTPS portal URLs only', () => {
    expect(isOfficialPortalUrl('https://bbmp.gov.in/lakes')).toBe(true);
    expect(isOfficialPortalUrl('https://parivesh.nic.in/notice')).toBe(true);
    expect(isOfficialPortalUrl('http://bbmp.gov.in/lakes')).toBe(false);
    expect(isOfficialPortalUrl('https://example.com/fake')).toBe(false);
    expect(isOfficialPortalUrl('javascript:alert(1)')).toBe(false);
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(csvSafeCell('=cmd()')).toBe('"\'=cmd()"');
    expect(csvSafeCell('+1+1')).toBe('"\'+1+1"');
    expect(csvSafeCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(csvSafeCell('safe text')).toBe('"safe text"');
  });

  it('excludes user observations by default and segregates them only for authorized roles', () => {
    const observations = [{ id: 'obs-1', summary: 'Gate sign missing' }];
    const publicBundle = buildSafeEvidenceBundle({
      officialRecords: [{ id: 'doc-1', phone: '9999999999' }],
      userObservations: observations,
      role: ROLES.PUBLIC_VIEWER,
      includeObservations: true,
    });
    expect(publicBundle.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(publicBundle.doesNotCertifyEcologicalRecovery).toBe(true);
    expect(publicBundle.officialRecords[0].phone).toBeUndefined();
    expect(publicBundle.separateUserObservations).toBeUndefined();

    const editorBundle = buildSafeEvidenceBundle({
      officialRecords: [{ id: 'doc-1' }],
      userObservations: observations,
      role: ROLES.EDITOR,
      includeObservations: true,
    });
    expect(editorBundle.bundleMeta.includesUserObservations).toBe(true);
    expect(editorBundle.separateUserObservations).toHaveLength(1);
    expect(editorBundle.separateUserObservations[0].verifiedOfficial).toBe(false);
  });
});

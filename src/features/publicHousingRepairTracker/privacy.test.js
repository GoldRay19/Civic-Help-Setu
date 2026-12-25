import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  assertPermission,
  buildSafeCsv,
  buildSafeJsonExport,
  detectPrivateUnitOrIdentity,
  hasPermission,
  redactSensitiveText,
  resolveRole,
  sanitizeCsvCell,
} from './privacy.js';
import { INITIAL_PUBLIC_SUBMISSIONS, INITIAL_RECORDS } from './catalog.js';

describe('publicHousingRepairTracker privacy & access boundaries', () => {
  it('fails closed to public_viewer for unknown roles and enforces least privilege', () => {
    expect(resolveRole('superadmin')).toBe('public_viewer');
    expect(resolveRole(undefined)).toBe('public_viewer');
    expect(hasPermission('public_viewer', PERMISSIONS.SUBMIT_CORRECTION)).toBe(true);
    expect(hasPermission('public_viewer', PERMISSIONS.VIEW_CORRECTION_QUEUE)).toBe(false);
    expect(hasPermission('contributor', PERMISSIONS.VIEW_CORRECTION_QUEUE)).toBe(true);
    expect(hasPermission('contributor', PERMISSIONS.TRIAGE_CORRECTION)).toBe(false);
    expect(hasPermission('reviewer', PERMISSIONS.TRIAGE_CORRECTION)).toBe(true);
    expect(hasPermission('reviewer', PERMISSIONS.PUBLISH_OVERLAY)).toBe(false);
    expect(hasPermission('editor', PERMISSIONS.PUBLISH_OVERLAY)).toBe(true);
    expect(hasPermission('editor', PERMISSIONS.ARCHIVE_RECORD)).toBe(false);
    expect(hasPermission('maintainer', PERMISSIONS.ARCHIVE_RECORD)).toBe(true);

    expect(() => assertPermission('reviewer', PERMISSIONS.RUN_INGESTION_BATCH)).toThrow(/Access denied/);
  });

  it('redacts resident names, private unit numbers, phone, email, Aadhaar, PAN, and credentials', () => {
    const sample =
      'Reported by Mr. Rajesh Kumar at Flat 402, phone +91 9876543210, email rajesh@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, otp=998811.';
    const res = redactSensitiveText(sample);
    expect(res.wasRedacted).toBe(true);
    expect(res.text).not.toContain('Rajesh Kumar');
    expect(res.text).not.toContain('402');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('rajesh@example.com');
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('998811');

    const flag = detectPrivateUnitOrIdentity('Seepage near Unit B-12 entrance');
    expect(flag.flagged).toBe(true);
    expect(flag.categories).toContain('private_unit');
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(sanitizeCsvCell('+cmd|test')).toBe('"\'+cmd|test"');
    expect(sanitizeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(sanitizeCsvCell('@HYPERLINK("http://x")')).toBe('"\'@HYPERLINK(""http://x"")"');

    const csv = buildSafeCsv([{ key: 'a', label: 'Formula' }], [{ a: '=1+1' }]);
    expect(csv).toContain('"\'=1+1"');
  });

  it('excludes unverified public submissions from JSON exports by default and gates opt-in by role', () => {
    const combined = [...INITIAL_RECORDS, ...INITIAL_PUBLIC_SUBMISSIONS];
    const defaultExport = buildSafeJsonExport({ records: combined });
    expect(defaultExport.exportMetadata.includesUnverifiedPublicSubmissions).toBe(false);
    expect(defaultExport.records.some((r) => r.dataLayer === 'public_submission')).toBe(false);

    const viewerOptIn = buildSafeJsonExport({
      records: combined,
      includePublicSubmissions: true,
      role: 'public_viewer',
    });
    expect(viewerOptIn.exportMetadata.includesUnverifiedPublicSubmissions).toBe(false);

    const editorOptIn = buildSafeJsonExport({
      records: combined,
      includePublicSubmissions: true,
      role: 'editor',
    });
    expect(editorOptIn.exportMetadata.includesUnverifiedPublicSubmissions).toBe(true);
    expect(editorOptIn.records.some((r) => r.dataLayer === 'public_submission')).toBe(true);
  });

  it('strips any accidental private keys from JSON exports', () => {
    const exported = buildSafeJsonExport({
      records: [
        {
          id: 'r1',
          dataLayer: 'official',
          flatNumber: '999',
          residentName: 'Hidden',
          title: 'Common Stairwell',
        },
      ],
    });
    expect(exported.records[0].title).toBe('Common Stairwell');
    expect(exported.records[0].flatNumber).toBeUndefined();
    expect(exported.records[0].residentName).toBeUndefined();
  });
});

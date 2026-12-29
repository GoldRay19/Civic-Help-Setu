import { describe, expect, it } from 'vitest';
import { createInitialIrrigationDataset } from './dataset.js';
import {
  PERMISSIONS,
  ROLES,
  buildSafeExportBundle,
  canTransitionReview,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  hasPermission,
  isOfficialGovernmentUrl,
  normalizeRole,
  redactSensitiveText,
} from './privacy.js';

describe('privacy: RBAC permission boundaries, PII protection & safe exports (#5610)', () => {
  it('contains zero farmer, beneficiary, or plot-owner PII keys in the seed dataset', () => {
    const dataset = createInitialIrrigationDataset();
    expect(findForbiddenSensitiveKeys(dataset)).toEqual([]);
  });

  it('blocks personal farmer/beneficiary keys recursively and redacts sensitive text', () => {
    const hits = findForbiddenSensitiveKeys({
      submission: {
        farmerName: 'Ramesh',
        nested: { aadhaar: '1234', ifsc: 'SBIN0001234', bankAccount: '9988776655' },
      },
    });
    expect(hits).toContain('submission.farmerName');
    expect(hits).toContain('submission.nested.aadhaar');
    expect(hits).toContain('submission.nested.ifsc');
    expect(hits).toContain('submission.nested.bankAccount');

    const redacted = redactSensitiveText(
      '<script>alert(1)</script>Farmer: Shri Suresh Patil, phone +91 9876543210, Aadhaar 1234 5678 9012, IFSC SBIN0001234, email s@example.org',
    );
    expect(redacted.hadSensitiveContent).toBe(true);
    expect(redacted.sanitizedText).not.toContain('<script>');
    expect(redacted.sanitizedText).not.toContain('Suresh Patil');
    expect(redacted.sanitizedText).not.toContain('9876543210');
    expect(redacted.sanitizedText).not.toContain('1234 5678 9012');
    expect(redacted.sanitizedText).not.toContain('SBIN0001234');
    expect(redacted.sanitizedText).not.toContain('s@example.org');
  });

  it('fails closed for unknown roles and enforces permission boundaries across review and export', () => {
    expect(normalizeRole('super_admin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(normalizeRole(null)).toBe(ROLES.PUBLIC_VIEWER);

    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.VIEW_REVIEW_QUEUE)).toBe(false);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.TRIAGE_REVIEW_ITEM)).toBe(true);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(false);
    expect(hasPermission(ROLES.EDITOR, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(true);

    expect(canTransitionReview(ROLES.PUBLIC_VIEWER, 'queued', 'under_review')).toBe(false);
    expect(canTransitionReview(ROLES.REVIEWER, 'queued', 'under_review')).toBe(true);
    expect(canTransitionReview(ROLES.REVIEWER, 'verified_for_update', 'resolved_applied')).toBe(
      false,
    );
    expect(canTransitionReview(ROLES.EDITOR, 'verified_for_update', 'resolved_applied')).toBe(true);
  });

  it('enforces official HTTPS government domains and preserves source references + disclaimers in exports', () => {
    expect(isOfficialGovernmentUrl('https://wrd.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://belagavi.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('http://wrd.maharashtra.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://mirror.example.com/')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);

    expect(csvSafeCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(csvSafeCell('+10')).toBe("'+10");

    const bundle = buildSafeExportBundle({
      officialRecords: [{ id: 'd1', farmerName: 'strip-me' }],
      derivedIndicators: [{ projectId: 'p1', isOfficialFact: false }],
      publicSubmissions: [{ id: 's1', summary: 'Public note' }],
      sourceReferences: [{ recordId: 'd1', sourceUrl: 'https://wrd.maharashtra.gov.in/' }],
    });
    expect(bundle.officialRecords).toBeUndefined();
    expect(bundle.layers.officialRecords[0].farmerName).toBeUndefined();
    expect(bundle.layers.publicSubmissions).toBeUndefined();
    expect(bundle.disclaimers.outOfScopeNotice).toContain('NO automatic approval');
    expect(bundle.disclaimers.parcelReferralNotice).toContain('Uncertain Parcel-Level');

    expect(() =>
      buildSafeExportBundle({
        includePublicSubmissions: true,
        role: ROLES.REVIEWER,
      }),
    ).toThrow(new RegExp(PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS));
  });
});

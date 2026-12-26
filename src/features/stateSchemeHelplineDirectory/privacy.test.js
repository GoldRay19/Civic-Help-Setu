import { describe, expect, it } from 'vitest';
import { REFERENCE_AUDIT_DATE, createInitialDataset } from './catalog.js';
import { buildEnrichedDirectory } from './directoryEngine.js';
import {
  applyEditorialAction,
  canPerformAction,
  createCorrectionSubmission,
  exportCitationsAsMarkdown,
  exportDirectoryAsCsv,
  exportDirectoryAsJson,
  neutralizeCsvCell,
  redactSensitiveText,
  resolveSafeRole,
} from './privacy.js';

describe('stateSchemeHelplineDirectory privacy & access boundaries (#5642)', () => {
  it('enforces least-privilege roles and fails closed for unknown roles', () => {
    expect(resolveSafeRole('superadmin')).toBe('public_viewer');
    expect(resolveSafeRole(undefined)).toBe('public_viewer');

    expect(canPerformAction('public_viewer', 'submit_correction')).toBe(true);
    expect(canPerformAction('public_viewer', 'view_correction_queue')).toBe(false);
    expect(canPerformAction('public_viewer', 'promote_official_update')).toBe(false);

    expect(canPerformAction('contributor', 'view_correction_queue')).toBe(true);
    expect(canPerformAction('contributor', 'triage_submission')).toBe(false);

    expect(canPerformAction('reviewer', 'triage_submission')).toBe(true);
    expect(canPerformAction('reviewer', 'verify_for_draft')).toBe(true);
    expect(canPerformAction('reviewer', 'promote_official_update')).toBe(false);

    expect(canPerformAction('editor', 'promote_official_update')).toBe(true);
    expect(canPerformAction('editor', 'run_ingestion_batch')).toBe(true);
    expect(canPerformAction('editor', 'archive_record')).toBe(false);

    expect(canPerformAction('maintainer', 'archive_record')).toBe(true);
  });

  it('redacts PII, credentials, honorific names, and unverified phone numbers in public submissions', () => {
    const sample =
      'Mr. Rajesh Verma wrote from user@example.org with Aadhaar 1234 5678 9012, PAN ABCDE1234F, otp:998877, mobile 9876543210, try 1800-555-9999.';
    const res = redactSensitiveText(sample, { redactUnverifiedPhones: true });
    expect(res.redactionCount).toBeGreaterThanOrEqual(6);
    expect(res.redacted).not.toContain('Rajesh Verma');
    expect(res.redacted).not.toContain('user@example.org');
    expect(res.redacted).not.toContain('1234 5678 9012');
    expect(res.redacted).not.toContain('ABCDE1234F');
    expect(res.redacted).not.toContain('998877');
    expect(res.redacted).not.toContain('9876543210');
    expect(res.redacted).not.toContain('1800-555-9999');
  });

  it('forces public correction submissions to stay unverified and rejects forbidden keys', () => {
    const bad = createCorrectionSubmission({
      targetServiceId: 'svc-up-pds-stale',
      issueType: 'stale_listing',
      summary: 'Old listing observed on portal page today.',
      email: 'citizen@example.com',
    });
    expect(bad.ok).toBe(false);

    const badUrl = createCorrectionSubmission({
      targetServiceId: 'svc-up-pds-stale',
      issueType: 'number_changed',
      summary: 'A third party website listed a different number.',
      citedOfficialUrl: 'https://unofficial.example.com/list',
    });
    expect(badUrl.ok).toBe(false);

    const ok = createCorrectionSubmission({
      targetServiceId: 'svc-up-pds-stale',
      issueType: 'stale_listing',
      summary: 'Portal listing outdated since May 2026; check new 1800-123-4567.',
      citedOfficialUrl: 'https://fcs.up.gov.in/helpline-1967',
    });
    expect(ok.ok).toBe(true);
    expect(ok.submission.dataLayer).toBe('public_submission');
    expect(ok.submission.isOfficialNumber).toBe(false);
    expect(ok.submission.verifiedFinding).toBe(false);
    expect(ok.submission.redactionCount).toBe(1);
    expect(ok.submission.summary).not.toContain('1800-123-4567');
  });

  it('blocks promoting unverified crowd-sourced submissions without editor role and official document provenance', () => {
    const ds = createInitialDataset();
    const submission = ds.correctionQueue[0];

    const viewerBlocked = applyEditorialAction({
      submission,
      action: 'promote_with_official_doc',
      actorRole: 'reviewer',
      officialDocumentRef: {
        documentNumber: 'TN/DCE/2026/CORR-1',
        sourceUrl: 'https://www.tn.gov.in/corrigendum',
        effectiveDate: '2026-12-20',
      },
    });
    expect(viewerBlocked.ok).toBe(false);

    const noOfficialDoc = applyEditorialAction({
      submission,
      action: 'promote_with_official_doc',
      actorRole: 'editor',
      officialDocumentRef: {
        documentNumber: 'FORUM-1',
        sourceUrl: 'https://unofficial.example.org/post',
        effectiveDate: '2026-12-20',
      },
    });
    expect(noOfficialDoc.ok).toBe(false);
    expect(noOfficialDoc.error).toContain('Promotion blocked');

    const allowed = applyEditorialAction({
      submission,
      action: 'promote_with_official_doc',
      actorRole: 'editor',
      note: 'Verified against Directorate corrigendum.',
      officialDocumentRef: {
        documentNumber: 'TN/DCE/2026/CORR-1',
        sourceUrl: 'https://www.tn.gov.in/corrigendum',
        effectiveDate: '2026-12-20',
      },
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.submission.status).toBe('promoted_with_official_doc');
    // Public submission record itself never mutates into an official helpline record
    expect(allowed.submission.dataLayer).toBe('public_submission');
    expect(allowed.submission.isOfficialNumber).toBe(false);
  });

  it('neutralizes CSV formula injection and excludes unverified queue by default in exports', () => {
    expect(neutralizeCsvCell('=cmd|"/c calc"!A0')).toBe('"\'=cmd|""/c calc""!A0"');
    expect(neutralizeCsvCell('+1800')).toBe("'+1800");
    expect(neutralizeCsvCell('-10')).toBe("'-10");
    expect(neutralizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");

    const ds = createInitialDataset();
    const enriched = buildEnrichedDirectory(ds, { referenceDate: REFERENCE_AUDIT_DATE });

    const defaultJson = JSON.parse(exportDirectoryAsJson(enriched.rows, ds.correctionQueue, { actorRole: 'public_viewer' }));
    expect(defaultJson.unverifiedSubmissionsIncluded).toBe(false);
    expect(defaultJson.unverifiedPublicSubmissions).toBeUndefined();

    const viewerTryInclude = JSON.parse(
      exportDirectoryAsJson(enriched.rows, ds.correctionQueue, {
        actorRole: 'public_viewer',
        includePublicSubmissions: true,
      }),
    );
    expect(viewerTryInclude.unverifiedSubmissionsIncluded).toBe(false);

    const editorInclude = JSON.parse(
      exportDirectoryAsJson(enriched.rows, ds.correctionQueue, {
        actorRole: 'editor',
        includePublicSubmissions: true,
      }),
    );
    expect(editorInclude.unverifiedSubmissionsIncluded).toBe(true);
    expect(editorInclude.unverifiedPublicSubmissions).toHaveLength(2);

    const csv = exportDirectoryAsCsv(enriched.rows);
    expect(csv.split('\n')[0]).toContain('official_source_url');
    expect(csv).not.toContain('public_submission');

    const md = exportCitationsAsMarkdown(enriched.rows);
    expect(md).toContain('official` only');
    expect(md).toContain('https://krishi.maharashtra.gov.in');
  });
});

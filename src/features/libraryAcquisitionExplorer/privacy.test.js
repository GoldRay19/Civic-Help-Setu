import { describe, expect, it } from 'vitest';
import {
  buildSafeJsonExport,
  containsReadingHistoryOrPii,
  createCorrectionSubmission,
  hasPermission,
  redactSensitiveText,
  resolveRole,
  sanitizeCsvCell,
  stripForbiddenKeys,
  transitionCorrectionStatus,
} from './privacy.js';

describe('library acquisition explorer privacy and role boundaries', () => {
  it('fails closed to public_viewer for unknown roles and unknown permissions', () => {
    expect(resolveRole('super_admin')).toBe('public_viewer');
    expect(resolveRole(undefined)).toBe('public_viewer');
    expect(hasPermission('public_viewer', 'view_public_records')).toBe(true);
    expect(hasPermission('public_viewer', 'triage_submission')).toBe(false);
    expect(hasPermission('public_viewer', 'publish_overlay')).toBe(false);
    expect(hasPermission('public_viewer', 'non_existent_perm')).toBe(false);
    expect(hasPermission('contributor', 'view_correction_queue')).toBe(true);
    expect(hasPermission('contributor', 'verify_submission')).toBe(false);
    expect(hasPermission('reviewer', 'verify_submission')).toBe(true);
    expect(hasPermission('reviewer', 'publish_overlay')).toBe(false);
    expect(hasPermission('editor', 'publish_overlay')).toBe(true);
    expect(hasPermission('editor', 'archive_record')).toBe(false);
    expect(hasPermission('maintainer', 'archive_record')).toBe(true);
  });

  it('redacts personal reading history, patron IDs, and sensitive PII', () => {
    const sample =
      'I borrowed "Constitution Primer" using Card No: DPL-99442 and my email is user@example.org, phone 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F.';
    const check = containsReadingHistoryOrPii(sample);
    expect(check.detected).toBe(true);
    expect(check.types).toContain('reading_history');
    expect(check.types).toContain('library_card_or_patron_id');
    expect(check.types).toContain('email');
    expect(check.types).toContain('phone');
    expect(check.types).toContain('aadhaar');
    expect(check.types).toContain('pan');

    const { sanitizedText } = redactSensitiveText(sample);
    expect(sanitizedText).not.toContain('user@example.org');
    expect(sanitizedText).not.toContain('9876543210');
    expect(sanitizedText).not.toContain('ABCDE1234F');
    expect(sanitizedText).not.toContain('DPL-99442');
    expect(sanitizedText).toContain('[REDACTED_READING_HISTORY]');
    expect(sanitizedText).toContain('[REDACTED_EMAIL]');
  });

  it('validates and sanitizes public correction submissions', () => {
    const bad = createCorrectionSubmission({
      targetRecordId: '',
      description: 'short',
      referenceUrl: 'http://insecure.example.com',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = createCorrectionSubmission({
      targetRecordId: 'doc-dpl-policy-2026',
      correctionType: 'broken_or_unavailable_link',
      description: 'The annexure PDF returned 404; contact me at reader@example.org to verify.',
      referenceUrl: 'https://dpl.gov.in/disclosures/collection-policy-2026',
      now: '2026-12-25T00:00:00Z',
    });
    expect(good.ok).toBe(true);
    expect(good.submission.dataLayer).toBe('public_submission');
    expect(good.submission.isOfficialDecision).toBe(false);
    expect(good.submission.verifiedFinding).toBe(false);
    expect(good.submission.description).toContain('[REDACTED_EMAIL]');
  });

  it('enforces role-gated workflow transitions and logs audit entries', () => {
    const created = createCorrectionSubmission({
      targetRecordId: 'doc-dpl-policy-2026',
      description: 'Official mirror link updated for FY 2026-27 policy PDF.',
      now: '2026-12-25T00:00:00Z',
    }).submission;

    const denied = transitionCorrectionStatus({
      submission: created,
      nextStatus: 'under_review',
      actorRole: 'public_viewer',
    });
    expect(denied.ok).toBe(false);

    const triaged = transitionCorrectionStatus({
      submission: created,
      nextStatus: 'under_review',
      actorRole: 'reviewer',
      note: 'Checking with DPL portal',
      now: '2026-12-25T01:00:00Z',
    });
    expect(triaged.ok).toBe(true);
    expect(triaged.submission.status).toBe('under_review');
    expect(triaged.auditEntry.actorRole).toBe('reviewer');

    // Reviewer cannot publish overlay
    const verified = transitionCorrectionStatus({
      submission: triaged.submission,
      nextStatus: 'verified_for_draft',
      actorRole: 'reviewer',
    });
    expect(verified.ok).toBe(true);

    const revPublishDenied = transitionCorrectionStatus({
      submission: verified.submission,
      nextStatus: 'published_overlay',
      actorRole: 'reviewer',
    });
    expect(revPublishDenied.ok).toBe(false);

    const editorPublished = transitionCorrectionStatus({
      submission: verified.submission,
      nextStatus: 'published_overlay',
      actorRole: 'editor',
    });
    expect(editorPublished.ok).toBe(true);
    expect(editorPublished.submission.verifiedFinding).toBe(true);

    // Invalid backwards transition fails
    const invalidBack = transitionCorrectionStatus({
      submission: editorPublished.submission,
      nextStatus: 'submitted',
      actorRole: 'maintainer',
    });
    expect(invalidBack.ok).toBe(false);
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(sanitizeCsvCell('-100')).toBe("'-100");
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(sanitizeCsvCell('hello, world')).toBe('"hello, world"');
  });

  it('strips forbidden keys and excludes unverified submissions by default from JSON export', () => {
    const cleaned = stripForbiddenKeys({
      id: 'rec-1',
      readingHistory: ['secret'],
      officialAccreditation: true,
      nested: { patronId: 'P-1', title: 'Public Title' },
    });
    expect(cleaned).toEqual({ id: 'rec-1', nested: { title: 'Public Title' } });

    const viewerExport = buildSafeJsonExport({
      records: [{ id: 'o-1', dataLayer: 'official', patronId: 'leak' }],
      submissions: [{ id: 's-1', dataLayer: 'public_submission' }],
      role: 'public_viewer',
      includeUnverifiedSubmissions: true,
    });
    expect(viewerExport.unverifiedPublicSubmissions).toBeUndefined();
    expect(viewerExport.officialRecords[0].patronId).toBeUndefined();

    const editorExport = buildSafeJsonExport({
      records: [{ id: 'o-1', dataLayer: 'official' }],
      submissions: [{ id: 's-1', dataLayer: 'public_submission' }],
      role: 'editor',
      includeUnverifiedSubmissions: true,
    });
    expect(editorExport.unverifiedPublicSubmissions).toHaveLength(1);
    expect(editorExport.unverifiedPublicSubmissions[0].isOfficialDecision).toBe(false);
  });
});

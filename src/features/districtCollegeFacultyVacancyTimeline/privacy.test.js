import { describe, expect, it } from 'vitest';
import {
  applyEditorialTransition,
  buildSafeCsvExport,
  buildSafeJsonExport,
  buildSanitizedCorrectionItem,
  canPerform,
  neutralizeCsvCell,
  normalizeRole,
  redactSensitiveText,
} from './privacy.js';
import { DATA_LAYERS } from './schemas.js';

describe('privacy, RBAC, editorial review & safe exports (#5628)', () => {
  it('fails closed to public_viewer for unknown roles', () => {
    expect(normalizeRole('super_admin')).toBe('public_viewer');
    expect(canPerform('super_admin', 'triage_editorial_item')).toBe(false);
    expect(canPerform('reviewer', 'triage_editorial_item')).toBe(true);
    expect(canPerform('reviewer', 'run_ingestion_batch')).toBe(false);
    expect(canPerform('editor', 'run_ingestion_batch')).toBe(true);
    expect(canPerform('maintainer', 'archive_record')).toBe(true);
  });

  it('redacts emails, Aadhaar, PAN, IFSC, phone numbers, roll IDs, and labeled candidate names', () => {
    const raw =
      'Candidate Name: Ramesh Kumar applied with roll no: ROLL-2026-8844, email user@example.org, phone +91 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234.';
    const { sanitized, redactions } = redactSensitiveText(raw);
    expect(sanitized).not.toContain('user@example.org');
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).not.toContain('1234 5678 9012');
    expect(sanitized).not.toContain('ABCDE1234F');
    expect(sanitized).not.toContain('SBIN0001234');
    expect(sanitized).not.toContain('ROLL-2026-8844');
    expect(sanitized).not.toContain('Ramesh Kumar');
    expect(redactions).toEqual(
      expect.arrayContaining(['email', 'aadhaar', 'pan', 'ifsc', 'phone', 'roll_number', 'candidate_identity'])
    );
  });

  it('builds sanitized community_submitted items and enforces editorial transitions', () => {
    const item = buildSanitizedCorrectionItem(
      {
        programmeId: 'prog-mh-pune-physics',
        issueType: 'sensitive_disclosure',
        summary: 'Found candidate email leak@example.org in notice draft.',
        officialReferenceUrl: 'http://insecure.example.com',
      },
      '2026-12-26T00:00:00Z'
    );
    expect(item.dataLayer).toBe(DATA_LAYERS.COMMUNITY_SUBMITTED);
    expect(item.isOfficialFinding).toBe(false);
    expect(item.sensitiveDisclosureFlag).toBe(true);
    expect(item.officialReferenceUrl).toBe('');

    const denied = applyEditorialTransition({
      role: 'public_viewer',
      item,
      nextStatus: 'under_review',
    });
    expect(denied.ok).toBe(false);

    const invalid = applyEditorialTransition({
      role: 'reviewer',
      item,
      nextStatus: 'resolved_by_corrigendum',
    });
    expect(invalid.ok).toBe(false);

    const accepted = applyEditorialTransition({
      role: 'reviewer',
      item,
      nextStatus: 'under_review',
      reviewerNote: 'Verify source with email secret@example.org removed.',
      nowIso: '2026-12-26T01:00:00Z',
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.item.status).toBe('under_review');
    expect(accepted.auditLog).toHaveLength(1);
    expect(accepted.auditLog[0].note).not.toContain('secret@example.org');
    expect(accepted.auditLog[0].personalDataIncluded).toBe(false);
  });

  it('strips forbidden keys in JSON exports and excludes community tips unless editor opts in', () => {
    const timelines = [
      {
        programmeId: 'p1',
        candidateName: 'SHOULD_BE_STRIPPED',
        officialCertification: true,
        vacantPostsReported: 4,
      },
    ];
    const communityItems = [{ id: 'c1', summary: 'tip' }];

    const publicExport = JSON.parse(
      buildSafeJsonExport({
        role: 'public_viewer',
        includeCommunity: true,
        timelines,
        communityItems,
      })
    );
    expect(publicExport.dataLayersIncluded).not.toContain(DATA_LAYERS.COMMUNITY_SUBMITTED);
    expect(publicExport.unverifiedCommunitySubmissions).toBeUndefined();
    expect(publicExport.timelines[0].candidateName).toBeUndefined();
    expect(publicExport.timelines[0].officialCertification).toBeUndefined();

    const editorExport = JSON.parse(
      buildSafeJsonExport({
        role: 'editor',
        includeCommunity: true,
        timelines,
        communityItems,
      })
    );
    expect(editorExport.dataLayersIncluded).toContain(DATA_LAYERS.COMMUNITY_SUBMITTED);
    expect(editorExport.unverifiedCommunitySubmissions).toHaveLength(1);
  });

  it('neutralizes spreadsheet formula-injection prefixes in CSV exports', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(neutralizeCsvCell('+1+1')).toBe("'+1+1");
    expect(neutralizeCsvCell('-10')).toBe("'-10");
    expect(neutralizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");

    const csv = buildSafeCsvExport([
      {
        programmeId: 'prog-1',
        collegeName: '=HYPERLINK("bad")',
        district: 'Pune',
        state: 'Maharashtra',
        postCategory: 'Assistant Professor',
        department: 'Physics',
        vacantPostsReported: 12,
      },
    ]);
    expect(csv).toContain("\"'=HYPERLINK(\"\"bad\"\")\"");
    expect(csv).toContain('document_checksum_sha256');
  });
});

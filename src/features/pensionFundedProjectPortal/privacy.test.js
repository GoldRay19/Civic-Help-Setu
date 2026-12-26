import { describe, expect, it } from 'vitest';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  canTransitionEditorialStatus,
  escapeCsvCell,
  getRolePermissions,
  redactSensitiveText,
  sanitizeCorrectionSubmission,
  stripForbiddenFieldsDeep,
  transitionCorrectionItem,
} from './privacy.js';

describe('privacy, editorial workflow & safe exports', () => {
  it('fails closed to public_viewer for unknown roles', () => {
    const unknown = getRolePermissions('super_admin_invalid');
    expect(unknown.role).toBe('public_viewer');
    expect(unknown.canTriageEditorialQueue).toBe(false);
    expect(unknown.canRunIngestionBatch).toBe(false);
    expect(unknown.canExportUnverifiedCommunity).toBe(false);

    const editor = getRolePermissions('editor');
    expect(editor.canRunIngestionBatch).toBe(true);
    expect(editor.canExportUnverifiedCommunity).toBe(true);
    expect(editor.canArchiveRecords).toBe(false);

    const maintainer = getRolePermissions('maintainer');
    expect(maintainer.canArchiveRecords).toBe(true);
  });

  it('automatically redacts emails, phones, Aadhaar, PAN, IFSC, PPO numbers, and labeled names', () => {
    const input =
      'Pensioner Name: Ramesh Sharma, PPO-MH-123456, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, phone +91 9876543210, email ramesh@example.org';
    const res = redactSensitiveText(input);
    expect(res.redactionCount).toBeGreaterThanOrEqual(6);
    expect(res.text).not.toContain('Ramesh Sharma');
    expect(res.text).not.toContain('PPO-MH-123456');
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('SBIN0001234');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('ramesh@example.org');
  });

  it('tags submitted corrections as community_submitted and sanitizes non-HTTPS URLs', () => {
    const sanitized = sanitizeCorrectionSubmission({
      programmeId: 'prog-1',
      category: 'sensitive_disclosure_flag',
      summary: 'Leak at test@example.org',
      officialSourceUrl: 'javascript:alert(1)',
    });
    expect(sanitized.dataLayer).toBe('community_submitted');
    expect(sanitized.verifiedFinding).toBe(false);
    expect(sanitized.isOfficialFinding).toBe(false);
    expect(sanitized.officialSourceUrl).toBeNull();
    expect(sanitized.redactionApplied).toBe(true);
  });

  it('enforces guarded editorial workflow transitions and role permissions', () => {
    const item = sanitizeCorrectionSubmission({
      programmeId: 'prog-1',
      summary: 'Amount mismatch on page 2',
    });
    expect(canTransitionEditorialStatus('pending_review', 'under_review')).toBe(true);
    expect(canTransitionEditorialStatus('rejected', 'under_review')).toBe(false);

    const denied = transitionCorrectionItem(item, 'under_review', 'contributor', 'note');
    expect(denied.ok).toBe(false);

    const ok = transitionCorrectionItem(
      item,
      'under_review',
      'reviewer',
      'Checked; remove email foo@bar.com',
      '2026-12-26T00:00:00Z',
    );
    expect(ok.ok).toBe(true);
    expect(ok.item.status).toBe('under_review');
    expect(ok.item.reviewerNote).toContain('[REDACTED_EMAIL]');
    expect(ok.auditEntry.redactionTriggered).toBe(true);
  });

  it('strips prohibited keys in JSON exports and neutralizes CSV formula injection', () => {
    const stripped = stripForbiddenFieldsDeep({
      id: 'ok',
      aadhaar: '1234',
      nested: { ppoNumber: 'PPO-1', safe: 'yes' },
    });
    expect(stripped).toEqual({ id: 'ok', nested: { safe: 'yes' } });

    const jsonViewer = JSON.parse(
      buildSafeJsonExport(
        { dossiers: [{ id: 'p1', pan: 'ABCDE1234F' }], communityItems: [{ id: 'c1' }] },
        { role: 'public_viewer', includeCommunity: true },
      ),
    );
    expect(jsonViewer.includesUnverifiedCommunityTips).toBe(false);
    expect(jsonViewer.communitySubmissions).toEqual([]);
    expect(jsonViewer.dossiers[0].pan).toBeUndefined();

    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1+2')).toBe("'+1+2");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    const csv = buildSafeCsvExport([
      {
        id: 'p1',
        title: '=HYPERLINK("https://evil.test")',
        state: 'Maharashtra',
        district: 'Pune',
        fiscalYear: 'FY 2025-26',
        sanctioningAuthority: 'MH-PWD',
        implementingAgency: 'PUNE-PWD',
        allocatedAmountLakhs: 100,
        releasedAmountLakhs: 80,
        utilizedAmountLakhs: 60,
        unreleasedGapLakhs: 20,
        unutilizedGapLakhs: 20,
        completionClaimStatus: 'in_progress',
        outcomeEvidenceStatus: 'partial_evidence',
        healthStatus: 'healthy',
        dataLayer: 'official',
        lastVerifiedAt: '2026-12-20',
        sourceUrl: 'https://pune.gov.in/test',
        checksumStatus: 'verified',
        contradictionCount: 0,
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain('timing_lag_or_pending_verification_not_proof_of_misuse');
  });
});

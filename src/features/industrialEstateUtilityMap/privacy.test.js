import { describe, it, expect } from 'vitest';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  createCommunitySubmission,
  detectSensitiveDisclosureSignals,
  escapeCsvCell,
  hasPermission,
  redactSensitiveText,
  resolveRole,
  transitionReviewSubmission,
} from './privacy.js';

describe('privacy, RBAC, redaction, and safe exports', () => {
  it('fails closed to public_viewer and gates editorial permissions by role', () => {
    expect(resolveRole('unknown_admin')).toBe('public_viewer');
    expect(resolveRole(null)).toBe('public_viewer');
    expect(hasPermission('public_viewer', 'view_public')).toBe(true);
    expect(hasPermission('public_viewer', 'triage_review')).toBe(false);
    expect(hasPermission('contributor', 'view_review_queue')).toBe(true);
    expect(hasPermission('contributor', 'triage_review')).toBe(false);
    expect(hasPermission('reviewer', 'triage_review')).toBe(true);
    expect(hasPermission('reviewer', 'run_ingestion')).toBe(false);
    expect(hasPermission('editor', 'run_ingestion')).toBe(true);
    expect(hasPermission('editor', 'archive_record')).toBe(false);
    expect(hasPermission('maintainer', 'archive_record')).toBe(true);
  });

  it('redacts private business identifiers and PII from community text', () => {
    const raw =
      'Plot No. B-42 owned by Mr. Rajesh Mehta, GSTIN 27AABCU9603R1ZM, phone 9876543210, email owner@acme.in, UDYAM-MH-26-0012345 reported a broken drain.';
    const signals = detectSensitiveDisclosureSignals(raw);
    const { sanitized, redactions } = redactSensitiveText(raw);

    expect(signals.length).toBeGreaterThanOrEqual(4);
    expect(redactions.length).toBeGreaterThanOrEqual(4);
    expect(sanitized).not.toContain('27AABCU9603R1ZM');
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).not.toContain('owner@acme.in');
    expect(sanitized).not.toContain('UDYAM-MH-26-0012345');
    expect(sanitized).not.toContain('B-42');
    expect(sanitized).toContain('[REDACTED_GSTIN]');
    expect(sanitized).toContain('[REDACTED_EMAIL]');
  });

  it('auto-flags sensitive community submissions and rejects non-.gov.in evidence URLs', () => {
    const badUrl = createCommunitySubmission({
      submissionType: 'correction',
      targetRecordId: 'asset-chakan-roads',
      summary: 'Updating road maintenance schedule link.',
      evidenceUrl: 'https://random-blog.example.com/post',
    });
    expect(badUrl.ok).toBe(false);

    const sensitive = createCommunitySubmission({
      submissionType: 'outage_update',
      targetRecordId: 'asset-chakan-water',
      estateCode: 'IN-MH-PNQ-CHAKAN2',
      summary: 'Water outage affecting Shed No. A-11 since morning; contact 9876501234.',
      evidenceUrl: 'https://www.midcindia.gov.in/notices/chakan-water-main-2026-12-24',
    });
    expect(sensitive.ok).toBe(true);
    expect(sensitive.submission.status).toBe('flagged_sensitive');
    expect(sensitive.submission.isOfficialFinding).toBe(false);
    expect(sensitive.submission.summarySanitized).not.toContain('9876501234');
  });

  it('enforces allowed editorial review transitions and rationale requirements', () => {
    const created = createCommunitySubmission({
      submissionType: 'contradiction',
      targetRecordId: 'asset-bhosari-drainage',
      summary: 'Two circulars state conflicting drainage SLAs for Sector S.',
    });

    const denied = transitionReviewSubmission({
      submission: created.submission,
      nextStatus: 'under_review',
      actorRole: 'public_viewer',
      note: 'Trying without role',
    });
    expect(denied.ok).toBe(false);

    const missingReason = transitionReviewSubmission({
      submission: created.submission,
      nextStatus: 'rejected',
      actorRole: 'reviewer',
      note: '',
    });
    expect(missingReason.ok).toBe(false);

    const valid = transitionReviewSubmission({
      submission: created.submission,
      nextStatus: 'under_review',
      actorRole: 'reviewer',
      note: 'Verifying PCMC resolution publication timestamp.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.submission.status).toBe('under_review');
    expect(valid.auditEntry.actorRole).toBe('reviewer');
  });

  it('strips forbidden private-business keys from JSON exports and neutralizes CSV formulas', () => {
    const jsonStr = buildSafeJsonExport({
      payload: {
        id: 'asset-1',
        name: 'Shared Water Line',
        gstin: '27AABCU9603R1ZM',
        tenantName: 'Private Co',
        legalEntitlement: 'granted',
        nested: { ownerName: 'Secret Owner', okField: 'public' },
      },
      actorRole: 'public_viewer',
      includeCommunitySubmissions: true,
      communitySubmissions: [{ id: 'sub-1' }],
    });
    const parsed = JSON.parse(jsonStr);
    expect(parsed.data.gstin).toBeUndefined();
    expect(parsed.data.tenantName).toBeUndefined();
    expect(parsed.data.legalEntitlement).toBeUndefined();
    expect(parsed.data.nested.ownerName).toBeUndefined();
    expect(parsed.data.nested.okField).toBe('public');
    expect(parsed.meta.communityIncluded).toBe(false);
    expect(parsed.communitySubmissions).toBeUndefined();

    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('@RISK')).toBe("'@RISK");
    const csv = buildSafeCsvExport(
      [{ key: 'val', label: 'Value' }],
      [{ val: '=1+1' }, { val: 'Normal text' }],
    );
    expect(csv.split('\n')[1]).toBe("'=1+1");
  });
});

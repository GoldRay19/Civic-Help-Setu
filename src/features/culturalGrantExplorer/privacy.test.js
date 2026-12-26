import { describe, it, expect } from 'vitest';
import {
  REVIEW_STATUSES,
  ROLES,
  detectSensitiveDisclosureSignals,
  escapeCsvCell,
  hasRolePermission,
  redactSensitiveText,
  resolveRole,
  sanitizeCommunitySubmission,
  sanitizeExportRecords,
  transitionSubmissionReview,
} from './privacy.js';
import { DATA_LAYERS } from './schemas.js';

describe('culturalGrantExplorer privacy, editorial review & export safety', () => {
  it('redacts personal applicant details, IDs, financial info, and secrets', () => {
    const raw =
      'Applicant: Rajesh Kumar (email r.kumar@example.org, phone +91 98765 43210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, A/C 123456789012, UPI user@oksbi).';
    const signals = detectSensitiveDisclosureSignals(raw);
    expect(signals).toContain('email');
    expect(signals).toContain('aadhaar');
    expect(signals).toContain('pan');
    expect(signals).toContain('phone');
    expect(signals).toContain('ifsc');
    expect(signals).toContain('upi');

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('r.kumar@example.org');
    expect(redacted).not.toContain('98765 43210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@oksbi');
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).toContain('[REDACTED_AADHAAR]');
    expect(redacted).toContain('[REDACTED_PAN]');
  });

  it('auto-flags submissions containing sensitive disclosures and fails closed on unknown roles', () => {
    expect(resolveRole('super_admin_hack')).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasRolePermission('unknown_role', 'triage_submission')).toBe(false);
    expect(hasRolePermission(ROLES.REVIEWER, 'triage_submission')).toBe(true);
    expect(hasRolePermission(ROLES.REVIEWER, 'run_ingestion_batch')).toBe(false);
    expect(hasRolePermission(ROLES.EDITOR, 'run_ingestion_batch')).toBe(true);

    const flagged = sanitizeCommunitySubmission({
      summary: 'Found leak in PDF',
      description: 'Contains contact Smt. Meena Sharma and phone 9876543210',
      referenceUrl: 'javascript:alert(1)',
    });
    expect(flagged.dataLayer).toBe(DATA_LAYERS.COMMUNITY_SUBMITTED);
    expect(flagged.reviewStatus).toBe(REVIEW_STATUSES.FLAGGED_SENSITIVE);
    expect(flagged.referenceUrl).toBe('');
    expect(flagged.isOfficialFinding).toBe(false);
  });

  it('enforces role-gated editorial transitions and emits redacted audit entries', () => {
    const sub = sanitizeCommunitySubmission({
      summary: 'Deadline discrepancy',
      description: 'Notice conflicts with corrigendum.',
    });
    const denied = transitionSubmissionReview(sub, REVIEW_STATUSES.UNDER_REVIEW, {
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(denied.ok).toBe(false);

    const allowed = transitionSubmissionReview(sub, REVIEW_STATUSES.UNDER_REVIEW, {
      role: ROLES.REVIEWER,
      note: 'Checking portal with contact test@example.com',
      timestamp: '2026-12-25T10:00:00Z',
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.submission.reviewStatus).toBe(REVIEW_STATUSES.UNDER_REVIEW);
    expect(allowed.auditEntry.reason).toContain('[REDACTED_EMAIL]');
  });

  it('strips forbidden keys on export, excludes community drafts by default, and neutralizes CSV formulas', () => {
    const mixed = [
      {
        id: 'off-1',
        dataLayer: DATA_LAYERS.OFFICIAL,
        title: 'Official Doc',
        aadhaar: '123456789012',
        applicantRank: 2,
      },
      {
        id: 'sub-1',
        dataLayer: DATA_LAYERS.COMMUNITY_SUBMITTED,
        title: 'Draft tip',
      },
    ];
    const pub = sanitizeExportRecords(mixed, {
      role: ROLES.PUBLIC_VIEWER,
      includeCommunitySubmissions: true,
    });
    expect(pub).toHaveLength(1);
    expect(pub[0].aadhaar).toBeUndefined();
    expect(pub[0].applicantRank).toBeUndefined();

    const editorOptIn = sanitizeExportRecords(mixed, {
      role: ROLES.EDITOR,
      includeCommunitySubmissions: true,
    });
    expect(editorOptIn).toHaveLength(2);

    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('safe "value"')).toBe('"safe ""value"""');
  });
});

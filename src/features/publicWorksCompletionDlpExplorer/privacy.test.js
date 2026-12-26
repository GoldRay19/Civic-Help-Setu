import { describe, expect, it } from 'vitest';
import { DEFAULT_AS_OF, INITIAL_RECORDS } from './catalog.js';
import { buildProjectDisclosureGraph } from './explorerEngine.js';
import {
  ROLES,
  buildSafeExportPayload,
  canTransitionReview,
  createReviewItem,
  exportWorkOrdersToCsv,
  hasPermission,
  normalizeRole,
  redactSensitiveText,
  sanitizeCommunitySubmission,
  transitionReviewItem,
} from './privacy.js';

describe('privacy, RBAC fail-closed boundaries, and editorial review queue', () => {
  it('redacts personal and sensitive identifiers automatically', () => {
    const input =
      'Engineer: Rajesh Kumar called +91 9876543210, email test.user@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@okicici, Mr. Vikram Rao';
    const { text, redactions } = redactSensitiveText(input);

    expect(text).not.toContain('Rajesh Kumar');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('test.user@example.com');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('SBIN0001234');
    expect(text).not.toContain('user@okicici');
    expect(text).not.toContain('Vikram Rao');
    expect(redactions.length).toBeGreaterThanOrEqual(7);
  });

  it('routes community submissions with redacted PII directly into held_sensitive review state', () => {
    const res = sanitizeCommunitySubmission(
      {
        targetWorkOrderId: 'wo-pmc-ward12-road',
        category: 'community_correction',
        wardOrCorridor: 'Ward 12',
        summary: 'Edge patch needed; contact Resident: Anita Verma at 9876543210',
        details: 'Drain grating loose near bus stop.',
      },
      DEFAULT_AS_OF
    );

    expect(res.ok).toBe(true);
    expect(res.submission.dataLayer).toBe('community');
    expect(res.submission.verifiedOfficial).toBe(false);
    expect(res.submission.status).toBe('held_sensitive');
    expect(res.reviewItem.category).toBe('sensitive_redaction_hold');
    expect(res.submission.summary).toContain('[REDACTED_NAME]');
    expect(res.submission.summary).toContain('[REDACTED_PHONE]');
  });

  it('blocks out-of-scope verdict or official endorsement claims in submissions', () => {
    const res = sanitizeCommunitySubmission({
      targetWorkOrderId: 'wo-pmc-ward12-road',
      summary: 'Request proof of irregularity and automatic government submission.',
    });
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatch(/cannot request official endorsements/i);
  });

  it('fails closed to public_viewer on unknown roles and enforces review transition permissions', () => {
    expect(normalizeRole('superadmin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(normalizeRole(null)).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasPermission('unknown_role', 'triage_review_item')).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, 'verify_review_item')).toBe(true);
    expect(hasPermission(ROLES.REVIEWER, 'resolve_review_item')).toBe(false);
    expect(hasPermission(ROLES.EDITOR, 'resolve_review_item')).toBe(true);

    const staleItem = createReviewItem({
      id: 'rev-stale-1',
      category: 'stale_record',
      workOrderId: 'wo-gcc-ward42-footpath',
      summary: 'Stale record >90 days',
      status: 'queued',
      createdAt: DEFAULT_AS_OF,
    });

    // Public viewer cannot transition
    const denied = transitionReviewItem(staleItem, {
      role: ROLES.PUBLIC_VIEWER,
      nextStatus: 'under_review',
    });
    expect(denied.ok).toBe(false);

    // Reviewer can triage and verify, recording immutable audit trail
    const step1 = transitionReviewItem(staleItem, {
      role: ROLES.REVIEWER,
      nextStatus: 'under_review',
      note: 'Checking GCC portal for latest inspection.',
      timestamp: DEFAULT_AS_OF,
    });
    expect(step1.ok).toBe(true);
    expect(canTransitionReview(ROLES.REVIEWER, 'under_review', 'verified_for_update')).toBe(true);

    const step2 = transitionReviewItem(step1.item, {
      role: ROLES.REVIEWER,
      nextStatus: 'verified_for_update',
      note: 'Verified official extension circular.',
      timestamp: DEFAULT_AS_OF,
    });
    expect(step2.ok).toBe(true);
    expect(step2.item.auditTrail).toHaveLength(3);
  });

  it('neutralizes CSV formula injection and separates community layer in JSON exports', () => {
    const graph = buildProjectDisclosureGraph(INITIAL_RECORDS, DEFAULT_AS_OF);
    const hackedNode = structuredClone(graph.nodes[0]);
    hackedNode.workOrder.title = '=cmd|"/C calc"!A0';
    const csv = exportWorkOrdersToCsv([hackedNode]);
    expect(csv).toContain('"\'=cmd|""/C calc""!A0"');

    const pubPayload = buildSafeExportPayload({
      records: INITIAL_RECORDS,
      communitySubmissions: [{ id: 'comm-1', summary: 'Community note' }],
      includeCommunitySubmissions: true,
      role: ROLES.PUBLIC_VIEWER,
      exportedAt: DEFAULT_AS_OF,
    });
    expect(pubPayload.communitySubmissions).toBeUndefined();

    const editorPayload = buildSafeExportPayload({
      records: INITIAL_RECORDS,
      communitySubmissions: [{ id: 'comm-1', summary: 'Community note', aadhaar: '123456789012' }],
      includeCommunitySubmissions: true,
      role: ROLES.EDITOR,
      exportedAt: DEFAULT_AS_OF,
    });
    expect(editorPayload.communitySubmissions).toHaveLength(1);
    expect(editorPayload.communitySubmissions[0].aadhaar).toBeUndefined();
  });
});

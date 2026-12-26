import { describe, expect, it } from 'vitest';
import { INITIAL_RECORDS } from './dataset.js';
import { buildRetentionExplorerGraph } from './explorerEngine.js';
import {
  ROLES,
  createCommunitySubmission,
  createEditorialReviewItem,
  exportExplorerJson,
  exportSchedulesCsv,
  normalizeRole,
  redactSensitiveText,
  stripForbiddenKeysDeep,
  transitionEditorialReview,
} from './governance.js';
import { DATA_LAYERS } from './schemas.js';

describe('governance, PII protection, layer isolation & editorial review (#5597)', () => {
  it('redacts Aadhaar, PAN, email, phone, IFSC, UPI, bank accounts, and personal names by default', () => {
    const raw =
      'Applicant: Rajesh Kumar (Aadhaar 2345 6789 0123, PAN ABCDE1234F, email rajesh@example.com, phone +91 9876543210, A/c no. 12345678901, IFSC SBIN0001234, UPI rajesh@okicici) mentioned by Shri Ramesh Patel.';
    const result = redactSensitiveText(raw);
    expect(result.hadSensitiveData).toBe(true);
    expect(result.sanitized).not.toContain('2345 6789 0123');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('rajesh@example.com');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('12345678901');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).not.toContain('rajesh@okicici');
    expect(result.sanitized).not.toContain('Rajesh Kumar');
    expect(result.sanitized).not.toContain('Ramesh Patel');
  });

  it('keeps community submissions isolated, scrubbed, and rejects out-of-scope legal claims', () => {
    const rejected = createCommunitySubmission({
      summary: 'This portal makes a legally binding determination for our record.',
    });
    expect(rejected.ok).toBe(false);

    const accepted = createCommunitySubmission({
      recordClassId: 'rc-pmc-sanitation-logs',
      summary: 'Citizen contact 9876543210 saw a noticeboard weeding memo at Ward 12 office.',
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.submission.dataLayer).toBe(DATA_LAYERS.COMMUNITY);
    expect(accepted.submission.isOfficialSource).toBe(false);
    expect(accepted.submission.verifiedOfficial).toBe(false);
    expect(accepted.submission.hadSensitiveData).toBe(true);
    expect(accepted.submission.triageStatus).toBe('queued_sensitive_hold');
    expect(accepted.submission.summary).toContain('[REDACTED-PHONE]');
  });

  it('fails closed to public_viewer and enforces editorial review queue transitions', () => {
    expect(normalizeRole('superadmin_invalid')).toBe(ROLES.PUBLIC_VIEWER);

    const created = createEditorialReviewItem({
      targetRecordId: 'rc-tn-hospital-opd-mlc',
      issueType: 'stale_verification',
      summary: 'G.O. PDF link stale (>180 days); re-verify against tn.gov.in.',
    });
    expect(created.ok).toBe(true);

    const denied = transitionEditorialReview(created.reviewItem, 'under_review', {
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(denied.ok).toBe(false);

    const step1 = transitionEditorialReview(created.reviewItem, 'under_review', {
      role: ROLES.REVIEWER,
      note: 'Checking tnhealth.tn.gov.in portal.',
    });
    expect(step1.ok).toBe(true);

    const resolveDeniedForReviewer = transitionEditorialReview(step1.reviewItem, 'resolved', {
      role: ROLES.REVIEWER,
    });
    expect(resolveDeniedForReviewer.ok).toBe(false);

    const step2 = transitionEditorialReview(step1.reviewItem, 'resolved', {
      role: ROLES.MAINTAINER,
      note: 'Updated primary link verified.',
    });
    expect(step2.ok).toBe(true);
    expect(step2.reviewItem.auditTrail.length).toBe(3);
  });

  it('neutralizes CSV formula prefixes and excludes unverified community submissions in JSON exports by default', () => {
    const graph = buildRetentionExplorerGraph(INITIAL_RECORDS, '2026-12-25T12:00:00Z');
    const dangerousChain = {
      ...graph.chains[0],
      recordClass: {
        ...graph.chains[0].recordClass,
        title: '=CMD("calc")',
      },
    };
    const csv = exportSchedulesCsv([dangerousChain]);
    expect(csv).toContain("'=CMD");

    const communitySub = createCommunitySubmission({
      summary: 'Notice posted outside municipal room 4.',
    }).submission;

    const publicJson = JSON.parse(
      exportExplorerJson({
        chains: graph.chains,
        editorialReviews: [],
        communitySubmissions: [communitySub],
      })
    );
    expect(publicJson.communitySubmissions).toBeUndefined();
    expect(publicJson.communitySubmissionsExcludedNote).toMatch(/excluded by default/i);

    const cleaned = stripForbiddenKeysDeep({
      ok: 'keep',
      aadhaar: 'drop',
      nested: { officialEndorsement: true },
    });
    expect(cleaned).toEqual({ ok: 'keep', nested: {} });
  });
});

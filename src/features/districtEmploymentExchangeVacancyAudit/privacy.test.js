import { describe, it, expect } from 'vitest';
import {
  applyEditorialTransition,
  buildEvidenceBundleJson,
  buildSanitizedObservation,
  canPerform,
  detectSensitiveContent,
  escapeCsvCell,
  findForbiddenKeysDeep,
  resolveEffectiveRole,
  stripForbiddenKeysDeep,
} from './privacy.js';

describe('districtEmploymentExchangeVacancyAudit privacy & editorial controls (#5617)', () => {
  it('detects and strips forbidden PII and out-of-scope keys recursively', () => {
    const sample = {
      id: 'doc-x',
      nested: {
        applicantName: 'Jane Doe',
        autoApply: true,
        safeField: 'public',
      },
      items: [{ aadhaarNumber: '1234-5678-9012', label: 'ok' }],
    };

    const hits = findForbiddenKeysDeep(sample);
    expect(hits).toContain('nested.applicantName');
    expect(hits).toContain('nested.autoApply');
    expect(hits).toContain('items[0].aadhaarNumber');

    const cleaned = stripForbiddenKeysDeep(sample);
    expect(findForbiddenKeysDeep(cleaned)).toEqual([]);
    expect(cleaned.nested.safeField).toBe('public');
  });

  it('redacts emails, phones, Aadhaar, PAN, IFSC, UPI, registration IDs, and labeled names', () => {
    const input =
      'Candidate Name: Ramesh Kumar, email test@example.org, phone 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@oksbi, ID EXCH-LKO-2026-0011.';
    const res = detectSensitiveContent(input);
    expect(res.hasSensitive).toBe(true);
    expect(res.redacted).not.toContain('Ramesh Kumar');
    expect(res.redacted).not.toContain('test@example.org');
    expect(res.redacted).not.toContain('9876543210');
    expect(res.redacted).not.toContain('1234 5678 9012');
    expect(res.redacted).not.toContain('ABCDE1234F');
    expect(res.redacted).not.toContain('SBIN0001234');
    expect(res.redacted).not.toContain('user@oksbi');
    expect(res.redacted).not.toContain('EXCH-LKO-2026-0011');
  });

  it('fails closed to public_viewer for unknown roles and guards editorial transitions', () => {
    expect(resolveEffectiveRole('superadmin')).toBe('public_viewer');
    expect(canPerform('superadmin', 'ingest_records')).toBe(false);
    expect(canPerform('public_viewer', 'triage_editorial')).toBe(false);
    expect(canPerform('reviewer', 'triage_editorial')).toBe(true);
    expect(canPerform('reviewer', 'ingest_records')).toBe(false);
    expect(canPerform('editor', 'ingest_records')).toBe(true);

    const obs = buildSanitizedObservation({
      targetRecordId: 'doc-pune-001-notice',
      category: 'conflict_report',
      summary: 'Notice mentions 18 posts while employer note cites 12 posts. Call 9876543210.',
      referenceUrl: 'https://rojgar.mahaswayam.gov.in/?token=secret',
    });

    expect(obs.ok).toBe(true);
    expect(obs.item.dataLayer).toBe('community_submitted');
    expect(obs.item.isOfficialRecord).toBe(false);
    expect(obs.item.verified).toBe(false);
    expect(obs.item.sensitiveContentDetected).toBe(true);
    expect(obs.item.referenceUrl).toBe('https://rojgar.mahaswayam.gov.in/');

    // Viewer blocked
    const denied = applyEditorialTransition(obs.item, {
      targetStatus: 'under_review',
      role: 'public_viewer',
      note: 'Trying to review without permissions.',
    });
    expect(denied.ok).toBe(false);

    // Corrigendum resolution requires official HTTPS URL
    const missingUrl = applyEditorialTransition(obs.item, {
      targetStatus: 'under_review',
      role: 'reviewer',
      note: 'Checked notice discrepancy between exchange and employer.',
    });
    expect(missingUrl.ok).toBe(true);

    const invalidResolve = applyEditorialTransition(missingUrl.item, {
      targetStatus: 'resolved_by_corrigendum',
      role: 'reviewer',
      note: 'Resolved without linking an official corrigendum URL.',
      resolutionUrl: 'https://example.com/fake',
    });
    expect(invalidResolve.ok).toBe(false);

    const resolved = applyEditorialTransition(missingUrl.item, {
      targetStatus: 'resolved_by_corrigendum',
      role: 'reviewer',
      note: 'Verified against updated official corrigendum published online.',
      resolutionUrl: 'https://rojgar.mahaswayam.gov.in/',
    });
    expect(resolved.ok).toBe(true);
    expect(resolved.auditEntry.actorRole).toBe('reviewer');
    expect(resolved.auditEntry.hasOfficialResolutionUrl).toBe(true);

    // Terminal state cannot transition further
    const terminal = applyEditorialTransition(resolved.item, {
      targetStatus: 'under_review',
      role: 'maintainer',
      note: 'Attempting to reopen resolved observation.',
    });
    expect(terminal.ok).toBe(false);
  });

  it('neutralizes CSV formulas and excludes unverified observations by default in JSON bundles', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');

    const publicBundle = JSON.parse(
      buildEvidenceBundleJson({
        timelines: [{ id: 'prog-1', applicantName: 'Secret Name', title: 'Test' }],
        communityObservations: [{ id: 'obs-1', summary: 'Unverified note' }],
        includeCommunityObservations: true,
        role: 'public_viewer',
      }),
    );
    expect(publicBundle.isOfficialDecision).toBe(false);
    expect(publicBundle.certifiesCompliance).toBe(false);
    expect(publicBundle.submitsApplications).toBe(false);
    expect(publicBundle.communityObservations).toEqual([]);
    expect(publicBundle.officialAndDerivedTimelines[0].applicantName).toBeUndefined();

    const reviewerBundle = JSON.parse(
      buildEvidenceBundleJson({
        timelines: [{ id: 'prog-1', title: 'Test' }],
        communityObservations: [{ id: 'obs-1', summary: 'Unverified note' }],
        includeCommunityObservations: true,
        role: 'reviewer',
      }),
    );
    expect(reviewerBundle.communityObservations).toHaveLength(1);
    expect(reviewerBundle.communityObservations[0].isOfficialRecord).toBe(false);
  });
});

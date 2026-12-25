import { describe, expect, it } from 'vitest';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  canPerformRoleAction,
  promoteCorrectionToOfficialUpdate,
  redactHealthAndPiiText,
  sanitizeCorrectionSubmission,
  sanitizeCsvCell,
  transitionReviewStatus,
} from './governance.js';
import { DISTRICT_HEALTH_REFERRAL_SEED } from './dataset.js';

describe('districtHealthReferralNetwork governance & privacy', () => {
  it('enforces least-privilege role permissions and fails closed on unknown roles', () => {
    expect(canPerformRoleAction('public_viewer', 'read_directory')).toBe(true);
    expect(canPerformRoleAction('public_viewer', 'triage_review')).toBe(false);
    expect(canPerformRoleAction('reviewer', 'triage_review')).toBe(true);
    expect(canPerformRoleAction('reviewer', 'promote_official_update')).toBe(false);
    expect(canPerformRoleAction('editor', 'promote_official_update')).toBe(true);
    expect(canPerformRoleAction('unknown_role', 'promote_official_update')).toBe(false);
    expect(canPerformRoleAction('unknown_role', 'read_directory')).toBe(true);
  });

  it('redacts PHI/PII/clinical cues and auto-holds sensitive submissions', () => {
    const redacted = redactHealthAndPiiText(
      'Patient Ramesh Kumar phone 9876543210 email test@example.com ABHA 12-3456-7890-1234 has chest pain',
    );
    expect(redacted.redactionApplied).toBe(true);
    expect(redacted.containsClinicalCue).toBe(true);
    expect(redacted.sanitized).not.toContain('9876543210');
    expect(redacted.sanitized).not.toContain('test@example.com');
    expect(redacted.sanitized).not.toContain('12-3456-7890-1234');
    expect(redacted.sanitized).toContain('[REDACTED_PHONE]');
    expect(redacted.sanitized).toContain('[REDACTED_EMAIL]');

    const held = sanitizeCorrectionSubmission({
      title: 'Complaint for Mr. Ajay Patil',
      summary: 'Contact 9876543210 about my lab report',
      referenceUrl: 'https://unofficial.example.com/note',
    });
    expect(held.redactionApplied).toBe(true);
    expect(held.communityReport.status).toBe('held_sensitive');
    expect(held.reviewItem.status).toBe('held_sensitive');
    expect(held.urlRejected).toBe(true);
    expect(held.communityReport.referenceUrl).toBe('');
    expect(held.communityReport.isOfficialRecord).toBe(false);
  });

  it('supports audited review transitions and requires editor + official URL to promote', () => {
    const sub = sanitizeCorrectionSubmission(
      {
        id: 'comm-clean',
        title: 'Updated signage schedule',
        summary: 'Posted schedule shifted to Tue/Thu at Maval CHC registration desk.',
        targetRecordId: 'doc-mh-chc-usg-stale',
        referenceUrl: 'https://arogya.maharashtra.gov.in/new-schedule.pdf',
      },
      '2026-12-20T10:00:00Z',
    );
    expect(sub.communityReport.status).toBe('submitted');

    const denied = transitionReviewStatus(sub.reviewItem, 'verify_for_update', 'public_viewer');
    expect(denied.ok).toBe(false);

    const verified = transitionReviewStatus(
      sub.reviewItem,
      'verify_for_update',
      'reviewer',
      'Verified against district PDF circular.',
      '2026-12-21T10:00:00Z',
    );
    expect(verified.ok).toBe(true);
    expect(verified.reviewItem.status).toBe('verified_for_update');
    expect(verified.reviewItem.auditTrail).toHaveLength(2);

    const promotedDenied = promoteCorrectionToOfficialUpdate(
      DISTRICT_HEALTH_REFERRAL_SEED.documents,
      verified.reviewItem,
      {
        id: 'doc-mh-chc-usg-stale',
        seriesId: 'series-mh-maval-usg',
        title: 'Maval CHC / FRU Scheduled Ultrasound Notice (2026-27)',
        documentType: 'service_schedule',
        authorityId: 'auth-mh-dhs',
        locationId: 'loc-mh-pune-maval',
        reportingPeriodId: 'rp-2026-q4',
        version: '1.1.0',
        lastVerifiedDate: '2026-12-21',
        sourceUrl: 'https://example.org/not-official.pdf',
      },
      'editor',
    );
    expect(promotedDenied.ok).toBe(false);

    const promotedOk = promoteCorrectionToOfficialUpdate(
      DISTRICT_HEALTH_REFERRAL_SEED.documents,
      verified.reviewItem,
      {
        id: 'doc-mh-chc-usg-stale',
        seriesId: 'series-mh-maval-usg',
        title: 'Maval CHC / FRU Scheduled Ultrasound Notice (2026-27)',
        documentType: 'service_schedule',
        authorityId: 'auth-mh-dhs',
        locationId: 'loc-mh-pune-maval',
        reportingPeriodId: 'rp-2026-q4',
        version: '1.1.0',
        publishedAt: '2026-12-20T09:00:00Z',
        retrievedAt: '2026-12-21T09:00:00Z',
        lastVerifiedDate: '2026-12-21',
        sourceUrl: 'https://arogya.maharashtra.gov.in/maval-usg-v1-1.pdf',
        summary: 'Updated Tue/Thu scheduled ultrasound circular.',
      },
      'editor',
    );
    expect(promotedOk.ok).toBe(true);
    expect(promotedOk.ingestStatus).toBe('updated');
    expect(promotedOk.reviewItem.status).toBe('promoted');
  });

  it('neutralizes spreadsheet formula injection in CSV exports and strips PHI/community from default JSON', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe(`"'=CMD|calc"`);
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    const csv = buildSafeCsvExport(
      [{ name: '@attack', val: 'safe' }],
      [
        { key: 'name', label: 'Name' },
        { key: 'val', label: 'Value' },
      ],
    );
    expect(csv).toContain(`"'@attack"`);

    const poisonedDataset = {
      ...DISTRICT_HEALTH_REFERRAL_SEED,
      authorities: [
        { ...DISTRICT_HEALTH_REFERRAL_SEED.authorities[0], patientName: 'ShouldBeStripped' },
      ],
    };
    const defaultJson = JSON.parse(buildSafeJsonExport(poisonedDataset));
    expect(defaultJson.communityReports).toBeUndefined();
    expect(defaultJson.authorities[0].patientName).toBeUndefined();

    const editorJson = JSON.parse(
      buildSafeJsonExport(poisonedDataset, { includeCommunity: true, role: 'editor' }),
    );
    expect(editorJson.communityReports.length).toBeGreaterThan(0);
  });
});

import { describe, expect, it } from 'vitest';
import {
  EDITORIAL_STATUS,
  ROLES,
  buildSafeCsvExport,
  buildSafeJsonExport,
  canPerformAction,
  createCorrectionRequest,
  createSanitizedCommunityReport,
  escapeCsvCell,
  redactStudentAndPiiText,
  transitionEditorialStatus,
} from './governance.js';
import { HOSTEL_MESS_DATASET } from './dataset.js';
import { buildEnrichedContractRows } from './explorerEngine.js';

describe('hostelMessContractExplorer privacy, editorial review & safe exports', () => {
  it('redacts student identities, roll/room numbers, phone, email, Aadhaar, PAN, and IFSC', () => {
    const raw =
      'Student: Rohan Kumar, Roll No: CS24-108, Room No: B-214, email rohan@example.edu, phone 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234 reported cold dal.';
    const res = redactStudentAndPiiText(raw);
    expect(res.containedSensitiveData).toBe(true);
    expect(res.sanitizedText).not.toContain('Rohan Kumar');
    expect(res.sanitizedText).not.toContain('CS24-108');
    expect(res.sanitizedText).not.toContain('B-214');
    expect(res.sanitizedText).not.toContain('rohan@example.edu');
    expect(res.sanitizedText).not.toContain('9876543210');
    expect(res.sanitizedText).not.toContain('1234 5678 9012');
    expect(res.sanitizedText).not.toContain('ABCDE1234F');
    expect(res.sanitizedText).not.toContain('SBIN0001234');
    expect(res.sanitizedText).toContain('cold dal');
  });

  it('auto-holds community reports containing redacted PII and keeps them non-official', () => {
    const created = createSanitizedCommunityReport(
      {
        assetId: 'asset-ka-yelahanka',
        category: 'meal_timing',
        summary: 'Student: Amit Verma reported dinner started 40 minutes late on Tuesday.',
        observedDate: '2026-12-20',
      },
      HOSTEL_MESS_DATASET.assets.map((a) => a.id),
      '2026-12-25',
    );
    expect(created.ok).toBe(true);
    expect(created.report.provenance).toBe('community');
    expect(created.report.isOfficialFinding).toBe(false);
    expect(created.report.editorialStatus).toBe(EDITORIAL_STATUS.HELD_SENSITIVE);
    expect(created.report.summary).not.toContain('Amit Verma');
  });

  it('enforces role permissions and valid editorial state transitions', () => {
    const item = HOSTEL_MESS_DATASET.editorialReviews[0];
    expect(canPerformAction(ROLES.PUBLIC_VIEWER, 'triage_review')).toBe(false);
    expect(canPerformAction(ROLES.REVIEWER, 'triage_review')).toBe(true);

    const denied = transitionEditorialStatus(item, EDITORIAL_STATUS.APPROVED_PUBLIC, ROLES.PUBLIC_VIEWER);
    expect(denied.ok).toBe(false);

    const allowed = transitionEditorialStatus(
      item,
      EDITORIAL_STATUS.NEEDS_EVIDENCE,
      ROLES.REVIEWER,
      'Requested clarification letter from district office.',
      '2026-12-25',
    );
    expect(allowed.ok).toBe(true);
    expect(allowed.review.status).toBe(EDITORIAL_STATUS.NEEDS_EVIDENCE);
    expect(allowed.review.auditTrail.length).toBe(item.auditTrail.length + 1);
  });

  it('validates correction requests strictly', () => {
    const bad = createCorrectionRequest({
      targetRecordId: 'doc-up-l-ctr',
      description: 'Updated circular available on portal.',
      evidenceUrl: 'http://insecure.example.com',
    });
    expect(bad.ok).toBe(false);

    const good = createCorrectionRequest({
      targetRecordId: 'doc-up-l-ctr',
      issueType: 'stale_or_missing',
      description: 'Updated 2026-27 tender notification has been published on state portal.',
      evidenceUrl: 'https://socialwelfareup.upsdc.gov.in/',
    });
    expect(good.ok).toBe(true);
    expect(good.correction.status).toBe(EDITORIAL_STATUS.PENDING_REVIEW);
  });

  it('produces formula-safe CSV exports and strips PII/community by default in JSON exports', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");

    const rows = buildEnrichedContractRows(HOSTEL_MESS_DATASET, '2026-12-25');
    const csv = buildSafeCsvExport(rows);
    expect(csv).toContain('Contract ID,Hostel Name,State,District');
    expect(csv).toContain('ctr-mh-pune-2026');

    const publicJson = JSON.parse(
      buildSafeJsonExport(
        {
          ...HOSTEL_MESS_DATASET,
          assets: [...HOSTEL_MESS_DATASET.assets],
        },
        { includeCommunity: true, role: ROLES.PUBLIC_VIEWER },
      ),
    );
    // Public viewer cannot export unverified community reports
    expect(publicJson.exportMeta.includesCommunitySubmissions).toBe(false);
    expect(publicJson.communityReports).toBeUndefined();

    const editorJson = JSON.parse(
      buildSafeJsonExport(HOSTEL_MESS_DATASET, {
        includeCommunity: true,
        role: ROLES.EDITOR,
      }),
    );
    expect(editorJson.exportMeta.includesCommunitySubmissions).toBe(true);
    expect(editorJson.communityReports.length).toBeGreaterThan(0);
  });
});

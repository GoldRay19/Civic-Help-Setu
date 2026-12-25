import { describe, expect, it } from 'vitest';
import {
  CHILDCARE_AUTHORITIES,
  CHILDCARE_FACILITIES,
  FIXTURE_REFERENCE_NOW,
  INSPECTION_AND_COMPLIANCE_RECORDS,
  MODERATED_COMMUNITY_FEEDBACK_FIXTURES,
} from './__fixtures__/publicChildcareFixtures.js';
import {
  buildAuditableCorrectionLedger,
  buildChildcareExplorerSnapshot,
  buildFeedbackAndCorrectionSummary,
  buildPrintableChildcareConcernPacket,
  evaluateSourceStatus,
  ingestOfficialInspectionOrNotice,
  isOfficialChildcareUrl,
  projectPublicCommunityFeedback,
  projectPublicFacilityProfile,
  projectPublicInspectionRecord,
  scanChildPrivacyAndSensitiveInput,
  validateAuthorityRecord,
  validateChildcareFacilityRecord,
  validateCommunityFeedbackRecord,
  validateInspectionSummaryRecord,
} from './publicChildcareExplorerModel.js';

describe('publicChildcareExplorerModel (#4900)', () => {
  it('validates all curated official authorities, facilities, inspections, and moderated feedback fixtures', () => {
    for (const auth of CHILDCARE_AUTHORITIES) {
      expect(validateAuthorityRecord(auth, { now: FIXTURE_REFERENCE_NOW }), auth.id).toEqual([]);
    }
    for (const fac of CHILDCARE_FACILITIES) {
      expect(validateChildcareFacilityRecord(fac, { now: FIXTURE_REFERENCE_NOW }), fac.id).toEqual([]);
    }
    for (const ins of INSPECTION_AND_COMPLIANCE_RECORDS) {
      expect(validateInspectionSummaryRecord(ins, { now: FIXTURE_REFERENCE_NOW }), ins.id).toEqual([]);
    }
    for (const fb of MODERATED_COMMUNITY_FEEDBACK_FIXTURES) {
      expect(validateCommunityFeedbackRecord(fb), fb.id).toEqual([]);
    }
  });

  it('enforces official .gov.in / .nic.in HTTPS URL provenance', () => {
    expect(isOfficialChildcareUrl('https://wcd.nic.in/palna')).toBe(true);
    expect(isOfficialChildcareUrl('https://balvikasup.gov.in/')).toBe(true);
    expect(isOfficialChildcareUrl('http://wcd.nic.in/')).toBe(false);
    expect(isOfficialChildcareUrl('https://example.com/creche')).toBe(false);
    expect(isOfficialChildcareUrl('https://user:pass@wcd.nic.in/')).toBe(false);
  });

  it('blocks child names, child images/videos, individual attendance logs, DOBs, and PII', () => {
    const unsafeSamples = [
      { details: "Child's name: Aarav Sharma was marked present" },
      { details: 'Uploaded child photo from classroom CCTV' },
      { details: 'Daily attendance register shows 18 kids present today: list attached' },
      { details: 'Child DOB 2023-05-12 and immunization card check' },
      { details: 'Parent phone 9876543210 or Aadhaar 1234 5678 9012' },
      { details: 'data:image/png;base64,' + 'A'.repeat(40) },
      { childNames: ['Riya'], details: 'Clean water available' },
      { attendanceList: [{ status: 'present' }], details: 'Facility open' },
    ];

    for (const sample of unsafeSamples) {
      const result = scanChildPrivacyAndSensitiveInput(sample);
      expect(result.safe).toBe(false);
      expect(result.findings.length).toBeGreaterThan(0);
    }

    const clean = scanChildPrivacyAndSensitiveInput({
      details: 'Ground-floor ramp and filtered drinking water point verified at Palna centre.',
    });
    expect(clean.safe).toBe(true);
  });

  it('evaluates exact freshness, stale, expired, and broken link boundaries', () => {
    const baseSource = {
      sourceTitle: 'Test Notice',
      issuingAuthority: 'MWCD',
      sourceUrl: 'https://wcd.nic.in/',
      publishedAt: '2026-09-01',
      verifiedAt: '2026-09-01T00:00:00Z',
      freshnessDays: 90,
      linkStatus: 'active',
    };

    const at90Days = Date.parse('2026-09-01T00:00:00Z') + 90 * 86400000;
    expect(evaluateSourceStatus(baseSource, { now: at90Days }).status).toBe('current');

    const justPast90Days = at90Days + 1;
    expect(evaluateSourceStatus(baseSource, { now: justPast90Days }).status).toBe('stale');

    const expiredAt = Date.parse('2026-10-01T00:00:00Z');
    expect(
      evaluateSourceStatus(baseSource, { now: expiredAt, effectiveTo: '2026-09-30' }).status
    ).toBe('expired');

    expect(
      evaluateSourceStatus({ ...baseSource, linkStatus: 'broken' }, { now: at90Days }).status
    ).toBe('broken_link');
  });

  it('ingests legally published inspection notices, archives superseded notices, and flags conflicts', () => {
    const prior = [
      {
        id: 'ins-test-1',
        facilityId: 'up-lko-alambagh-awcc-01',
        authorityId: 'up-icds-lucknow',
        originType: 'official_record',
        noticeType: 'safety_rectification_notice',
        summaryOutcome: 'remediation_directed',
        legallyPublished: true,
        inspectionDate: '2026-10-01',
        correctiveDeadline: '2026-11-01',
        dataStatus: 'supported',
        summaryText: 'Fire safety signage missing.',
        keyFindings: ['Fire safety signage missing'],
        corrects: null,
        source: {
          sourceTitle: 'Notice 1',
          issuingAuthority: 'DPO Lucknow',
          sourceUrl: 'https://balvikasup.gov.in/',
          publishedAt: '2026-10-02',
          verifiedAt: '2026-12-01T00:00:00Z',
          freshnessDays: 90,
          linkStatus: 'active',
        },
      },
    ];

    const superseding = {
      ...prior[0],
      id: 'ins-test-2',
      noticeType: 'restoration_clearance',
      summaryOutcome: 'compliant',
      inspectionDate: '2026-11-05',
      correctiveDeadline: null,
      summaryText: 'Rectification confirmed complete.',
      keyFindings: ['Signage installed'],
      corrects: 'ins-test-1',
    };

    const res = ingestOfficialInspectionOrNotice(prior, superseding, { now: FIXTURE_REFERENCE_NOW });
    expect(res.ok).toBe(true);
    expect(res.ingestedRecord.isChangedNotice).toBe(true);
    const archivedOld = res.records.find((r) => r.id === 'ins-test-1');
    expect(archivedOld.archived).toBe(true);
    expect(archivedOld.archivedBecause).toBe('corrected');

    const conflictIncoming = {
      ...prior[0],
      id: 'ins-test-3',
      noticeType: 'restoration_clearance',
      summaryOutcome: 'minor_deficiencies_noted',
      inspectionDate: '2026-11-05',
      corrects: null,
    };
    const conflictRes = ingestOfficialInspectionOrNotice(res.records, conflictIncoming, {
      now: FIXTURE_REFERENCE_NOW,
    });
    expect(conflictRes.ok).toBe(true);
    expect(conflictRes.ingestedRecord.conflictFlag).toBe(true);
    expect(conflictRes.alerts.some((a) => /Conflicting/i.test(a))).toBe(true);
  });

  it('strips unexpected or child-level properties via strict public projections and suppresses small counts (<5)', () => {
    const facProj = projectPublicFacilityProfile({
      ...CHILDCARE_FACILITIES[0],
      enrolledChildren: ['Child A'],
      attendanceList: ['2026-12-01'],
    });
    expect(facProj.enrolledChildren).toBeUndefined();
    expect(facProj.attendanceList).toBeUndefined();
    expect(facProj.originType).toBe('official_record');

    const insProj = projectPublicInspectionRecord({
      ...INSPECTION_AND_COMPLIANCE_RECORDS[1],
      childPhoto: 'secret.jpg',
    });
    expect(insProj.childPhoto).toBeUndefined();
    expect(insProj.originType).toBe('official_record');

    const fbProj = projectPublicCommunityFeedback({
      ...MODERATED_COMMUNITY_FEEDBACK_FIXTURES[0],
      submitterEmail: 'parent@example.com',
    });
    expect(fbProj.submitterEmail).toBeUndefined();
    expect(fbProj.originType).toBe('user_submitted');
    expect(fbProj.moderated).toBe(true);

    const summary = buildFeedbackAndCorrectionSummary(MODERATED_COMMUNITY_FEEDBACK_FIXTURES);
    expect(summary.totalSubmissions).toBe(2);
    expect(summary.byKind.community_feedback.suppressed).toBe(true);
    expect(summary.byKind.community_feedback.display).toBe('< 5');
    expect(summary.byKind.community_feedback.count).toBeNull();
  });

  it('filters snapshot by jurisdiction, accessibility, age range, freshness, and builds printable concern packet', () => {
    const tnSnapshot = buildChildcareExplorerSnapshot({
      authorities: CHILDCARE_AUTHORITIES,
      facilities: CHILDCARE_FACILITIES,
      inspections: INSPECTION_AND_COMPLIANCE_RECORDS,
      communityFeedback: MODERATED_COMMUNITY_FEEDBACK_FIXTURES,
      filters: { state: 'Tamil Nadu', accessibilityFeature: 'disabilityInclusionReady' },
      now: FIXTURE_REFERENCE_NOW,
    });

    expect(tnSnapshot.facilities).toHaveLength(1);
    expect(tnSnapshot.facilities[0].id).toBe('tn-che-adyar-municipal-03');
    expect(tnSnapshot.facilities[0].latestInspection.source.sourceUrl).toBe('https://icds.tn.nic.in/');

    const packet = buildPrintableChildcareConcernPacket({
      facility: tnSnapshot.facilities[0],
      authority: tnSnapshot.facilities[0].authority,
      latestInspection: tnSnapshot.facilities[0].latestInspection,
      concernCategory: 'accessibility_mismatch',
      observationNote: 'Ramp handrail check requested with parent phone 9876543210.',
      checkedChecklistIds: ['verify-operating-authority'],
    });

    expect(packet).toContain('Adyar Zone-XIII');
    expect(packet).toContain('https://icds.tn.nic.in/');
    expect(packet).toContain('Childline 1098');
    expect(packet).not.toContain('9876543210');

    const ledger = buildAuditableCorrectionLedger([
      {
        id: 'a-1',
        recordId: 'PCC-1234',
        timestamp: '2026-12-20T10:00:00Z',
        previousStatus: 'pending_review',
        nextStatus: 'approved',
        reason: 'Verified privacy-safe observation.',
        reviewerId: 'mod_1',
        jurisdictionLabel: 'Chennai, Tamil Nadu',
        schemeYear: '2026-27',
      },
    ]);
    expect(ledger[0].originType).toBe('user_submitted');
    expect(ledger[0].officialRecordsUnchanged).toBe(true);
  });
});

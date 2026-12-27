import { describe, expect, it } from 'vitest';
import {
  ACCOUNTABILITY_STAGES,
  AUTHORITATIVE_SOURCES,
  JURISDICTIONS,
  SYNTHETIC_SEED_RECORDS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  AccountabilityError,
  addReviewerNote,
  assertPrivacySafe,
  buildPrintableSummary,
  checkJurisdictionBoundary,
  computeChecklistProgress,
  createDefectRecord,
  detectDuplicateRecords,
  evaluateSourceFreshness,
  isOfficialHttpsUrl,
  recordSourceAmendment,
  redactSensitiveText,
  transitionAccountabilityStage,
} from './accountabilityEngine.js';

describe('playgroundSafetyAccountability engine (#6089)', () => {
  it('accepts only allowlisted HTTPS government source URLs', () => {
    expect(isOfficialHttpsUrl('https://bbmp.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://cpwd.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://bbmp.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/fake')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('data:text/html,<script>1</script>')).toBe(false);
  });

  it('evaluates source freshness, expiry, incomplete, conflicting, and unavailable statuses', () => {
    const fresh = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-bbmp-parks-portal');
    expect(evaluateSourceFreshness(fresh, '2026-12-27').effectiveStatus).toBe(
      VERIFICATION_STATUSES.VERIFIED
    );
    // Past staleAfterDays (120d) becomes stale automatically.
    const expired = evaluateSourceFreshness(fresh, '2027-06-15');
    expect(expired.effectiveStatus).toBe(VERIFICATION_STATUSES.STALE);
    expect(expired.isStale).toBe(true);
    expect(expired.needsReview).toBe(true);

    const incomplete = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-ndmc-horticulture-incomplete');
    expect(evaluateSourceFreshness(incomplete, '2026-12-27').effectiveStatus).toBe(
      VERIFICATION_STATUSES.INCOMPLETE
    );
    expect(evaluateSourceFreshness(incomplete, '2026-12-27').missingFields).toContain('lastVerifiedAt');

    const conflict = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-bbmp-inspection-cycle-conflict');
    expect(evaluateSourceFreshness(conflict, '2026-12-27').effectiveStatus).toBe(
      VERIFICATION_STATUSES.CONFLICTING
    );

    const unavailable = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-public-work-order-feed-unavailable');
    expect(evaluateSourceFreshness(unavailable, '2026-12-27').effectiveStatus).toBe(
      VERIFICATION_STATUSES.UNAVAILABLE
    );
  });

  it('preserves amendment history and enforces reviewer role on source edits', () => {
    const src = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-ndmc-horticulture-incomplete');
    expect(() =>
      recordSourceAmendment(src, {
        nextStatus: VERIFICATION_STATUSES.VERIFIED,
        note: 'Verified directly on official portal',
        actorRole: 'resident',
        newLastVerifiedAt: '2026-12-27',
      })
    ).toThrowError(AccountabilityError);

    const amended = recordSourceAmendment(src, {
      nextStatus: VERIFICATION_STATUSES.VERIFIED,
      note: 'Checked NDMC Horticulture notice on official site.',
      actorRole: 'reviewer',
      newLastVerifiedAt: '2026-12-27',
      referenceDate: '2026-12-27',
    });
    expect(amended.amendmentHistory).toHaveLength(src.amendmentHistory.length + 1);
    expect(amended.verificationStatus).toBe(VERIFICATION_STATUSES.VERIFIED);
    expect(amended.amendmentHistory[0].status).toBe(VERIFICATION_STATUSES.INCOMPLETE);
  });

  it('separates jurisdiction boundaries and computes required vs optional checklist progress', () => {
    const bbmpProgress = computeChecklistProgress('IN-KA-BLR-BBMP', ['bbmp-park-ward', 'bbmp-cordon-note']);
    expect(bbmpProgress.requiredDone).toBe(1);
    expect(bbmpProgress.requiredTotal).toBe(3);
    expect(bbmpProgress.optionalDone).toBe(1);
    expect(bbmpProgress.requiredComplete).toBe(false);

    const boundary = checkJurisdictionBoundary('IN-KA-BLR-BBMP', SYNTHETIC_SEED_RECORDS);
    expect(boundary.matchingCount).toBe(1);
    expect(boundary.hasMixedAuthorities).toBe(true);
    expect(boundary.distinctJurisdictions.length).toBeGreaterThanOrEqual(3);

    expect(() =>
      createDefectRecord(
        {
          jurisdictionId: 'IN-KA-BLR-BBMP',
          parkId: 'park_ka_blr_001', // Cubbon Park belongs to IN-KA-HORT!
          parkName: 'Cubbon Park',
          equipmentCategory: 'swings',
          defectSummary: 'Broken swing seat plank near main gate.',
          observedDate: '2026-12-20',
        },
        { referenceDate: '2026-12-27' }
      )
    ).toThrow(/Switch authority boundary/);
  });

  it('rejects invalid, incomplete, and future-dated records', () => {
    expect(() =>
      createDefectRecord(
        {
          jurisdictionId: 'IN-KA-BLR-BBMP',
          parkName: 'AB',
          equipmentCategory: 'swings',
          defectSummary: 'short',
          observedDate: '2028-01-01',
        },
        { referenceDate: '2026-12-27' }
      )
    ).toThrowError(AccountabilityError);
  });

  it('blocks PII, credentials, child identifiers, media payloads, and redirects emergencies to 112', () => {
    const badInputs = [
      { defectSummary: 'Contact 9876543210 for repair details' },
      { defectSummary: 'Email test.person@example.org for photos' },
      { defectSummary: 'Aadhaar 1234 5678 9012 posted here' },
      { defectSummary: 'PAN ABCDE1234F written on note' },
      { defectSummary: 'OTP: 482910 received yesterday' },
      { defectSummary: 'password=secretValue123' },
      { defectSummary: 'See photo child_face.jpg attached' },
      { defectSummary: 'data:image/png;base64,iVBORw0KGgo=' },
      { defectSummary: 'My son Aarav slipped near swing' },
      { defectSummary: 'Student age 7 years hurt arm' },
    ];
    for (const sample of badInputs) {
      expect(() => assertPrivacySafe(sample)).toThrowError(AccountabilityError);
    }

    let emergencyErr = null;
    try {
      assertPrivacySafe({ defectSummary: 'Child is bleeding near broken slide' });
    } catch (err) {
      emergencyErr = err;
    }
    expect(emergencyErr?.code).toBe('EMERGENCY_REDIRECT');
    expect(emergencyErr?.message).toContain('112');
  });

  it('detects duplicate playground defect submissions and allows explicit override', () => {
    const candidate = {
      jurisdictionId: 'IN-KA-BLR-BBMP',
      parkId: 'park_ka_blr_002',
      parkName: 'Madhavan Park (Ward 143)',
      equipmentCategory: 'slides',
      defectSummary: 'Top ladder guardrail bolt loose and shaking on steel slide.',
      observedDate: '2026-12-09',
    };
    const matches = detectDuplicateRecords(candidate, SYNTHETIC_SEED_RECORDS);
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].recordId).toBe('PSA-DEMO-201');

    expect(() =>
      createDefectRecord(candidate, {
        existingRecords: SYNTHETIC_SEED_RECORDS,
        referenceDate: '2026-12-27',
      })
    ).toThrow(/Possible duplicate/);

    const allowed = createDefectRecord(candidate, {
      existingRecords: SYNTHETIC_SEED_RECORDS,
      allowDuplicate: true,
      referenceDate: '2026-12-27',
    });
    expect(allowed.origin).toBe('user_entered');
    expect(allowed.isSyntheticExample).toBe(false);
    expect(allowed.auditTrail[0].note).toContain('PSA-DEMO-201');
  });

  it('enforces accountability stage transitions, role permissions, and closure evidence', () => {
    const created = createDefectRecord(
      {
        jurisdictionId: 'IN-KA-BLR-BBMP',
        parkName: 'Sample Ward Park',
        equipmentCategory: 'climbing_frame',
        defectSummary: 'Rusted lower rung bent sharply on climbing frame.',
        observedDate: '2026-12-21',
      },
      { referenceDate: '2026-12-27' }
    );

    // Resident can note isolation / cordon.
    const cordoned = transitionAccountabilityStage(
      created,
      {
        nextStage: ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION,
        note: 'Caution tape placed around lower frame by park caretaker.',
      },
      { actorRole: 'resident', referenceDate: '2026-12-27' }
    );
    expect(cordoned.safetyIsolated).toBe(true);

    // Resident cannot attach official inspection / work order / closure stages.
    expect(() =>
      transitionAccountabilityStage(
        cordoned,
        {
          nextStage: ACCOUNTABILITY_STAGES.INSPECTED,
          inspectionRef: 'INSP-01',
          authorityUnit: 'Parks Wing',
          note: 'Inspected hazard.',
        },
        { actorRole: 'resident', referenceDate: '2026-12-27' }
      )
    ).toThrowError(AccountabilityError);

    // Reviewer can advance through inspection -> work order -> closure with evidence.
    const inspected = transitionAccountabilityStage(
      cordoned,
      {
        nextStage: ACCOUNTABILITY_STAGES.INSPECTED,
        inspectionRef: 'INSP-2026-099',
        authorityUnit: 'BBMP Parks Engineering',
        note: 'Confirmed bent rung requires welding replacement.',
      },
      { actorRole: 'reviewer', referenceDate: '2026-12-27' }
    );

    const wo = transitionAccountabilityStage(
      inspected,
      {
        nextStage: ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
        workOrderRef: 'WO-2026-045',
        scope: 'Cut bent rung and weld powder-coated replacement bar.',
        note: 'Assigned to maintenance team.',
      },
      { actorRole: 'reviewer', referenceDate: '2026-12-27' }
    );

    expect(() =>
      transitionAccountabilityStage(
        wo,
        {
          nextStage: ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
          closureRef: 'CL-01',
          verifiedByUnit: 'BBMP Parks Engineering',
          checklistConfirmed: [],
          note: 'Closed without checklist.',
        },
        { actorRole: 'reviewer', referenceDate: '2026-12-27' }
      )
    ).toThrow(/at least one closure evidence check/);

    const closed = transitionAccountabilityStage(
      wo,
      {
        nextStage: ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
        closureRef: 'CL-2026-011',
        verifiedByUnit: 'BBMP Parks Engineering',
        checklistConfirmed: ['Weld smoothed with no sharp burrs', 'Load check passed'],
        note: 'Post-repair safety check documented.',
      },
      { actorRole: 'reviewer', referenceDate: '2026-12-27' }
    );

    // Terminal state rejects further transition.
    expect(() =>
      transitionAccountabilityStage(
        closed,
        { nextStage: ACCOUNTABILITY_STAGES.REPORTED, note: 'Reopen illegally' },
        { actorRole: 'reviewer' }
      )
    ).toThrow(/Cannot move/);

    const withNote = addReviewerNote(closed, {
      note: 'Audit log verified complete for local walkthrough.',
      actorRole: 'reviewer',
      referenceDate: '2026-12-27',
    });
    expect(withNote.reviewerNotes).toHaveLength(1);
    expect(withNote.auditTrail.at(-1).action).toBe('reviewer_note');
  });

  it('redacts sensitive patterns and keeps fixtures free of real personal data', () => {
    expect(redactSensitiveText('Aadhaar 1234 5678 9012, phone 9876543210, test@example.org')).toBe(
      'Aadhaar [REDACTED-ID], phone [REDACTED-PHONE], [REDACTED-EMAIL]'
    );

    const summary = buildPrintableSummary({
      jurisdictionId: 'IN-KA-BLR-BBMP',
      records: SYNTHETIC_SEED_RECORDS,
      sources: AUTHORITATIVE_SOURCES,
      checkedChecklistIds: ['bbmp-park-ward'],
      referenceDate: '2026-12-27',
    });
    expect(summary).toContain('NOT a government authority');
    expect(summary).toContain('BBMP Municipal');
    expect(summary).not.toMatch(/\b\d{4}\s\d{4}\s\d{4}\b/);
    expect(JURISDICTIONS.length).toBeGreaterThanOrEqual(4);
  });
});

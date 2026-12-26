import { describe, expect, it } from 'vitest';
import { createInitialAnalyzerDataset } from './dataset.js';
import {
  analyzeApplicantTransition,
  buildAnalyzerSnapshot,
  buildImmutableTimeline,
  buildLowBandwidthDigest,
  compareRuleVersions,
  evaluateJurisdictionBoundary,
  exportAnalyzerCsv,
  exportAnalyzerJson,
  searchAmendments,
} from './analyzerEngine.js';
import { APPLICANT_COHORTS, TRANSITION_OUTCOMES } from './schemas.js';

describe('stateWelfareRuleAmendmentAnalyzer engine (#5600)', () => {
  const dataset = createInitialAnalyzerDataset();
  const snapshot = buildAnalyzerSnapshot(dataset);

  it('cites BOTH rule versions and last-verified dates in every version comparison', () => {
    const diff = compareRuleVersions(snapshot, 'rv-mh-sjsa-v1', 'rv-mh-sjsa-v2');

    expect(diff.ok).toBe(true);
    expect(diff.citedVersions.base.versionCode).toBe('v1.0.0 (2024)');
    expect(diff.citedVersions.base.citation.referenceNumber).toBe('GR-SGY-2024/CR-41/SJSA');
    expect(diff.citedVersions.base.citation.lastVerifiedDate).toBe('2026-12-10');

    expect(diff.citedVersions.target.versionCode).toBe('v2.0.0 (2026)');
    expect(diff.citedVersions.target.citation.referenceNumber).toBe('GR-SGY-2026/CR-118/SJSA');
    expect(diff.citedVersions.target.citation.lastVerifiedDate).toBe('2026-12-10');

    const ceilingDiff = diff.fieldDiffs.find((d) => d.field.includes('Income Ceiling'));
    expect(ceilingDiff.changed).toBe(true);
    expect(ceilingDiff.priorValue).toContain('21,000');
    expect(ceilingDiff.amendedValue).toContain('50,000');
    expect(diff.immutableChangeHistory.length).toBeGreaterThanOrEqual(3);
  });

  it('enforces jurisdiction boundaries for out-of-state, excluded areas, and non-notified districts/ULBs', () => {
    const odJur = snapshot.maps.jurisdictionById.get('jur-od-priority-blocks');

    // Out-of-state applicant
    const crossState = evaluateJurisdictionBoundary(odJur, { stateCode: 'MH' });
    expect(crossState.inBoundary).toBe(false);
    expect(crossState.boundaryStatus).toBe('cross_state_excluded');

    // Explicitly excluded area
    const excluded = evaluateJurisdictionBoundary(odJur, {
      stateCode: 'OD',
      district: 'Out-of-State Temporary Arrivals',
    });
    expect(excluded.inBoundary).toBe(false);
    expect(excluded.boundaryStatus).toBe('district_excluded');

    // Non-notified district inside OD
    const outsideDistrict = evaluateJurisdictionBoundary(odJur, {
      stateCode: 'OD',
      district: 'Sambalpur',
    });
    expect(outsideDistrict.inBoundary).toBe(false);
    expect(outsideDistrict.officialConfirmationRequired).toBe(true);

    // Non-notified ULB scope
    const nonNotifiedUlb = evaluateJurisdictionBoundary(odJur, {
      stateCode: 'OD',
      district: 'Khordha',
      urbanRuralType: 'urban_non_notified',
    });
    expect(nonNotifiedUlb.inBoundary).toBe(false);

    // Valid notified district
    const valid = evaluateJurisdictionBoundary(odJur, {
      stateCode: 'OD',
      district: 'Khordha',
      urbanRuralType: 'rural',
    });
    expect(valid.inBoundary).toBe(true);

    // End-to-end transition analysis respects jurisdiction boundary
    const outRes = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-od-topup-2026',
      applicantCohort: APPLICANT_COHORTS.NEW_POST_CUTOFF,
      applicationDate: '2026-11-10',
      stateCode: 'DL',
    });
    expect(outRes.outcome).toBe(TRANSITION_OUTCOMES.OUTSIDE_JURISDICTION);
  });

  it('produces reviewable effective-date traces distinguishing pending pre-cutoff vs post-effective applicants', () => {
    const preCutoff = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-mh-niradhar-2026',
      applicantCohort: APPLICANT_COHORTS.PENDING_PRE_CUTOFF,
      applicationDate: '2026-06-15',
      stateCode: 'MH',
      targetDate: '2026-12-26',
    });
    expect(preCutoff.ok).toBe(true);
    expect(preCutoff.outcome).toBe(TRANSITION_OUTCOMES.GRANDFATHERED_OLD_RULES);
    expect(preCutoff.requiresOfficialConfirmation).toBe(false);
    expect(preCutoff.effectiveDateTrace.map((s) => s.result)).toEqual([
      'ON_OR_BEFORE_CUTOFF',
      'BEFORE_EFFECTIVE_DATE',
      'WITHIN_GRACE_WINDOW',
    ]);

    const postEffective = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-mh-niradhar-2026',
      applicantCohort: APPLICANT_COHORTS.NEW_POST_CUTOFF,
      applicationDate: '2026-08-05',
      stateCode: 'MH',
      targetDate: '2026-12-26',
    });
    expect(postEffective.outcome).toBe(TRANSITION_OUTCOMES.NEW_APPLICANT_NEW_RULES);
    expect(postEffective.effectiveDateTrace[0].result).toBe('AFTER_CUTOFF');
    expect(postEffective.effectiveDateTrace[1].result).toBe('ON_OR_AFTER_EFFECTIVE_DATE');
  });

  it('flags conflicting, stale (>180d), unavailable, and migrant boundary transitions for official confirmation', () => {
    const kaConflict = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-ka-gruha-2026',
      applicantCohort: APPLICANT_COHORTS.PENDING_IN_REVIEW,
      applicationDate: '2026-08-20',
      stateCode: 'KA',
    });
    expect(kaConflict.outcome).toBe(TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION);
    expect(kaConflict.requiresOfficialConfirmation).toBe(true);

    const tnStale = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-tn-oap-2026',
      applicantCohort: APPLICANT_COHORTS.PENDING_PRE_CUTOFF,
      applicationDate: '2026-03-15',
      stateCode: 'TN',
    });
    expect(tnStale.outcome).toBe(TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION);
    expect(tnStale.uncertaintyReasons.some((r) => r.includes('stale'))).toBe(true);

    const upUnavailable = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-up-widow-2026',
      applicantCohort: APPLICANT_COHORTS.PENDING_PRE_CUTOFF,
      applicationDate: '2026-09-10',
      stateCode: 'UP',
    });
    expect(upUnavailable.outcome).toBe(TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION);
    expect(upUnavailable.uncertaintyReasons.some((r) => r.includes('unavailable'))).toBe(true);

    const odMigrant = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-od-topup-2026',
      applicantCohort: APPLICANT_COHORTS.MIGRANT_CROSS_STATE,
      applicationDate: '2026-10-20',
      stateCode: 'OD',
      district: 'Khordha',
    });
    expect(odMigrant.outcome).toBe(TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION);
  });

  it('supports search, filters, low-bandwidth digest, immutable timeline, and layered exports', () => {
    const kaMatches = searchAmendments(snapshot, { stateCode: 'KA', query: 'Gruha' });
    expect(kaMatches).toHaveLength(1);

    const timeline = buildImmutableTimeline(snapshot, { stateCode: 'MH', includeCommunity: false });
    expect(timeline.length).toBeGreaterThanOrEqual(4);

    const diff = compareRuleVersions(snapshot, 'rv-mh-sjsa-v1', 'rv-mh-sjsa-v2');
    const transition = analyzeApplicantTransition(snapshot, {
      amendmentId: 'amend-mh-niradhar-2026',
      applicantCohort: APPLICANT_COHORTS.PENDING_PRE_CUTOFF,
      applicationDate: '2026-06-15',
    });
    const digest = buildLowBandwidthDigest(snapshot, diff, transition);
    expect(digest.mode).toBe('low_bandwidth_compact');
    expect(digest.amendmentCount).toBe(5);

    const jsonDefault = JSON.parse(exportAnalyzerJson(snapshot));
    expect(jsonDefault.officialRecords.amendments).toHaveLength(5);
    expect(jsonDefault.communitySubmissionsUnverified).toBeUndefined();

    const csv = exportAnalyzerCsv(snapshot);
    expect(csv).toContain('GR-SGY-2026/CR-118/SJSA');
  });
});

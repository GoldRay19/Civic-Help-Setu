import { describe, expect, it } from 'vitest';
import {
  buildRedactedCaseSummary,
  computeIntimationWindowStatus,
  createLocalCommunityReport,
  createLocalTimelineEntry,
  evaluateReviewQueueSummary,
  evaluateSourceFreshness,
  exportAsCsv,
  exportAsJson,
  filterCommunityReports,
  filterOfficialSources,
  resolveClaimAssessmentPlan,
} from './engine.js';
import { CLAIM_EVENT_CATALOG } from './catalog.js';
import {
  CLAIM_EVENT_TYPES,
  FRESHNESS_STATUSES,
  REVIEW_STATES,
} from './schema.js';

const REF_DATE = '2026-12-29';

describe('evaluateSourceFreshness', () => {
  it('marks recent reviewed HTTPS allowlisted sources as verified and confirmed-fact eligible', () => {
    const res = evaluateSourceFreshness(
      {
        sourceUrl: 'https://pmfby.gov.in/',
        lastVerifiedDate: '2026-12-20',
        reviewState: REVIEW_STATES.REVIEWED,
        catalogStatus: 'active',
      },
      REF_DATE,
    );
    expect(res.status).toBe(FRESHNESS_STATUSES.VERIFIED);
    expect(res.ageDays).toBe(9);
    expect(res.isConfirmedFact).toBe(true);
  });

  it('classifies aging, stale, expired, unavailable, conflicting, and future dates honestly', () => {
    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://pmfby.gov.in/',
          lastVerifiedDate: '2026-08-15',
          reviewState: REVIEW_STATES.REVIEWED,
          catalogStatus: 'active',
        },
        REF_DATE,
      ).status,
    ).toBe(FRESHNESS_STATUSES.AGING);

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://www.jrfry.jharkhand.gov.in/en/',
          lastVerifiedDate: '2026-05-10',
          reviewState: REVIEW_STATES.NEEDS_REVERIFICATION,
          catalogStatus: 'active',
        },
        REF_DATE,
      ).status,
    ).toBe(FRESHNESS_STATUSES.STALE);

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://bsb.wb.gov.in/',
          lastVerifiedDate: '2025-11-15',
          reviewState: REVIEW_STATES.UNVERIFIED,
          catalogStatus: 'active',
        },
        REF_DATE,
      ).status,
    ).toBe(FRESHNESS_STATUSES.EXPIRED);

    expect(
      evaluateSourceFreshness(
        { catalogStatus: 'unavailable', sourceUrl: '' },
        REF_DATE,
      ).isConfirmedFact,
    ).toBe(false);

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://dmrelief.rajasthan.gov.in/',
          lastVerifiedDate: '2026-12-01',
          catalogStatus: 'conflicting',
          reviewState: REVIEW_STATES.CONFLICTING_DISCLOSURE,
        },
        REF_DATE,
      ).status,
    ).toBe(FRESHNESS_STATUSES.CONFLICTING);

    expect(
      evaluateSourceFreshness(
        {
          sourceUrl: 'https://pmfby.gov.in/',
          lastVerifiedDate: '2027-02-01',
          reviewState: REVIEW_STATES.REVIEWED,
          catalogStatus: 'active',
        },
        REF_DATE,
      ).status,
    ).toBe(FRESHNESS_STATUSES.CONFLICTING);
  });

  it('never marks unallowlisted or blank URLs as verified', () => {
    const res = evaluateSourceFreshness(
      {
        sourceUrl: 'https://example.org/fake-pmfby',
        lastVerifiedDate: '2026-12-28',
        reviewState: REVIEW_STATES.REVIEWED,
        catalogStatus: 'active',
      },
      REF_DATE,
    );
    expect(res.status).toBe(FRESHNESS_STATUSES.MISSING);
    expect(res.isConfirmedFact).toBe(false);
  });
});

describe('computeIntimationWindowStatus', () => {
  const localized = CLAIM_EVENT_CATALOG.find(
    (e) => e.id === CLAIM_EVENT_TYPES.LOCALIZED_CALAMITY,
  );
  const postHarvest = CLAIM_EVENT_CATALOG.find(
    (e) => e.id === CLAIM_EVENT_TYPES.POST_HARVEST_LOSS,
  );
  const areaYield = CLAIM_EVENT_CATALOG.find(
    (e) => e.id === CLAIM_EVENT_TYPES.AREA_YIELD_SHORTFALL,
  );

  it('flags within-72h vs past-72h vs future dates for localized calamities', () => {
    expect(
      computeIntimationWindowStatus({
        eventConfig: localized,
        eventDate: '2026-12-27',
        referenceDate: REF_DATE,
      }).status,
    ).toBe('within_window');

    expect(
      computeIntimationWindowStatus({
        eventConfig: localized,
        eventDate: '2026-12-20',
        referenceDate: REF_DATE,
      }).status,
    ).toBe('past_window');

    expect(
      computeIntimationWindowStatus({
        eventConfig: localized,
        eventDate: '2027-01-05',
        referenceDate: REF_DATE,
      }).status,
    ).toBe('future_or_conflicting');
  });

  it('checks the 14-day cut-and-spread post-harvest window', () => {
    const exceeded = computeIntimationWindowStatus({
      eventConfig: postHarvest,
      eventDate: '2026-12-28',
      harvestDate: '2026-12-01',
      referenceDate: REF_DATE,
    });
    expect(exceeded.postHarvestWarning).toContain('exceeds the standard 14-day');

    const conflict = computeIntimationWindowStatus({
      eventConfig: postHarvest,
      eventDate: '2026-12-10',
      harvestDate: '2026-12-15',
      referenceDate: REF_DATE,
    });
    expect(conflict.postHarvestWarning).toContain('conflicting dates');
  });

  it('returns non-72h mode for area-approach yield shortfall events', () => {
    const res = computeIntimationWindowStatus({
      eventConfig: areaYield,
      eventDate: '2026-12-01',
      referenceDate: REF_DATE,
    });
    expect(res.status).toBe('not_individual_72h');
  });
});

describe('resolveClaimAssessmentPlan', () => {
  it('surfaces conflicting disclosure alerts for RJ RWBCIS scenario', () => {
    const plan = resolveClaimAssessmentPlan({
      stateCode: 'RJ',
      eventTypeId: CLAIM_EVENT_TYPES.WEATHER_TRIGGER_RWBCIS,
      referenceDate: REF_DATE,
    });
    expect(plan.uncertaintyAlerts.some((a) => a.severity === 'conflict')).toBe(true);
    expect(
      plan.linkedSources.some((s) => s.freshness.status === FRESHNESS_STATUSES.UNAVAILABLE),
    ).toBe(true);
  });

  it('flags non-PMFBY variation for Jharkhand (JRFRY) and missing profile for OTHER', () => {
    const jh = resolveClaimAssessmentPlan({
      stateCode: 'JH',
      eventTypeId: CLAIM_EVENT_TYPES.LOCALIZED_CALAMITY,
      referenceDate: REF_DATE,
    });
    expect(jh.uncertaintyAlerts.some((a) => a.title.includes('Non-PMFBY'))).toBe(true);
    expect(jh.hasConfirmedStateProfile).toBe(false);

    const other = resolveClaimAssessmentPlan({
      stateCode: 'OTHER',
      eventTypeId: CLAIM_EVENT_TYPES.LOCALIZED_CALAMITY,
      referenceDate: REF_DATE,
    });
    expect(other.hasConfirmedStateProfile).toBe(false);
    expect(other.uncertaintyAlerts.some((a) => a.title.includes('unavailable'))).toBe(true);
  });
});

describe('source/community separation & safe exports', () => {
  it('keeps official sources and unverified community reports strictly segregated', () => {
    const official = filterOfficialSources({ referenceDate: REF_DATE });
    expect(official.length).toBeGreaterThan(10);
    expect(official.every((s) => s.isCommunityReport === false)).toBe(true);

    const comm = filterCommunityReports({ stateCode: 'MH' });
    expect(comm.length).toBeGreaterThanOrEqual(1);
    expect(
      comm.every(
        (r) => r.isCommunityReport === true && r.officiallyConfirmed === false,
      ),
    ).toBe(true);

    const summary = evaluateReviewQueueSummary(REF_DATE);
    expect(summary.total).toBe(official.length);
    expect(summary.needsHumanReview).toBeGreaterThan(0);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
  });

  it('neutralizes CSV formula injection payloads and redacts PII before export', () => {
    const created = createLocalTimelineEntry({
      maskedRef: 'KH26-PLOT1',
      stateCode: 'MH',
      eventTypeId: CLAIM_EVENT_TYPES.LOCALIZED_CALAMITY,
      stageId: 'intimation_logged',
      eventDate: '2026-12-27',
      notes: '=SUM(A1:A2) call 9876543210 aadhaar 1234 5678 9012',
    });
    expect(created.ok).toBe(true);
    expect(created.entry.officiallyConfirmed).toBe(false);
    expect(created.entry.notes).toContain('[REDACTED-PHONE]');
    expect(created.entry.notes).toContain('[REDACTED-AADHAAR]');

    const csv = exportAsCsv([created.entry]);
    expect(csv).toContain(`"'=SUM(A1:A2)`);

    const comm = createLocalCommunityReport({
      stateCode: 'OD',
      eventTypeId: CLAIM_EVENT_TYPES.POST_HARVEST_LOSS,
      observedDate: '2026-12-20',
      summary: 'Block survey delayed after unseasonal rain; farmer: Ramesh Kumar waited.',
    });
    expect(comm.ok).toBe(true);
    expect(comm.report.isCommunityReport).toBe(true);
    expect(comm.report.officiallyConfirmed).toBe(false);
    expect(comm.report.summary).toContain('[REDACTED-NAME]');

    const plan = resolveClaimAssessmentPlan({
      stateCode: 'OD',
      eventTypeId: CLAIM_EVENT_TYPES.POST_HARVEST_LOSS,
      referenceDate: REF_DATE,
    });
    const text = buildRedactedCaseSummary({
      plan,
      entries: [created.entry],
      communityReports: [comm.report],
    });
    expect(text).toContain('UNVERIFIED COMMUNITY REPORTS');
    expect(text).toContain('NOT OFFICIALLY CONFIRMED');

    const json = JSON.parse(
      exportAsJson({ plan, entries: [created.entry], communityReports: [comm.report] }),
    );
    expect(json.userEnteredEntries[0].officiallyConfirmed).toBe(false);
    expect(json.unverifiedCommunityReports[0].isCommunityReport).toBe(true);
    expect(json.unverifiedCommunityReports[0].officiallyConfirmed).toBe(false);
  });
});

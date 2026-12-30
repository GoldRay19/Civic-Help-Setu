import { describe, it, expect } from 'vitest';
import {
  buildJsonExportPayload,
  buildJurisdictionPlan,
  buildLocalCorrectionDraft,
  buildPlainTextSummary,
  buildWardSlaSummary,
  diffDays,
  evaluateRepairSla,
  evaluateSourceFreshness,
  filterDocuments,
  filterMapEntries,
  filterSources,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { SYNTHETIC_MAP_SAMPLES } from './catalog.js';

describe('freshness evaluation', () => {
  it('classifies verified, aging, stale, incomplete, conflicting, unavailable, and future dates', () => {
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://mohua.gov.in/', lastVerifiedDate: '2026-12-25', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://morth.nic.in/', lastVerifiedDate: '2026-09-10', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('aging');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://smartcities.gov.in/', lastVerifiedDate: '2026-04-10', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://mohua.gov.in/', lastVerifiedDate: '2027-02-01', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://example.com/', lastVerifiedDate: '2026-12-25', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://mcdonline.nic.in/', lastVerifiedDate: '2026-12-25', reportedStatus: 'conflicting' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://services.india.gov.in/', lastVerifiedDate: '', reportedStatus: 'unavailable' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('unavailable');
  });

  it('computes signed whole-day differences safely', () => {
    expect(diffDays('2026-12-20', '2026-12-30')).toBe(10);
    expect(diffDays('2026-12-30', '2026-12-20')).toBe(-10);
    expect(diffDays('bad', '2026-12-20')).toBeNull();
  });
});

describe('repair SLA calculation and ward aggregation', () => {
  it('prioritizes electrical hazard, premature closure, overdue, due soon, on track, and no SLA', () => {
    expect(
      evaluateRepairSla(
        { failureType: 'electrical_hazard', reportedDate: '2026-12-29', status: 'reported_open' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('emergency_immediate');

    expect(
      evaluateRepairSla(
        {
          failureType: 'repeat_after_closure',
          reportedDate: '2026-12-28',
          priorClosureDate: '2026-12-21',
          status: 'reopened_repeat',
        },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('premature_closure');

    expect(
      evaluateRepairSla(
        {
          failureType: 'dark_stretch_cluster',
          reportedDate: '2026-12-20',
          targetDueDate: '2026-12-23',
          status: 'acknowledged',
        },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('overdue');

    expect(
      evaluateRepairSla(
        {
          failureType: 'single_pole_dark',
          reportedDate: '2026-12-28',
          targetDueDate: '2026-12-30',
          status: 'in_progress',
        },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('due_soon');

    expect(
      evaluateRepairSla(
        {
          failureType: 'single_pole_dark',
          reportedDate: '2026-12-28',
          targetDueDate: '2027-01-03',
          status: 'in_progress',
        },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('on_track');

    expect(
      evaluateRepairSla(
        { failureType: 'single_pole_dark', reportedDate: '2026-12-28', status: 'reported_open' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('no_sla_verified');

    expect(
      evaluateRepairSla(
        { failureType: 'single_pole_dark', reportedDate: '2026-12-22', status: 'closed_pending_check' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('closed_pending_check');

    expect(
      evaluateRepairSla(
        { failureType: 'single_pole_dark', reportedDate: '2026-12-22', status: 'closed_verified' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('closed_verified');
  });

  it('aggregates ward SLA metrics while distinguishing synthetic vs local counts', () => {
    const summary = buildWardSlaSummary(
      [
        ...SYNTHETIC_MAP_SAMPLES,
        {
          id: 'loc_1',
          wardLabel: 'Ward 14 — Local',
          poleOrFeederLabel: 'ST-99',
          failureType: 'single_pole_dark',
          poleCount: 2,
          reportedDate: '2026-12-28',
          status: 'reported_open',
          dataKind: 'local_observation',
        },
      ],
      DEFAULT_REFERENCE_DATE,
    );
    expect(summary.syntheticCount).toBe(SYNTHETIC_MAP_SAMPLES.length);
    expect(summary.localCount).toBe(1);
    expect(summary.hazardCount).toBe(1);
    expect(summary.overdueCount).toBe(1);
    expect(summary.prematureClosureCount).toBe(1);
    expect(summary.pendingCheckCount).toBe(1);
    expect(summary.wardBreakdown[0].hazardCount).toBe(1);
  });
});

describe('jurisdiction routing, filtering, exports, and correction draft', () => {
  it('builds 4-tier authority plans with contextual alerts across states and edge tracks', () => {
    const dlHazard = buildJurisdictionPlan(
      {
        failureScenario: 'electrical_hazard',
        stateCode: 'DL',
        localBodyType: 'discom_feeder',
        complainantRole: 'anonymous_observer',
        slaReceiptStatus: 'closed_still_dark',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(dlHazard.authorityTiers).toHaveLength(4);
    dlHazard.authorityTiers.forEach((tier) => {
      expect(tier.freshness?.status).toBeTruthy();
      expect(tier.geography).toBeTruthy();
      expect(tier.ruleVersion).toBeTruthy();
      expect(tier.lastVerifiedDate).toBeTruthy();
    });
    expect(dlHazard.authorityTiers[3].sourceId).toBe('powermin-central');
    expect(dlHazard.authorityTiers[3].officialUrl).toBe('https://powermin.gov.in/');
    expect(dlHazard.alerts.map((a) => a.id)).toEqual(
      expect.arrayContaining([
        'alert_electrical_hazard',
        'alert_premature_closure',
        'alert_non_ulb_overlap',
        'alert_privacy_protection',
        'alert_source_quality',
      ]),
    );
    expect(dlHazard.freshnessSummary.conflicting).toBeGreaterThanOrEqual(1);
    expect(dlHazard.freshnessSummary.unavailable).toBeGreaterThanOrEqual(1);

    const nhaiPlan = buildJurisdictionPlan(
      { stateCode: 'MH', localBodyType: 'nhai_morth' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(nhaiPlan.authorityTiers[3].sourceId).toBe('nhai-highways');
    expect(nhaiPlan.authorityTiers[3].officialUrl).toBe('https://nhai.gov.in/');

    const fallback = buildJurisdictionPlan({ stateCode: 'ZZ' }, DEFAULT_REFERENCE_DATE);
    expect(fallback.stateProfile.code).toBe('OTHER');
  });

  it('filters sources, map entries, and checklist documents accurately', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'MH' }, DEFAULT_REFERENCE_DATE);
    expect(filterSources(plan.sources, { status: 'incomplete' }).length).toBeGreaterThanOrEqual(1);
    expect(filterSources(plan.sources, { query: 'definitely-no-match' })).toEqual([]);
    expect(
      filterMapEntries(SYNTHETIC_MAP_SAMPLES, { slaCode: 'overdue' }, DEFAULT_REFERENCE_DATE),
    ).toHaveLength(1);
    expect(filterDocuments(plan.requiredDocs, { category: 'asset' }).length).toBeGreaterThanOrEqual(1);
  });

  it('builds sanitized exports and local correction drafts without transmission flags', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'MH' }, DEFAULT_REFERENCE_DATE);
    const text = buildPlainTextSummary(plan, ['doc_pole_stencil'], [SYNTHETIC_MAP_SAMPLES[0]]);
    expect(text).toContain('Transmitted: false | Officially Confirmed: false');
    expect(text).toContain('Source Caveats & Offline Fallbacks:');

    const json = buildJsonExportPayload(plan, {
      phone: '9876543210',
      checkedDocs: ['doc_pole_stencil', 'doc_pole_stencil'],
      localMapEntries: [
        {
          wardLabel: 'Ward 8',
          poleOrFeederLabel: 'ST-8A',
          reportedDate: '2026-12-26',
          gps: '19.0760, 72.8777',
          note: 'email a@b.co',
        },
      ],
      trackerEntries: [{ wardCorridor: 'Ward 8', date: '2026-12-26', email: 'x@y.com' }],
    });
    expect(json.transmitted).toBe(false);
    expect(json.officiallyConfirmed).toBe(false);
    expect(json.phone).toBeUndefined();
    expect(json.checkedDocs).toEqual(['doc_pole_stencil']);
    expect(json.localMapEntries[0].gps).toBeUndefined();
    expect(json.localMapEntries[0].note).not.toContain('a@b.co');
    expect(json.trackerEntries[0].email).toBeUndefined();

    const draft = buildLocalCorrectionDraft(
      {
        sourceId: 'mh-bmc-sankalan',
        issueKind: 'outdated_date',
        summary: 'Verified revised FAQ posted; caller: Test Person 9876543210',
        suggestedUrl: 'https://www.mcgm.gov.in/',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(draft.draft.isLocalDraftOnly).toBe(true);
    expect(draft.draft.transmitted).toBe(false);
    expect(draft.draft.summary).not.toContain('Test Person');
    expect(draft.draft.summary).not.toContain('9876543210');
  });
});

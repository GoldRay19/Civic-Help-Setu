import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_COMMUNITY_REPORTS } from './catalog.js';
import {
  createRedactedCommunityReport,
  createRedactedLogEntry,
  evaluateOfficialSourceCatalog,
  evaluateSourceFreshness,
  exportPlanAsCsv,
  exportPlanAsJson,
  exportPlanAsText,
  filterCommunityReports,
  filterOfficialSources,
  resolveDependencyPlan,
  summarizeSourceReviewQueue,
} from './engine.js';
import { REFERENCE_DATE, STORAGE_KEY } from './schema.js';
import { clearPlannerState, loadPlannerState, savePlannerState } from './storage.js';

describe('freshness evaluation and catalog segregation', () => {
  it('classifies every freshness threshold accurately relative to 2026-12-29', () => {
    const base = {
      sourceUrl: 'https://agriwelfare.gov.in/',
      provenance: 'official',
      reviewState: 'reviewed',
      catalogStatus: 'active',
    };

    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-11-01' }, REFERENCE_DATE)
        .freshness,
    ).toBe('verified');
    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-11-01' }, REFERENCE_DATE)
        .confirmedEligible,
    ).toBe(true);
    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-08-01' }, REFERENCE_DATE)
        .freshness,
    ).toBe('aging');
    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-04-01' }, REFERENCE_DATE)
        .freshness,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2025-10-01' }, REFERENCE_DATE)
        .freshness,
    ).toBe('expired');
    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-10' }, REFERENCE_DATE)
        .freshness,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness({ ...base, sourceUrl: 'http://evil.com', lastVerifiedDate: '2026-12-01' }, REFERENCE_DATE)
        .freshness,
    ).toBe('missing');
    expect(
      evaluateSourceFreshness({ ...base, catalogStatus: 'unavailable' }, REFERENCE_DATE)
        .freshness,
    ).toBe('unavailable');
  });

  it('never leaks unverified community reports into official source catalog or filters', () => {
    const mixed = [...OFFICIAL_SOURCES, ...SAMPLE_COMMUNITY_REPORTS];
    const evaluated = evaluateOfficialSourceCatalog(mixed, REFERENCE_DATE);
    expect(evaluated.every((s) => s.provenance === 'official')).toBe(true);

    const queue = summarizeSourceReviewQueue(evaluated);
    expect(queue.total).toBe(OFFICIAL_SOURCES.length);
    expect(queue.needsAction).toBeGreaterThan(0);

    const filteredOfficial = filterOfficialSources(evaluated, { freshness: 'conflicting' });
    expect(filteredOfficial.length).toBeGreaterThanOrEqual(1);
    expect(filteredOfficial.every((s) => s.provenance === 'official')).toBe(true);

    const leaked = filterCommunityReports([
      ...SAMPLE_COMMUNITY_REPORTS,
      { ...SAMPLE_COMMUNITY_REPORTS[0], id: 'spoof', officiallyConfirmed: true },
    ]);
    expect(leaked.some((r) => r.id === 'spoof')).toBe(false);
  });
});

describe('dependency planner DAG engine', () => {
  it('propagates transitive downstream blockers and routes to the earliest blocker tier', () => {
    const plan = resolveDependencyPlan({
      jurisdiction: 'MH',
      trackId: 'micro_irrigation',
      farmerCategory: 'small_marginal',
      season: 'kharif',
      nodeStatuses: {
        farmer_registry_id: 'completed',
        land_record_link: 'blocked',
      },
    });

    const landNode = plan.nodes.find((n) => n.id === 'land_record_link');
    const appNode = plan.nodes.find((n) => n.id === 'application_submission');
    const pfmsNode = plan.nodes.find((n) => n.id === 'pfms_dbt_disbursement');

    expect(landNode.computedState).toBe('active_blocker');
    expect(landNode.transitiveDependents).toContain('application_submission');
    expect(landNode.transitiveDependents).toContain('pfms_dbt_disbursement');
    expect(appNode.computedState).toBe('blocked_by_upstream');
    expect(pfmsNode.isDownstreamBlocked).toBe(false); // blocked indirectly via intermediate step
    expect(plan.primaryBlocker.id).toBe('land_record_link');
    expect(plan.recommendedGrievanceTier.level).toBe(1);
    expect(plan.summary.isConfirmedOutcome).toBe(false);
  });

  it('flags OTHER jurisdiction, tenant conflict, and purchase-before-application warnings', () => {
    const plan = resolveDependencyPlan({
      jurisdiction: 'OTHER',
      trackId: 'micro_irrigation',
      farmerCategory: 'tenant_lessee',
      season: 'rabi',
      applicationDate: '2026-12-10',
      purchaseDate: '2026-12-01',
      nodeStatuses: {},
    });

    expect(plan.warnings.some((w) => w.id === 'warn-unmapped-jurisdiction')).toBe(true);
    expect(plan.warnings.some((w) => w.id === 'warn-tenant-conflict')).toBe(true);
    expect(plan.warnings.some((w) => w.id === 'warn-purchase-before-application')).toBe(true);

    const landNode = plan.nodes.find((n) => n.id === 'land_record_link');
    expect(landNode.source.freshness).toBe('missing');
    expect(landNode.sourceConfirmed).toBe(false);
  });

  it('explains fertiliser DBT PoS model instead of farmer cash credit', () => {
    const plan = resolveDependencyPlan({
      jurisdiction: 'UP',
      trackId: 'fertilizer_dbt',
      farmerCategory: 'small_marginal',
      season: 'kharif',
      nodeStatuses: {},
    });

    expect(plan.warnings.some((w) => w.id === 'warn-fertilizer-pos-model')).toBe(true);
    expect(plan.nodes.some((n) => n.id === 'pfms_dbt_disbursement')).toBe(false);
  });

  it('allows ready next actions when upstream dependencies are completed or not_applicable', () => {
    const plan = resolveDependencyPlan({
      jurisdiction: 'KA',
      trackId: 'certified_seed',
      farmerCategory: 'small_marginal',
      season: 'kharif',
      nodeStatuses: {
        farmer_registry_id: 'completed',
        ekyc_consent: 'completed',
        land_record_link: 'not_applicable',
      },
    });

    expect(plan.readyNextActions.some((n) => n.id === 'soil_crop_eligibility')).toBe(true);
    expect(plan.readyNextActions.some((n) => n.id === 'bank_npci_dbt')).toBe(true);
  });
});

describe('redacted builders, exports, and storage recovery', () => {
  it('rejects official flag smuggling and redacts PII on community notes and logs', () => {
    const spoofed = createRedactedCommunityReport({
      officiallyConfirmed: true,
      summary: 'Attempted official report',
    });
    expect(spoofed.ok).toBe(false);

    const comm = createRedactedCommunityReport({
      jurisdiction: 'MH',
      trackId: 'certified_seed',
      category: 'pos_receipt_refusal',
      summary: 'Dealer refused bill; call 9876543210 for details.',
    });
    expect(comm.ok).toBe(true);
    expect(comm.report.officiallyConfirmed).toBe(false);
    expect(comm.report.summary).toContain('[REDACTED-PHONE]');

    const log = createRedactedLogEntry({
      entryType: 'application_token',
      label: '=HACK Aadhaar 1234 5678 9012',
      maskedRef: '123456789012',
      notes: 'Contact farmer@example.com',
    });
    expect(log.ok).toBe(true);
    expect(log.entry.maskedRef).toBe('****9012');
    expect(log.entry.label).toContain('[REDACTED-AADHAAR]');
    expect(log.entry.notes).toContain('[REDACTED-EMAIL]');

    const plan = resolveDependencyPlan();
    const json = exportPlanAsJson({ plan, localLogs: [log.entry], communityReports: [comm.report] });
    expect(json).toContain('NOT an official government submission');
    expect(json).not.toContain('1234 5678 9012');

    const csv = exportPlanAsCsv({ plan, localLogs: [log.entry] });
    expect(csv).toContain('"\'=HACK');

    const txt = exportPlanAsText({ plan, localLogs: [log.entry] });
    expect(txt).toContain('NOT A GOVERNMENT PORTAL');
  });

  it('persists safely and recovers cleanly from corrupted storage JSON', () => {
    clearPlannerState();
    const saved = savePlannerState({
      scenario: {
        jurisdiction: 'OD',
        trackId: 'farm_mechanisation',
        farmerCategory: 'women_farmer_shg',
        season: 'rabi',
        applicationDate: '',
        purchaseDate: '',
        nodeStatuses: { farmer_registry_id: 'completed' },
      },
      checkedItems: ['chk-masked-token'],
      localLogs: [],
      communityNotes: [],
      language: 'hi',
    });
    expect(saved.ok).toBe(true);

    const loaded = loadPlannerState();
    expect(loaded.state.scenario.jurisdiction).toBe('OD');
    expect(loaded.state.language).toBe('hi');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
      const recovered = loadPlannerState();
      expect(recovered.recoveredFromCorruption).toBe(true);
      expect(recovered.state.localLogs).toEqual([]);
    }
    clearPlannerState();
  });
});

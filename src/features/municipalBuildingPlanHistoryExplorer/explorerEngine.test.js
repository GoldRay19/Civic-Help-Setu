import { describe, expect, it } from 'vitest';
import { createInitialBuildingPlanDataset } from './dataset.js';
import {
  buildLowBandwidthPlanBrief,
  buildPlanExplorerSnapshot,
  exportPlanExplorerCsv,
  exportPlanExplorerJson,
  filterPlanCases,
} from './explorerEngine.js';
import { ROLES } from './privacy.js';
import { DATA_LAYERS, HEALTH_STATES } from './schemas.js';

describe('explorerEngine: timelines, superseded visibility, layer separation & exports (#5611)', () => {
  it('links every case to its issuing authority, keeps superseded notices visible, and withholds derived counts on conflict/outage', () => {
    const dataset = createInitialBuildingPlanDataset();
    const snapshot = buildPlanExplorerSnapshot(dataset);

    expect(snapshot.cases).toHaveLength(5);
    snapshot.cases.forEach((planCase) => {
      expect(planCase.authority?.id).toBeTruthy();
      expect(planCase.authority?.portalUrl).toMatch(/^https:\/\//);
    });

    const pmc = snapshot.cases.find((c) => c.id === 'case-pmc-0184');
    expect(pmc.supersededDocuments.length).toBe(1);
    expect(pmc.timeline.some((d) => d.id === 'doc-pmc-0184-r0' && d.isSuperseded)).toBe(true);
    expect(pmc.derivedIndicators.dataLayer).toBe(DATA_LAYERS.DERIVED);
    expect(pmc.derivedIndicators.isOfficialFact).toBe(false);
    expect(pmc.derivedIndicators.estimateStatus).toBe('computed');

    const bbmp = snapshot.cases.find((c) => c.id === 'case-bbmp-0412');
    expect(bbmp.hasConflict).toBe(true);
    expect(bbmp.derivedIndicators.estimateStatus).toBe('withheld_conflict');
    expect(bbmp.derivedIndicators.revisionCount).toBeNull();

    const ghmc = snapshot.cases.find((c) => c.id === 'case-ghmc-0730');
    expect(ghmc.hasUnavailable).toBe(true);
    expect(ghmc.derivedIndicators.estimateStatus).toBe('withheld_unavailable');
    const restricted = ghmc.timeline.find((d) => d.id === 'doc-ghmc-0730-restricted-cond');
    expect(restricted.publicationPermitted).toBe(false);
  });

  it('filters cases accurately and generates compact low-bandwidth briefs', () => {
    const snapshot = buildPlanExplorerSnapshot(createInitialBuildingPlanDataset());

    const staleOnly = filterPlanCases(snapshot.cases, { healthState: HEALTH_STATES.STALE });
    expect(staleOnly).toHaveLength(1);
    expect(staleOnly[0].id).toBe('case-mcgm-0891');

    const pmcFiltered = filterPlanCases(snapshot.cases, { query: 'Kothrud' });
    expect(pmcFiltered).toHaveLength(1);
    expect(pmcFiltered[0].visibleTimeline.some((d) => d.isSuperseded)).toBe(true);

    const briefs = buildLowBandwidthPlanBrief(pmcFiltered, snapshot.referenceDate);
    expect(briefs).toHaveLength(1);
    expect(briefs[0].noticeSummary).toContain('SUPERSEDED');
    expect(briefs[0].latestVerifiedDate).toBe('2026-12-20');
  });

  it('preserves provenance, source URLs, and disclaimers in JSON and CSV exports', () => {
    const dataset = createInitialBuildingPlanDataset();
    const snapshot = buildPlanExplorerSnapshot(dataset);

    const jsonBundle = exportPlanExplorerJson(snapshot, {
      publicSubmissions: dataset.publicSubmissions,
      includePublicSubmissions: false,
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(jsonBundle.sourceReferences.length).toBe(dataset.documents.length);
    expect(jsonBundle.disclaimers.outOfScopeNotice).toContain('NO automatic approval');
    expect(jsonBundle.layers.publicSubmissions).toBeUndefined();

    const csv = exportPlanExplorerCsv(snapshot);
    expect(csv).toContain('https://pmc.gov.in/');
    expect(csv).toContain('NO automatic approval, certification, payment processing, or legal determination');
    expect(csv).toContain('Superseded by PMC/BP/2025/R1-0184');
  });
});

import { describe, expect, it } from 'vitest';
import { createInitialTraceabilityDataset } from './dataset.js';
import {
  buildLowBandwidthSchoolBrief,
  buildPortalSnapshot,
  exportPortalCsv,
  exportPortalJson,
  filterSchoolGraphs,
} from './traceabilityEngine.js';
import { DATA_LAYERS, HEALTH_STATES } from './schemas.js';

describe('traceabilityEngine: record graph, derived estimate separation, filters & exports (#5601)', () => {
  it('constructs 5-stage school record graphs with verifiable material claims and version history', () => {
    const dataset = createInitialTraceabilityDataset();
    const snapshot = buildPortalSnapshot(dataset);

    expect(snapshot.schoolGraphs).toHaveLength(5);

    const mhGraph = snapshot.schoolGraphs.find((g) => g.school.id === 'sch-mh-wagholi-001');
    expect(mhGraph.overallHealth).toBe(HEALTH_STATES.HEALTHY);
    expect(mhGraph.derived.linkedStageCount).toBe(5);
    expect(mhGraph.edges.map((e) => e.relation)).toEqual(
      expect.arrayContaining([
        'SANCTIONED_FOR_SCHOOL',
        'TENDERED_UNDER',
        'AWARDED_TO_CONTRACTOR',
        'MEASURED_BY_PROGRESS',
        'COMPLETED_BY_RECORD',
      ]),
    );
    expect(mhGraph.versionHistory).toHaveLength(1);
    expect(mhGraph.derived.dataLayer).toBe(DATA_LAYERS.DERIVED);
    expect(mhGraph.derived.isOfficialFact).toBe(false);
    expect(mhGraph.derived.unspentReleasedBalanceInr).toBe(45000);
    expect(mhGraph.materialClaims.every((c) => Boolean(c.citation.lastVerifiedDate))).toBe(true);
    expect(mhGraph.materialClaims.some((c) => c.isEstimate)).toBe(true);
  });

  it('withholds derived estimates when official disclosures conflict or sources are unavailable', () => {
    const dataset = createInitialTraceabilityDataset();
    const snapshot = buildPortalSnapshot(dataset);

    const kaGraph = snapshot.schoolGraphs.find((g) => g.school.id === 'sch-ka-mulbagal-002');
    expect(kaGraph.overallHealth).toBe(HEALTH_STATES.CONFLICTING);
    expect(kaGraph.derived.estimateStatus).toBe('withheld_conflict');
    expect(kaGraph.derived.unspentReleasedBalanceInr).toBeNull();

    const tnGraph = snapshot.schoolGraphs.find((g) => g.school.id === 'sch-tn-tambaram-003');
    expect(tnGraph.overallHealth).toBe(HEALTH_STATES.UNAVAILABLE);
    expect(tnGraph.derived.estimateStatus).toBe('withheld_unavailable');

    const odGraph = snapshot.schoolGraphs.find((g) => g.school.id === 'sch-od-athagarh-005');
    expect(odGraph.derived.missingCompletionNeutralNote).toContain('not proof of irregularity');
  });

  it('filters graphs by keyword, state, health state, and completeness and produces low-bandwidth digests & safe exports', () => {
    const dataset = createInitialTraceabilityDataset();
    const snapshot = buildPortalSnapshot(dataset);

    expect(filterSchoolGraphs(snapshot.schoolGraphs, { query: '27250401911' })).toHaveLength(1);
    expect(
      filterSchoolGraphs(snapshot.schoolGraphs, { healthState: HEALTH_STATES.STALE }),
    ).toHaveLength(1);
    expect(
      filterSchoolGraphs(snapshot.schoolGraphs, { chainFilter: 'complete' }).map(
        (g) => g.school.id,
      ),
    ).toContain('sch-mh-wagholi-001');

    const brief = buildLowBandwidthSchoolBrief(snapshot.schoolGraphs[0]);
    expect(brief).toContain('UDISE+ 27250401911');
    expect(brief).toContain('DERIVED ESTIMATE [Estimate - Not Official]');

    const csv = exportPortalCsv(snapshot.schoolGraphs);
    expect(csv).toContain('27250401911');
    expect(csv).toContain('Sahyadri Civil Infrastructure Cooperative Ltd.');

    const jsonText = exportPortalJson(snapshot);
    const parsed = JSON.parse(jsonText);
    expect(parsed.communitySubmissions).toBeUndefined();
    expect(parsed.officialRecords.length).toBeGreaterThan(0);
  });
});

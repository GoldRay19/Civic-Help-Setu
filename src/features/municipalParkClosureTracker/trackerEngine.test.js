import { describe, expect, it } from 'vitest';
import { INITIAL_OUTDATED_REPORTS, INITIAL_PARK_RECORDS, REFERENCE_CLOCK } from './catalog.js';
import {
  buildAccessibleStatusSummaryText,
  buildParkTimeline,
  buildParkTrackerIndex,
  computeTrackerKpis,
  exportParkRecordsCsv,
  exportParkRecordsJson,
  filterParks,
} from './trackerEngine.js';

describe('municipalParkClosureTracker engine (#5511)', () => {
  const index = buildParkTrackerIndex(INITIAL_PARK_RECORDS, { now: REFERENCE_CLOCK });

  it('covers partial closures, emergency maintenance, revised dates, contractor changes, and conflicting notices', () => {
    expect(filterParks(index.enrichedParks, { scenarioFlag: 'partial_closure' }).length).toBeGreaterThanOrEqual(2);

    const emergency = filterParks(index.enrichedParks, { scenarioFlag: 'emergency' });
    expect(emergency.map((p) => p.id)).toContain('park-nehru-central');
    expect(emergency[0].officialLayer.primaryNotice.expectedReopeningDate).toBeNull();
    expect(emergency[0].derivedLayer.confidenceStatus).toBe('expected_date_unpublished');

    const revised = filterParks(index.enrichedParks, { scenarioFlag: 'revised_dates' });
    expect(revised.map((p) => p.id)).toContain('park-joggers-bandra');

    const reassigned = filterParks(index.enrichedParks, { scenarioFlag: 'contractor_change' });
    expect(reassigned.map((p) => p.id)).toEqual(['park-kamala-nehru-pune']);

    const conflicting = filterParks(index.enrichedParks, { scenarioFlag: 'conflicting_notices' });
    expect(conflicting.map((p) => p.id)).toEqual(['park-semmozhi-chennai']);
    expect(conflicting[0].derivedLayer.confidenceStatus).toBe('conflicting_official');
  });

  it('keeps official records and citizen observations separated in timelines, KPIs, and default JSON exports', () => {
    const kpis = computeTrackerKpis(index.enrichedParks, INITIAL_OUTDATED_REPORTS);
    expect(kpis.totalParks).toBe(6);
    expect(kpis.conflictingParks).toBe(1);
    expect(kpis.contractorChanges).toBe(1);
    expect(kpis.citizenObservations).toBe(2);

    const cubbon = index.enrichedParks.find((p) => p.id === 'park-cubbon-west');
    const timeline = buildParkTimeline(cubbon);
    expect(timeline.some((e) => e.layer === 'official_record')).toBe(true);
    expect(timeline.some((e) => e.layer === 'citizen_observation' && e.verifiedOfficial === false)).toBe(true);

    const summaryText = buildAccessibleStatusSummaryText(
      index.enrichedParks.find((p) => p.id === 'park-nehru-central'),
    );
    expect(summaryText).toContain('Expected Reopening: Not officially published');
    expect(summaryText).toContain('Schedule variance does not establish contractor breach');

    const csv = exportParkRecordsCsv(index.enrichedParks);
    expect(csv).toContain('Not officially published');
    expect(csv).toContain('https://bbmp.gov.in');

    const defaultJson = JSON.parse(exportParkRecordsJson(index.enrichedParks));
    expect(defaultJson.parks[0].unverifiedCitizenObservations).toBeUndefined();
  });
});

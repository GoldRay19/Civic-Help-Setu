import { describe, expect, it } from 'vitest';
import {
  INITIAL_AUTHORITIES,
  INITIAL_COMMUNITY_ITEMS,
  INITIAL_DOCUMENTS,
  INITIAL_LOCATIONS,
  INITIAL_PROGRAMMES,
  INITIAL_REPORTING_PERIODS,
  REFERENCE_DATE,
} from './catalog.js';
import {
  buildEntityMaps,
  buildProgrammeTimelines,
  computeSummaryMetrics,
  filterTimelines,
  getFilterFacets,
} from './timelineEngine.js';

describe('timelineEngine (#5628)', () => {
  const { timelines, contradictions } = buildProgrammeTimelines({
    authorities: INITIAL_AUTHORITIES,
    locations: INITIAL_LOCATIONS,
    reportingPeriods: INITIAL_REPORTING_PERIODS,
    programmes: INITIAL_PROGRAMMES,
    documents: INITIAL_DOCUMENTS,
    communityItems: INITIAL_COMMUNITY_ITEMS,
    referenceDate: REFERENCE_DATE,
  });
  const maps = buildEntityMaps({
    authorities: INITIAL_AUTHORITIES,
    locations: INITIAL_LOCATIONS,
    reportingPeriods: INITIAL_REPORTING_PERIODS,
    documents: INITIAL_DOCUMENTS,
  });

  it('assembles chronological timelines with issuer provenance and historical versions', () => {
    const pune = timelines.find((t) => t.programmeId === 'prog-mh-pune-physics');
    expect(pune.stages).toHaveLength(6);
    expect(pune.stages[0].stageType).toBe('advertisement');
    expect(pune.stages[pune.stages.length - 1].stageType).toBe('selection_update');
    expect(pune.archivedVersionCount).toBe(1);
    expect(pune.healthStatus).toBe('healthy');
    expect(pune.isOfficialDecision).toBe(false);
    expect(pune.stages.every((s) => Boolean(s.issuerName && s.provenance.sourceUrl))).toBe(true);
  });

  it('rolls up linked stage health issues to the parent programme', () => {
    const nagpur = timelines.find((t) => t.programmeId === 'prog-mh-nagpur-lib');
    expect(nagpur.healthStatus).toBe('missing_provenance');

    const jaipur = timelines.find((t) => t.programmeId === 'prog-rj-jaipur-econ');
    expect(jaipur.hasConflict).toBe(true);
    expect(jaipur.healthStatus).toBe('conflicting');
  });

  it('filters by query, state, district, post category, health status, and conflicts', () => {
    expect(filterTimelines(timelines, { state: 'Maharashtra' }, maps.authorityMap, maps.locationMap)).toHaveLength(2);
    expect(
      filterTimelines(timelines, { state: 'Maharashtra', district: 'Pune' }, maps.authorityMap, maps.locationMap)
    ).toHaveLength(1);
    expect(
      filterTimelines(timelines, { postCategory: 'Associate Professor' }, maps.authorityMap, maps.locationMap)
    ).toHaveLength(1);
    expect(
      filterTimelines(timelines, { onlyConflicts: true }, maps.authorityMap, maps.locationMap)
    ).toHaveLength(1);
    expect(
      filterTimelines(timelines, { query: 'MPSC/CORR-14A' }, maps.authorityMap, maps.locationMap)
    ).toHaveLength(1);
  });

  it('computes facets and derived summary metrics', () => {
    const facets = getFilterFacets(timelines);
    expect(facets.states).toContain('Maharashtra');
    expect(facets.districts).toContain('Jaipur');
    const metrics = computeSummaryMetrics(timelines, contradictions, INITIAL_COMMUNITY_ITEMS);
    expect(metrics.totalProgrammes).toBe(INITIAL_PROGRAMMES.length);
    expect(metrics.conflictCount).toBe(contradictions.length);
    expect(metrics.isOfficialDecision).toBe(false);
  });
});

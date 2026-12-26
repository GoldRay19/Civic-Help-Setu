import { describe, it, expect } from 'vitest';
import { DIRECTORY_REFERENCE_DATE, buildSeedCatalog } from './catalog.js';
import {
  buildComparisonMatrix,
  buildCorridorGroups,
  buildDirectorySummary,
  buildDirectoryTimeline,
  buildEnrichedAssetRows,
  filterAssetRows,
  matchJurisdiction,
} from './directoryEngine.js';

describe('directoryEngine — jurisdiction matching, filtering, timelines & comparisons', () => {
  const catalog = buildSeedCatalog();
  const rows = buildEnrichedAssetRows(catalog, DIRECTORY_REFERENCE_DATE);

  it('matches ward jurisdiction while separating official confirmed from inferred, disputed, and missing assets', () => {
    const eastMatch = matchJurisdiction(rows, { ward: 'Ward 22' });
    expect(eastMatch.isOfficialFinding).toBe(false);
    expect(eastMatch.officialConfirmed.length).toBe(1);
    expect(eastMatch.inferredBoundaries.length).toBe(1);
    expect(eastMatch.hasUncertainty).toBe(true);

    const centralMatch = matchJurisdiction(rows, { ward: 'Ward 08' });
    expect(centralMatch.disputedOverlaps.length).toBe(1);
    expect(centralMatch.officialConfirmed.length).toBe(0);

    const periMatch = matchJurisdiction(rows, { ward: 'Ward 47' });
    expect(periMatch.missingAssignments.length).toBe(1);
    expect(periMatch.officialConfirmed.length).toBe(0);

    const westMatch = matchJurisdiction(rows, { ward: 'Ward 14' });
    expect(westMatch.officialConfirmed.length).toBe(2);
    expect(westMatch.hasUncertainty).toBe(false);
  });

  it('filters across search query, layer, jurisdiction basis, conflicts, and source health', () => {
    expect(filterAssetRows(rows, { dataLayer: 'derived' }).every((r) => r.asset.dataLayer === 'derived')).toBe(true);
    expect(filterAssetRows(rows, { conflictsOnly: true }).length).toBe(3);
    expect(filterAssetRows(rows, { healthStatus: 'broken' }).length).toBe(1);
    expect(filterAssetRows(rows, { healthStatus: 'stale' }).length).toBe(1);
    expect(filterAssetRows(rows, { healthStatus: 'missing' }).length).toBe(1);
    expect(filterAssetRows(rows, { crossBoundaryOnly: true }).length).toBeGreaterThanOrEqual(6);
    expect(filterAssetRows(rows, { query: 'IR/WRK/2026/114' }).length).toBe(1);
  });

  it('builds derived summaries, corridor groups, timelines, and comparison matrices', () => {
    const summary = buildDirectorySummary(rows, catalog, DIRECTORY_REFERENCE_DATE);
    expect(summary.isOfficialFinding).toBe(false);
    expect(summary.referentialAudit.ok).toBe(true);
    expect(summary.archivedRevisionCount).toBeGreaterThanOrEqual(2);

    const corridors = buildCorridorGroups(rows);
    expect(corridors.length).toBe(6);

    const timeline = buildDirectoryTimeline(catalog);
    expect(timeline.length).toBeGreaterThan(10);
    for (let i = 1; i < timeline.length; i += 1) {
      expect(timeline[i - 1].date >= timeline[i].date).toBe(true);
    }

    const matrix = buildComparisonMatrix(rows, ['asset-trunk-c1-west', 'asset-sec-w22-w23']);
    expect(matrix.columns).toHaveLength(2);
    const managingRow = matrix.fields.find((f) => f.key === 'managing');
    expect(managingRow.getValue(matrix.columns[1])).toContain('Unconfirmed');
  });
});

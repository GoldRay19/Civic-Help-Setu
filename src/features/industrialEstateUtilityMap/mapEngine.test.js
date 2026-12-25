import { describe, it, expect } from 'vitest';
import { buildSeedCatalog } from './catalog.js';
import {
  DEFAULT_FILTERS,
  buildComparisonRows,
  buildTimelineEvents,
  enrichCatalog,
  exportAccessibleTextReport,
  exportAssetsToCsv,
  filterAssets,
  sortComparisonRows,
} from './mapEngine.js';

describe('mapEngine derived views and exports', () => {
  it('enriches catalog with derived health, conflicts, and zero referential errors', () => {
    const catalog = buildSeedCatalog();
    const enriched = enrichCatalog(catalog);
    expect(enriched.referentialAudit.ok).toBe(true);
    expect(enriched.healthSummary.isOfficialFinding).toBe(false);
    expect(enriched.healthSummary.assetsTotal).toBe(10);
    expect(enriched.healthSummary.activeInterruptions).toBe(1);
    expect(enriched.healthSummary.plannedOutages).toBe(1);
    expect(enriched.healthSummary.conflictGroups).toBeGreaterThanOrEqual(2);
  });

  it('filters assets by state, utility category, authority, health, and free-text query', () => {
    const catalog = buildSeedCatalog();
    const enriched = enrichCatalog(catalog);

    const waterOnly = filterAssets(enriched.enrichedAssets, { ...DEFAULT_FILTERS, category: 'water' });
    expect(waterOnly).toHaveLength(1);
    expect(waterOnly[0].id).toBe('asset-chakan-water');

    const pcmcAssets = filterAssets(enriched.enrichedAssets, { ...DEFAULT_FILTERS, authorityId: 'auth-pcmc' });
    expect(pcmcAssets.length).toBe(2);

    const staleAssets = filterAssets(enriched.enrichedAssets, { ...DEFAULT_FILTERS, healthStatus: 'stale' });
    expect(staleAssets.some((a) => a.id === 'asset-peenya-roads')).toBe(true);

    const searched = filterAssets(enriched.enrichedAssets, { ...DEFAULT_FILTERS, query: 'cetp' });
    expect(searched).toHaveLength(1);
    expect(searched[0].id).toBe('asset-vatva-cetp');
  });

  it('builds chronological timeline including archived versions and sorts comparison rows', () => {
    const catalog = buildSeedCatalog();
    const enriched = enrichCatalog(catalog);

    const timeline = buildTimelineEvents(enriched.enrichedDocs, enriched.enrichedAssets);
    expect(timeline.length).toBeGreaterThan(enriched.enrichedDocs.length);
    expect(timeline.some((e) => e.kind === 'archived_version')).toBe(true);
    expect(timeline[0].sortKey).toBeGreaterThanOrEqual(timeline[timeline.length - 1].sortKey);

    const rows = sortComparisonRows(buildComparisonRows(enriched.enrichedAssets), 'slaTargetHours', 'asc');
    expect(rows[0].slaTargetHours).toBe(8);
  });

  it('exports formula-safe CSV and accessible plain-text summary report', () => {
    const catalog = buildSeedCatalog();
    const enriched = enrichCatalog(catalog);
    const csv = exportAssetsToCsv(enriched.enrichedAssets);
    expect(csv.split('\n')[0]).toContain('Industrial Estate');
    expect(csv).toContain('Chakan Phase II Arterial Roads & Culverts');
    expect(csv).toContain('Status Timestamp');

    const txt = exportAccessibleTextReport(enriched.enrichedAssets, enriched.asOfDate);
    expect(txt).toContain('ISSUE #5632');
    expect(txt).toContain('Zero private business data collected');
    expect(txt).toContain('SHA-256:');
  });
});

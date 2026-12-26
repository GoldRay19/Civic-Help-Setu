import { describe, expect, it } from 'vitest';
import { CATALOG_REFERENCE_DATE, createInitialCatalogSnapshot } from './catalog.js';
import {
  buildProjectLifecycleTimeline,
  computePortalMetrics,
  enrichProjects,
  filterAndSearchProjects,
  formatCitation,
  formatInrCurrency,
} from './portalEngine.js';

describe('districtMarketInfrastructurePortal engine (#5641)', () => {
  it('enriches projects with distinct health, conflicts, gaps, and missing document lists', () => {
    const catalog = createInitialCatalogSnapshot();
    const enriched = enrichProjects(catalog, CATALOG_REFERENCE_DATE);
    const byId = new Map(enriched.map((r) => [r.project.id, r]));

    expect(byId.get('PRJ-MKT-MH-001').health.state).toBe('healthy');
    expect(byId.get('PRJ-MKT-MH-001').missingDocs).toEqual([]);
    expect(byId.get('PRJ-MKT-MH-001').gap.hasGap).toBe(false);

    expect(byId.get('PRJ-MKT-UP-002').gap.hasGap).toBe(true);
    expect(byId.get('PRJ-MKT-UP-002').missingDocs).toContain('Completion Record');
    expect(byId.get('PRJ-MKT-UP-002').missingDocs).toContain('Official Opening Notice');

    expect(byId.get('PRJ-MKT-MP-003').health.state).toBe('conflicting');
    expect(byId.get('PRJ-MKT-KA-004').health.state).toBe('unavailable');
    expect(byId.get('PRJ-MKT-TN-005').health.state).toBe('review_warning');
  });

  it('supports cross-source search and deterministic multi-facet filtering', () => {
    const catalog = createInitialCatalogSnapshot();
    const enriched = enrichProjects(catalog, CATALOG_REFERENCE_DATE);

    const byRef = filterAndSearchProjects(enriched, 'EPROC-MH-NSK-2026-00412', {});
    expect(byRef.map((r) => r.project.id)).toEqual(['PRJ-MKT-MH-001']);

    const gaps = filterAndSearchProjects(enriched, '', { gapOnly: true });
    expect(gaps.length).toBeGreaterThanOrEqual(3);

    const conflicting = filterAndSearchProjects(enriched, '', { sourceHealth: 'conflicting' });
    expect(conflicting.map((r) => r.project.id)).toEqual(['PRJ-MKT-MP-003']);

    const mh = filterAndSearchProjects(enriched, '', { state: 'Maharashtra' });
    expect(mh.map((r) => r.project.id)).toEqual(['PRJ-MKT-MH-001', 'PRJ-MKT-MH-006']);
  });

  it('builds chronologically ordered lifecycle timelines with unavailable slots', () => {
    const catalog = createInitialCatalogSnapshot();
    const authMap = new Map(catalog.authorities.map((a) => [a.id, a]));
    const mh = catalog.projects.find((p) => p.id === 'PRJ-MKT-MH-001');
    const timeline = buildProjectLifecycleTimeline(mh, catalog.documents, authMap);

    expect(timeline.slots).toHaveLength(5);
    expect(timeline.slots.every((s) => s.availability === 'available')).toBe(true);
    expect(timeline.events.map((e) => e.documentType)).toEqual([
      'grant_order',
      'tender_document',
      'work_milestone',
      'completion_record',
      'opening_notice',
    ]);
  });

  it('computes derived KPI metrics, INR formatting, and reference citations', () => {
    const catalog = createInitialCatalogSnapshot();
    const enriched = enrichProjects(catalog, CATALOG_REFERENCE_DATE);
    const metrics = computePortalMetrics(enriched, catalog);

    expect(metrics.dataLayer).toBe('derived');
    expect(metrics.totalProjects).toBe(6);
    expect(metrics.archivedRevisionCount).toBeGreaterThanOrEqual(2);
    expect(metrics.openCorrections).toBe(2);

    expect(formatInrCurrency(42500000)).toBe('₹4.25 Cr');
    expect(formatInrCurrency(850000)).toBe('₹8.50 L');
    expect(formatInrCurrency(null)).toBe('Not disclosed');

    const citation = formatCitation(catalog.documents[0]);
    expect(citation).toContain('DOC-MH-001-GRANT');
    expect(citation).toContain('https://agriwelfare.gov.in/');
    expect(citation).toContain('v2.0.0');
  });
});

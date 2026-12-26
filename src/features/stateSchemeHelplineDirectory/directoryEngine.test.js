import { describe, expect, it } from 'vitest';
import { REFERENCE_AUDIT_DATE, createInitialDataset } from './catalog.js';
import {
  buildContactChangeTimeline,
  buildEnrichedDirectory,
  computeDirectoryMetrics,
  filterDirectoryRows,
  getArchivedAndWithdrawnContacts,
} from './directoryEngine.js';

describe('stateSchemeHelplineDirectory directoryEngine (#5642)', () => {
  it('links every official listing with complete provenance traceability statements', () => {
    const ds = createInitialDataset();
    const enriched = buildEnrichedDirectory(ds, { referenceDate: REFERENCE_AUDIT_DATE });

    enriched.rows.forEach((row) => {
      expect(row.isVerifiedOfficial).toBe(true);
      expect(row.traceabilityStatements.length).toBeGreaterThanOrEqual(3);
      row.traceabilityStatements.forEach((st) => {
        expect(st.sourceUrl).toMatch(/^https:\/\/.+\.(gov|nic)\.in/);
        expect(st.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(st.documentVersion).toMatch(/^\d+\.\d+\.\d+$/);
      });
    });
  });

  it('excludes non-official rows when officialOnly filter is enabled (default)', () => {
    const ds = createInitialDataset();
    const enriched = buildEnrichedDirectory(ds, { referenceDate: REFERENCE_AUDIT_DATE });
    const injectedCrowd = {
      ...enriched.rows[0],
      id: 'fake-crowd',
      dataLayer: 'public_submission',
      isVerifiedOfficial: false,
      helplineNumber: '1800-999-9999',
    };
    const filtered = filterDirectoryRows([...enriched.rows, injectedCrowd], {});
    expect(filtered.find((r) => r.id === 'fake-crowd')).toBeUndefined();
  });

  it('filters by state, status, health, search query, and archived toggle', () => {
    const ds = createInitialDataset();
    const enriched = buildEnrichedDirectory(ds, { referenceDate: REFERENCE_AUDIT_DATE });

    expect(filterDirectoryRows(enriched.rows, { stateCode: 'MH' })).toHaveLength(2);
    expect(filterDirectoryRows(enriched.rows, { stateCode: 'MH', includeArchived: false })).toHaveLength(1);
    expect(filterDirectoryRows(enriched.rows, { sourceHealth: 'stale' }).map((r) => r.id)).toEqual([
      'svc-up-pds-stale',
    ]);
    expect(filterDirectoryRows(enriched.rows, { sourceHealth: 'unavailable' }).map((r) => r.id)).toEqual([
      'svc-gj-labour-unavail',
    ]);
    expect(filterDirectoryRows(enriched.rows, { query: 'KRISHI/CIR/2026/089' }).length).toBeGreaterThanOrEqual(1);
  });

  it('surfaces changed and withdrawn numbers with replacement warnings', () => {
    const ds = createInitialDataset();
    const enriched = buildEnrichedDirectory(ds, { referenceDate: REFERENCE_AUDIT_DATE });
    const archived = getArchivedAndWithdrawnContacts(enriched.rows);
    const withdrawn = archived.find((r) => r.id === 'svc-rj-pension-withdrawn');
    const changed = archived.find((r) => r.id === 'svc-mh-agri-v1-archived');

    expect(withdrawn).toBeDefined();
    expect(withdrawn.doNotDialWarning).toContain('Withdrawn');
    expect(withdrawn.replacedByServiceId).toBe('svc-rj-pension-active');

    expect(changed).toBeDefined();
    expect(changed.doNotDialWarning).toContain('Replaced');
    expect(changed.replacedByServiceId).toBe('svc-mh-agri-v2-active');
  });

  it('builds a reverse-chronological contact change timeline with field-level version diffs', () => {
    const ds = createInitialDataset();
    const timeline = buildContactChangeTimeline(ds);
    expect(timeline.length).toBeGreaterThanOrEqual(ds.documents.length);

    for (let i = 1; i < timeline.length; i += 1) {
      expect(timeline[i - 1].date >= timeline[i].date).toBe(true);
    }

    const mhTransition = timeline.find((e) => e.id === 'evt-diff-svc-mh-agri-v1-archived-to-svc-mh-agri-v2-active');
    expect(mhTransition).toBeDefined();
    expect(mhTransition.diffs.some((d) => d.field === 'helplineNumber')).toBe(true);
  });

  it('computes accurate directory metrics across all states', () => {
    const ds = createInitialDataset();
    const enriched = buildEnrichedDirectory(ds, { referenceDate: REFERENCE_AUDIT_DATE });
    const metrics = computeDirectoryMetrics(enriched.rows, ds, enriched.healthReport);

    expect(metrics.totalOfficialRecords).toBe(ds.services.length);
    expect(metrics.archivedOrWithdrawnCount).toBe(2);
    expect(metrics.staleCount).toBe(1);
    expect(metrics.unavailableCount).toBe(1);
    expect(metrics.conflictAlertCount).toBeGreaterThanOrEqual(1);
    expect(metrics.pendingQueueCount).toBe(2);
  });
});

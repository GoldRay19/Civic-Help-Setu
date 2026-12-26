import { describe, expect, it } from 'vitest';
import { INITIAL_PUBLIC_SUBMISSIONS, INITIAL_RECORDS, REFERENCE_DATE } from './catalog.js';
import {
  buildCitationMarkdown,
  buildHousingBlockTimelines,
  buildTraceabilityAudit,
  exportReferencesCsv,
  exportReferencesJson,
  filterRecords,
  formatInr,
  getVersionComparisonSeries,
} from './trackerEngine.js';

describe('publicHousingRepairTracker engine', () => {
  it('builds housing-block timelines linking authority, service, project, docs, conflicts, and separated submissions', () => {
    const { timelines, healthReport } = buildHousingBlockTimelines(INITIAL_RECORDS, {
      referenceDate: REFERENCE_DATE,
      publicSubmissions: INITIAL_PUBLIC_SUBMISSIONS,
    });

    expect(timelines).toHaveLength(3);
    const mhada = timelines.find((t) => t.location.id === 'loc-mhada-b14');
    expect(mhada.authority.shortName).toBe('MHADA Mumbai Board');
    expect(mhada.service.grievanceRoute).toContain('Executive Engineer');
    expect(mhada.timelineEvents.length).toBeGreaterThanOrEqual(4);
    expect(mhada.conflicts.length).toBeGreaterThan(0);
    expect(mhada.unverifiedPublicSubmissions.every((s) => s.dataLayer === 'public_submission')).toBe(true);
    expect(healthReport.counts.total).toBeGreaterThan(10);
  });

  it('filters records across entity types, authorities, layers, health states, and search text', () => {
    const { healthReport } = buildHousingBlockTimelines(INITIAL_RECORDS, {
      referenceDate: REFERENCE_DATE,
      publicSubmissions: INITIAL_PUBLIC_SUBMISSIONS,
    });
    const combined = [...INITIAL_RECORDS, ...INITIAL_PUBLIC_SUBMISSIONS];

    expect(filterRecords(combined, { entityType: 'document', authorityId: 'auth-dda' }).length).toBe(4);
    expect(filterRecords(combined, { dataLayer: 'public_submission' }).length).toBe(2);
    expect(
      filterRecords(combined, { healthState: 'unavailable' }, healthReport.byRecordId).length
    ).toBe(1);
    expect(filterRecords(combined, { query: 'Sahyadri' }).length).toBeGreaterThanOrEqual(4);
  });

  it('detects version comparison series and verifies full traceability for official records', () => {
    const series = getVersionComparisonSeries(INITIAL_RECORDS);
    expect(series.length).toBeGreaterThanOrEqual(1);
    const liftSeries = series.find((s) => s.seriesId === 'series-mhada-b14-lift');
    expect(liftSeries.versions).toHaveLength(2);
    expect(liftSeries.changes.some((c) => c.field === 'approvedBudgetInr')).toBe(true);

    const audit = buildTraceabilityAudit(INITIAL_RECORDS);
    expect(audit.allTraceable).toBe(true);
    expect(audit.untraceableCount).toBe(0);
  });

  it('exports safe CSV, JSON, and Markdown citations and formats INR', () => {
    expect(formatInr(1850000)).toBe('₹18,50,000');

    const { healthReport } = buildHousingBlockTimelines(INITIAL_RECORDS, {
      referenceDate: REFERENCE_DATE,
    });
    const csv = exportReferencesCsv(INITIAL_RECORDS, healthReport.byRecordId);
    expect(csv).toContain('"Record ID"');
    expect(csv).toContain('"MHADA/MB/WO/2026/118-A"');

    const json = JSON.parse(
      exportReferencesJson([...INITIAL_RECORDS, ...INITIAL_PUBLIC_SUBMISSIONS])
    );
    expect(json.exportMetadata.includesUnverifiedPublicSubmissions).toBe(false);
    expect(json.exportMetadata.scope).toBe('public_common_area_facilities_only');

    const md = buildCitationMarkdown(INITIAL_RECORDS, healthReport.byRecordId);
    expect(md).toContain('no official accreditation');
    expect(md).toContain('https://mhada.gov.in/');
  });
});

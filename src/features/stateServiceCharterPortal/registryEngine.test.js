import { describe, expect, it } from 'vitest';
import { createInitialRegistryState } from './catalog.js';
import {
  buildRegistrySnapshot,
  buildRevisionTimeline,
  buildServiceTraceabilityReport,
  compareServiceVersions,
  exportCitationText,
  exportReferencesCsv,
  exportReferencesJson,
  searchRegistry,
} from './registryEngine.js';
import { DATA_LAYERS, HEALTH_STATES, assertNoComplianceScore } from './schemas.js';

describe('stateServiceCharterPortal registryEngine (#5646)', () => {
  it('keeps official, derived, and public submission layers separated with no compliance score', () => {
    const snapshot = buildRegistrySnapshot(createInitialRegistryState());
    expect(snapshot.layers.official.services.every((s) => s.dataLayer === DATA_LAYERS.OFFICIAL)).toBe(true);
    expect(snapshot.layers.publicSubmissions.every((q) => q.dataLayer === DATA_LAYERS.PUBLIC_SUBMISSION)).toBe(true);
    expect(snapshot.governance.infersComplianceScore).toBe(false);
    expect(assertNoComplianceScore(snapshot.layers.official)).toBe(true);
  });

  it('rejects state containing an inferred complianceScore', () => {
    const badState = createInitialRegistryState();
    badState.services[0].complianceScore = 88;
    expect(() => buildRegistrySnapshot(badState)).toThrow(/Compliance score/i);
  });

  it('supports cross-source search and multi-facet filtering including stale/conflicting/unavailable', () => {
    const snapshot = buildRegistrySnapshot(createInitialRegistryState());

    const byKeyword = searchRegistry(snapshot, { query: 'GR-208' });
    expect(byKeyword.services.length).toBeGreaterThanOrEqual(2);
    expect(byKeyword.documents.some((d) => d.referenceNumber === 'GAD/RTS/2026/GR-208')).toBe(true);

    const activeOnly = searchRegistry(snapshot, { includeSuperseded: false });
    expect(activeOnly.services.every((e) => e.officialRecord.statusCode !== 'superseded')).toBe(true);

    const stale = searchRegistry(snapshot, { health: HEALTH_STATES.STALE });
    expect(stale.services.some((e) => e.officialRecord.id === 'svc-dl-domicile-v1')).toBe(true);

    const conflicting = searchRegistry(snapshot, { health: HEALTH_STATES.CONFLICTING });
    expect(conflicting.services.length).toBe(2);

    const unavailable = searchRegistry(snapshot, { health: HEALTH_STATES.UNAVAILABLE });
    expect(unavailable.services.some((e) => e.officialRecord.id === 'svc-up-land-extract-v1')).toBe(true);
  });

  it('diffs service charter versions and traces changes to the official order and review date', () => {
    const snapshot = buildRegistrySnapshot(createInitialRegistryState());
    const diff = compareServiceVersions(snapshot, 'svc-mh-income-v1', 'svc-mh-income-v2');

    expect(diff.sameSeries).toBe(true);
    expect(diff.hasChanges).toBe(true);
    expect(diff.changes.some((c) => c.field === 'Service Standard Timeline')).toBe(true);
    expect(diff.changes.every((c) => c.tracedToOrderRef === 'GAD/RTS/2026/GR-208')).toBe(true);
    expect(diff.changes.every((c) => c.reviewDate === '2026-12-20')).toBe(true);
    expect(diff.documentDiff.addedDocuments.some((d) => d.includes('Self-Declaration'))).toBe(true);
    expect(diff.documentDiff.removedDocuments.some((d) => d.includes('Notarized Affidavit'))).toBe(true);
  });

  it('builds chronological timeline and material-statement traceability report', () => {
    const snapshot = buildRegistrySnapshot(createInitialRegistryState());
    const officialTimeline = buildRevisionTimeline(snapshot, { includePublicSubmissions: false });
    expect(officialTimeline.every((e) => e.dataLayer === DATA_LAYERS.OFFICIAL)).toBe(true);
    expect(officialTimeline[0].date >= officialTimeline[officialTimeline.length - 1].date).toBe(true);

    const combinedTimeline = buildRevisionTimeline(snapshot, { includePublicSubmissions: true });
    expect(combinedTimeline.some((e) => e.dataLayer === DATA_LAYERS.PUBLIC_SUBMISSION)).toBe(true);

    const trace = buildServiceTraceabilityReport(snapshot, 'svc-mh-income-v2');
    expect(trace.allStatementsTraced).toBe(true);
    expect(trace.statements.every((s) => s.orderReference === 'GAD/RTS/2026/GR-208')).toBe(true);
  });

  it('exports JSON, CSV, and plain-text references with no inferred compliance score and excludes public submissions by default', () => {
    const snapshot = buildRegistrySnapshot(createInitialRegistryState());
    const jsonDefault = JSON.parse(exportReferencesJson(snapshot));
    expect(jsonDefault.infersComplianceScore).toBe(false);
    expect(jsonDefault.publicSubmissionsUnverified).toBeUndefined();
    expect(jsonDefault.officialServices.length).toBe(snapshot.layers.official.services.length);

    const jsonWithPublic = JSON.parse(exportReferencesJson(snapshot, { includePublicSubmissions: true }));
    expect(jsonWithPublic.publicSubmissionsUnverified.length).toBeGreaterThan(0);

    const csv = exportReferencesCsv(snapshot);
    expect(csv.split('\n')[0]).toContain('"officialOrderRef"');
    expect(csv).toContain('GAD/RTS/2026/GR-208');

    const text = exportCitationText(snapshot);
    expect(text).toContain('NO official accreditation');
    expect(text).toContain('never calculates, infers, ranks');
  });
});

import { describe, expect, it } from 'vitest';
import { createInitialLakeDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import { CATALOG_REFERENCE_DATE, DOCUMENT_TYPES, HEALTH_STATES } from './schemas.js';
import {
  buildLakeTimelineSnapshot,
  compareLakes,
  exportEvidenceBundleCsv,
  exportEvidenceBundleJson,
  filterTimelineEvents,
} from './timelineEngine.js';

describe('timelineEngine search, comparisons, withholding & exports (#5626)', () => {
  it('builds snapshot with explicit states, withheld derived summaries, and retained sample/effective metadata', () => {
    const snap = buildLakeTimelineSnapshot(createInitialLakeDataset(), {
      referenceDate: CATALOG_REFERENCE_DATE,
      userObservations: [{ id: 'obs-1', summary: 'Gate locked', dataLayer: 'user_observation' }],
    });

    expect(snap.kpiSummary.doesNotCertifyEcologicalRecovery).toBe(true);
    expect(snap.alerts.conflictProgrammes.map((p) => p.id)).toContain('prog-pashan');
    expect(snap.alerts.staleEvents.some((e) => e.programmeId === 'prog-durgam')).toBe(true);
    expect(snap.alerts.unavailableEvents.some((e) => e.programmeId === 'prog-velachery')).toBe(true);
    expect(snap.alerts.missingProvenanceEvents.some((e) => e.programmeId === 'prog-feeder-blr')).toBe(true);

    const pashan = snap.programmes.find((p) => p.id === 'prog-pashan');
    expect(pashan.derived.indicatorState).toBe('withheld_conflict');

    const halWq = snap.timelineEvents.find((e) => e.recordId === 'doc-hal-wq-v110');
    expect(halWq.waterQuality.sampleDate).toBe('2026-10-18');
    expect(halWq.citation.sourceUrl).toContain('kspcb.karnataka.gov.in');

    const halAccess = snap.timelineEvents.find((e) => e.recordId === 'doc-hal-access-v110');
    expect(halAccess.effectivePeriod.startDate).toBe('2026-11-01');
    expect(halAccess.effectivePeriod.endDate).toBe('2027-02-28');
  });

  it('filters timeline events across query text, state, document type, health state, and access state', () => {
    const snap = buildLakeTimelineSnapshot(createInitialLakeDataset(), {
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    const byBod = filterTimelineEvents(snap.timelineEvents, { query: 'bod halasuru' });
    expect(byBod).toHaveLength(1);
    expect(byBod[0].recordId).toBe('doc-hal-wq-v110');

    const byState = filterTimelineEvents(snap.timelineEvents, { stateCode: 'MH' });
    expect(byState.every((e) => e.stateCode === 'MH')).toBe(true);

    const byType = filterTimelineEvents(snap.timelineEvents, {
      documentType: DOCUMENT_TYPES.MAINTENANCE_HANDOVER,
    });
    expect(byType.length).toBeGreaterThanOrEqual(2);

    const byHealth = filterTimelineEvents(snap.timelineEvents, {
      healthState: HEALTH_STATES.UNAVAILABLE,
    });
    expect(byHealth.map((e) => e.recordId)).toContain('doc-velachery-handover-v100');
  });

  it('generates neutral side-by-side lake comparison and safe JSON/CSV evidence bundles', () => {
    const snap = buildLakeTimelineSnapshot(createInitialLakeDataset(), {
      referenceDate: CATALOG_REFERENCE_DATE,
      userObservations: [{ id: 'obs-secret', summary: 'Separate civic note' }],
    });
    const comp = compareLakes(snap, 'prog-halasuru', 'prog-pashan');
    expect(comp.doesNotCertifyEcologicalRecovery).toBe(true);
    expect(comp.left.latestSampleDate).toBe('2026-10-18');
    expect(comp.right.hasAccessConflict).toBe(true);

    const jsonText = exportEvidenceBundleJson(snap, {
      role: ROLES.PUBLIC_VIEWER,
      includeObservations: true,
    });
    const parsed = JSON.parse(jsonText);
    expect(parsed.doesNotCertifyEcologicalRecovery).toBe(true);
    expect(parsed.separateUserObservations).toBeUndefined();

    const csvText = exportEvidenceBundleCsv(snap.timelineEvents);
    expect(csvText).toContain('sampleDate');
    expect(csvText).toContain('effectiveFrom');
    expect(csvText).toContain('reviewDate');
    expect(csvText).toContain('does NOT independently certify ecological recovery');
  });
});

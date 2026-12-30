import { describe, it, expect } from 'vitest';
import { createInitialDataset, REFERENCE_DATE } from './catalog.js';
import {
  buildAuditTimelines,
  buildTimelineCsv,
  compareDocuments,
  computeSummaryMetrics,
  filterTimelines,
} from './auditEngine.js';

describe('districtEmploymentExchangeVacancyAudit engine (#5617)', () => {
  it('assembles traceable timelines preserving superseded notices and explicit health states', () => {
    const dataset = createInitialDataset();
    const { timelines, conflicts } = buildAuditTimelines(dataset, { referenceDate: REFERENCE_DATE });

    expect(timelines).toHaveLength(5);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts.every((c) => c.programmeId === 'prog-pune-workshop-2026')).toBe(true);

    const lko = timelines.find((t) => t.id === 'prog-lko-technician-2026');
    expect(lko.events).toHaveLength(7);
    expect(lko.conflictCount).toBe(0);
    expect(lko.supersededCount).toBe(1);
    expect(lko.events[0].isSuperseded).toBe(true);
    expect(lko.events[0].issuerName).toContain('Lucknow');

    const pune = timelines.find((t) => t.id === 'prog-pune-workshop-2026');
    expect(pune.health.status).toBe('conflicting');
    expect(pune.conflictCount).toBeGreaterThanOrEqual(1);

    const staleProg = timelines.find((t) => t.id === 'prog-pune-stale-archive');
    expect(staleProg.health.status).toBe('stale');

    const chn = timelines.find((t) => t.id === 'prog-chn-support-2026');
    expect(chn.health.status).toBe('unavailable');

    const metrics = computeSummaryMetrics(timelines, conflicts, dataset.communityObservations);
    expect(metrics.programmeCount).toBe(5);
    expect(metrics.healthCounts.stale).toBe(1);
    expect(metrics.healthCounts.unavailable).toBe(1);
    expect(metrics.healthCounts.conflicting).toBe(1);
    expect(metrics.healthCounts.review_due_soon).toBe(1);
    expect(metrics.healthCounts.healthy).toBe(1);
    expect(metrics.supersededEvents).toBe(1);
    expect(metrics.pendingEditorialCount).toBe(3);
  });

  it('filters by query, jurisdiction, health, stage, and superseded toggle', () => {
    const dataset = createInitialDataset();
    const { timelines } = buildAuditTimelines(dataset, { referenceDate: REFERENCE_DATE });

    const onlyPune = filterTimelines(timelines, { jurisdictionId: 'jur-mh-pune' });
    expect(onlyPune).toHaveLength(2);
    expect(onlyPune.some((p) => p.id === 'prog-pune-workshop-2026')).toBe(true);
    expect(onlyPune.some((p) => p.id === 'prog-pune-stale-archive')).toBe(true);

    const onlyCorrigendum = filterTimelines(timelines, {
      stageType: 'corrigendum',
      includeSuperseded: false,
    });
    expect(onlyCorrigendum).toHaveLength(1);
    expect(onlyCorrigendum[0].visibleEvents.every((e) => !e.isSuperseded)).toBe(true);

    const byWord = filterTimelines(timelines, { query: 'corrigendum' });
    expect(byWord[0].id).toBe('prog-lko-technician-2026');
  });

  it('compares two versions and exports formula-safe CSV audit rows', () => {
    const dataset = createInitialDataset();
    const v1 = dataset.documents.find((d) => d.id === 'doc-lko-001-v1');
    const corr = dataset.documents.find((d) => d.id === 'doc-lko-003-corr');

    const cmp = compareDocuments(v1, corr);
    expect(cmp.ready).toBe(true);
    expect(cmp.diff.changes.some((c) => c.field === 'aggregateCounts.vacancies')).toBe(true);

    const { timelines } = buildAuditTimelines(dataset, { referenceDate: REFERENCE_DATE });
    const csv = buildTimelineCsv(timelines);
    expect(csv).toContain('"Programme ID"');
    expect(csv).toContain('"doc-lko-001-v1"');
    expect(csv).toContain('"Yes (Archived)"');
  });
});

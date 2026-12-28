import { beforeEach, describe, expect, it } from 'vitest';
import {
  assessStopAccessibility,
  buildImprovementReport,
  createObservation,
  filterStops,
  isRecordStale,
  normalizeFeatureValues,
  readStoredObservations,
  saveStoredObservations,
  STORAGE_KEY,
} from './busStopAccessibilityAuditService';

const completeOfficialStop = {
  id: 'official-1',
  name: 'Verified Stop',
  locality: 'Ward 4',
  sourceType: 'official',
  moderationStatus: 'verified',
  lastVerifiedAt: '2026-12-01T00:00:00.000Z',
  features: { shelter: 'yes', seating: 'yes', lighting: 'yes', kerbAccess: 'yes', tactilePaving: 'yes', routeSignage: 'yes' },
};

describe('bus stop accessibility audit service', () => {
  it('normalizes missing and invalid feature values to unknown', () => {
    expect(normalizeFeatureValues({ shelter: 'yes', seating: 'maybe' })).toMatchObject({
      shelter: 'yes', seating: 'unknown', lighting: 'unknown',
    });
  });

  it('never assesses citizen or demo records as accessible', () => {
    expect(assessStopAccessibility({ ...completeOfficialStop, sourceType: 'citizen-observation' }).status).toBe('not-assessed');
    expect(assessStopAccessibility({ ...completeOfficialStop, moderationStatus: 'pending-review' }).status).toBe('not-assessed');
  });

  it('requires every listed feature to be present before reporting the feature checklist complete', () => {
    expect(assessStopAccessibility(completeOfficialStop).status).toBe('verified-features-present');
    expect(assessStopAccessibility({ ...completeOfficialStop, features: { ...completeOfficialStop.features, kerbAccess: 'unknown' } }).status).toBe('gaps-recorded');
  });

  it('marks missing and old verification dates as stale', () => {
    expect(isRecordStale({ ...completeOfficialStop, lastVerifiedAt: null })).toBe(true);
    expect(isRecordStale(completeOfficialStop, Date.parse('2027-08-01T00:00:00.000Z'))).toBe(true);
  });

  it('filters by text, source and feature presence', () => {
    const records = [completeOfficialStop, { ...completeOfficialStop, id: 'citizen', sourceType: 'citizen-observation' }];
    expect(filterStops(records, { query: 'ward 4', source: 'official', feature: 'lighting' })).toHaveLength(1);
    expect(filterStops(records, { source: 'citizen-observation' })).toHaveLength(1);
  });

  it('validates observation details and marks new observations pending review', () => {
    expect(createObservation({ name: '', locality: '' }).ok).toBe(false);
    const result = createObservation({ name: 'Bus stop 12', locality: 'Ward 2', observedAt: '2026-12-20', features: { shelter: 'yes' } }, 'test-observation');
    expect(result.ok).toBe(true);
    expect(result.record.sourceType).toBe('citizen-observation');
    expect(result.record.moderationStatus).toBe('pending-review');
    expect(result.record.features.tactilePaving).toBe('unknown');
  });

  it('builds an authority-facing report with provenance warnings', () => {
    const report = buildImprovementReport({ ...completeOfficialStop, sourceType: 'citizen-observation', moderationStatus: 'pending-review' });
    expect(report).toContain('Record source: citizen-observation');
    expect(report).toContain('not a formal accessibility certification');
  });

  it('handles browser storage and malformed values safely', () => {
    const store = new Map();
    const storage = {
      getItem: (key) => store.get(key) || null,
      setItem: (key, value) => store.set(key, value),
    };
    expect(saveStoredObservations([{ id: 'a', sourceType: 'citizen-observation' }], storage).ok).toBe(true);
    expect(readStoredObservations(storage)).toHaveLength(1);
    store.set(STORAGE_KEY, '{broken');
    expect(readStoredObservations(storage)).toEqual([]);
  });
});

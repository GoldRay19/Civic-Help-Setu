import { describe, expect, it } from 'vitest';
import {
  buildOfflineStationChecklist,
  createFacilityObservation,
  createStationRecord,
  getFacilityStatus,
  getStationFreshness,
  validateNonIdentifyingObservation,
  validateStationRecord,
} from './pollingReadinessService';

const station = {
  stationName: 'Community School Polling Station',
  locality: 'Ward 8 public school',
  publicationStatus: 'published',
  facilities: [{ id: 'step-free-route', status: 'present' }],
  source: {
    authority: 'District Election Office',
    url: 'https://example.gov.in/election/station-notice',
    verifiedAt: '2026-12-20',
  },
};

describe('polling station readiness records', () => {
  it('requires a named station and locality without collecting an individual voter assignment', () => {
    expect(validateStationRecord(station)).toEqual([]);
    expect(validateStationRecord({ ...station, stationName: '' })).toContain('Station name is required and must be 120 characters or fewer.');
  });

  it('requires official authority source details for a verified freshness label', () => {
    expect(getStationFreshness(null).status).toBe('unverified');
    expect(getStationFreshness({ authority: 'DEO', url: station.source.url, verifiedAt: '2020-01-01' }).status).toBe('stale');
    expect(getStationFreshness(station.source).status).toBe('current');
  });

  it('creates station notes as pending review, not official boundary assignments', () => {
    const result = createStationRecord(station, 'station-1');
    expect(result.ok).toBe(true);
    expect(result.record.reviewState).toBe('pending-review');
    expect(result.record.recordOrigin).toBe('community-entered');
  });

  it('renders explicit present, absent and unknown facility labels', () => {
    expect(getFacilityStatus({ status: 'present' }).label).toContain('available');
    expect(getFacilityStatus({ status: 'absent' }).label).toContain('unavailable');
    expect(getFacilityStatus({ status: 'unknown' }).label).toContain('unknown');
  });
});

describe('non-identifying polling day observations', () => {
  const valid = {
    stationRecordId: 'station-1',
    issue: 'blocked-route',
    observedAt: '2026-12-28',
    details: 'Temporary barrier at the ramp entrance.',
  };

  it('accepts a short observation without voter assignment data', () => {
    const result = createFacilityObservation(valid, 'observation-1');
    expect(result.ok).toBe(true);
    expect(result.observation.containsPersonalAssignment).toBe(false);
    expect(result.observation.status).toBe('pending-review');
  });

  it('rejects voter ID, EPIC and personal reference numbers', () => {
    expect(validateNonIdentifyingObservation({ ...valid, details: 'Voter ID EPIC 1234567890' }).join(' ')).toContain('Do not include voter ID or EPIC details.');
    expect(validateNonIdentifyingObservation({ ...valid, details: 'Reference 123456789012' }).join(' ')).toContain('Do not include long identification numbers');
  });

  it('rejects private household address details', () => {
    expect(validateNonIdentifyingObservation({ ...valid, details: 'House no 22 at the entrance' }).join(' ')).toContain('private household address');
  });

  it('creates an offline checklist without looking up a voter record', () => {
    const checklist = buildOfflineStationChecklist('Community School');
    expect(checklist).toContain('Community School');
    expect(checklist).toContain('Do not share voter identification numbers');
    expect(checklist).toContain('does not look up or store an individual voter assignment');
  });
});

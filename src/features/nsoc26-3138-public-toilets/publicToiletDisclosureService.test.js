import { describe, expect, it } from 'vitest';
import {
  createAmenityObservation,
  createMaintenanceReport,
  createToiletFacility,
  findAmenityContradictions,
  getAccessibleAmenityLabel,
  getAmenityFreshness,
  TOILET_AMENITIES,
} from './publicToiletDisclosureService';

const facility = {
  name: 'Ward Public Toilet',
  locality: 'Ward 5 public market',
  localBody: 'Municipal Corporation',
  openingSchedule: '06:00–22:00',
  contactRoute: 'Municipal ward office portal',
};

describe('public toilet facility and amenity records', () => {
  it('validates and stores a facility candidate with a local-body route', () => {
    const result = createToiletFacility(facility, 'facility-1');
    expect(result.ok).toBe(true);
    expect(result.facility.reviewStatus).toBe('pending-review');
    expect(createToiletFacility({ ...facility, localBody: '' }).ok).toBe(false);
  });

  it('shows missing amenity data as unknown', () => {
    expect(getAmenityFreshness(null).status).toBe('unknown');
    expect(TOILET_AMENITIES.map((item) => item.id)).toContain('accessible-cubicle');
    expect(getAccessibleAmenityLabel('menstrual-bin')).toContain('Menstrual hygiene');
  });

  it('expires volatile community claims sooner than operator and official records', () => {
    const now = Date.parse('2026-12-28T12:00:00Z');
    const observation = {
      status: 'available',
      observedAt: '2026-12-28T00:00:00Z',
      evidenceSource: 'community-reported',
    };
    expect(getAmenityFreshness(observation, now).expired).toBe(false);
    expect(getAmenityFreshness({ ...observation, observedAt: '2026-12-26T00:00:00Z' }, now).status).toBe('expired');
    expect(getAmenityFreshness({ ...observation, evidenceSource: 'operator-confirmed', observedAt: '2026-12-25T00:00:00Z' }, now).expired).toBe(false);
  });

  it('keeps evidence classes separate on amenity observations', () => {
    const result = createAmenityObservation({
      facilityId: 'facility-1',
      amenityId: 'running-water',
      status: 'available',
      evidenceSource: 'operator-confirmed',
      observedAt: '2026-12-28T10:00',
      details: 'Operator confirmed water point working.',
    }, 'observation-1');
    expect(result.ok).toBe(true);
    expect(result.observation.evidenceSource).toBe('operator-confirmed');
    expect(result.observation.reporterIdentity).toBeNull();
    expect(createAmenityObservation({ ...result.observation, details: 'Reporter phone number 9999999999' }).ok).toBe(false);
  });

  it('detects contradictory non-expired observations for the same amenity', () => {
    const first = createAmenityObservation({
      facilityId: 'facility-1',
      amenityId: 'lighting',
      status: 'available',
      evidenceSource: 'operator-confirmed',
      observedAt: '2026-12-28T10:00',
    }, 'one').observation;
    const second = createAmenityObservation({
      facilityId: 'facility-1',
      amenityId: 'lighting',
      status: 'unavailable',
      evidenceSource: 'community-reported',
      observedAt: '2026-12-28T11:00',
    }, 'two').observation;
    expect(findAmenityContradictions([first, second], Date.parse('2026-12-28T12:00:00Z'))).toHaveLength(1);
  });

  it('creates anonymous maintenance reports and rejects reporter details', () => {
    const result = createMaintenanceReport({
      facilityId: 'facility-1',
      issue: 'cleaning',
      observedAt: '2026-12-28T10:00',
      details: 'Cubicle requires cleaning.',
    }, 'maintenance-1');
    expect(result.ok).toBe(true);
    expect(result.report.reporterIdentity).toBeNull();
    expect(result.report.status).toBe('pending-review');
    expect(createMaintenanceReport({
      facilityId: 'facility-1',
      issue: 'cleaning',
      observedAt: '2026-12-28T10:00',
      details: 'Reporter email person@example.com',
    }).ok).toBe(false);
  });
});

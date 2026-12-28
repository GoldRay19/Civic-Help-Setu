import { describe, expect, it } from 'vitest';
import {
  compareScheduleRevisions,
  createMissedTripReport,
  displayDeliveryEvidence,
  findDuplicateTripIds,
  findRouteOverlaps,
  getTripStatusLabel,
  validateCoarseLocation,
  validateTrip,
} from './waterTankerDispatchService';

const trip = {
  id: 'trip-1',
  routeId: 'route-1',
  ward: 'Ward A',
  scheduledFor: '2026-12-28',
  plannedWindow: '08:00–10:00',
  status: 'planned',
  revision: 1,
};

describe('water tanker dispatch board', () => {
  it('requires dispatch evidence before showing delivery quantity', () => {
    expect(displayDeliveryEvidence(trip).supported).toBe(false);
    const withEvidence = {
      ...trip,
      status: 'dispatched',
      dispatchRecord: {
        recordId: 'dispatch-55',
        recordedAt: '2026-12-28T08:20:00Z',
        sourceUrl: 'https://example.gov.in/dispatch/55',
        quantity: 5000,
        unit: 'litres',
      },
    };
    expect(validateTrip(withEvidence)).toEqual([]);
    expect(displayDeliveryEvidence(withEvidence).label).toBe('5000 litres');
    expect(validateTrip({ ...withEvidence, status: 'planned' })).toContain('Delivery claims require a dispatched or completed trip record.');
  });

  it('tracks schedule revisions and rejects non-increasing versions', () => {
    expect(compareScheduleRevisions(trip, { ...trip, revision: 2, plannedWindow: '09:00–11:00' })).toMatchObject({ ok: true, changed: true });
    expect(compareScheduleRevisions(trip, { ...trip, revision: 1 })).toMatchObject({ ok: false });
  });

  it('detects duplicate trip identifiers', () => {
    expect(findDuplicateTripIds([trip, { ...trip }, { ...trip, id: 'trip-2' }])).toEqual(['trip-1']);
  });

  it('detects overlapping windows for the same route and date', () => {
    const other = { ...trip, id: 'trip-2', plannedWindow: '09:30–11:00' };
    expect(findRouteOverlaps([trip, other])).toHaveLength(1);
    expect(findRouteOverlaps([trip, { ...other, routeId: 'route-2' }])).toHaveLength(0);
  });

  it('rejects private household locations and phone numbers', () => {
    expect(validateCoarseLocation('Ward 12 near public library').ok).toBe(true);
    expect(validateCoarseLocation('House no 12, Main Road').ok).toBe(false);
    expect(validateCoarseLocation('+91 9876543210').ok).toBe(false);
  });

  it('creates pending-review reports without storing phone or exact address fields', () => {
    const result = createMissedTripReport({
      tripId: 'trip-1',
      issue: 'missed',
      locality: 'Ward 12',
      observedAt: '2026-12-28T09:00',
      details: 'No tanker seen at public stand',
    }, 'report-1');
    expect(result.ok).toBe(true);
    expect(result.report.status).toBe('pending-review');
    expect(result.report.publicFields).not.toContain('phone');
    expect(result.report.publicFields).not.toContain('exactAddress');
  });

  it('labels schedule status without promising arrival', () => {
    expect(getTripStatusLabel('planned')).toContain('not a live arrival estimate');
    expect(getTripStatusLabel('delayed')).toContain('not confirmed');
  });
});

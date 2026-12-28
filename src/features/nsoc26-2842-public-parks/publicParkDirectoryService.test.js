import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl';
import {
  createParkMaintenanceReport,
  createParkRecord,
  findDuplicatePark,
  getAmenityState,
  getParkSourceState,
  moderateParkMaintenanceReport,
  moderateParkRecord,
  readParkModerationAudit,
} from './publicParkDirectoryService';

const source = {
  authority: 'Municipal Corporation',
  url: 'https://example.gov.in/parks/ward-5',
  checkedAt: new Date().toISOString().slice(0, 10),
};

const parkInput = {
  name: 'Ward 5 Public Park',
  locality: 'Ward 5 community area',
  district: 'Example District',
  openingHours: '06:00–21:00',
  contactRoute: 'Municipal complaint portal',
  accessibilityNotes: 'Step-free route near main gate.',
  amenities: [
    {
      id: 'playground',
      status: 'available',
      evidenceSource: 'official',
      observedAt: new Date().toISOString(),
    },
    {
      id: 'drinking-water',
      status: 'unknown',
      evidenceSource: 'unknown',
      observedAt: null,
    },
  ],
  source,
};

afterEach(() => setCurrentActor(null));

describe('public park directory records', () => {
  it('validates source-backed park candidates and holds them for review', () => {
    const result = createParkRecord(parkInput, [], 'park-1');
    expect(result.ok).toBe(true);
    expect(result.park.status).toBe('pending-review');
    expect(result.park.amenities).toHaveLength(2);
    expect(createParkRecord({ ...parkInput, source: null }).ok).toBe(false);
  });

  it('detects duplicate parks by normalized name and locality', () => {
    const existing = createParkRecord(parkInput, [], 'park-1').park;
    expect(findDuplicatePark([existing], {
      name: '  WARD 5 public park ',
      locality: 'ward 5 community area',
    }).id).toBe('park-1');
    expect(createParkRecord(parkInput, [existing]).ok).toBe(false);
  });

  it('marks stale sources and expired amenity evidence for re-verification', () => {
    expect(getParkSourceState({ ...source, checkedAt: '2020-01-01' }).status).toBe('stale');
    expect(getAmenityState({
      status: 'available',
      evidenceSource: 'community-reported',
      observedAt: '2020-01-01',
    }).status).toBe('expired');
    expect(getAmenityState({ status: 'unknown', evidenceSource: 'unknown' }).status).toBe('unknown');
  });

  it('creates anonymous maintenance reports and rejects personal details', () => {
    const result = createParkMaintenanceReport({
      parkId: 'park-1',
      category: 'lighting',
      observedAt: new Date().toISOString(),
      details: 'Pathway light near the public entrance is not working.',
    }, 'report-1');
    expect(result.ok).toBe(true);
    expect(result.report.reporterIdentity).toBeNull();
    expect(result.report.status).toBe('pending-review');
    expect(createParkMaintenanceReport({
      parkId: 'park-1',
      category: 'lighting',
      observedAt: new Date().toISOString(),
      details: 'Call my phone number 9999999999',
    }).ok).toBe(false);
  });
});

describe('park moderation authorization and audit trail', () => {
  it('denies citizen moderation even when the service is called directly', () => {
    setCurrentActor({ id: 'citizen-1', role: 'citizen', username: 'Citizen' });
    const park = createParkRecord(parkInput, [], 'park-2').park;
    expect(() => moderateParkRecord(park, 'approved', 'Source checked')).toThrow(/Not allowed/);
  });

  it('allows an admin decision and records actor, reason and status transition', () => {
    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Park Moderator' });
    const park = createParkRecord(parkInput, [], 'park-3').park;
    const result = moderateParkRecord(park, 'approved', 'Official local-body source reviewed.');
    expect(result.ok).toBe(true);
    expect(result.park.status).toBe('approved');
    expect(result.park.changeHistory[0]).toMatchObject({
      action: 'park-approved',
      actor: 'Park Moderator',
      previousStatus: 'pending-review',
      nextStatus: 'approved',
    });
  });

  it('requires a reason and records maintenance report decisions', () => {
    setCurrentActor({ id: 'admin-2', role: 'admin', username: 'Admin' });
    const report = createParkMaintenanceReport({
      parkId: 'park-1',
      category: 'water',
      observedAt: new Date().toISOString(),
      details: 'Water tap not working.',
    }, 'report-2').report;
    expect(moderateParkMaintenanceReport(report, 'resolved', '').ok).toBe(false);
    const resolved = moderateParkMaintenanceReport(report, 'resolved', 'Local body confirmed repair.');
    expect(resolved.report.status).toBe('resolved');
    expect(readParkModerationAudit([], [resolved.report])).toHaveLength(1);
  });
});

import { describe, expect, it } from 'vitest';
import {
  DIRECTORY_META,
  EMERGENCY_REPORTING_CHANNELS,
  OFFICIAL_SOURCES,
  ROUTINE_GUIDANCE_CHANNELS,
  VETERINARY_FACILITIES,
} from './catalog.js';
import {
  buildDirectorySummary,
  buildOfflineContactCard,
  detectJurisdictionOverlaps,
  evaluateAvailability,
  filterChannels,
  filterFacilities,
  getClosedFallback,
  resolveJurisdictionRouting,
} from './engine.js';

describe('veterinaryLivestockDirectory engine — closed facilities & overlapping jurisdiction (#7817)', () => {
  it('suppresses service availability on temporarily closed, permanently closed, and superseded facilities', () => {
    const closedIds = [
      'demo-pune-closed-dispensary',
      'demo-pune-superseded-clinic',
      'demo-pune-perm-closed-outpost',
    ];

    for (const id of closedIds) {
      const record = VETERINARY_FACILITIES.find((f) => f.id === id);
      expect(record).toBeDefined();
      const ev = evaluateAvailability(record, {
        sources: OFFICIAL_SOURCES,
        referenceDate: DIRECTORY_META.referenceDate,
      });
      expect(ev.isClosed).toBe(true);
      expect(ev.showConfirmedAvailability).toBe(false);
      expect(ev.confirmedAvailabilityText).toBeNull();
    }

    // Even if a closed facility were erroneously tagged with officialConfirmationRef
    const malformedClosed = {
      ...VETERINARY_FACILITIES.find((f) => f.id === 'demo-pune-closed-dispensary'),
      officialConfirmationRef: 'SHOULD-NOT-LEAK',
      publishedAvailability: 'Open 24x7',
    };
    const evMalformed = evaluateAvailability(malformedClosed, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(evMalformed.showConfirmedAvailability).toBe(false);
    expect(evMalformed.confirmedAvailabilityText).toBeNull();
  });

  it('excludes closed facilities from confirmed_only and excludeClosed filters, while surfacing them under closed_only', () => {
    const confirmedOnly = filterFacilities(VETERINARY_FACILITIES, {
      availability: 'confirmed_only',
    });
    expect(confirmedOnly.length).toBeGreaterThan(0);
    expect(
      confirmedOnly.some((f) =>
        ['temporarily_closed', 'permanently_closed', 'superseded'].includes(f.availabilityStatus),
      ),
    ).toBe(false);

    const closedOnly = filterFacilities(VETERINARY_FACILITIES, {
      availability: 'closed_only',
    });
    expect(closedOnly.map((f) => f.id).sort()).toEqual([
      'demo-pune-closed-dispensary',
      'demo-pune-perm-closed-outpost',
      'demo-pune-superseded-clinic',
    ]);

    const hiddenClosed = filterFacilities(VETERINARY_FACILITIES, {
      districtId: 'pune_demo',
      excludeClosed: true,
    });
    expect(hiddenClosed.map((f) => f.id)).toEqual(['demo-pune-polyclinic-active']);
  });

  it('resolves active non-closed fallbacks for closed and superseded facilities', () => {
    const superseded = VETERINARY_FACILITIES.find((f) => f.id === 'demo-pune-superseded-clinic');
    const fallback = getClosedFallback(superseded, VETERINARY_FACILITIES);
    expect(fallback?.id).toBe('demo-pune-polyclinic-active');

    // Never chains to another closed facility even if fallbackFacilityId points to one
    const closedChain = [
      {
        ...superseded,
        id: 'closed-a',
        supersededById: 'closed-b',
      },
      {
        ...VETERINARY_FACILITIES.find((f) => f.id === 'demo-pune-closed-dispensary'),
        id: 'closed-b',
      },
      VETERINARY_FACILITIES.find((f) => f.id === 'fac-national-dahd-mvu'),
    ];
    const safeFallback = getClosedFallback(closedChain[0], closedChain);
    expect(safeFallback?.id).toBe('fac-national-dahd-mvu');
  });

  it('detects overlapping jurisdictions across districts and routes emergency vs routine separately', () => {
    const allOverlaps = detectJurisdictionOverlaps(VETERINARY_FACILITIES, 'all');
    const districtIds = allOverlaps.map((o) => o.districtId);
    expect(districtIds).toContain('tis_hazari');
    expect(districtIds).toContain('kerala_statewide');
    expect(districtIds).toContain('kollam');
    expect(districtIds).toContain('surguja');
    expect(districtIds).toContain('pune_demo');

    // Single-authority district must not be falsely flagged
    expect(detectJurisdictionOverlaps(VETERINARY_FACILITIES, 'chandigarh_ut')).toEqual([]);

    const delhiOverlap = detectJurisdictionOverlaps(VETERINARY_FACILITIES, 'tis_hazari')[0];
    expect(delhiOverlap.authorities.length).toBeGreaterThanOrEqual(2);
    expect(delhiOverlap.emergencyRoutingNote).toContain('Tis Hazari');
    expect(delhiOverlap.routineRoutingNote).toContain('MCD');

    const puneEmergencyRoute = resolveJurisdictionRouting({
      districtId: 'pune_demo',
      careLane: 'emergency_reporting',
      facilities: VETERINARY_FACILITIES,
      emergencyChannels: EMERGENCY_REPORTING_CHANNELS,
      routineChannels: ROUTINE_GUIDANCE_CHANNELS,
    });
    expect(puneEmergencyRoute.hasOverlap).toBe(true);
    expect(puneEmergencyRoute.closedInDistrict.length).toBe(3);
    expect(puneEmergencyRoute.activeRecommendations.map((f) => f.id)).toEqual([
      'demo-pune-polyclinic-active',
    ]);

    const puneRoutineRoute = resolveJurisdictionRouting({
      districtId: 'pune_demo',
      careLane: 'routine_guidance',
      facilities: VETERINARY_FACILITIES,
      emergencyChannels: EMERGENCY_REPORTING_CHANNELS,
      routineChannels: ROUTINE_GUIDANCE_CHANNELS,
    });
    expect(puneRoutineRoute.activeRecommendations).toEqual([]);
    expect(puneRoutineRoute.laneChannels.every((c) => c.careLane === 'routine_guidance')).toBe(
      true,
    );
  });

  it('builds district-scoped offline contact cards including closed notices and overlap routing', () => {
    const card = buildOfflineContactCard({
      districtId: 'pune_demo',
      language: 'en',
    });
    expect(card.emergencyContacts.some((c) => c.phone === '1962')).toBe(true);
    expect(card.closedFacilities.length).toBe(3);
    expect(card.overlaps.length).toBe(1);
    expect(card.plainText).toContain('CLOSED / SUPERSEDED NOTICES');
    expect(card.plainText).toContain('OVERLAPPING JURISDICTION ROUTING');
    expect(card.plainText).toContain('Sample District Veterinary Polyclinic');

    const delhiChannels = filterChannels(EMERGENCY_REPORTING_CHANNELS, {
      stateId: 'delhi',
      districtId: 'tis_hazari',
    });
    expect(delhiChannels.some((c) => c.id === 'emg-tis-hazari-24x7')).toBe(true);
    expect(delhiChannels.some((c) => c.id === 'emg-national-1962')).toBe(true);

    const summary = buildDirectorySummary();
    expect(summary.closedCount).toBe(3);
    expect(summary.overlappingDistricts).toBeGreaterThanOrEqual(5);
  });
});

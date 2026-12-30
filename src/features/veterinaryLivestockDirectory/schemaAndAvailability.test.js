import { describe, expect, it } from 'vitest';
import {
  DIRECTORY_META,
  EMERGENCY_REPORTING_CHANNELS,
  OFFICIAL_SOURCES,
  ROUTINE_GUIDANCE_CHANNELS,
  VACCINATION_PROGRAMS,
  VETERINARY_FACILITIES,
} from './catalog.js';
import {
  validateDirectoryDataset,
  validateFacilityRecord,
  validateOfficialSource,
} from './schema.js';
import { evaluateAvailability, safeExternalUrl, safePhoneHref } from './engine.js';

describe('veterinaryLivestockDirectory schema & availability gate (#7817)', () => {
  it('validates the entire directory dataset cleanly', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      facilities: VETERINARY_FACILITIES,
      emergencyChannels: EMERGENCY_REPORTING_CHANNELS,
      routineChannels: ROUTINE_GUIDANCE_CHANNELS,
      vaccinationPrograms: VACCINATION_PROGRAMS,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.facilityErrors).toEqual([]);
    expect(result.emergencyErrors).toEqual([]);
    expect(result.routineErrors).toEqual([]);
    expect(result.vaccinationErrors).toEqual([]);
  });

  it('rejects unsafe URLs and malformed phone hrefs', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBe('');
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeExternalUrl('https://www.dahd.gov.in/schemes-programmes/lhdcp')).toContain(
      'https://www.dahd.gov.in/',
    );
    expect(safePhoneHref('1962')).toBe('tel:1962');
    expect(safePhoneHref('javascript:alert(1)')).toBe('');

    const badSource = validateOfficialSource({
      id: 'bad',
      title: 'Bad URL',
      url: 'javascript:alert(1)',
      layer: 'official_public',
      dataKind: 'official_reference',
      lastVerifiedAt: '2026-12-29',
    });
    expect(badSource.valid).toBe(false);
  });

  it('enforces strict schema requirements on confirmed, closed, and overlapping records', () => {
    const sourceIds = new Set(['src-dahd-lhdcp']);

    expect(
      validateFacilityRecord(
        {
          id: 'bad-confirmed',
          name: 'Unbacked Confirmed Clinic',
          stateId: 'national',
          districtId: 'all_india',
          authorityId: 'test',
          authorityName: 'Test Auth',
          recordType: 'hospital',
          careLane: 'routine_guidance',
          availabilityStatus: 'officially_confirmed',
          layer: 'broadcaster_report',
          dataKind: 'illustrative_demo',
          lastVerifiedAt: '2026-12-29',
          publishedAvailability: 'Open 24x7',
          speciesSupported: ['cattle_buffalo'],
          sourceIds: ['src-dahd-lhdcp'],
        },
        sourceIds,
      ).valid,
    ).toBe(false);

    expect(
      validateFacilityRecord(
        {
          id: 'bad-closed',
          name: 'Missing Reason Closure',
          stateId: 'national',
          districtId: 'all_india',
          authorityId: 'test',
          authorityName: 'Test Auth',
          recordType: 'dispensary',
          careLane: 'routine_guidance',
          availabilityStatus: 'temporarily_closed',
          layer: 'official_public',
          dataKind: 'illustrative_demo',
          lastVerifiedAt: '2026-12-29',
          speciesSupported: ['cattle_buffalo'],
          sourceIds: ['src-dahd-lhdcp'],
        },
        sourceIds,
      ).valid,
    ).toBe(false);

    expect(
      validateFacilityRecord(
        {
          id: 'bad-superseded',
          name: 'Missing Replacement Link',
          stateId: 'national',
          districtId: 'all_india',
          authorityId: 'test',
          authorityName: 'Test Auth',
          recordType: 'dispensary',
          careLane: 'routine_guidance',
          availabilityStatus: 'superseded',
          closureReason: 'Merged into another hospital',
          layer: 'official_public',
          dataKind: 'illustrative_demo',
          lastVerifiedAt: '2026-12-29',
          speciesSupported: ['cattle_buffalo'],
          sourceIds: ['src-dahd-lhdcp'],
        },
        sourceIds,
      ).valid,
    ).toBe(false);

    expect(
      validateFacilityRecord(
        {
          id: 'bad-overlap',
          name: 'Single Authority Flagged Overlap',
          stateId: 'national',
          districtId: 'all_india',
          authorityId: 'test',
          authorityName: 'Test Auth',
          overlappingJurisdiction: true,
          jurisdictionAuthorities: [{ id: 'test', name: 'Only One', role: 'primary' }],
          recordType: 'hospital',
          careLane: 'routine_guidance',
          availabilityStatus: 'unconfirmed',
          layer: 'official_public',
          dataKind: 'illustrative_demo',
          lastVerifiedAt: '2026-12-29',
          speciesSupported: ['cattle_buffalo'],
          sourceIds: ['src-dahd-lhdcp'],
        },
        sourceIds,
      ).valid,
    ).toBe(false);
  });

  it('shows confirmed availability ONLY for fresh, reachable, official_public confirmed records', () => {
    const confirmed = VETERINARY_FACILITIES.find((f) => f.id === 'fac-delhi-tis-hazari');
    const evConfirmed = evaluateAvailability(confirmed, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(evConfirmed.showConfirmedAvailability).toBe(true);
    expect(evConfirmed.confirmedAvailabilityText).toContain('24 hours');

    // Broadcaster report must NEVER expose confirmed availability even with fake ref/text
    const broadcasterEv = evaluateAvailability(
      {
        ...confirmed,
        layer: 'broadcaster_report',
        officialConfirmationRef: 'FAKE-REF',
      },
      { sources: OFFICIAL_SOURCES, referenceDate: DIRECTORY_META.referenceDate },
    );
    expect(broadcasterEv.showConfirmedAvailability).toBe(false);
    expect(broadcasterEv.confirmedAvailabilityText).toBeNull();

    // Archived record must NEVER expose confirmed availability
    const archivedEv = evaluateAvailability(
      {
        ...confirmed,
        layer: 'archived_official',
        availabilityStatus: 'archived',
      },
      { sources: OFFICIAL_SOURCES, referenceDate: DIRECTORY_META.referenceDate },
    );
    expect(archivedEv.showConfirmedAvailability).toBe(false);
    expect(archivedEv.confirmedAvailabilityText).toBeNull();

    // Stale confirmation must be suppressed
    const staleEv = evaluateAvailability(confirmed, {
      sources: OFFICIAL_SOURCES,
      referenceDate: '2027-06-30',
    });
    expect(staleEv.showConfirmedAvailability).toBe(false);
    expect(staleEv.statusCode).toBe('stale');
    expect(staleEv.confirmedAvailabilityText).toBeNull();

    // Unavailable link must suppress availability
    const unavailable = VETERINARY_FACILITIES.find((f) => f.id === 'fac-kerala-mvu-1962');
    const unavailEv = evaluateAvailability(unavailable, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(unavailEv.showConfirmedAvailability).toBe(false);
    expect(unavailEv.statusCode).toBe('link_unavailable');
  });

  it('strictly separates emergency reporting channels from routine guidance channels', () => {
    expect(EMERGENCY_REPORTING_CHANNELS.every((c) => c.careLane === 'emergency_reporting')).toBe(
      true,
    );
    expect(ROUTINE_GUIDANCE_CHANNELS.every((c) => c.careLane === 'routine_guidance')).toBe(true);
    const emergencyIds = new Set(EMERGENCY_REPORTING_CHANNELS.map((c) => c.id));
    for (const routine of ROUTINE_GUIDANCE_CHANNELS) {
      expect(emergencyIds.has(routine.id)).toBe(false);
    }
  });
});

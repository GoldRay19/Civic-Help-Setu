import { describe, expect, it } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  DATA_LAYERS,
  compareSemver,
  diffRecordVersions,
  isOfficialHttpsUrl,
  isValidIsoDate,
  isValidIsoTimestamp,
  isValidSha256Hex,
  matchesJurisdiction,
  migrateRecordToCurrentVersion,
  normalizeReservationBreakdown,
  sumReservationBreakdown,
} from './schemas.js';

describe('schemas (#5628)', () => {
  it('validates SHA-256 hex checksums strictly', () => {
    expect(isValidSha256Hex('a'.repeat(64))).toBe(true);
    expect(isValidSha256Hex('ABCDEF0123456789'.repeat(4))).toBe(true);
    expect(isValidSha256Hex('a'.repeat(63))).toBe(false);
    expect(isValidSha256Hex('g'.repeat(64))).toBe(false);
    expect(isValidSha256Hex(null)).toBe(false);
  });

  it('validates ISO dates, timestamps, semver, and official HTTPS domains', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-26T09:15:00Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-26 09:15:00')).toBe(false);
    expect(compareSemver('1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(isOfficialHttpsUrl('https://mpsc.gov.in/adv_notification')).toBe(true);
    expect(isOfficialHttpsUrl('http://mpsc.gov.in/adv_notification')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/fake-notice')).toBe(false);
  });

  it('normalizes and sums aggregate reservation breakdowns safely', () => {
    const breakdown = normalizeReservationBreakdown({ UR: 4, OBC: 2, SC: 1, ST: -1, EWS: 1 });
    expect(breakdown).toEqual({ UR: 4, OBC: 2, SC: 1, ST: 0, EWS: 1, PwBD: 0 });
    expect(sumReservationBreakdown(breakdown)).toBe(8);
  });

  it('migrates legacy v0.9.0 records to v1.0.0 with provenance lineage', () => {
    const legacy = {
      id: 'prog-legacy-1',
      entityType: 'programme',
      schemaVersion: '0.9.0',
      layer: 'community',
      title: 'Legacy Notice',
      sourceName: 'State Higher Ed Dept',
      sourceUrl: 'https://dhepune.gov.in/legacy',
      lastVerified: '2026-11-01',
      vacancies: 6,
      seriesId: 'series-legacy',
    };
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.dataLayer).toBe(DATA_LAYERS.COMMUNITY_SUBMITTED);
    expect(migrated.vacantPostsReported).toBe(6);
    expect(migrated.logicalSeriesId).toBe('series-legacy');
    expect(migrated.provenance.sourceName).toBe('State Higher Ed Dept');
    expect(migrated.provenance.reviewedAt).toBe('2026-11-01');
    expect(migrated.provenance.checksumStatus).toBe('unavailable');
    expect(migrated.vacancies).toBeUndefined();
    expect(migrated.layer).toBeUndefined();
  });

  it('computes deterministic nested diffs including provenance and reservation counts', () => {
    const prev = {
      id: 'p1',
      vacantPostsReported: 10,
      reservationBreakdown: { UR: 4, OBC: 3, SC: 1, ST: 1, EWS: 1, PwBD: 0 },
      provenance: { documentVersion: '1.0.0', reviewedAt: '2026-08-11' },
    };
    const curr = {
      id: 'p1',
      vacantPostsReported: 12,
      reservationBreakdown: { UR: 5, OBC: 3, SC: 2, ST: 1, EWS: 1, PwBD: 0 },
      provenance: { documentVersion: '1.1.0', reviewedAt: '2026-12-22' },
    };
    const diffs = diffRecordVersions(prev, curr);
    const fields = diffs.map((d) => d.field);
    expect(fields).toContain('vacantPostsReported');
    expect(fields).toContain('reservationBreakdown.UR');
    expect(fields).toContain('reservationBreakdown.SC');
    expect(fields).toContain('provenance.documentVersion');
    expect(fields).toContain('provenance.reviewedAt');
  });

  it('matches jurisdictions accurately and reports missing or mismatched scopes', () => {
    const authorityMap = new Map([
      ['auth-mh', { id: 'auth-mh', state: 'Maharashtra', jurisdictionScope: 'state', districtsCovered: ['Pune', 'Nagpur'] }],
      ['auth-rj-dist', { id: 'auth-rj-dist', state: 'Rajasthan', jurisdictionScope: 'district', districtsCovered: ['Jaipur'] }],
    ]);
    const locationMap = new Map([
      ['loc-pune', { id: 'loc-pune', state: 'Maharashtra', district: 'Pune' }],
    ]);

    expect(
      matchesJurisdiction(
        { id: 'prog-1', entityType: 'programme', authorityId: 'auth-mh', locationId: 'loc-pune' },
        { state: 'Maharashtra', district: 'Pune' },
        authorityMap,
        locationMap
      )
    ).toEqual({ matches: true, status: 'match', reason: 'Jurisdiction matched.' });

    expect(
      matchesJurisdiction(
        { id: 'prog-1', entityType: 'programme', authorityId: 'auth-mh', locationId: 'loc-pune' },
        { state: 'Karnataka' },
        authorityMap,
        locationMap
      ).status
    ).toBe('mismatch_state');

    expect(
      matchesJurisdiction(
        { id: 'prog-1', entityType: 'programme', authorityId: 'auth-mh', locationId: 'loc-pune' },
        { state: 'Maharashtra', district: 'Nagpur' },
        authorityMap,
        locationMap
      ).status
    ).toBe('mismatch_district');

    expect(
      matchesJurisdiction(
        { id: 'prog-missing', entityType: 'programme' },
        { state: 'Maharashtra' },
        authorityMap,
        locationMap
      ).status
    ).toBe('missing_jurisdiction');

    expect(
      matchesJurisdiction(
        { id: 'auth-rj-dist', entityType: 'authority', state: 'Rajasthan', jurisdictionScope: 'district', districtsCovered: ['Jaipur'] },
        { state: 'Rajasthan', district: 'Jaipur' },
        authorityMap,
        locationMap
      ).matches
    ).toBe(true);
  });
});

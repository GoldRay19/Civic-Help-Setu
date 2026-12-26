import { describe, expect, it } from 'vitest';
import {
  LEGACY_SCHEMA_VERSION,
  SCHEMA_VERSION,
  compareSemver,
  diffCalendarDays,
  isHttpsUrl,
  isValidIsoDate,
  migrateLegacyRecord,
  validateOfficialUrl,
} from './schemas.js';

describe('municipalParkClosureTracker schemas (#5511)', () => {
  it('validates HTTPS official .gov.in / .nic.in URLs and rejects insecure or non-official domains', () => {
    expect(isHttpsUrl('https://bbmp.gov.in/notices/1')).toBe(true);
    expect(isHttpsUrl('http://bbmp.gov.in/notices/1')).toBe(false);
    expect(validateOfficialUrl('https://www.ndmc.gov.in/horticulture').valid).toBe(true);
    expect(validateOfficialUrl('https://portal.cpwd.nic.in/parks').valid).toBe(true);
    expect(validateOfficialUrl('http://bbmp.gov.in/notices').valid).toBe(false);
    expect(validateOfficialUrl('https://unofficial-blog.com/park').valid).toBe(false);
  });

  it('validates real calendar ISO dates and computes factual calendar day differences', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(diffCalendarDays('2026-10-15', '2026-11-20')).toBe(36);
    expect(compareSemver('1.2.0', '1.0.0')).toBeGreaterThan(0);
  });

  it('migrates legacy 0.9.0 closure records to 1.0.0 and leaves unpublished reopening null', () => {
    const legacy = {
      id: 'not-leg-1',
      entityType: 'closure_notice',
      schemaVersion: LEGACY_SCHEMA_VERSION,
      parkId: 'park-test',
      authorityId: 'auth-test',
      noticeRef: 'BBMP/LEG/01',
      closureScope: 'emergency_closure',
      affectedAmenities: ['walking_track'],
      statedReasonCategory: 'emergency_maintenance',
      statedReason: 'Emergency branch clearance',
      sourceName: 'BBMP Portal',
      sourceUrl: 'https://bbmp.gov.in/leg/01',
      publishedAt: '2026-12-20',
      retrievedAt: '2026-12-21T09:00:00Z',
      reviewedAt: '2026-12-21',
    };

    const migrated = migrateLegacyRecord(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.dataLayer).toBe('official_record');
    expect(migrated.expectedReopeningDate).toBeNull();
    expect(migrated.provenance.sourceUrl).toBe('https://bbmp.gov.in/leg/01');
  });
});

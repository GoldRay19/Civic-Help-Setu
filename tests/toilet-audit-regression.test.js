import { describe, it, expect } from 'vitest';
import { MOCK_SERVICES } from '../src/data/services.js';
import { SEED_PUBLIC_TOILETS } from '../src/data/publicToilets.js';
import { SCHEMA_VERSION } from '../src/data/publicToiletContract.js';

import { TOILET_AUDIT_CATALOG } from '../src/data/toiletAuditCatalog.js';

import { TOILET_AUDIT_CATALOG_RECORDS } from '../src/data/toiletAuditNetworkCatalog.js';

import { safeHttpUrl } from '../src/utils/safeContent.js';

describe('Public toilet service discovery & official-source regression (#4317)', () => {
  it('preserves existing public-toilet-directory service entry and official SBM-U link', () => {
    const entry = MOCK_SERVICES.find((service) => service.id === 'public-toilet-directory');
    expect(entry).toBeDefined();
    expect(entry.name).toContain('Public Toilet Availability');
    expect(entry.officialSources?.length).toBeGreaterThan(0);
    for (const source of entry.officialSources) {
      expect(safeHttpUrl(source.url)).toMatch(/^https?:\/\//);
    }
    expect(entry.officialSources[0].url).toBe('https://swachhbharaturban.gov.in');
  });

  it('keeps existing v1 publicToiletContract schema and seeded facilities intact', () => {
    expect(SCHEMA_VERSION).toBe(1);
    expect(SEED_PUBLIC_TOILETS.length).toBeGreaterThanOrEqual(5);
    const seedIds = new Set(SEED_PUBLIC_TOILETS.map((f) => f.id));
    const linked = TOILET_AUDIT_CATALOG.filter((r) => r.linkedFacilityId);
    expect(linked.length).toBe(5);

    // Every linkedFacilityId in the v2 audit catalog references a real existing v1 seed facility
    const linked = TOILET_AUDIT_CATALOG_RECORDS.filter((r) => r.linkedFacilityId);
    expect(linked.length).toBeGreaterThan(0);

    for (const record of linked) {
      expect(seedIds.has(record.linkedFacilityId)).toBe(true);
    }
  });


  it('ensures every official source and contact destination URL in the audit catalog is safe HTTPS', () => {
    for (const record of TOILET_AUDIT_CATALOG) {

  it('ensures every official source and contact destination URL across the audit catalog is safe http(s)', () => {
    for (const record of TOILET_AUDIT_CATALOG_RECORDS) {

      expect(safeHttpUrl(record.source?.url)).toMatch(/^https:\/\//);
      if (record.contactDestination?.url) {
        expect(safeHttpUrl(record.contactDestination.url)).toMatch(/^https:\/\//);
      }
    }
  });
});

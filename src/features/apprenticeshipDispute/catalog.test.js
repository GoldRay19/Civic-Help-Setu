import { describe, expect, it } from 'vitest';
import {
  assessFreshness,
  detectCatalogConflicts,
  formatCitation,
  indexRecords,
  isTrustedOfficialUrl,
  jurisdictionRuleConfigs,
  jurisdictions,
  records,
  searchCatalog,
} from './catalog';

describe('apprenticeship dispute catalog', () => {
  it('indexes bundled records, collapses byte-identical duplicates, and validates rule configs', () => {
    const indexed = indexRecords([...records, records[0]]);
    expect(indexed).toHaveLength(records.length);

    for (const code of Object.keys(jurisdictions)) {
      expect(jurisdictionRuleConfigs[code]).toBeDefined();
      expect(jurisdictionRuleConfigs[code].version).toBe('1.0');
      expect(jurisdictionRuleConfigs[code].lastVerifiedDate).toBe('2026-12-25');
    }
  });

  it('rejects untrusted URLs, bad dates, invalid jurisdictions, broken stage links, and conflicting duplicates', () => {
    const sample = records[0];

    expect(isTrustedOfficialUrl('https://www.apprenticeshipindia.gov.in/')).toBe(true);
    expect(isTrustedOfficialUrl('http://www.apprenticeshipindia.gov.in/')).toBe(false);
    expect(isTrustedOfficialUrl('https://example.com/fake')).toBe(false);

    for (const patch of [
      { url: 'https://example.com/fake' },
      { url: 'http://www.apprenticeshipindia.gov.in/' },
      { lastVerifiedDate: '2026-02-30' },
      { publishedDate: '2026-12-30' },
      { effectiveDate: '2026-12-30' },
      { jurisdiction: 'XX' },
      { nextStageId: 'mh-rdsde-authority' },
      { title: '   ' },
      { officialDisclosure: 'Conflicting payload' },
    ]) {
      expect(() => indexRecords([...records, { ...sample, ...patch }])).toThrow();
    }
  });

  it('flags stale, disputed, conflicted, retired, invalid-date, and unavailable states', () => {
    const stipendRow = records.find((row) => row.id === 'in-stipend-notice');
    const cleanRow = records.find((row) => row.id === 'in-cpgrams-escalation');

    expect(assessFreshness(stipendRow, { state: 'approved' }, '2026-12-25')).toMatchObject({
      state: 'approved-conflict',
      isConflicting: true,
      isStale: false,
    });
    expect(assessFreshness(stipendRow, { state: 'approved' }, '2027-02-15')).toMatchObject({
      state: 'stale',
      isStale: true,
      isConflicting: true,
    });
    expect(assessFreshness(cleanRow, { state: 'pending' }, '2027-02-15')).toMatchObject({
      state: 'stale-disputed',
      isStale: true,
      isConflicting: true,
    });
    expect(assessFreshness(cleanRow, { state: 'retired' }, '2026-12-25')).toMatchObject({
      state: 'retired',
      isRetired: true,
    });
    expect(assessFreshness(cleanRow, null, '2026-12-25')).toMatchObject({
      state: 'unverified',
      isUnavailable: true,
    });
    expect(assessFreshness(cleanRow, { state: 'approved' }, '2026-12-01')).toMatchObject({
      state: 'invalid-date',
      isStale: true,
      isUnavailable: true,
    });

    const conflicts = detectCatalogConflicts(records);
    expect(conflicts.get('stipend-rate-basis')).toContain('in-stipend-notice');
    expect(conflicts.get('portal-track-split')).toHaveLength(2);
  });

  it('filters by jurisdiction, record type, track, freshness, multi-word query, and unavailable state', () => {
    const indexed = indexRecords(records);

    expect(searchCatalog(indexed, { jurisdiction: 'unavailable' })).toHaveLength(0);
    expect(searchCatalog(indexed, { jurisdiction: 'MH', recordType: 'Authority' })[0].id).toBe(
      'mh-rdsde-authority',
    );
    expect(
      searchCatalog(indexed, {
        schemeTrack: 'NATS / Graduate & Diploma',
        query: 'southern region',
      }).map((row) => row.id),
    ).toEqual(['tn-nats-sr-record']);

    expect(
      searchCatalog(indexed, {
        freshness: 'conflicting',
        reviews: Object.fromEntries(indexed.map((r) => [r.id, { state: 'approved' }])),
        referenceDay: '2026-12-25',
      }).length,
    ).toBeGreaterThanOrEqual(4);

    const citation = formatCitation(
      indexed[0],
      assessFreshness(indexed[0], { state: 'approved' }, '2026-12-25'),
    );
    expect(citation).toContain('Published: Date unavailable');
    expect(citation).toContain('Effective: Date unavailable');
    expect(citation).toContain('Last verified: 2026-12-25');
  });
});

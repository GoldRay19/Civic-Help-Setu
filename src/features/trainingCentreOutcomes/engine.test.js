import { describe, expect, it } from 'vitest';
import { authorities, documents, disclosures } from './catalog.js';
import { canCompare, compareVersions, evidenceBundle, explore, ingestCatalog, matchesJurisdiction, mergeSourceUpdates, recordState, reviewReasons, validateCatalog } from './engine.js';

const catalog = () => structuredClone({ authorities, documents, disclosures });
const now = Date.parse('2026-12-29T14:00:00Z');

describe('training outcome disclosures', () => {
  it('validates official sources, jurisdiction references and dates', () => {
    expect(validateCatalog(catalog())).toEqual([]);
    const invalid = catalog();
    invalid.documents[0].url = 'https://example.org/report';
    invalid.disclosures[0].authorityId = 'missing';
    invalid.documents[1].reviewedAt = '2026-02-30';
    expect(validateCatalog(invalid).length).toBeGreaterThanOrEqual(3);
    expect(() => ingestCatalog(invalid)).toThrow();
  });
  it('matches jurisdictions and combines search and period filters', () => {
    expect(matchesJurisdiction(authorities[0], { state: 'Delhi', locality: 'Nand Nagri' })).toBe(true);
    expect(matchesJurisdiction(authorities[0], { state: 'Karnataka' })).toBe(false);
    expect(explore({ query: 'COPA Nand', period: '2019-20' }, now)).toHaveLength(1);
    expect(explore({ state: 'Karnataka' }, now)).toEqual([]);
  });
  it('handles versions, duplicate refreshes and conflicting updates', () => {
    const old = disclosures[0];
    const next = { ...old, version: 2 };
    expect(compareVersions(old, next)).toBe('newer');
    expect(compareVersions(next, old)).toBe('older');
    expect(mergeSourceUpdates([old], [old, next, next]).records).toEqual([next]);
    expect(mergeSourceUpdates([old], [{ ...old, placed: 99 }]).conflicts).toEqual([old.id]);
    const duplicate = catalog();
    duplicate.disclosures.push({ ...old, id: 'other-source' });
    expect(ingestCatalog(duplicate).filter((r) => r.status === 'conflicting')).toHaveLength(2);
  });
  it('marks old reviews and incomplete denominators explicitly', () => {
    expect(recordState(disclosures[0], documents[0], now + 181 * 86400000)).toBe('stale');
    expect(recordState(disclosures[0], null, now)).toBe('unavailable');
    const rows = explore({}, now);
    const incomplete = rows.find((r) => r.id === 'arab-electrician-2022');
    expect(reviewReasons(incomplete)).toContain('Placement denominator not disclosed');
    expect(canCompare(incomplete, rows[0])).toBe(false);
  });
  it('exports source context and separates private observations', () => {
    const bundle = evidenceBundle(explore({}, now), 'Request completion definition');
    expect(bundle).toContain(documents[0].url);
    expect(bundle).toContain('Private observation (unverified)');
    expect(bundle).toContain('Not disclosed');
  });
});

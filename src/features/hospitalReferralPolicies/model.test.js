import { describe, expect, it } from 'vitest';
import { assess, directory, findPolicies, ingest, validSnapshot } from './model';
import { charters, standards } from './sources';

// All modifications below are synthetic fixtures, outside the shipped catalogue.
const first = charters[0];
const original = directory.records[0];
const second = { ...first, version: 2, previous: 1, checked: '2027-02-01', sections: { referral: 'Synthetic revision' } };
const day = '2026-12-28';
const listed = row => ({ id: row.id, version: row.version, revision: 0,
  publication: 'listed', checked: row.source.checked, pending: [] });
const query = { query: '' };

describe('official feeds', () => {
  it('ingests the reviewed charters and standards and rejects cross-authority mappings', () => {
    expect(directory.issues).toEqual([]);
    expect(directory.records).toHaveLength(5);
    expect(directory.records.every(row => validSnapshot(row.source))).toBe(true);
    expect(ingest([{ ...first, hospital: 'kmch-assam' }]).records).toHaveLength(0);
    expect(ingest([], [{ ...standards[0], hospital: 'aiims-delhi' }]).partial).toBe(true);
    expect(ingest(undefined).partial).toBe(true);
  });

  it('retains an immutable version chain in order and deduplicates exact deliveries', () => {
    const result = ingest([second, first, second]);
    expect(result.records).toHaveLength(1);
    const { history, source } = result.records[0];
    expect(history.map(x => x.version)).toEqual([1, 2]);
    expect(source.sections.referral).toBe('Synthetic revision');
    expect(() => { history[0].sections.referral = 'replace'; }).toThrow();
    expect(() => history.pop()).toThrow();
    expect(ingest([second]).records).toHaveLength(0);
    expect(ingest([first, { ...second, checked: '2026-11-01' }]).partial).toBe(true);
    expect(ingest([first, { ...second, previous: null }]).partial).toBe(true);
  });

  it('quarantines divergent records without losing other policy series', () => {
    const result = ingest([first, { ...first, title: 'Conflicting page' }, charters[1]]);
    expect(result.issues).toEqual([{ id: first.id, reason: 'Conflicting versions' }]);
    expect(result.records.map(x => x.id)).toEqual([charters[1].id]);
  });

  it.each([{ published: '2027-01-01' }, { checked: '2026-02-29' }, { effective: '2025-02-29' },
    { expires: '2025-01-01', effective: '2026-01-01' }, { url: 'https://www.aiims.edu@other.gov.in/path' },
    { url: first.url + '&name=private' }, { authority: 'unknown' }, { sections: { extra: 'test' } },
    { sections: {} }, { title: '' }, { id: '../bad' }])('rejects invalid metadata %j', patch => {
    expect(ingest([{ ...first, ...patch }]).records).toHaveLength(0);
  });
});

describe('public and editorial views', () => {
  it('keeps hospital boundaries, programme scope and topic search separate', () => {
    const rows = directory.records.map(row => assess(row, listed(row), day));
    expect(findPolicies(rows, { ...query, state: 'Assam', hospital: 'aiims-delhi' })).toEqual([]);
    expect(findPolicies(rows, { ...query, state: 'India' }).map(r => r.id)).toEqual(['nha-bronze-pc6']);
    expect(findPolicies(rows, { query: 'surgery', topic: 'waiting', state: 'Delhi' }).map(r => r.id))
      .toEqual(['aiims-inpatient']);
    expect(findPolicies(rows, { query: 'waiting lists' })).toHaveLength(2);
    expect(findPolicies(rows, { ...query, reviewOnly: true })).toHaveLength(0);
  });

  it('evaluates calendar boundaries, expiry and verified rechecks', () => {
    const status = d => assess(original, listed(original), d);
    expect(status('2027-03-28').alerts).toEqual([]);
    expect(status('2027-03-29').alerts).toContain('Stale source');
    expect(status('2026-12-27').visible).toBe(false);
    const review = { ...listed(original), checked: '2027-03-29' };
    expect(assess(original, review, '2027-03-29').alerts).toEqual([]);
    const [dated] = ingest([{ ...first, effective: '2027-01-01', expires: '2027-01-31' }]).records;
    expect(assess(dated, listed(dated), day).visible).toBe(false);
    expect(assess(dated, listed(dated), '2027-01-31').visible).toBe(true);
    expect(assess(dated, listed(dated), '2027-02-01').alerts).toContain('Expired source');
  });

  it('separates unverified reports and flags unavailable or conflicting sources for review', () => {
    const [down] = ingest([{ ...first, availability: 'unavailable' }]).records;
    const conflict = assess(original, { ...listed(original), pending: ['conflict'] }, day);
    expect(conflict.visible).toBe(false);
    expect(conflict.source).toEqual(first);
    const missing = assess(down, listed(down), day);
    expect(missing.alerts).toContain('Source unavailable');
    expect(findPolicies([missing, conflict], { ...query, reviewOnly: true })).toHaveLength(2);
    expect(assess(original, { ...listed(original), version: 9 }, day).alerts).toContain('Review unavailable');
  });
});

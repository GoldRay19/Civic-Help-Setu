import { expect, it } from 'vitest';
import { catalog, occupancy, plan, completion } from './catalog';
import { applicable, flags, ingest, matches, validSource } from './model';
import { assess, initialCase, readList, revise, summary } from './case';
import { translator } from './copy';

// All changed metadata, events and reviews in these tests are synthetic.
const oc = catalog.find(r => r.id === 'mbmc-occupation');
const day = '2026-12-28';
const review = { id: oc.id, version: 1, checked: day, publication: 'listed', pending: [], revision: 0 };
const t = translator('en');

it('validates the catalog and quarantines ambiguous imports', () => {
  expect(ingest(catalog)).toEqual({ records: catalog, partial: false });
  expect(ingest([oc, oc])).toEqual({ records: [oc], partial: false });
  expect(ingest([oc, { ...oc, version: 2 }])).toEqual({ records: [], partial: true });
  for (const patch of [
    { id: '../' }, { version: -2 }, { authority: 'Synthetic' }, { jurisdiction: 'Kolkata' }, { issuer: 'unknown' },
    { types: ['unknown'] }, { source: null }, { source: { ...oc.source, published: '2025-02-29' } },
    { source: { ...oc.source, url: 'https://mbmc.gov.in.example.org/search' } },
    { source: { ...oc.source, url: 'https://name@mbmc.gov.in/search' } },
  ]) expect(validSource({ ...oc, ...patch })).toBe(false);
});

it('identifies stale, missing, future and disputed verification independently', () => {
  expect(flags(oc, review, '2027-03-28')).toEqual([]);
  expect(flags(oc, { ...review, pending: ['conflict'] }, '2027-03-29')).toEqual(['stale', 'unverified', 'conflict']);
  expect(flags(oc, { ...review, version: 4 }, day)).toEqual(['unknown']);
  expect(flags(oc, review, '2026-12-27')).toContain('dates');
  expect(flags(null, null, day)).toEqual(['invalid']);
});

it('applies composed filters and deterministic ordering without crossing local boundaries', () => {
  const filter = { query: 'partial', type: occupancy, kind: 'municipal', sort: 'checked' };
  expect(matches(applicable(catalog, 'Kolkata'), filter)).toEqual([]);
  expect(matches(applicable(catalog, oc.jurisdiction), filter)).toEqual([oc]);
  expect(matches(catalog, { query: 'स्वीकृत' }).length).toBeGreaterThan(0);
  const recent = { ...review, revision: 2, checked: '2027-01-02' };
  expect(matches(catalog, { query: '', sort: 'checked' }, { [oc.id]: recent })[0]).toBe(oc);
  expect(matches(catalog, { query: '' })).toEqual(matches([...catalog].reverse(), { query: '' }));
});

it('routes incomplete or partial cases for confirmation and keeps document comparisons separate', () => {
  const draft = { ...initialCase(), stage: occupancy, checks: { [plan]: { revision: 'agrees' }, [occupancy]: { portion: 'limited' } } };
  const result = assess(draft, catalog, { [oc.id]: review }, oc.jurisdiction, day);
  expect(result.gaps).toHaveLength(4);
  expect(result.suggestion).toBe('clarifyScope');
  expect(assess(draft, catalog, {}, 'Kolkata', day).missing).toBe(true);
  expect(assess({ ...draft, stage: completion }, catalog, {}, oc.jurisdiction, day).missing).toBe(true);
  expect(assess(draft, catalog, {}, oc.jurisdiction, day).suggestion).toBe('confirmOffice');
  const text = summary(draft, oc.jurisdiction, catalog, {}, day, t);
  expect(text).toContain('Partial or unclear');
  expect(text).toContain(oc.source.url);
  expect(text).toContain('Last checked ' + day);
  expect(text).not.toContain('kmcgov.in');
});

it('edits and orders a private chronology, excluding unknown fields and duplicate reports', () => {
  const entry = { day: '2024-02-29', stage: plan, origin: 'community', outcome: 'noResult', name: 'synthetic' };
  const list = revise([], entry, day);
  expect(list[0]).not.toHaveProperty('name');
  expect(revise(list, entry, day)).toBeNull();
  for (const patch of [{ day: '2025-02-29' }, { day: '2026-12-29' }, { origin: 'official' }, { id: 99 }]) {
    expect(revise(list, { ...entry, ...patch }, day)).toBeNull();
  }
  const second = revise(list, { ...entry, origin: 'ack', day: '2024-03-02' }, day);
  expect(revise(second, { ...list[0], day: '2024-03-03' }, day).map(e => e.id)).toEqual([2, 1]);
});

it('retains only category codes from validated local lists', async () => {
  const file = text => {
    const { buffer } = new TextEncoder().encode(text);
    return { type: 'text/plain', name: 'private.txt', size: buffer.byteLength, arrayBuffer: async () => buffer };
  };
  const ok = file('planCopy\r\nreplyCopy\r\nplanCopy\r\n');
  expect(await readList(ok)).toEqual(['planCopy', 'replyCopy']);
  for (const bad of [file('planCopy\0'), file(''), file('private address'), file('planCopy\n'.repeat(200)),
    { ...ok, name: 'drawing.pdf' }, { ...ok, type: 'text/html' }, { ...ok, size: 1 }]) {
    await expect(readList(bad)).rejects.toThrow();
  }
});

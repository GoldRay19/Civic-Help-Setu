import { expect, it } from 'vitest';
import { catalog, citation, search, usable, validSource, warnings } from './catalog';
import { translator } from './copy';
import { readInventory, reconcile, updateEvents, eventText } from './plan';

// Synthetic changes and entries below are test cases only.
const sample = catalog.find(r => r.id === 'nashik-laq-29-2026');
const review = { id: sample.id, version: 1, state: 'listed', revision: 0, checked: sample.checked, pending: [] };
const t = translator('en');

it('accepts the curated sources and rejects ambiguous or unsafe metadata', () => {
  expect(usable(catalog)).toEqual(catalog);
  expect(usable([sample, sample, null])).toEqual([]);
  for (const patch of [
    { id: '../' }, { version: 0 }, { office: 'pune' }, { kind: 'law' }, { url: 'https://nashik.gov.in.attacker.example' },
    { checked: '2026-02-29' }, { url: 'http://nashik.gov.in' }, { ended: '2026-01-01' }, { hi: '' },
  ]) expect(validSource({ ...sample, ...patch })).toBe(false);
  expect(warnings(null, null, sample.checked)).toEqual(['invalid']);
});

it('shows archive, stale, conflict and verification gaps independently', () => {
  expect(warnings(sample, review, '2027-03-28')).toEqual(['archive']);
  expect(warnings(sample, { ...review, pending: ['conflict'] }, '2027-03-29'))
    .toEqual(['archive', 'stale', 'unverified', 'conflict']);
  expect(warnings(sample, { ...review, version: 2 }, sample.checked)).toContain('unknown');
  expect(warnings(sample, review, '2026-01-02')).toContain('dates');
  expect(citation(sample, review, sample.checked, t).text).toContain(sample.url);
});

it('combines district, kind and phrase without merging unrelated sources', () => {
  const filters = { area: 'Nashik, Maharashtra', kind: 'notice', query: 'LAQ', sort: 'date' };
  expect(search(catalog, filters)).toEqual([sample]);
  expect(search(catalog, { ...filters, area: 'Pune, Maharashtra' })).toEqual([]);
  const awards = { kind: 'award', query: '', sort: 'date' };
  expect(search([...catalog].reverse(), awards).map(r => r.office)).toEqual(['nashik', 'pune']);
});

it('sums explicit paise and signed adjustments without inferring omitted terms', () => {
  const values = { land: '234.10', assets: '0.20', other: '0', adjustment: '-0.33', printed: '234' };
  expect(reconcile(values)).toEqual({ status: 'calculated', sum: '₹233.97', difference: '-₹0.03' });
  expect(reconcile({ ...values, other: '' })).toEqual({ status: 'incomplete' });
  for (const land of ['1.111', '-1', '1e9', '123456789012', 'NaN', '']) {
    expect(reconcile({ ...values, land }).sum).toBeUndefined();
  }
});

it('keeps rescheduled hearings ordered and rejects duplicates or mismatched references', () => {
  const row = { stage: 'hearing', day: '2024-02-29', origin: 'personal', parcel: 'B39', source: sample.id };
  const rows = updateEvents([], row, [sample]);
  expect(updateEvents(rows, row, [sample])).toBeNull();
  expect(updateEvents([], row, [])).toBeNull();
  for (const patch of [{ day: '2023-02-29' }, { parcel: '12345678' }, { origin: 'official' }, { id: 4 }]) {
    expect(updateEvents(rows, { ...row, ...patch }, [sample])).toBeNull();
  }
  const after = updateEvents(rows, { ...row, stage: 'rescheduled', day: '2024-03-10' }, [sample]);
  expect(updateEvents(after, { ...rows[0], day: '2024-03-12' }, [sample]).map(r => r.id)).toEqual([2, 1]);
  expect(eventText(row, [sample], t)).not.toContain('B39');
});

it('keeps only allowlisted evidence codes and rejects disguised uploads', async () => {
  const file = content => {
    const { buffer } = new TextEncoder().encode(content);
    return { name: 'sensitive.txt', size: buffer.byteLength, type: 'text/plain', arrayBuffer: async () => buffer };
  };
  const ok = file('map\r\nproof\r\nmap\r\n');
  expect(await readInventory(ok)).toEqual(['map', 'proof']);
  for (const bad of [file('map\0'), file('private'), file(''), file('map\n'.repeat(300)),
    { ...ok, type: 'image/jpeg' }, { ...ok, name: 'file.pdf' }, { ...ok, size: 1 }]) {
    await expect(readInventory(bad)).rejects.toThrow();
  }
});

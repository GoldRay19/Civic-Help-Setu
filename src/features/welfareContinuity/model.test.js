import { expect, it } from 'vitest';
import { catalog } from './catalog';
import { areas, defaults, directory, evaluate, filterRecords, forMove, ingest, validPair, validRule } from './model';
import { advance, newItem, pack, printText, restore, tasks } from './plan';

// Synthetic reviews, source mutations and private events. No live submissions.
const { records } = directory;
const record = records.find(r => r.id === 'nfsa-access');
const day = '2026-12-28';
const review = { id: record.id, version: 2, checked: day, publication: 'listed', revision: 1, pending: [] };
const row = evaluate(record, review, day);

it('maps both directions, missing local coverage and incompatible state pairs', () => {
  expect(areas).toHaveLength(36);
  expect(validPair('Delhi', 'Delhi')).toBe(false);
  expect(forMove(records, 'Unknown', 'Assam')).toEqual([]);
  const out = forMove(records, 'Delhi', 'Maharashtra');
  expect(out.map(r => r.id)).toEqual(expect.arrayContaining(['delhi-card-origin', 'mh-pension-mumbai']));
  const back = forMove(records, 'Maharashtra', 'Delhi');
  expect(back.some(r => r.id === 'delhi-card-origin' || r.state === 'Maharashtra')).toBe(false);
  expect(back.some(r => r.id === 'delhi-card-new')).toBe(true);
  expect(forMove(records, 'Assam', 'Goa').every(r => r.side === 'national')).toBe(true);
});

it('keeps ordered source versions and suppresses conflicts, bad dates, invalid hosts and broken relationships', () => {
  const original = catalog[0];
  expect(directory.partial).toBe(false);
  expect(ingest([original, original]).records).toHaveLength(1);
  expect(ingest([original, { ...original, task: 'Synthetic edit' }]).records).toHaveLength(0);
  expect(ingest([{ ...original, related: original.id }]).partial).toBe(true);
  expect(ingest([{ ...original, related: 'absent' }]).records).toHaveLength(0);
  expect(row.source.version).toBe(2);
  for (const patch of [{ previous: 2 }, { url: 'https://other.gov.in/pretend' }, { checked: '2026-02-29' },
    { published: '2022-03-01' }, { status: 'automatic' }, { title: '' }]) {
    expect(validRule({ ...original, versions: [original.versions[0], { ...original.versions[1], ...patch }] })).toBe(false);
  }
});

it('requires confirmation on the 91st day and for unverified, future, disputed or withheld sources', () => {
  expect(evaluate(record, review, '2027-03-28').status).toBe('access');
  expect(evaluate(record, review, '2027-03-29').alerts).toContain('Stale source');
  for (const value of [null, { ...review, version: 1 }, { ...review, checked: '2027-01-01' },
    { ...review, publication: 'withheld' }, { ...review, pending: ['conflict'] }]) {
    expect(evaluate(record, value, day).status).toBe('confirm');
  }
});

it('intersects filters, excludes unknown publication dates and breaks ties consistently', () => {
  const rows = records.map(r => evaluate(r, r.id === row.id ? review : null, day));
  expect(filterRecords(rows, { ...defaults, query: 'FOODGRAINS', status: 'access', since: '2022-12-07', side: 'national' })).toEqual([row]);
  expect(filterRecords(rows, { ...defaults, since: '2022-12-08' })).toEqual([]);
  expect(filterRecords(rows, { ...defaults, locality: 'Mumbai Suburban', type: 'Referral' })).toHaveLength(1);
  expect(filterRecords(rows, defaults)).toEqual(filterRecords([...rows].reverse(), defaults));
});

function file(text) {
  const { buffer } = new TextEncoder().encode(text);
  return { name: 'private.json', type: 'application/json', size: buffer.byteLength, arrayBuffer: async () => buffer };
}
it('validates leap days, transition order and completion before restoring a reopened plan', async () => {
  let item = newItem(row);
  expect(advance(item, 'done', day, day)).toBeNull();
  expect(advance(item, 'asked', '2025-02-29', day)).toBeNull();
  item = advance(item, 'asked', '2024-02-29', day);
  expect(advance(item, 'reply', '2024-02-28', day)).toBeNull();
  item = advance(item, 'reply', '2024-03-01', day);
  expect(advance(item, 'done', day, day)).toBeNull();
  item = advance({ ...item, checked: Object.keys(tasks) }, 'done', '2024-03-02', day);
  item = { ...advance(item, 'asked', day, day), checked: [], reminder: '2027-02-14' };
  const args = ['Delhi', 'Goa', [item], [row]];
  expect(printText(...args, day)).toContain(row.source.url);
  const saved = pack(...args);
  expect((await restore(file(saved), records, day)).items).toEqual([item]);
  await expect(restore(file(saved), [], day)).rejects.toThrow('Outdated rule');
});

it('rejects oversized files, added identifiers, repeated services, wrong scopes and forged histories', async () => {
  const local = evaluate(records.find(r => r.id === 'mh-pension'), null, day);
  const raw = pack('Delhi', 'Maharashtra', [newItem(local)], [local]);
  const parsed = JSON.parse(raw);
  const [first] = parsed.items;
  for (const upload of [file('bad JSON'), file(raw.replace('Maharashtra', 'Assam')), { ...file(raw), name: 'private.pdf' },
    { ...file(raw), type: 'image/jpeg' }, file('x'.repeat(65537)), file(JSON.stringify({ ...parsed, address: 'private' })),
    file(JSON.stringify({ ...parsed, items: [first, first] })),
    file(JSON.stringify({ ...parsed, items: [{ ...first, events: [{ date: day, kind: 'done' }] }] }))]) {
    await expect(restore(upload, records, day)).rejects.toThrow();
  }
});

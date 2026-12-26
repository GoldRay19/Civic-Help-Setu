import { expect, it } from 'vitest';
import { catalog } from './catalog';
import { pageOf, safeLink, sourceStatus, usableRecords, validChecklist, validCommand } from './model';

const record = catalog[0];
const review = { id: record.id, version: record.version, checked: record.source.checked, publication: 'listed', pending: [], revision: 0 };
const status = (source, date) => sourceStatus({ ...record, source: { ...record.source, ...source } }, review, date);

it('binds authority, jurisdiction, source host and unique checklist items', () => {
  expect(catalog.every(r => validChecklist(r) && safeLink(r))).toBe(true);
  expect(validChecklist({ ...record, jurisdiction: 'Hyderabad' })).toBe(false);
  expect(validChecklist({ ...record, items: [record.items[0], record.items[0]] })).toBe(false);
  expect(validChecklist(null)).toBe(false);
  expect(usableRecords([null, record, { ...record }, catalog[1]])).toEqual([catalog[1]]);
  expect(validCommand({ id: record.id, reason: 'changed' }, record)).toBe(false);
});

it('distinguishes missing, expired, future, stale and disputed evidence', () => {
  const day = review.checked;
  expect(status({ url: 'https://online.ndmc.gov.in.example.org' }, day)).toBe('Missing source');
  expect(status({ expires: day }, day)).toBe('Official source checked');
  expect(status({ expires: '2026-12-25' }, day)).toBe('Expired');
  expect(status({ effective: '2027-01-01' }, day)).toBe('Not effective yet');
  expect(status({ expires: '2026-02-29' }, day)).toBe('Conflicting dates');
  expect(status({}, '2027-01-25')).toBe('Official source checked');
  expect(status({}, '2027-01-26')).toBe('Stale source');
  expect(sourceStatus(record, undefined, day)).toBe('Unverified');
  expect(sourceStatus(record, { ...review, pending: ['conflict'] }, day)).toMatch(/Reported conflict/);
});

it('combines search, application type, municipality and pagination', () => {
  const filters = { city: 'Hyderabad', type: 'copy', query: 'CERTIFICATE', sort: 'city' };
  expect(pageOf(catalog, filters, 9, 1)).toMatchObject({ current: 2, count: 2, pages: 2 });
  expect(pageOf(catalog, { ...filters, query: 'unknown' }, 1).rows).toEqual([]);
});

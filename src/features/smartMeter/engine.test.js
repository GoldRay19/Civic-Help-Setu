import { it, expect } from 'vitest';
import { bill, segment, reconcile, history } from './engine';
import { sources } from './sources';
const today = '2026-12-25';
const m = {
  ...segment(),
  alias: 'Blue',
  from: '2024-02-01',
  to: '2024-02-29',
  opening: '980',
  closing: '20',
  factor: '2',
};
const b = {
  ...bill(),
  start: m.from,
  end: m.to,
  meters: [m],
  units: '81',
  energy: '200.10',
  fixed: '10',
  tax: '20.11',
  adjustment: '-30.21',
  arrears: '0',
  other: '0',
  total: '199.90',
  disputed: '5',
};
it('requires a confirmed rollover and known threshold', () => {
  expect(reconcile(b, today).comparison).toBeNull();
  const roll = (capacity) =>
    reconcile({ ...b, meters: [{ ...m, rollover: true, capacity }] }, today);
  expect(roll('').comparison).toBeNull();
  expect(roll('900').comparison).toBeNull();
  expect(roll('1000').comparison).toBe('1.0');
});
it('uses each replacement meter factor and excludes discontinuous exchanges', () => {
  const old = { ...m, to: '2024-02-15', closing: '1000' };
  const current = { ...m, alias: 'Green', from: old.to, opening: '5', factor: '3' };
  const run = (patch) => reconcile({ ...b, meters: [old, { ...current, ...patch }] }, today);
  expect(run({}).comparison).toBe('-4.0');
  for (const bad of [
    { from: '2024-02-16' },
    { alias: 'blue' },
    { opening: '' },
    { factor: '0' },
    { factor: '' },
  ])
    expect(run(bad).comparison).toBeNull();
  const h = history([{ ...b, meters: [old, current] }], 'mh', today);
  expect(h.text).toContain('replacement memo');
  expect(h.text).not.toContain('Green');
  expect(h.text.indexOf('removed')).toBeLessThan(h.text.indexOf('installed'));
});
it('keeps negative adjustments precise to the paise independently of readings', () => {
  expect(reconcile(b, today).difference).toBe('-0.10');
  for (const patch of [{ tax: '' }, { fixed: '-1' }, { total: '' }, { adjustment: '-1.222' }])
    expect(reconcile({ ...b, ...patch }, today).difference).toBeNull();
});
it('flags incomplete periods, invalid dates and estimates', () => {
  expect(reconcile(bill(), today).warnings.length).toBeGreaterThan(1);
  expect(reconcile({ ...b, end: '2024-02-30' }, today).periodValid).toBe(false);
  expect(reconcile({ ...b, basis: 'Estimated' }, today).warnings.join()).toContain(
    'estimate basis',
  );
});
it('orders the history, flags overlaps and isolates jurisdiction sources', () => {
  const h = history([{ ...b, start: '2024-02-15' }, b], 'dl', today);
  expect(h.records[0].i).toBe(1);
  expect(h.text).toContain('overlap');
  expect(h.text).toContain('derc.gov.in');
  expect(h.text).not.toContain('mahadiscom');
  expect(sources('mh', '2027-03-25').every((s) => s.citation.includes('Stale'))).toBe(true);
  expect(sources('other', today)).toEqual([]);
});
it('retains signed line items but never exports arbitrary text from invalid numeric fields', () => {
  const h = history([{ ...b, meters: [{ ...m, opening: 'private detail' }] }], 'mh', today);
  expect(h.text).not.toContain('private detail');
  expect(h.text).toContain('Net adjustments · ₹-30.21');
  expect(h.text).toContain('Printed total · ₹199.90');
  expect(h.records[0].measured).toBeNull();
});

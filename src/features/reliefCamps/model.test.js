import { expect, it } from 'vitest';
import { current, ttl, totals, parse, select, supplies } from './model';
const row = {
  site: 'bishnupur',
  action: 'update',
  checked: 1000,
  version: 1,
  band: 'limited',
  stock: Object.fromEntries(Object.keys(supplies).map((k) => [k, 'yes'])),
};
it('enforces the exact expiry and removes outdated totals', () => {
  const index = parse([row]);
  expect(current(row, 999)).toBe(false);
  expect(totals(index, [row.site], 999 + ttl).stock.water).toBe(1);
  expect(totals(index, [row.site], 1000 + ttl).places).toBe(0);
  expect(totals(index, [row.site], 1000 + ttl).stock.water).toBe(0);
  expect(select(index, 'other', '', 1000)).toEqual([]);
  expect(select(index, 'balasore', 'sign', 1000)).toEqual([row.site]);
});
it('rejects incomplete, ambiguous and malformed snapshots', () => {
  for (const patch of [
    { band: 'exact' },
    { checked: 'yesterday' },
    { site: 'unknown' },
    { stock: {} },
    { action: 'withdraw' },
  ])
    expect(() => parse([{ ...row, ...patch }])).toThrow();
  expect(() => parse([row, row])).toThrow();
});

import { expect, it } from 'vitest';
import { devices, dossier, guidance, paths, sourceAge, sourceReport, states, validEntry } from './lifecycle';

const context = { device: 'hearing', path: 'repair', state: 'Kerala', supplier: 'ALIMCO' };

it('separates warranty, repair, replacement and assistance across device types', () => {
  for (const device of Object.keys(devices)) {
    for (const path of Object.keys(paths)) {
      expect(guidance({ ...context, device, path }).state).not.toBe('incomplete');
    }
  }
  expect(guidance({ ...context, path: 'warranty' }).sources).toEqual([]);
  expect(guidance(context).sources).toContain('alimco');
  expect(guidance({ ...context, path: 'assistance' }).state).toBe('confirm');
  expect(guidance({ ...context, state: states.at(-1) }).state).toBe('confirm');
});

it('flags stale sources and exports only minimal history', () => {
  expect(sourceAge('2026-01-01', '2026-05-01')).toBe('Recheck required');
  expect(validEntry('2026-02-31', 'Device inspected', '2026-12-24')).toBe(false);
  expect(validEntry('2026-12-25', 'Device inspected', '2026-12-24')).toBe(false);
  const data = dossier(context, [{ date: '2026-12-01', outcome: 'Device inspected', name: 'Private' }], 'Large print', true);
  expect(JSON.stringify(data)).not.toContain('Private');
  expect(data.history).toEqual([{ date: '2026-12-01', outcome: 'Device inspected' }]);
  expect(sourceReport('unknown', 'Broken link')).toBeNull();
});

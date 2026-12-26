import { describe, expect, it } from 'vitest';
import { assets, indexAssets, tender } from './assets.js';
import { append, restore, review, reviewDays, wardSummary } from './register.js';

// Synthetic reports test reconciliation only. No municipal outcome is asserted.
const today = '2026-12-26';
const segment = assets.get('BMC-ME-312-01');
const asset = segment.id;
const completion = { asset, type: 'completion', date: '2026-12-10', ref: 'CMP-12' };
const after = { asset, type: 'observation', date: '2026-12-11', phase: 'after', finding: 'blocked' };
const check = { asset, type: 'check', date: '2026-12-13', ref: 'INS-01', finding: 'clear' };
const add = (...entries) => entries.reduce((rows, e) => append(rows, e, today), []);
const inspect = (...entries) => review(segment, add(...entries), '2026', today);

describe('source-sheet geometry and asset identity', () => {
  it('maps every stretch to a unique ward ID independent of input order', () => {
    const reversed = indexAssets([...assets.values()].reverse());
    expect(reversed.get(asset)).toEqual(segment);
    expect(reversed.size).toBe(6);
    expect(() => indexAssets([segment, segment])).toThrow(/Duplicate/);
    expect(() => indexAssets([{ ...segment, ward: 'MW' }])).toThrow(/identity/);
  });
  const invalid = [null, [], [[1, 2]], [[1, 2], [1, 2]], [[1, -1], [3, 4]],
    [[0, 0], [0, Infinity]], [[1, 2], [519, 3]], [[1, 2], [0, 671]], [[2, 3, 4], [5, 6]]];
  it.each(invalid.map(points => ({ points })))('rejects malformed geometry %j', patch => {
    expect(() => indexAssets([{ ...segment, ...patch }])).toThrow(/geometry/);
  });

  it('does not promote an old tender to a current order or completion', () => {
    const historical = review(segment, [], '2024', today);
    expect(historical.planDate).toBe(tender.target);
    expect(historical.order).toBeUndefined();
    expect(historical.completion).toBeUndefined();
    expect(inspect().planDate).toBeNull();
  });
});

describe('evidence review', () => {
  it('separates earlier evidence, conflicting observations and a completion claim', () => {
    const before = { ...after, phase: 'before', date: '2026-12-01' };
    expect(inspect(before, completion, check).unresolved).toBe(false);
    const result = inspect(check, after, completion, before);
    expect(result.status).toBe('Disputed completion');
    expect(result.conflicting).toBe(true);
    expect(result.before).toHaveLength(1);
    expect(result.after).toHaveLength(2);
    expect(result.unresolved).toBe(true);
  });
  it('never treats a resident observation alone as a completed inspection', () => {
    expect(inspect(completion, { ...after, finding: 'clear' }).unresolved).toBe(true);
    expect(inspect({ ...after, finding: 'disputed' }).status).toBe('Disputed completion');
    expect(inspect(after, { ...after, finding: 'clear' }).status).toBe('Conflicting observations');
    expect(inspect(check).unresolved).toBe(true);
    expect(inspect(completion, { ...after, type: 'partial', ref: 'PR-3' }).status).toBe('Disputed completion');
  });
  it('marks stale orders after the configured review interval', () => {
    const order = days => ({ asset, type: 'order', ref: 'WO-0021',
      date: new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10) });
    expect(inspect(order(reviewDays)).stale).toBe(false);
    expect(inspect(order(reviewDays + 1)).stale).toBe(true);
    expect(inspect(order(40), order(1)).stale).toBe(false);
  });
  it('rejects duplicates, invalid dates, unsafe identifiers and unrelated assets', () => {
    expect(() => add(after, after)).toThrow(/already/);
    for (const patch of [{ asset: 'missing' }, { date: '2026-02-29' }, { date: '2026-12-27' },
      { ref: 'private@example.org' }, { ref: '123456789012' }, { ref: 'Worker Name' }]) {
      expect(() => add({ ...completion, ...patch })).toThrow();
    }
    expect(() => restore({ version: 2, records: [] }, today)).toThrow();
    expect(add({ ...completion, type: 'plan', date: '2026-12-31' })).toHaveLength(1);
  });
});

it('exports unresolved stretches for one ward without residential data, contractor codes or worker rankings', () => {
  const rows = add({ ...after, address: 'private house', lat: 19.111, worker: 'private name' },
    { ...completion, type: 'order', ref: 'STORM-1234', contractor: 'VENDOR-12' });
  expect(rows[0]).toEqual(after);
  const report = wardSummary('ME', rows, '2026', today);
  expect(report).toContain(asset);
  expect(report).toContain('Stale work order');
  expect(report).toContain('2026-12 · Resident observation');
  expect(report).not.toMatch(/BMC-MW|BMC-L-|private house|private name|19\.111|VENDOR|STORM|2026-12-11/);
  expect(wardSummary('ME', add(completion, check), '2026', today)).not.toContain(asset);
});

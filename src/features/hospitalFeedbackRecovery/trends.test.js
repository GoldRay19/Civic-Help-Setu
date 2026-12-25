import { describe, expect, it } from 'vitest';
import { MIN_GROUP, buildTrend, validateFeedback } from './trends.js';

const facilities = [
  { id: 'n1', state: 'Sample State', district: 'North' },
  { id: 's1', state: 'Sample State', district: 'South' },
  { id: 'x1', state: 'Other State', district: 'North' },
];
const many = (facilityId, count, extra = {}) => {
  const { state, district } = facilities.find((f) => f.id === facilityId);
  return Array.from({ length: count }, () => ({
    facilityId, state, district, month: '2026-11', category: 'cleanliness', rating: 4, ...extra,
  }));
};
const cell = (trend) => trend.rows[0].cells.cleanliness;
const view = (records, district) => buildTrend(records, { state: 'Sample State', district }, facilities);

describe('validateFeedback', () => {
  it('accepts a complete record', () => {
    expect(validateFeedback(many('n1', 1)[0], facilities)).toEqual([]);
  });

  it('refuses any extra field, so names and free text cannot enter', () => {
    const record = { ...many('n1', 1)[0], patientName: 'x' };
    expect(validateFeedback(record, facilities)).toEqual(['patientName is not allowed']);
  });

  it('rejects bad ratings, months, categories and jurisdiction', () => {
    const base = many('n1', 1)[0];
    for (const bad of [
      { rating: 0 }, { rating: 6 }, { rating: 3.5 }, { rating: '4' },
      { month: '2026-13' }, { month: 'November' }, { category: 'other' },
      { district: 'South' }, { state: 'Other State' }, { facilityId: 'nope' },
    ]) {
      expect(validateFeedback({ ...base, ...bad }, facilities), JSON.stringify(bad)).not.toEqual([]);
    }
    expect(validateFeedback(null, facilities)).toEqual(['record is missing']);
  });
});

describe('buildTrend', () => {
  it('shows count and average once a group is large enough', () => {
    const records = [...many('n1', 4), ...many('n1', 1, { rating: 1 })];
    expect(cell(view(records, 'North'))).toEqual({ count: MIN_GROUP, average: 3.4 });
  });

  it('hides a small group completely', () => {
    expect(cell(view(many('n1', MIN_GROUP - 1), 'North'))).toEqual({ hidden: true });
  });

  it('hides the all-districts figure when it would reveal a small district by subtraction', () => {
    const records = [...many('n1', 10), ...many('s1', 2)];
    expect(cell(view(records, 'North'))).toEqual({ count: 10, average: 4 });
    expect(cell(view(records, ''))).toEqual({ hidden: true });
  });

  it('never mixes another state into the figures', () => {
    const trend = view([...many('n1', 6), ...many('x1', 20, { rating: 1 })], '');
    expect(cell(trend)).toEqual({ count: 6, average: 4 });
    expect(() => buildTrend([], { state: '' }, facilities)).toThrow(/state/i);
  });

  it('leaves out invalid rows and says how many', () => {
    const trend = view([...many('n1', 5), ...many('n1', 2, { rating: 9 })], 'North');
    expect(trend.skipped).toBe(2);
    expect(cell(trend).count).toBe(5);
  });

  it('marks a group with no responses and handles no records', () => {
    expect(view(many('n1', 5), 'North').rows[0].cells.charges).toEqual({ count: 0 });
    expect(view([], '').rows).toEqual([]);
  });
});

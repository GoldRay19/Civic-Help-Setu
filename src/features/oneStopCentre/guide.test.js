import { describe, expect, it } from 'vitest';
import directory from './directory.js';
import { checkDirectory, initial, national, other, review, services, validateChoices } from './guide.js';

const today = '2026-12-29';
const choices = { ...initial, goal: 'start', service: 'unsure', state: 'Tamil Nadu', district: 'Chengalpattu' };

describe('district and service choices', () => {
  it('accepts the private path and all published service categories', () => {
    for (const { id } of services) {
      expect(validateChoices({ ...initial, state: other, goal: 'gap', service: id }, [])).toEqual({});
    }
    expect(validateChoices(choices, directory)).toEqual({});
  });

  it('rejects mismatched districts, unknown options and arbitrary reference values', () => {
    expect(validateChoices({ ...choices, state: 'Haryana' }, directory).district).toBeTruthy();
    expect(validateChoices({ ...choices, state: other }, directory).district).toBeTruthy();
    expect(validateChoices({ ...choices, service: 'private text' }, directory).service).toBeTruthy();
    expect(validateChoices({ ...choices, goal: 'follow', reference: 'private text' }, directory).reference).toBeTruthy();
  });

  it('rejects duplicate or broken district mappings', () => {
    const state = directory[0];
    expect(() => checkDirectory([state, state])).toThrow();
    expect(() => checkDirectory([{ ...state, districts: [...state.districts, state.districts[0]] }])).toThrow();
    expect(() => checkDirectory(null)).toThrow();
    expect(checkDirectory([])).toEqual([]);
  });
});

describe('official references', () => {
  it('validates the government sources for each supported state and district', () => {
    const all = [...Object.values(national), ...checkDirectory(directory).flatMap(row =>
      [row.source, ...row.districts.map(d => d.source)])];
    for (const source of all) expect(review(source, today)).toBe('Checked');
  });

  it('uses the shared 90 and 180 day thresholds and rejects future reviews', () => {
    const source = { ...national.services, verified: '2026-01-01' };
    expect(review(source, '2026-04-01')).toBe('Checked');
    expect(review(source, '2026-04-02')).toBe('Review due');
    expect(review(source, '2026-06-30')).toBe('Review due');
    expect(review(source, '2026-07-01')).toBe('Outdated');
    expect(review(source, '2025-12-31')).toBe('Incomplete');
    expect(review({ ...source, verified: '2026-02-30' }, today)).toBe('Incomplete');
  });

  it.each(['http://wcd.gov.in/', 'https://wcd.gov.in.example.com/', 'javascript:void(0)',
    'https://guest@wcd.gov.in/', 'https://wcd.gov.in:8080/'])('disallows %s', url => {
    expect(review({ ...national.services, url }, today)).toBe('Incomplete');
  });
});

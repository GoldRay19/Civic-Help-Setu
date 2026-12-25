import { describe, expect, it } from 'vitest';

import { buildPreparationSummary, getProgress, matchesQuery } from './engine.js';

const items = [
  { id: 'water', label: 'Check drinking water', detail: 'Availability and maintenance' },
  { id: 'toilet', label: 'Check sanitation', detail: 'Toilet and handwashing condition' }
];

describe('cremation facility complaint workspace helpers', () => {
  it('calculates checklist completion without dividing by zero', () => {
    expect(getProgress(items, ['water'])).toEqual({ total: 2, completed: 1, percent: 50 });

    expect(getProgress([], [])).toEqual({ total: 0, completed: 0, percent: 0 });

  });

  it('filters checklist entries by label or detail', () => {
    expect(matchesQuery(items[0], 'drinking')).toBe(true);

    expect(matchesQuery(items[1], 'drinking')).toBe(false);

    expect(matchesQuery(items[1], '')).toBe(true);

  });

  it('creates a clear, non-official preparation note', () => {
    const note = buildPreparationSummary({ title: 'Facility report', location: 'Ward 4', authority: '', observedOn: '', description: 'Tap not working', channel: 'Not confirmed', completed: ['Record issue'] });

    expect(note).toContain('Ward 4');

    expect(note).toContain('Tap not working');

    expect(note).toContain('Not an official complaint');

  });

});

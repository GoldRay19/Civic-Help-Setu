// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Preparation from './Preparation';
import { conflicts, prepare, rules } from './rules';

const input = { event: 'chennai', registration: 'chennai', residence: 'ndmc', relation: 'parent', type: 'birth', category: 'parent' };

it('keeps residence separate from register custody', () => {
  expect(prepare(input).rules).toHaveLength(2);
  expect(prepare(input).candidate).toBe(prepare({ ...input, residence: 'other' }).candidate);
  expect(prepare({})).toBeNull();
});

it.each([{ event: 'ndmc' }, { registration: 'other' }, { type: 'death', relation: 'self' }, { relation: 'other' }])('withholds local guidance for ambiguity %j', changes => {
  const result = prepare({ ...input, ...changes });
  expect(result.reasons.length).toBeGreaterThan(0);
  expect(result.rules).toEqual([]);
});

it('quarantines competing active guidance for editorial review', () => {
  const competing = { ...rules[0], value: 'different' };
  expect(conflicts([...rules, competing])).toHaveLength(2);
  expect(prepare(input, [...rules, competing]).rules).toEqual([]);
  expect(conflicts([...rules, { ...competing, state: 'Another state' }])).toEqual([]);
  expect(conflicts([...rules, { ...competing, until: '2010-01-01' }])).toEqual([]);
});

it('prints only the preparation scope and resets checks on changes', () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => expect(document.body.classList.contains('printing-prep')).toBe(true));
  render(<Preparation />);
  screen.getAllByRole('combobox').forEach((node, i) => fireEvent.change(node, { target: { value: ['birth','chennai','chennai','ndmc','parent','date'][i] } }));
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  fireEvent.click(screen.getByRole('button'));
  expect(print).toHaveBeenCalledOnce();
  expect(document.body.classList.contains('printing-prep')).toBe(false);
  fireEvent.change(screen.getByLabelText('Field to correct'), { target: { value: 'spelling' } });
  expect(screen.getAllByRole('checkbox')[0].checked).toBe(false);
  print.mockRestore();
});

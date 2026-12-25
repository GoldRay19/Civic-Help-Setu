// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ShelterAccess from './ShelterAccess';
import { needs, matches, state } from './model';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const check = { checked: Date.now(), spaces: 2, features: Object.fromEntries(Object.keys(needs).map(key => [key, key === 'step' ? 'yes' : 'unknown'])) };

it('excludes expired, unknown, future and full checks', () => {
  expect(state(check, check.checked + 1799999)).toBe('available');
  expect(state(check, check.checked + 1800000)).toBe('stale');
  expect(state(check, check.checked - 1)).toBe('unknown');
  expect(state(null, Date.now())).toBe('unknown');
  expect(matches({ ...check, spaces: 0 }, ['step'], Date.now())).toBe(false);
  expect(matches(check, ['step','toilet'], Date.now())).toBe(false);
});

it('matches all requested features, provides a map and switches language', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ checks: { patapur: check } }) }));
  render(<ShelterAccess />);
  await screen.findByText(/Recently confirmed/);
  fireEvent.click(screen.getByLabelText('Step-free entrance'));
  expect(screen.getAllByRole('article')).toHaveLength(1);
  fireEvent.click(screen.getByText('Site map'));
  expect(screen.getByRole('img')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Accessible toilet'));
  expect(screen.getByRole('status').textContent).toContain('No verified match');
  fireEvent.click(screen.getByText('हिन्दी'));
  expect(screen.getByLabelText('सुलभ शौचालय').checked).toBe(true);
});

it('keeps public source links available offline without inventing capacity', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error()));
  render(<ShelterAccess />);
  await screen.findByText(/Checks unavailable/);
  expect(screen.getAllByText('Availability unknown')).toHaveLength(3);
  expect(screen.getAllByRole('link', {name:/District plan/})).toHaveLength(3);
});

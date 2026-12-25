// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ShelterReadiness from './ShelterReadiness';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('filters unknown features and supports local language and authority checks', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ reports: [] }) })));
  render(<ShelterReadiness />);
  expect(screen.getByRole('heading', { name: /Public Evacuation Route Accessibility and Shelter Capacity Audit/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Step-free access' }));
  fireEvent.click(screen.getByLabelText(/Show listings with unknown/));
  expect(screen.getByText(/No confirmed matches/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Show listings with unknown/));
  expect(screen.getAllByRole('article')).toHaveLength(5);
  const first = screen.getAllByText('Record an authority check locally')[0];
  fireEvent.click(first);
  const form = first.parentElement;
  const step = form.querySelector('select');
  fireEvent.change(step, { target: { value: 'yes' } });
  fireEvent.change(form.querySelector('input[type="datetime-local"]'), { target: { value: '2020-01-01T10:00' } });
  fireEvent.click(form.querySelector('input[type="checkbox"]'));
  fireEvent.submit(form.querySelector('form'));
  expect(screen.getByText(/Time of authority check:/)).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'hi' } });
  expect(screen.getByRole('heading', { name: /सार्वजनिक निकासी मार्ग पहुँच और आश्रय क्षमता ऑडिट/ })).toBeTruthy();
  await waitFor(() => expect(fetch).toHaveBeenCalled());
});

it('keeps route audits local and unresolved when observations conflict', () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ reports: [] }) })));
  render(<ShelterReadiness />);
  const target = screen.getByLabelText('Audit target');
  const attribute = screen.getByLabelText('Access attribute');
  const observed = screen.getByLabelText('Observed state');
  const confidence = screen.getByLabelText('Confidence');
  const form = target.closest('form');
  const time = form.querySelector('input[type="datetime-local"]');
  fireEvent.change(target, { target: { value: 'approachRoute' } });
  fireEvent.change(attribute, { target: { value: 'ramps' } });
  fireEvent.change(observed, { target: { value: 'yes' } });
  fireEvent.change(confidence, { target: { value: 'directObservation' } });
  fireEvent.change(time, { target: { value: '2000-01-01T09:00' } });
  fireEvent.submit(form);
  expect(screen.getAllByText(/Unverified community observation/).length).toBeGreaterThan(0);
  fireEvent.change(observed, { target: { value: 'no' } });
  fireEvent.change(time, { target: { value: '2000-01-01T09:30' } });
  fireEvent.submit(form);
  expect(screen.getAllByText(/Conflicting community observations; unresolved/).length).toBeGreaterThan(0);
  expect(screen.queryByLabelText(/name|address|precise location/i)).toBeNull();
});

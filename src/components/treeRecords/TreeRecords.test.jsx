// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TreeRecords from './TreeRecords';
import { records, lookup } from './catalog';
import { blank, freshness, restoreDraft, saveDraft, summary, transition, validCase } from './case';
import PublicTreePermissionGuidePage from '../../pages/PublicTreePermissionGuidePage';

const [depot, metro, centre] = records;
const draft = { ...blank, observation: 'Visible planting markers', notes: 'Private reminder',
  result: 'found', stage: 'contacted', done: [0, 1] };

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('requires an exact record and rejects ambiguous districts and unavailable sources', () => {
  const { state, district, id } = depot;
  expect(lookup(state, district, '').error).toBe('ambiguous');
  expect(lookup(state, district, id, [depot, depot]).error).toBe('ambiguous');
  expect(lookup('Delhi', district, id).error).toBe('missing');
  expect(lookup(state, district, id, [{ ...depot, url: 'https://site.bbmp.gov.in.example.org/' }]).error).toBe('missing');
  for (const r of records) expect(lookup(r.state, r.district, r.id).record).toBe(r);
});

it('keeps missing counts unknown and flags stale or invalid source checks', () => {
  expect(metro.trees).toBeNull();
  expect(metro.plants).toBeNull();
  expect(freshness(depot, Date.parse('2027-06-01'))).toBe('stale');
  expect(freshness({ checked: '2025-02-30' })).toBe('unknown');
  expect(freshness(centre, Date.parse('2026-12-24'))).toBe('recent');
});

it('restores offline work and resets checks for amended sources', () => {
  const file = saveDraft(depot, draft);
  expect(restoreDraft(depot, file).data).toEqual(draft);
  expect(restoreDraft({ ...depot, revision: 2 }, file).data).toMatchObject({
    stage: 'checking', done: [], result: 'unknown', notes: draft.notes
  });
  expect(() => restoreDraft(metro, file)).toThrow();
  expect(() => restoreDraft(depot, 'broken')).toThrow();
  expect(validCase({ ...draft, notes: '1234 5678 9012' })).toBe(false);
  expect(validCase({ ...draft, date: '2025-02-30' })).toBe(false);
});

it('exports source-linked observations without private notes or survival claims', () => {
  const text = summary(depot, draft, ['Check order']);
  for (const value of [depot.url, depot.checked, depot.conflict, draft.observation, '330']) expect(text).toContain(value);
  expect(text).not.toContain(draft.notes);
});

it('integrates with the guide and keeps source conflicts separate from observations', () => {
  render(<PublicTreePermissionGuidePage />);
  fireEvent.change(screen.getByLabelText('Record state'), { target: { value: depot.state } });
  fireEvent.change(screen.getByLabelText('Record district'), { target: { value: depot.district } });
  fireEvent.click(screen.getByRole('button', { name: depot.name }));
  expect(screen.getByText('Source discrepancy.')).toBeTruthy();
  expect(screen.getByText('Inspection · unconfirmed')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('My lookup result'), { target: { value: 'failed' } });
  expect(screen.getByText(/Unresolved/)).toBeTruthy();
  fireEvent.click(screen.getByText('हिन्दी'));
  expect(screen.getByText('सार डाउनलोड करें')).toBeTruthy();
});

it('requires consent, never sends private text and handles failed requests honestly', async () => {
  const send = vi.fn().mockRejectedValue(Error());
  vi.stubGlobal('fetch', send);
  render(<TreeRecords />);
  fireEvent.change(screen.getByLabelText('Record state'), { target: { value: centre.state } });
  fireEvent.change(screen.getByLabelText('Record district'), { target: { value: centre.district } });
  fireEvent.click(screen.getByRole('button', { name: centre.name }));
  fireEvent.change(screen.getByLabelText('Private notes'), { target: { value: draft.notes } });
  const submit = screen.getByText('Send for review');
  expect(submit.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/Share only/));
  fireEvent.click(submit);
  await screen.findByText(/Request unconfirmed/);
  expect(JSON.parse(send.mock.calls[0][1].body)).toEqual({
    project: centre.id, revision: 1, topic: 'permission', reason: 'location', consent: true
  });
  expect(screen.getByDisplayValue(draft.notes)).toBeTruthy();
});

it('combines search with evidence gaps and resets the list', () => {
  render(<TreeRecords />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'BENGALURU officer' } });
  fireEvent.change(screen.getByLabelText('Evidence gaps'), { target: { value: 'unknown' } });
  expect(screen.getByRole('button', { name: metro.name })).toBeTruthy();
  expect(screen.queryByRole('button', { name: depot.name })).toBeNull();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Delhi' } });
  expect(screen.getByText(/No matching records/)).toBeTruthy();
  fireEvent.click(screen.getByText('Reset filters'));
  for (const r of records) expect(screen.getByRole('button', { name: r.name })).toBeTruthy();
});

it('preserves status changes and rejects injected fields, invalid reminders and credentials', () => {
  const next = transition(draft, { stage: 'followup', reminder: '2028-02-29' });
  expect(transition(next, { notes: '' }).history).toHaveLength(1);
  expect(restoreDraft(depot, saveDraft(depot, next)).data).toEqual(next);
  expect(validCase({ ...next, history: [{ ...next.history[0], notes: 'hidden' }] })).toBe(false);
  expect(validCase({ ...next, reminder: '2027-02-29' })).toBe(false);
  for (const notes of ['OTP 4567', 'password example', '१२३४ ५६७८ ९०१२']) {
    expect(validCase({ ...next, notes })).toBe(false);
  }
  const old = JSON.parse(saveDraft(depot, next));
  delete old.guidance;
  delete old.data.history;
  delete old.data.reminder;
  expect(restoreDraft(depot, JSON.stringify(old)).data).toMatchObject({ stage: 'checking', done: [], notes: draft.notes });
});

it('prints the selected jurisdiction and includes observations only by choice', () => {
  render(<TreeRecords />);
  fireEvent.click(screen.getByRole('button', { name: centre.name }));
  fireEvent.change(screen.getByLabelText('Private notes'), { target: { value: draft.notes } });
  fireEvent.change(screen.getByLabelText('Observation for summary'), { target: { value: draft.observation } });
  const print = () => document.querySelector('.tree-print').textContent;
  expect(print()).toContain('DL-1');
  expect(print()).not.toContain(draft.observation);
  fireEvent.click(screen.getByLabelText(/Include my unverified/));
  expect(print()).toContain(draft.observation);
  expect(print()).not.toContain(draft.notes);
  fireEvent.change(screen.getByLabelText('Private notes'), { target: { value: 'OTP 1234' } });
  expect(document.querySelector('.tree-print')).toBeNull();
  expect(screen.getByText('Download summary').disabled).toBe(true);
});

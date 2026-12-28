// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Explorer from './Explorer';
import { tenders } from './records';
import routes from '../../learn/routes/procurement-blackout-timeline';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});
const click = name => fireEvent.click(screen.getByRole('button', { name }));

it('lists the registered route, retries, shows all linked versions and restores local follow-up', async () => {
  expect((await routes[0].load()).default).toBe(Explorer);
  const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(tenders);
  render(<Explorer load={load} />);
  expect(screen.getByText(/Loading tender/)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  fireEvent.click(await screen.findByRole('button', { name: /Explore 2025_IMD/ }));
  expect(document.activeElement.tagName).toBe('H1');
  expect(screen.getByRole('link', { name: 'Revises imd-extension-3' }).hash).toBe('#imd-extension-3');
  expect(screen.getAllByText(/Changed to/)).toHaveLength(8);
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  click('Save');
  click('Back to results');
  click(/Explore 2025_IMD/);
  click('Restore');
  expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);
  click('Clear');
  expect(screen.getAllByRole('checkbox')[0].checked).toBe(false);
});

it('supports empty results, reset, source restrictions and a private correction payload', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'received' }) });
  vi.stubGlobal('fetch', fetch);
  render(<Explorer />);
  const search = await screen.findByRole('searchbox');
  fireEvent.change(search, { target: { value: 'no match' } });
  expect(screen.getByText(/No matching/)).toBeTruthy();
  click('Reset filters');
  click(/Explore AGRI/);
  expect(screen.getByText(/Current restriction status unknown/)).toBeTruthy();
  click('Send to site reviewers');
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'link' } });
  click('Send to site reviewers');
  await screen.findByText(/Report received/);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    event: 'assam-rfq', tender: 'assam-millet', reason: 'link', action: 'report',
  });
});

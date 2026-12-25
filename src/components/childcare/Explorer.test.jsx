// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Explorer from './Explorer';
import { facilities, freshness } from './catalog';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('keeps historical findings distinct from date of link review', () => {
  const record = facilities.find(item => item.inspection);
  const checked = Date.parse(record.checked);
  expect(freshness(record, checked)).toMatch(/Historical/);
  expect(freshness(record, checked + 90 * 86400000)).toMatch(/review due/);
  expect(freshness({}, checked)).toMatch(/review due/);
});
it('filters official records when feedback is offline', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error()));
  render(<Explorer />);
  await screen.findAllByText(/Feedback unavailable/);
  fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Assam' } });
  expect(screen.getByText(/12 places/)).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('status').textContent).toContain('No matching');
  fireEvent.click(screen.getByText('Reset filters'));
  expect(screen.getAllByRole('article')).toHaveLength(3);
  expect(screen.getAllByRole('link', { name: /NCPCR •/ })).toHaveLength(2);
});
it('accepts only topic selections and acknowledges pending review', async () => {
  const fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) })
    .mockResolvedValueOnce({ status: 202, json: async () => ({ received: true }) });
  vi.stubGlobal('fetch', fetch);
  render(<Explorer />);
  await screen.findAllByText('No published requests.');
  fireEvent.click(screen.getAllByText('Suggest a correction')[0]);
  fireEvent.change(screen.getAllByLabelText('Review topic')[0], { target: { value: 'access' } });
  fireEvent.click(screen.getAllByText('Request review')[0]);
  await screen.findByText(/Received for review/);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ site: 'gu', topic: 'access' });
  expect(screen.queryByRole('textbox')).toBeNull();
});

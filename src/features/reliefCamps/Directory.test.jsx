// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from '@testing-library/react';
import ShelterAccess from '../../components/shelterAccess/ShelterAccess';
import Directory from './Directory';
import Review from './Review';
import { supplies, endpoint } from './model';
const result = (data) => ({ ok: true, json: async () => data });
const row = {
  site: 'bishnupur',
  action: 'correct',
  checked: Date.now(),
  version: 2,
  band: 'limited',
  stock: Object.fromEntries(Object.keys(supplies).map((k) => [k, 'yes'])),
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('opens the district workflow, filters, reports privately and shows corrected history', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(result({ checks: {} }))
    .mockResolvedValueOnce(result({ updates: [row] }))
    .mockResolvedValueOnce(result({ pending: true }))
    .mockResolvedValueOnce(
      result({ history: [row, { ...row, action: 'update', version: 1 }] }),
    );
  vi.stubGlobal('fetch', request);
  render(<ShelterAccess />);
  fireEvent.click(screen.getByText(/Relief camps and supplies/));
  await screen.findByText('Limited places');
  fireEvent.change(screen.getByLabelText('Verified service'), {
    target: { value: 'ramp' },
  });
  const card = within(screen.getByRole('article'));
  fireEvent.click(card.getByText('Report a concern'));
  fireEvent.click(card.getByText('Send for review'));
  await screen.findByText(/Queued for district/);
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    site: row.site,
    category: 'missing',
    zone: 'entry',
  });
  fireEvent.click(card.getByText('Check history'));
  fireEvent.click(card.getByText('Load history'));
  expect(await card.findByText(/v2 · Correction/)).toBeTruthy();
  expect(card.getByText(/v1 · Verified update/)).toBeTruthy();
  fireEvent.click(screen.getByText('हिन्दी'));
  expect(screen.getByLabelText('सत्यापित सेवा').value).toBe('ramp');
});
it('retains district links on failure and supports retry', async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValue(result({ updates: [] }));
  vi.stubGlobal('fetch', request);
  render(<Directory />);
  expect(await screen.findByText(/Checks unavailable/)).toBeTruthy();
  expect(screen.getAllByRole('link', { name: /Select BALASORE/ })).toHaveLength(
    3,
  );
  fireEvent.click(screen.getByText('Refresh checks'));
  expect(await screen.findByText(/No current checks/)).toBeTruthy();
  expect(request.mock.calls[1][0]).toBe(endpoint);
});
it('loads a private district report and confirms the expected version before a staff correction', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      result({
        items: [
          {
            site: row.site,
            category: 'blocked',
            zone: 'desk',
            id: 'example',
            district: 'balasore',
            created: row.checked,
          },
        ],
      }),
    )
    .mockResolvedValueOnce(result({ updates: [row] }))
    .mockResolvedValueOnce(result({ ok: true }));
  vi.stubGlobal('fetch', request);
  render(<Review getToken={async () => 'test-session'} />);
  fireEvent.click(screen.getByText('District relief camp coordination'));
  fireEvent.click(screen.getByText(/Load latest checks/));
  await screen.findByText(/Current version 2/);
  expect(screen.getByText(/Balasore district emergency/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Action'), {
    target: { value: 'correct' },
  });
  fireEvent.change(screen.getByLabelText('Intake band'), {
    target: { value: 'limited' },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Record district check'));
  await screen.findByText(/Action recorded/);
  expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({
    previous: 2,
    site: row.site,
    confirmed: true,
    action: 'correct',
    band: 'limited',
  });
});

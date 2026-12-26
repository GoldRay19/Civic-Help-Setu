// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../../learn/routes/ward-drain-register.js';
import DrainRegister from './DrainRegister.jsx';

const show = () => render(<MemoryRouter><DrainRegister today="2026-12-26"/></MemoryRouter>);
const button = name => screen.getByRole('button', { name });
const click = name => fireEvent.click(button(name));
const field = name => screen.getByLabelText(name);
const change = (name, value) => fireEvent.change(field(name), { target: { value } });
const snapshot = () => fireEvent.click(screen.getByText('Optional local snapshot and deletion'));

function observation() {
  change('Record date', '2026-05-14');
  change('When observed', 'after');
  change('Observed condition', 'blocked');
  click('Add record');
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('loads a text-first asset list and optional keyboard-operated map without remote tiles', async () => {
  expect((await routes[0].load()).default).toBe(DrainRegister);
  const user = userEvent.setup();
  const fetch = vi.spyOn(globalThis, 'fetch');
  const { container } = show();
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('No schedule recorded')).toBeTruthy();
  field(/Show schematic map/).focus();
  await user.keyboard(' ');
  expect(screen.getByRole('img', { name: /Deonar Nagar/ })).toBeTruthy();
  expect(container.querySelector('img,iframe,svg image')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  change('Calendar year', '2024');
  expect(screen.getByRole('link', { name: /historical ward target/ }).getAttribute('href')).toContain('#page=165');
  change('Mumbai ward', 'MW');
  expect(screen.getByRole('img', { name: /Somaiyya/ })).toBeTruthy();
  change(/Search by drain/, 'test missing');
  expect(screen.getByText(/No matching stretch/)).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
});

it('shows a conflict beside its source and removes it when the observation is deleted', () => {
  show();
  change('Record type', 'completion');
  change('Record date', '2026-05-13');
  change('Public document reference', 'DEMO-16');
  click('Add record');
  change('Record type', 'observation');
  observation();
  expect(screen.getByText('Register status · Disputed completion')).toBeTruthy();
  expect(screen.getByText(/Completion reported.*Resident-cited document.*DEMO-16/, { selector: 'dd' })).toBeTruthy();
  expect(screen.getByText(/After work.*Visible blockage.*unverified/, { selector: 'ul li' })).toBeTruthy();
  observation();
  expect(screen.getByRole('alert').textContent).toMatch(/already/);
  click(/Remove entry 2/);
  expect(screen.getByText('Register status · Completion reported · check needed')).toBeTruthy();
});

it('persists only on request, restores a validated snapshot and clears it', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const view = show();
  observation();
  expect(write).not.toHaveBeenCalled();
  snapshot();
  click('Save snapshot');
  expect(screen.getByText(/Snapshot saved/)).toBeTruthy();
  view.unmount();
  show();
  expect(screen.queryByRole('button', { name: /Remove entry/ })).toBeNull();
  snapshot();
  click('Load snapshot');
  expect(button(/Remove entry 1/)).toBeTruthy();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  click('Clear entries and snapshot');
  expect(localStorage.length).toBe(0);
  expect(screen.queryByRole('button', { name: /Remove entry/ })).toBeNull();
});

it('keeps the open register usable when persistent storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked'); });
  show();
  observation();
  snapshot();
  click('Save snapshot');
  expect(screen.getByText(/Persistent storage unavailable/)).toBeTruthy();
  expect(button(/Remove entry 1/)).toBeTruthy();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  click('Clear entries and snapshot');
});

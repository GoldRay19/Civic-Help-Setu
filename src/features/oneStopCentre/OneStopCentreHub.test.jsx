// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import directory from './directory.js';
import { national, other } from './guide.js';
import Hub from './OneStopCentreHub.jsx';

beforeEach(() => vi.setSystemTime(new Date('2026-12-29T12:00:00Z')));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderHub(load) {
  render(
    <MemoryRouter initialEntries={['/support']}>
      <Routes>
        <Route path="/support" element={<Hub load={load} />} />
        <Route path="/" element={<h1>Home</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

const select = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const show = () => fireEvent.click(screen.getByRole('button', { name: 'Show guidance' }));
async function choose(goal, state, district) {
  await screen.findByLabelText(/What do you want/);
  select(/What do you want/, goal);
  select(/What support/, 'legal_aid_orientation');
  select(/State or union territory/, state);
  if (district) select(/District \(optional\)/, district);
}

describe('One Stop Centre guidance', () => {
  it('loads from the Learn menu route with emergency help and accessible support', async () => {
    render(<MemoryRouter initialEntries={['/learn/district-one-stop-centre']}>
      <Routes><Route path="/learn/*" element={<LearnRoutes />} /></Routes>
    </MemoryRouter>);
    expect((await screen.findByRole('link', { name: /Call 112/ })).getAttribute('href')).toBe('tel:112');
    expect(screen.getByText(/sign language interpreter/)).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Show guidance/ })).toBeTruthy();
  });

  it('announces required fields and supports keyboard submission and clearing', async () => {
    const user = userEvent.setup();
    renderHub();
    await screen.findByRole('button', { name: /Show guidance/ });
    show();
    const goal = screen.getByLabelText(/What do you want/);
    expect(document.activeElement).toBe(goal);
    expect(goal.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(goal.getAttribute('aria-describedby')).textContent).toMatch(/Choose/);
    expect(screen.getByRole('alert')).toBeTruthy();
    await user.selectOptions(goal, 'start');
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText(/What support/));
    await user.selectOptions(document.activeElement, 'unsure');
    await user.tab();
    await user.selectOptions(document.activeElement, other);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Your next steps' }));
    expect(screen.getByText(/No district listing/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear choices' }));
    expect(goal.value).toBe('');
    expect(document.activeElement).toBe(goal);
    expect(screen.queryByText('Your next steps')).toBeNull();
  });

  it('changes district contacts when the state changes and clears the previous plan', async () => {
    renderHub();
    await choose('start', 'Tamil Nadu', 'Tiruvallur');
    show();
    expect(screen.getByRole('link', { name: /Sakhi access routes/ }).href).toContain('tiruvallur.nic.in');
    expect(screen.getByText(/government form asks/)).toBeTruthy();
    select(/State or union territory/, 'Haryana');
    expect(screen.queryByText('Your next steps')).toBeNull();
    expect(screen.getByLabelText(/District \(optional\)/).value).toBe('');
    select(/District \(optional\)/, 'Hisar');
    show();
    expect(screen.getByRole('link', { name: /programme officer directory/ }).href).toContain('wcdhry.gov.in');
    expect(screen.queryByText(/Tiruvallur/)).toBeNull();
    expect(screen.getByRole('link', { name: /Women Helpline 181/ }).href).toBe('tel:181');
  });

  it('uses the West Bengal exception and separates grievance status from centre references', async () => {
    renderHub();
    await choose('follow', 'West Bengal');
    show();
    expect(document.activeElement).toBe(screen.getByLabelText(/kind of reference/));
    select(/kind of reference/, 'centre');
    show();
    expect(screen.getByText(/Keep the reference private/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /181/ })).toBeNull();
    expect(screen.getByRole('link', { name: /1091/ }).href).toBe('tel:1091');
    expect(screen.queryByRole('link', { name: /Check a CPGRAMS/ })).toBeNull();
    select(/kind of reference/, 'grievance');
    show();
    expect(screen.getByRole('link', { name: /Check a CPGRAMS/ }).href).toBe(national.status.url);
    select(/kind of reference/, 'none');
    show();
    expect(screen.getByText(/without a reference/)).toBeTruthy();
  });

  it('offers escalation without free text, uploads, persistence or user details in links', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const request = vi.spyOn(globalThis, 'fetch');
    renderHub();
    await choose('gap', 'Tamil Nadu', 'Chengalpattu');
    show();
    expect(screen.getByText(/another provider/)).toBeTruthy();
    expect(screen.getByText(/more than one centre/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Public service grievances/ }).href).toBe(national.grievance.url);
    expect(document.querySelector('input, textarea, [contenteditable]')).toBeNull();
    for (const link of screen.getAllByRole('link').filter(link => link.protocol === 'https:')) {
      expect(link.rel).toContain('noreferrer');
      expect(link.search).toBe('');
    }
    expect(write).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Exit to home/ }));
    expect(screen.getByRole('heading', { name: 'Home' })).toBeTruthy();
  });

  it('retains emergency help during loading, failure, retry and an empty directory', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('private error')).mockResolvedValueOnce([]);
    renderHub(load);
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('link', { name: /Call 112/ })).toBeTruthy();
    expect((await screen.findByRole('alert')).textContent).not.toContain('private error');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/No local records/)).toBeTruthy();
    await choose('start', other);
    show();
    expect(screen.getByText(/before giving details/i)).toBeTruthy();
  });

  it.each([
    [{ verified: '2024-01-01' }, 'Outdated'],
    [{ status: 'unavailable' }, 'Unavailable'],
    [{ status: 'conflicting' }, 'Conflicting'],
    [{ url: 'https://example.org' }, 'Incomplete'],
  ])('withholds local instructions for flagged records %o', async (patch, expected) => {
    const state = directory.find(row => row.state === 'Tamil Nadu');
    const district = state.districts[0];
    renderHub(async () => [{ ...state, districts: [{ ...district, source: { ...district.source, ...patch } }] }]);
    await choose('start', state.state, district.name);
    show();
    expect(screen.getByText(new RegExp(expected + ' source'))).toBeTruthy();
    expect(screen.queryByText(district.guidance)).toBeNull();
    expect(screen.getByRole('link', { name: /Mission Shakti centre finder/ })).toBeTruthy();
  });
});

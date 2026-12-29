// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import Navigator from './Navigator.jsx';
import { WorkspaceBoundary } from './Workspace.jsx';

beforeEach(() => { vi.setSystemTime(new Date('2026-07-18T12:00:00Z')); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

function choose(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('ration dispute navigator', () => {
  it('validates accessibly and routes a cross-state portability failure', () => {
    render(<Navigator />);
    fireEvent.click(screen.getByRole('button', { name: 'Show guidance' }));
    expect(screen.getByLabelText('What do you need help with?')).toBe(document.activeElement);
    expect(screen.getByText('Choose the type of ration issue.')).toBeTruthy();
    choose('What do you need help with?', 'portability');
    choose('Issuing state or UT', 'Delhi');
    choose('State or UT where the transaction occurred', 'Karnataka');
    choose('District in the selected routing state (optional)', 'Hassan');
    fireEvent.click(screen.getByRole('button', { name: 'Show guidance' }));
    expect(screen.getByRole('heading', { name: '2. Guidance for Karnataka' })).toBe(document.activeElement);
    expect(screen.getByRole('link', { name: /Open Food, Civil Supplies and Consumer Affairs Department/ }).getAttribute('href')).toContain('hassan.nic.in');
    expect(screen.getByText(/Issuing-state reference/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('shows missing, stale, offline and failed source states', () => {
    const { rerender } = render(<Navigator />);
    choose('What do you need help with?', 'household');
    choose('Issuing state or UT', 'Kerala');
    fireEvent.click(screen.getByRole('button', { name: 'Show guidance' }));
    expect(screen.getByText(/current state-specific reference is unavailable/)).toBeTruthy();
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You are offline/)).toBeTruthy();
    if (descriptor) Object.defineProperty(navigator, 'onLine', descriptor);
    else delete navigator.onLine;
    rerender(<Navigator records={null} />);
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
  });

  it('loads via the existing Learn route', async () => {
    render(<MemoryRouter initialEntries={['/learn/pds-portability-entitlement-dispute-assistant']}>
      <Routes><Route path="/learn/*" element={<LearnRoutes />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Public Distribution System Portability and Ration Entitlement Dispute Assistant' })).toBeTruthy();
  });

  it('offers an official fallback when the workspace fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() { throw new Error('Unavailable'); }
    render(<WorkspaceBoundary><Broken /></WorkspaceBoundary>);
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    expect(screen.getByRole('link', { name: /State\/UT food portal directory/ }).getAttribute('href')).toContain('nfsa.gov.in');
  });
});

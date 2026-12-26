// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from '../../pages/NSOC26GuideCatalogue.jsx';
import Workspace from './Workspace.jsx';
import { STORAGE_KEY } from './storage.js';

afterEach(() => { cleanup(); window.localStorage.clear(); });

function startWorkspace() {
  fireEvent.change(screen.getByLabelText('State or Union Territory'), { target: { value: 'Karnataka' } });
  fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Example district' } });
  fireEvent.change(screen.getByLabelText('Public building label'), { target: { value: 'Example library' } });
  fireEvent.click(screen.getByRole('button', { name: 'Start workspace' }));
}

describe('public building workspace', () => {
  it('is available through the existing guide route', () => {
    render(<MemoryRouter initialEntries={['/nsoc26-guides/5442']}><Routes>
      <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
    </Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Accessible Public Building Barrier Audit and Remediation Commitment Tracker' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start workspace' })).toBeTruthy();
  });
  it('records a barrier and commitment, saves locally and requires export review', () => {
    render(<Workspace />);
    startWorkspace();
    const observation = screen.getByRole('group', { name: 'Observation' });
    fireEvent.change(within(observation).getByLabelText('Record type'), { target: { value: 'Resident observation' } });
    fireEvent.change(within(observation).getByLabelText('Barrier category'), { target: { value: 'Entrance or route' } });
    fireEvent.change(within(observation).getByLabelText('Observation date'), { target: { value: '2025-01-01' } });
    fireEvent.change(within(observation).getByLabelText('Functional description'), { target: { value: 'Route blocked' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add observation' }));
    expect(screen.getAllByText(/Route blocked/).length).toBeGreaterThan(0);
    const commitment = screen.getByRole('group', { name: 'Commitment' });
    fireEvent.change(within(commitment).getByLabelText('Action'), { target: { value: 'Review route' } });
    fireEvent.change(within(commitment).getByLabelText('Responsible office role'), { target: { value: 'Facilities office' } });
    fireEvent.change(within(commitment).getByLabelText('Commitment origin'), { target: { value: 'User proposed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add commitment' }));
    expect(screen.getByRole('heading', { name: 'Review route' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download text summary' }).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed the summary/));
    expect(screen.getByRole('button', { name: 'Download text summary' }).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save on this device' }));
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)).observations).toHaveLength(1);
    cleanup();
    render(<Workspace />);
    expect(screen.getByRole('heading', { name: 'Review route' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear browser copy' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
  it('rejects sensitive input and provides an accessible error', () => {
    render(<Workspace />);
    startWorkspace();
    fireEvent.change(screen.getByLabelText('Editable enquiry draft'), { target: { value: 'password: secret' } });
    expect(screen.getByRole('alert').textContent).toMatch(/sensitive/);
    fireEvent.click(screen.getByRole('button', { name: 'Save on this device' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
  it('provides keyboard controls and limits state references to their jurisdiction', async () => {
    const user = userEvent.setup();
    render(<Workspace />);
    await user.tab();
    expect(document.activeElement.tagName).toBe('SUMMARY');
    startWorkspace();
    expect(screen.getByText(/No state reporting route is listed/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Create correction draft' }));
    expect(screen.getByLabelText('Editable enquiry draft').value).toMatch(/correction/);
    cleanup();
    render(<Workspace />);
    fireEvent.change(screen.getByLabelText('State or Union Territory'), { target: { value: 'Maharashtra' } });
    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Example district' } });
    fireEvent.change(screen.getByLabelText('Public building label'), { target: { value: 'Example library' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start workspace' }));
    expect(screen.getByRole('link', { name: 'Aaple Sarkar Grievance Redressal Portal' }).getAttribute('href')).toContain('maharashtra.gov.in');
  });
});

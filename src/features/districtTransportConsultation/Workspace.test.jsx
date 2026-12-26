// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DistrictTransportConsultationWorkspace from './Workspace.jsx';
import { DISTRICT_TRANSPORT_STORAGE_KEY } from './storage.js';

const yesterday = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

async function addNotice() {
  await screen.findByRole('heading', { name: 'Local notice and record list' });
  fireEvent.change(screen.getByLabelText('Notice or record title'), { target: { value: 'District route service notice' } });
  fireEvent.change(screen.getByLabelText('Issuing authority as written, or “Unknown”'), { target: { value: 'Example district transport authority' } });
  fireEvent.change(screen.getByLabelText('State / UT'), { target: { value: 'Example State' } });
  fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Example District' } });
  fireEvent.change(screen.getByLabelText('Affected locality (coarse area only)'), { target: { value: 'Central ward' } });
  fireEvent.change(screen.getByLabelText('Route or corridor'), { target: { value: 'Corridor A' } });
  fireEvent.change(screen.getByLabelText('Official notice URL (HTTPS; required for official notice references)'), { target: { value: 'https://transport.example.gov.in/notice' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add to private workspace' }));
}

describe('DistrictTransportConsultationWorkspace', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('shows the empty state and adds an official notice reference with visible provenance and unknown dates', async () => {
    render(<DistrictTransportConsultationWorkspace />);
    expect(screen.getByRole('status').textContent).toContain('Loading private workspace');
    await screen.findByText(/No records yet/);
    await addNotice();
    expect(screen.getByRole('heading', { name: 'Selected record and provenance' })).toBeTruthy();
    expect(screen.getAllByText('Official notice reference (user-entered; not independently verified)').length).toBeGreaterThan(1);
    expect(screen.getByText('Unknown · do not infer')).toBeTruthy();
    expect(screen.getAllByText('Unverified or last-checked date missing').length).toBeGreaterThan(1);
  });

  it('keeps acknowledgement history and drafts local and requires review before export', async () => {
    render(<DistrictTransportConsultationWorkspace />);
    await addNotice();
    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: yesterday() } });
    fireEvent.change(screen.getByLabelText('Process stage'), { target: { value: 'acknowledgement_recorded' } });
    fireEvent.change(screen.getByLabelText('Short factual note (optional; no personal details or full reference numbers)'), { target: { value: 'Acknowledgement noted by resident.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add history entry' }));
    expect(screen.getByText('User-entered; not independently verified.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Private draft'), { target: { value: 'Please explain the proposed stop change.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare source-linked summary' }));
    expect(screen.getByText(/DRAFT \(USER-AUTHORED; REVIEW BEFORE COPYING OR SHARING\)/)).toBeTruthy();
    const download = screen.getByRole('button', { name: 'Download text summary' });
    expect(download.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/));
    expect(download.disabled).toBe(false);

    const saved = JSON.parse(window.localStorage.getItem(DISTRICT_TRANSPORT_STORAGE_KEY));
    expect(saved.events[0].provenance).toBe('user_entered_unverified');
    expect(saved.draft).toContain('Please explain');
  });

  it('filters records, rejects unsafe drafts for export, and clears the private workspace', async () => {
    render(<DistrictTransportConsultationWorkspace />);
    await addNotice();
    fireEvent.change(screen.getByLabelText('Search records'), { target: { value: 'no-match' } });
    expect(screen.getByText(/No records match these filters/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search records'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Private draft'), { target: { value: 'Contact me at 9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare source-linked summary' }));
    expect(screen.getByText(/appears to contain sensitive phone number/)).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem(DISTRICT_TRANSPORT_STORAGE_KEY)).draft).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Clear private workspace' }));
    expect(screen.getByText(/No records yet/)).toBeTruthy();
  });
});

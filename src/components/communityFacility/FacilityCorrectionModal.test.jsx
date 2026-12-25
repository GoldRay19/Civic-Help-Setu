// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import FacilityCorrectionModal from './FacilityCorrectionModal.jsx';
import { ToastProvider } from '../../context/ToastContext.jsx';

const facility = {
  id: 'sample-civic-hall-01',
  name: 'Sample Civic Hall',
  state: 'Karnataka',
  district: 'Sample district',
};
const response = (body, status = 201) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function renderModal(onClose = vi.fn()) {
  return render(<ToastProvider><FacilityCorrectionModal isOpen onClose={onClose} facility={facility} /></ToastProvider>);
}

describe('FacilityCorrectionModal (#2854)', () => {
  it('submits a clearly unverified report and shows a submitted receipt', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({
      ok: true,
      reportId: 'a'.repeat(64),
      status: 'submitted',
      submittedAt: '2026-12-25T12:00:00Z',
      message: 'Report received for moderator review. This does not change the public facility listing.',
    }));
    vi.stubGlobal('fetch', fetchMock);
    renderModal();
    expect(screen.getByText(/Reports are unverified until a moderator reviews them/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/What did you observe/i), { target: { value: 'The public notice appears to show different opening hours.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit for moderator review/i }));
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.getByText(/Submitted — awaiting moderator review/)).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/community-facility-corrections/reports');
    expect(fetchMock.mock.calls[0][1].headers['Idempotency-Key']).toMatch(/.{16,}/);
  });

  it('keeps the draft and retries without a fake success when the API is unavailable', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(response({ reportId: 'b'.repeat(64), status: 'submitted', message: 'Report received for moderator review.' }));
    vi.stubGlobal('fetch', fetchMock);
    renderModal();
    const notes = screen.getByLabelText(/What did you observe/i);
    fireEvent.change(notes, { target: { value: 'A posted public schedule looks outdated.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit for moderator review/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByLabelText(/What did you observe/i).value).toBe('A posted public schedule looks outdated.');
    fireEvent.click(screen.getByRole('button', { name: /Retry report/i }));
    await waitFor(() => expect(screen.getByText(/Report submitted for moderator review/)).toBeTruthy());
    expect(fetchMock.mock.calls[0][1].headers['Idempotency-Key']).toBe(fetchMock.mock.calls[1][1].headers['Idempotency-Key']);
  });

  it('blocks sensitive text before sending anything', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderModal();
    fireEvent.change(screen.getByLabelText(/What did you observe/i), { target: { value: 'Call 9876543210 about this correction.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit for moderator review/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/private contact details/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

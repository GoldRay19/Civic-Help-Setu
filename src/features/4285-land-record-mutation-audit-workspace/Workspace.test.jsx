// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Workspace from './Workspace.jsx';
import { MUTATION_SOURCES } from './catalog.js';

const auth = vi.hoisted(() => ({ user: null }));
vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => auth }));

describe('land mutation workspace', () => {
  beforeEach(() => {
    localStorage.clear();
    auth.user = null;
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ sources: MUTATION_SOURCES, reviewState: 'available' }) })));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('supports a labelled, private chronology, local recovery and reviewed export', async () => {
    render(<Workspace />);
    await screen.findByText(/5 matching references/);
    fireEvent.change(screen.getByLabelText(/State or jurisdiction/i), { target: { value: 'Odisha' } });
    fireEvent.change(screen.getByLabelText(/^Date$/i), { target: { value: '2024-01-12' } });
    fireEvent.change(screen.getByLabelText(/What does the recorded status say/i), { target: { value: 'Acknowledgement received' } });
    fireEvent.change(screen.getByLabelText(/Evidence comparison/i), { target: { value: 'Difference observed' } });
    fireEvent.click(screen.getByRole('button', { name: /Add timeline event/i }));
    expect(screen.getByText(/Resident comparison: Difference observed/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    fireEvent.click(screen.getByRole('button', { name: /Clear draft/i }));
    fireEvent.click(screen.getByRole('button', { name: /Restore local draft/i }));
    expect(screen.getByText(/No events recorded/i)).toBeTruthy();
    // Save again and recover without clearing the persisted copy.
    fireEvent.change(screen.getByLabelText(/^Date$/i), { target: { value: '2024-01-12' } });
    fireEvent.change(screen.getByLabelText(/What does the recorded status say/i), { target: { value: 'Acknowledgement received' } });
    fireEvent.click(screen.getByRole('button', { name: /Add timeline event/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    fireEvent.click(screen.getByRole('button', { name: /Remove event/i }));
    fireEvent.click(screen.getByRole('button', { name: /Restore local draft/i }));
    expect(screen.getByText('Acknowledgement received', { selector: 'p' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Prepare dated summary/i }));
    const download = screen.getByRole('button', { name: /Download reviewed summary/i });
    expect(download.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/i));
    await waitFor(() => expect(download.disabled).toBe(false));
    fireEvent.change(screen.getByLabelText(/Edit summary/i), { target: { value: 'Edited summary' } });
    expect(download.disabled).toBe(true);
  });

  it('keeps offline references visibly unreviewed and resets combined filters', async () => {
    fetch.mockRejectedValueOnce(new Error('offline'));
    render(<Workspace />);
    await screen.findByText(/Live review status unavailable/i);
    expect(screen.getAllByText(/Needs review/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(/^Search$/i), { target: { value: 'Bhulekh' } });
    expect(screen.getByText(/2 matching references/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/5 matching references/)).toBeTruthy();
    expect(screen.queryByText(/Maintainer source review/i)).toBeNull();
  });

  it('isolates saved drafts when the signed-in account changes', async () => {
    auth.user = { id: 'resident-a' };
    const { rerender } = render(<Workspace />);
    await screen.findByText(/5 matching references/);
    fireEvent.change(screen.getByLabelText(/Questions for the authority/i), { target: { value: 'Please clarify the recorded stage.' } });
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    auth.user = { id: 'resident-b' };
    rerender(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: /Restore local draft/i }));
    expect(screen.getByLabelText(/Questions for the authority/i).value).toBe('');
    auth.user = { id: 'resident-a' };
    rerender(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: /Restore local draft/i }));
    expect(screen.getByLabelText(/Questions for the authority/i).value).toBe('Please clarify the recorded stage.');
  });
});

/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Workspace from './MarketSanitationWorkspace.jsx';
import { sources } from './sourceCatalog.js';
import route from '../../learn/routes/municipal-market-sanitation.js';

afterEach(cleanup);

describe('market sanitation workspace UI', () => {
  it('supports keyboard-accessible steps, source selection and private notes', async () => {
    render(<Workspace />);
    expect(route[0].path).toBe('municipal-market-sanitation');
    expect(screen.getByText('2. Review inspection sources').disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Municipal jurisdiction'), { target: { value: 'guwahati' } });
    fireEvent.click(screen.getByText('Next'));
    await screen.findByText('Health Inspection');
    fireEvent.click(screen.getAllByLabelText('Add to private source list')[0]);
    fireEvent.click(screen.getByText('Next'));
    fireEvent.change(screen.getByLabelText('Private note'), { target: { value: 'password: secret' } });
    expect(screen.getByRole('alert').textContent).toContain('sensitive');
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByLabelText('Enquiry draft').value).toContain(sources[0].url);
    expect(screen.getByLabelText('Enquiry draft').value).not.toContain('secret');
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Mark contacted externally'));
    expect(screen.getByText('Contacted externally')).toBeTruthy();
  });
  it('shows load failure, retries and handles empty source results', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ sources: [] });
    render(<Workspace loadSources={load} />);
    fireEvent.change(screen.getByLabelText('Municipal jurisdiction'), { target: { value: 'chandigarh' } });
    fireEvent.click(screen.getByText('Next'));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByText('Retry'));
    await waitFor(() => expect(screen.getByText(/No matching published references/)).toBeTruthy());
  });
});

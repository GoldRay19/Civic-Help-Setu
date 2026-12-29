// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { areas } from './catalog.js';
import StreetLightingMonitor from './StreetLightingMonitor.jsx';
import { evidence, kinds } from './monitor.js';

const clock = () => Date.parse('2026-12-29T12:00:00+05:30');
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('street lighting monitor', () => {
  it('handles load failures, empty sources and retry', async () => {
    const loader = vi.fn().mockRejectedValueOnce(Error('private')).mockResolvedValueOnce({}).mockResolvedValueOnce(areas);
    render(<StreetLightingMonitor loader={loader} clock={clock} />);
    expect(screen.getByRole('status').textContent).toMatch(/Loading/);
    expect((await screen.findByRole('alert')).textContent).not.toContain('private');
    await userEvent.click(screen.getByText('Retry'));
    expect(await screen.findByText('No sources available.')).toBeTruthy();
    await userEvent.click(screen.getByText('Retry'));
    expect(await screen.findByLabelText('Maintaining authority area')).toBeTruthy();
  });
  it('maps multiple cells, tracks events and keeps data out of storage', async () => {
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    render(<StreetLightingMonitor clock={clock} />);
    const area = await screen.findByLabelText('Maintaining authority area');
    await user.click(screen.getByText('Continue to events'));
    expect(screen.getByRole('alert')).toBeTruthy();
    await user.selectOptions(area, 'mumbai');
    await user.type(screen.getByLabelText('Public ward or zone code'), 'K1');
    await user.click(screen.getByLabelText('NW'));
    await user.selectOptions(screen.getByLabelText('Observed fault'), 'Light out');
    expect(screen.getAllByText(/Last checked 2026-12-29/).length).toBe(2);
    await user.click(screen.getByText('Continue to events'));
    await user.selectOptions(screen.getByLabelText('Event', { exact: true }), kinds[1]);
    fireEvent.change(screen.getByLabelText('Date and time (IST)'), { target: { value: '2026-12-28T10:00' } });
    await user.selectOptions(screen.getByLabelText('Evidence type'), evidence[2]);
    await user.click(screen.getByText('Add event'));
    await user.click(screen.getByText('Review monitor'));
    expect(screen.getByText(/Published target elapsed/)).toBeTruthy();
    await waitFor(() => expect(document.activeElement.id).toBe('slw-step'));
    await user.click(screen.getByText('Add another ward cell'));
    expect(screen.getByLabelText('NW · recorded').disabled).toBe(true);
    await user.click(screen.getByLabelText('SE'));
    await user.selectOptions(screen.getByLabelText('Observed fault'), 'Dark stretch');
    await user.click(screen.getByText('Continue to events'));
    await user.selectOptions(screen.getByLabelText('Event', { exact: true }), kinds[0]);
    fireEvent.change(screen.getByLabelText('Date and time (IST)'), { target: { value: '2026-12-29T10:00' } });
    await user.selectOptions(screen.getByLabelText('Evidence type'), evidence[1]);
    await user.click(screen.getByText('Add event'));
    await user.click(screen.getByText('Review monitor'));
    expect(screen.getByText('NW · Light out')).toBeTruthy();
    expect(screen.getByText('SE · recorded')).toBeTruthy();
    expect(storage).not.toHaveBeenCalled();
    await user.click(screen.getByText('Start over'));
    await waitFor(() => expect(screen.getByLabelText('Maintaining authority area').value).toBe(''));
  });
  it('shows offline and withholds unverified source instructions', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const loader = async () => ({ ...areas, mumbai: { ...areas.mumbai, sources: [{ ...areas.mumbai.sources[0], status: 'conflicting' }] } });
    render(<StreetLightingMonitor loader={loader} clock={clock} />);
    await userEvent.selectOptions(await screen.findByLabelText('Maintaining authority area'), 'mumbai');
    expect(screen.getByText(/Offline. Loaded guidance/)).toBeTruthy();
    expect(screen.getByText(/Conflicting/)).toBeTruthy();
    expect(screen.queryByText(/FAQ gives 24 hours/)).toBeNull();
  });
});

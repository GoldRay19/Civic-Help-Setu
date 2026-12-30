// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { areas } from './catalog.js';
import StreetLightingMonitor from './StreetLightingMonitor.jsx';
import { evidence, faults, kinds } from './monitor.js';

const clock = () => Date.parse('2026-12-29T12:00:00+05:30');
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('street lighting monitor', () => {
  it('handles load failures, empty sources, custom subsets, and retry', async () => {
    const subset = { delhi: areas.delhi };
    const loader = vi.fn()
      .mockRejectedValueOnce(Error('private'))
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce(subset);
    render(<StreetLightingMonitor loader={loader} clock={clock} />);
    expect(screen.getByRole('status').textContent).toMatch(/Loading/);
    expect((await screen.findByRole('alert')).textContent).not.toContain('private');
    await userEvent.click(screen.getByText('Retry'));
    expect(await screen.findByText('No sources available.')).toBeTruthy();
    await userEvent.click(screen.getByText('Retry'));
    const areaSelect = await screen.findByLabelText('Maintaining authority area');
    expect(Array.from(areaSelect.querySelectorAll('option')).map((o) => o.value)).toEqual(['', 'delhi']);
  });

  it('guides decision points, document prep, multiple cells, escalation, and keeps data out of storage', async () => {
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    render(<StreetLightingMonitor clock={clock} />);
    const area = await screen.findByLabelText('Maintaining authority area');
    await user.click(screen.getByText('Continue to events'));
    expect(screen.getByRole('alert')).toBeTruthy();
    await waitFor(() => expect(document.activeElement.id).toBe('slw-error'));

    await user.selectOptions(area, 'mumbai');
    expect(screen.getByText('Local body')).toBeTruthy();
    expect(screen.getByText(/Mumbai, Maharashtra/)).toBeTruthy();
    expect(screen.getAllByText(/Source URL: https:\/\//).length).toBe(2);
    expect(screen.getAllByText(/Last checked 2026-12-29/).length).toBe(2);

    // Decision point: unsure ownership
    await user.click(screen.getByLabelText(/Unsure — show verification guidance first/));
    expect(screen.getByText(/Ask the local body, panchayat or distribution licensee/)).toBeTruthy();

    // Decision point: hazard fault warning
    await user.selectOptions(screen.getByLabelText('Observed fault'), faults[3]);
    expect(screen.getByText(/Safety decision point/)).toBeTruthy();

    await user.type(screen.getByLabelText('Public ward or zone code'), 'K1');
    await user.click(screen.getByLabelText('NW'));
    await user.selectOptions(screen.getByLabelText('Observed fault'), 'Light out');
    await user.click(screen.getByText('Continue to events'));

    // Document preparation checklist on step 1
    const firstDoc = screen.getByLabelText(/Public ward or zone code and nearest street landmark/);
    await user.click(firstDoc);
    expect(firstDoc.checked).toBe(true);

    await user.selectOptions(screen.getByLabelText('Event', { exact: true }), kinds[1]);
    fireEvent.change(screen.getByLabelText('Date and time (IST)'), { target: { value: '2026-12-28T10:00' } });
    await user.selectOptions(screen.getByLabelText('Evidence type'), evidence[2]);
    await user.click(screen.getByText('Add event'));
    await user.click(screen.getByText('Review monitor'));

    expect(screen.getByText(/Published target elapsed/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Safe escalation options' })).toBeTruthy();
    expect(screen.getByText(/Central Complaint Registration System or helpline 1916/)).toBeTruthy();
    expect(screen.getByText('Review & escalate', { selector: 'li' }).getAttribute('aria-current')).toBe('step');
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

  it('shows offline state and withholds unverified source instructions, URLs, and escalation rules', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const loader = async () => ({
      ...areas,
      mumbai: { ...areas.mumbai, sources: [{ ...areas.mumbai.sources[0], status: 'conflicting' }] },
    });
    render(<StreetLightingMonitor loader={loader} clock={clock} />);
    await userEvent.selectOptions(await screen.findByLabelText('Maintaining authority area'), 'mumbai');
    expect(screen.getByText(/Offline. Loaded guidance/)).toBeTruthy();
    expect(screen.getByText(/Conflicting/)).toBeTruthy();
    expect(screen.queryByText(/FAQ gives 24 hours/)).toBeNull();
    expect(screen.queryByRole('link', { name: /Open official source/ })).toBeNull();
  });

  it('blocks removing an acknowledgement while dependent inspection or repair events exist', async () => {
    const user = userEvent.setup();
    render(<StreetLightingMonitor clock={clock} />);
    await user.selectOptions(await screen.findByLabelText('Maintaining authority area'), 'delhi');
    await user.type(screen.getByLabelText('Public ward or zone code'), 'D4');
    await user.click(screen.getByLabelText('Centre'));
    await user.selectOptions(screen.getByLabelText('Observed fault'), 'Light out');
    await user.click(screen.getByText('Continue to events'));

    await user.selectOptions(screen.getByLabelText('Event', { exact: true }), kinds[1]);
    fireEvent.change(screen.getByLabelText('Date and time (IST)'), { target: { value: '2026-12-28T09:00' } });
    await user.selectOptions(screen.getByLabelText('Evidence type'), evidence[2]);
    await user.click(screen.getByText('Add event'));

    await user.selectOptions(screen.getByLabelText('Event', { exact: true }), kinds[2]);
    fireEvent.change(screen.getByLabelText('Date and time (IST)'), { target: { value: '2026-12-28T11:00' } });
    await user.selectOptions(screen.getByLabelText('Evidence type'), evidence[3]);
    await user.click(screen.getByText('Add event'));

    const removeButtons = screen.getAllByRole('button', { name: 'Remove' });
    await user.click(removeButtons[0]);
    expect(screen.getByRole('alert').textContent).toMatch(/dependent inspection and repair events/i);
  });
});

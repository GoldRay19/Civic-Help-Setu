// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import InternationalSupportHub from '../../pages/InternationalSupportHub.jsx';
import learnRoute from '../../learn/routes/road-work-quality-inspection.js';
import sources from './sources.js';
import RoadWorkInspection from './RoadWorkInspection.jsx';

const clock = () => '2026-12-30';
const next = () => screen.getByRole('button', { name: /Continue to/ });
const choose = (name) => screen.getByRole('radio', { name });
const start = async (props = {}) => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoadWorkInspection clock={clock} {...props} /></MemoryRouter>);
  await screen.findByRole('radio', { name: /Kerala/ });
  return user;
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('public road inspection guide', () => {
  it('loads the same guide from Learn and the pre-existing road topic', async () => {
    expect((await learnRoute[0].load()).default).toBe(RoadWorkInspection);
    render(<InternationalSupportHub />);
    fireEvent.change(screen.getByLabelText('Search journeys and tasks'), { target: { value: 'public road work quality' } });
    fireEvent.click(screen.getByRole('button', { name: /Roads & Audits.*#6866/i }));
    const guide = screen.getByRole('region', { name: /Road work inspection guide/ });
    expect(await within(guide).findByRole('radio', { name: /Dhule/ })).toBeTruthy();
  });

  it('shows loading, retryable failure and empty guidance without a fabricated route', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('private failure details'))
      .mockResolvedValueOnce([]).mockResolvedValueOnce(sources);
    render(<RoadWorkInspection clock={clock} loader={loader} />);
    expect(screen.getByRole('status').textContent).toMatch(/Loading/);
    expect((await screen.findByRole('alert')).textContent).not.toContain('private failure');
    await userEvent.click(screen.getByText('Retry loading'));
    expect(await screen.findByText(/No road guidance/)).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
    await userEvent.click(screen.getByText('Retry loading'));
    expect(await screen.findByRole('radio', { name: /Chennai/ })).toBeTruthy();
  });

  it('supports keyboard navigation, logical focus after validation and an inspection follow-up', async () => {
    const user = await start();
    await user.click(next());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('alert')));
    await user.tab();
    expect(document.activeElement).toBe(choose(/NHAI/));
    await user.keyboard('{ArrowDown}');
    expect(choose(/Kerala/).checked).toBe(true);
    expect(screen.getByText('PWD roads under DLP')).toBeTruthy();
    expect(screen.queryByText('MargMitra Help Centre')).toBeNull();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement.textContent).toMatch(/^Step 2/));

    await user.selectOptions(screen.getByLabelText('What did you observe?'), 'repeat');
    await user.selectOptions(screen.getByLabelText(/work record show/), 'dates');
    const inputDate = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    inputDate(/Observation date/, '2026-07-11');
    inputDate(/start date/, '2026-07-01');
    inputDate(/end date/, '2026-04-01');
    await user.click(next());
    expect(screen.getByRole('alert').textContent).toMatch(/precedes/);
    inputDate(/end date/, '2027-01-01');
    await user.click(screen.getByRole('checkbox', { name: /Work board/ }));
    await user.click(next());
    await user.click(next());
    expect(screen.getByRole('alert').textContent).toMatch(/stage/);
    await user.click(choose(/Closed but/));
    await user.click(next());
    expect(screen.getByText(/between the dates/)).toBeTruthy();
    expect(screen.getByText(/consider a fresh inspection/)).toBeTruthy();
    expect(screen.getByText(/Ready — Work board/)).toBeTruthy();
    expect(screen.getByText(/Resident observation · unverified/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /pwdrmms/ }).href).toMatch(/^https:/);
    expect(screen.getAllByText(/Last verified 2026-12-29/)).toHaveLength(2);
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await user.click(screen.getByText('Print plan'));
    expect(print).toHaveBeenCalledOnce();
    await user.click(screen.getByText('Start over'));
    expect(screen.queryByText(/2026-07-11/)).toBeNull();
    expect(choose(/Kerala/).checked).toBe(false);
  });

  it('clears earlier evidence when switching owners and keeps details out of storage and links', async () => {
    const store = vi.spyOn(Storage.prototype, 'setItem');
    const user = await start();
    await user.click(choose(/Dhule/));
    await user.click(next());
    expect(document.querySelector('textarea, input[type=file], input[type=text]')).toBeNull();
    await user.selectOptions(screen.getByLabelText(/work record show/), 'mismatch');
    expect(screen.getByText(/period is unresolved/)).toBeTruthy();
    await user.click(screen.getByRole('checkbox', { name: /Road name/ }));
    fireEvent.change(screen.getByLabelText(/Observation date/), { target: { value: '2026-08-15' } });
    expect(screen.getAllByRole('link').every((link) => !link.href.includes('2026-08-15'))).toBe(true);
    await user.click(screen.getByText('Back'));
    await user.click(choose(/Chennai/));
    expect(screen.getByText(/1913/)).toBeTruthy();
    expect(screen.queryByText(/District Level/)).toBeNull();
    await user.click(next());
    expect(screen.getByLabelText(/Observation date/).value).toBe('');
    expect(screen.getByRole('checkbox', { name: /Road name/ }).checked).toBe(false);
    expect(store).not.toHaveBeenCalled();
  });

  it('preserves progress offline and blocks conflicted routes even when another link is valid', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const duplicate = sources.find((source) => source.id === 'dhule');
    const user = await start({ loader: async () => [...sources, duplicate] });
    expect(screen.getByText(/Offline\./)).toBeTruthy();
    await user.click(choose(/Dhule/));
    expect(screen.getByText('Conflicting information')).toBeTruthy();
    expect(screen.queryByText(/Select District Level/)).toBeNull();
    online.mockReturnValue(true);
    fireEvent(window, new Event('online'));
    expect(choose(/Dhule/).checked).toBe(true);
    expect(screen.queryByText(/Offline\./)).toBeNull();
  });

  it('rechecks freshness on focus and suppresses unsafe links and unavailable directions', async () => {
    const today = vi.fn(clock);
    const user = await start({
      clock: today,
      loader: async () => sources.map((row) => row.id === 'chennai' ? { ...row, url: 'javascript:alert(1)' } : row),
    });
    await user.click(choose(/Chennai/));
    expect(screen.getByText('Source unavailable')).toBeTruthy();
    expect(screen.queryByText(/1913/)).toBeNull();
    expect(within(screen.getByRole('complementary')).queryByRole('link')).toBeNull();
    await user.click(choose(/NHAI/));
    expect(screen.getByText(/Open MargMitra/)).toBeTruthy();
    today.mockReturnValue('2027-06-01');
    fireEvent(window, new Event('focus'));
    expect(screen.getAllByText(/Outdated/)).toHaveLength(2);
    expect(screen.queryByText(/Open MargMitra/)).toBeNull();
  });
});

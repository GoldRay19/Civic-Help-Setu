// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ConsumerCommissionEfilingNavigator from './ConsumerCommissionEfilingNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <ConsumerCommissionEfilingNavigator {...props} />
    </MemoryRouter>
  );
}

describe('ConsumerCommissionEfilingNavigator integration', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders non-authority disclaimer, privacy banner, and separates jurisdiction boundaries', async () => {
    const user = userEvent.setup();
    renderNavigator();

    expect(
      screen.getByRole('heading', {
        name: /Consumer Commission E-Filing Readiness & Defect Rectification Navigator/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/Civic Help Setu is NOT a government authority/i)).toBeTruthy();
    expect(screen.getByText(/Do NOT enter passwords/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Municipal \/ Local Body/i }));
    expect(screen.getAllByText(/do NOT register Consumer Commission e-filings/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('supports keyboard-only tablist navigation with ArrowRight, ArrowLeft, Home, End', async () => {
    const user = userEvent.setup();
    renderNavigator();

    const firstTab = screen.getByRole('tab', { name: /1\. Readiness & Checklist/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /2\. Defect Rectification/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /6\. Summary & Export/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('logs defect notice as user note, masks filing ref, blocks duplicates and sensitive inputs', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /2\. Defect Rectification/i }));
    await user.type(screen.getByLabelText(/Date notice observed/i), '2026-12-20');
    await user.type(screen.getByLabelText(/Filing \/ diary ref/i), 'DCDRC/2026/009944');
    await user.type(
      screen.getByLabelText(/Plain-language defect note/i),
      'Call 9876543210 about missing index'
    );
    await user.click(screen.getByRole('button', { name: /Add defect note/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/mobile phone number/i);

    const summaryBox = screen.getByLabelText(/Plain-language defect note/i);
    await user.clear(summaryBox);
    await user.type(summaryBox, 'Missing page numbers in exhibit index');
    await user.click(screen.getByRole('button', { name: /Add defect note/i }));

    expect(screen.getByText(/Ref: ••••9944/)).toBeTruthy();
    expect(screen.getAllByText(/User-entered note — NOT an official portal status/i).length).toBeGreaterThanOrEqual(2);

    // Duplicate check
    await user.type(screen.getByLabelText(/Date notice observed/i), '2026-12-20');
    await user.type(summaryBox, 'Missing page numbers in exhibit index');
    await user.click(screen.getByRole('button', { name: /Add defect note/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/already logged/i);
  });

  it('displays stale, conflicting, superseded, incomplete, and unavailable source flags', async () => {
    const user = userEvent.setup();
    renderNavigator({ referenceDate: '2026-12-29' });

    await user.click(screen.getByRole('tab', { name: /4\. Official Sources/i }));
    expect(screen.getAllByText(/Conflicting/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Superseded/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Stale \(>180d\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Incomplete/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unavailable/i).length).toBeGreaterThan(0);
  });

  it('enforces reviewer mode guard and records an auditable amendment history', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /5\. Review & Audit Log/i }));
    const submitBtn = screen.getByRole('button', { name: /Validate & add source draft/i });
    expect(submitBtn.disabled).toBe(true);

    await user.selectOptions(screen.getByLabelText(/Workflow mode/i), 'reviewer');
    expect(submitBtn.disabled).toBe(false);

    await user.type(
      screen.getByLabelText(/Publish amendment summary/i),
      'Verified portal transition guidance wording.'
    );
    await user.click(screen.getByRole('button', { name: /Publish amendment/i }));

    expect(screen.getByRole('status').textContent).toMatch(/previous version archived/i);
    expect(screen.getByText(/source_amended/i)).toBeTruthy();
  });

  it('supports loading, empty, error/retry states, sample load, Hindi toggle, compact mode, and draft consent', async () => {
    const user = userEvent.setup();
    const { unmount } = renderNavigator({ initialStatus: 'loading' });
    expect(screen.getByText(/Loading consumer e-filing guidance/i)).toBeTruthy();
    unmount();

    const retryFn = vi.fn(() => ({ error: '' }));
    const errView = renderNavigator({ initialStatus: 'error', initialError: 'Simulated failure', onRetryLoad: retryFn });
    expect(screen.getByText(/Simulated failure/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(retryFn).toHaveBeenCalledTimes(1);
    errView.unmount();

    renderNavigator();
    await user.click(screen.getByRole('button', { name: /Load invented sample/i }));
    await user.click(screen.getByLabelText(/Save draft on this device/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    await user.click(screen.getByLabelText(/Low-bandwidth compact mode/i));
    expect(document.querySelector('main').className).toContain('ccn-compact');

    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('उपभोक्ता आयोग');

    await user.click(screen.getByRole('tab', { name: /6\. सारांश व निर्यात/i }));
    const summaryPre = screen.getByLabelText(/Printable readiness summary text/i);
    expect(summaryPre.textContent).toContain('NOT OFFICIAL PORTAL STATUS');
    expect(within(summaryPre).queryByText(/9876543210/)).toBeNull();
  });

  it('handles popup-blocked print gracefully', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /6\. Summary & Export/i }));
    await user.click(screen.getByRole('button', { name: /Print summary/i }));
    expect(screen.getByRole('status').textContent).toMatch(/Popup blocked/i);
    openSpy.mockRestore();
  });
});

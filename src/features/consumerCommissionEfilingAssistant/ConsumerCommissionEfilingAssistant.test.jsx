// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import Workspace from './Workspace.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ConsumerCommissionEfilingAssistant UI', () => {
  it('surfaces Rule 7 conflict alert, state variations, exclusion warnings, and validation errors', () => {
    render(<Workspace referenceDate="2026-12-29" />);

    const amountInput = screen.getByLabelText(/Actual consideration paid/i);
    fireEvent.change(amountInput, { target: { value: '7500000' } });
    expect(screen.getAllByText(/State Commission \(SCDRC\)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Conflicting rule headings \(2020 vs 2021\)/i)).toBeTruthy();

    fireEvent.change(amountInput, { target: { value: '-50' } });
    fireEvent.click(screen.getByRole('button', { name: /Validate & view authority matrix/i }));
    expect(screen.getByRole('alert').textContent).toContain('non-negative number');
    expect(amountInput.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(screen.getByLabelText(/State \/ UT \/ National jurisdiction/i), {
      target: { value: 'other-unconfirmed' },
    });
    expect(screen.getByText(/Local details incomplete/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Dispute category/i), {
      target: { value: 'commercial-or-employment' },
    });
    expect(screen.getByText(/High exclusion risk/i)).toBeTruthy();
  });

  it('supports keyboard stepper navigation and empty states across checklist, status, and sources', () => {
    render(<Workspace referenceDate="2026-12-29" />);

    const step1 = screen.getByRole('button', { name: /Step 1/i });
    const step2 = screen.getByRole('button', { name: /Step 2/i });
    expect(step1.getAttribute('aria-current')).toBe('step');

    step1.focus();
    fireEvent.keyDown(step1, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(step2);

    fireEvent.click(screen.getByRole('button', { name: /Step 3/i }));
    fireEvent.change(screen.getByLabelText(/Search checklist items/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No checklist items match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear checklist filters/i }));
    expect(screen.getByText(/Confirm you are a "consumer"/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Step 4/i }));
    fireEvent.change(screen.getByLabelText(/Search portal status term/i), {
      target: { value: 'zzzz-no-status' },
    });
    expect(screen.getByText(/No status terms match/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Step 5/i }));
    fireEvent.click(screen.getByRole('button', { name: /^expired$/i }));
    expect(screen.getByText(/No official source entries match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show all sources/i }));
    expect(screen.getByText(/e-Jagriti Unified Consumer Commission Portal/i)).toBeTruthy();
  });

  it('handles loading, offline, and recoverable error states', () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <Workspace referenceDate="2026-12-29" initialError="Temporary notice check failed" />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Temporary notice check failed');

    fireEvent.click(screen.getByRole('button', { name: /Retry freshness check/i }));
    expect(screen.getByText(/Checking bundled source freshness/i)).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText(/Checking bundled source freshness/i)).toBeNull();

    rerender(<Workspace referenceDate="2026-12-29" forceOffline />);
    expect(screen.getByRole('alert').textContent).toContain('Offline mode detected');
  });

  it('redacts sensitive data in packets and strips sensitive fields from public-safe preview', () => {
    render(<Workspace referenceDate="2026-12-29" />);
    fireEvent.click(screen.getByRole('button', { name: /Step 6/i }));

    fireEvent.change(screen.getByLabelText(/Short personal label/i), {
      target: { value: 'Private TV Claim' },
    });
    fireEvent.change(screen.getByLabelText(/Case \/ diary reference/i), {
      target: { value: 'CC/456/2026' },
    });
    fireEvent.change(screen.getByLabelText(/Non-sensitive factual reminder/i), {
      target: { value: 'OTP: 998877 phone 9876543210' },
    });

    const pres = document.querySelectorAll('pre.ccef-pre');
    expect(pres.length).toBeGreaterThanOrEqual(3);
    const sessionPre = pres[0].textContent;
    const publicPre = pres[1].textContent;

    expect(sessionPre).not.toContain('998877');
    expect(sessionPre).not.toContain('9876543210');
    expect(publicPre).not.toContain('Private TV Claim');
    expect(publicPre).not.toContain('CC/456/2026');
    expect(publicPre).not.toContain('998877');

    fireEvent.change(screen.getByLabelText(/What looks wrong or outdated/i), {
      target: { value: 'Bench moved; phone 9123456789' },
    });
    expect(pres[2].textContent).not.toContain('9123456789');
    expect(pres[2].textContent).toContain('[REDACTED-PHONE]');

    fireEvent.click(screen.getByRole('button', { name: /Clear all session data/i }));
    expect(screen.getByLabelText(/Short personal label/i).value).toBe('');
  });
});

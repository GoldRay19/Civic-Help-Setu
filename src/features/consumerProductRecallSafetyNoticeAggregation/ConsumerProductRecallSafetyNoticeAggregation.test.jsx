// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConsumerProductRecallSafetyNoticeAggregation from './ConsumerProductRecallSafetyNoticeAggregation.jsx';
import { clearWorkspaceState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <ConsumerProductRecallSafetyNoticeAggregation {...props} />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  clearWorkspaceState();
});

describe('ConsumerProductRecallSafetyNoticeAggregation UI', () => {
  it('renders heading, independent-platform disclaimer, and 5 workflow stages', () => {
    renderWorkspace();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Consumer Product Recall & Public Safety Notice Aggregation/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/Not a Government Portal/i)).toBeTruthy();
    const stages = screen.getByLabelText(/Multi-stage aggregation workflow/i);
    expect(within(stages).getAllByRole('listitem')).toHaveLength(5);
  });

  it('quarantines unknown-jurisdiction notices and reveals them on toggle', () => {
    renderWorkspace();
    expect(screen.queryByText(/REC-2026-107-UNK/)).toBeNull();

    const toggle = screen.getByLabelText(/Show unknown-jurisdiction notices/i);
    fireEvent.click(toggle);
    expect(screen.getByText(/REC-2026-107-UNK/)).toBeTruthy();
  });

  it('supports keyboard tab navigation and multi-step batch matching', () => {
    renderWorkspace();
    const noticesTab = screen.getByRole('tab', { name: /1\. Aggregated Notices/i });
    noticesTab.focus();
    fireEvent.keyDown(noticesTab, { key: 'ArrowRight' });

    const matcherTab = screen.getByRole('tab', { name: /2\. Match Product \/ Batch/i });
    expect(matcherTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Load conflict example/i }));
    fireEvent.click(screen.getByRole('button', { name: /Run multi-step check/i }));
    expect(screen.getAllByText(/matched_conflicting_notice/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/No \(never granted by this tool\)/i)).toBeTruthy();
  });

  it('handles conflict review validation and appends immutable audit entries', () => {
    renderWorkspace({ initialTab: 'conflicts' });
    const corroborateBtns = screen.getAllByRole('button', {
      name: /Mark: Corroborated Official Match/i,
    });
    fireEvent.click(corroborateBtns[0]);
    expect(screen.getByRole('alert').textContent).toMatch(/at least 8 characters/i);

    fireEvent.change(screen.getAllByLabelText(/Official HTTPS citation URL/i)[0], {
      target: { value: 'https://cdsco.gov.in' },
    });
    fireEvent.change(screen.getAllByLabelText(/Review rationale/i)[0], {
      target: { value: 'Verified against CDSCO alert circular.' },
    });
    fireEvent.click(corroborateBtns[0]);
    expect(screen.getByText(/Verified against CDSCO alert circular\./i)).toBeTruthy();
  });

  it('shows emergency 112 guidance and DCDRC escalation in Authority Routing', () => {
    renderWorkspace({ initialTab: 'routing' });
    fireEvent.click(screen.getByLabelText(/Injury, burn, poisoning, or electric shock involved/i));
    expect(screen.getByRole('alert').textContent).toContain('112');

    fireEvent.click(screen.getByLabelText(/Seller or manufacturer refused recall remedy/i));
    expect(screen.getAllByText(/e-Daakhil/i).length).toBeGreaterThanOrEqual(1);
  });

  it('redacts sensitive data in unverified user reports and keeps queue separated', () => {
    renderWorkspace({ initialTab: 'reports' });
    fireEvent.change(screen.getByLabelText(/Product summary/i), {
      target: { value: 'Cooker valve loose' },
    });
    fireEvent.change(screen.getByLabelText(/Observation note/i), {
      target: { value: 'Call 9876543210 or email citizen@example.com' },
    });
    expect(screen.getByText(/Privacy shield detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local unverified report/i }));
    expect(screen.getByText(/\[REDACTED_EMAIL\]/)).toBeTruthy();
  });

  it('renders loading and error/retry states cleanly', () => {
    const { unmount } = renderWorkspace({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading recall aggregation workspace/i)).toBeTruthy();
    unmount();

    renderWorkspace({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('CPR-LOCAL-STATE');
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Aggregated Official Recall/i)).toBeTruthy();
  });
});

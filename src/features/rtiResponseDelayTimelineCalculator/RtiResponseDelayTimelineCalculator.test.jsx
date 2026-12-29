// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import RtiResponseDelayTimelineCalculator from './RtiResponseDelayTimelineCalculator.jsx';
import { STORAGE_KEY, clearCalculatorState } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearCalculatorState();
});

afterEach(() => {
  cleanup();
});

function renderPage(props = {}) {
  return render(
    <MemoryRouter>
      <RtiResponseDelayTimelineCalculator {...props} />
    </MemoryRouter>,
  );
}

describe('RtiResponseDelayTimelineCalculator interactive flows (#7507)', () => {
  it('displays informational boundary, calculates preset ambiguity, and handles invalid dates', () => {
    renderPage();
    expect(
      screen.getByText(/Informational Guidance Only — Not an Official Decision or Submission/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Section 6\(3\) transfer with unknown receipt/i }));
    expect(screen.getAllByText(/\[AMBIGUOUS\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Evaluation/i), { target: { value: '2026-10-01' } });
    expect(screen.getByRole('alert').textContent).toContain('cannot be earlier');
  });

  it('supports keyboard tab navigation, Hindi toggle, and role-based SoD enforcement', () => {
    renderPage();
    const calcTab = screen.getByRole('tab', { name: /1\. Timeline Calculator/i });
    calcTab.focus();
    fireEvent.keyDown(calcTab, { key: 'ArrowRight' });
    const govTab = screen.getByRole('tab', { name: /2\. Governance & Review/i });
    expect(govTab.getAttribute('aria-selected')).toBe('true');

    // Switch to Rule Author and try to approve statutory gate -> blocked by SoD.
    fireEvent.change(screen.getByLabelText(/Active reviewer role/i), {
      target: { value: 'rule_author' },
    });
    fireEvent.change(screen.getByLabelText(/Select timeline rule record/i), {
      target: { value: 'RTI-RULE-ULB-004' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Approve gate/i })[0]);
    expect(screen.getByRole('alert').textContent).toContain('permission');

    // Switch language to Hindi and back.
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी में देखें' }));
    expect(screen.getByText(/RTI उत्तर विलंब और प्रथम अपील समय-सीमा कैलकुलेटर/)).toBeTruthy();
  });

  it('supports version diff, non-destructive rollback, config bounds, and empty source state', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Version History/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /Open rollback draft/i })[0]);
    expect(screen.getByRole('status').textContent).toContain('rollback draft');

    fireEvent.click(screen.getByRole('tab', { name: /4\. Config & Sources/i }));
    fireEvent.change(screen.getByLabelText(/Max freshness days/i), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply jurisdiction config/i }));
    expect(screen.getByRole('alert').textContent).toContain('between 30 and 365');

    fireEvent.change(screen.getByLabelText(/Search sources/i), { target: { value: 'no-match-999' } });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getByText(/Right to Information Act, 2005/i)).toBeTruthy();
  });

  it('blocks non-.gov.in correction URLs and supports opt-in consent & purge', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/State \/ UT/i), { target: { value: 'Delhi' } });
    fireEvent.change(screen.getByLabelText(/Optional official HTTPS/i), {
      target: { value: 'https://example.org/bad' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Link appears outdated and needs manual verification.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local unsent draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('.gov.in or .nic.in');

    // Consent toggle writes & purge removes localStorage entry.
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Save redacted inputs locally/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent & purge saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('renders loading and error recovery states cleanly', () => {
    const { unmount } = renderPage({ initialViewState: 'loading' });
    expect(screen.getByText(/Preparing RTI timeline workspace/i)).toBeTruthy();
    unmount();

    renderPage({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to display workspace');
    fireEvent.click(screen.getByRole('button', { name: /Restore local workspace/i }));
    expect(screen.getByText(/Quick Illustrative Demo Scenarios/i)).toBeTruthy();
  });
});

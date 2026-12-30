// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyHelplineReporting from './EmergencyHelplineReporting.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyHelplineReporting referenceDate="2026-12-30" {...props} />
    </MemoryRouter>
  );
}

describe('EmergencyHelplineReporting interactive workflows', () => {
  it('displays urgent fallback guidance, stale/conflict/unavailable states, and no auto-dial tel: links', () => {
    const { container } = renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Emergency Helpline Wrong-Number'
    );
    expect(screen.getByText(/Immediate emergency\? Do not wait/i)).toBeTruthy();
    expect(screen.getByText(/never dials numbers automatically/i)).toBeTruthy();
    expect(container.querySelectorAll('a[href^="tel:"]').length).toBe(0);

    // Real source status states visible in directory
    const card1070 = screen.getByTestId('ehr-listing-disaster-management-1070');
    expect(within(card1070).getByText('Conflicting / needs check')).toBeTruthy();

    const cardKiran = screen.getByTestId('ehr-listing-mental-health-kiran');
    expect(within(cardKiran).getByText('Stale — re-check needed')).toBeTruthy();

    const card108 = screen.getByTestId('ehr-listing-medical-ambulance-108');
    expect(within(card108).getByText('Source unavailable')).toBeTruthy();
  });

  it('supports loading, error + retry, error boundary, and empty filter states', () => {
    const loadingView = renderWorkspace({ initialLoading: true });
    expect(screen.getByText('Loading helpline directory')).toBeTruthy();
    loadingView.unmount();

    const errorView = renderWorkspace({ initialError: 'Simulated fetch outage' });
    expect(screen.getByRole('alert').textContent).toContain('Simulated fetch outage');
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
    expect(
      screen.getByRole('heading', { name: 'Public Emergency Helpline Directory' })
    ).toBeTruthy();
    errorView.unmount();

    const boundarySpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boundaryView = renderWorkspace({ forceError: true });
    expect(screen.getByText('Unable to display helpline reporting tool')).toBeTruthy();
    boundaryView.unmount();
    boundarySpy.mockRestore();

    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/Search helpline/i), {
      target: { value: 'zzzz-no-such-helpline' },
    });
    expect(screen.getByText('No matching helplines')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByTestId('ehr-listing-national-emergency-112')).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', () => {
    renderWorkspace();
    const dirTab = screen.getByRole('tab', { name: 'Directory' });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });
    const reportTab = screen.getByRole('tab', { name: 'Report an issue' });
    expect(reportTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(reportTab);

    fireEvent.keyDown(reportTab, { key: 'End' });
    expect(
      screen.getByRole('tab', { name: 'Sources & limits' }).getAttribute('aria-selected')
    ).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Sources & limits' }), { key: 'Home' });
    expect(dirTab.getAttribute('aria-selected')).toBe('true');
  });

  it('keeps public listings unchanged on submit, handles duplicates, and completes reviewer verification with audit diff', () => {
    renderWorkspace();

    const card1070 = screen.getByTestId('ehr-listing-disaster-management-1070');
    fireEvent.click(within(card1070).getByRole('button', { name: 'Report issue' }));

    fireEvent.change(screen.getByLabelText(/What went wrong/i), {
      target: { value: 'wrong_jurisdiction' },
    });
    fireEvent.change(screen.getByLabelText(/State\/UT, district, or area observed/i), {
      target: { value: 'Uttar Pradesh' },
    });
    fireEvent.change(screen.getByLabelText(/What happened/i), {
      target: { value: 'Line reached the state control room instead of NDMA national desk.' },
    });
    fireEvent.change(screen.getByLabelText(/Suggested public helpline number/i), {
      target: { value: '1078' },
    });
    fireEvent.change(screen.getByLabelText(/Official source URL/i), {
      target: { value: 'https://sachet.ndma.gov.in/' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit report for review' }));
    expect(screen.getByText(/public listing remains unchanged until verified/i)).toBeTruthy();

    // Re-submit exact duplicate
    fireEvent.change(screen.getByLabelText(/What happened/i), {
      target: { value: 'Second report for same 1070 jurisdiction routing mismatch.' },
    });
    fireEvent.change(screen.getByLabelText(/Suggested public helpline number/i), {
      target: { value: '1078' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report for review' }));
    expect(screen.getByText(/already awaiting review/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Link as corroborating duplicate' }));
    expect(screen.getByText(/linked as a duplicate/i)).toBeTruthy();

    // Directory must still show 1070 unchanged with 1 pending review
    fireEvent.click(screen.getByRole('tab', { name: 'Directory' }));
    const still1070 = screen.getByTestId('ehr-listing-disaster-management-1070');
    expect(within(still1070).getByText('1070')).toBeTruthy();
    expect(within(still1070).getByText('1 pending review')).toBeTruthy();

    // Resident view hides unverified report notes
    fireEvent.click(screen.getByRole('tab', { name: 'Review queue' }));
    expect(screen.queryByText(/state control room instead of NDMA/i)).toBeNull();

    // Switch to Reviewer role and stage verified correction
    fireEvent.change(screen.getByLabelText(/Active view role/i), {
      target: { value: 'reviewer' },
    });
    const reportCard = screen.getByText(/state control room instead of NDMA/i).closest('li');
    fireEvent.click(within(reportCard).getByRole('button', { name: 'Start review' }));

    fireEvent.change(within(reportCard).getByLabelText(/Reviewer note/i), {
      target: { value: 'Confirmed 1078 is NDMA Control Room on official portal.' },
    });
    fireEvent.change(within(reportCard).getByLabelText(/Official HTTPS source URL/i), {
      target: { value: 'https://ndma.gov.in/helplines' },
    });
    fireEvent.click(within(reportCard).getByRole('button', { name: 'Verify & stage correction' }));
    expect(screen.getByText(/Verified correction staged/i)).toBeTruthy();

    // Directory now displays staged correction 1078
    fireEvent.click(screen.getByRole('tab', { name: 'Directory' }));
    const updated1070 = screen.getByTestId('ehr-listing-disaster-management-1070');
    expect(within(updated1070).getByText('1078')).toBeTruthy();
    expect(within(updated1070).getByText('Verified correction staged')).toBeTruthy();

    // Audit history shows before/after diff with role-only actor labels
    fireEvent.click(screen.getByRole('tab', { name: 'Audit history' }));
    expect(screen.getByText('Before correction')).toBeTruthy();
    expect(screen.getByText('After verified correction')).toBeTruthy();
    expect(screen.getByText('Number: 1070')).toBeTruthy();
    expect(screen.getByText('Number: 1078')).toBeTruthy();
  });

  it('blocks malicious scripts and personal staff details in the UI', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: 'Report an issue' }));

    fireEvent.change(screen.getByLabelText(/State\/UT, district, or area observed/i), {
      target: { value: 'Delhi' },
    });
    fireEvent.change(screen.getByLabelText(/What happened/i), {
      target: { value: '<script>alert(1)</script> broken helpline' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report for review' }));
    expect(screen.getAllByRole('alert').some((el) => el.textContent.includes('Unsafe HTML'))).toBe(
      true
    );

    fireEvent.change(screen.getByLabelText(/What happened/i), {
      target: { value: 'Officer: Rahul Sharma answered and hung up' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report for review' }));
    expect(screen.getAllByRole('alert').some((el) => el.textContent.includes('staff'))).toBe(true);
  });

  it('handles offline mode, clipboard errors, and opt-in local storage controls', () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    renderWorkspace();
    expect(screen.getByText(/Offline or low-connectivity mode/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Copy 112' }));
    expect(screen.getByText(/Clipboard unavailable/i)).toBeTruthy();

    const checkbox = screen.getByRole('checkbox', { name: /Save redacted draft reports/i });
    fireEvent.click(checkbox);
    expect(window.localStorage.getItem('chs_helpline_reports_v1')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear local data' }));
    expect(window.localStorage.getItem('chs_helpline_reports_v1')).toBeNull();

    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });
});

// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import DisabilityCertificateRenewalReadinessPlanner from './DisabilityCertificateRenewalReadinessPlanner.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderPlanner(props = {}) {
  return render(
    <MemoryRouter>
      <DisabilityCertificateRenewalReadinessPlanner asOfDate="2026-12-30" {...props} />
    </MemoryRouter>,
  );
}

describe('DisabilityCertificateRenewalReadinessPlanner UI & accessibility (#7859)', () => {
  it('renders safeguards, single h1, session-only default, and no personal-data collection', () => {
    renderPlanner();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a medical determination/i)).toBeTruthy();
    expect(screen.getByText(/not an official government portal/i)).toBeTruthy();
    expect(screen.getByText(/ON \(no data stored\)/i)).toBeTruthy();
    expect(window.localStorage.length).toBe(0);
  });

  it('supports keyboard navigation across the WAI-ARIA tablist (ArrowRight, ArrowLeft, Home, End)', () => {
    renderPlanner();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(document.activeElement).toBe(tabs[4]);
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[4], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(tabs[3]);
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[3], { key: 'Home' });
    expect(document.activeElement).toBe(tabs[0]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('walks through the primary citizen journey from pathway selection to summary', async () => {
    const user = userEvent.setup();
    renderPlanner();

    // Select personal correction pathway + Karnataka (outdated state reference)
    await user.click(screen.getByLabelText(/Correct personal or profile details/i));
    await user.selectOptions(screen.getByLabelText(/State \/ UT jurisdiction/i), 'IN-KA');
    expect(screen.getAllByText(/Outdated \(>180 days\)/i).length).toBeGreaterThanOrEqual(1);

    // Move to Step 2 via Next step button
    await user.click(screen.getByRole('button', { name: /Next step/i }));
    expect(screen.getByRole('heading', { name: /Required & situational records/i })).toBeTruthy();

    // Search with empty recovery
    const search = screen.getByLabelText(/Search records/i);
    await user.type(search, 'zzznomatch');
    expect(screen.getByText(/No records match your current search or filter/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Clear record filters/i }));

    // Mark a record ready
    const statusSelect = screen.getByLabelText(/Readiness status for Existing disability certificate/i);
    await user.selectOptions(statusSelect, 'ready');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    // Step 3: Appointment prep
    await user.click(screen.getByRole('tab', { name: /3\. Appointment prep/i }));
    await user.click(screen.getByLabelText(/Confirm the designated hospital/i));

    // Step 4: Official channels show Karnataka outdated badge + official URL + last-verified date
    await user.click(screen.getByRole('tab', { name: /4\. Official channels/i }));
    expect(screen.getAllByText(/https:\/\/www\.swavlambancard\.gov\.in\//i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/2026-04-12/)).toBeTruthy();

    // Validate invalid source URL locally
    await user.type(screen.getByLabelText(/Public source URL/i), 'http://insecure.gov.in');
    await user.click(screen.getByRole('button', { name: /Validate source metadata/i }));
    expect(screen.getByText(/Source validation failed/i)).toBeTruthy();

    // Step 5: Summary, privacy redaction, and inline reset confirmation
    await user.click(screen.getByRole('tab', { name: /5\. Summary & safeguards/i }));
    const notesBox = screen.getByLabelText(/Short planning notes/i);
    await user.type(notesBox, 'Ask desk; Aadhaar 1234 5678 9012');
    expect(screen.getByText(/Possible sensitive information detected/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Redact flagged text now/i }));
    expect(notesBox.value).toBe('Ask desk; Aadhaar [REDACTED]');

    // Confirm planner clear via inline accessible confirmation
    await user.click(screen.getByRole('button', { name: /Clear planner/i }));
    const confirmGroup = screen.getByRole('group', { name: /Confirm clearing planner/i });
    await user.click(within(confirmGroup).getByRole('button', { name: /Yes, clear/i }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('handles offline event and failing browser storage gracefully without crashing', async () => {
    const failingStorage = {
      getItem: () => '{bad json',
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const user = userEvent.setup();
    renderPlanner({ initialStorage: failingStorage });

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /5\. Summary & safeguards/i }));
    const toggle = screen.getByLabelText(/Save checklist progress in this browser/i);
    await user.click(toggle);
    expect(screen.getAllByText(/Could not save to browser storage/i).length).toBeGreaterThanOrEqual(1);
    expect(toggle.checked).toBe(false);
  });

  it('handles calendar window prompts and degraded jurisdiction states transparently', async () => {
    const user = userEvent.setup();
    renderPlanner();

    await user.selectOptions(screen.getByLabelText(/State \/ UT jurisdiction/i), 'IN-UP');
    expect(screen.getByText(/will not invent UP camp schedules/i)).toBeTruthy();
    expect(screen.getByText(/\[X\]/)).toBeTruthy();

    const dateInput = screen.getByLabelText(/Optional temporary expiry date/i);
    fireEvent.change(dateInput, { target: { value: '2027-06-01' } });
    expect(screen.getByText(/within 9 months/i)).toBeTruthy();

    fireEvent.change(dateInput, { target: { value: '2026-12-01' } });
    expect(screen.getByText(/passed 29 day\(s\) ago/i)).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import StateVeterinaryCalendar from './StateVeterinaryCalendar.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <StateVeterinaryCalendar workspaceKey={`test-${Math.random().toString(36).slice(2)}`} {...props} />
    </MemoryRouter>,
  );
}

describe('StateVeterinaryCalendar UI, accessibility & workflows (#6450)', () => {
  it('renders a single h1, disclaimers, stale/unavailable warnings, and supports keyboard tab navigation', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(screen.getByText(/It does NOT diagnose animals/i)).toBeTruthy();
    expect(screen.getAllByText(/Source link unavailable/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Stale \/ review overdue/i).length).toBeGreaterThanOrEqual(1);

    const facilitiesTab = screen.getByRole('tab', { name: /Facilities & Schedules/i });
    const calendarTab = screen.getByRole('tab', { name: /Vaccination Calendar/i });
    const checklistTab = screen.getByRole('tab', { name: /Steps, Documents & Checklist/i });

    facilitiesTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(calendarTab);
    expect(calendarTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(checklistTab);
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(facilitiesTab);
    expect(facilitiesTab.getAttribute('aria-selected')).toBe('true');
  });

  it('filters facilities by state, species, and service, handles empty state, and resets', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const facilitiesPanel = screen.getByRole('tabpanel', { name: /Facilities & Schedules/i });
    await user.selectOptions(screen.getByLabelText('State / UT', { selector: '#svc-filter-state' }), 'Delhi');
    await user.selectOptions(screen.getByLabelText('Service type'), 'emergency_24x7');
    expect(within(facilitiesPanel).getByText(/Showing 1 of/i)).toBeTruthy();
    expect(within(facilitiesPanel).getByText(/Zorawar Singh Marg/i)).toBeTruthy();

    await user.type(screen.getByLabelText('Search facilities'), 'impossible-query-999');
    expect(within(facilitiesPanel).getByText(/No matching veterinary facilities found/i)).toBeTruthy();

    await user.click(within(facilitiesPanel).getByRole('button', { name: /Clear all filters/i }));
    expect(within(facilitiesPanel).getByText(/Showing 11 of 11 facilities/i)).toBeTruthy();
  });

  it('handles loading, error with retry, and unavailable source states cleanly', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const stateSelect = screen.getByLabelText('Source availability view');
    await user.selectOptions(stateSelect, 'loading');
    expect(screen.getByText(/Loading veterinary facility directory/i)).toBeTruthy();

    await user.selectOptions(stateSelect, 'error');
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => /Unable to retrieve facility schedule snapshot/i.test(el.textContent))).toBe(true);

    await user.click(screen.getByRole('button', { name: /Retry loading snapshot/i }));
    expect(screen.getByText(/Showing 11 of 11 facilities/i)).toBeTruthy();

    await user.selectOptions(stateSelect, 'unavailable');
    expect(screen.getByText(/Live schedule feed unavailable/i)).toBeTruthy();
  });

  it('filters vaccination calendar entries and toggles local reminders', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /Vaccination Calendar/i }));
    const panel = screen.getByRole('tabpanel', { name: /Vaccination Calendar/i });

    await user.selectOptions(within(panel).getByLabelText('Animal species'), 'pigs');
    expect(within(panel).getByText(/Classical Swine Fever \(CSF\)/i)).toBeTruthy();
    expect(within(panel).queryByText(/Bovine Brucellosis/i)).toBeNull();

    const saveButtons = within(panel).getAllByRole('button', { name: /Save reminder locally/i });
    await user.click(saveButtons[0]);
    expect(saveButtons[0].getAttribute('aria-pressed')).toBe('true');
    expect(within(panel).getByText(/1 saved/i)).toBeTruthy();
  });

  it('keeps official emergency channels separate from broadcaster reports and historical archives', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /Emergency Contacts/i }));
    const panel = screen.getByRole('tabpanel', { name: /Emergency Contacts/i });
    expect(within(panel).getAllByText(/Public Broadcaster Report/i).length).toBeGreaterThanOrEqual(1);
    expect(within(panel).getByText(/Historical Government Archive/i)).toBeTruthy();
    expect(within(panel).getByText(/cannot dispatch rescue teams/i)).toBeTruthy();
  });

  it('validates inaccuracy/accessibility report form, redacts synthetic PII, saves and deletes draft', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /Report Inaccuracy \/ Access Barrier/i }));
    const panel = screen.getByRole('tabpanel', { name: /Report Inaccuracy \/ Access Barrier/i });

    await user.click(within(panel).getByRole('button', { name: /Save local report draft/i }));
    expect(within(panel).getByText(/at least 15 characters/i)).toBeTruthy();
    expect(within(panel).getByLabelText(/What was inaccurate/i).getAttribute('aria-invalid')).toBe(
      'true',
    );

    await user.selectOptions(within(panel).getByLabelText('Issue type'), 'digital_accessibility');
    await user.selectOptions(
      within(panel).getByLabelText(/Accessibility barrier/i),
      'scanned_pdf_untagged',
    );
    await user.type(
      within(panel).getByLabelText(/What was inaccurate/i),
      'PDF schedule unreadable on phone, ping 9876543210 or abc@example.test',
    );
    await user.type(
      within(panel).getByLabelText(/Optional circular\/reference code/i),
      'AHD/RPT/2026-8841',
    );

    expect(within(panel).getByText(/Sensitive pattern detected/i)).toBeTruthy();
    await user.click(within(panel).getByRole('button', { name: /Save local report draft/i }));

    expect(within(panel).getByText(/Saved Local Report Drafts \(1\)/i)).toBeTruthy();
    expect(within(panel).getByText(/Local Draft \(Not Submitted\)/i)).toBeTruthy();
    expect(within(panel).getByText(/AHD\/\*\*\*\/\*\*\*841/i)).toBeTruthy();
    expect(within(panel).queryByText(/9876543210/)).toBeNull();
    expect(within(panel).queryByText(/abc@example.test/)).toBeNull();

    await user.click(within(panel).getByRole('button', { name: /Delete draft/i }));
    expect(within(panel).getByText(/Saved Local Report Drafts \(0\)/i)).toBeTruthy();
  });

  it('tracks checklist progress, masks reference entries, and clears local data', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /Steps, Documents & Checklist/i }));
    const panel = screen.getByRole('tabpanel', { name: /Steps, Documents & Checklist/i });

    const checkboxes = within(panel).getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    expect(within(panel).getByRole('progressbar').getAttribute('aria-valuenow')).toBe('13');

    await user.type(within(panel).getByLabelText(/Reference code/i), 'VET/2026/55443');
    await user.type(within(panel).getByLabelText(/Office or facility name/i), 'District Vet Desk');
    await user.click(within(panel).getByRole('button', { name: /Add masked reference/i }));

    expect(within(panel).getByText('VET/***/***443')).toBeTruthy();
    expect(within(panel).queryByText('VET/2026/55443')).toBeNull();

    await user.click(within(panel).getByRole('button', { name: /Clear all local data/i }));
    expect(within(panel).getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
    expect(within(panel).queryByText('VET/***/***443')).toBeNull();
  });

  it('falls back safely to in-memory storage when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });

    renderWorkspace();
    expect(screen.getByText(/In-memory session fallback/i)).toBeTruthy();
  });
});

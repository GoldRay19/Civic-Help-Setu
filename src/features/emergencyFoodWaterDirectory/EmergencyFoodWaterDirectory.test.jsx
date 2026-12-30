// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyFoodWaterDirectory from './EmergencyFoodWaterDirectory.jsx';
import { clearLocalReports } from './storage.js';

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyFoodWaterDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyFoodWaterDirectory', () => {
  beforeEach(() => {
    clearLocalReports();
    window.HTMLElement.prototype.scrollIntoView = () => {};
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, stale/conflict/unavailable notices, timing history, and segregated queue count', () => {
    renderDirectory();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Stale-data notice:/i)).toBeTruthy();
    const dirPanel = screen.getByRole('tabpanel', { name: /Directory & Downloads/i });
    expect(within(dirPanel).getByText(/Official notice conflict:/i)).toBeTruthy();
    expect(within(dirPanel).getAllByText(/Source unavailable:/i).length).toBeGreaterThanOrEqual(1);
    expect(within(dirPanel).getAllByText(/Timing change history/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('tab', { name: /Review Queue \(3\)/i })).toBeTruthy();
    expect(
      within(dirPanel).getAllByText(/Unverified submissions do not change this card's confirmed status/i).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('filters by service type, changed timings, and renders empty state with clear action', () => {
    renderDirectory();
    const dirPanel = screen.getByRole('tabpanel', { name: /Directory & Downloads/i });
    fireEvent.click(within(dirPanel).getByLabelText(/Changed timings only/i));
    expect(within(dirPanel).getByText(/Showing/i).textContent).toContain('4');

    fireEvent.change(within(dirPanel).getByLabelText(/Service type/i), {
      target: { value: 'drinking_water' },
    });
    expect(within(dirPanel).getByText(/Showing/i).textContent).toContain('2');

    fireEvent.change(within(dirPanel).getByLabelText(/Search food & water points/i), {
      target: { value: 'no-such-distribution-point-xyz' },
    });
    expect(within(dirPanel).getByText(/No distribution points match your filters/i)).toBeTruthy();

    fireEvent.click(within(dirPanel).getAllByRole('button', { name: /Clear all filters/i })[0]);
    expect(
      within(dirPanel).getByRole('heading', { name: /Ward 4 School Courtyard Food Distribution Point/i }),
    ).toBeTruthy();
  });

  it('handles loading, feed error retry, and unavailable-source preview states', () => {
    renderDirectory();
    const dirPanel = screen.getByRole('tabpanel', { name: /Directory & Downloads/i });

    fireEvent.click(within(dirPanel).getByRole('button', { name: /Preview loading/i }));
    expect(within(dirPanel).getByText(/Refreshing distribution directory/i)).toBeTruthy();

    fireEvent.click(within(dirPanel).getByRole('button', { name: /Preview feed error/i }));
    const alertEl = within(dirPanel).getByRole('alert');
    expect(alertEl.textContent).toContain('Upstream distribution status feed unavailable');
    expect(within(alertEl).getByRole('link', { name: /SACHET Alerts/i })).toBeTruthy();

    fireEvent.click(within(dirPanel).getByRole('button', { name: /Retry loading directory/i }));
    expect(
      within(dirPanel).getByRole('heading', { name: /Ward 4 School Courtyard Food Distribution Point/i }),
    ).toBeTruthy();

    fireEvent.click(within(dirPanel).getByRole('button', { name: /Preview unavailable source/i }));
    expect(within(dirPanel).getByText(/Official Source Temporarily Unavailable/i)).toBeTruthy();

    fireEvent.click(within(dirPanel).getByRole('button', { name: /Return to directory snapshot/i }));
    expect(
      within(dirPanel).getByRole('heading', { name: /Ward 4 School Courtyard Food Distribution Point/i }),
    ).toBeTruthy();
  });

  it('supports low-bandwidth download feedback and keyboard tab navigation', () => {
    renderDirectory();
    const dirPanel = screen.getByRole('tabpanel', { name: /Directory & Downloads/i });
    fireEvent.click(within(dirPanel).getByRole('button', { name: /Download \.txt \(smallest\)/i }));
    expect(within(dirPanel).getByText(/unverified reports excluded from confirmed list|Generated TXT preview/i)).toBeTruthy();

    const dirTab = screen.getByRole('tab', { name: /Directory & Downloads/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Review Queue/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Review Queue/i }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Official Sources/i }).getAttribute('aria-selected')).toBe('true');
    const sourcesPanel = screen.getByRole('tabpanel', { name: /Official Sources/i });
    expect(within(sourcesPanel).getByText(/Archived Emergency Dry-Ration SOP Reference/i)).toBeTruthy();
  });

  it('validates review-queue report submission, redacts PII, keeps confirmed count unchanged, and allows triage/delete', () => {
    renderDirectory();
    const initialConfirmedStat = screen
      .getByText(/Confirmed active \(official\)/i)
      .previousElementSibling.textContent;

    fireEvent.click(screen.getByRole('tab', { name: /Review Queue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add redacted report to review queue/i }));
    expect(screen.getByText(/Describe what you observed in at least 12 characters/i)).toBeTruthy();
    expect(screen.getByLabelText(/What did you observe/i).getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(screen.getByLabelText(/Issue observed/i), {
      target: { value: 'timing_changed' },
    });
    fireEvent.change(screen.getByLabelText(/Observed service window/i), {
      target: { value: '09:00–12:00' },
    });
    fireEvent.change(screen.getByLabelText(/Local notice \/ memo reference/i), {
      target: { value: 'EFW-2026-4455' },
    });
    expect(screen.getByText(/••••4455/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What did you observe/i), {
      target: { value: 'Board updated; contact 9876543210 removed from public gate.' },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I confirm this report contains no personal names/i));
    fireEvent.click(screen.getByRole('button', { name: /Add redacted report to review queue/i }));

    expect(screen.getByRole('tab', { name: /Review Queue \(4\)/i })).toBeTruthy();
    const afterConfirmedStat = screen
      .getByText(/Confirmed active \(official\)/i)
      .previousElementSibling.textContent;
    expect(afterConfirmedStat).toBe(initialConfirmedStat);

    fireEvent.click(screen.getByRole('button', { name: /Flag for official check/i }));
    expect(screen.getByText(/Updated local triage status/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete report/i }));
    expect(screen.getByRole('tab', { name: /Review Queue \(3\)/i })).toBeTruthy();
  });
});

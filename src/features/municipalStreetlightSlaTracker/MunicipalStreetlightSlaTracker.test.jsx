// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MunicipalStreetlightSlaTracker from './MunicipalStreetlightSlaTracker.jsx';
import { clearTrackerState, STORAGE_KEY } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearTrackerState();
});

afterEach(() => {
  cleanup();
});

function renderPage(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalStreetlightSlaTracker {...props} />
    </MemoryRouter>
  );
}

describe('MunicipalStreetlightSlaTracker interactive flows & accessibility', () => {
  it('supports switching jurisdictions, departments, hazard triage, and keeps non-substitution warnings visible', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getAllByRole('heading', { level: 1 }).length).toBe(1);
    expect(
      screen.getByText(/Independent Civic Guide — No Live Government Integration/i)
    ).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText(/State \/ Municipality Profile/i),
      'other_state_ut'
    );
    expect(
      screen.getByText(/no other city’s SLA or complaint form is substituted/i)
    ).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText(/Failure \/ Hazard Type/i),
      'electrical_hazard'
    );
    const hazardAlert = screen.getByRole('alert');
    expect(hazardAlert.textContent).toContain('[URGENT SAFETY]');
    expect(hazardAlert.textContent).toContain('112');
  });

  it('supports keyboard navigation across tablist (ArrowRight, ArrowLeft, Home, End)', async () => {
    const user = userEvent.setup();
    renderPage();

    const firstTab = screen.getByRole('tab', { name: /1\. Authority & Steps/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const secondTab = screen.getByRole('tab', { name: /2\. Prepare Report/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    const lastTab = screen.getByRole('tab', { name: /6\. Escalation & Glossary/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{ArrowLeft}');
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates report builder inputs, masks acknowledgement/PII, and adds draft to tracker', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: /2\. Prepare Report/i }));
    await user.click(screen.getByRole('button', { name: /Add Privacy-Safe Local Draft/i }));
    expect(screen.getByText(/Enter a ward, zone, or Panchayat name/i)).toBeTruthy();
    expect(screen.getByText(/Enter a public street, road, or corridor name/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Ward \/ Zone \/ Panchayat/i), 'Ward 19');
    await user.type(screen.getByLabelText(/Public Street \/ Corridor Name/i), 'River Bank Road');
    await user.type(screen.getByLabelText(/Public Pole \/ Feeder/i), 'w19 p07');
    await user.type(screen.getByLabelText(/Official Acknowledgement/i), 'NMC-2026-8841Q');
    await user.type(
      screen.getByLabelText(/Objective Observation Note/i),
      'Dark near stop; phone 9876543210'
    );

    expect(screen.getByText('[MASKED_ACK:***41Q]')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Add Privacy-Safe Local Draft/i }));

    expect(screen.getByText(/Privacy Masking Applied/i)).toBeTruthy();
    expect(screen.getByText(/Nothing was submitted to any government portal/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /3\. SLA & Closure Tracker/i }));
    expect(screen.getByText(/River Bank Road — Ward 19/i)).toBeTruthy();
    expect(screen.getByText(/\[MASKED_ACK:\*\*\*41Q\]/)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('displays stale, missing-date, conflicting, and unavailable sources and suppresses unavailable links', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: /5\. Official Sources/i }));
    expect(screen.getAllByText('[STALE]').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('[MISSING-DATE]').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('[CONFLICT]').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('[UNAVAILABLE]').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/Link suppressed while unavailable/i)
    ).toBeTruthy();

    const search = screen.getByLabelText(/Search Sources/i);
    await user.type(search, 'zzznomatchsource');
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Show All Sources/i }));
    expect(
      screen.getAllByText(/Ministry of Housing and Urban Affairs/i).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('gates localStorage behind explicit opt-in consent and purges saved data on withdrawal', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const consent = screen.getByRole('checkbox', {
      name: /Save privacy-scrubbed drafts locally/i,
    });
    await user.click(consent);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(consent);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('surfaces repeat-outage and premature-closure clusters cleanly', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: /4\. Repeat Outages/i }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText(/DEMO-W14-P08/i)).toBeTruthy();
    expect(within(panel).getByText('[PREMATURE CLOSURE]')).toBeTruthy();
    expect(within(panel).getByText('[REPEAT OUTAGE]')).toBeTruthy();
    expect(within(panel).getByText('[DARK STRETCH]')).toBeTruthy();
  });

  it('renders loading, empty, and error views and recovers cleanly', async () => {
    const user = userEvent.setup();
    renderPage({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to display tracker data/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});

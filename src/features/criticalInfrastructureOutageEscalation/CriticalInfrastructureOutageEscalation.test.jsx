// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CriticalInfrastructureOutageEscalation from './CriticalInfrastructureOutageEscalation.jsx';
import { clearOutageReports } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <CriticalInfrastructureOutageEscalation {...props} />
    </MemoryRouter>,
  );
}

describe('CriticalInfrastructureOutageEscalation UI', () => {
  beforeEach(() => {
    clearOutageReports();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders emergency notice, non-submission disclaimer, single h1, and switches tabs with keyboard arrows', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/112 in India/i)).toBeTruthy();
    expect(screen.getByText(/does not submit reports to government authorities/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /Route & Escalation Planner/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const trackerTab = screen.getByRole('tab', { name: /Evidence & Reference Tracker/i });
    expect(document.activeElement).toBe(trackerTab);
    expect(trackerTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Glossary & Limits/i }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('routes cross-agency outages and flags incomplete jurisdiction records safely', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const subCauseSelect = screen.getByLabelText(/Failure \/ outage cause/i);
    await user.selectOptions(subCauseSelect, 'feeder_or_grid_outage');
    expect(screen.getByText(/Cross-agency handoff required/i)).toBeTruthy();
    expect(screen.getByText(/Supporting \/ Escalation Authorities \(2\)/i)).toBeTruthy();

    const jurisdictionSelect = screen.getByLabelText(/Jurisdiction record/i);
    await user.selectOptions(jurisdictionSelect, 'incomplete-jurisdiction-demo');
    expect(screen.getByText(/Incomplete jurisdiction — fallback routing/i)).toBeTruthy();
    expect(screen.getByText(/No local office contact or repair deadline is fabricated here/i)).toBeTruthy();
  });

  it('supports loading, stale-data, unavailable-source, error, retry, and empty coverage filter states', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Loading state' }));
    expect(screen.getByText(/Loading outage routing reference/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Stale-data preview' }));
    expect(screen.getByText(/Stale data warning:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Unavailable source' }));
    expect(screen.getByText(/Unavailable source detected:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Error state' }));
    expect(screen.getByText(/Unable to load live outage routing reference/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText(/Plan Authority Routing & Escalation/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /Jurisdiction Coverage/i }));
    await user.type(screen.getByLabelText(/Search jurisdictions/i), 'zzzz-no-match');
    expect(screen.getByText(/No jurisdiction records match your filter/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText(/Odisha \/ Balasore/i)).toBeTruthy();
  });

  it('shows official source URL, jurisdiction, and last-verified date in the Official Sources tab', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /Official Sources/i }));
    const table = screen.getByRole('table');
    expect(within(table).getByText('https://pgportal.gov.in/')).toBeTruthy();
    expect(within(table).getAllByText('https://powermin.gov.in/').length).toBeGreaterThanOrEqual(1);
    expect(within(table).getAllByText('2026-12-30').length).toBeGreaterThanOrEqual(5);
    expect(within(table).getByText(/Source unavailable/i)).toBeTruthy();
    expect(within(table).getByText(/Stale \(/i)).toBeTruthy();
  });

  it('validates drafts, redacts PII, detects duplicate reports, allows linking, and clears local logs', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /Evidence & Reference Tracker/i }));
    expect(screen.getByText(/No local outage reports logged yet/i)).toBeTruthy();

    // Validation check before filling fields
    await user.click(screen.getByRole('button', { name: /Save local tracking packet/i }));
    expect(screen.getByText(/Enter a brief generic location or landmark/i)).toBeTruthy();

    // Complete required evidence check + valid redacted draft
    const firstEvidence = screen.getByLabelText(/Generic route segment or landmark/i);
    await user.click(firstEvidence);
    await user.type(screen.getByLabelText(/Generic location or landmark/i), 'Ward 4 Evacuation Road');
    await user.type(screen.getByLabelText(/Official portal reference code/i), 'DISCOM-884821');
    expect(screen.getByText('••••4821')).toBeTruthy();
    await user.type(
      screen.getByLabelText(/Brief outage impact summary/i),
      'Street lights off 24h; call 9876543210 for info',
    );
    expect(screen.getByText(/Auto-redacted preview:/i)).toBeTruthy();
    await user.click(screen.getByLabelText(/I confirm this local draft omits personal names/i));
    await user.click(screen.getByRole('button', { name: /Save local tracking packet/i }));

    expect(screen.getByText(/Saved Local Reference Log \(1\)/i)).toBeTruthy();
    const savedSection = screen.getByText(/Saved Local Reference Log \(1\)/i).closest('.cioe-saved-drafts');
    expect(within(savedSection).queryByText(/9876543210/)).toBeNull();
    expect(within(savedSection).getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
    expect(screen.getByText(/NOT SUBMITTED TO ANY AUTHORITY/i)).toBeTruthy();

    // Duplicate detection warning on matching category + jurisdiction + location
    expect(screen.getByText(/Possible duplicate report detected/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Link to this report/i }));
    expect(screen.getByText(/Linked follow-up ID:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Clear all local reports/i }));
    expect(screen.getByText(/No local outage reports logged yet/i)).toBeTruthy();
  });
});

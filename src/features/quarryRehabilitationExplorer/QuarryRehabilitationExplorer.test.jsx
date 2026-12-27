// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import QuarryRehabilitationExplorer from './QuarryRehabilitationExplorer.jsx';

function renderExplorer(props = {}) {
  return render(
    <MemoryRouter>
      <QuarryRehabilitationExplorer {...props} />
    </MemoryRouter>
  );
}

describe('QuarryRehabilitationExplorer integration flows (#6224)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('completes main discovery journey: filter, inspect milestones, monitoring gaps, history, glossary & redacted note', async () => {
    const user = userEvent.setup();
    renderExplorer();

    // Filter by district and mineral category
    await user.selectOptions(screen.getByLabelText(/^District$/i), 'Raigad (Demo)');
    expect(
      screen.getByText(
        (_, el) => el?.tagName === 'P' && /Showing 2 of 4 indexed quarry records/i.test(el.textContent || '')
      )
    ).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/^Mineral category$/i), 'Basalt / Aggregate');
    expect(screen.getByText(/Sahyadri Ridge Basalt Cluster/i)).toBeTruthy();

    // Bookmark permit reference
    const saveBtn = screen.getByRole('button', { name: /Save ref/i });
    await user.click(saveBtn);
    expect(screen.getByRole('button', { name: /Saved/i })).toBeTruthy();

    // Open Selected Plan & Monitoring view
    await user.click(screen.getByRole('button', { name: /View plan & monitoring/i }));
    expect(
      screen.getByRole('heading', { name: /Categorized Restoration Milestones/i })
    ).toBeTruthy();

    // Verify planned vs verified separation & sensitive field scrubbing
    const detailPanel = screen.getByRole('tabpanel', { name: /Selected Plan & Monitoring/i });
    expect(within(detailPanel).getAllByRole('table')).toHaveLength(2);
    expect(within(detailPanel).getByText('DEMO/VCR/2025-118')).toBeTruthy();
    expect(within(detailPanel).getAllByText(/2026-12-31/).length).toBeGreaterThanOrEqual(1);
    expect(detailPanel.textContent).not.toContain('9988#INTERNAL');
    expect(detailPanel.textContent).not.toContain('18.520412');

    // Verify missing monitoring period flag uses neutral wording
    expect(within(detailPanel).getByText(/Missing monitoring periods flagged/i)).toBeTruthy();
    expect(within(detailPanel).getByText(/do NOT conclude non-compliance/i)).toBeTruthy();

    // Verify phased closure, multiple agencies, superseded docs & change history
    expect(within(detailPanel).getByText(/Phase 1 — Northern Bench Sector/i)).toBeTruthy();
    expect(within(detailPanel).getByText(/Responsible Agencies \(3\)/i)).toBeTruthy();
    expect(within(detailPanel).getByText(/v2.0 → v2.1/)).toBeTruthy();

    // Verify complaint channels and citation
    expect(
      within(detailPanel).getByText(/State Mining Public Grievance Portal \(Template\)/i)
    ).toBeTruthy();
    expect(within(detailPanel).getByText(/Source Citation/i)).toBeTruthy();

    // Save preparation note containing sensitive values and verify redaction
    const noteBox = within(detailPanel).getByLabelText(
      /Local inspection-request preparation note/i
    );
    await user.type(noteBox, 'Ask about 2026-Q2 drainage; email citizen@example.com gate pin: 7788');
    await user.click(within(detailPanel).getByRole('button', { name: /Save redacted note locally/i }));
    expect(noteBox.value).not.toContain('citizen@example.com');
    expect(noteBox.value).not.toContain('7788');
    expect(noteBox.value).toContain('[REDACTED_EMAIL]');

    // Switch to Glossary via keyboard navigation
    const detailTab = screen.getByRole('tab', { name: /Selected Plan & Monitoring/i });
    detailTab.focus();
    await user.keyboard('{ArrowRight}');
    const glossaryTab = screen.getByRole('tab', { name: /Plain-Language Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');

    await user.type(screen.getByLabelText(/Filter terminology/i), 'garland');
    expect(screen.getByText('Garland Drain')).toBeTruthy();
  });

  it('handles amended/superseded, stale-data, conflicting-dates, and unavailable-source records', async () => {
    const user = userEvent.setup();
    renderExplorer();

    // Inspect stale + conflicting record (qr-002)
    await user.selectOptions(screen.getByLabelText(/Data attention flag/i), 'stale_or_conflict');
    const qr002Card = screen.getByRole('article', {
      name: /Vindhya Plateau Limestone Block L-7/i,
    });
    await user.click(within(qr002Card).getByRole('button', { name: /View plan & monitoring/i }));

    expect(screen.getByText(/Stale-data warning:/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting dates detected:/i)).toBeTruthy();
    expect(screen.getAllByText(/Superseded/i).length).toBeGreaterThanOrEqual(1);

    // Switch to unavailable source record (qr-003)
    await user.selectOptions(screen.getByLabelText(/Switch selected quarry record/i), 'qr-003');
    expect(screen.getByText(/Source temporarily unavailable:/i)).toBeTruthy();
    expect(screen.getByText(/HTTP 503/i)).toBeTruthy();
  });

  it('handles loading, failed source retrieval with retry recovery, unavailable mode, and empty filters', async () => {
    const user = userEvent.setup();
    renderExplorer({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading published closure records/i)).toBeTruthy();

    // Switch to error state and recover
    await user.selectOptions(screen.getByLabelText(/Preview data retrieval state/i), 'error');
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Unable to retrieve quarry closure records/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Retry loading snapshot/i }));
    expect(screen.getByText(/Sahyadri Ridge Basalt Cluster/i)).toBeTruthy();

    // Preview global unavailable banner
    await user.selectOptions(screen.getByLabelText(/Preview data retrieval state/i), 'unavailable');
    expect(screen.getByText(/Upstream official source temporarily unavailable/i)).toBeTruthy();

    // Trigger empty search state and reset
    await user.type(screen.getByLabelText(/Search permit, site, authority, or district/i), 'NO-SUCH-PERMIT');
    expect(screen.getByText(/No quarry records match your filters/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset all filters/i }));
    expect(
      screen.getByText(
        (_, el) => el?.tagName === 'P' && /Showing 4 of 4 indexed quarry records/i.test(el.textContent || '')
      )
    ).toBeTruthy();
  });
});

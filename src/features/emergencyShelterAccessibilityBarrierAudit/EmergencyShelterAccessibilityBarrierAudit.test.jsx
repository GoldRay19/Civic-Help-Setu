// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyShelterAccessibilityBarrierAudit from './EmergencyShelterAccessibilityBarrierAudit.jsx';
import { clearLocalReports } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyShelterAccessibilityBarrierAudit {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyShelterAccessibilityBarrierAudit', () => {
  beforeEach(() => {
    clearLocalReports();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders heading, disclaimer, separate official vs unverified panels, duplicates, contradictions, stale and unavailable badges', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/never certifies any shelter as accessible from a single self-report/i)).toBeTruthy();
    expect(screen.getByText(/Confirmed official records \(1\)/i)).toBeTruthy();
    expect(screen.getByText(/Unverified reports \(4\)/i)).toBeTruthy();
    expect(screen.getByText(/Contradictory reports flagged:/i)).toBeTruthy();
    expect(screen.getByText(/Duplicate cluster collapsed:/i)).toBeTruthy();
    expect(screen.getByText(/Stale linked source:/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable upstream source:/i)).toBeTruthy();
  });

  it('filters shelters, displays empty state, and resets filters', () => {
    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/Verification state/i), {
      target: { value: 'contradictory' },
    });
    expect(screen.getByText(/Showing/i).textContent).toContain('1');
    expect(screen.getByText(/Ward 4 Multipurpose Cyclone Shelter/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search shelters/i), {
      target: { value: 'no-matching-shelter-xyz' },
    });
    expect(screen.getByText(/No shelters match your filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByText(/Showing/i).textContent).toContain('4');
  });

  it('supports loading, error retry, and unavailable-source fallback states', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Loading shelter barrier audit records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview error/i }));
    const errAlert = screen.getByRole('alert');
    expect(errAlert.textContent).toContain('FEED_UNAVAILABLE');
    expect(within(errAlert).getByRole('link', { name: /SACHET/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading audit view/i }));
    expect(screen.getByText(/Ward 4 Multipurpose Cyclone Shelter/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    const unavailAlert = screen.getByRole('alert');
    expect(unavailAlert.textContent).toContain('Source unavailable');
    expect(within(unavailAlert).getByRole('link', { name: /CPGRAMS/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Restore audit view/i }));
    expect(screen.getByText(/Ward 4 Multipurpose Cyclone Shelter/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation and renders official sources with URL, jurisdiction, and last-verified date', () => {
    renderWorkspace();
    const overviewTab = screen.getByRole('tab', { name: /Audit Overview & Status/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Document Barrier/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Document Barrier/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Privacy & Glossary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: /Escalation & Sources/i }));
    expect(screen.getByText(/Official sources, jurisdictions & last-verified dates/i)).toBeTruthy();
    expect(screen.getAllByText(/https:\/\/ndma\.gov\.in\//i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/2026-03-15/)).toBeTruthy();
    expect(screen.getByText(/Unavailable \(use fallback\)/i)).toBeTruthy();
  });

  it('validates form, redacts PII & GPS live, detects duplicate/contradiction, saves locally, and updates follow-up tracker', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Document Barrier/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted audit packet/i }));
    expect(
      screen.getByText(/Describe the barrier or observation in at least 15 plain-language characters/i),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(/Barrier observation summary/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Approximate public area/i), {
      target: { value: 'West entrance ramp side 20.49123, 86.92341' },
    });
    expect(screen.getByText(/Location coarsened:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Barrier observation summary/i), {
      target: {
        value: 'West entrance ramp edge is cracked and blocked by sandbags; phone 9876543210.',
      },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();
    expect(screen.getByText(/Possible duplicate detected:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Observation type/i), {
      target: { value: 'no_barrier_observed' },
    });
    expect(screen.getByText(/Contradictory report detected:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/External portal ref/i), {
      target: { value: 'PG-2026-8899' },
    });
    expect(screen.getByText(/••••8899/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I confirm this draft contains no resident names/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted audit packet/i }));

    expect(screen.getByRole('heading', { name: /Latest prepared packet.*NOT SUBMITTED/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Follow-Up Tracker/i }));
    expect(screen.getByText(/Saved local reports \(1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Log follow-up update/i }));
    fireEvent.change(screen.getByLabelText(/Redacted follow-up note/i), {
      target: { value: 'Escalated to DDMA desk without personal data.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save follow-up update/i }));
    expect(screen.getByText(/Follow-up history \(1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete record/i }));
    expect(screen.getByText(/No local follow-up records yet/i)).toBeTruthy();
  });
});

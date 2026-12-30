// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SchoolEmergencyReunificationGuide from './SchoolEmergencyReunificationGuide.jsx';
import { clearChecklistState, clearReviewDrafts, loadReviewDrafts } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <SchoolEmergencyReunificationGuide {...props} />
    </MemoryRouter>,
  );
}

describe('SchoolEmergencyReunificationGuide', () => {
  beforeEach(() => {
    clearReviewDrafts();
    clearChecklistState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders heading, privacy safeguard (no student lookup), conflicts, stale contacts, and unavailable source notices', () => {
    renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a public student lookup/i)).toBeTruthy();
    expect(screen.queryByLabelText(/child name/i)).toBeNull();
    expect(screen.queryByLabelText(/student id/i)).toBeNull();
    expect(screen.queryByLabelText(/guardian phone/i)).toBeNull();

    expect(screen.getAllByText(/Procedure conflict detected:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Stale contact channel:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Unavailable source:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('distinguishes general preparation from live incident mode', () => {
    renderGuide();
    expect(screen.getByText(/General preparation \(before an emergency\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Live incident mode/i }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Active emergency reminder');
    expect(within(alert).getByRole('link', { name: /SACHET Official Alerts/i })).toBeTruthy();
    expect(within(alert).getByRole('link', { name: /112 Emergency Response/i })).toBeTruthy();
  });

  it('filters conflicts and stale contacts, shows empty state with reset, and previews loading/error states', () => {
    renderGuide();
    fireEvent.click(screen.getByLabelText(/Conflicts only/i));
    expect(screen.getByText(/Showing/i).textContent).toContain('2');

    fireEvent.click(screen.getByLabelText(/Conflicts only/i));
    fireEvent.click(screen.getByLabelText(/Stale contacts \(>60 days\) only/i));
    expect(screen.getByText(/Sample Hill-Zone Upper Primary School/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search procedures/i), {
      target: { value: 'zzzz-unlisted-school' },
    });
    expect(screen.getByText(/No reunification procedures match your filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(
      screen.getByRole('heading', { name: /Balasore District — Coastal Emergency/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing reunification procedure records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview source error/i }));
    const errorAlert = screen.getByRole('alert');
    expect(errorAlert.textContent).toContain('Education-authority procedure feed unavailable');
    expect(within(errorAlert).getByRole('link', { name: /SACHET/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(
      screen.getByRole('heading', { name: /Balasore District — Coastal Emergency/i }),
    ).toBeTruthy();
  });

  it('supports keyboard tab navigation, printable checklists, and official sources table', () => {
    renderGuide();
    const procTab = screen.getByRole('tab', { name: /Procedures & Filters/i });
    procTab.focus();
    fireEvent.keyDown(procTab, { key: 'ArrowRight' });

    const checklistTab = screen.getByRole('tab', { name: /Printable Checklists/i });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');

    const firstCheck = screen.getByLabelText(/Confirm how the school sends emergency alerts/i);
    fireEvent.click(firstCheck);
    expect(screen.getByText('1/6 checked')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    const sourcesPanel = screen.getByRole('tabpanel', { name: /Official Sources/i });
    expect(within(sourcesPanel).getByText(/Archived School Evacuation Circular Reference/i)).toBeTruthy();
    expect(within(sourcesPanel).getAllByText(/^Unavailable$/i).length).toBeGreaterThanOrEqual(1);
  });

  it('validates education-authority source review workflow, redacts personal data live, saves locally, and deletes draft', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /Source Review Workflow/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local review draft/i }));
    expect(
      screen.getByText(/Choose your review role before generating a local review packet/i),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(/Review summary/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Reviewer role/i), {
      target: { value: 'district_education_officer' },
    });
    fireEvent.change(screen.getByLabelText(/Review finding/i), {
      target: { value: 'school_district_conflict' },
    });
    fireEvent.change(screen.getByLabelText(/Official circular \/ memo reference/i), {
      target: { value: 'DEO-2026-4411' },
    });
    expect(screen.getByText(/••••4411/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Review summary/i), {
      target: {
        value: 'Conflict found; student ID: STU-99881 and guardian phone 9876543210 omitted.',
      },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Recommended education-authority update/i), {
      target: {
        value: 'Issue unified circular aligning school gate rules with Balasore DEOC plan.',
      },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this review contains no child names/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local review draft/i }));

    expect(
      screen.getByRole('heading', { name: /Latest prepared review draft \(NOT SUBMITTED\)/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Saved local review drafts \(1\)/i)).toBeTruthy();
    const packetCard = screen.getByLabelText(/Latest local review packet/i);
    expect(within(packetCard).queryByText(/STU-99881/)).toBeNull();
    expect(within(packetCard).queryByText(/9876543210/)).toBeNull();
    const stored = loadReviewDrafts();
    expect(stored).toHaveLength(1);
    expect(stored[0].summary).not.toContain('STU-99881');
    expect(stored[0].summary).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Delete draft/i }));
    expect(screen.getByText(/Saved local review drafts \(0\)/i)).toBeTruthy();
  });
});

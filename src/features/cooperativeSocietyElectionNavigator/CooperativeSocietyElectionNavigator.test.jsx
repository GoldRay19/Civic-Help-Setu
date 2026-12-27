// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CooperativeSocietyElectionNavigator from './CooperativeSocietyElectionNavigator.jsx';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <CooperativeSocietyElectionNavigator storageKey="test_suite" {...props} />
    </MemoryRouter>,
  );
}

describe('CooperativeSocietyElectionNavigator integration (#6220)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('completes main journey: overlap alert, separate draft/final dates, officer change, checklist persistence & print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { container, unmount } = renderWorkspace();

    // Never renders file upload inputs
    expect(container.querySelector('input[type="file"]')).toBeNull();

    // Overlapping society name alert is visible
    expect(screen.getAllByText(/Overlapping society name alert/i).length).toBeGreaterThanOrEqual(2);

    // Separate Draft and Final voter list dates
    expect(screen.getAllByText(/Draft \(Provisional\) Voter List Date/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Final Voter List Date/i).length).toBeGreaterThan(0);

    // Election Officer change alert visible
    expect(screen.getAllByText(/Officer change detected/i).length).toBeGreaterThanOrEqual(1);

    // Unreadable / missing attachment & stale / unavailable warnings are surfaced
    expect(screen.getAllByText(/Unreadable \/ low-resolution scan/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Missing voter list attachment/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Stale data warning/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Upstream source unavailable/i).length).toBeGreaterThan(0);

    // Jump from Maharashtra Sunrise notice into checklist tab
    const puneCard = screen
      .getByRole('heading', { level: 3, name: 'Sunrise Cooperative Housing Society Ltd.' })
      .closest('article');
    fireEvent.click(within(puneCard).getByRole('button', { name: /Prepare correction checklist/i }));

    // Toggle inaccurate entry mode, check first box, enter note containing PII
    fireEvent.click(screen.getByRole('button', { name: /Inaccurate entry \/ clerical error/i }));
    const checkbox = screen.getByLabelText(/Confirm the exact society registration number/i);
    fireEvent.click(checkbox);
    fireEvent.change(screen.getByLabelText(/Local preparation notes/i), {
      target: { value: 'Draft note with user@example.com and 9876543210' },
    });

    const preview = screen.getByTestId('printable-notes-preview').textContent;
    expect(preview).toContain('Inaccurate entry / clerical error');
    expect(preview).not.toContain('user@example.com');
    expect(preview).not.toContain('9876543210');
    expect(preview).toContain('[REDACTED_EMAIL]');
    expect(preview).toContain('[REDACTED_PHONE]');

    // Save locally & print
    fireEvent.click(screen.getByRole('button', { name: /Save checklist locally/i }));
    expect(screen.getByText(/Checklist saved locally/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Print preparation notes/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    // Verify localStorage persistence across remount
    unmount();
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Correction Checklist & Print Notes/i }));
    expect(
      screen.getByLabelText(/Confirm the exact society registration number/i).checked,
    ).toBe(true);
    expect(screen.getByLabelText(/Local preparation notes/i).value).toContain('Draft note');

    // Clear local data
    fireEvent.click(screen.getByRole('button', { name: /Clear local data/i }));
    expect(screen.getByText(/Local checklist and notes cleared/i)).toBeTruthy();
  });

  it('handles loading, failed source retrieval recovery, empty search, and superseded records', () => {
    // Loading state
    const { unmount } = renderWorkspace({ initialSourceState: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading election notices');
    unmount();

    // Failed source retrieval + retry recovery
    renderWorkspace({ initialSourceState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to retrieve election notice feed');
    fireEvent.click(screen.getByRole('button', { name: /Retry loading notices/i }));
    expect(screen.getByLabelText(/Search society/i)).toBeTruthy();

    // Empty search & reset
    fireEvent.change(screen.getByLabelText(/Search society/i), {
      target: { value: 'ZZZ_NO_MATCH_999' },
    });
    expect(screen.getByText(/No election notices match your current filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset all filters/i }));
    expect(screen.getByText('Deccan Multi-State Cooperative Credit Society Ltd.')).toBeTruthy();

    // Include superseded versions reveals v1 amended records
    fireEvent.click(screen.getByLabelText(/Include superseded earlier versions/i));
    expect(screen.getAllByText(/v1 · superseded/i).length).toBeGreaterThanOrEqual(2);
  });

  it('supports Amendments tab, Glossary search, and keyboard tab navigation', () => {
    renderWorkspace();
    const noticesTab = screen.getByRole('tab', { name: /Election Notices & Voter Lists/i });
    const amendmentsTab = screen.getByRole('tab', { name: /Amendments & Schedule History/i });
    const glossaryTab = screen.getByRole('tab', { name: /Glossary & Official Sources/i });

    noticesTab.focus();
    fireEvent.keyDown(noticesTab, { key: 'ArrowRight' });
    expect(amendmentsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Amendments, Postponements & Schedule History/i)).toBeTruthy();
    expect(screen.getByText(/Supersedes: CRCS-MSCS-2026-301-V1/i)).toBeTruthy();

    fireEvent.keyDown(amendmentsTab, { key: 'End' });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.change(screen.getByLabelText(/Filter glossary terms/i), {
      target: { value: 'corrigendum' },
    });
    expect(screen.getByText('Corrigendum / Amendment Notice')).toBeTruthy();

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(noticesTab.getAttribute('aria-selected')).toBe('true');
  });
});

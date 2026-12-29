// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UniversityExamRevaluationWorkflow from './UniversityExamRevaluationWorkflow.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <UniversityExamRevaluationWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('UniversityExamRevaluationWorkflow UI', () => {
  it('renders safeguards, privacy notice, official provenance, and switches tracks/jurisdictions', () => {
    renderWorkflow();
    expect(
      screen.getByRole('heading', {
        name: /university examination result revaluation & grievance workflow/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/independent informational platform/i)).toBeTruthy();
    expect(screen.getByText(/do not enter passwords, otps/i)).toBeTruthy();

    // Switch to Autonomous + practical_viva + required_pending
    fireEvent.change(screen.getByLabelText(/university \/ jurisdiction/i), {
      target: { value: 'AUTONOMOUS' },
    });
    fireEvent.change(screen.getByLabelText(/paper \/ component type/i), {
      target: { value: 'practical_viva' },
    });
    fireEvent.change(screen.getByLabelText(/answer-script photocopy \/ prerequisite/i), {
      target: { value: 'required_pending' },
    });

    expect(screen.getByText(/possible revaluation exclusion/i)).toBeTruthy();
    expect(screen.getByText(/complete answer-script copy prerequisite first/i)).toBeTruthy();
    expect(screen.getByText(/autonomous institution calendar applies/i)).toBeTruthy();
  });

  it('supports invalid date validation, UI state previews (loading/empty/error), and bilingual toggle', () => {
    renderWorkflow();

    fireEvent.change(screen.getByLabelText(/result declared date/i), {
      target: { value: '2026-02-30' },
    });
    expect(document.getElementById('ueg-declared-err')?.textContent).toMatch(
      /enter a valid calendar date/i,
    );

    fireEvent.click(screen.getByRole('button', { name: /loading preview/i }));
    expect(screen.getByText(/preparing university routing guide/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /empty preview/i }));
    expect(screen.getByText(/no institution calendar selected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /error preview/i }));
    expect(screen.getByText(/official portal preview unavailable/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(screen.getByRole('tablist', { name: /workflow sections/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /toggle language/i }));
    expect(
      screen.getByRole('heading', {
        name: /विश्वविद्यालय परीक्षा परिणाम पुनर्मूल्यांकन/,
      }),
    ).toBeTruthy();
  });

  it('supports keyboard tab navigation and citizen gap-report to admin review workflow', () => {
    renderWorkflow();

    const guideTab = screen.getByRole('tab', { name: /guided workflow/i });
    guideTab.focus();
    fireEvent.keyDown(guideTab, { key: 'ArrowRight' });
    const draftTab = screen.getByRole('tab', { name: /draft & follow-up log/i });
    expect(draftTab.getAttribute('aria-selected')).toBe('true');

    // Submit an invalid then valid gap report
    fireEvent.click(screen.getByRole('tab', { name: /report gap/i }));
    fireEvent.click(screen.getByRole('button', { name: /queue gap report locally/i }));
    expect(document.getElementById('ueg-rep-note-err')?.textContent).toMatch(/10–600 characters/i);

    fireEvent.change(screen.getByLabelText(/describe the discrepancy/i), {
      target: { value: 'New semester revaluation circular posted on official DU portal.' },
    });
    fireEvent.change(screen.getByLabelText(/official https url/i), {
      target: { value: 'https://exam.du.ac.in/exam/revaluation' },
    });
    fireEvent.click(screen.getByRole('button', { name: /queue gap report locally/i }));
    expect(
      screen.getByText(/gap report queued locally for review in local admin maintenance/i),
    ).toBeTruthy();

    // Switch to Admin tab and verify queued report + local override validation
    fireEvent.click(screen.getByRole('tab', { name: /local admin maintenance/i }));
    expect(screen.getByText(/citizen gap report review queue \(1\)/i)).toBeTruthy();
    expect(
      screen.getAllByText(/new semester revaluation circular posted/i).length,
    ).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /mark verified for pr/i }));
    expect(screen.getByText(/^verified for pr$/i)).toBeTruthy();
  });

  it('filters source directory transparently and shows empty state when no records match', () => {
    renderWorkflow({ initialTab: 'sources' });

    expect(screen.getByText(/university of delhi revaluation/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/search portals or rules/i), {
      target: { value: 'zzz-nonexistent-portal-xyz' },
    });
    expect(screen.getByText(/no matching source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getByText(/university of delhi revaluation/i)).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EnvironmentalClearancePortal from './EnvironmentalClearancePortal.jsx';
import { clearWorkspaceState } from './storage.js';

function renderPortal(props = {}) {
  return render(
    <MemoryRouter>
      <EnvironmentalClearancePortal {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearWorkspaceState();
});

afterEach(() => {
  cleanup();
});

describe('EnvironmentalClearancePortal integration', () => {
  it('completes primary discovery workflow: duplicate disambiguation, filtering, and side-by-side editorial gate', () => {
    renderPortal();

    // Duplicate project names banner warns users explicitly
    expect(screen.getByText('Duplicate project names kept separate')).toBeTruthy();

    // Filter to Maharashtra theme=rehabilitation
    fireEvent.change(screen.getByLabelText('Location / State'), {
      target: { value: 'Maharashtra' },
    });
    expect(screen.getByText('EC-DEMO-MH-2024-0192')).toBeTruthy();

    // Empty state + recovery reset
    fireEvent.change(screen.getByLabelText('Search project, ID, authority, location or condition'), {
      target: { value: 'zzznomatch999' },
    });
    expect(screen.getByText('No clearance records match these filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all filters' }));
    expect(screen.getByText('EC-DEMO-KA-2026-1102')).toBeTruthy();

    // Switch to Conditions & Side-by-Side tab
    fireEvent.click(screen.getByRole('tab', { name: 'Conditions & Side-by-Side' }));
    expect(screen.getByText(/baseline amount of water flowing past the weir/i)).toBeTruthy();
    // Unreviewed summary is withheld behind the editorial gate
    expect(screen.getAllByText(/Withheld pending editorial review/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/rejected during editorial review/i)).toBeTruthy();

    // Approve pending explanation in Editorial Review tab and verify it publishes side-by-side
    fireEvent.click(screen.getByRole('tab', { name: 'Editorial Review' }));
    fireEvent.click(
      screen.getByLabelText(/I verified this summary against the official source wording/i),
    );
    const approveButtons = screen.getAllByRole('button', { name: 'Approve for display' });
    fireEvent.click(approveButtons[1]); // EXP-MH-02 (COND-MH-02)

    fireEvent.click(screen.getByRole('tab', { name: 'Conditions & Side-by-Side' }));
    expect(
      screen.getByText(/Dug-up soil must be separated from concrete rubble/i),
    ).toBeTruthy();
  });

  it('handles failed source retrieval, retry recovery, stale warnings, and superseded record switching', () => {
    renderPortal({ initialError: 'Network timeout while contacting remote catalog.' });

    expect(screen.getByText('Unable to retrieve latest source feed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry source retrieval' }));
    expect(screen.queryByText('Unable to retrieve latest source feed')).toBeNull();

    // Select stale + unavailable Tamil Nadu record
    const tnButtons = screen.getAllByRole('button', { name: 'Inspect conditions' });
    const tnCard = screen
      .getByText(/Coastal Desalination Intake/i)
      .closest('article');
    const tnInspect = tnCard.querySelector('button');
    expect(tnButtons.length).toBeGreaterThan(0);
    fireEvent.click(tnInspect);

    expect(screen.getByText('Stale verification data warning')).toBeTruthy();
    expect(screen.getByText('Source document currently unavailable')).toBeTruthy();

    // Switch back to Index, select superseded Karnataka record, then follow replacement link
    fireEvent.click(screen.getByRole('tab', { name: 'Search & Index' }));
    const oldKaCard = screen
      .getByText('EC-DEMO-KA-2023-0844')
      .closest('article');
    fireEvent.click(oldKaCard.querySelector('button'));
    expect(screen.getByText('Superseded approval record')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: /Switch to active replacement \(EC-DEMO-KA-2026-1102\)/i,
      }),
    );
    expect(screen.queryByText('Superseded approval record')).toBeNull();
    expect(screen.getByText(/Mandya Canal Modernization Phase II/i)).toBeTruthy();
  });

  it('supports manual OCR correction workflow, privacy warnings, broken-link flagging, and keyboard tab navigation', () => {
    renderPortal();

    const firstTab = screen.getByRole('tab', { name: 'Search & Index' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Conditions & Side-by-Side' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: 'Volumes, OCR & Links' }));
    expect(screen.getByText(/HTTP 404/)).toBeTruthy();

    // Flag a broken link on Volume I
    const flagButtons = screen.getAllByRole('button', { name: 'Flag broken link' });
    fireEvent.click(flagButtons[0]);
    expect(screen.getByRole('button', { name: 'Broken link flagged' })).toBeTruthy();

    // Prefill flagged OCR span and test privacy scan warning
    const proposeButtons = screen.getAllByRole('button', { name: 'Propose correction' });
    fireEvent.click(proposeButtons[0]);
    fireEvent.change(screen.getByLabelText('Proposed corrected text'), {
      target: { value: 'TSS limit 30 mg/l near nesting site 17.661144, 75.908212' },
    });
    expect(screen.getByText('Privacy & ecological safety warning')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Queue OCR correction' }));
    expect(screen.getByText(/Queued local OCR corrections \(1\)/)).toBeTruthy();

    // Verify citations tab renders generalized preview
    fireEvent.click(screen.getByRole('tab', { name: 'Citations & Export' }));
    fireEvent.change(screen.getByLabelText('Citation format'), {
      target: { value: 'bibtex' },
    });
    const preview = screen.getByLabelText('Citation preview');
    expect(preview.textContent).toContain('@techreport{');
    expect(preview.textContent).not.toContain('17.659932');
  });
});

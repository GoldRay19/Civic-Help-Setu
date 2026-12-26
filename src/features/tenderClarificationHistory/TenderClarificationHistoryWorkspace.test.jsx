// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import TenderClarificationHistoryWorkspace from './TenderClarificationHistoryWorkspace.jsx';
import { clearWorkspaceState } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkspaceState('test-suite');
});

describe('TenderClarificationHistoryWorkspace (#5454)', () => {
  it('renders official metadata, jurisdiction rules, and non-authority disclaimer', () => {
    render(<TenderClarificationHistoryWorkspace workspaceKey="test-suite" />);

    expect(
      screen.getByRole('heading', {
        name: /Public Procurement Tender Clarification & Bid Amendment History Viewer/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/does not replace any procuring entity/i)).toBeTruthy();
    expect(screen.getAllByText(/Government e-Marketplace \(GeM\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Karnataka Public Procurement Portal/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/GFR-2017-Ref-v2.1/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Status Terminology Glossary/i)).toBeTruthy();
  });

  it('renders explicit loading and error states with retry support', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <TenderClarificationHistoryWorkspace workspaceKey="test-suite" loading />,
    );
    expect(screen.getByTestId('tch-loading-state')).toBeTruthy();

    rerender(
      <TenderClarificationHistoryWorkspace
        workspaceKey="test-suite"
        error="Portal snapshot temporarily unavailable."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByTestId('tch-error-state')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('filters records, shows stale/conflict alerts, and recovers from empty state', () => {
    render(<TenderClarificationHistoryWorkspace workspaceKey="test-suite" />);

    const qualitySelect = screen.getByLabelText(/Data quality/i);
    fireEvent.change(qualitySelect, { target: { value: 'conflicting' } });
    expect(screen.getByText(/Conflict flagged:/i)).toBeTruthy();

    fireEvent.change(qualitySelect, { target: { value: 'stale' } });
    expect(screen.getByText(/Stale data warning:/i)).toBeTruthy();

    const searchInput = screen.getByLabelText(/Search notices, clauses, authorities/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistent-query-xyz' } });
    expect(screen.getByTestId('tch-empty-state')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear search & filters/i }));
    expect(screen.getByText(/Tender Records \(4\)/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across Official, Observations, and Private Notes layers', () => {
    render(<TenderClarificationHistoryWorkspace workspaceKey="test-suite" />);

    const officialTab = screen.getByRole('tab', { name: /Official Disclosures/i });
    const obsTab = screen.getByRole('tab', { name: /User Observations/i });
    const privateTab = screen.getByRole('tab', { name: /Private Notes/i });

    officialTab.focus();
    fireEvent.keyDown(officialTab, { key: 'ArrowRight' });
    expect(obsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(obsTab, { key: 'End' });
    expect(privateTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(privateTab, { key: 'Home' });
    expect(officialTab.getAttribute('aria-selected')).toBe('true');
  });

  it('blocks PII in unverified observations and saves clean observations separately', () => {
    render(<TenderClarificationHistoryWorkspace workspaceKey="test-suite" />);

    fireEvent.click(screen.getByRole('tab', { name: /User Observations/i }));
    const textarea = screen.getByLabelText(/Observation summary/i);
    const submitBtn = screen.getByRole('button', { name: /Save unverified observation/i });

    fireEvent.change(textarea, {
      target: { value: 'My OTP: 123456 and Aadhaar 1234 5678 9012 while checking portal.' },
    });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Sensitive content detected/i)).toBeTruthy();

    fireEvent.change(textarea, {
      target: { value: 'Noticed Corrigendum v2 PDF timestamp differs from portal summary line.' },
    });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText(/Noticed Corrigendum v2 PDF timestamp differs from portal summary line./i),
    ).toBeTruthy();
    expect(screen.getAllByText(/Unverified — Not Official/i).length).toBeGreaterThan(0);
  });

  it('warns on PII inside private notes and tracks milestone checklist progress', () => {
    render(<TenderClarificationHistoryWorkspace workspaceKey="test-suite" />);

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');

    fireEvent.click(screen.getByRole('tab', { name: /Private Notes/i }));
    const noteBox = screen.getByLabelText(/Personal follow-up notes/i);
    fireEvent.change(noteBox, { target: { value: 'Check email raj@example.org later' } });
    expect(screen.getByText(/Sensitive data detected/i)).toBeTruthy();
  });

  it('opens correction report modal, closes with Escape, and logs a valid local report', () => {
    render(<TenderClarificationHistoryWorkspace workspaceKey="test-suite" />);

    fireEvent.click(screen.getByRole('button', { name: /Report stale \/ conflicting info/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Report stale \/ conflicting info/i }));
    const activeDialog = screen.getByRole('dialog');
    fireEvent.change(within(activeDialog).getByLabelText(/Describe the discrepancy/i), {
      target: { value: 'Published corrigendum v2 lists a revised clause wording on page 2.' },
    });
    fireEvent.click(
      within(activeDialog).getByRole('button', { name: /Submit local correction report/i }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Local Correction Reports \(1\)/i)).toBeTruthy();
  });
});

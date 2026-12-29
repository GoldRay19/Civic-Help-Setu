// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RentalHousingJurisdictionTree from './RentalHousingJurisdictionTree.jsx';
import { clearWorkspaceState } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkspaceState();
});

function renderTree(props = {}) {
  return render(
    <MemoryRouter>
      <RentalHousingJurisdictionTree {...props} />
    </MemoryRouter>
  );
}

describe('RentalHousingJurisdictionTree UI', () => {
  it('displays non-determination disclaimer and explainable decision trace', () => {
    renderTree();
    expect(
      screen.getByText(/Not an official determination or application portal/i)
    ).toBeTruthy();
    expect(screen.getByText(/Explainable Decision Tree Trace/i)).toBeTruthy();
    expect(screen.getByText(/node-safety-override/i)).toBeTruthy();
  });

  it('dynamically updates authority routing and logs audit entries when inputs change', () => {
    renderTree();
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'tamil_nadu' } });
    expect(screen.getByText(/Primary Forum to Verify: State Designated Rent Authority/i)).toBeTruthy();

    const urgentCheckbox = screen.getByLabelText(/Urgent forcible lockout/i);
    fireEvent.click(urgentCheckbox);
    expect(screen.getByText(/Primary Forum to Verify: Emergency 112/i)).toBeTruthy();

    const auditTab = screen.getByRole('tab', { name: /Audit History/i });
    fireEvent.click(auditTab);
    const auditPanel = screen.getByRole('tabpanel');
    expect(within(auditPanel).getAllByText('decision_evaluated').length).toBeGreaterThanOrEqual(2);
  });

  it('separates official references from unverified local reports and shows redaction shield', () => {
    renderTree({ initialTab: 'reports' });
    const labelInput = screen.getByLabelText(/Short label/i);
    const summaryInput = screen.getByLabelText(/Neutral summary/i);

    fireEvent.change(labelInput, { target: { value: 'Deposit check' } });
    fireEvent.change(summaryInput, { target: { value: 'Call 9876543210 at Flat 304' } });

    expect(screen.getByText(/Privacy Shield active/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save unverified local record/i }));
    const savedSection = screen.getByText(/Saved Local Reports \(1\)/i).closest('section');
    expect(within(savedSection).getByText(/Unverified Local/i)).toBeTruthy();
    expect(within(savedSection).getByText(/\[REDACTED_PHONE\]/i)).toBeTruthy();
    expect(within(savedSection).queryByText(/9876543210/)).toBeNull();
  });

  it('supports conflict review recording into audit log', () => {
    renderTree({ initialTab: 'conflicts' });
    const noteBoxes = screen.getAllByLabelText(/Local review note/i);
    fireEvent.change(noteBoxes[0], { target: { value: 'Will verify State gazette notice' } });
    const recordButtons = screen.getAllByRole('button', { name: /Record conflict review in audit log/i });
    fireEvent.click(recordButtons[0]);

    expect(screen.getByText(/Latest Local Review/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /Audit History/i }));
    const auditPanel = screen.getByRole('tabpanel');
    expect(within(auditPanel).getAllByText('conflict_reviewed').length).toBeGreaterThanOrEqual(1);
    expect(within(auditPanel).getByText(/Reviewed conflict/i)).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    renderTree();
    const firstTab = screen.getByRole('tab', { name: /Decision Tree/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const stagesTab = screen.getByRole('tab', { name: /Stages & Remedies/i });
    expect(stagesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(stagesTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /Gap & Glossary/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('renders loading, error, and retry recovery states cleanly', () => {
    const { unmount } = renderTree({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading rental housing jurisdiction rules/i)).toBeTruthy();
    unmount();

    renderTree({ initialViewState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Explainable Decision Tree Trace/i)).toBeTruthy();
  });

  it('toggles session-only privacy mode and switches language to Hindi', () => {
    renderTree();
    const privacyCheckbox = screen.getByLabelText(/Session-only privacy mode/i);
    fireEvent.click(privacyCheckbox);
    expect(screen.getByText(/Session-only privacy mode ON/i)).toBeTruthy();

    const langSelect = screen.getByLabelText(/Language/i);
    fireEvent.change(langSelect, { target: { value: 'hi' } });
    expect(screen.getByText(/किराया आवास लोक प्राधिकरण अधिकार-क्षेत्र एवं उपाय निर्णय वृक्ष/i)).toBeTruthy();
  });
});

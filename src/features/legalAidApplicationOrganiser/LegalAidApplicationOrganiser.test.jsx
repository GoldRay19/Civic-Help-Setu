// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LegalAidApplicationOrganiser from './LegalAidApplicationOrganiser.jsx';
import { STORAGE_KEY, clearOrganiserState } from './storage.js';

afterEach(() => {
  cleanup();
  clearOrganiserState();
});

function renderOrganiser(props = {}) {
  return render(
    <MemoryRouter>
      <LegalAidApplicationOrganiser {...props} />
    </MemoryRouter>
  );
}

describe('LegalAidApplicationOrganiser UI', () => {
  it('renders single h1, non-decision disclaimer, and switches jurisdiction uncertainty states', () => {
    renderOrganiser();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Informational guidance only/i)).toBeTruthy();

    const jurisdictionSelect = screen.getByLabelText(/State \/ UT Jurisdiction/i);
    fireEvent.change(jurisdictionSelect, { target: { value: 'delhi' } });
    expect(screen.getAllByText(/older than 180 days/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(jurisdictionSelect, { target: { value: 'uttar_pradesh' } });
    expect(screen.getAllByText(/Conflicting local circular practices/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(jurisdictionSelect, { target: { value: 'other_state' } });
    expect(screen.getAllByText(/Incomplete jurisdiction coverage/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tab navigation and contains zero file upload or password inputs', () => {
    const { container } = renderOrganiser();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
    expect(container.querySelectorAll('input[type="password"]')).toHaveLength(0);

    const firstTab = screen.getByRole('tab', { name: /1\. Workflow & Eligibility/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { level: 2, name: /Case Document Organiser/i })).toBeTruthy();

    const secondTab = screen.getByRole('tab', { name: /2\. Document Organiser/i });
    fireEvent.keyDown(secondTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { level: 2, name: /Ambiguity Flagging & Reviewer Triage Queue/i })).toBeTruthy();
  });

  it('updates document organiser readiness, adds custom metadata slot, and blocks sensitive input', () => {
    renderOrganiser();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Document Organiser/i }));

    const idStatus = screen.getByLabelText(/Status for Identity proof readiness note/i);
    fireEvent.change(idStatus, { target: { value: 'gathered' } });
    expect(screen.getByText(/Mandatory Readiness/i).parentElement.textContent).toContain('1/');

    // Sensitive data blocked in custom slot
    fireEvent.change(screen.getByLabelText(/Document slot title/i), {
      target: { value: 'Card 2345 6789 0123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Metadata Slot/i }));
    expect(screen.getByText(/Remove sensitive details/i)).toBeTruthy();

    // Valid custom slot added
    fireEvent.change(screen.getByLabelText(/Document slot title/i), {
      target: { value: 'Rent receipt summary' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Metadata Slot/i }));
    expect(screen.getByText('Rent receipt summary')).toBeTruthy();
  });

  it('enforces reviewer role guard for ambiguity triage resolutions', () => {
    renderOrganiser();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Ambiguity & Review/i }));

    fireEvent.change(
      screen.getByLabelText(/Redacted description/i),
      { target: { value: 'Date mismatch between summons and affidavit summary.' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Flag Ambiguity Item/i }));
    expect(
      screen.getByText(/Date mismatch between summons and affidavit summary\./i)
    ).toBeTruthy();

    // Applicant role cannot record review resolution
    fireEvent.click(screen.getByRole('button', { name: /Set \[CONFIRM\]/i }));
    expect(screen.getByText(/cannot record reviewer triage resolutions/i)).toBeTruthy();

    // Switch to Reviewer role and resolve as advisory triage
    fireEvent.change(screen.getByLabelText(/Active Role View/i), {
      target: { value: 'reviewer' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Set \[CONFIRM\]/i }));
    expect(screen.getByText(/Advisory triage updated/i)).toBeTruthy();
  });

  it('gates localStorage behind explicit consent and supports full purge', () => {
    renderOrganiser();
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft Locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/Consent required before saving/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I consent to saving/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft Locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear & Purge Local Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('renders offline banner and loading/empty/error states safely', () => {
    renderOrganiser();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/\[OFFLINE\]/i)).toBeTruthy();
    fireEvent(window, new Event('online'));

    cleanup();
    renderOrganiser({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading legal aid organiser/i)).toBeTruthy();

    cleanup();
    renderOrganiser({ initialViewState: 'empty' });
    expect(screen.getByText(/No matching records/i)).toBeTruthy();

    cleanup();
    renderOrganiser({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to display organiser view/i)).toBeTruthy();
  });
});

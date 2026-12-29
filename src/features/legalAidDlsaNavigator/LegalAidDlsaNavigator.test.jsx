// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LegalAidDlsaNavigator from './LegalAidDlsaNavigator.jsx';
import { clearNavigatorState, STORAGE_KEY } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <LegalAidDlsaNavigator {...props} />
    </MemoryRouter>
  );
}

describe('LegalAidDlsaNavigator UI', () => {
  beforeEach(() => {
    clearNavigatorState();
  });

  afterEach(() => {
    cleanup();
    clearNavigatorState();
  });

  it('renders safeguard banners, jurisdiction router, and switches to SCLSC/custody/income alerts', () => {
    renderNavigator();
    expect(
      screen.getByText(/Independent Informational Guide — Not Affiliated With Any Government Authority/i)
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Type of legal matter/i), {
      target: { value: 'supreme_court' },
    });
    expect(screen.getByText(/Supreme Court Legal Services Committee \(SCLSC\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Type of legal matter/i), {
      target: { value: 'custody_prison' },
    });
    expect(screen.getByText(/Urgent Custody \/ Remand Note/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Potential Section 12 category/i), {
      target: { value: 'sec_12_h_income' },
    });
    expect(screen.getByText(/State \/ Court Income Ceiling Variation/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, End, Home, ArrowLeft) and EN/HI toggle', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. Eligibility & Route/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Official DLSA \/ SLSA \/ TLSC Directory/i })).toBeTruthy();

    const secondTab = screen.getByRole('tab', { name: /2\. DLSA \/ SLSA Directory/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Report Outdated, Missing, or Conflicting Information/i })).toBeTruthy();

    const lastTab = screen.getByRole('tab', { name: /7\. Report Issue/i });
    fireEvent.keyDown(lastTab, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: /Administrator: Official Source & Directory Maintenance/i })).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('tab', { name: /6\. Admin: Maintenance/i }), { key: 'Home' });
    expect(screen.getByRole('heading', { name: /Eligibility Category & DLSA\/SLSA Route Finder/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/कानूनी सहायता पात्रता एवं DLSA\/SLSA नेविगेटर/i)).toBeTruthy();
  });

  it('supports directory empty state + reset and document checklist progress', () => {
    renderNavigator({ initialTab: 'directory' });
    fireEvent.change(screen.getByLabelText(/Search authority, service, or jurisdiction/i), {
      target: { value: 'no-such-dlsa-999' },
    });
    expect(screen.getByText(/No matching authorities found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/National Legal Services Authority \(NALSA\)/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /3\. Documents & Fees/i }));
    expect(screen.getByText(/Readiness: 0 of/i)).toBeTruthy();
    const checkboxes = screen.getAllByRole('checkbox');
    // checkboxes[0] is the consent checkbox, checkboxes[1] is first document item
    fireEvent.click(checkboxes[1]);
    expect(screen.getByText(/Readiness: 1 of/i)).toBeTruthy();
  });

  it('handles validation, redaction, deletion, and consent-gated storage in progress tracker', () => {
    renderNavigator({ initialTab: 'progress' });
    expect(screen.getByText(/No local progress notes yet/i)).toBeTruthy();

    // Without consent, nothing written to localStorage
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Enable consent
    fireEvent.click(screen.getByLabelText(/Allow local browser storage/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    // Invalid submit shows alert
    fireEvent.click(screen.getByRole('button', { name: /Save Local Progress Note/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Valid submit redacts phone number
    fireEvent.change(screen.getByLabelText(/Short label/i), {
      target: { value: 'Front office receipt' },
    });
    fireEvent.change(screen.getByLabelText(/Notes \(automatically redacted/i), {
      target: { value: 'Left note with clerk 9876543210 for review' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Progress Note/i }));

    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Remove$/i }));
    expect(screen.getByText(/No local progress notes yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear All Local Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports administrator maintenance audit, validation error, and local draft CRUD', () => {
    renderNavigator({ initialTab: 'admin' });
    expect(screen.getByText(/Catalog Freshness Audit/i)).toBeTruthy();
    expect(screen.getByText(/\[OUTDATED\]/i)).toBeTruthy();

    // Invalid submit
    fireEvent.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));
    expect(screen.getByText(/Validation failed/i)).toBeTruthy();

    // Valid draft submit
    fireEvent.change(screen.getByLabelText(/Record ID/i), { target: { value: 'mh-nagpur-dlsa' } });
    fireEvent.change(screen.getByLabelText(/Source title/i), { target: { value: 'Nagpur DLSA Official Listing' } });
    fireEvent.change(screen.getByLabelText(/Authority name/i), { target: { value: 'DLSA Nagpur' } });
    fireEvent.change(screen.getByLabelText(/Jurisdiction/i), { target: { value: 'Maharashtra — Nagpur' } });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://legalservices.maharashtra.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));

    expect(screen.getByText(/Draft validated and saved locally/i)).toBeTruthy();
    expect(screen.getAllByText(/mh-nagpur-dlsa/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Delete Draft/i }));
    expect(screen.getByText(/No admin maintenance drafts yet/i)).toBeTruthy();
  });

  it('renders loading state and error state with working retry action', () => {
    const { unmount } = renderNavigator({ initialLoading: true });
    expect(screen.getByText(/Loading legal aid guide/i)).toBeTruthy();
    unmount();

    renderNavigator({ initialError: 'Simulated catalog load failure' });
    expect(screen.getByText(/Unable to initialize navigator/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry Loading/i }));
    expect(screen.getByRole('heading', { name: /Eligibility Category & DLSA\/SLSA Route Finder/i })).toBeTruthy();
  });
});

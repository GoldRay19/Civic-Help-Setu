// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from '../src/pages/NSOC26GuideCatalogue.jsx';
import SeniorCitizenIdentityAddressNavigator from '../src/components/nsoc26-guides/SeniorCitizenIdentityAddressNavigator.jsx';
import guide, {
  RECORD_CORRECTION_SERVICES,
} from '../src/data/nsoc26-guides/senior-citizen-identity-address-record-correction-navigator.js';
import {
  buildPrintableChecklist,
  detectSensitiveData,
  evaluateSourceFreshness,
  filterCorrectionRecords,
  getNextTabId,
  sanitizeOfficialUrl,
  validatePreparationPlan,
} from '../src/components/nsoc26-guides/seniorCitizenRecordCorrectionHelpers.js';

const TEST_REF_DATE = '2026-12-30';

describe('Senior Citizen Identity and Address Record Correction Navigator (#7861)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('auto-discovers and loads inside NSOC26GuideCatalogue without nested main landmarks', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={[`/nsoc26-guides/${guide.id}`]}>
        <Routes>
          <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Senior Citizen Identity and Address Record Correction Navigator',
      })
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /All service guides/i })).toBeTruthy();
    expect(container.querySelectorAll('main')).toHaveLength(1);
  });

  it('supports keyboard-only navigation across the WAI-ARIA tablist (ArrowRight, ArrowLeft, Home, End)', () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    const navTab = screen.getByRole('tab', { name: /Step-by-step guide/i });
    const listTab = screen.getByRole('tab', { name: /My printable list/i });
    const authTab = screen.getByRole('tab', { name: /Which authority handles what/i });
    const safetyTab = screen.getByRole('tab', { name: /Help & safety/i });

    expect(navTab.getAttribute('aria-selected')).toBe('true');
    expect(navTab.tabIndex).toBe(0);
    expect(listTab.tabIndex).toBe(-1);

    navTab.focus();
    fireEvent.keyDown(navTab, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(listTab);
    expect(listTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: 'My printable preparation list' })).toBeTruthy();

    fireEvent.keyDown(listTab, { key: 'End' });
    expect(document.activeElement).toBe(safetyTab);
    expect(safetyTab.getAttribute('aria-selected')).toBe('true');
    expect(
      screen.getByRole('heading', { name: /Elderline — National Helpline for Senior Citizens/i })
    ).toBeTruthy();

    fireEvent.keyDown(safetyTab, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(navTab);

    fireEvent.keyDown(navTab, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(safetyTab);

    fireEvent.keyDown(safetyTab, { key: 'Home' });
    expect(document.activeElement).toBe(navTab);
    expect(authTab.tabIndex).toBe(-1);
  });

  it('filters services by correction type, authority level, freshness, search text, and shows empty recovery state', () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    expect(screen.getByText(`Showing ${RECORD_CORRECTION_SERVICES.length} of ${RECORD_CORRECTION_SERVICES.length} services.`)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('What do you want to correct?'), { target: { value: 'card' } });
    expect(screen.getByText(/Showing 1 of 9 services/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /State \/ UT Senior Citizen Identity Card/i })).toBeTruthy();
    expect(screen.getByText(/Unavailable — confirm locally/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search service or authority'), { target: { value: 'nonexistent-xyz' } });
    expect(screen.getByRole('heading', { name: 'No matching public services' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText(`Showing ${RECORD_CORRECTION_SERVICES.length} of ${RECORD_CORRECTION_SERVICES.length} services.`)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Your State / UT (optional)'), { target: { value: 'Karnataka' } });
    expect(screen.getByText(/State \/ UT note for Karnataka/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Source verification status'), { target: { value: 'needs-recheck' } });
    expect(screen.getByText(/Showing 2 of 9 services/i)).toBeTruthy();
  });

  it('flags stale secondary links (>180 days) honestly for re-checking', () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    const aadhaarCard = screen.getByRole('heading', { name: /Aadhaar Card/i }).closest('section');
    expect(within(aadhaarCard).getByText(/re-check · last verified 2026-03-01/i)).toBeTruthy();
  });

  it('tracks printable checklist selection, ticking progress, text size scaling, and session reset', () => {
    const { container } = render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Extra large' }));
    expect(container.querySelector('.scn-root').style.getPropertyValue('--scn-scale')).toBe('1.3');

    const panCard = screen.getByRole('heading', { name: /PAN Card/i }).closest('section');
    fireEvent.click(within(panCard).getByRole('button', { name: /Add to printable list/i }));

    fireEvent.click(screen.getByRole('tab', { name: /My printable list \(3\)/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThanOrEqual(5);

    fireEvent.click(checkboxes[0]);
    const progressBar = screen.getByRole('progressbar', { name: 'Preparation checklist progress' });
    expect(Number(progressBar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Reset session' }));
    expect(screen.getByRole('heading', { name: 'Your printable list is empty' })).toBeTruthy();
  });

  it('renders clear authority matrix with official links, jurisdiction labels, and last-verified dates', () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('tab', { name: /Which authority handles what/i }));
    const table = screen.getByRole('table', {
      name: 'Public record correction authorities and verification status',
    });
    expect(table).toBeTruthy();
    expect(within(table).getByRole('link', { name: 'https://myaadhaar.uidai.gov.in/' })).toBeTruthy();
    expect(within(table).getByRole('link', { name: 'https://voters.eci.gov.in/' })).toBeTruthy();
    expect(within(table).getAllByText(/National authority \(India\)/i).length).toBeGreaterThanOrEqual(2);
    expect(within(table).getByText(/Unavailable — confirm locally/i)).toBeTruthy();
  });

  it('detects sensitive identifiers in personal notes and blocks printing/downloading until cleared', () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('tab', { name: /My printable list/i }));
    const notesField = screen.getByLabelText(/Personal reminders/i);
    fireEvent.change(notesField, { target: { value: 'Aadhaar 1234 5678 9012 and PAN ABCDE1234F' } });

    expect(screen.getByText(/Possible sensitive information detected/i)).toBeTruthy();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Print checklist' }));
    expect(printSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Clear notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Print checklist' }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('handles print, clipboard, and download failures gracefully without crashing', async () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator guide={guide} referenceDate={TEST_REF_DATE} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('tab', { name: /My printable list/i }));

    vi.spyOn(window, 'print').mockImplementation(() => {
      throw new Error('print blocked');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Print checklist' }));
    expect(await screen.findByText(/Could not open the print dialog/i)).toBeTruthy();

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy list' }));
    expect(await screen.findByText(/Clipboard access is unavailable/i)).toBeTruthy();

    const createObjectUrlMock = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('blob error');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download checklist (.txt)' }));
    expect(await screen.findByText(/Could not download the file automatically/i)).toBeTruthy();
    createObjectUrlMock.mockRestore();
  });

  it('handles unavailable guide records cleanly', () => {
    render(
      <MemoryRouter>
        <SeniorCitizenIdentityAddressNavigator
          guide={{ id: 'empty-test', title: 'Empty test', records: [] }}
          referenceDate={TEST_REF_DATE}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Service guidance data is currently unavailable/i)).toBeTruthy();
  });

  it('evaluates source freshness, invalid URLs, sensitive data, validation, and printable output accurately', () => {
    expect(sanitizeOfficialUrl('https://uidai.gov.in/')).toBe('https://uidai.gov.in/');
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('data:text/html,hi')).toBeNull();
    expect(sanitizeOfficialUrl('not-a-url')).toBeNull();

    expect(
      evaluateSourceFreshness(
        { officialUrl: 'https://uidai.gov.in/', lastVerified: '2026-12-20', availabilityStatus: 'available' },
        '2026-12-30'
      ).status
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        { officialUrl: 'https://uidai.gov.in/', lastVerified: '2025-01-01', availabilityStatus: 'available' },
        '2026-12-30'
      ).status
    ).toBe('outdated');

    expect(
      evaluateSourceFreshness(
        { officialUrl: 'https://www.socialjustice.gov.in/', lastVerified: null, availabilityStatus: 'unavailable' },
        '2026-12-30'
      ).status
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        { officialUrl: 'javascript:void(0)', lastVerified: '2026-12-30', availabilityStatus: 'available' },
        '2026-12-30'
      ).status
    ).toBe('invalid-url');

    expect(detectSensitiveData('Call 9876543210, OTP: 456789').map((f) => f.code)).toEqual(
      expect.arrayContaining(['phone-number', 'otp-pin'])
    );
    expect(detectSensitiveData('Bring reading glasses and old letter')).toEqual([]);

    expect(validatePreparationPlan({ selectedIds: [], notes: '', stateUt: '' }).valid).toBe(false);
    expect(validatePreparationPlan({ selectedIds: ['aadhaar'], notes: '1234-5678-9012', stateUt: '' }).valid).toBe(false);
    expect(validatePreparationPlan({ selectedIds: ['aadhaar'], notes: 'Call office', stateUt: 'Kerala' }).valid).toBe(true);

    const summary = buildPrintableChecklist({
      selectedRecords: RECORD_CORRECTION_SERVICES.slice(0, 1),
      completedStepIds: [RECORD_CORRECTION_SERVICES[0].steps[0].id],
      stateUt: 'Delhi',
      notes: 'PAN ABCDE1234F should be redacted',
      referenceDate: TEST_REF_DATE,
    });
    expect(summary).toContain('https://myaadhaar.uidai.gov.in/');
    expect(summary).toContain('[x]');
    expect(summary).not.toContain('ABCDE1234F');
    expect(summary).toContain('Withheld: possible sensitive data detected');

    expect(filterCorrectionRecords(RECORD_CORRECTION_SERVICES, { statusFilter: 'unavailable', referenceDate: TEST_REF_DATE })).toHaveLength(1);
    expect(getNextTabId('a', 'ArrowRight', ['a', 'b', 'c'])).toBe('b');
    expect(getNextTabId('a', 'ArrowLeft', ['a', 'b', 'c'])).toBe('c');
    expect(getNextTabId('b', 'Home', ['a', 'b', 'c'])).toBe('a');
    expect(getNextTabId('b', 'End', ['a', 'b', 'c'])).toBe('c');
    expect(getNextTabId('b', 'Enter', ['a', 'b', 'c'])).toBeNull();
  });

  it('keeps official guide sources strictly https and non-guaranteed', () => {
    RECORD_CORRECTION_SERVICES.forEach((service) => {
      expect(service.officialUrl).toMatch(/^https:\/\//);
      expect(service.jurisdictionLabel.length).toBeGreaterThan(0);
      expect(service.steps.length).toBeGreaterThanOrEqual(4);
      expect(service.authority.length).toBeGreaterThan(0);
      (service.secondarySources || []).forEach((src) => {
        expect(src.url).toMatch(/^https:\/\//);
      });
    });
    expect(guide.jurisdictionNote).toMatch(/vary by authority/i);
  });
});
